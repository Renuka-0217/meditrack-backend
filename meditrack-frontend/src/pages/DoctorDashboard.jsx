import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import LivingTimeline from '../components/LivingTimeline';
import { exportRecordsToPdf } from '../utils/pdfExport';

const API = 'https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:8081/api/doctor';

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

const getLocalDateKey = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const extractDateKey = (rawValue) => {
  if (!rawValue) return '';
  const str = String(rawValue).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';
  return getLocalDateKey(parsed);
};

const matchesPeriodFilter = (rawValue, filterMode, specificDate) => {
  if (filterMode === 'ALL') return true;
  const dateKey = extractDateKey(rawValue);
  if (!dateKey) return false;

  const now = new Date();
  const todayKey = getLocalDateKey(now);

  const yesterdayObj = new Date(now);
  yesterdayObj.setDate(now.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterdayObj);

  if (filterMode === 'TODAY') return dateKey === todayKey;
  if (filterMode === 'YESTERDAY') return dateKey === yesterdayKey;
  if (filterMode === 'DATE') return specificDate ? dateKey === specificDate : true;

  if (filterMode === 'WEEK') {
    const [y, m, d] = dateKey.split('-').map(Number);
    const itemDate = new Date(y, m - 1, d);
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    return itemDate >= sevenDaysAgo && itemDate <= endOfToday;
  }

  return true;
};

