import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import LivingTimeline from '../components/LivingTimeline';
import { exportRecordsToPdf } from '../utils/pdfExport';
import { calculateAgeFromDob, formatAgeLabel } from '../utils/age';

const API = 'https://meditrack-backend-fee1.onrender.com/api/doctor';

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
  const [queueSearch, setQueueSearch] = useState('');
  const [activeTab, setActiveTab] = useState('queue');
  const [patientCode, setPatientCode] = useState('');
  const [emergencyReason, setEmergencyReason] = useState('');
  const [showEmergencyPrompt, setShowEmergencyPrompt] = useState(false);

  const [patientData, setPatientData] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [historyFilter, setHistoryFilter] = useState('ALL');
  const [historyCustomDate, setHistoryCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );
  const [accessType, setAccessType] = useState('');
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
      if (doc?.gender) {
        setDoctorGender(doc.gender);
        localStorage.setItem('gender', doc.gender);
      }
      if (doc?.dateOfBirth || doc?.dob) {
        const resolvedDob = doc.dateOfBirth || doc.dob;
        setDoctorDob(resolvedDob);
        localStorage.setItem('dateOfBirth', resolvedDob);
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
  }, [fetchDoctorDashboard]);

  const handleDoctorPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Please select a valid image file.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setDoctorAvatarUrl(dataUrl);
      localStorage.setItem('doctorAvatarUrl', dataUrl);
      setMessage({ type: 'success', text: 'Profile photo updated.' });
    };
    reader.readAsDataURL(file);
  };

  const handleResetDoctorPhoto = () => {
    setDoctorAvatarUrl('');
    localStorage.removeItem('doctorAvatarUrl');
    setMessage({ type: 'success', text: 'Reverted to default gender avatar.' });
  };

  const handleSaveDoctorProfile = async (e) => {
    e.preventDefault();
    const { headers } = getAuthHeaders();
    const payload = {
      gender: doctorGender,
      hospitalAddress: doctorAddress.trim(),
      avatarUrl: doctorAvatarUrl,
    };

    try {
      const res = await fetch(`${API}/profile`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Could not update profile.');
      }

      localStorage.setItem('gender', doctorGender);
      localStorage.setItem('hospitalAddress', doctorAddress.trim());
      setDoctorProfile((prev) => ({ ...(prev || {}), ...payload }));
      setMessage({
        type: 'success',
        text: 'Profile updated successfully.',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.message || 'Could not update profile.',
      });
    }
  };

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
    {
      id: 'profile',
      label: 'Edit Profile',
      icon: '✎',
      badge: null,
    },
  ];

  return (
    <Layout
      title={doctorDisplayLabel || 'Doctor Workspace'}
      subtitle={`Patient Care${
        doctorProfile?.specialization ? ` · ${doctorProfile.specialization}` : ''
      } · Age: ${doctorAgeLabel} · Review patient requests, check charts, and log prescriptions.`}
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
                : message.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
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
              Total Patients
            </p>
            <p className="text-2xl font-semibold text-[#0F2342] mt-1">
              {authorizedList.length}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Assigned &amp; requested charts</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              Pending Requests
            </p>
            <p className="text-2xl font-semibold text-[#0F2342] mt-1">
              {pendingCount}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Awaiting your approval</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B91C3C]">
              Active Charts
            </p>
            <p className="text-2xl font-semibold text-[#0F2342] mt-1">
              {grantedCount}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Approved / emergency access</p>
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
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="text-[11px] text-[#B91C3C] hover:underline cursor-pointer"
              >
                Edit Profile
              </button>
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
            Patient Requests &amp; Queue ({authorizedList.length})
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
            Patient Chart Lookup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2.5 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-[#B91C3C] text-white'
                : 'bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
            }`}
          >
            Edit Profile
          </button>
        </div>

        {activeTab === 'queue' && (
          <section className="space-y-4">
            {authorizedList.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] px-5 py-3.5 shadow-sm">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F2342]">
                    Patient Queue ({filteredQueueList.length})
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

            {loading ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-10 text-center text-[13px] text-[#64748B]">
                Loading patient requests &amp; queue...
              </div>
            ) : authorizedList.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-8 text-center space-y-3">
                <p className="text-[13px] text-[#64748B]">
                  No patient requests or active consultations yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('lookup')}
                  className="px-4 py-2 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                >
                  Look Up Patient by Health ID →
                </button>
              </div>
            ) : filteredQueueList.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-8 text-center space-y-3">
                <p className="text-[13px] text-[#64748B]">
                  No patients matched &ldquo;{queueSearch}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setQueueSearch('')}
                  className="px-4 py-1.5 rounded-[8px] text-xs font-medium bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1] hover:bg-[#E2E8F0] cursor-pointer"
                >
                  Reset Search
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {filteredQueueList.map((item) => {
                  const pat = item.patient || {};
                  const code = pat.patientCode || '';
                  const name = pat.user?.fullName || pat.fullName || 'Patient';
                  const ageText = formatAgeLabel(pat.dateOfBirth || pat.dob);
                  const cityText = extractCity(pat);
                  const isPending = item.status === 'PENDING';
                  const avatar = getAvatarByGender(pat.gender, pat.avatarUrl, false);

                  return (
                    <div
                      key={item.id}
                      className="bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#B91C3C]/50 rounded-[12px] p-5 shadow-sm flex flex-col justify-between space-y-4 transition-colors"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#B91C3C]">{code}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-semibold ${
                              item.status === 'GRANTED'
                                ? 'bg-[#FDECE8] text-[#B91C3C]'
                                : item.status === 'EMERGENCY'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1]'
                            }`}
                          >
                            {isPending ? 'NEW REQUEST (PENDING)' : item.status}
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
                        {isPending ? (
                          <button
                            type="button"
                            onClick={() => handleAcceptRequest(item.id, code)}
                            className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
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
                            className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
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

        {activeTab === 'lookup' && (
          <section className="space-y-8">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] overflow-hidden shadow-sm grid sm:grid-cols-12 items-center">
              <img
                src="/diagnostic-lab.jpeg"
                alt="MediCare Hospital diagnostic laboratory"
                className="sm:col-span-4 w-full h-36 sm:h-full object-cover"
              />
              <div className="sm:col-span-8 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B91C3C]">
                  Clinical Diagnostics &amp; Chart Access
                </p>
                <h3 className="text-base font-semibold text-[#0F2342] mt-0.5">
                  Patient Record Lookup
                </h3>
                <p className="text-xs text-[#64748B] mt-1">
                  Enter a Health ID to check patient consent, review past diagnostics, and record prescriptions.
                </p>
              </div>
            </div>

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
                  {lookupLoading ? 'Checking Consent...' : 'Lookup Patient Chart'}
                </button>
              </form>

              {patientData && !canWriteRecords && (
                <div className="pt-3 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#1E293B]">
                    Found <span className="font-semibold text-[#0F2342]">{patientData.fullName}</span> (
                    <span className="font-semibold text-[#B91C3C]">{patientData.patientCode}</span> · Age:{' '}
                    <span className="font-semibold text-[#0F2342]">
                      {formatAgeLabel(patientData.dateOfBirth || patientData.dob)}
                    </span>{' '}
                    · City:{' '}
                    <span className="font-semibold text-[#0F2342]">
                      {extractCity(patientData)}
                    </span>
                    ). Patient approval is required to view or add records.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRequestAccess(false)}
                      disabled={lookupLoading}
                      className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                    >
                      Request Patient Consent
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEmergencyPrompt((v) => !v)}
                      disabled={lookupLoading}
                      className="px-4 py-2 rounded-[8px] text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer"
                    >
                      Emergency Access
                    </button>
                  </div>
                </div>
              )}

              {showEmergencyPrompt && (
                <div className="pt-3 border-t border-amber-200 flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={emergencyReason}
                    onChange={(e) => setEmergencyReason(e.target.value)}
                    placeholder="Enter emergency reason (recorded in hospital activity log)..."
                    className="flex-1 px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-amber-300 text-xs text-[#1E293B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRequestAccess(true)}
                    disabled={lookupLoading}
                    className="px-4 py-2.5 rounded-[8px] text-xs font-medium bg-amber-700 hover:bg-amber-800 text-white cursor-pointer"
                  >
                    Confirm Emergency Access
                  </button>
                </div>
              )}
            </div>

            {patientData && canWriteRecords && (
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
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                        accessType === 'EMERGENCY'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-[#FDECE8] text-[#B91C3C]'
                      }`}
                    >
                      {accessType}
                    </span>
                  </div>

                  {recordSaved ? (
                    <div className="space-y-4 pt-1">
                      <div className="p-4 rounded-[10px] bg-[#EEF2F6] border border-[#CBD5E1] text-xs text-[#0F2342] space-y-1">
                        <p className="font-semibold">
                          ✓ Visit note &amp; prescription saved to patient records.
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

        {activeTab === 'profile' && (
          <section className="max-w-2xl">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-base font-semibold text-[#0F2342]">
                  Edit Doctor Profile
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Age: {doctorAgeLabel} · Upload your own photo or use the default avatar for your selected gender.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[#E5E7EB]">
                <img
                  src={doctorCurrentAvatar}
                  alt={doctorDisplayLabel || 'Doctor'}
                  className="w-20 h-20 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                />
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <label className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer">
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleDoctorPhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {doctorAvatarUrl && (
                      <button
                        type="button"
                        onClick={handleResetDoctorPhoto}
                        className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
                      >
                        Use Default Avatar
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    JPG, PNG, or WebP. Shown on your dashboard and prescription profile.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveDoctorProfile} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#0F2342] mb-1">
                      Gender
                    </label>
                    <select
                      value={doctorGender}
                      onChange={(e) => setDoctorGender(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#0F2342] mb-1">
                      Medical License ID
                    </label>
                    <input
                      type="text"
                      disabled
                      value={doctorProfile?.licenseNumber || 'Not available'}
                      className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FBF6F0] border border-[#E5E7EB] text-sm text-[#64748B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Hospital / Clinic Address
                  </label>
                  <input
                    type="text"
                    value={doctorAddress}
                    onChange={(e) => setDoctorAddress(e.target.value)}
                    placeholder="Address, city, state"
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-[8px] text-[13px] font-medium bg-[#0F2342] hover:bg-[#193259] text-white cursor-pointer"
                >
                  Save Profile Changes
                </button>
              </form>
            </div>
          </section>
        )}
      </div>
    </Layout>
  );
}
