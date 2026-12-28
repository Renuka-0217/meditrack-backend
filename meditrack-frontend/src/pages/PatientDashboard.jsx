import { useEffect, useState, useRef, useCallback } from 'react';
import api from '../api/axios';
import Layout from '../components/Layout';
import PatientIdCard from '../components/PatientIdCard';
import { exportRecordsToPdf, buildRecordViewerPayload } from '../utils/pdfExport';
import { calculateAgeFromDob, formatAgeLabel } from '../utils/age';
import ReportComparisonModal from '../components/ReportComparisonModal';
import AiHealthAssistant from '../components/AiHealthAssistant';

const formatDoctorTitle = (name) => {
  if (!name || !name.trim()) return 'Assigned Physician';
  const clean = name.trim();
  return clean.toLowerCase().startsWith('dr.') ? clean : `Dr. ${clean}`;
};

const DEFAULT_DOCTOR_AVATARS = {
  male: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=300&q=80',
  female: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=300&q=80',
  other: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=300&q=80',
};

const DEFAULT_PATIENT_AVATARS = {
  male: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  female: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  other: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
};

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

const FALLBACK_DOCTORS = [
  {
    id: 'doc-1',
    doctorCode: 'MED-DOC-101',
    fullName: 'Ananya Deshmukh',
    specialization: 'Cardiology',
    experienceYears: 9,
    hospitalName: 'MediCare Heart OPD',
    availableDays: 'Mon–Fri',
    gender: 'Female',
  },
  {
    id: 'doc-2',
    doctorCode: 'MED-DOC-102',
    fullName: 'Rohan Kulkarni',
    specialization: 'General Medicine',
    experienceYears: 7,
    hospitalName: 'MediCare Main OPD',
    availableDays: 'Daily',
    gender: 'Male',
  },
  {
    id: 'doc-3',
    doctorCode: 'MED-DOC-103',
    fullName: 'Meera Joshi',
    specialization: 'Dermatology',
    experienceYears: 6,
    hospitalName: 'MediCare Skin Clinic',
    availableDays: 'Tue–Sat',
    gender: 'Female',
  },
];

const getLocalProfileKey = (code) =>
  `meditrack_patient_profile_${code || localStorage.getItem('email') || 'default'}`;

const getSharedEmergencyKey = (code) =>
  `meditrack_emergency_${code || localStorage.getItem('email') || 'default'}`;

const getAvatarByGender = (gender, customAvatar, isDoctor = false) => {
  if (customAvatar) return customAvatar;
  const g = String(gender || '').trim().toLowerCase();
  const map = isDoctor ? DEFAULT_DOCTOR_AVATARS : DEFAULT_PATIENT_AVATARS;
  if (g === 'male' || g === 'm') return map.male;
  if (g === 'female' || g === 'f') return map.female;
  return map.other;
};

const getDoctorAvatar = (doc) =>
  getAvatarByGender(doc?.gender || doc?.user?.gender, doc?.avatarUrl, true);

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

const matchesRecordQuery = (record, query) => {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    record.id,
    record.diagnosis,
    record.symptoms,
    record.prescription,
    record.additionalInstructions,
    record.doctor?.user?.fullName,
    record.doctor?.doctorCode,
    record.doctorName,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
};

