import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import Layout from '../components/Layout';
import LivingTimeline from '../components/LivingTimeline';
import { exportRecordsToPdf, buildRecordViewerPayload } from '../utils/pdfExport';
import { calculateAgeFromDob, formatAgeLabel } from '../utils/age';

const API = 'https://meditrack-backend-fee1.onrender.com/api/doctor';

const createEmptyRxRow = () => ({
  medication: '',
  dosageFrequency: '',
  route: 'Oral',
  duration: '',
  remarks: '',
});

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

const matchesSummaryFilter = (record, filterMode, customDate, query) => {
  const q = String(query || '').trim().toLowerCase();
  if (q) {
    const haystack = [
      record.diagnosis,
      record.symptoms,
      record.prescription,
      record.additionalInstructions,
      record.doctor?.user?.fullName,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  if (filterMode === 'ALL') return true;
  const dateKey = extractDateKey(record.visitDate || record.createdAt);
  if (!dateKey) return false;

  const now = new Date();
  const todayKey = getLocalDateKey(now);

  if (filterMode === 'TODAY') return dateKey === todayKey;
  if (filterMode === 'DATE') return customDate ? dateKey === customDate : true;

  const [y, m, d] = dateKey.split('-').map(Number);
  const itemDate = new Date(y, m - 1, d);

  if (filterMode === 'WEEK') {
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    return itemDate >= sevenDaysAgo && itemDate <= endOfToday;
  }

  if (filterMode === 'MONTH') {
    return (
      itemDate.getFullYear() === now.getFullYear() &&
      itemDate.getMonth() === now.getMonth()
    );
  }

  if (filterMode === 'YEAR') {
    return itemDate.getFullYear() === now.getFullYear();
  }

  return true;
};

export default function DoctorPatientChart() {
  const navigate = useNavigate();
  const { patientCode } = useParams();
  const location = useLocation();
  const stateData = location.state || {};

  const cleanCode = decodeURIComponent(
    patientCode || stateData.patientCode || ''
  ).trim();

  const [section, setSection] = useState('summary');
  const chartTabBarRef = useRef(null);

  const [patientData, setPatientData] = useState(stateData.patientSummary || null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [downloadingRecordId, setDownloadingRecordId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savingEmergency, setSavingEmergency] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [viewedRecord, setViewedRecord] = useState(null);

  const [summaryFilter, setSummaryFilter] = useState('ALL');
  const [summaryDate, setSummaryDate] = useState(() =>
    getLocalDateKey(new Date())
  );
  const [summarySearch, setSummarySearch] = useState('');

  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');

  const [editingEmergency, setEditingEmergency] = useState(false);
  const [allergies, setAllergies] = useState('');
  const [criticalNote, setCriticalNote] = useState('');

  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [rxRows, setRxRows] = useState([createEmptyRxRow()]);
  const [additionalInstructions, setAdditionalInstructions] = useState('');

  const handleSelectSection = useCallback((nextSection) => {
    setSection(nextSection);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = chartTabBarRef.current;
        if (!el) return;
        const headerOffset = 92;
        const top = el.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({
          top: Math.max(0, top),
          behavior: 'smooth',
        });
      });
    });
  }, []);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
      token,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    };
  };

  const loadPatientChart = useCallback(async () => {
    const { token, headers } = getAuthHeaders();
    if (!token) {
      navigate('/login');
      return;
    }
    if (!cleanCode) return;

    setLoading(true);
    try {
      const cacheKey = `meditrack_emergency_${cleanCode}`;
      const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');

      let summary = null;
      const searchRes = await fetch(
        `${API}/patients/search?patientCode=${encodeURIComponent(cleanCode)}`,
        { headers }
      );
      if (searchRes.ok) {
        summary = await searchRes.json().catch(() => ({}));
        setPatientData((prev) => ({
          ...(prev || {}),
          ...summary,
          allergies: cached?.allergies ?? summary?.allergies ?? '',
          criticalNote: cached?.criticalNote ?? summary?.criticalNote ?? '',
        }));
      }

      const recRes = await fetch(
        `${API}/patients/${encodeURIComponent(cleanCode)}/records`,
        { headers }
      );
      let recs = [];
      if (recRes.ok) {
        const recData = await recRes.json().catch(() => ({}));
        recs = Array.isArray(recData.records) ? recData.records : [];
        setPatientRecords(recs);
      } else {
        setPatientRecords([]);
      }

      const fallbackNote = recs[0]?.diagnosis
        ? `${recs[0].diagnosis}${recs[0].prescription ? ` — ${recs[0].prescription}` : ''}`
        : '';

      setAllergies(cached?.allergies ?? summary?.allergies ?? '');
      setCriticalNote(cached?.criticalNote ?? summary?.criticalNote ?? fallbackNote);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [cleanCode, navigate]);

  useEffect(() => {
    loadPatientChart();
  }, [loadPatientChart]);

  const sortedRecords = useMemo(() => {
    return [...patientRecords].sort((a, b) => {
      const dateA = new Date(a.visitDate || a.createdAt || 0).getTime();
      const dateB = new Date(b.visitDate || b.createdAt || 0).getTime();
      return dateB - dateA;
    });
  }, [patientRecords]);

  useEffect(() => {
    if (sortedRecords.length >= 2) {
      const firstId = String(sortedRecords[0]?.id ?? '');
      const secondId = String(sortedRecords[1]?.id ?? '');
      setCompareLeftId((prev) => prev || firstId);
      setCompareRightId((prev) => prev || secondId);
    }
  }, [sortedRecords]);

  const trendSummary = useMemo(() => {
    if (sortedRecords.length === 0) return null;

    const diagnoses = [];
    const doctors = [];
    const tokenCounts = new Map();
    const weights = [];

    sortedRecords.forEach((rec) => {
      if (rec.diagnosis) {
        const cleanDiag = String(rec.diagnosis).trim();
        if (!diagnoses.includes(cleanDiag)) diagnoses.push(cleanDiag);
      }
      const docLabel = formatDoctorName(rec.doctor?.user?.fullName);
      if (docLabel && !doctors.includes(docLabel)) doctors.push(docLabel);

      if (rec.weightKg !== undefined && rec.weightKg !== null && rec.weightKg !== '') {
        const num = Number(rec.weightKg);
        if (!Number.isNaN(num)) weights.push(num);
      }

      const rxText = String(rec.prescription || '').toLowerCase();
      rxText
        .split(/[\n,|;]+/)
        .map((part) => part.trim())
        .filter((part) => part.length > 2)
        .forEach((med) => {
          const key = med.split(/\s+/)[0];
          if (key) tokenCounts.set(key, (tokenCounts.get(key) || 0) + 1);
        });
    });

    const recurringMeds = [...tokenCounts.entries()]
      .filter(([, count]) => count >= 2)
      .map(([med, count]) => `${med} (${count}×)`);

    const latest = sortedRecords[0];
    const earliest = sortedRecords[sortedRecords.length - 1];
    const latestWeight = weights.length > 0 ? weights[0] : null;
    const earliestWeight = weights.length > 1 ? weights[weights.length - 1] : null;
    const weightDelta =
      latestWeight !== null && earliestWeight !== null
        ? (latestWeight - earliestWeight).toFixed(1)
        : null;

    return {
      totalVisits: sortedRecords.length,
      diagnoses,
      doctors,
      recurringMeds,
      latestDiagnosis: latest?.diagnosis || 'Consultation',
      earliestDiagnosis: earliest?.diagnosis || 'Consultation',
      weightDelta,
      latestWeight,
    };
  }, [sortedRecords]);

  const compareLeftRecord =
    sortedRecords.find((r) => String(r.id) === String(compareLeftId)) ||
    sortedRecords[0] ||
    null;
  const compareRightRecord =
    sortedRecords.find((r) => String(r.id) === String(compareRightId)) ||
    sortedRecords[1] ||
    null;

  const filteredRecords = patientRecords.filter((rec) =>
    matchesSummaryFilter(rec, summaryFilter, summaryDate, summarySearch)
  );

  const buildPatientMeta = (record = null) => {
    const dob = patientData?.dateOfBirth || patientData?.dob;
    return {
      fullName: patientData?.fullName || patientData?.user?.fullName,
      gender: patientData?.gender,
      dateOfBirth: dob,
      age: calculateAgeFromDob(dob),
      address:
        patientData?.address ||
        patientData?.addressSnapshot ||
        patientData?.city ||
        record?.patientAddressSnapshot ||
        '',
      weightKg:
        record?.weightKg ??
        patientData?.weightKg ??
        patientData?.weight ??
        '',
    };
  };

  const handleDownloadAllPdf = async () => {
    const ids = filteredRecords.map((rec) => rec.id).filter(Boolean);
    if (ids.length === 0 && filteredRecords.length === 0) {
      setMessage({
        type: 'error',
        text: 'No patient records available to export as PDF.',
      });
      return;
    }

    setPdfDownloading(true);
    try {
      await exportRecordsToPdf(ids, {
        records: filteredRecords,
        patient: buildPatientMeta(filteredRecords[0]),
        doctor: stateData.doctor || {
          fullName: localStorage.getItem('fullName') || '',
        },
      });
      setMessage({
        type: 'success',
        text: 'Patient medical report PDF downloaded.',
      });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleDownloadSingleRecordPdf = async (rec) => {
    if (!rec) return;
    setDownloadingRecordId(rec.id ?? 'single');
    try {
      await exportRecordsToPdf(rec.id ? [rec.id] : [], {
        records: [rec],
        patient: buildPatientMeta(rec),
        doctor: rec.doctor || stateData.doctor || {
          fullName: localStorage.getItem('fullName') || '',
        },
      });
      setMessage({
        type: 'success',
        text: `Downloaded PDF for Record #${rec.id || 'visit'}.`,
      });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setDownloadingRecordId(null);
    }
  };

  const handleSaveEmergencyProfile = async (e) => {
    e.preventDefault();
    const { token, headers } = getAuthHeaders();
    if (!token || !cleanCode) return;

    const nextAllergies = allergies.trim();
    const nextCriticalNote = criticalNote.trim();
    const cacheKey = `meditrack_emergency_${cleanCode}`;

    setSavingEmergency(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(
        `${API}/patients/${encodeURIComponent(cleanCode)}/emergency`,
        {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            allergies: nextAllergies,
            criticalNote: nextCriticalNote,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update emergency profile.');
      }

      localStorage.setItem(
        cacheKey,
        JSON.stringify({ allergies: nextAllergies, criticalNote: nextCriticalNote })
      );
      setPatientData((prev) => ({
        ...(prev || {}),
        allergies: nextAllergies,
        criticalNote: nextCriticalNote,
      }));
      setEditingEmergency(false);
      setMessage({
        type: 'success',
        text: 'Emergency profile overwritten with the latest Allergies & Critical Note.',
      });
    } catch (err) {
      const hint = err.message.includes('No static resource')
        ? ' (Backend is still deploying on Render; redeploy latest commit on Render.)'
        : '';
      setMessage({ type: 'error', text: `${err.message}${hint}` });
    } finally {
      setSavingEmergency(false);
    }
  };

  const updateRxRow = (index, field, value) => {
    setRxRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const addRxRow = () => {
    setRxRows((prev) => [...prev, createEmptyRxRow()]);
  };

  const removeRxRow = (index) => {
    setRxRows((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const handleSavePrescription = async (e) => {
    e.preventDefault();
    const { token, headers } = getAuthHeaders();
    if (!token || !cleanCode) return;

    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const validRows = rxRows
        .map((row) => ({
          medication: row.medication.trim(),
          dosageFrequency: row.dosageFrequency.trim(),
          route: (row.route || 'Oral').trim(),
          duration: row.duration.trim() || '—',
          remarks: row.remarks.trim(),
        }))
        .filter((row) => row.medication);

      if (validRows.length === 0) {
        throw new Error('Please enter at least one medication.');
      }

      const cleanInstructions = additionalInstructions.trim();

      const rxLines = validRows.map((row) =>
        [
          row.medication,
          row.dosageFrequency,
          row.route,
          row.duration,
          row.remarks || '—',
        ]
          .filter(Boolean)
          .join(' | ')
      );
      const combinedPrescription = cleanInstructions
        ? `${rxLines.join('\n')}\nAdditional Instructions: ${cleanInstructions}`
        : rxLines.join('\n');

      const rxItems = validRows.map((row) => ({
        medication: row.medication,
        dosage: row.dosageFrequency,
        frequency: row.dosageFrequency,
        route: row.route,
        duration: row.duration,
        remarks: row.remarks || '—',
      }));

      const res = await fetch(`${API}/records`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          patientCode: cleanCode,
          diagnosis: diagnosis.trim(),
          symptoms: symptoms.trim(),
          weightKg: weightKg ? Number(weightKg) : null,
          prescription: combinedPrescription,
          additionalInstructions: cleanInstructions,
          rxItems,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save prescription.');
      }

      setDiagnosis('');
      setSymptoms('');
      setWeightKg('');
      setRxRows([createEmptyRxRow()]);
      setAdditionalInstructions('');
      setMessage({
        type: 'success',
        text: 'Clinical note and structured prescription saved to patient records.',
      });
      await loadPatientChart();
      handleSelectSection('summary');
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const patientName =
    patientData?.fullName ||
    patientData?.user?.fullName ||
    stateData.patientSummary?.fullName ||
    stateData.patientSummary?.user?.fullName ||
    'Patient';

  const timelineEvents = filteredRecords.map((rec) => {
    const loggedBy = formatDoctorName(rec.doctor?.user?.fullName);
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
      subtitle: loggedBy ? `Logged by ${loggedBy}` : 'Verified Clinical Record',
      details: rec.symptoms || 'No symptoms recorded.',
      prescription: rec.prescription || 'None',
      meta: rec.weightKg ? `Weight: ${rec.weightKg} kg` : 'Verified Clinician Access',
    };
  });

  const sidebarNavItems = [
    { id: 'summary', label: 'Summary', icon: '◈', badge: patientRecords.length },
    { id: 'emergency', label: 'Emergency', icon: '!' },
    { id: 'prescription', label: 'Prescription', icon: '+' },
    {
      id: 'compare',
      label: 'Compare Records',
      icon: '⇄',
      badge: sortedRecords.length >= 2 ? sortedRecords.length : undefined,
    },
  ];

  const viewerPayload = viewedRecord
    ? buildRecordViewerPayload({
        record: viewedRecord,
        patient: buildPatientMeta(viewedRecord),
        doctor: viewedRecord.doctor || stateData.doctor || {},
      })
    : null;

  return (
    <Layout
      title={`${patientName} · Patient Chart`}
      subtitle={`Health ID: ${cleanCode} · Age: ${formatAgeLabel(
        patientData?.dateOfBirth || patientData?.dob
      )}`}
      navItems={sidebarNavItems}
      activeTab={section}
      onSelectTab={handleSelectSection}
    >
      <div className="space-y-6">
        <div
          ref={chartTabBarRef}
          className="scroll-mt-24 flex flex-wrap items-center justify-between gap-3 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm"
        >
          <div className="flex flex-wrap gap-2">
            {[
              ['summary', '1. Patient Summary'],
              ['emergency', '2. Emergency Profile'],
              ['prescription', '3. Manual Prescription'],
              ['compare', '4. Compare Records'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectSection(id)}
                className={`px-4 py-2 rounded-[8px] text-xs font-medium cursor-pointer ${
                  section === id
                    ? 'bg-[#B91C3C] text-white'
                    : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadAllPdf}
              disabled={pdfDownloading}
              className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[#0F2342] hover:bg-[#1E293B] text-white disabled:opacity-50 cursor-pointer"
            >
              {pdfDownloading ? 'Downloading...' : 'Download All Records'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/doctor')}
              className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
            >
              Close &amp; Return to Portal
            </button>
          </div>
        </div>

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

        {/* 1. READ-ONLY, SEARCHABLE PATIENT SUMMARY */}
        {section === 'summary' && (
          <div className="space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0F2342]">
                  Clinical Summary &amp; History ({filteredRecords.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Read-only patient history. Filter by date, week, month, or year, or view/download any record.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={summarySearch}
                  onChange={(e) => setSummarySearch(e.target.value)}
                  placeholder="Search diagnosis or Rx..."
                  className="px-3 py-1.5 rounded-[8px] text-xs border border-[#E5E7EB] bg-[#FFFFFF]"
                />
                {['ALL', 'TODAY', 'WEEK', 'MONTH', 'YEAR'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSummaryFilter(mode)}
                    className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer ${
                      summaryFilter === mode
                        ? 'bg-[#0F2342] text-white'
                        : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB]'
                    }`}
                  >
                    {mode === 'ALL'
                      ? 'All'
                      : mode.charAt(0) + mode.slice(1).toLowerCase()}
                  </button>
                ))}
                <input
                  type="date"
                  value={summaryDate}
                  onChange={(e) => {
                    setSummaryDate(e.target.value);
                    setSummaryFilter('DATE');
                  }}
                  className={`px-2.5 py-1.5 rounded-[8px] text-xs bg-[#FFFFFF] border cursor-pointer ${
                    summaryFilter === 'DATE'
                      ? 'border-[#B91C3C] text-[#0F2342] font-medium'
                      : 'border-[#E5E7EB] text-[#1E293B]'
                  }`}
                />
              </div>
            </div>

            {loading ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-8 text-center text-xs text-[#64748B]">
                Loading patient records...
              </div>
            ) : (
              <>
                {filteredRecords.length > 0 && (
                  <div className="space-y-2.5">
                    {filteredRecords.map((rec, idx) => {
                      const docLabel =
                        formatDoctorName(rec.doctor?.user?.fullName) ||
                        'Attending Physician';
                      const dateKey =
                        extractDateKey(rec.visitDate || rec.createdAt) || 'Visit';
                      return (
                        <div
                          key={rec.id || idx}
                          className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[10px] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0F2342] truncate">
                              Record #{rec.id || idx + 1} · {rec.diagnosis || 'Consultation'}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {dateKey} · {docLabel}
                              {rec.weightKg ? ` · Weight: ${rec.weightKg} kg` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setViewedRecord(rec)}
                              className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
                            >
                              👁 View Record
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadSingleRecordPdf(rec)}
                              disabled={downloadingRecordId === (rec.id ?? 'single')}
                              className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium bg-[#0F2342] text-white hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
                            >
                              {downloadingRecordId === (rec.id ?? 'single')
                                ? 'Downloading...'
                                : '⬇ Download PDF'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <LivingTimeline events={timelineEvents} />
              </>
            )}
          </div>
        )}

        {/* 2. EMERGENCY PROFILE */}
        {section === 'emergency' && (
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#0F2342]">
                  Emergency &amp; Critical Profile
                </h2>
                <p className="text-xs text-[#64748B]">
                  Read-only emergency overview. Click Update Emergency Record to overwrite Allergies and Critical Note.
                </p>
              </div>
              {!editingEmergency && (
                <button
                  type="button"
                  onClick={() => {
                    setAllergies(patientData?.allergies || '');
                    setCriticalNote(patientData?.criticalNote || '');
                    setEditingEmergency(true);
                  }}
                  className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white cursor-pointer"
                >
                  Update Emergency Record
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB]">
                <p className="text-[#64748B] font-semibold uppercase">Health ID</p>
                <p className="text-sm font-semibold text-[#0F2342] mt-1">{cleanCode}</p>
              </div>
              <div className="p-4 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB]">
                <p className="text-[#64748B] font-semibold uppercase">Blood Group</p>
                <p className="text-sm font-semibold text-[#0F2342] mt-1">
                  {patientData?.bloodGroup || 'Not recorded'}
                </p>
              </div>
              <div className="p-4 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB]">
                <p className="text-[#64748B] font-semibold uppercase">Emergency Contact</p>
                <p className="text-sm font-semibold text-[#0F2342] mt-1">
                  {patientData?.emergencyContact ||
                    patientData?.phone ||
                    'Not provided'}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB]">
                <p className="text-[#64748B] font-semibold uppercase">Active Allergies</p>
                <p className="text-sm text-[#0F2342] mt-1">
                  {patientData?.allergies || 'None recorded'}
                </p>
              </div>
              <div className="p-4 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB]">
                <p className="text-[#64748B] font-semibold uppercase">Critical Note</p>
                <p className="text-sm text-[#0F2342] mt-1 whitespace-pre-wrap">
                  {patientData?.criticalNote || 'No critical note recorded'}
                </p>
              </div>
            </div>

            {editingEmergency && (
              <form
                onSubmit={handleSaveEmergencyProfile}
                className="space-y-4 pt-4 border-t border-[#E5E7EB]"
              >
                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Allergies (Overwrites Previous)
                  </label>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="e.g., Penicillin, Sulfa drugs, Peanuts (or None)"
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#E5E7EB] text-sm"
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
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#E5E7EB] text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingEmergency}
                    className="px-5 py-2.5 rounded-[8px] text-[13px] font-medium bg-[#0F2342] hover:bg-[#1E293B] text-white disabled:opacity-50 cursor-pointer"
                  >
                    {savingEmergency ? 'Updating...' : 'Save Emergency Updates'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingEmergency(false)}
                    className="px-4 py-2.5 rounded-[8px] text-[13px] font-medium bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* 3. MANUAL PRESCRIPTION */}
        {section === 'prescription' && (
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#0F2342]">
                  Manual Prescription &amp; Clinical Entry
                </h2>
                <p className="text-xs text-[#64748B]">
                  Saved entries append directly to the patient&apos;s summary with today&apos;s date.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadAllPdf}
                disabled={pdfDownloading}
                className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[#0F2342] hover:bg-[#1E293B] text-white cursor-pointer"
              >
                {pdfDownloading ? 'Downloading...' : 'Download PDF'}
              </button>
            </div>

            <form onSubmit={handleSavePrescription} className="space-y-4">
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
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#E5E7EB] text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#0F2342] mb-1">
                    Symptoms &amp; Vitals
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="Observed vitals and symptoms..."
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#E5E7EB] text-sm"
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
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#E5E7EB] text-sm"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#0F2342]">
                    Medications ({rxRows.length})
                  </label>
                  <button
                    type="button"
                    onClick={addRxRow}
                    className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] cursor-pointer"
                  >
                    + Add Medicine Row
                  </button>
                </div>

                {rxRows.map((row, index) => (
                  <div
                    key={index}
                    className="p-4 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#0F2342]">
                        Medicine #{index + 1}
                      </span>
                      {rxRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRxRow(index)}
                          className="text-xs text-[#B91C3C] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#0F2342] mb-1">
                          Medication &amp; Strength
                        </label>
                        <input
                          type="text"
                          required
                          value={row.medication}
                          onChange={(e) => updateRxRow(index, 'medication', e.target.value)}
                          placeholder="e.g., Dolo 650mg"
                          className="w-full px-3 py-2 rounded-[8px] border border-[#E5E7EB] bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F2342] mb-1">
                          Dosage Frequency
                        </label>
                        <input
                          type="text"
                          required
                          value={row.dosageFrequency}
                          onChange={(e) =>
                            updateRxRow(index, 'dosageFrequency', e.target.value)
                          }
                          placeholder="e.g., 1 tablet twice daily"
                          className="w-full px-3 py-2 rounded-[8px] border border-[#E5E7EB] bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F2342] mb-1">
                          Route
                        </label>
                        <input
                          type="text"
                          required
                          value={row.route}
                          onChange={(e) => updateRxRow(index, 'route', e.target.value)}
                          placeholder="e.g., Oral, IV, Topical"
                          className="w-full px-3 py-2 rounded-[8px] border border-[#E5E7EB] bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F2342] mb-1">
                          Duration
                        </label>
                        <input
                          type="text"
                          required
                          value={row.duration}
                          onChange={(e) => updateRxRow(index, 'duration', e.target.value)}
                          placeholder="e.g., 5 days"
                          className="w-full px-3 py-2 rounded-[8px] border border-[#E5E7EB] bg-white text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#0F2342] mb-1">
                        Remarks <span className="text-[#64748B] font-normal">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={row.remarks}
                        onChange={(e) => updateRxRow(index, 'remarks', e.target.value)}
                        placeholder="e.g., After meals"
                        className="w-full px-3 py-2 rounded-[8px] border border-[#E5E7EB] bg-white text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F2342] mb-1">
                  Additional Instructions{' '}
                  <span className="text-[#64748B] font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  placeholder="Rest, diet, follow-up advice (optional)..."
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#E5E7EB] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Prescription & Update Summary'}
              </button>
            </form>
          </div>
        )}

        {/* 4. COMPARE RECORDS & HEALTH TREND ANALYSIS */}
        {section === 'compare' && (
          <div className="space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F2342]">
                    Compare Records &amp; Health Trend Analysis
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Overall trend summary across {sortedRecords.length} visit(s), plus side-by-side comparison.
                  </p>
                </div>

                {sortedRecords.length >= 2 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={compareLeftId}
                      onChange={(e) => setCompareLeftId(e.target.value)}
                      className="px-3 py-1.5 rounded-[8px] bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB]"
                    >
                      {sortedRecords.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          REC-{rec.id} · {rec.diagnosis || 'Consultation'}
                        </option>
                      ))}
                    </select>
                    <span className="text-[#64748B] font-semibold">vs</span>
                    <select
                      value={compareRightId}
                      onChange={(e) => setCompareRightId(e.target.value)}
                      className="px-3 py-1.5 rounded-[8px] bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB]"
                    >
                      {sortedRecords.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          REC-{rec.id} · {rec.diagnosis || 'Consultation'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {trendSummary && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2 border-t border-[#E5E7EB]">
                  <div className="p-3.5 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB]">
                    <p className="text-[#64748B] font-semibold uppercase">Visit Trend</p>
                    <p className="text-sm font-semibold text-[#0F2342] mt-1">
                      {trendSummary.totalVisits} total visits
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      {trendSummary.earliestDiagnosis} → {trendSummary.latestDiagnosis}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB]">
                    <p className="text-[#64748B] font-semibold uppercase">Diagnoses Seen</p>
                    <p className="text-sm font-semibold text-[#0F2342] mt-1">
                      {trendSummary.diagnoses.length} unique
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5 truncate">
                      {trendSummary.diagnoses.join(', ') || 'None'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB]">
                    <p className="text-[#64748B] font-semibold uppercase">Weight Delta</p>
                    <p className="text-sm font-semibold text-[#0F2342] mt-1">
                      {trendSummary.weightDelta !== null
                        ? `${Number(trendSummary.weightDelta) >= 0 ? '+' : ''}${trendSummary.weightDelta} kg`
                        : trendSummary.latestWeight !== null
                        ? `${trendSummary.latestWeight} kg`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      Earliest to latest recorded visit
                    </p>
                  </div>
                  <div className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB]">
                    <p className="text-[#64748B] font-semibold uppercase">Recurring Rx</p>
                    <p className="text-sm font-semibold text-[#0F2342] mt-1 truncate">
                      {trendSummary.recurringMeds.join(', ') || 'No repeat meds'}
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5 truncate">
                      Physicians: {trendSummary.doctors.join(', ') || 'N/A'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {sortedRecords.length < 2 ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-10 text-center text-sm text-[#64748B]">
                At least two recorded visits are needed for side-by-side record comparison.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {[
                  { label: 'Visit A', rec: compareLeftRecord },
                  { label: 'Visit B', rec: compareRightRecord },
                ].map(({ label, rec }) => (
                  <div
                    key={`${label}-${rec?.id}`}
                    className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 space-y-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
                      <div>
                        <span className="text-[11px] font-semibold text-[#B91C3C]">
                          {label} · REC-{rec?.id}
                        </span>
                        <h3 className="text-base font-semibold text-[#0F2342]">
                          {rec?.diagnosis || 'Clinical Consultation'}
                        </h3>
                      </div>
                      <span className="text-xs text-[#475569]">
                        {rec?.visitDate || rec?.createdAt
                          ? new Date(rec.visitDate || rec.createdAt).toLocaleDateString()
                          : 'Recorded'}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569]">
                      <strong className="text-[#0F2342]">Physician:</strong>{' '}
                      {formatDoctorName(rec?.doctor?.user?.fullName) || 'Attending Physician'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      <strong className="text-[#0F2342]">Symptoms:</strong>{' '}
                      {rec?.symptoms || 'Not specified'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      <strong className="text-[#0F2342]">Prescription:</strong>{' '}
                      {rec?.prescription || 'None'}
                    </p>
                    <div className="pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewedRecord(rec)}
                        className="px-3 py-1.5 rounded-[6px] text-xs font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] cursor-pointer"
                      >
                        👁 View Record
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadSingleRecordPdf(rec)}
                        className="px-3 py-1.5 rounded-[6px] text-xs font-medium bg-[#0F2342] text-white cursor-pointer"
                      >
                        ⬇ Download PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW RECORD MODAL */}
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
                  onClick={() => handleDownloadSingleRecordPdf(viewedRecord)}
                  className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[#0F2342] text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  ⬇ Download PDF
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
      </div>
    </Layout>
  );
}
