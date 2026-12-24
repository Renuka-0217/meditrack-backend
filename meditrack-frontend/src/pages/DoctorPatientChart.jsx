import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import Layout from '../components/Layout';
import LivingTimeline from '../components/LivingTimeline';
import { exportRecordsToPdf } from '../utils/pdfExport';
import { calculateAgeFromDob, formatAgeLabel } from '../utils/age';

const API = 'https://meditrack-backend-fee1.onrender.com/api/doctor';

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
  const [patientData, setPatientData] = useState(stateData.patientSummary || null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [summaryFilter, setSummaryFilter] = useState('ALL');
  const [summaryDate, setSummaryDate] = useState(() =>
    getLocalDateKey(new Date())
  );
  const [summarySearch, setSummarySearch] = useState('');

  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [prescription, setPrescription] = useState('');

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
      const searchRes = await fetch(
        `${API}/patients/search?patientCode=${encodeURIComponent(cleanCode)}`,
        { headers }
      );
      if (searchRes.ok) {
        const summary = await searchRes.json().catch(() => ({}));
        setPatientData(summary);
      }

      const recRes = await fetch(
        `${API}/patients/${encodeURIComponent(cleanCode)}/records`,
        { headers }
      );
      if (recRes.ok) {
        const recData = await recRes.json().catch(() => ({}));
        setPatientRecords(Array.isArray(recData.records) ? recData.records : []);
      } else {
        setPatientRecords([]);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [cleanCode, navigate]);

  useEffect(() => {
    loadPatientChart();
  }, [loadPatientChart]);

  const filteredRecords = patientRecords.filter((rec) =>
    matchesSummaryFilter(rec, summaryFilter, summaryDate, summarySearch)
  );

  const handleDownloadPdf = async () => {
    const ids = filteredRecords.map((rec) => rec.id).filter(Boolean);
    if (ids.length === 0) {
      setMessage({
        type: 'error',
        text: 'No patient records available to export as PDF.',
      });
      return;
    }

    const dob = patientData?.dateOfBirth || patientData?.dob;
    setPdfDownloading(true);
    try {
      await exportRecordsToPdf(ids, {
        records: filteredRecords,
        patient: {
          fullName: patientData?.fullName || patientData?.user?.fullName,
          gender: patientData?.gender,
          dateOfBirth: dob,
          age: calculateAgeFromDob(dob),
          address:
            filteredRecords[0]?.patientAddressSnapshot ||
            patientData?.address ||
            patientData?.city ||
            '',
          weightKg:
            filteredRecords[0]?.weightKg ||
            patientData?.weightKg ||
            patientData?.weight ||
            '',
        },
        doctor: stateData.doctor || {
          fullName: localStorage.getItem('fullName') || '',
        },
      });
      setMessage({ type: 'success', text: 'Patient medical report PDF downloaded.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleSavePrescription = async (e) => {
    e.preventDefault();
    const { token, headers } = getAuthHeaders();
    if (!token || !cleanCode) return;

    setSaving(true);
    setMessage({ type: '', text: '' });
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
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save prescription.');
      }

      setDiagnosis('');
      setSymptoms('');
      setWeightKg('');
      setPrescription('');
      setMessage({
        type: 'success',
        text: 'Clinical note and prescription saved to patient records.',
      });
      await loadPatientChart();
      setSection('summary');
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
  ];

  return (
    <Layout
      title={`${patientName} · Patient Chart`}
      subtitle={`Health ID: ${cleanCode} · Age: ${formatAgeLabel(
        patientData?.dateOfBirth || patientData?.dob
      )}`}
      navItems={sidebarNavItems}
      activeTab={section}
      onSelectTab={setSection}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm">
          <div className="flex flex-wrap gap-2">
            {[
              ['summary', '1. Patient Summary'],
              ['emergency', '2. Emergency Profile'],
              ['prescription', '3. Manual Prescription'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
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
              onClick={handleDownloadPdf}
              disabled={pdfDownloading}
              className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[#0F2342] hover:bg-[#1E293B] text-white disabled:opacity-50 cursor-pointer"
            >
              {pdfDownloading ? 'Exporting...' : 'Download PDF'}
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

        {section === 'summary' && (
          <div className="space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0F2342]">
                  Clinical Summary &amp; History ({filteredRecords.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Filter past consultations by date, week, month, year, or search notes.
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
              <LivingTimeline events={timelineEvents} />
            )}
          </div>
        )}

        {section === 'emergency' && (
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-[#0F2342]">
              Emergency &amp; Critical Profile
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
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
                <p className="text-[#64748B] font-semibold uppercase">Allergies</p>
                <p className="text-sm font-semibold text-[#0F2342] mt-1">
                  {patientData?.allergies || 'None documented'}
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
              <div className="p-4 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB] sm:col-span-2">
                <p className="text-[#64748B] font-semibold uppercase">
                  Latest Critical Note
                </p>
                <p className="text-sm text-[#0F2342] mt-1">
                  {patientRecords[0]?.diagnosis
                    ? `${patientRecords[0].diagnosis} — ${
                        patientRecords[0].prescription || 'See summary'
                      }`
                    : 'No prior clinical events recorded.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {section === 'prescription' && (
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 shadow-sm space-y-4 max-w-3xl">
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
                onClick={handleDownloadPdf}
                disabled={pdfDownloading}
                className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[#0F2342] hover:bg-[#1E293B] text-white cursor-pointer"
              >
                {pdfDownloading ? 'Exporting...' : 'Download Report PDF'}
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
                    rows={3}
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

              <div>
                <label className="block text-xs font-medium text-[#0F2342] mb-1">
                  Prescription &amp; Care Instructions
                </label>
                <textarea
                  rows={4}
                  required
                  value={prescription}
                  onChange={(e) => setPrescription(e.target.value)}
                  placeholder="Medications, dosage, duration, and follow-up instructions..."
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
      </div>
    </Layout>
  );
}
