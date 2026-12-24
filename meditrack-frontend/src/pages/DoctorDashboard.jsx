import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import LivingTimeline from '../components/LivingTimeline';
import { exportRecordsToPdf } from '../utils/pdfExport';
import { calculateAgeFromDob, formatAgeLabel } from '../utils/age';

const API = 'https://meditrack-backend-fee1.onrender.com/api/doctor';
const APPOINTMENTS_API =
  'https://meditrack-backend-fee1.onrender.com/api/appointments/doctor';
const APPOINTMENT_STATUS_BASE =
  'https://meditrack-backend-fee1.onrender.com/api/appointments';

const DEFAULT_PATIENT_AVATARS = {
  male: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  female: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  other: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
};

const DEFAULT_DOCTOR_AVATARS = {
  male: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=200&q=80',
  female: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=200&q=80',
  other: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=200&q=80',
};

const getAvatarByGender = (gender, customAvatar, isDoctor = false) => {
  if (customAvatar) return customAvatar;
  const g = String(gender || '').trim().toLowerCase();
  const map = isDoctor ? DEFAULT_DOCTOR_AVATARS : DEFAULT_PATIENT_AVATARS;
  if (g === 'male' || g === 'm') return map.male;
  if (g === 'female' || g === 'f') return map.female;
  return map.other;
};

const formatDoctorName = (name) => {
  if (!name || !name.trim()) return '';
  const clean = name.trim();
  return clean.toLowerCase().startsWith('dr.') ? clean : `Dr. ${clean}`;
};

