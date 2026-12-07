import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LivingTimeline from '../components/LivingTimeline';

const API = 'http://localhost:8081/api/doctor';

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  const [appointments, setAppointments] = useState([]);
  const [activeTab, setActiveTab] = useState('queue'); // queue | lookup
  const [patientCode, setPatientCode] = useState('');
  const [patientData, setPatientData] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [accessType, setAccessType] = useState(''); // GRANTED | EMERGENCY

  const [diagnosis, setDiagnosis] = useState('');
  const [prescription, setPrescription] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(true);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const fetchAppointments = async () => {
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const res = await fetch(`${API}/appointments`, { headers: authHeaders });
      if (res.status === 401 || res.status === 403) {
        localStorage.clear();
        navigate('/login');
        return;
      }
      if (res.ok) {
        setAppointments(await res.json());
      }
    } catch {
      setMessage({ type: 'error', text: 'Unable to sync OPD schedule with backend.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleUpdateStatus = async (appointmentId, status) => {
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API}/appointments/${appointmentId}/status`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update appointment status');
      setMessage({ type: 'success', text: `Appointment marked as ${status}.` });
      fetchAppointments();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handlePatientLookup = async (e, isEmergency = false) => {
    if (e) e.preventDefault();
    if (!patientCode.trim()) return;

    setLookupLoading(true);
    setMessage({ type: '', text: '' });
    setPatientData(null);
    setPatientRecords([]);

    try {
      const url = isEmergency
        ? `${API}/patients/${patientCode.trim()}/emergency`
        : `${API}/patients/${patientCode.trim()}`;

      const res = await fetch(url, {
        method: isEmergency ? 'POST' : 'GET',
        headers: authHeaders,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message ||
            data.error ||
            'Access restricted: Patient consent required (or use Break-Glass Emergency Override).'
        );
      }

      setPatientData(data.patient || data);
      setPatientRecords(data.records || []);
      setAccessType(isEmergency ? 'EMERGENCY' : 'GRANTED');
      if (isEmergency) {
        setMessage({
          type: 'warning',
          text: 'Emergency Break-Glass access unlocked. Event logged in administrative audit trail.',
        });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleAddRecord = async (e) => {
    e.preventDefault();
    if (!patientData) return;

    try {
      const res = await fetch(`${API}/records`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          patientCode: patientData.patientCode || patientCode.trim(),
          diagnosis,
          prescription,
          notes,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to save clinical record');

      setMessage({ type: 'success', text: 'Clinical note & prescription synced to patient vault.' });
      setDiagnosis('');
      setPrescription('');
      setNotes('');
      handlePatientLookup(null, accessType === 'EMERGENCY');
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const timelineEvents = patientRecords.map((rec) => ({
    id: `doc-rec-${rec.id}`,
    type: 'DIAGNOSIS',
    date: rec.createdAt ? new Date(rec.createdAt).toLocaleDateString() : 'Clinical Note',
    code: `REC-${rec.id}`,
    title: rec.diagnosis || 'Clinical Diagnosis',
    subtitle: rec.doctorName ? `Logged by Dr. ${rec.doctorName}` : 'Authorized EHR Record',
    details: rec.notes || 'No additional clinical remarks.',
    prescription: rec.prescription || 'None',
    meta: `Access Mode: ${accessType || 'GRANTED'}`,
  }));

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 relative overflow-x-hidden selection:bg-cyan-400 selection:text-slate-950">
      {/* Ambient Glow */}
      <div className="pointer-events-none absolute -top-32 -left-32 w-[460px] h-[460px] rounded-full bg-cyan-500/12 blur-[130px]" />
      <div className="pointer-events-none absolute top-1/3 -right-32 w-[420px] h-[420px] rounded-full bg-teal-500/12 blur-[130px]" />

      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#070B14]/85 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-400 to-teal-300 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center">
                MT
              </div>
              <span className="font-bold text-white text-base">MediTrack</span>
            </Link>
            <span className="hidden sm:inline-block font-mono text-[11px] px-2.5 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
              PHYSICIAN WORKSPACE
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline font-mono text-xs text-slate-400">
              {localStorage.getItem('email')}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/30 hover:bg-rose-500/25 transition-all cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-6 py-8 space-y-8">
        {message.text && (
          <div
            className={`p-4 rounded-2xl border text-xs font-medium ${
              message.type === 'error'
                ? 'bg-rose-500/10 border-rose-400/30 text-rose-300'
                : message.type === 'warning'
                ? 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Top Header + Tabs */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs text-cyan-300 uppercase tracking-wider">
              Clinical Operations
            </span>
            <h1 className="text-3xl font-extrabold text-white mt-1">
              Physician Command Center
            </h1>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('queue')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'queue'
                  ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/20'
                  : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-cyan-400/40'
              }`}
            >
              OPD Queue ({appointments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lookup')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'lookup'
                  ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/20'
                  : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-cyan-400/40'
              }`}
            >
              Patient Chart Lookup
            </button>
          </div>
        </section>

        {/* TAB 1: OPD APPOINTMENT QUEUE */}
        {activeTab === 'queue' && (
          <section className="space-y-4">
            {loading ? (
              <div className="glass-tile rounded-2xl p-10 text-center font-mono text-xs text-slate-400">
                Loading outpatient schedule...
              </div>
            ) : appointments.length === 0 ? (
              <div className="glass-tile rounded-2xl p-8 text-center text-xs text-slate-400">
                No outpatient appointments scheduled yet.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {appointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="glass-tile rounded-2xl p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="text-cyan-300">APT-{apt.id}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold ${
                            apt.status === 'COMPLETED'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : apt.status === 'CANCELLED'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {apt.status || 'SCHEDULED'}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-white">
                        {apt.patientName || 'Outpatient'}
                        {apt.patientCode && (
                          <span className="ml-2 font-mono text-xs text-teal-300">
                            ({apt.patientCode})
                          </span>
                        )}
                      </h3>

                      <p className="text-xs text-slate-300">{apt.reason}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        Slot: {apt.appointmentDate}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                      {apt.patientCode && (
                        <button
                          type="button"
                          onClick={() => {
                            setPatientCode(apt.patientCode);
                            setActiveTab('lookup');
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-400/15 text-cyan-300 border border-cyan-400/30 hover:bg-cyan-400/25 cursor-pointer"
                        >
                          Open Chart →
                        </button>
                      )}
                      {apt.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(apt.id, 'COMPLETED')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-400 text-slate-950 hover:brightness-110 cursor-pointer"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PATIENT CHART LOOKUP & CLINICAL NOTE LOGGER */}
        {activeTab === 'lookup' && (
          <section className="space-y-8">
            {/* Search Bar */}
            <div className="glass-tile rounded-2xl p-6">
              <form
                onSubmit={(e) => handlePatientLookup(e, false)}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  required
                  value={patientCode}
                  onChange={(e) => setPatientCode(e.target.value)}
                  placeholder="Enter Patient Clinical ID (e.g., MED-PAT-10001)"
                  className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-white/10 font-mono text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="px-5 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 hover:brightness-110 cursor-pointer"
                >
                  {lookupLoading ? 'Checking Consent...' : 'Access Authorized Chart'}
                </button>
                <button
                  type="button"
                  onClick={() => handlePatientLookup(null, true)}
                  disabled={lookupLoading}
                  className="px-4 py-3 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-400/35 hover:bg-amber-500/25 cursor-pointer"
                >
                  Break-Glass Emergency
                </button>
              </form>
            </div>

            {patientData && (
              <div className="grid lg:grid-cols-12 gap-8 items-start">
                {/* Left 5 Cols: Add New Clinical Note */}
                <div className="lg:col-span-5 glass-tile rounded-2xl p-6 space-y-4">
                  <div className="pb-3 border-b border-white/10 flex items-center justify-between">
                    <div>
                      <span className="font-mono text-[11px] text-teal-300">
                        {patientData.patientCode || patientCode}
                      </span>
                      <h2 className="text-lg font-bold text-white">
                        {patientData.fullName || 'Patient Chart'}
                      </h2>
                    </div>
                    <span
                      className={`font-mono text-[10px] font-bold px-2.5 py-1 rounded-full ${
                        accessType === 'EMERGENCY'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                      }`}
                    >
                      {accessType}
                    </span>
                  </div>

                  <form onSubmit={handleAddRecord} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Clinical Diagnosis
                      </label>
                      <input
                        type="text"
                        required
                        value={diagnosis}
                        onChange={(e) => setDiagnosis(e.target.value)}
                        placeholder="e.g., Acute Viral Pharyngitis"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Medication / Prescription
                      </label>
                      <input
                        type="text"
                        required
                        value={prescription}
                        onChange={(e) => setPrescription(e.target.value)}
                        placeholder="e.g., Paracetamol 500mg SOS · Warm saline gargles"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Clinical Observations &amp; Follow-up
                      </label>
                      <textarea
                        rows="3"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Vitals, examination summary, and follow-up schedule..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 transition-all cursor-pointer"
                    >
                      Save Clinical Record →
                    </button>
                  </form>
                </div>

                {/* Right 7 Cols: Longitudinal Patient History */}
                <div className="lg:col-span-7 space-y-4">
                  <h3 className="text-lg font-bold text-white">
                    Authorized Patient History ({patientRecords.length})
                  </h3>
                  <LivingTimeline events={timelineEvents} />
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}