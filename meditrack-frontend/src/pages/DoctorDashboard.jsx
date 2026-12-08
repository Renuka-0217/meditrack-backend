import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import LivingTimeline from '../components/LivingTimeline';
import { exportRecordsToPdf } from '../utils/pdfExport';

const API = 'http://localhost:8081/api/doctor';

const PATIENT_AVATARS = [
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
];

const formatDoctorName = (name) => {
  if (!name || !name.trim()) return '';
  const clean = name.trim();
  return clean.toLowerCase().startsWith('dr.') ? clean : `Dr. ${clean}`;
};

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  const [doctorProfile, setDoctorProfile] = useState(null);
  const [authorizedList, setAuthorizedList] = useState([]);
  const [activeTab, setActiveTab] = useState('queue'); // queue | lookup
  const [patientCode, setPatientCode] = useState('');
  const [emergencyReason, setEmergencyReason] = useState('');
  const [showEmergencyPrompt, setShowEmergencyPrompt] = useState(false);

  const [patientData, setPatientData] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [accessType, setAccessType] = useState(''); // GRANTED | EMERGENCY | PENDING | RESTRICTED
  const [recordSaved, setRecordSaved] = useState(false);

  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [prescription, setPrescription] = useState('');

  const [loading, setLoading] = useState(true);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const fetchDoctorDashboard = async () => {
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const res = await fetch(`${API}/dashboard`, { headers: authHeaders });
      if (res.status === 401 || res.status === 403) {
        localStorage.clear();
        navigate('/login');
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load physician workspace.');
      }

      setDoctorProfile(data.doctor || null);
      const list = data.patientRequests || data.authorizedPatients || [];
      setAuthorizedList(Array.isArray(list) ? list : []);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctorDashboard();
  }, []);

  const handleAcceptRequest = async (accessId, code) => {
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API}/access/${accessId}/approve`, {
        method: 'PUT',
        headers: authHeaders,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to accept patient request');
      }

      setMessage({
        type: 'success',
        text: data.message || 'Patient request accepted!',
      });
      await fetchDoctorDashboard();
      if (code) {
        setPatientCode(code);
        setActiveTab('lookup');
        await openPatientChart(code, false);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const openPatientChart = async (codeToLoad, preserveSavedState = false) => {
    const cleanCode = (codeToLoad || patientCode).trim();
    if (!cleanCode) return;

    setLookupLoading(true);
    if (!preserveSavedState) {
      setMessage({ type: '', text: '' });
      setRecordSaved(false);
    }
    setPatientData(null);
    setPatientRecords([]);
    setAccessType('');

    try {
      const searchRes = await fetch(
        `${API}/patients/search?patientCode=${encodeURIComponent(cleanCode)}`,
        { headers: authHeaders }
      );
      const summary = await searchRes.json().catch(() => ({}));
      if (!searchRes.ok) {
        throw new Error(summary.error || `No patient found with ID: ${cleanCode}`);
      }
      setPatientData(summary);

      const recRes = await fetch(
        `${API}/patients/${encodeURIComponent(cleanCode)}/records`,
        { headers: authHeaders }
      );
      const recData = await recRes.json().catch(() => ({}));

      if (recRes.ok) {
        setPatientRecords(Array.isArray(recData.records) ? recData.records : []);
        setAccessType(recData.accessMode || 'GRANTED');
      } else {
        setAccessType('RESTRICTED');
        setMessage({
          type: 'warning',
          text:
            recData.error ||
            'Access restricted: Request patient consent or use Break-Glass Emergency Access.',
        });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleRequestAccess = async (isEmergency = false) => {
    const cleanCode = (patientData?.patientCode || patientCode).trim();
    if (!cleanCode) return;

    if (isEmergency && !emergencyReason.trim()) {
      setShowEmergencyPrompt(true);
      setMessage({
        type: 'warning',
        text: 'Enter a clinical emergency reason before activating Break-Glass override.',
      });
      return;
    }

    setLookupLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API}/access/request`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          patientCode: cleanCode,
          emergency: isEmergency,
          reason: isEmergency ? emergencyReason.trim() : 'Routine clinical consultation',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit access request');
      }

      setShowEmergencyPrompt(false);
      setEmergencyReason('');
      setMessage({
        type: isEmergency ? 'warning' : 'success',
        text: data.message || 'Access request processed.',
      });
      fetchDoctorDashboard();

      if (isEmergency) {
        await openPatientChart(cleanCode, false);
      } else {
        setAccessType('PENDING');
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleAddRecord = async (e) => {
    e.preventDefault();
    const cleanCode = (patientData?.patientCode || patientCode).trim();
    if (!cleanCode) return;

    try {
      const res = await fetch(`${API}/records`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          patientCode: cleanCode,
          diagnosis,
          symptoms,
          prescription,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save clinical record');

      setDiagnosis('');
      setSymptoms('');
      setPrescription('');
      setRecordSaved(true);
      setMessage({
        type: 'success',
        text: 'Clinical note & prescription synced to patient vault.',
      });
      await openPatientChart(cleanCode, true);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleReturnToQueue = () => {
    setPatientData(null);
    setPatientRecords([]);
    setPatientCode('');
    setRecordSaved(false);
    setMessage({ type: '', text: '' });
    setActiveTab('queue');
    fetchDoctorDashboard();
  };

  const handleDownloadPatientPdf = async () => {
    const ids = patientRecords.map((rec) => rec.id).filter(Boolean);
    if (ids.length === 0) {
      setMessage({ type: 'error', text: 'No patient records available to export as PDF.' });
      return;
    }

    setPdfDownloading(true);
    try {
      await exportRecordsToPdf(ids);
      setMessage({ type: 'success', text: 'Patient medical records PDF downloaded.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPdfDownloading(false);
    }
  };

  const rawDoctorName =
    doctorProfile?.user?.fullName ||
    doctorProfile?.fullName ||
    localStorage.getItem('fullName') ||
    '';
  const doctorEmail =
    doctorProfile?.user?.email || localStorage.getItem('email') || '';
  const doctorDisplayLabel = formatDoctorName(rawDoctorName) || doctorEmail;

  const pendingCount = authorizedList.filter((i) => i.status === 'PENDING').length;
  const grantedCount = authorizedList.filter(
    (i) => i.status === 'GRANTED' || i.status === 'EMERGENCY'
  ).length;
  const canWriteRecords = accessType === 'GRANTED' || accessType === 'EMERGENCY';

  const timelineEvents = patientRecords.map((rec) => {
    const formattedLoggedBy = formatDoctorName(rec.doctor?.user?.fullName);
    return {
      id: `doc-rec-${rec.id}`,
      type: 'DIAGNOSIS',
      date: rec.visitDate
        ? new Date(rec.visitDate).toLocaleDateString()
        : rec.createdAt
        ? new Date(rec.createdAt).toLocaleDateString()
        : 'Clinical Note',
      code: `REC-${rec.id}`,
      title: rec.diagnosis || 'Clinical Diagnosis',
      subtitle: formattedLoggedBy
        ? `Logged by ${formattedLoggedBy}`
        : 'Authorized EHR Record',
      details: rec.symptoms || 'No symptoms recorded.',
      prescription: rec.prescription || 'None',
      meta: `Access Mode: ${accessType || 'GRANTED'}`,
    };
  });

  const sidebarNavItems = [
    {
      id: 'queue',
      label: 'Patient Queue',
      icon: '◈',
      badge: authorizedList.length,
    },
    {
      id: 'lookup',
      label: 'Chart Lookup',
      icon: '⌕',
      badge: patientData ? '1' : null,
    },
  ];

  return (
    <Layout
      title={doctorDisplayLabel || 'Physician Command Center'}
      subtitle={`Clinical Operations${
        doctorProfile?.specialization ? ` · ${doctorProfile.specialization}` : ''
      } · Review consent requests, inspect patient charts, and log prescriptions.`}
      navItems={sidebarNavItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <div className="space-y-6">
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

        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Total Roster
            </p>
            <p className="text-2xl font-bold text-white mt-1 font-mono">
              {authorizedList.length}
            </p>
            <p className="text-xs text-slate-400 mt-1">Assigned &amp; requested charts</p>
          </div>

          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Pending Requests
            </p>
            <p className="text-2xl font-bold text-amber-300 mt-1 font-mono">
              {pendingCount}
            </p>
            <p className="text-xs text-slate-400 mt-1">Awaiting physician approval</p>
          </div>

          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Active Charts
            </p>
            <p className="text-2xl font-bold text-emerald-300 mt-1 font-mono">
              {grantedCount}
            </p>
            <p className="text-xs text-slate-400 mt-1">Authorized / emergency access</p>
          </div>

          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Department
            </p>
            <p className="text-lg font-bold text-cyan-300 mt-1 truncate">
              {doctorProfile?.specialization || 'General OPD'}
            </p>
            <p className="text-xs text-slate-400 mt-1">Verified clinical session</p>
          </div>
        </div>

        {/* Workspace Tab Bar */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/15'
                : 'bg-[#0B1120] text-slate-300 border border-white/10 hover:border-cyan-400/40'
            }`}
          >
            Patient Requests &amp; Queue ({authorizedList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lookup')}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'lookup'
                ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/15'
                : 'bg-[#0B1120] text-slate-300 border border-white/10 hover:border-cyan-400/40'
            }`}
          >
            Patient Chart Lookup
          </button>
        </div>

        {/* TAB 1: PATIENT REQUESTS & AUTHORIZED ROSTER */}
        {activeTab === 'queue' && (
          <section className="space-y-4">
            {loading ? (
              <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-10 text-center font-mono text-xs text-slate-400">
                Loading patient requests &amp; roster...
              </div>
            ) : authorizedList.length === 0 ? (
              <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  No patient requests or active consultations yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('lookup')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-400/15 text-cyan-300 border border-cyan-400/30 hover:bg-cyan-400/25 cursor-pointer"
                >
                  Look Up Patient by Clinical ID →
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {authorizedList.map((item, idx) => {
                  const pat = item.patient || {};
                  const code = pat.patientCode || '';
                  const name = pat.user?.fullName || 'Patient';
                  const isPending = item.status === 'PENDING';
                  const avatar =
                    pat.avatarUrl || PATIENT_AVATARS[(pat.id || idx) % PATIENT_AVATARS.length];

                  return (
                    <div
                      key={item.id}
                      className="bg-[#0B1120] border border-white/[0.08] hover:border-teal-400/30 rounded-2xl p-5 flex flex-col justify-between space-y-4 transition"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-teal-300">{code}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold ${
                              item.status === 'GRANTED'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : item.status === 'EMERGENCY'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-cyan-500/15 text-cyan-300'
                            }`}
                          >
                            {isPending ? 'NEW REQUEST (PENDING)' : item.status}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <img
                            src={avatar}
                            alt={name}
                            className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-400/30 shrink-0"
                          />
                          <div>
                            <h3 className="text-base font-bold text-white">{name}</h3>
                            <p className="font-mono text-[11px] text-slate-400">
                              {pat.bloodGroup ? `Blood Group: ${pat.bloodGroup} · ` : ''}
                              {pat.gender || 'Registered Patient'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-white/10">
                        {isPending ? (
                          <button
                            type="button"
                            onClick={() => handleAcceptRequest(item.id, code)}
                            className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-400 text-slate-950 hover:brightness-110 cursor-pointer"
                          >
                            ✓ Accept Request &amp; Open Chart
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setPatientCode(code);
                              setActiveTab('lookup');
                              openPatientChart(code, false);
                            }}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 cursor-pointer"
                          >
                            Open Clinical Chart →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PATIENT CHART LOOKUP & CLINICAL NOTE LOGGER */}
        {activeTab === 'lookup' && (
          <section className="space-y-8">
            <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-6 space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  openPatientChart(patientCode, false);
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  required
                  value={patientCode}
                  onChange={(e) => setPatientCode(e.target.value)}
                  placeholder="Enter Patient Clinical ID (e.g., MED-PAT-10001)"
                  className="flex-1 px-4 py-3 rounded-xl bg-[#070B14] border border-white/10 font-mono text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="px-5 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 hover:brightness-110 cursor-pointer"
                >
                  {lookupLoading ? 'Checking Consent...' : 'Lookup Patient Chart'}
                </button>
              </form>

              {patientData && !canWriteRecords && (
                <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-300">
                    Found <span className="font-bold text-white">{patientData.fullName}</span> (
                    <span className="font-mono text-teal-300">{patientData.patientCode}</span>).
                    Consent is required to view or add records.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRequestAccess(false)}
                      disabled={lookupLoading}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-400 text-slate-950 hover:brightness-110 cursor-pointer"
                    >
                      Request Patient Consent
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEmergencyPrompt((v) => !v)}
                      disabled={lookupLoading}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-400/35 hover:bg-amber-500/25 cursor-pointer"
                    >
                      Break-Glass Emergency
                    </button>
                  </div>
                </div>
              )}

              {showEmergencyPrompt && (
                <div className="pt-3 border-t border-amber-400/25 flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={emergencyReason}
                    onChange={(e) => setEmergencyReason(e.target.value)}
                    placeholder="Mandatory emergency justification (logged in audit trail)..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-amber-400/40 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRequestAccess(true)}
                    disabled={lookupLoading}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-400 text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    Confirm Emergency Override
                  </button>
                </div>
              )}
            </div>

            {patientData && canWriteRecords && (
              <div className="grid lg:grid-cols-12 gap-8 items-start">
                {/* Left 5 Cols: Collapsed Confirmation OR New Clinical Note Form */}
                <div className="lg:col-span-5 bg-[#0B1120] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                  <div className="pb-3 border-b border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <img
                        src={PATIENT_AVATARS[0]}
                        alt={patientData.fullName || 'Patient'}
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-400/30"
                      />
                      <div>
                        <span className="font-mono text-[11px] text-teal-300">
                          {patientData.patientCode || patientCode}
                        </span>
                        <h2 className="text-lg font-bold text-white">
                          {patientData.fullName || 'Patient Chart'}
                        </h2>
                      </div>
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

                  {recordSaved ? (
                    <div className="space-y-4 pt-1">
                      <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-200 space-y-1">
                        <p className="font-bold text-emerald-300">
                          ✓ Clinical note &amp; prescription synced to patient vault.
                        </p>
                        <p className="text-slate-300">
                          The updated entry now appears in the patient&apos;s longitudinal history.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRecordSaved(false)}
                          className="flex-1 py-2.5 px-3.5 rounded-xl text-xs font-semibold bg-white/[0.06] text-cyan-300 border border-cyan-400/30 hover:bg-cyan-400/15 transition-all cursor-pointer"
                        >
                          + Add Another Clinical Note
                        </button>
                        <button
                          type="button"
                          onClick={handleReturnToQueue}
                          className="flex-1 py-2.5 px-3.5 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 transition-all cursor-pointer"
                        >
                          Done / Back to Queue
                        </button>
                      </div>
                    </div>
                  ) : (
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
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Symptoms &amp; Clinical Observations
                        </label>
                        <textarea
                          rows="2"
                          value={symptoms}
                          onChange={(e) => setSymptoms(e.target.value)}
                          placeholder="e.g., Fever 100.4F, sore throat, mild fatigue..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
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
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/10 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 transition-all cursor-pointer"
                      >
                        Save Clinical Record →
                      </button>
                    </form>
                  )}
                </div>

                {/* Right 7 Cols: Longitudinal Patient History */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-white">
                      Authorized Patient History ({patientRecords.length})
                    </h3>
                    {patientRecords.length > 0 && (
                      <button
                        type="button"
                        onClick={handleDownloadPatientPdf}
                        disabled={pdfDownloading}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-teal-500/15 text-teal-200 border border-teal-400/35 hover:bg-teal-500/25 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {pdfDownloading ? 'Generating PDF...' : 'Download Records PDF'}
                      </button>
                    )}
                  </div>
                  <LivingTimeline events={timelineEvents} />
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </Layout>
  );
}