const extractCity = (patient) => {
  const raw =
    patient?.city ||
    patient?.address ||
    patient?.patientAddressSnapshot ||
    '';
  if (!raw) return 'Not set';
  const firstPart = String(raw).split(',')[0].trim();
  return firstPart || 'Not set';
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
  const [doctorAppointments, setDoctorAppointments] = useState([]);
  const [pendingSearch, setPendingSearch] = useState('');
  const [acceptedSearch, setAcceptedSearch] = useState('');
  const [queueSearch, setQueueSearch] = useState('');
  const [activeTab, setActiveTab] = useState('queue');
  const [patientCode, setPatientCode] = useState('');

  const [patientData, setPatientData] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [historyFilter, setHistoryFilter] = useState('ALL');
  const [historyCustomDate, setHistoryCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );
  const [recordSaved, setRecordSaved] = useState(false);

  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [prescription, setPrescription] = useState('');

  const [doctorGender, setDoctorGender] = useState(
    () =>
      localStorage.getItem('gender') ||
      localStorage.getItem('pendingGender') ||
      'Female'
  );
  const [doctorDob, setDoctorDob] = useState(() => {
    const emailKey = (localStorage.getItem('email') || '').trim().toLowerCase();
    return (
      localStorage.getItem('dateOfBirth') ||
      (emailKey ? localStorage.getItem(`meditrack_dob_${emailKey}`) : '') ||
      localStorage.getItem('pendingDob') ||
      ''
    );
  });
  const [doctorAvatarUrl, setDoctorAvatarUrl] = useState(
    () => localStorage.getItem('doctorAvatarUrl') || ''
  );
  const [doctorAddress, setDoctorAddress] = useState(
    () =>
      localStorage.getItem('hospitalAddress') ||
      localStorage.getItem('pendingHospitalAddress') ||
      ''
  );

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

  const fetchDoctorAppointments = useCallback(async () => {
    const { token: currentToken } = getAuthHeaders();
    if (!currentToken) return;

    try {
      const res = await fetch(APPOINTMENTS_API, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => []);
      setDoctorAppointments(Array.isArray(data) ? data : []);
    } catch {
    }
  }, []);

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

      const doc = data.doctor || null;
      setDoctorProfile(doc);

      const resolvedGender = data.gender || doc?.gender || doc?.user?.gender || '';
      if (resolvedGender) {
        setDoctorGender(resolvedGender);
        localStorage.setItem('gender', resolvedGender);
      }

      const emailKey = (
        doc?.user?.email ||
        data.email ||
        localStorage.getItem('email') ||
        ''
      )
        .trim()
        .toLowerCase();

      const resolvedDob =
        data.dateOfBirth ||
        doc?.dateOfBirth ||
        doc?.dob ||
        doc?.user?.dateOfBirth ||
        doc?.user?.dob ||
        localStorage.getItem('dateOfBirth') ||
        (emailKey ? localStorage.getItem(`meditrack_dob_${emailKey}`) : '') ||
        localStorage.getItem('pendingDob') ||
        '';
      if (resolvedDob) {
        setDoctorDob(resolvedDob);
        localStorage.setItem('dateOfBirth', resolvedDob);
        if (emailKey) {
          localStorage.setItem(`meditrack_dob_${emailKey}`, resolvedDob);
        }
      }

      if (doc?.hospitalAddress) {
        setDoctorAddress(doc.hospitalAddress);
        localStorage.setItem('hospitalAddress', doc.hospitalAddress);
      }
      if (doc?.avatarUrl) {
        setDoctorAvatarUrl(doc.avatarUrl);
      }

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
    fetchDoctorAppointments();
  }, [fetchDoctorDashboard, fetchDoctorAppointments]);

  useEffect(() => {
    const onProfileUpdated = (event) => {
      const detail = event?.detail || {};
      if (detail.dateOfBirth) setDoctorDob(detail.dateOfBirth);
      if (detail.gender) setDoctorGender(detail.gender);
      if (detail.hospitalAddress) setDoctorAddress(detail.hospitalAddress);
      if (detail.avatarUrl) setDoctorAvatarUrl(detail.avatarUrl);
      fetchDoctorDashboard();
      fetchDoctorAppointments();
    };
    window.addEventListener('meditrack:profile-updated', onProfileUpdated);
    return () => window.removeEventListener('meditrack:profile-updated', onProfileUpdated);
  }, [fetchDoctorDashboard, fetchDoctorAppointments]);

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
        } else {
          setPatientRecords([]);
        }
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      } finally {
        setLookupLoading(false);
      }
    },
    [navigate, patientCode]
  );

  const handleAcceptAppointment = async (appointmentId, code) => {
    const { token: currentToken } = getAuthHeaders();
    if (!currentToken) {
      navigate('/login');
      return;
    }

    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(
        `${APPOINTMENT_STATUS_BASE}/${appointmentId}/status?status=APPROVED`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${currentToken}` },
        }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Unable to approve appointment request.');
      }

      setMessage({
        type: 'success',
        text: `Appointment APT-${appointmentId} accepted and moved to Accepted Patients.`,
      });
      await fetchDoctorAppointments();
      if (code) {
        setPatientCode(code);
        setActiveTab('lookup');
        await openPatientChart(code, false);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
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
          weightKg: weightKg ? Number(weightKg) : null,
          prescription,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save clinical record');

      setDiagnosis('');
      setSymptoms('');
      setWeightKg('');
      setPrescription('');
      setRecordSaved(true);
      setMessage({
        type: 'success',
        text: 'Clinical note and prescription saved to patient records.',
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
    fetchDoctorAppointments();
  };

  const rawDoctorName =
    doctorProfile?.user?.fullName ||
    doctorProfile?.fullName ||
    localStorage.getItem('fullName') ||
    '';
  const doctorEmail =
    doctorProfile?.user?.email || localStorage.getItem('email') || '';
  const doctorDisplayLabel = formatDoctorName(rawDoctorName) || doctorEmail;
  const doctorAgeLabel = formatAgeLabel(doctorDob);
  const doctorCurrentAvatar = getAvatarByGender(
    doctorGender,
    doctorAvatarUrl,
    true
  );

  const pendingAppointments = doctorAppointments.filter(
    (apt) => (apt.status || 'PENDING').toUpperCase() === 'PENDING'
  );
  const acceptedAppointments = doctorAppointments.filter((apt) => {
    const s = (apt.status || 'PENDING').toUpperCase();
    return s === 'APPROVED' || s === 'CONFIRMED' || s === 'ACCEPTED';
  });

  const normalizedPendingSearch = pendingSearch.trim().toLowerCase();
  const filteredPendingAppointments = pendingAppointments.filter((apt) => {
    if (!normalizedPendingSearch) return true;
    const pat = apt.patient || {};
    const patName = String(
      pat.user?.fullName || pat.fullName || apt.patientName || ''
    ).toLowerCase();
    return patName.includes(normalizedPendingSearch);
  });

  const normalizedAcceptedSearch = acceptedSearch.trim().toLowerCase();
  const filteredAcceptedAppointments = acceptedAppointments.filter((apt) => {
    if (!normalizedAcceptedSearch) return true;
    const pat = apt.patient || {};
    const patName = String(
      pat.user?.fullName || pat.fullName || apt.patientName || ''
    ).toLowerCase();
    return patName.includes(normalizedAcceptedSearch);
  });

  const totalQueueCount = pendingAppointments.length + acceptedAppointments.length;

  const normalizedQueueSearch = queueSearch.trim().toLowerCase();
  const filteredQueueList = authorizedList.filter((item) => {
    if (!normalizedQueueSearch) return true;
    const pat = item.patient || {};
    const haystack = [
      pat.user?.fullName,
      pat.fullName,
      pat.patientCode,
      pat.bloodGroup,
      pat.city,
      pat.address,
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

  const handleDownloadPatientPdf = async () => {
    const ids = filteredPatientRecords.map((rec) => rec.id).filter(Boolean);
    if (ids.length === 0) {
      setMessage({ type: 'error', text: 'No patient records available to export as PDF.' });
      return;
    }

    const patientDob = patientData?.dateOfBirth || patientData?.dob;
    const computedPatientAge = calculateAgeFromDob(patientDob);

    setPdfDownloading(true);
    try {
      await exportRecordsToPdf(ids, {
        records: filteredPatientRecords,
        patient: {
          fullName: patientData?.fullName || patientData?.user?.fullName,
          gender: patientData?.gender,
          dateOfBirth: patientDob,
          age: computedPatientAge,
          address:
            filteredPatientRecords[0]?.patientAddressSnapshot ||
            patientData?.address ||
            patientData?.city ||
            '',
          weightKg:
            filteredPatientRecords[0]?.weightKg ||
            patientData?.weightKg ||
            patientData?.weight,
        },
        doctor: {
          fullName: rawDoctorName,
          specialization: doctorProfile?.specialization,
          licenseNumber: doctorProfile?.licenseNumber,
          hospitalAddress: doctorAddress || doctorProfile?.hospitalAddress,
        },
      });
      setMessage({ type: 'success', text: 'Patient medical records PDF downloaded.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPdfDownloading(false);
    }
  };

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
        : 'Verified Clinical Record',
      details: rec.symptoms || 'No symptoms recorded.',
      prescription: rec.prescription || 'None',
      meta: 'Verified Clinician Access',
    };
  });

  const sidebarNavItems = [
    {
      id: 'queue',
      label: 'Patient Queue',
      icon: '◈',
      badge: totalQueueCount,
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
      } · Age: ${doctorAgeLabel} · Review appointment requests, look up patient IDs directly, and log prescriptions.`}
      navItems={sidebarNavItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <div className="space-y-6">
        {message.text && (
          <div
            className={`p-4 rounded-[10px] border text-[13px] font-medium flex items-center justify-between gap-3 ${
              message.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#EEF2F6] border-[#CBD5E1] text-[#0F2342]'
            }`}
          >
            <span>{message.text}</span>
            <button
              type="button"
              onClick={() => setMessage({ type: '', text: '' })}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Total Appointments
            </p>
            <p className="text-2xl font-semibold text-[#0F2342] mt-1">
              {doctorAppointments.length}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Incoming patient consultations</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              Pending Requests
            </p>
            <p className="text-2xl font-semibold text-[#0F2342] mt-1">
              {pendingAppointments.length}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Awaiting clinician review</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B91C3C]">
              Accepted Patients
            </p>
            <p className="text-2xl font-semibold text-[#0F2342] mt-1">
              {acceptedAppointments.length}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Approved for consultation</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm flex items-center gap-3">
            <img
              src={doctorCurrentAvatar}
              alt={doctorDisplayLabel || 'Doctor'}
              className="w-11 h-11 rounded-full object-cover border border-[#E5E7EB] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F2342]">
                Department
              </p>
              <p className="text-base font-semibold text-[#0F2342] truncate">
                {doctorProfile?.specialization || 'General OPD'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2.5 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-[#B91C3C] text-white'
                : 'bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
            }`}
          >
            Patient Requests &amp; Queue ({totalQueueCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lookup')}
            className={`px-4 py-2.5 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
              activeTab === 'lookup'
                ? 'bg-[#B91C3C] text-white'
                : 'bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
            }`}
          >
            Direct Patient ID Lookup
          </button>
        </div>

        {activeTab === 'queue' && (
          <section className="space-y-6">
            {/* PENDING REQUESTS SECTION */}
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F2342]">
                    Pending Requests ({filteredPendingAppointments.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Accepting a request moves it to the Accepted Patients section.
                  </p>
                </div>

                <div className="relative min-w-[220px] sm:min-w-[250px]">
                  <input
                    type="text"
                    value={pendingSearch}
                    onChange={(e) => setPendingSearch(e.target.value)}
                    placeholder="Search pending by patient name..."
                    aria-label="Search pending requests by patient name"
                    className="w-full pl-3.5 pr-8 py-1.5 rounded-[8px] text-[13px] bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] focus:outline-none focus:border-[#0F2342]"
                  />
                  {pendingSearch && (
                    <button
                      type="button"
                      onClick={() => setPendingSearch('')}
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] hover:text-[#0F2342] cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <p className="text-[13px] text-[#64748B] py-4 text-center">
                  Loading pending requests...
                </p>
              ) : pendingAppointments.length === 0 ? (
                <p className="text-[13px] text-[#64748B] py-4 text-center">
                  No pending appointment requests right now.
                </p>
              ) : filteredPendingAppointments.length === 0 ? (
                <p className="text-[13px] text-[#64748B] py-4 text-center">
                  No pending requests matched &ldquo;{pendingSearch}&rdquo;.
                </p>
              ) : (
                <div className="grid md:grid-cols-2 gap-3">
                  {filteredPendingAppointments.map((apt) => {
                    const pat = apt.patient || {};
                    const patName =
                      pat.user?.fullName || pat.fullName || apt.patientName || 'Patient';
                    const patCode = pat.patientCode || apt.patientCode || '';

                    return (
                      <div
                        key={apt.id}
                        className="border border-amber-200 rounded-[10px] p-3.5 bg-[#FBF6F0] flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#B91C3C]">APT-{apt.id}</span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            PENDING
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#0F2342]">{patName}</p>
                          <p className="text-xs text-[#475569]">
                            {apt.appointmentDate} · {apt.timeSlot || 'OPD'} ·{' '}
                            {apt.reason || 'Consultation'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAcceptAppointment(apt.id, patCode)}
                            className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                          >
                            Accept &amp; Open Chart
                          </button>
                          {patCode && (
                            <button
                              type="button"
                              onClick={() => {
                                setPatientCode(patCode);
                                setActiveTab('lookup');
                                openPatientChart(patCode, false);
                              }}
                              className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
                            >
                              Open Chart ({patCode}) →
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ACCEPTED / PATIENTS SECTION */}
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F2342]">
                    Accepted Patients ({filteredAcceptedAppointments.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    All appointment requests you have accepted.
                  </p>
                </div>

                <div className="relative min-w-[220px] sm:min-w-[250px]">
                  <input
                    type="text"
                    value={acceptedSearch}
                    onChange={(e) => setAcceptedSearch(e.target.value)}
                    placeholder="Search accepted by patient name..."
                    aria-label="Search accepted patients by name"
                    className="w-full pl-3.5 pr-8 py-1.5 rounded-[8px] text-[13px] bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] focus:outline-none focus:border-[#0F2342]"
                  />
                  {acceptedSearch && (
                    <button
                      type="button"
                      onClick={() => setAcceptedSearch('')}
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] hover:text-[#0F2342] cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <p className="text-[13px] text-[#64748B] py-4 text-center">
                  Loading accepted patients...
                </p>
              ) : acceptedAppointments.length === 0 ? (
                <p className="text-[13px] text-[#64748B] py-4 text-center">
                  No accepted patients yet. Accept a pending request above to add it here.
                </p>
              ) : filteredAcceptedAppointments.length === 0 ? (
                <p className="text-[13px] text-[#64748B] py-4 text-center">
                  No accepted patients matched &ldquo;{acceptedSearch}&rdquo;.
                </p>
              ) : (
                <div className="grid md:grid-cols-2 gap-3">
                  {filteredAcceptedAppointments.map((apt) => {
                    const pat = apt.patient || {};
                    const patName =
                      pat.user?.fullName || pat.fullName || apt.patientName || 'Patient';
                    const patCode = pat.patientCode || apt.patientCode || '';

                    return (
                      <div
                        key={apt.id}
                        className="border border-[#E5E7EB] rounded-[10px] p-3.5 bg-[#FFFFFF] flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#B91C3C]">APT-{apt.id}</span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDECE8] text-[#B91C3C]">
                            ACCEPTED
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#0F2342]">{patName}</p>
                          <p className="text-xs text-[#475569]">
                            {apt.appointmentDate} · {apt.timeSlot || 'OPD'} ·{' '}
                            {apt.reason || 'Consultation'}
                          </p>
                        </div>
                        {patCode && (
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setPatientCode(patCode);
                                setActiveTab('lookup');
                                openPatientChart(patCode, false);
                              }}
                              className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                            >
                              Open Chart ({patCode}) →
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {authorizedList.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] px-5 py-3.5 shadow-sm">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F2342]">
                    Patient Directory ({filteredQueueList.length})
                  </h2>
                  <p className="text-xs text-[#64748B]">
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
                    className="w-full pl-3.5 pr-8 py-1.5 rounded-[8px] text-[13px] bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] focus:outline-none focus:border-[#0F2342]"
                  />
                  {queueSearch && (
                    <button
                      type="button"
                      onClick={() => setQueueSearch('')}
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] hover:text-[#0F2342] cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            )}

            {filteredQueueList.length > 0 && (
              <div className="grid md:grid-cols-2 gap-5">
                {filteredQueueList.map((item) => {
                  const pat = item.patient || {};
                  const code = pat.patientCode || '';
                  const name = pat.user?.fullName || pat.fullName || 'Patient';
                  const ageText = formatAgeLabel(pat.dateOfBirth || pat.dob);
                  const cityText = extractCity(pat);
                  const avatar = getAvatarByGender(pat.gender, pat.avatarUrl, false);

                  return (
                    <div
                      key={item.id}
                      className="bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#B91C3C]/50 rounded-[12px] p-5 shadow-sm flex flex-col justify-between space-y-4 transition-colors"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#B91C3C]">{code}</span>
                          <span className="px-2.5 py-0.5 rounded-full font-semibold bg-[#FDECE8] text-[#B91C3C]">
                            DIRECT ACCESS
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <img
                            src={avatar}
                            alt={name}
                            className="w-10 h-10 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                          />
                          <div>
                            <h3 className="text-base font-semibold text-[#0F2342]">{name}</h3>
                            <p className="text-xs text-[#64748B]">
                              Age: {ageText} · City: {cityText} · ID: {code || 'N/A'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={() => {
                            setPatientCode(code);
                            setActiveTab('lookup');
                            openPatientChart(code, false);
                          }}
                          className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                        >
                          Open Patient Chart →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'lookup' && (
          <section className="space-y-8">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4">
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
                  className="flex-1 px-4 py-3 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="px-5 py-3 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                >
                  {lookupLoading ? 'Loading Chart...' : 'Open Patient Chart'}
                </button>
              </form>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] overflow-hidden shadow-sm grid sm:grid-cols-12 items-center">
              <img
                src="/diagnostic-lab.jpeg"
                alt="MediCare Hospital diagnostic laboratory"
                className="sm:col-span-4 w-full h-36 sm:h-full object-cover"
              />
              <div className="sm:col-span-8 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B91C3C]">
                  Clinical Diagnostics &amp; Direct Chart Access
                </p>
                <h3 className="text-base font-semibold text-[#0F2342] mt-0.5">
                  Patient Record Lookup
                </h3>
                <p className="text-xs text-[#64748B] mt-1">
                  Enter any Health ID to immediately open the chart, review history, and issue prescriptions.
                </p>
              </div>
            </div>

            {patientData && (
              <div className="grid lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <img
                        src={getAvatarByGender(
                          patientData.gender,
                          patientData.avatarUrl,
                          false
                        )}
                        alt={patientData.fullName || 'Patient'}
                        className="w-10 h-10 rounded-full object-cover border border-[#E5E7EB]"
                      />
                      <div>
                        <span className="text-[11px] font-semibold text-[#B91C3C]">
                          {patientData.patientCode || patientCode}
                        </span>
                        <h2 className="text-lg font-semibold text-[#0F2342]">
                          {patientData.fullName || 'Patient Chart'}
                        </h2>
                        <p className="text-xs text-[#64748B]">
                          Age: {formatAgeLabel(patientData.dateOfBirth || patientData.dob)} · City:{' '}
                          {extractCity(patientData)}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FDECE8] text-[#B91C3C]">
                      VERIFIED
                    </span>
                  </div>

                  {recordSaved ? (
                    <div className="space-y-4 pt-1">
                      <div className="p-4 rounded-[10px] bg-[#EEF2F6] border border-[#CBD5E1] text-xs text-[#0F2342] space-y-1">
                        <p className="font-semibold">
                          Visit note and prescription saved to patient records.
                        </p>
                        <p className="text-[#475569]">
                          The updated entry now appears in the patient&apos;s visit history.
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRecordSaved(false)}
                          className="flex-1 py-2.5 px-3.5 rounded-[8px] text-xs font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] transition-colors cursor-pointer"
                        >
                          + Add Another Note
                        </button>
                        <button
                          type="button"
                          onClick={handleReturnToQueue}
                          className="flex-1 py-2.5 px-3.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors cursor-pointer"
                        >
                          Back to Patient Queue →
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleAddRecord} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-medium text-[#0F2342] mb-1">
                          Diagnosis
                        </label>
                        <input
                          type="text"
                          required
                          value={diagnosis}
                          onChange={(e) => setDiagnosis(e.target.value)}
                          placeholder="e.g., Seasonal Viral Fever"
                          className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-medium text-[#0F2342] mb-1">
                            Symptoms
                          </label>
                          <textarea
                            rows={2}
                            required
                            value={symptoms}
                            onChange={(e) => setSymptoms(e.target.value)}
                            placeholder="Observed vitals and symptoms..."
                            className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#0F2342] mb-1">
                            Patient Weight (kg)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={weightKg}
                            onChange={(e) => setWeightKg(e.target.value)}
                            placeholder="e.g., 58.5"
                            className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#0F2342] mb-1">
                          Prescription &amp; Care Plan
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={prescription}
                          onChange={(e) => setPrescription(e.target.value)}
                          placeholder="Medications, dosage, and follow-up instructions..."
                          className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors cursor-pointer"
                      >
                        Save Clinical Note &amp; Prescription
                      </button>
                    </form>
                  )}
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F2342]">
                        Patient Visit History ({filteredPatientRecords.length})
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Filter past consultations or export a PDF summary.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {['ALL', 'TODAY', 'YESTERDAY', 'WEEK'].map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setHistoryFilter(mode)}
                          className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer ${
                            historyFilter === mode
                              ? 'bg-[#0F2342] text-white'
                              : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB]'
                          }`}
                        >
                          {mode === 'ALL' ? 'All' : mode === 'WEEK' ? '7 Days' : mode}
                        </button>
                      ))}

                      <input
                        type="date"
                        value={historyCustomDate}
                        onChange={(e) => {
                          setHistoryCustomDate(e.target.value);
                          setHistoryFilter('DATE');
                        }}
                        className={`px-2.5 py-1.5 rounded-[8px] text-xs bg-[#FFFFFF] border cursor-pointer ${
                          historyFilter === 'DATE'
                            ? 'border-[#B91C3C] text-[#0F2342] font-medium'
                            : 'border-[#E5E7EB] text-[#1E293B]'
                        }`}
                      />

                      <button
                        type="button"
                        onClick={handleDownloadPatientPdf}
                        disabled={pdfDownloading}
                        className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white disabled:opacity-50 cursor-pointer"
                      >
                        {pdfDownloading ? 'Exporting...' : 'Download PDF'}
                      </button>
                    </div>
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