export default function PatientDashboard() {
  const [activeTab, setActiveTab] = useState('BOOK');
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [accessRequests, setAccessRequests] = useState([]);
  const [patientProfile, setPatientProfile] = useState(null);

  const bookSectionRef = useRef(null);
  const appointmentsSectionRef = useRef(null);
  const recordsSectionRef = useRef(null);
  const timelineSectionRef = useRef(null);
  const consentSectionRef = useRef(null);
  const profileSectionRef = useRef(null);

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [doctorSearch, setDoctorSearch] = useState('');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('10:00 AM');
  const [reason, setReason] = useState('');

  const [appointmentFilter, setAppointmentFilter] = useState('ALL');
  const [appointmentCustomDate, setAppointmentCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );

  const [recordFilter, setRecordFilter] = useState('ALL');
  const [recordCustomDate, setRecordCustomDate] = useState(() =>
    getLocalDateKey(new Date())
  );
  const [recordSearch, setRecordSearch] = useState('');

  const [bloodGroup, setBloodGroup] = useState('');
  const [gender, setGender] = useState(
    () =>
      localStorage.getItem('gender') ||
      localStorage.getItem('pendingGender') ||
      'Female'
  );
  const [dateOfBirth, setDateOfBirth] = useState(() => {
    const emailKey = (localStorage.getItem('email') || '').trim().toLowerCase();
    return (
      localStorage.getItem('dateOfBirth') ||
      (emailKey ? localStorage.getItem(`meditrack_dob_${emailKey}`) : '') ||
      localStorage.getItem('pendingDob') ||
      ''
    );
  });
  const [patientAvatarUrl, setPatientAvatarUrl] = useState(
    () => localStorage.getItem('patientAvatarUrl') || ''
  );
  const [allergies, setAllergies] = useState('');
  const [criticalNote, setCriticalNote] = useState('');
  const [editingEmergency, setEditingEmergency] = useState(false);
  const [chronicConditions, setChronicConditions] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');

  const [chartRange, setChartRange] = useState('6M');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pdfBusyId, setPdfBusyId] = useState(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [viewedRecord, setViewedRecord] = useState(null);

  const timeSlots = [
    '09:30 AM',
    '10:00 AM',
    '11:30 AM',
    '02:00 PM',
    '04:00 PM',
    '05:30 PM',
  ];

  const scrollToSection = useCallback((tabId) => {
    const refMap = {
      BOOK: bookSectionRef,
      APPOINTMENTS: appointmentsSectionRef,
      RECORDS: recordsSectionRef,
      TIMELINE: timelineSectionRef,
      CONSENT: consentSectionRef,
      PROFILE: profileSectionRef,
    };
    const targetRef = refMap[tabId];
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        targetRef?.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    });
  }, []);

  const selectTabAndScroll = useCallback(
    (tabId) => {
      setActiveTab(tabId);
      setError('');
      scrollToSection(tabId);
    },
    [scrollToSection]
  );

  const fetchDoctors = async () => {
    try {
      const res = await api.get('/appointments/doctors');
      const list = Array.isArray(res.data) ? res.data : [];
      setDoctors(list.length > 0 ? list : FALLBACK_DOCTORS);
    } catch {
      setDoctors(FALLBACK_DOCTORS);
    }
  };

  const fetchAppointments = async () => {
    try {
      const res = await api.get('/appointments/patient');
      setAppointments(Array.isArray(res.data) ? res.data : []);
    } catch {
    }
  };

  const fetchDashboardData = useCallback(async () => {
    const fallbackCode = patientProfile?.patientCode || 'MED-PAT-10001';
    const hydrateLocal = (code) => {
      try {
        const raw = localStorage.getItem(getLocalProfileKey(code));
        const sharedRaw = localStorage.getItem(getSharedEmergencyKey(code));
        const shared = sharedRaw ? JSON.parse(sharedRaw) : null;
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.bloodGroup !== undefined) setBloodGroup(saved.bloodGroup);
          if (saved.gender) {
            setGender(saved.gender);
            localStorage.setItem('gender', saved.gender);
          }
          if (saved.dateOfBirth) {
            setDateOfBirth(saved.dateOfBirth);
            localStorage.setItem('dateOfBirth', saved.dateOfBirth);
          }
          if (saved.avatarUrl) setPatientAvatarUrl(saved.avatarUrl);
          if (saved.allergies !== undefined) setAllergies(saved.allergies);
          if (saved.criticalNote !== undefined) setCriticalNote(saved.criticalNote);
          if (saved.chronicConditions !== undefined)
            setChronicConditions(saved.chronicConditions);
          if (saved.emergencyContact !== undefined)
            setEmergencyContact(saved.emergencyContact);
          if (saved.address !== undefined) setAddress(saved.address);
        }
        if (shared) {
          if (shared.allergies !== undefined) setAllergies(shared.allergies);
          if (shared.criticalNote !== undefined) setCriticalNote(shared.criticalNote);
          if (shared.emergencyContact !== undefined)
            setEmergencyContact(shared.emergencyContact);
        }
      } catch {
      }
    };

    try {
      const res = await api.get('/patient/dashboard');
      const p = res.data?.patient;
      if (p) {
        const code = p.patientCode || fallbackCode;
        let shared = null;
        try {
          const rawShared = localStorage.getItem(getSharedEmergencyKey(code));
          shared = rawShared ? JSON.parse(rawShared) : null;
        } catch {
          shared = null;
        }

        const resolvedAllergies = shared?.allergies ?? p.allergies ?? '';
        const resolvedCriticalNote = shared?.criticalNote ?? p.criticalNote ?? '';
        const resolvedEmergencyContact =
          shared?.emergencyContact ?? p.emergencyContact ?? '';

        setPatientProfile({
          ...p,
          allergies: resolvedAllergies,
          criticalNote: resolvedCriticalNote,
          emergencyContact: resolvedEmergencyContact,
        });
        setBloodGroup(p.bloodGroup || '');
        if (p.gender) {
          setGender(p.gender);
          localStorage.setItem('gender', p.gender);
        }
        const resolvedDob =
          res.data?.dateOfBirth || p.dateOfBirth || p.dob || p.user?.dateOfBirth || '';
        if (resolvedDob) {
          setDateOfBirth(resolvedDob);
          localStorage.setItem('dateOfBirth', resolvedDob);
        }
        if (p.avatarUrl) {
          setPatientAvatarUrl(p.avatarUrl);
        }
        setAllergies(resolvedAllergies);
        setCriticalNote(resolvedCriticalNote);
        setChronicConditions(p.chronicConditions || '');
        setEmergencyContact(resolvedEmergencyContact);
        setAddress(p.address || '');
        hydrateLocal(code);
      } else {
        hydrateLocal(fallbackCode);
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
      hydrateLocal(fallbackCode);
    }
  }, [patientProfile?.patientCode]);

  useEffect(() => {
    fetchDoctors();
    fetchAppointments();
    fetchDashboardData();
  }, [fetchDashboardData]);

  useEffect(() => {
    const onProfileUpdated = (event) => {
      const detail = event?.detail || {};
      if (detail.dateOfBirth) {
        setDateOfBirth(detail.dateOfBirth);
      }
      if (detail.gender) {
        setGender(detail.gender);
      }
      if (detail.avatarUrl) {
        setPatientAvatarUrl(detail.avatarUrl);
      }
      fetchDashboardData();
    };
    window.addEventListener('meditrack:profile-updated', onProfileUpdated);
    return () => window.removeEventListener('meditrack:profile-updated', onProfileUpdated);
  }, [fetchDashboardData]);

  const handlePatientPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPatientAvatarUrl(dataUrl);
      localStorage.setItem('patientAvatarUrl', dataUrl);
      setMessage('Profile photo updated.');
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleResetPatientPhoto = () => {
    setPatientAvatarUrl('');
    localStorage.removeItem('patientAvatarUrl');
    setMessage('Reverted to default gender avatar.');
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
        patientAddressSnapshot: address,
      });
      const docName = formatDoctorTitle(
        selectedDoctor.fullName || selectedDoctor.user?.fullName || selectedDoctor.name
      );
      setMessage(
        `Visit request submitted to ${docName} for ${appointmentDate} at ${timeSlot}. Physician confirmation is required for this consultation.`
      );
      setReason('');
      setSelectedDoctor(null);
      await fetchAppointments();
      selectTabAndScroll('APPOINTMENTS');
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

    const code = patientProfile?.patientCode || 'MED-PAT-10001';
    const cleanAllergies = (allergies || '').trim();
    const cleanCriticalNote = (criticalNote || '').trim();
    const cleanEmergencyContact = (emergencyContact || '').trim();
    const cleanAddress = (address || '').trim();

    const payload = {
      bloodGroup,
      gender,
      allergies: cleanAllergies,
      criticalNote: cleanCriticalNote,
      chronicConditions,
      emergencyContact: cleanEmergencyContact,
      address: cleanAddress,
      avatarUrl: patientAvatarUrl,
    };

    try {
      await api.put('/patient/profile', payload);
      localStorage.setItem('gender', gender);
      localStorage.setItem(
        getLocalProfileKey(code),
        JSON.stringify({ ...payload, dateOfBirth })
      );
      localStorage.setItem(
        getSharedEmergencyKey(code),
        JSON.stringify({
          allergies: cleanAllergies,
          criticalNote: cleanCriticalNote,
          emergencyContact: cleanEmergencyContact,
        })
      );
      setAddress(cleanAddress);
      setPatientProfile((prev) => ({ ...(prev || {}), ...payload }));
      setEditingEmergency(false);
      setMessage('Health and emergency profile updated and synchronized.');
    } catch (err) {
      const errData = err.response?.data;
      setError(
        (typeof errData === 'string' && errData) ||
          errData?.error ||
          errData?.message ||
          'Could not update profile.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status = 'PENDING') => {
    const normalized = status.toUpperCase();
    if (normalized === 'APPROVED' || normalized === 'CONFIRMED' || normalized === 'GRANTED') {
      return 'bg-[#FDECE8] text-[#B91C3C] border-[#B91C3C]/30';
    }
    if (normalized === 'COMPLETED') {
      return 'bg-[#EEF2F6] text-[#0F2342] border-[#CBD5E1]';
    }
    if (normalized === 'CANCELLED' || normalized === 'REJECTED') {
      return 'bg-rose-50 text-rose-800 border-rose-200';
    }
    if (normalized === 'EMERGENCY') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return 'bg-amber-50 text-amber-800 border-amber-200';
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

  const patientAgeLabel = formatAgeLabel(
    dateOfBirth || patientProfile?.dateOfBirth || patientProfile?.dob
  );

  const patientCurrentAvatar = getAvatarByGender(gender, patientAvatarUrl, false);

  const handleDownloadPdf = async (ids, keyLabel = 'ALL', subsetRecords = null) => {
    setError('');
    setPdfBusyId(keyLabel);
    try {
      const idSet = new Set(Array.isArray(ids) ? ids : [ids]);
      const chosenRecords =
        subsetRecords || records.filter((r) => idSet.has(r.id));
      const computedAge = calculateAgeFromDob(
        dateOfBirth || patientProfile?.dateOfBirth || patientProfile?.dob
      );

      await exportRecordsToPdf(ids, {
        records: chosenRecords.length > 0 ? chosenRecords : records,
        patient: {
          fullName: patientFullName,
          gender: gender || patientProfile?.gender,
          dateOfBirth:
            dateOfBirth || patientProfile?.dateOfBirth || patientProfile?.dob,
          age: computedAge,
          weightKg:
            chosenRecords[0]?.weightKg ??
            patientProfile?.weightKg ??
            patientProfile?.weight,
          address:
            chosenRecords[0]?.patientAddressSnapshot ||
            address ||
            patientProfile?.address ||
            '',
        },
        doctor:
          chosenRecords.length === 1 && chosenRecords[0]?.doctor
            ? chosenRecords[0].doctor
            : {
                fullName:
                  chosenRecords[0]?.doctor?.user?.fullName ||
                  chosenRecords[0]?.doctorName ||
                  '',
                specialization: chosenRecords[0]?.doctor?.specialization || '',
                licenseNumber: chosenRecords[0]?.doctor?.licenseNumber || '',
                hospitalAddress: chosenRecords[0]?.doctor?.hospitalAddress || '',
              },
      });
      setMessage('Medical record PDF downloaded.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPdfBusyId(null);
    }
  };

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
      d.id,
      d.doctorCode,
      d.licenseNumber,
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

  const filteredRecords = records.filter(
    (rec) =>
      matchesPeriodFilter(
        rec.visitDate || rec.createdAt,
        recordFilter,
        recordCustomDate
      ) && matchesRecordQuery(rec, recordSearch)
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
      : (criticalNote && criticalNote.trim() !== '') ||
        (chronicConditions && chronicConditions.toLowerCase() !== 'none')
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
      label: 'Direct Access Log',
      icon: '◈',
      badge: pendingAccessCount > 0 ? `${pendingAccessCount} New` : accessRequests.length,
    },
    { id: 'PROFILE', label: 'Health Profile', icon: '◉' },
  ];

  const viewerPayload = viewedRecord
    ? buildRecordViewerPayload({
        record: viewedRecord,
        patient: {
          fullName: patientFullName,
          gender: gender || patientProfile?.gender,
          dateOfBirth:
            dateOfBirth || patientProfile?.dateOfBirth || patientProfile?.dob,
          age: calculateAgeFromDob(
            dateOfBirth || patientProfile?.dateOfBirth || patientProfile?.dob
          ),
          weightKg:
            viewedRecord.weightKg ??
            patientProfile?.weightKg ??
            patientProfile?.weight,
          address:
            viewedRecord.patientAddressSnapshot ||
            address ||
            patientProfile?.address ||
            '',
        },
        doctor: viewedRecord.doctor || {},
      })
    : null;

  return (
    <Layout
      title="Patient Care Workspace"
      subtitle={
        patientProfile?.patientCode
          ? `Patient ID: ${patientProfile.patientCode} · Age: ${patientAgeLabel} · Schedule outpatient visits, review direct ID access, and view clinical records.`
          : 'Schedule outpatient visits, track consultation status, and review clinical records.'
      }
      navItems={sidebarNavItems}
      activeTab={activeTab}
      onSelectTab={selectTabAndScroll}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Total Records
          </p>
          <p className="text-2xl font-semibold text-[#0F2342] mt-1">
            {records.length}
          </p>
          <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#B91C3C] text-white">
            {grantedAccessCount} direct ID access
          </span>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Last Consultation
            </p>
            <p className="text-2xl font-semibold text-[#0F2342] mt-1">
              {lastConsultationLabel}
            </p>
            <p className="text-xs text-[#64748B] mt-1 truncate">
              {latestRecord?.diagnosis || 'No clinical note yet'}
            </p>
          </div>
          <img
            src={getDoctorAvatar(latestRecord?.doctor)}
            alt="Physician"
            className="w-9 h-9 rounded-full object-cover border border-[#E5E7EB] shrink-0"
          />
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Active Appointments
          </p>
          <p className="text-2xl font-semibold text-[#0F2342] mt-1">
            {activeAppointmentsCount}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {pendingAccessCount > 0
              ? `${pendingAccessCount} ID access log${pendingAccessCount > 1 ? 's' : ''} pending`
              : 'Direct ID access log up to date'}
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B91C3C]">
            Health Status
          </p>
          <p className="text-2xl font-semibold text-[#0F2342] mt-1">
            {healthStatusLabel}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Blood Group:{' '}
            <span className="font-semibold text-[#0F2342]">
              {bloodGroup || 'Not set'}
            </span>
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F2342]">
                Health Overview &amp; Visit Trend
              </h2>
              <p className="text-xs text-[#64748B]">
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
                  className={`px-2.5 py-1 rounded-[8px] text-xs font-medium cursor-pointer transition-colors ${
                    chartRange === rng.id
                      ? 'bg-[#B91C3C] text-white'
                      : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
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
                  <stop offset="0%" stopColor="#B91C3C" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#B91C3C" stopOpacity="0.02" />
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
                    stroke="#E5E7EB"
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
                  stroke="#B91C3C"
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
                      fill="#0F2342"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {chartSeries[idx].visits}
                    </text>
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="4"
                    fill="#B91C3C"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x={pt.x}
                    y={chartHeight - 2}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="10"
                  >
                    {chartSeries[idx].label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F2342]">
              Quick Actions &amp; Recent Vault
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Fast shortcuts for records, comparisons, and exports
            </p>

            <div className="grid grid-cols-2 gap-2 mt-3.5">
              <button
                type="button"
                onClick={() => selectTabAndScroll('RECORDS')}
                className="px-3 py-2 rounded-[8px] text-xs font-medium bg-[#FBF6F0] hover:bg-[#EEF2F6] text-[#0F2342] border border-[#E5E7EB] text-left transition cursor-pointer"
              >
                View All Records ({records.length})
              </button>
              <button
                type="button"
                onClick={() => selectTabAndScroll('TIMELINE')}
                className="px-3 py-2 rounded-[8px] text-xs font-medium bg-[#FBF6F0] hover:bg-[#EEF2F6] text-[#0F2342] border border-[#E5E7EB] text-left transition cursor-pointer"
              >
                Health Timeline
              </button>
              <button
                type="button"
                disabled={sortedTimelineRecords.length < 2}
                onClick={() => setShowCompareModal(true)}
                className="px-3 py-2 rounded-[8px] text-xs font-medium bg-[#FBF6F0] hover:bg-[#EEF2F6] text-[#0F2342] border border-[#E5E7EB] text-left transition cursor-pointer disabled:opacity-40"
              >
                Compare Visits
              </button>
              <button
                type="button"
                disabled={sortedTimelineRecords.length === 0 || pdfBusyId === 'QUICK'}
                onClick={() =>
                  handleDownloadPdf(
                    sortedTimelineRecords.map((r) => r.id).filter(Boolean),
                    'QUICK',
                    sortedTimelineRecords
                  )
                }
                className="px-3 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white text-left transition cursor-pointer disabled:opacity-40"
              >
                {pdfBusyId === 'QUICK' ? 'Exporting...' : 'Download All PDF'}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
              Latest Clinical Entry
            </p>
            {latestRecord ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F2342] truncate">
                    {latestRecord.diagnosis || 'Clinical Consultation'}
                  </p>
                  <p className="text-[#64748B] truncate">
                    {latestRecord.prescription || 'Prescription logged'}
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#0F2342] bg-[#EEF2F6] border border-[#CBD5E1] px-2 py-0.5 rounded shrink-0">
                  REC-{latestRecord.id}
                </span>
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">
                No clinical records added yet.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6 border-b border-[#E5E7EB] pb-4">
        {[
          { id: 'BOOK', label: 'Book Consultation' },
          { id: 'APPOINTMENTS', label: `My Appointments (${appointments.length})` },
          { id: 'RECORDS', label: `Clinical Records (${records.length})` },
          { id: 'TIMELINE', label: `Health Timeline (${sortedTimelineRecords.length})` },
          {
            id: 'CONSENT',
            label:
              pendingAccessCount > 0
                ? `Direct Access Log (${pendingAccessCount} Pending)`
                : `Direct Access Log (${accessRequests.length})`,
          },
          { id: 'PROFILE', label: 'Health Profile' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => selectTabAndScroll(tab.id)}
            className={`px-4 py-2 rounded-[8px] text-xs font-medium transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#B91C3C] text-white'
                : 'bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && (
        <div className="mb-6 p-4 rounded-[10px] bg-[#EEF2F6] border border-[#CBD5E1] text-[#0F2342] text-sm flex items-center justify-between">
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage('')}
            className="text-xs font-semibold underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-[10px] bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {activeTab === 'BOOK' && (
        <div ref={bookSectionRef} className="scroll-mt-24 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#0F2342]">
                Verified Specialists ({filteredDoctors.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[210px] sm:min-w-[250px]">
                  <input
                    type="text"
                    value={doctorSearch}
                    onChange={(e) => setDoctorSearch(e.target.value)}
                    placeholder="Search doctor name or ID..."
                    aria-label="Search doctor name or ID"
                    className="w-full pl-3 pr-7 py-1.5 rounded-[8px] text-xs bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] focus:outline-none focus:border-[#0F2342]"
                  />
                  {doctorSearch && (
                    <button
                      type="button"
                      onClick={() => setDoctorSearch('')}
                      title="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#64748B] hover:text-[#0F2342] cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {specialties.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => setSpecialtyFilter(spec)}
                      className={`px-3 py-1 rounded-[8px] text-xs font-medium border transition cursor-pointer ${
                        specialtyFilter === spec
                          ? 'bg-[#0F2342] text-white border-[#0F2342]'
                          : 'bg-[#FFFFFF] text-[#1E293B] border-[#E5E7EB] hover:bg-[#EEF2F6]'
                      }`}
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredDoctors.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-10 text-center space-y-3 text-sm text-[#64748B]">
                <p>No matching doctors found for your search or specialty filter.</p>
                {(doctorSearch || specialtyFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setDoctorSearch('');
                      setSpecialtyFilter('ALL');
                    }}
                    className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1] hover:bg-[#E2E8F0] cursor-pointer"
                  >
                    Show All Doctors
                  </button>
                )}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {filteredDoctors.map((doc) => {
                  const isSelected = selectedDoctor?.id === doc.id;
                  const docName = formatDoctorTitle(
                    doc.fullName || doc.user?.fullName || doc.name || 'Specialist'
                  );
                  return (
                    <div
                      key={doc.id}
                      className={`bg-[#FFFFFF] rounded-[12px] p-5 border shadow-sm transition ${
                        isSelected
                          ? 'border-[#B91C3C] ring-2 ring-[#B91C3C]/15'
                          : 'border-[#E5E7EB] hover:border-[#B91C3C]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="inline-block px-2 py-0.5 text-[11px] font-semibold rounded bg-[#FDECE8] text-[#B91C3C] mb-2">
                            {doc.specialization || 'General Practice'}
                          </span>
                          <h3 className="font-semibold text-[#0F2342] text-base">
                            {docName}
                          </h3>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {doc.experienceYears || 3}+ years · {doc.hospitalName || 'OPD Clinic'}
                          </p>
                          {(doc.doctorCode || doc.licenseNumber) && (
                            <p className="text-[11px] text-[#475569] mt-0.5">
                              ID: {doc.doctorCode || doc.licenseNumber}
                            </p>
                          )}
                        </div>
                        <img
                          src={getDoctorAvatar(doc)}
                          alt={docName}
                          className="w-11 h-11 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                        />
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between">
                        <span className="text-xs text-[#B91C3C] font-medium">
                          ● {doc.availableDays || 'Available for OPD'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedDoctor(doc)}
                          className={`px-3.5 py-1.5 rounded-[8px] text-xs font-medium transition cursor-pointer ${
                            isSelected
                              ? 'bg-[#B91C3C] text-white'
                              : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#B91C3C] hover:text-white'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Request Slot'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm sticky top-24">
            <h2 className="text-base font-semibold text-[#0F2342]">
              Schedule Consultation
            </h2>
            <p className="text-xs text-[#64748B] mt-1 mb-5">
              Each visit requires a new slot request and physician confirmation.
            </p>

            {!selectedDoctor ? (
              <div className="border border-dashed border-[#CBD5E1] rounded-[10px] p-6 text-center text-xs text-[#64748B] bg-[#FBF6F0] space-y-2">
                <p>
                  Click <span className="font-semibold text-[#0F2342]">Request Slot</span> on any doctor card to start booking.
                </p>
                {doctors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedDoctor(doctors[0])}
                    className="mt-1 px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1] hover:bg-[#E2E8F0] cursor-pointer"
                  >
                    Quick Select {formatDoctorTitle(doctors[0].fullName || doctors[0].user?.fullName || doctors[0].name)}
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleBook} className="space-y-4">
                <div className="p-3 rounded-[10px] bg-[#FDECE8] border border-[#B91C3C]/25">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#B91C3C]">
                    Selected Physician
                  </p>
                  <p className="text-sm font-semibold text-[#0F2342] mt-0.5">
                    {formatDoctorTitle(
                      selectedDoctor.fullName ||
                        selectedDoctor.user?.fullName ||
                        selectedDoctor.name
                    )}
                  </p>
                  <p className="text-xs text-[#475569]">
                    {selectedDoctor.specialization}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Consultation Date
                  </label>
                  <input
                    type="date"
                    required
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1.5">
                    Preferred Time Slot
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {timeSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`py-1.5 px-2 text-xs font-medium rounded-[8px] border transition cursor-pointer ${
                          timeSlot === slot
                            ? 'bg-[#B91C3C] text-white border-[#B91C3C]'
                            : 'bg-[#FBF6F0] text-[#0F2342] border-[#E5E7EB] hover:bg-[#EEF2F6]'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Reason for Visit
                  </label>
                  <textarea
                    rows="3"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Briefly describe your symptoms or follow-up need..."
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                  />
                </div>

                <p className="text-[11px] text-[#64748B]">
                  Awaiting physician confirmation is required for every visit slot.
                </p>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDoctor(null)}
                    className="w-1/3 py-2 text-xs font-medium text-[#0F2342] border border-[#E5E7EB] rounded-[8px] hover:bg-[#FBF6F0] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-2/3 py-2 text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white rounded-[8px] transition disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Requesting...' : 'Request Appointment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {activeTab === 'APPOINTMENTS' && (
        <div
          ref={appointmentsSectionRef}
          className="scroll-mt-24 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] shadow-sm overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-[#E5E7EB] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-[#0F2342]">
                Consultation Schedule &amp; History ({filteredAppointments.length})
              </h2>
              <button
                type="button"
                onClick={fetchAppointments}
                className="text-xs font-semibold text-[#B91C3C] hover:underline cursor-pointer"
              >
                Refresh
              </button>
            </div>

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
                  className={`px-2.5 py-1 rounded-[8px] text-xs font-medium transition cursor-pointer ${
                    appointmentFilter === opt.id
                      ? 'bg-[#B91C3C] text-white'
                      : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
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
                className={`px-2.5 py-1 rounded-[8px] text-xs bg-[#FFFFFF] border cursor-pointer ${
                  appointmentFilter === 'DATE'
                    ? 'border-[#B91C3C] text-[#0F2342] font-medium'
                    : 'border-[#E5E7EB] text-[#1E293B]'
                }`}
              />
            </div>
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="p-10 text-center space-y-3 text-sm text-[#64748B]">
              <p>
                {appointments.length === 0
                  ? 'No appointments booked yet. Switch to Book Consultation to schedule one.'
                  : 'No appointments found for the selected date or time period.'}
              </p>
              {appointmentFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setAppointmentFilter('ALL')}
                  className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1] hover:bg-[#E2E8F0] cursor-pointer"
                >
                  Show All Appointments
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold uppercase tracking-wider text-[#0F2342]">
                    <th className="py-3 px-6">Ref ID</th>
                    <th className="py-3 px-6">Physician</th>
                    <th className="py-3 px-6">Date &amp; Time</th>
                    <th className="py-3 px-6">Reason</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-sm">
                  {filteredAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-[#FBF6F0]">
                      <td className="py-3.5 px-6 text-xs font-semibold text-[#B91C3C]">
                        APT-{apt.id}
                      </td>
                      <td className="py-3.5 px-6 font-medium text-[#0F2342]">
                        {formatDoctorTitle(
                          apt.doctor?.user?.fullName ||
                            apt.doctor?.fullName ||
                            apt.doctor?.name ||
                            apt.doctorName
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-xs text-[#475569]">
                        {apt.appointmentDate} · {apt.timeSlot || 'OPD'}
                      </td>
                      <td className="py-3.5 px-6 text-[#1E293B] max-w-xs truncate">
                        {apt.reason || 'General Consultation'}
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${getStatusBadge(
                            apt.status
                          )}`}
                        >
                          {apt.status || 'PENDING'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {(apt.status || 'PENDING').toUpperCase() === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleCancelAppointment(apt.id)}
                            className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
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

      {activeTab === 'RECORDS' && (
        <div ref={recordsSectionRef} className="scroll-mt-24 space-y-4">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] px-6 py-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F2342]">
                Clinical Visit Notes &amp; Prescriptions ({filteredRecords.length})
              </h2>
              <p className="text-xs text-[#64748B]">
                Read-only records from all attending physicians. Search, view, or download any record.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={recordSearch}
                onChange={(e) => setRecordSearch(e.target.value)}
                placeholder="Search diagnosis, Rx, doctor..."
                className="px-3 py-1.5 rounded-[8px] text-xs bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] focus:outline-none focus:border-[#0F2342]"
              />

              {[
                { id: 'ALL', label: 'All' },
                { id: 'TODAY', label: 'Today' },
                { id: 'YESTERDAY', label: 'Yesterday' },
                { id: 'WEEK', label: 'Past 7 Days' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRecordFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-[8px] text-xs font-medium transition cursor-pointer ${
                    recordFilter === opt.id
                      ? 'bg-[#B91C3C] text-white'
                      : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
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
                className={`px-2.5 py-1 rounded-[8px] text-xs bg-[#FFFFFF] border cursor-pointer ${
                  recordFilter === 'DATE'
                    ? 'border-[#B91C3C] text-[#0F2342] font-medium'
                    : 'border-[#E5E7EB] text-[#1E293B]'
                }`}
              />

              <button
                type="button"
                disabled={filteredRecords.length === 0 || pdfBusyId === 'RECORDS_ALL'}
                onClick={() =>
                  handleDownloadPdf(
                    filteredRecords.map((r) => r.id).filter(Boolean),
                    'RECORDS_ALL',
                    filteredRecords
                  )
                }
                title={
                  filteredRecords.length === 0
                    ? 'No clinical records available yet'
                    : 'Download all matching records as PDF'
                }
                className="px-4 py-2 rounded-[8px] text-xs font-semibold bg-[#B91C3C] hover:bg-[#991B36] text-white disabled:opacity-45 cursor-pointer"
              >
                {pdfBusyId === 'RECORDS_ALL' ? 'Exporting...' : 'Download All PDF'}
              </button>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-10 text-center text-sm text-[#64748B]">
              No clinical records found for this filter.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="border-b border-[#E5E7EB] pb-2.5 flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-[#B91C3C]">
                          REC-{rec.id}
                        </span>
                        <h3 className="text-base font-semibold text-[#0F2342]">
                          {rec.diagnosis || 'Clinical Consultation'}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setViewedRecord(rec)}
                          className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
                        >
                          View Record
                        </button>
                        <button
                          type="button"
                          disabled={pdfBusyId === rec.id}
                          onClick={() => handleDownloadPdf([rec.id], rec.id, [rec])}
                          className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium bg-[#0F2342] text-white hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
                        >
                          {pdfBusyId === rec.id ? 'Exporting...' : 'Download PDF'}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[#475569]">
                      <strong className="text-[#0F2342]">Symptoms:</strong>{' '}
                      {rec.symptoms || 'Not specified'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      <strong className="text-[#0F2342]">Prescription:</strong>{' '}
                      {rec.prescription || 'None'}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-1">
                      <span>
                        {formatDoctorTitle(rec.doctor?.user?.fullName || rec.doctorName)}
                      </span>
                      <span>
                        {rec.visitDate || rec.createdAt
                          ? new Date(rec.visitDate || rec.createdAt).toLocaleDateString()
                          : 'Recorded'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'TIMELINE' && (
        <div ref={timelineSectionRef} className="scroll-mt-24 space-y-4">
          {sortedTimelineRecords.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-10 text-center text-sm text-[#64748B]">
              Your timeline will populate as soon as a doctor logs your first visit note.
            </div>
          ) : (
            <div className="space-y-3">
              {sortedTimelineRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-[#B91C3C]">
                      REC-{rec.id} ·{' '}
                      {rec.visitDate || rec.createdAt
                        ? new Date(rec.visitDate || rec.createdAt).toLocaleDateString()
                        : 'Visit'}
                    </span>
                    <h3 className="text-sm font-semibold text-[#0F2342]">
                      {rec.diagnosis || 'Consultation'}
                    </h3>
                    <p className="text-xs text-[#475569]">
                      {rec.prescription || rec.symptoms || 'Care note recorded'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                    <span className="text-xs font-medium text-[#0F2342] bg-[#EEF2F6] border border-[#CBD5E1] px-3 py-1 rounded-full">
                      {formatDoctorTitle(rec.doctor?.user?.fullName || rec.doctorName)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewedRecord(rec)}
                      className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
                    >
                      View Record
                    </button>
                    <button
                      type="button"
                      disabled={pdfBusyId === rec.id}
                      onClick={() => handleDownloadPdf([rec.id], rec.id, [rec])}
                      className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium bg-[#0F2342] text-white hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
                    >
                      Download PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'CONSENT' && (
        <div ref={consentSectionRef} className="scroll-mt-24 space-y-4">
          {accessRequests.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-10 text-center text-sm text-[#64748B]">
              No direct ID-based chart lookups recorded yet. Appointments and self-requests do not add to direct access count.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {accessRequests.map((req) => (
                <div
                  key={req.id}
                  className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#0F2342]">
                      {formatDoctorTitle(req.doctor?.user?.fullName || req.doctorName)}
                    </h3>
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${getStatusBadge(
                        req.status
                      )}`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">
                    {req.reason || 'Direct ID chart lookup'}
                  </p>
                  <div className="flex gap-2 pt-2 border-t border-[#E5E7EB]">
                    <button
                      type="button"
                      onClick={() => handleAccessDecision(req.id, 'GRANTED')}
                      className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                    >
                      Approve Access
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAccessDecision(req.id, 'REVOKED')}
                      className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 cursor-pointer"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'PROFILE' && (
        <div ref={profileSectionRef} className="scroll-mt-24 grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <PatientIdCard
              patientCode={patientProfile?.patientCode || 'MED-PAT-10001'}
              fullName={patientFullName}
              bloodGroup={bloodGroup || 'O+'}
              gender={gender || patientProfile?.gender || 'Not Specified'}
              age={patientAgeLabel}
              status={patientProfile?.status || 'ACTIVE'}
              consentCount={grantedAccessCount}
            />

            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] overflow-hidden shadow-sm">
              <img
                src="/patient-room.jpeg"
                alt="MediCare Hospital inpatient care room"
                className="w-full h-28 object-cover"
              />
              <div className="p-3.5">
                <p className="text-xs font-semibold text-[#0F2342]">
                  Inpatient &amp; Recovery Suite
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Your Health Pass stays linked across outpatient visits and hospital admissions.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#0F2342]">
                    Emergency &amp; Critical Profile
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Synchronized with your attending physician. Click Update Emergency Record to overwrite Allergies, Critical Note, or Emergency Contact.
                  </p>
                </div>
                {!editingEmergency && (
                  <button
                    type="button"
                    onClick={() => setEditingEmergency(true)}
                    className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                  >
                    Update Emergency Record
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB]">
                  <p className="text-[#64748B] font-semibold uppercase">Emergency Contact</p>
                  <p className="text-sm font-semibold text-[#0F2342] mt-1">
                    {emergencyContact || 'Not provided'}
                  </p>
                </div>
                <div className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB]">
                  <p className="text-[#64748B] font-semibold uppercase">Allergies</p>
                  <p className="text-sm text-[#0F2342] mt-1">
                    {allergies || 'None recorded'}
                  </p>
                </div>
                <div className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB]">
                  <p className="text-[#64748B] font-semibold uppercase">Critical Note</p>
                  <p className="text-sm text-[#0F2342] mt-1 whitespace-pre-wrap">
                    {criticalNote || 'No critical note recorded'}
                  </p>
                </div>
              </div>

              {editingEmergency && (
                <form
                  onSubmit={handleUpdateProfile}
                  className="space-y-3.5 pt-4 border-t border-[#E5E7EB]"
                >
                  <div>
                    <label className="block text-xs font-medium text-[#0F2342] mb-1">
                      Emergency Contact Number (Patient Access)
                    </label>
                    <input
                      type="text"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="e.g., +91 9876543210"
                      className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F2342] mb-1">
                      Allergies (Overwrites Previous)
                    </label>
                    <input
                      type="text"
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      placeholder="e.g., Penicillin, Pollen"
                      className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F2342] mb-1">
                      Critical Note / Emergency Summary (Overwrites Previous)
                    </label>
                    <textarea
                      rows={3}
                      value={criticalNote}
                      onChange={(e) => setCriticalNote(e.target.value)}
                      placeholder="Enter critical conditions, warnings, or emergency care notes..."
                      className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 rounded-[8px] text-xs font-medium bg-[#0F2342] hover:bg-[#1E293B] text-white transition cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? 'Saving...' : 'Save Emergency Updates'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingEmergency(false)}
                      className="px-4 py-2.5 rounded-[8px] text-xs font-medium bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            <form
              onSubmit={handleUpdateProfile}
              className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4"
            >
              <h2 className="text-base font-semibold text-[#0F2342]">
                Update Health Profile
              </h2>
              <p className="text-xs text-[#64748B]">
                Account: {patientEmail} · Age: {patientAgeLabel}
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-[#E5E7EB]">
                <img
                  src={patientCurrentAvatar}
                  alt={patientFullName}
                  className="w-16 h-16 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                />
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-2">
                    <label className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer">
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePatientPhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {patientAvatarUrl && (
                      <button
                        type="button"
                        onClick={handleResetPatientPhoto}
                        className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
                      >
                        Use Default Avatar
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    JPG, PNG, or WebP. Leave empty to use your default gender avatar.
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    disabled
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] text-[#475569] border border-[#E5E7EB] rounded-[8px] cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Age (Calculated from DOB)
                  </label>
                  <input
                    type="text"
                    value={patientAgeLabel}
                    disabled
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] text-[#475569] border border-[#E5E7EB] rounded-[8px] cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Blood Group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                  >
                    <option value="">Select</option>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F2342] mb-1">
                  Chronic Conditions
                </label>
                <input
                  type="text"
                  value={chronicConditions}
                  onChange={(e) => setChronicConditions(e.target.value)}
                  placeholder="e.g., None, Hypertension"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F2342] mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="City, State"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save Health Profile'}
              </button>
            </form>
          </div>
        </div>
      )}

      {viewerPayload && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[#0F2342]">
                  {viewerPayload.doctorName}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {viewerPayload.specialty} · License: {viewerPayload.licenseId}
                </p>
                <p className="text-xs text-[#64748B]">
                  {viewerPayload.hospitalName} — {viewerPayload.hospitalAddress}
                </p>
              </div>
              <div className="text-right text-xs text-[#475569]">
                <p className="font-semibold text-[#B91C3C]">{viewerPayload.reportId}</p>
                <p>
                  {viewerPayload.visitDate} · {viewerPayload.visitTime}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-[#F8FAFC] border border-[#E5E7EB] rounded-[8px] p-3">
              <div>
                <span className="text-[#64748B] block">Patient</span>
                <strong className="text-[#0F2342]">{viewerPayload.patientName}</strong>
              </div>
              <div>
                <span className="text-[#64748B] block">Age</span>
                <strong className="text-[#0F2342]">{viewerPayload.patientAge}</strong>
              </div>
              <div>
                <span className="text-[#64748B] block">Gender</span>
                <strong className="text-[#0F2342]">{viewerPayload.patientGender}</strong>
              </div>
              <div>
                <span className="text-[#64748B] block">Weight</span>
                <strong className="text-[#0F2342]">{viewerPayload.weight}</strong>
              </div>
            </div>

            <div className="text-xs space-y-1">
              <p>
                <strong className="text-[#0F2342]">Diagnosis:</strong>{' '}
                {viewerPayload.diagnosis}
              </p>
              {viewerPayload.address && viewerPayload.address !== '—' && (
                <p>
                  <strong className="text-[#0F2342]">Address:</strong>{' '}
                  {viewerPayload.address}
                </p>
              )}
              {viewerPayload.symptoms && (
                <p>
                  <strong className="text-[#0F2342]">Symptoms / Vitals:</strong>{' '}
                  {viewerPayload.symptoms}
                </p>
              )}
            </div>

            <div className="overflow-x-auto border border-[#E5E7EB] rounded-[8px]">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#0F2342] text-white">
                  <tr>
                    <th className="p-2 text-left">#</th>
                    <th className="p-2 text-left">Medication &amp; Strength</th>
                    <th className="p-2 text-left">Dosage / Frequency</th>
                    <th className="p-2 text-left">Route</th>
                    <th className="p-2 text-left">Duration</th>
                    <th className="p-2 text-left">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {viewerPayload.rows.map((r) => (
                    <tr key={r.sno} className="border-t border-[#E5E7EB]">
                      <td className="p-2">{r.sno}</td>
                      <td className="p-2 font-medium text-[#0F2342]">{r.medicine}</td>
                      <td className="p-2">{r.dosage}</td>
                      <td className="p-2">{r.route}</td>
                      <td className="p-2">{r.duration}</td>
                      <td className="p-2">{r.remarks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {viewerPayload.additionalInstructions && (
              <p className="text-xs text-[#334155] bg-[#FBF6F0] border border-[#E5E7EB] rounded-[8px] p-3">
                <strong className="text-[#0F2342]">Additional Instructions:</strong>{' '}
                {viewerPayload.additionalInstructions}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() =>
                  handleDownloadPdf([viewedRecord.id], viewedRecord.id, [viewedRecord])
                }
                className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#0F2342] text-white hover:bg-[#1E293B] cursor-pointer"
              >
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => setViewedRecord(null)}
                className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showCompareModal && (
        <ReportComparisonModal
          records={sortedTimelineRecords}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      <AiHealthAssistant />
    </Layout>
  );
}
