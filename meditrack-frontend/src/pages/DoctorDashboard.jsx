import { useEffect, useState } from 'react';
import api from '../api/axios';
import Layout from '../components/Layout';

export default function DoctorDashboard() {
  const [activeTab, setActiveTab] = useState('QUEUE');
  const [appointments, setAppointments] = useState([]);
  const [selectedApt, setSelectedApt] = useState(null);
  const [patientCodeInput, setPatientCodeInput] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [prescription, setPrescription] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Patient Lookup & History state
  const [searchCode, setSearchCode] = useState('');
  const [searchedPatient, setSearchedPatient] = useState(null);
  const [patientHistory, setPatientHistory] = useState([]);
  const [accessMode, setAccessMode] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/appointments/doctor');
      setAppointments(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError('Unable to load clinical queue.');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    setMessage('');
    setError('');
    try {
      await api.put(`/appointments/${id}/status`, null, {
        params: { status },
      });
      setMessage(`Appointment #${id} marked as ${status}.`);
      fetchAppointments();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update appointment status.');
    }
  };

  const handleSelectAppointment = (apt) => {
    setSelectedApt(apt);
    setSymptoms(apt.reason || '');
    const code =
      apt.patient?.patientCode ||
      apt.patientCode ||
      (apt.patient?.id ? `MED-PAT-${10000 + Number(apt.patient.id)}` : '');
    setPatientCodeInput(code);
    setError('');
    setMessage('');
  };

  const handleUnlockChart = async (codeToUnlock = patientCodeInput, isEmergency = true) => {
    const cleanCode = (codeToUnlock || '').trim();
    if (!cleanCode) {
      setError('Enter the Patient Code (e.g., MED-PAT-10001) first.');
      return false;
    }
    try {
      const res = await api.post('/doctor/access/request', {
        patientCode: cleanCode,
        emergency: isEmergency,
        reason: isEmergency
          ? `Outpatient consultation APT-${selectedApt?.id || 'CLINICAL'}`
          : '',
      });
      setMessage(res.data?.message || `Access request updated for ${cleanCode}.`);
      return true;
    } catch (err) {
      setError(err.response?.data?.error || 'Could not request chart access.');
      return false;
    }
  };

  const handleAddClinicalNote = async (e) => {
    e.preventDefault();
    if (!selectedApt) return;
    setSaving(true);
    setMessage('');
    setError('');

    const cleanCode = patientCodeInput.trim();
    if (!cleanCode) {
      setError('Patient Code (e.g., MED-PAT-10001) is required.');
      setSaving(false);
      return;
    }

    try {
      const unlocked = await handleUnlockChart(cleanCode, true);
      if (!unlocked) {
        setSaving(false);
        return;
      }

      await api.post('/doctor/records', {
        patientCode: cleanCode,
        diagnosis,
        symptoms: symptoms || selectedApt.reason || 'Outpatient consultation',
        prescription,
      });

      await updateStatus(selectedApt.id, 'COMPLETED');
      setMessage('Clinical record saved and consultation marked COMPLETED.');
      setSelectedApt(null);
      setPatientCodeInput('');
      setDiagnosis('');
      setSymptoms('');
      setPrescription('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save clinical record.');
    } finally {
      setSaving(false);
    }
  };

  const handleSearchPatient = async (e) => {
    e.preventDefault();
    const cleanCode = searchCode.trim();
    if (!cleanCode) return;
    setError('');
    setMessage('');
    setSearchedPatient(null);
    setPatientHistory([]);
    setAccessMode('');

    try {
      const summaryRes = await api.get('/doctor/patients/search', {
        params: { patientCode: cleanCode },
      });
      setSearchedPatient(summaryRes.data);

      try {
        const recordsRes = await api.get(`/doctor/patients/${cleanCode}/records`);
        setPatientHistory(recordsRes.data?.records || []);
        setAccessMode(recordsRes.data?.accessMode || 'GRANTED');
      } catch (recErr) {
        setAccessMode(recErr.response?.data?.error || 'LOCKED');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Patient not found.');
    }
  };

  const filteredAppointments =
    statusFilter === 'ALL'
      ? appointments
      : appointments.filter((a) => (a.status || 'PENDING') === statusFilter);

  const pendingCount = appointments.filter((a) => (a.status || 'PENDING') === 'PENDING').length;
  const approvedCount = appointments.filter((a) => a.status === 'APPROVED').length;
  const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;

  const getStatusBadge = (status = 'PENDING') => {
    const normalized = status.toUpperCase();
    if (normalized === 'APPROVED' || normalized === 'CONFIRMED') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    if (normalized === 'COMPLETED') {
      return 'bg-sky-50 text-sky-800 border-sky-200';
    }
    if (normalized === 'CANCELLED' || normalized === 'REJECTED') {
      return 'bg-rose-50 text-rose-800 border-rose-200';
    }
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  return (
    <Layout
      title="Physician Outpatient Queue"
      subtitle="Manage daily consultation requests, search patient charts, and log clinical summaries."
    >
      {/* Top Workspace Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200 pb-4">
        {[
          { id: 'QUEUE', label: `Outpatient Queue (${appointments.length})` },
          { id: 'LOOKUP', label: 'Patient Chart Lookup' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setError('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#0F292E] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center justify-between">
          <span>{message}</span>
          <button
            onClick={() => setMessage('')}
            className="text-xs font-semibold underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* TAB 1: OUTPATIENT QUEUE */}
      {activeTab === 'QUEUE' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Total Queue</p>
              <p className="text-2xl font-mono font-semibold text-slate-900 mt-1">
                {appointments.length}
              </p>
            </div>
            <div className="bg-white border border-amber-200 rounded-xl p-4">
              <p className="text-xs font-medium text-amber-800">Awaiting Approval</p>
              <p className="text-2xl font-mono font-semibold text-amber-900 mt-1">
                {pendingCount}
              </p>
            </div>
            <div className="bg-white border border-emerald-200 rounded-xl p-4">
              <p className="text-xs font-medium text-emerald-800">Confirmed Visits</p>
              <p className="text-2xl font-mono font-semibold text-emerald-900 mt-1">
                {approvedCount}
              </p>
            </div>
            <div className="bg-white border border-sky-200 rounded-xl p-4">
              <p className="text-xs font-medium text-sky-800">Completed</p>
              <p className="text-2xl font-mono font-semibold text-sky-900 mt-1">
                {completedCount}
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {['ALL', 'PENDING', 'APPROVED', 'COMPLETED'].map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1 rounded-md text-xs font-medium border transition cursor-pointer ${
                        statusFilter === st
                          ? 'bg-[#0F292E] text-white border-[#0F292E]'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <button
                  onClick={fetchAppointments}
                  className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
                >
                  Refresh Queue
                </button>
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Loading outpatient schedule...
                </div>
              ) : filteredAppointments.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No appointments in this queue view.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="p-5 hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs text-slate-400">
                            APT-{apt.id}
                          </span>
                          <span className="font-semibold text-slate-900 text-sm">
                            {apt.patient?.user?.fullName ||
                              apt.patient?.fullName ||
                              'Registered Patient'}
                          </span>
                          {apt.patient?.patientCode && (
                            <span className="font-mono text-[11px] text-slate-500">
                              ({apt.patient.patientCode})
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border ${getStatusBadge(
                              apt.status
                            )}`}
                          >
                            {apt.status || 'PENDING'}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-slate-600">
                          {apt.appointmentDate} · {apt.timeSlot || 'OPD Slot'}
                        </p>
                        <p className="text-xs text-slate-500">
                          Chief complaint: {apt.reason || 'General Consultation'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {(apt.status === 'PENDING' || !apt.status) && (
                          <>
                            <button
                              onClick={() => updateStatus(apt.id, 'APPROVED')}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0F766E] text-white hover:bg-[#115E59] cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => updateStatus(apt.id, 'REJECTED')}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              Decline
                            </button>
                          </>
                        )}

                        {apt.status === 'APPROVED' && (
                          <button
                            onClick={() => handleSelectAppointment(apt)}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-teal-800 cursor-pointer"
                          >
                            Write Clinical Note
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 sticky top-24">
              <h2 className="text-base font-semibold text-slate-900">
                Consultation Summary
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                Select an approved visit to record diagnosis and prescription notes.
              </p>

              {!selectedApt ? (
                <div className="border border-dashed border-slate-300 rounded-lg p-6 text-center text-xs text-slate-500 bg-slate-50/70">
                  Approve a pending request, then click{' '}
                  <span className="font-semibold text-slate-700">Write Clinical Note</span>.
                </div>
              ) : (
                <form onSubmit={handleAddClinicalNote} className="space-y-4">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono text-slate-500">
                        APT-{selectedApt.id}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 mt-0.5">
                        {selectedApt.patient?.user?.fullName || 'Patient'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnlockChart(patientCodeInput, true)}
                      className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                    >
                      Unlock Chart
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Patient Code
                    </label>
                    <input
                      type="text"
                      required
                      value={patientCodeInput}
                      onChange={(e) => setPatientCodeInput(e.target.value)}
                      placeholder="e.g., MED-PAT-10001"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Primary Diagnosis
                    </label>
                    <input
                      type="text"
                      required
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="e.g., Normal Vitals - Routine Checkup"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Observed Symptoms
                    </label>
                    <input
                      type="text"
                      required
                      value={symptoms}
                      onChange={(e) => setSymptoms(e.target.value)}
                      placeholder="Chief symptoms noted during exam"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Prescription & Follow-up
                    </label>
                    <textarea
                      rows="3"
                      required
                      value={prescription}
                      onChange={(e) => setPrescription(e.target.value)}
                      placeholder="Medication, dosage frequency, and follow-up instructions..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedApt(null)}
                      className="w-1/3 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-2/3 py-2 text-xs font-medium bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg transition disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Complete & Save'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: PATIENT CHART LOOKUP */}
      {activeTab === 'LOOKUP' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSearchPatient}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-end max-w-2xl"
          >
            <div className="flex-1 w-full">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Search by Patient Code
              </label>
              <input
                type="text"
                required
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                placeholder="e.g., MED-PAT-10001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg cursor-pointer"
            >
              Search Chart
            </button>
          </form>

          {searchedPatient && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <span className="font-mono text-xs text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                    {searchedPatient.patientCode}
                  </span>
                  <h3 className="text-lg font-semibold text-slate-900 mt-1">
                    {searchedPatient.fullName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Gender: {searchedPatient.gender || 'N/A'} · Blood Group:{' '}
                    {searchedPatient.bloodGroup || 'N/A'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUnlockChart(searchedPatient.patientCode, false)}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-teal-800 cursor-pointer"
                  >
                    Request Standard Consent
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUnlockChart(searchedPatient.patientCode, true)}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                  >
                    Break-Glass Emergency Access
                  </button>
                </div>
              </div>

              {accessMode === 'GRANTED' || accessMode === 'EMERGENCY' ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Clinical History ({patientHistory.length} records · Access: {accessMode})
                  </p>
                  {patientHistory.length === 0 ? (
                    <p className="text-sm text-slate-500">No medical records recorded yet.</p>
                  ) : (
                    <div className="grid md:grid-cols-2 gap-4">
                      {patientHistory.map((rec) => (
                        <div
                          key={rec.id}
                          className="border border-slate-200 rounded-lg p-4 bg-slate-50/50"
                        >
                          <div className="flex justify-between text-xs font-mono text-slate-400 mb-1">
                            <span>REC-{rec.id}</span>
                            <span>{rec.visitDate?.slice(0, 10)}</span>
                          </div>
                          <p className="font-semibold text-sm text-slate-900">
                            {rec.diagnosis}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">
                            Symptoms: {rec.symptoms}
                          </p>
                          <p className="text-xs text-slate-700 mt-2 pt-2 border-t border-slate-200">
                            {rec.prescription}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Chart locked ({accessMode}). Click <strong>Request Standard Consent</strong> for patient approval or <strong>Break-Glass Emergency Access</strong> for immediate care.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}