import { useEffect, useState } from 'react';
import api from '../api/axios';
import Layout from '../components/Layout';
import PatientIdCard from '../components/PatientIdCard';
import { exportRecordsToPdf } from '../utils/pdfExport';
import ReportComparisonModal from '../components/ReportComparisonModal';
import AiHealthAssistant from '../components/AiHealthAssistant';

const formatDoctorTitle = (name) => {
  if (!name || !name.trim()) return 'Assigned Physician';
  const clean = name.trim();
  return clean.toLowerCase().startsWith('dr.') ? clean : `Dr. ${clean}`;
};

const DOCTOR_AVATARS = [
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=300&q=80',
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

const getDoctorAvatar = (doc, idx = 0) =>
  doc?.avatarUrl || DOCTOR_AVATARS[(doc?.id || idx) % DOCTOR_AVATARS.length];

const getLocalDateKey = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const extractDateKey = (rawValue) => {
  if (!rawValue) return '';
  const str = String(rawValue);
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

  const tomorrowObj = new Date(now);
  tomorrowObj.setDate(now.getDate() + 1);
  const tomorrowKey = getLocalDateKey(tomorrowObj);

  const yesterdayObj = new Date(now);
  yesterdayObj.setDate(now.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterdayObj);

  if (filterMode === 'TODAY') return dateKey === todayKey;
  if (filterMode === 'TOMORROW') return dateKey === tomorrowKey;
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

export default function PatientDashboard() {
  const [activeTab, setActiveTab] = useState('BOOK');
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [accessRequests, setAccessRequests] = useState([]);
  const [patientProfile, setPatientProfile] = useState(null);

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [doctorSearch, setDoctorSearch] = useState('');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('10:00 AM');
  const [reason, setReason] = useState('');

  // Appointments filter state
  const [appointmentFilter, setAppointmentFilter] = useState('ALL'); // ALL | TODAY | TOMORROW | YESTERDAY | WEEK | DATE
  const [appointmentCustomDate, setAppointmentCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );

  // Clinical records filter state
  const [recordFilter, setRecordFilter] = useState('ALL'); // ALL | TODAY | YESTERDAY | TOMORROW | WEEK | DATE
  const [recordCustomDate, setRecordCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );

  // Health profile form state
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');

  const [chartRange, setChartRange] = useState('6M'); // 3M | 6M | ALL
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pdfBusyId, setPdfBusyId] = useState(null);
  const [showCompareModal, setShowCompareModal] = useState(false);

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
      const docName = formatDoctorTitle(
        selectedDoctor.fullName || selectedDoctor.user?.fullName || selectedDoctor.name
      );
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
      setMessage('Health profile updated and synced to your Digital Health Pass.');
      fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update health profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (ids, keyLabel = 'ALL') => {
    setError('');
    setPdfBusyId(keyLabel);
    try {
      await exportRecordsToPdf(ids);
      setMessage('Medical record PDF downloaded.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPdfBusyId(null);
    }
  };

  const getStatusBadge = (status = 'PENDING') => {
    const normalized = status.toUpperCase();
    if (normalized === 'APPROVED' || normalized === 'CONFIRMED' || normalized === 'GRANTED') {
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
    }
    if (normalized === 'COMPLETED') {
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30';
    }
    if (normalized === 'CANCELLED' || normalized === 'REJECTED') {
      return 'bg-rose-500/15 text-rose-300 border-rose-400/30';
    }
    if (normalized === 'EMERGENCY') {
      return 'bg-amber-500/15 text-amber-300 border-amber-400/35';
    }
    return 'bg-amber-500/15 text-amber-200 border-amber-400/30';
  };

  const pendingAccessCount = accessRequests.filter((r) => r.status === 'PENDING').length;
  const grantedAccessCount = accessRequests.filter((r) => r.status === 'GRANTED').length;

  const patientFullName =
    patientProfile?.user?.fullName ||
    patientProfile?.fullName ||
    localStorage.getItem('fullName') ||
    'MediTrack Patient';

  const patientEmail =
    patientProfile?.user?.email ||
    localStorage.getItem('email') ||
    'patient@meditrack.org';

  const specialties = [
    'ALL',
    ...new Set(doctors.map((d) => d.specialization).filter(Boolean)),
  ];

  const normalizedDoctorSearch = doctorSearch.trim().toLowerCase();
  const filteredDoctors = doctors.filter((d) => {
    const matchesSpec = specialtyFilter === 'ALL' || d.specialization === specialtyFilter;
    if (!matchesSpec) return false;
    if (!normalizedDoctorSearch) return true;

    const searchableText = [
      d.fullName,
      d.user?.fullName,
      d.name,
      d.specialization,
      d.hospitalName,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return searchableText.includes(normalizedDoctorSearch);
  });

  const filteredAppointments = appointments.filter((apt) =>
    matchesPeriodFilter(
      apt.appointmentDate || apt.createdAt,
      appointmentFilter,
      appointmentCustomDate
    )
  );

  const filteredRecords = records.filter((rec) =>
    matchesPeriodFilter(
      rec.visitDate || rec.createdAt,
      recordFilter,
      recordCustomDate
    )
  );

  const sortedTimelineRecords = [...records].sort((a, b) => {
    const dateA = new Date(a.visitDate || a.createdAt || 0).getTime();
    const dateB = new Date(b.visitDate || b.createdAt || 0).getTime();
    return dateB - dateA;
  });

  const latestRecord = sortedTimelineRecords[0] || null;
  const lastConsultationLabel = latestRecord
    ? new Date(latestRecord.visitDate || latestRecord.createdAt || Date.now()).toLocaleDateString(
        'en-IN',
        { day: '2-digit', month: 'short' }
      )
    : 'No visits yet';

  const activeAppointmentsCount = appointments.filter(
    (a) => (a.status || 'PENDING').toUpperCase() !== 'CANCELLED'
  ).length;

  const healthStatusLabel =
    records.length === 0
      ? 'Baseline'
      : chronicConditions && chronicConditions.toLowerCase() !== 'none'
      ? 'Monitored'
      : 'Stable';

  const buildMonthlySeries = () => {
    const monthCount = chartRange === '3M' ? 3 : 6;
    const now = new Date();
    const buckets = [];

    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      buckets.push({ key, label, visits: 0, appointments: 0 });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    records.forEach((rec) => {
      const dt = new Date(rec.visitDate || rec.createdAt || Date.now());
      const k = `${dt.getFullYear()}-${dt.getMonth()}`;
      if (bucketMap.has(k)) {
        bucketMap.get(k).visits += 1;
      }
    });

    appointments.forEach((apt) => {
      const dt = new Date(apt.appointmentDate || apt.createdAt || Date.now());
      const k = `${dt.getFullYear()}-${dt.getMonth()}`;
      if (bucketMap.has(k)) {
        bucketMap.get(k).appointments += 1;
      }
    });

    if (chartRange === 'ALL' && records.length > 0) {
      const totalVisits = records.length;
      const totalApts = appointments.length;
      return [
        { label: 'Past Visits', visits: Math.max(0, totalVisits - 1), appointments: 0 },
        { label: 'Recent Visits', visits: totalVisits, appointments: totalApts },
        {
          label: 'Active Care',
          visits: totalVisits + (activeAppointmentsCount > 0 ? 1 : 0),
          appointments: activeAppointmentsCount,
        },
      ];
    }

    return buckets;
  };

  const chartSeries = buildMonthlySeries();
  const maxChartVal = Math.max(
    2,
    ...chartSeries.map((pt) => Math.max(pt.visits, pt.appointments))
  );

  const chartWidth = 440;
  const chartHeight = 132;
  const padX = 28;
  const padY = 20;
  const innerW = chartWidth - padX * 2;
  const innerH = chartHeight - padY * 2;

  const getCoords = (index, value) => {
    const x =
      chartSeries.length === 1
        ? chartWidth / 2
        : padX + (index / (chartSeries.length - 1)) * innerW;
    const y = padY + innerH - (value / maxChartVal) * innerH;
    return { x, y };
  };

  const visitPoints = chartSeries.map((pt, idx) => getCoords(idx, pt.visits));
  const visitLinePath = visitPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const visitAreaPath =
    visitPoints.length > 0
      ? `${visitLinePath} L ${visitPoints[visitPoints.length - 1].x.toFixed(1)} ${(
          padY + innerH
        ).toFixed(1)} L ${visitPoints[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
      : '';

  const sidebarNavItems = [
    { id: 'BOOK', label: 'Book Consultation', icon: '✦' },
    {
      id: 'APPOINTMENTS',
      label: 'My Appointments',
      icon: '◷',
      badge: appointments.length,
    },
    {
      id: 'RECORDS',
      label: 'Clinical Records',
      icon: '▤',
      badge: records.length,
    },
    {
      id: 'TIMELINE',
      label: 'Health Timeline',
      icon: '∿',
      badge: sortedTimelineRecords.length,
    },
    {
      id: 'CONSENT',
      label: 'Chart Consent',
      icon: '◈',
      badge: pendingAccessCount > 0 ? `${pendingAccessCount} New` : accessRequests.length,
    },
    { id: 'PROFILE', label: 'Health Profile', icon: '◉' },
  ];

  return (
    <Layout
      title="Patient Care Workspace"
      subtitle={
        patientProfile?.patientCode
          ? `Patient ID: ${patientProfile.patientCode} · Schedule outpatient visits, manage chart consent, and review records.`
          : 'Schedule outpatient visits, track consultation status, and review clinical records.'
      }
      navItems={sidebarNavItems}
      activeTab={activeTab}
      onSelectTab={(tabId) => {
        setActiveTab(tabId);
        setError('');
      }}
    >
      {/* Top Summary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Total Records
          </p>
          <p className="text-2xl font-bold text-white mt-1 font-mono">
            {records.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {grantedAccessCount} doctor{grantedAccessCount === 1 ? '' : 's'} authorized
          </p>
        </div>

        <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Last Consultation
            </p>
            <p className="text-2xl font-bold text-white mt-1 font-mono">
              {lastConsultationLabel}
            </p>
            <p className="text-xs text-slate-400 mt-1 truncate">
              {latestRecord?.diagnosis || 'No clinical note yet'}
            </p>
          </div>
          <img
            src={DOCTOR_AVATARS[0]}
            alt="Physician"
            className="w-9 h-9 rounded-full object-cover ring-2 ring-teal-400/35 shrink-0"
          />
        </div>

        <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Active Appointments
          </p>
          <p className="text-2xl font-bold text-white mt-1 font-mono">
            {activeAppointmentsCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {pendingAccessCount > 0
              ? `${pendingAccessCount} consent request${pendingAccessCount > 1 ? 's' : ''} pending`
              : 'All consent requests up to date'}
          </p>
        </div>

        <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Health Status
          </p>
          <p className="text-2xl font-bold text-teal-300 mt-1">
            {healthStatusLabel}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Blood Group:{' '}
            <span className="font-mono font-medium text-slate-200">
              {bloodGroup || 'Not set'}
            </span>
          </p>
        </div>
      </div>

      {/* Health Overview Trend Chart + Recent Records & Quick Actions */}
      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-7 bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Health Overview &amp; Visit Trend
              </h2>
              <p className="text-xs text-slate-400">
                Recorded clinical visits across your care timeline
              </p>
            </div>
            <div className="flex gap-1">
              {[
                { id: '3M', label: '3M' },
                { id: '6M', label: '6M' },
                { id: 'ALL', label: 'All' },
              ].map((rng) => (
                <button
                  key={rng.id}
                  type="button"
                  onClick={() => setChartRange(rng.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer ${
                    chartRange === rng.id
                      ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950'
                      : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
                  }`}
                >
                  {rng.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-32 overflow-visible"
              role="img"
              aria-label="Health visit trend chart"
            >
              <defs>
                <linearGradient id="visitAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((ratio) => {
                const y = padY + innerH * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    x2={chartWidth - padX}
                    y1={y}
                    y2={y}
                    stroke="rgba(148,163,184,0.16)"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                );
              })}

              {visitAreaPath && <path d={visitAreaPath} fill="url(#visitAreaGrad)" />}
              {visitLinePath && (
                <path
                  d={visitLinePath}
                  fill="none"
                  stroke="#2DD4BF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {visitPoints.map((pt, idx) => (
                <g key={chartSeries[idx].label}>
                  {chartSeries[idx].visits > 0 && (
                    <text
                      x={pt.x}
                      y={pt.y - 8}
                      textAnchor="middle"
                      className="fill-teal-300 text-[10px] font-mono font-bold"
                    >
                      {chartSeries[idx].visits}
                    </text>
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="4"
                    fill="#2DD4BF"
                    stroke="#070B14"
                    strokeWidth="1.5"
                  />
                  <text
                    x={pt.x}
                    y={chartHeight - 2}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {chartSeries[idx].label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Quick Actions &amp; Recent Vault
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Fast shortcuts for records, comparisons, and exports
            </p>

            <div className="grid grid-cols-2 gap-2 mt-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('RECORDS')}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-teal-400/15 text-slate-200 border border-white/10 hover:border-teal-400/35 text-left transition cursor-pointer"
              >
                View All Records ({records.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('TIMELINE')}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-teal-400/15 text-slate-200 border border-white/10 hover:border-teal-400/35 text-left transition cursor-pointer"
              >
                Health Timeline
              </button>
              <button
                type="button"
                disabled={sortedTimelineRecords.length < 2}
                onClick={() => setShowCompareModal(true)}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-cyan-400/15 text-slate-200 border border-white/10 hover:border-cyan-400/35 text-left transition cursor-pointer disabled:opacity-40"
              >
                Compare Visits
              </button>
              <button
                type="button"
                disabled={sortedTimelineRecords.length === 0 || pdfBusyId === 'QUICK'}
                onClick={() =>
                  handleDownloadPdf(
                    sortedTimelineRecords.map((r) => r.id).filter(Boolean),
                    'QUICK'
                  )
                }
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 border border-teal-400/35 text-left transition cursor-pointer disabled:opacity-40"
              >
                {pdfBusyId === 'QUICK' ? 'Exporting...' : 'Download PDF'}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
              Latest Clinical Entry
            </p>
            {latestRecord ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {latestRecord.diagnosis || 'Clinical Consultation'}
                  </p>
                  <p className="text-slate-400 truncate">
                    {latestRecord.prescription || 'Prescription logged'}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-teal-300 bg-teal-500/15 border border-teal-400/25 px-2 py-0.5 rounded shrink-0">
                  REC-{latestRecord.id}
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No clinical records added yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Workspace Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-white/10 pb-4">
        {[
          { id: 'BOOK', label: 'Book Consultation' },
          { id: 'APPOINTMENTS', label: `My Appointments (${appointments.length})` },
          { id: 'RECORDS', label: `Clinical Records (${records.length})` },
          { id: 'TIMELINE', label: `Health Timeline (${sortedTimelineRecords.length})` },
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
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950'
                : 'bg-[#0B1120] text-slate-300 border border-white/10 hover:border-teal-400/35'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && (
        <div className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-200 text-sm flex items-center justify-between">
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
        <div className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-400/30 text-rose-200 text-sm">
          {error}
        </div>
      )}

      {/* TAB 1: BOOK CONSULTATION */}
      {activeTab === 'BOOK' && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Verified Specialists ({filteredDoctors.length})
              </h2>

              {/* Search Doctor Name + Specialty Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[190px] sm:min-w-[220px]">
                  <input
                    type="text"
                    value={doctorSearch}
                    onChange={(e) => setDoctorSearch(e.target.value)}
                    placeholder="Search doctor name..."
                    aria-label="Search doctor name"
                    className="w-full pl-3 pr-7 py-1.5 rounded-lg text-xs bg-[#0B1120] text-white placeholder-slate-500 border border-white/15 focus:outline-none focus:border-teal-400"
                  />
                  {doctorSearch && (
                    <button
                      type="button"
                      onClick={() => setDoctorSearch('')}
                      title="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {specialties.map((spec) => (
                    <button
                      key={spec}
                      onClick={() => setSpecialtyFilter(spec)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                        specialtyFilter === spec
                          ? 'bg-teal-400 text-slate-950 border-teal-400'
                          : 'bg-[#0B1120] text-slate-300 border-white/10 hover:border-teal-400/35'
                      }`}
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredDoctors.length === 0 ? (
              <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-10 text-center space-y-3 text-sm text-slate-400">
                <p>No matching doctors found for your search or specialty filter.</p>
                {(doctorSearch || specialtyFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setDoctorSearch('');
                      setSpecialtyFilter('ALL');
                    }}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-teal-400/15 text-teal-300 border border-teal-400/30 hover:bg-teal-400/25 cursor-pointer"
                  >
                    Show All Doctors
                  </button>
                )}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {filteredDoctors.map((doc, idx) => {
                  const isSelected = selectedDoctor?.id === doc.id;
                  const docName = formatDoctorTitle(
                    doc.fullName || doc.user?.fullName || doc.name || 'Specialist'
                  );
                  return (
                    <div
                      key={doc.id}
                      className={`bg-[#0B1120] rounded-2xl p-5 border transition ${
                        isSelected
                          ? 'border-teal-400 ring-2 ring-teal-400/20'
                          : 'border-white/[0.08] hover:border-teal-400/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-medium rounded bg-teal-500/15 text-teal-300 border border-teal-400/25 mb-2">
                            {doc.specialization || 'General Practice'}
                          </span>
                          <h3 className="font-semibold text-white text-base">
                            {docName}
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {doc.experienceYears || 3}+ years · {doc.hospitalName || 'OPD Clinic'}
                          </p>
                        </div>
                        <img
                          src={getDoctorAvatar(doc, idx)}
                          alt={docName}
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-teal-400/30 shrink-0"
                        />
                      </div>

                      <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between">
                        <span className="text-xs text-emerald-300 font-medium">
                          ● {doc.availableDays || 'Available for OPD'}
                        </span>
                        <button
                          onClick={() => setSelectedDoctor(doc)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                            isSelected
                              ? 'bg-teal-400 text-slate-950'
                              : 'bg-white/[0.07] text-white hover:bg-teal-400 hover:text-slate-950'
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

          <div className="lg:col-span-4 bg-[#0B1120] border border-white/[0.08] rounded-2xl p-6 sticky top-24">
            <h2 className="text-base font-semibold text-white">
              Schedule Consultation
            </h2>
            <p className="text-xs text-slate-400 mt-1 mb-5">
              Select a physician from the directory to confirm your visit slot.
            </p>

            {!selectedDoctor ? (
              <div className="border border-dashed border-white/15 rounded-xl p-6 text-center text-xs text-slate-400 bg-[#070B14]/70 space-y-2">
                <p>
                  Click <span className="font-semibold text-slate-200">Select Slot</span> on any doctor card to start booking.
                </p>
                {doctors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedDoctor(doctors[0])}
                    className="mt-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-500/15 text-teal-300 border border-teal-400/30 hover:bg-teal-500/25 cursor-pointer"
                  >
                    Quick Select {formatDoctorTitle(doctors[0].fullName || doctors[0].user?.fullName || doctors[0].name)}
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleBook} className="space-y-4">
                <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-400/25">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-teal-300">
                    Selected Physician
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    {formatDoctorTitle(
                      selectedDoctor.fullName ||
                        selectedDoctor.user?.fullName ||
                        selectedDoctor.name
                    )}
                  </p>
                  <p className="text-xs text-slate-300">
                    {selectedDoctor.specialization}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Consultation Date
                  </label>
                  <input
                    type="date"
                    required
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Preferred Time Slot
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {timeSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`py-1.5 px-2 text-xs font-mono rounded-lg border transition cursor-pointer ${
                          timeSlot === slot
                            ? 'bg-teal-400 text-slate-950 border-teal-400 font-semibold'
                            : 'bg-[#070B14] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Reason for Visit
                  </label>
                  <textarea
                    rows="3"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Briefly describe your symptoms or follow-up need..."
                    className="w-full px-3 py-2 text-sm bg-[#070B14] text-white placeholder-slate-500 border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDoctor(null)}
                    className="w-1/3 py-2 text-xs font-medium text-slate-300 border border-white/15 rounded-xl hover:bg-white/[0.05] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-2/3 py-2 text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 rounded-xl transition disabled:opacity-50 cursor-pointer"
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
        <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-white">
                Consultation Schedule &amp; History ({filteredAppointments.length})
              </h2>
              <button
                onClick={fetchAppointments}
                className="text-xs font-medium text-teal-300 hover:underline cursor-pointer"
              >
                Refresh
              </button>
            </div>

            {/* Date & Period Filter Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'TODAY', label: 'Today' },
                { id: 'TOMORROW', label: 'Tomorrow' },
                { id: 'YESTERDAY', label: 'Yesterday' },
                { id: 'WEEK', label: 'Past 7 Days' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAppointmentFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    appointmentFilter === opt.id
                      ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950'
                      : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-teal-400/35'
                  }`}
                >
                  {opt.label}
                </button>
              ))}

              <input
                type="date"
                value={appointmentCustomDate}
                onChange={(e) => {
                  setAppointmentCustomDate(e.target.value);
                  setAppointmentFilter('DATE');
                }}
                title="Select specific appointment date"
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#070B14] text-white border cursor-pointer ${
                  appointmentFilter === 'DATE'
                    ? 'border-cyan-400 text-cyan-200'
                    : 'border-white/15 text-slate-300'
                }`}
              />
            </div>
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="p-10 text-center space-y-3 text-sm text-slate-400">
              <p>
                {appointments.length === 0
                  ? 'No appointments booked yet. Switch to Book Consultation to schedule one.'
                  : 'No appointments found for the selected date or time period.'}
              </p>
              {appointmentFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setAppointmentFilter('ALL')}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-teal-400/15 text-teal-300 border border-teal-400/30 hover:bg-teal-400/25 cursor-pointer"
                >
                  Show All Appointments
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#070B14]/70 border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-6">Ref ID</th>
                    <th className="py-3 px-6">Physician</th>
                    <th className="py-3 px-6">Date &amp; Time</th>
                    <th className="py-3 px-6">Reason</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-400">
                        APT-{apt.id}
                      </td>
                      <td className="py-3.5 px-6 font-medium text-white">
                        {formatDoctorTitle(
                          apt.doctor?.user?.fullName ||
                            apt.doctor?.fullName ||
                            apt.doctor?.name ||
                            apt.doctorName
                        )}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-300">
                        {apt.appointmentDate} · {apt.timeSlot || 'OPD'}
                      </td>
                      <td className="py-3.5 px-6 text-slate-300 max-w-xs truncate">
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
                            className="text-xs font-medium text-rose-300 hover:underline cursor-pointer"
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
        <div className="space-y-4">
          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Clinical Records ({filteredRecords.length})
              </h2>
              <p className="text-xs text-slate-400">
                Filter visit prescriptions and reports by day, week, or exact date.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL', label: 'All Records' },
                { id: 'TODAY', label: 'Today' },
                { id: 'YESTERDAY', label: 'Yesterday' },
                { id: 'TOMORROW', label: 'Tomorrow' },
                { id: 'WEEK', label: 'Past 7 Days' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRecordFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    recordFilter === opt.id
                      ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950'
                      : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-teal-400/35'
                  }`}
                >
                  {opt.label}
                </button>
              ))}

              <input
                type="date"
                value={recordCustomDate}
                onChange={(e) => {
                  setRecordCustomDate(e.target.value);
                  setRecordFilter('DATE');
                }}
                title="Select specific record date"
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#070B14] text-white border cursor-pointer ${
                  recordFilter === 'DATE'
                    ? 'border-cyan-400 text-cyan-200'
                    : 'border-white/15 text-slate-300'
                }`}
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredRecords.length === 0 ? (
              <div className="md:col-span-2 bg-[#0B1120] border border-white/[0.08] rounded-2xl p-10 text-center space-y-3 text-sm text-slate-400">
                <p>
                  {records.length === 0
                    ? 'No clinical notes or diagnostic reports uploaded to your chart yet.'
                    : 'No clinical records found for the selected date or time filter.'}
                </p>
                {recordFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setRecordFilter('ALL')}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-teal-400/15 text-teal-300 border border-teal-400/30 hover:bg-teal-400/25 cursor-pointer"
                  >
                    Show All Records
                  </button>
                )}
              </div>
            ) : (
              filteredRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs text-teal-300 bg-teal-500/15 border border-teal-400/25 px-2 py-0.5 rounded">
                      REC-{rec.id}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {rec.visitDate?.slice(0, 10) || rec.createdAt?.slice(0, 10) || 'Recent'}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white text-base">
                    {rec.diagnosis || 'Clinical Visit Summary'}
                  </h3>
                  {rec.symptoms && (
                    <p className="text-xs text-slate-400 mt-1">
                      Symptoms: {rec.symptoms}
                    </p>
                  )}
                  <p className="text-sm text-slate-200 mt-3 pt-3 border-t border-white/10 leading-relaxed">
                    {rec.prescription || 'Consultation recorded.'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CHRONOLOGICAL MEDICAL HISTORY TIMELINE */}
      {activeTab === 'TIMELINE' && (
        <div className="rounded-2xl bg-[#0B1120] border border-white/[0.08] p-6 text-slate-100 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-teal-300">
                Chronological Health Journey
              </span>
              <h2 className="text-lg font-bold text-white mt-0.5">
                Medical History Timeline ({sortedTimelineRecords.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sortedTimelineRecords.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setShowCompareModal(true)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 text-cyan-200 border border-cyan-400/35 hover:bg-cyan-500/25 transition cursor-pointer"
                >
                  Compare Visits
                </button>
              )}

              {sortedTimelineRecords.length > 0 && (
                <button
                  type="button"
                  disabled={pdfBusyId === 'ALL'}
                  onClick={() =>
                    handleDownloadPdf(
                      sortedTimelineRecords.map((r) => r.id).filter(Boolean),
                      'ALL'
                    )
                  }
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-500/15 text-teal-200 border border-teal-400/35 hover:bg-teal-500/25 transition cursor-pointer disabled:opacity-50"
                >
                  {pdfBusyId === 'ALL' ? 'Exporting PDF...' : 'Download Full History PDF'}
                </button>
              )}
            </div>
          </div>

          {sortedTimelineRecords.length === 0 ? (
            <div className="rounded-xl bg-[#070B14] border border-white/10 p-10 text-center text-xs text-slate-400">
              No medical timeline entries available yet.
            </div>
          ) : (
            <div className="relative pl-6 border-l border-cyan-400/30 space-y-6">
              {sortedTimelineRecords.map((rec) => {
                const rawDate = rec.visitDate || rec.createdAt;
                const formattedDate = rawDate
                  ? new Date(rawDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Date Recorded';

                return (
                  <div key={rec.id} className="relative">
                    <span className="absolute -left-[31px] top-3 h-3.5 w-3.5 rounded-full bg-cyan-400 ring-4 ring-[#0B1120]" />

                    <div className="rounded-xl bg-[#070B14] border border-white/10 p-5 space-y-3 hover:border-teal-400/35 transition">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-400/25 px-2.5 py-0.5 rounded-md">
                            {formattedDate}
                          </span>
                          <span className="font-mono text-[11px] text-teal-300">
                            REC-{rec.id}
                          </span>
                        </div>

                        {rec.id && (
                          <button
                            type="button"
                            disabled={pdfBusyId === rec.id}
                            onClick={() => handleDownloadPdf([rec.id], rec.id)}
                            className="px-3 py-1 rounded-lg text-xs font-medium bg-teal-500/15 text-teal-200 border border-teal-400/30 hover:bg-teal-500/25 transition cursor-pointer disabled:opacity-50"
                          >
                            {pdfBusyId === rec.id ? 'Downloading...' : 'Download PDF'}
                          </button>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-white">
                        {rec.diagnosis || 'Clinical Consultation'}
                      </h3>

                      {rec.symptoms && (
                        <p className="text-xs text-slate-300">
                          <span className="font-semibold text-teal-300">Symptoms:</span>{' '}
                          {rec.symptoms}
                        </p>
                      )}

                      <p className="text-xs text-slate-200 pt-2 border-t border-white/10">
                        <span className="font-semibold text-cyan-300">Prescription:</span>{' '}
                        {rec.prescription || 'None recorded'}
                      </p>

                      {rec.clinicalNotes && (
                        <p className="text-xs text-slate-400">
                          <span className="font-semibold text-slate-300">Notes:</span>{' '}
                          {rec.clinicalNotes}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CHART CONSENT & ACCESS REQUESTS */}
      {activeTab === 'CONSENT' && (
        <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Clinical Record Access &amp; Consent Log
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Approve or revoke physician access to your medical history.
              </p>
            </div>
            <button
              onClick={fetchDashboardData}
              className="text-xs font-medium text-teal-300 hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {accessRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No chart access requests logged yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {accessRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-sm text-white">
                        {formatDoctorTitle(req.doctor?.user?.fullName || 'Physician')}
                      </span>
                      <span className="text-xs text-slate-400">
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
                    <p className="text-xs font-mono text-slate-400">
                      Requested: {req.requestedAt?.replace('T', ' ').slice(0, 16) || 'Recent'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {req.status === 'PENDING' && (
                      <>
                        <button
                          onClick={() => handleAccessDecision(req.id, 'GRANTED')}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 cursor-pointer"
                        >
                          Grant Access
                        </button>
                        <button
                          onClick={() => handleAccessDecision(req.id, 'REJECTED')}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-white/15 text-slate-300 hover:bg-white/[0.05] cursor-pointer"
                        >
                          Deny
                        </button>
                      </>
                    )}
                    {req.status === 'GRANTED' && (
                      <button
                        onClick={() => handleAccessDecision(req.id, 'REJECTED')}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-400/30 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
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

      {/* TAB 6: HEALTH PROFILE & DIGITAL PASS */}
      {activeTab === 'PROFILE' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <PatientIdCard
              patientCode={patientProfile?.patientCode || 'MED-PAT-ACTIVE'}
              fullName={patientFullName}
              bloodGroup={bloodGroup || 'Not Set'}
              status="ACTIVE"
              consentCount={grantedAccessCount}
            />

            <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
                    Emergency Readiness
                  </span>
                  <h3 className="text-sm font-bold text-white mt-0.5">
                    Clinical Alert Card
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                  SYNCED
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Account Holder</span>
                  <span className="font-semibold text-white">{patientFullName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Registered Email</span>
                  <span className="font-mono text-slate-300">{patientEmail}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Allergy Alert</span>
                  <span
                    className={`font-semibold ${
                      allergies && allergies.toLowerCase() !== 'none'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {allergies || 'None reported'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Chronic Care</span>
                  <span className="font-semibold text-cyan-300">
                    {chronicConditions || 'None reported'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Emergency Contact</span>
                  <span className="font-mono text-slate-200">
                    {emergencyContact || 'Not added yet'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#0B1120] border border-white/[0.08] rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-teal-300">
                  Patient Intake Vault
                </span>
                <h2 className="text-lg font-bold text-white mt-0.5">
                  Clinical Intake &amp; Emergency Profile
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Updates reflect immediately on your Digital Health Pass and during doctor visits.
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Blood Group (Quick Select or Type)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {BLOOD_GROUPS.map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setBloodGroup(bg)}
                      className={`px-3 py-1 rounded-lg font-mono text-xs font-semibold border transition cursor-pointer ${
                        bloodGroup.toUpperCase() === bg
                          ? 'bg-teal-400 text-slate-950 border-teal-400'
                          : 'bg-[#070B14] text-slate-300 border-white/10 hover:border-teal-400/40'
                      }`}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  placeholder="e.g., O+"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Emergency Contact (Name &amp; Phone)
                  </label>
                  <input
                    type="text"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="e.g., Vinay Agarkar · +91 98XXXXXXXX"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Residential City / Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g., Pune, Maharashtra"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Known Drug or Food Allergies
                </label>
                <input
                  type="text"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  placeholder="e.g., Penicillin, Sulfa drugs, Peanuts, or None"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Chronic Conditions &amp; Ongoing Care
                </label>
                <input
                  type="text"
                  value={chronicConditions}
                  onChange={(e) => setChronicConditions(e.target.value)}
                  placeholder="e.g., Mild Asthma, Thyroid, Hypertension, or None"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 rounded-xl hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Saving Profile...' : 'Save Health Profile →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCompareModal && (
        <ReportComparisonModal
          records={sortedTimelineRecords}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      <AiHealthAssistant
        mode="patient"
        records={sortedTimelineRecords}
        patientProfile={patientProfile}
      />
    </Layout>
  );
}