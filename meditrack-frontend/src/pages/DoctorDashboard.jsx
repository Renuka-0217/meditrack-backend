import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { formatAgeLabel } from '../utils/age';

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
  const [pendingDateFilter, setPendingDateFilter] = useState('ALL');
  const [pendingCustomDate, setPendingCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );

  const [acceptedSearch, setAcceptedSearch] = useState('');
  const [acceptedDateFilter, setAcceptedDateFilter] = useState('ALL');
  const [acceptedCustomDate, setAcceptedCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );

  const [queueSearch, setQueueSearch] = useState('');
  const [activeTab, setActiveTab] = useState('queue');
  const [patientCode, setPatientCode] = useState('');
  const [lookupPatient, setLookupPatient] = useState(null);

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
    return () =>
      window.removeEventListener('meditrack:profile-updated', onProfileUpdated);
  }, [fetchDoctorDashboard, fetchDoctorAppointments]);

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

  const navigateToPatientChart = useCallback(
    (codeToLoad, patientSummary = null) => {
      const cleanCode = String(codeToLoad || '').trim();
      if (!cleanCode) return;

      navigate(`/doctor/patients/${encodeURIComponent(cleanCode)}`, {
        state: {
          patientCode: cleanCode,
          patientSummary,
          doctor: {
            fullName: rawDoctorName,
            specialization: doctorProfile?.specialization,
            licenseNumber: doctorProfile?.licenseNumber,
            hospitalAddress: doctorAddress || doctorProfile?.hospitalAddress,
          },
        },
      });
    },
    [
      doctorAddress,
      doctorProfile?.hospitalAddress,
      doctorProfile?.licenseNumber,
      doctorProfile?.specialization,
      navigate,
      rawDoctorName,
    ]
  );

  const handleLookupPatientById = useCallback(
    async (e) => {
      e.preventDefault();
      const cleanCode = String(patientCode || '').trim();
      if (!cleanCode) return;

      const { token: currentToken, headers } = getAuthHeaders();
      if (!currentToken) {
        navigate('/login');
        return;
      }

      setLookupLoading(true);
      setLookupPatient(null);
      setMessage({ type: '', text: '' });

      try {
        const searchRes = await fetch(
          `${API}/patients/search?patientCode=${encodeURIComponent(cleanCode)}`,
          { headers }
        );
        const summary = await searchRes.json().catch(() => ({}));
        if (!searchRes.ok) {
          throw new Error(summary.error || `No patient found with ID: ${cleanCode}`);
        }
        setLookupPatient(summary);
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      } finally {
        setLookupLoading(false);
      }
    },
    [navigate, patientCode]
  );

  const handleAcceptAppointment = async (appointmentId, code, patientSummary) => {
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

      await fetchDoctorAppointments();
      if (code) {
        navigateToPatientChart(code, patientSummary);
      } else {
        setMessage({
          type: 'success',
          text: `Appointment APT-${appointmentId} accepted and moved to Accepted Patients.`,
        });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const pendingAppointments = doctorAppointments.filter(
    (apt) => (apt.status || 'PENDING').toUpperCase() === 'PENDING'
  );
  const acceptedAppointments = doctorAppointments.filter((apt) => {
    const s = (apt.status || 'PENDING').toUpperCase();
    return s === 'APPROVED' || s === 'CONFIRMED' || s === 'ACCEPTED';
  });

  const normalizedPendingSearch = pendingSearch.trim().toLowerCase();
  const filteredPendingAppointments = pendingAppointments.filter((apt) => {
    const pat = apt.patient || {};
    const patName = String(
      pat.user?.fullName || pat.fullName || apt.patientName || ''
    ).toLowerCase();
    const matchesName =
      !normalizedPendingSearch || patName.includes(normalizedPendingSearch);
    const matchesDate = matchesPeriodFilter(
      apt.appointmentDate || apt.createdAt,
      pendingDateFilter,
      pendingCustomDate
    );
    return matchesName && matchesDate;
  });

  const normalizedAcceptedSearch = acceptedSearch.trim().toLowerCase();
  const filteredAcceptedAppointments = acceptedAppointments.filter((apt) => {
    const pat = apt.patient || {};
    const patName = String(
      pat.user?.fullName || pat.fullName || apt.patientName || ''
    ).toLowerCase();
    const matchesName =
      !normalizedAcceptedSearch || patName.includes(normalizedAcceptedSearch);
    const matchesDate = matchesPeriodFilter(
      apt.updatedAt || apt.appointmentDate || apt.createdAt,
      acceptedDateFilter,
      acceptedCustomDate
    );
    return matchesName && matchesDate;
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
      badge: lookupPatient ? '1' : null,
    },
  ];

  return (
    <Layout
      title={doctorDisplayLabel || 'Doctor Workspace'}
      subtitle={`Patient Care${
        doctorProfile?.specialization ? ` · ${doctorProfile.specialization}` : ''
      } · Age: ${doctorAgeLabel} · Review appointment requests, look up patient IDs directly, and open patient charts.`}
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
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F2342]">
                    Pending Requests ({filteredPendingAppointments.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Accepting a request moves it to the Accepted Patients section.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[190px] sm:min-w-[220px]">
                    <input
                      type="text"
                      value={pendingSearch}
                      onChange={(e) => setPendingSearch(e.target.value)}
                      placeholder="Search..."
                      aria-label="Search pending requests"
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
                  {['ALL', 'TODAY', 'YESTERDAY'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPendingDateFilter(mode)}
                      className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer ${
                        pendingDateFilter === mode
                          ? 'bg-[#0F2342] text-white'
                          : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB]'
                      }`}
                    >
                      {mode === 'ALL' ? 'All' : mode === 'TODAY' ? 'Today' : 'Yesterday'}
                    </button>
                  ))}
                  <input
                    type="date"
                    value={pendingCustomDate}
                    onChange={(e) => {
                      setPendingCustomDate(e.target.value);
                      setPendingDateFilter('DATE');
                    }}
                    className={`px-2.5 py-1.5 rounded-[8px] text-xs bg-[#FFFFFF] border cursor-pointer ${
                      pendingDateFilter === 'DATE'
                        ? 'border-[#B91C3C] text-[#0F2342] font-medium'
                        : 'border-[#E5E7EB] text-[#1E293B]'
                    }`}
                  />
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
                  No pending requests matched your current filter.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-[10px] overflow-hidden">
                  {filteredPendingAppointments.map((apt) => {
                    const pat = apt.patient || {};
                    const patName =
                      pat.user?.fullName || pat.fullName || apt.patientName || 'Patient';
                    const patCode = pat.patientCode || apt.patientCode || '';

                    return (
                      <div
                        key={apt.id}
                        className="px-4 py-3 bg-[#FBF6F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#B91C3C]">APT-{apt.id}</span>
                            <span className="font-semibold text-[#0F2342] text-sm">
                              {patName}
                            </span>
                            {patCode && (
                              <span className="text-[#64748B]">({patCode})</span>
                            )}
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              PENDING
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-0.5">
                            {apt.appointmentDate} · {apt.timeSlot || 'OPD'} ·{' '}
                            {apt.reason || 'Consultation'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleAcceptAppointment(apt.id, patCode, pat)
                            }
                            className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                          >
                            Accept &amp; Open Chart
                          </button>
                          {patCode && (
                            <button
                              type="button"
                              onClick={() => navigateToPatientChart(patCode, pat)}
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
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F2342]">
                    Accepted Patients ({filteredAcceptedAppointments.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    All appointment requests you have accepted.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[190px] sm:min-w-[220px]">
                    <input
                      type="text"
                      value={acceptedSearch}
                      onChange={(e) => setAcceptedSearch(e.target.value)}
                      placeholder="Search..."
                      aria-label="Search accepted patients"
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
                  {['ALL', 'TODAY', 'YESTERDAY'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAcceptedDateFilter(mode)}
                      className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer ${
                        acceptedDateFilter === mode
                          ? 'bg-[#0F2342] text-white'
                          : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB]'
                      }`}
                    >
                      {mode === 'ALL' ? 'All' : mode === 'TODAY' ? 'Today' : 'Yesterday'}
                    </button>
                  ))}
                  <input
                    type="date"
                    value={acceptedCustomDate}
                    onChange={(e) => {
                      setAcceptedCustomDate(e.target.value);
                      setAcceptedDateFilter('DATE');
                    }}
                    className={`px-2.5 py-1.5 rounded-[8px] text-xs bg-[#FFFFFF] border cursor-pointer ${
                      acceptedDateFilter === 'DATE'
                        ? 'border-[#B91C3C] text-[#0F2342] font-medium'
                        : 'border-[#E5E7EB] text-[#1E293B]'
                    }`}
                  />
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
                  No accepted patients matched your current filter.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-[10px] overflow-hidden">
                  {filteredAcceptedAppointments.map((apt) => {
                    const pat = apt.patient || {};
                    const patName =
                      pat.user?.fullName || pat.fullName || apt.patientName || 'Patient';
                    const patCode = pat.patientCode || apt.patientCode || '';

                    return (
                      <div
                        key={apt.id}
                        className="px-4 py-3 bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#B91C3C]">APT-{apt.id}</span>
                            <span className="font-semibold text-[#0F2342] text-sm">
                              {patName}
                            </span>
                            {patCode && (
                              <span className="text-[#64748B]">({patCode})</span>
                            )}
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDECE8] text-[#B91C3C]">
                              ACCEPTED
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-0.5">
                            {apt.appointmentDate} · {apt.timeSlot || 'OPD'} ·{' '}
                            {apt.reason || 'Consultation'}
                          </p>
                        </div>
                        {patCode && (
                          <button
                            type="button"
                            onClick={() => navigateToPatientChart(patCode, pat)}
                            className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer shrink-0"
                          >
                            Open Chart ({patCode}) →
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {authorizedList.length > 0 && (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

                {filteredQueueList.length > 0 && (
                  <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-[10px] overflow-hidden">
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
                          className="px-4 py-3 bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={avatar}
                              alt={name}
                              className="w-10 h-10 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-semibold text-[#0F2342]">
                                  {name}
                                </h3>
                                <span className="text-[11px] font-semibold text-[#B91C3C]">
                                  {code}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FDECE8] text-[#B91C3C]">
                                  DIRECT ACCESS
                                </span>
                              </div>
                              <p className="text-xs text-[#64748B]">
                                Age: {ageText} · City: {cityText} · ID: {code || 'N/A'}
                              </p>
                            </div>
                          </div>

                          {code && (
                            <button
                              type="button"
                              onClick={() => navigateToPatientChart(code, pat)}
                              className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer shrink-0"
                            >
                              Open Patient Chart →
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {activeTab === 'lookup' && (
          <section className="space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F2342]">
                  Direct Patient ID Lookup
                </h3>
                <p className="text-xs text-[#64748B]">
                  Enter a Health ID to verify the patient name and open the full chart page.
                </p>
              </div>

              <form
                onSubmit={handleLookupPatientById}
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
                  {lookupLoading ? 'Searching...' : 'Find Patient'}
                </button>
              </form>

              {lookupPatient && (
                <div className="pt-4 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={getAvatarByGender(
                        lookupPatient.gender,
                        lookupPatient.avatarUrl,
                        false
                      )}
                      alt={lookupPatient.fullName || 'Patient'}
                      className="w-10 h-10 rounded-full object-cover border border-[#E5E7EB]"
                    />
                    <div>
                      <span className="text-[11px] font-semibold text-[#B91C3C]">
                        {lookupPatient.patientCode || patientCode}
                      </span>
                      <h3 className="text-base font-semibold text-[#0F2342]">
                        {lookupPatient.fullName || 'Patient'}
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Age:{' '}
                        {formatAgeLabel(
                          lookupPatient.dateOfBirth || lookupPatient.dob
                        )}{' '}
                        · City: {extractCity(lookupPatient)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigateToPatientChart(
                        lookupPatient.patientCode || patientCode,
                        lookupPatient
                      )
                    }
                    className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                  >
                    Open Patient Chart →
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </Layout>
  );
}