export default function DoctorDashboard() {
  const navigate = useNavigate();

  const [doctorProfile, setDoctorProfile] = useState(null);
  const [authorizedList, setAuthorizedList] = useState([]);
  const [queueSearch, setQueueSearch] = useState('');
  const [activeTab, setActiveTab] = useState('queue'); // queue | lookup
  const [patientCode, setPatientCode] = useState('');
  const [emergencyReason, setEmergencyReason] = useState('');
  const [showEmergencyPrompt, setShowEmergencyPrompt] = useState(false);

  const [patientData, setPatientData] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [historyFilter, setHistoryFilter] = useState('ALL'); // ALL | TODAY | YESTERDAY | WEEK | DATE
  const [historyCustomDate, setHistoryCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );
  const [accessType, setAccessType] = useState(''); // GRANTED | EMERGENCY | PENDING | RESTRICTED
  const [recordSaved, setRecordSaved] = useState(false);

  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [prescription, setPrescription] = useState('');

  const [loading, setLoading] = useState(true);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const getAuthHeaders = () => {
    const currentToken = localStorage.getItem('token');
    return {
      token: currentToken,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentToken}`,
      },
    };
  };

  const fetchDoctorDashboard = useCallback(async () => {
    const { token: currentToken, headers } = getAuthHeaders();
    if (!currentToken) {
      navigate('/login');
      return;
    }

    try {
      const res = await fetch(`${API}/dashboard`, { headers });
      if (res.status === 401 || res.status === 403) {
        localStorage.clear();
        navigate('/login');
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load doctor workspace.');
      }

      setDoctorProfile(data.doctor || null);
      const list = data.patientRequests || data.authorizedPatients || [];
      setAuthorizedList(Array.isArray(list) ? list : []);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchDoctorDashboard();
  }, [fetchDoctorDashboard]);

  const openPatientChart = useCallback(
    async (codeToLoad, preserveSavedState = false) => {
      const cleanCode = String(codeToLoad || patientCode).trim();
      if (!cleanCode) return;

      const { token: currentToken, headers } = getAuthHeaders();
      if (!currentToken) {
        navigate('/login');
        return;
      }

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
          { headers }
        );
        const summary = await searchRes.json().catch(() => ({}));
        if (!searchRes.ok) {
          throw new Error(summary.error || `No patient found with ID: ${cleanCode}`);
        }
        setPatientData(summary);

        const recRes = await fetch(
          `${API}/patients/${encodeURIComponent(cleanCode)}/records`,
          { headers }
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
              'Access restricted: Request patient consent or use Emergency Access.',
          });
        }
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      } finally {
        setLookupLoading(false);
      }
    },
    [navigate, patientCode]
  );

  const handleAcceptRequest = async (accessId, code) => {
    const { token: currentToken, headers } = getAuthHeaders();
    if (!currentToken) {
      navigate('/login');
      return;
    }

    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API}/access/${accessId}/approve`, {
        method: 'PUT',
        headers,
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

  const handleRequestAccess = async (isEmergency = false) => {
    const cleanCode = String(patientData?.patientCode || patientCode).trim();
    if (!cleanCode) return;

    const { token: currentToken, headers } = getAuthHeaders();
    if (!currentToken) {
      navigate('/login');
      return;
    }

    if (isEmergency && !emergencyReason.trim()) {
      setShowEmergencyPrompt(true);
      setMessage({
        type: 'warning',
        text: 'Enter an emergency reason before activating Emergency Override.',
      });
      return;
    }

    setLookupLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API}/access/request`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          patientCode: cleanCode,
          emergency: isEmergency,
          reason: isEmergency ? emergencyReason.trim() : 'Routine patient consultation',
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
    const cleanCode = String(patientData?.patientCode || patientCode).trim();
    if (!cleanCode) return;

    const { token: currentToken, headers } = getAuthHeaders();
    if (!currentToken) {
      navigate('/login');
      return;
    }

    try {
      const res = await fetch(`${API}/records`, {
        method: 'POST',
        headers,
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
        text: 'Clinical note & prescription saved to patient records.',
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
    const ids = filteredPatientRecords.map((rec) => rec.id).filter(Boolean);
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

  const normalizedQueueSearch = queueSearch.trim().toLowerCase();
  const filteredQueueList = authorizedList.filter((item) => {
    if (!normalizedQueueSearch) return true;
    const pat = item.patient || {};
    const haystack = [
      pat.user?.fullName,
      pat.fullName,
      pat.patientCode,
      pat.bloodGroup,
      item.status,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQueueSearch);
  });

  const filteredPatientRecords = patientRecords.filter((rec) =>
    matchesPeriodFilter(
      rec.visitDate || rec.createdAt,
      historyFilter,
      historyCustomDate
    )
  );

  const timelineEvents = filteredPatientRecords.map((rec) => {
    const formattedLoggedBy = formatDoctorName(rec.doctor?.user?.fullName);
    return {
      id: `doc-rec-${rec.id}`,
      type: 'DIAGNOSIS',
      date: rec.visitDate
        ? new Date(rec.visitDate).toLocaleDateString()
        : rec.createdAt
        ? new Date(rec.createdAt).toLocaleDateString()
        : 'Visit Note',
      code: `REC-${rec.id}`,
      title: rec.diagnosis || 'Visit Diagnosis',
      subtitle: formattedLoggedBy
        ? `Logged by ${formattedLoggedBy}`
        : 'Authorized Care Record',
      details: rec.symptoms || 'No symptoms recorded.',
      prescription: rec.prescription || 'None',
      meta: `Access: ${accessType || 'GRANTED'}`,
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
      title={doctorDisplayLabel || 'Doctor Workspace'}
      subtitle={`Patient Care${
        doctorProfile?.specialization ? ` · ${doctorProfile.specialization}` : ''
      } · Review patient requests, check charts, and log prescriptions.`}
      navItems={sidebarNavItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <div className="space-y-6">
        {message.text && (
          <div
            className={`p-4 rounded-2xl border text-xs font-medium flex items-center justify-between gap-3 ${
              message.type === 'error'
                ? 'bg-rose-500/10 border-rose-400/30 text-rose-300'
                : message.type === 'warning'
                ? 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
            }`}
          >
            <span>{message.text}</span>
            <button
              type="button"
              onClick={() => setMessage({ type: '', text: '' })}
              className="text-[11px] underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Total Patients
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
            <p className="text-xs text-slate-400 mt-1">Awaiting your approval</p>
          </div>

          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Active Charts
            </p>
            <p className="text-2xl font-bold text-emerald-300 mt-1 font-mono">
              {grantedCount}
            </p>
            <p className="text-xs text-slate-400 mt-1">Approved / emergency access</p>
          </div>

          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Department
            </p>
            <p className="text-lg font-bold text-cyan-300 mt-1 truncate">
              {doctorProfile?.specialization || 'General OPD'}
            </p>
            <p className="text-xs text-slate-400 mt-1">Verified doctor session</p>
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

        {/* TAB 1: PATIENT REQUESTS & AUTHORIZED QUEUE */}
        {activeTab === 'queue' && (
          <section className="space-y-4">
            {authorizedList.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1120] border border-white/[0.08] rounded-2xl px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Patient Queue ({filteredQueueList.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Search by patient name, patient ID, or blood group.
                  </p>
                </div>

                <div className="relative min-w-[220px] sm:min-w-[260px]">
                  <input
                    type="text"
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    placeholder="Search patient name or ID..."
                    aria-label="Search patient name or ID"
                    className="w-full pl-3.5 pr-8 py-1.5 rounded-xl text-xs bg-[#070B14] text-white placeholder-slate-500 border border-white/15 focus:outline-none focus:border-cyan-400"
                  />
                  {queueSearch && (
                    <button
                      type="button"
                      onClick={() => setQueueSearch('')}
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            )}

            {loading ? (
              <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-10 text-center font-mono text-xs text-slate-400">
                Loading patient requests &amp; queue...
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
                  Look Up Patient by Health ID →
                </button>
              </div>
            ) : filteredQueueList.length === 0 ? (
              <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  No patients matched &ldquo;{queueSearch}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setQueueSearch('')}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-cyan-400/15 text-cyan-300 border border-cyan-400/30 hover:bg-cyan-400/25 cursor-pointer"
                >
                  Reset Search
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {filteredQueueList.map((item, idx) => {
                  const pat = item.patient || {};
                  const code = pat.patientCode || '';
                  const name = pat.user?.fullName || pat.fullName || 'Patient';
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
                            Open Patient Chart →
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

        {/* TAB 2: PATIENT CHART LOOKUP & VISIT NOTE LOGGER */}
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
                  placeholder="Enter Patient Health ID (e.g., MED-PAT-10001)"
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
                    Patient approval is required to view or add records.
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
                      Emergency Access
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
                    placeholder="Enter emergency reason (recorded in hospital activity log)..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-amber-400/40 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRequestAccess(true)}
                    disabled={lookupLoading}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-400 text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    Confirm Emergency Access
                  </button>
                </div>
              )}
            </div>

            {patientData && canWriteRecords && (
              <div className="grid lg:grid-cols-12 gap-8 items-start">
                {/* Left 5 Cols: Collapsed Confirmation OR New Visit Note Form */}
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
                          ✓ Visit note &amp; prescription saved to patient records.
                        </p>
                        <p className="text-slate-300">
                          The updated entry now appears in the patient&apos;s visit history.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRecordSaved(false)}
                          className="flex-1 py-2.5 px-3.5 rounded-xl text-xs font-semibold bg-white/[0.06] text-cyan-300 border border-cyan-400/30 hover:bg-cyan-400/15 transition-all cursor-pointer"
                        >
                          + Add Another Note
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
                          Diagnosis
                        </label>
                        <input
                          type="text"
                          required
                          value={diagnosis}
                          onChange={(e) => setDiagnosis(e.target.value)}
                          placeholder="e.g., Seasonal Fever & Throat Infection"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Symptoms &amp; Checkup Notes
                        </label>
                        <textarea
                          rows="2"
                          value={symptoms}
                          onChange={(e) => setSymptoms(e.target.value)}
                          placeholder="e.g., Mild fever, sore throat, tiredness..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Prescription &amp; Advice
                        </label>
                        <input
                          type="text"
                          required
                          value={prescription}
                          onChange={(e) => setPrescription(e.target.value)}
                          placeholder="e.g., Paracetamol 500mg when needed · Warm fluids"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/10 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 transition-all cursor-pointer"
                      >
                        Save Visit Record →
                      </button>
                    </form>
                  )}
                </div>

                {/* Right 7 Cols: Patient History with Date/Time Filters */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-base font-bold text-white">
                        Authorized Patient History ({filteredPatientRecords.length})
                      </h3>
                      {filteredPatientRecords.length > 0 && (
                        <button
                          type="button"
                          onClick={handleDownloadPatientPdf}
                          disabled={pdfDownloading}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-teal-500/15 text-teal-200 border border-teal-400/35 hover:bg-teal-500/25 transition-all cursor-pointer disabled:opacity-50"
                        >
                          {pdfDownloading ? 'Generating PDF...' : 'Download Records PDF'}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'ALL', label: 'All' },
                        { id: 'TODAY', label: 'Today' },
                        { id: 'YESTERDAY', label: 'Yesterday' },
                        { id: 'WEEK', label: 'Past 7 Days' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHistoryFilter(opt.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                            historyFilter === opt.id
                              ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950'
                              : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-teal-400/35'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}

                      <input
                        type="date"
                        value={historyCustomDate}
                        onChange={(e) => {
                          setHistoryCustomDate(e.target.value);
                          setHistoryFilter('DATE');
                        }}
                        title="Filter patient history by date"
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#070B14] text-white border cursor-pointer ${
                          historyFilter === 'DATE'
                            ? 'border-cyan-400 text-cyan-200'
                            : 'border-white/15 text-slate-300'
                        }`}
                      />
                    </div>
                  </div>

                  {timelineEvents.length === 0 ? (
                    <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3 text-xs text-slate-400">
                      <p>
                        {patientRecords.length === 0
                          ? 'No clinical records found for this patient yet.'
                          : 'No visit records match the selected date or time filter.'}
                      </p>
                      {historyFilter !== 'ALL' && (
                        <button
                          type="button"
                          onClick={() => setHistoryFilter('ALL')}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-teal-400/15 text-teal-300 border border-teal-400/30 hover:bg-teal-400/25 cursor-pointer"
                        >
                          Show All Records
                        </button>
                      )}
                    </div>
                  ) : (
                    <LivingTimeline events={timelineEvents} />
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </Layout>
  );
}