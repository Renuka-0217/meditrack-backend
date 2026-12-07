import { useEffect, useState } from 'react';
import api from '../api/axios';
import Layout from '../components/Layout';

export default function PatientDashboard() {
  const [activeTab, setActiveTab] = useState('BOOK');
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [accessRequests, setAccessRequests] = useState([]);
  const [patientProfile, setPatientProfile] = useState(null);

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('10:00 AM');
  const [reason, setReason] = useState('');

  // Health profile form state
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const timeSlots = [
    '09:30 AM',
    '10:00 AM',
    '11:30 AM',
    '02:00 PM',
    '04:00 PM',
    '05:30 PM',
  ];

  useEffect(() => {
    fetchDoctors();
    fetchAppointments();
    fetchDashboardData();
  }, []);

  const fetchDoctors = async () => {
    try {
      const res = await api.get('/appointments/doctors');
      setDoctors(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError('Unable to load verified doctors.');
    }
  };

  const fetchAppointments = async () => {
    try {
      const res = await api.get('/appointments/patient');
      setAppointments(Array.isArray(res.data) ? res.data : []);
    } catch {
      // Silent if empty
    }
  };

  const fetchDashboardData = async () => {
    try {
      const res = await api.get('/patient/dashboard');
      const p = res.data?.patient;
      if (p) {
        setPatientProfile(p);
        setBloodGroup(p.bloodGroup || '');
        setAllergies(p.allergies || '');
        setChronicConditions(p.chronicConditions || '');
        setEmergencyContact(p.emergencyContact || '');
        setAddress(p.address || '');
      }
      if (Array.isArray(res.data?.medicalRecords)) {
        setRecords(res.data.medicalRecords);
      } else if (Array.isArray(res.data?.records)) {
        setRecords(res.data.records);
      }
      if (Array.isArray(res.data?.accessRequests)) {
        setAccessRequests(res.data.accessRequests);
      }
    } catch {
      // Silent if dashboard has no records yet
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    setSubmitting(true);
    setMessage('');
    setError('');

    try {
      await api.post('/appointments/book', {
        doctorId: selectedDoctor.id,
        appointmentDate,
        timeSlot,
        reason,
      });
      const docName =
        selectedDoctor.fullName || selectedDoctor.user?.fullName || selectedDoctor.name;
      setMessage(
        `Appointment requested with ${docName} for ${appointmentDate} at ${timeSlot}.`
      );
      setReason('');
      setSelectedDoctor(null);
      await fetchAppointments();
      setActiveTab('APPOINTMENTS');
    } catch (err) {
      const errData = err.response?.data;
      setError(
        (typeof errData === 'string' && errData) ||
          errData?.error ||
          errData?.message ||
          'Could not submit booking. Please verify your date and slot.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAppointment = async (id) => {
    try {
      await api.put(`/appointments/${id}/status`, null, {
        params: { status: 'CANCELLED' },
      });
      setMessage('Appointment cancelled.');
      fetchAppointments();
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to cancel this appointment.');
    }
  };

  const handleAccessDecision = async (requestId, status) => {
    setMessage('');
    setError('');
    try {
      await api.put(`/patient/access-requests/${requestId}`, null, {
        params: { status },
      });
      setMessage(`Record access request marked as ${status}.`);
      fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update access permission.');
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    setError('');
    try {
      await api.put('/patient/profile', {
        bloodGroup,
        allergies,
        chronicConditions,
        emergencyContact,
        address,
      });
      setMessage('Health profile updated.');
      fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update health profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status = 'PENDING') => {
    const normalized = status.toUpperCase();
    if (normalized === 'APPROVED' || normalized === 'CONFIRMED' || normalized === 'GRANTED') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    if (normalized === 'COMPLETED') {
      return 'bg-sky-50 text-sky-800 border-sky-200';
    }
    if (normalized === 'CANCELLED' || normalized === 'REJECTED') {
      return 'bg-rose-50 text-rose-800 border-rose-200';
    }
    if (normalized === 'EMERGENCY') {
      return 'bg-orange-50 text-orange-900 border-orange-300';
    }
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  const pendingAccessCount = accessRequests.filter((r) => r.status === 'PENDING').length;

  const specialties = [
    'ALL',
    ...new Set(doctors.map((d) => d.specialization).filter(Boolean)),
  ];

  const filteredDoctors =
    specialtyFilter === 'ALL'
      ? doctors
      : doctors.filter((d) => d.specialization === specialtyFilter);

  return (
    <Layout
      title="Patient Care Workspace"
      subtitle={
        patientProfile?.patientCode
          ? `Patient ID: ${patientProfile.patientCode} · Schedule outpatient visits, manage chart consent, and review records.`
          : 'Schedule outpatient visits, track consultation status, and review clinical records.'
      }
    >
      {/* Workspace Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200 pb-4">
        {[
          { id: 'BOOK', label: 'Book Consultation' },
          { id: 'APPOINTMENTS', label: `My Appointments (${appointments.length})` },
          { id: 'RECORDS', label: `Clinical Records (${records.length})` },
          {
            id: 'CONSENT',
            label:
              pendingAccessCount > 0
                ? `Chart Consent (${pendingAccessCount} Pending)`
                : `Chart Consent (${accessRequests.length})`,
          },
          { id: 'PROFILE', label: 'Health Profile' },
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

      {/* TAB 1: BOOK CONSULTATION */}
      {activeTab === 'BOOK' && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Verified Specialists ({filteredDoctors.length})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {specialties.map((spec) => (
                  <button
                    key={spec}
                    onClick={() => setSpecialtyFilter(spec)}
                    className={`px-3 py-1 rounded-md text-xs font-medium border transition cursor-pointer ${
                      specialtyFilter === spec
                        ? 'bg-[#0F292E] text-white border-[#0F292E]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {spec}
                  </button>
                ))}
              </div>
            </div>

            {filteredDoctors.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                No approved doctors found yet.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {filteredDoctors.map((doc) => {
                  const isSelected = selectedDoctor?.id === doc.id;
                  const docName =
                    doc.fullName || doc.user?.fullName || doc.name || 'Specialist';
                  return (
                    <div
                      key={doc.id}
                      className={`bg-white rounded-xl p-5 border transition ${
                        isSelected
                          ? 'border-teal-700 ring-2 ring-teal-700/15'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-medium rounded bg-teal-50 text-teal-800 border border-teal-200 mb-2">
                            {doc.specialization || 'General Practice'}
                          </span>
                          <h3 className="font-semibold text-slate-900 text-base">
                            {docName.startsWith('Dr.') ? docName : `Dr. ${docName}`}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {doc.experienceYears || 3}+ years · {doc.hospitalName || 'OPD Clinic'}
                          </p>
                        </div>
                        <span className="font-mono text-xs text-slate-400">
                          #{doc.id}
                        </span>
                      </div>

                      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-emerald-700 font-medium">
                          ● {doc.availableDays || 'Available for OPD'}
                        </span>
                        <button
                          onClick={() => setSelectedDoctor(doc)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                            isSelected
                              ? 'bg-teal-800 text-white'
                              : 'bg-slate-900 text-white hover:bg-teal-800'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Select Slot'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 sticky top-24">
            <h2 className="text-base font-semibold text-slate-900">
              Schedule Consultation
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Select a physician from the directory to confirm your visit slot.
            </p>

            {!selectedDoctor ? (
              <div className="border border-dashed border-slate-300 rounded-lg p-6 text-center text-xs text-slate-500 bg-slate-50/70">
                Click <span className="font-semibold text-slate-700">Select Slot</span> on any doctor card to start booking.
              </div>
            ) : (
              <form onSubmit={handleBook} className="space-y-4">
                <div className="p-3 rounded-lg bg-teal-50/70 border border-teal-200">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-teal-800">
                    Selected Physician
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {selectedDoctor.fullName ||
                      selectedDoctor.user?.fullName ||
                      selectedDoctor.name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {selectedDoctor.specialization}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Consultation Date
                  </label>
                  <input
                    type="date"
                    required
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Preferred Time Slot
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {timeSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`py-1.5 px-2 text-xs font-mono rounded-md border transition cursor-pointer ${
                          timeSlot === slot
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Reason for Visit
                  </label>
                  <textarea
                    rows="3"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Briefly describe your symptoms or follow-up need..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDoctor(null)}
                    className="w-1/3 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-2/3 py-2 text-xs font-medium bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg transition disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Booking...' : 'Confirm Appointment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MY APPOINTMENTS */}
      {activeTab === 'APPOINTMENTS' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Consultation Schedule & History
            </h2>
            <button
              onClick={fetchAppointments}
              className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {appointments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No appointments booked yet. Switch to{' '}
              <span className="font-semibold text-slate-700">Book Consultation</span> to schedule one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-6">Ref ID</th>
                    <th className="py-3 px-6">Physician</th>
                    <th className="py-3 px-6">Date & Time</th>
                    <th className="py-3 px-6">Reason</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {appointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-500">
                        APT-{apt.id}
                      </td>
                      <td className="py-3.5 px-6 font-medium text-slate-900">
                        {apt.doctor?.user?.fullName ||
                          apt.doctor?.fullName ||
                          apt.doctor?.name ||
                          apt.doctorName ||
                          'Assigned Physician'}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-700">
                        {apt.appointmentDate} · {apt.timeSlot || 'OPD'}
                      </td>
                      <td className="py-3.5 px-6 text-slate-600 max-w-xs truncate">
                        {apt.reason || 'General Consultation'}
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-mono font-medium border ${getStatusBadge(
                            apt.status
                          )}`}
                        >
                          {apt.status || 'PENDING'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {(apt.status === 'PENDING' || !apt.status) && (
                          <button
                            onClick={() => handleCancelAppointment(apt.id)}
                            className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CLINICAL RECORDS */}
      {activeTab === 'RECORDS' && (
        <div className="grid md:grid-cols-2 gap-4">
          {records.length === 0 ? (
            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No clinical notes or diagnostic reports uploaded to your chart yet.
            </div>
          ) : (
            records.map((rec) => (
              <div
                key={rec.id}
                className="bg-white border border-slate-200 rounded-xl p-5"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                    REC-{rec.id}
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {rec.visitDate?.slice(0, 10) || rec.createdAt?.slice(0, 10) || 'Recent'}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-900 text-base">
                  {rec.diagnosis || 'Clinical Visit Summary'}
                </h3>
                {rec.symptoms && (
                  <p className="text-xs text-slate-500 mt-1">
                    Symptoms: {rec.symptoms}
                  </p>
                )}
                <p className="text-sm text-slate-700 mt-3 pt-3 border-t border-slate-100 leading-relaxed">
                  {rec.prescription || 'Consultation recorded.'}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: CHART CONSENT & ACCESS REQUESTS */}
      {activeTab === 'CONSENT' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Clinical Record Access & Consent Log
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Approve or revoke physician access to your medical history.
              </p>
            </div>
            <button
              onClick={fetchDashboardData}
              className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {accessRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No chart access requests logged yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {accessRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-sm text-slate-900">
                        Dr. {req.doctor?.user?.fullName || 'Physician'}
                      </span>
                      <span className="text-xs text-slate-500">
                        ({req.doctor?.specialization || 'Specialist'})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border ${getStatusBadge(
                          req.status
                        )}`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-500">
                      Requested: {req.requestedAt?.replace('T', ' ').slice(0, 16) || 'Recent'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {req.status === 'PENDING' && (
                      <>
                        <button
                          onClick={() => handleAccessDecision(req.id, 'GRANTED')}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0F766E] text-white hover:bg-[#115E59] cursor-pointer"
                        >
                          Grant Access
                        </button>
                        <button
                          onClick={() => handleAccessDecision(req.id, 'REJECTED')}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Deny
                        </button>
                      </>
                    )}
                    {req.status === 'GRANTED' && (
                      <button
                        onClick={() => handleAccessDecision(req.id, 'REJECTED')}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        Revoke Access
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: HEALTH PROFILE */}
      {activeTab === 'PROFILE' && (
        <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Clinical Intake & Emergency Profile
          </h2>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            Keep your blood group, known allergies, and emergency contact current for attending physicians.
          </p>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Blood Group
                </label>
                <input
                  type="text"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  placeholder="e.g., O+"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Name & phone number"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Known Allergies
              </label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g., Penicillin, Peanuts, or None"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chronic Conditions
              </label>
              <input
                type="text"
                value={chronicConditions}
                onChange={(e) => setChronicConditions(e.target.value)}
                placeholder="e.g., Mild Hypertension, Asthma, or None"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Residential Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="City, State"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg transition disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Health Profile'}
            </button>
          </form>
        </div>
      )}
    </Layout>
  );
}