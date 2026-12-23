import { calculateAgeFromDob } from './age';

const API_BASE =
  import.meta.env.VITE_API_URL || 'https://meditrack-backend-fee1.onrender.com';

const formatDateTime = (rawValue) => {
  const dt = rawValue ? new Date(rawValue) : new Date();
  if (Number.isNaN(dt.getTime())) {
    const now = new Date();
    return {
      date: now.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      time: now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }
  return {
    date: dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    time: dt.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
};

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const parsePrescriptionRows = (prescriptionText = '') => {
  const lines = String(prescriptionText)
    .split(/\r?\n|;/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [
      {
        sno: 1,
        medicine: 'No medication listed',
        dosage: '-',
        route: 'Oral',
        duration: '-',
        remarks: '-',
      },
    ];
  }

  return lines.map((line, idx) => {
    const parts = line.split('|').map((p) => p.trim());
    return {
      sno: idx + 1,
      medicine: parts[0] || line,
      dosage: parts[1] || 'As directed',
      route: parts[2] || 'Oral',
      duration: parts[3] || '-',
      remarks: parts[4] || 'Follow physician guidance',
    };
  });
};

export function openPrescriptionLetterheadPrint({
  records = [],
  patient = {},
  doctor = {},
} = {}) {
  const doctorName =
    doctor.fullName ||
    records[0]?.doctor?.user?.fullName ||
    localStorage.getItem('fullName') ||
    'Attending Physician';
  const formattedDoctor = doctorName.toLowerCase().startsWith('dr.')
    ? doctorName
    : `Dr. ${doctorName}`;
  const specialty =
    doctor.specialization ||
    records[0]?.doctor?.specialization ||
    'General Medicine';
  const licenseId =
    doctor.licenseNumber ||
    records[0]?.doctor?.licenseNumber ||
    'MED-LIC-XXXX';
  const hospitalAddress =
    doctor.hospitalAddress ||
    records[0]?.doctor?.hospitalAddress ||
    localStorage.getItem('hospitalAddress') ||
    localStorage.getItem('pendingHospitalAddress') ||
    'MediCare Hospital, OPD Wing';

  const patientName =
    patient.fullName ||
    records[0]?.patient?.user?.fullName ||
    records[0]?.patient?.fullName ||
    localStorage.getItem('fullName') ||
    'Patient';
  const patientDob =
    patient.dateOfBirth ||
    patient.dob ||
    records[0]?.patient?.dateOfBirth ||
    records[0]?.patient?.dob ||
    '';
  const computedAge =
    typeof patient.age === 'number' && !Number.isNaN(patient.age)
      ? patient.age
      : calculateAgeFromDob(patientDob);
  const patientAgeLabel = computedAge === null ? '—' : `${computedAge} yrs`;
  const patientAddress =
    patient.address ||
    records[0]?.patientAddressSnapshot ||
    records[0]?.patient?.address ||
    '—';
  const patientWeight =
    patient.weightKg ||
    patient.weight ||
    records[0]?.weightKg ||
    records[0]?.patient?.weightKg ||
    '—';
  const patientGender =
    patient.gender ||
    records[0]?.patient?.gender ||
    localStorage.getItem('gender') ||
    '—';

  const generatedMeta = formatDateTime(new Date());
  const primaryRecordDate =
    records[0]?.visitDate || records[0]?.createdAt || records[0]?.date || '';
  const prescribedMeta = primaryRecordDate
    ? formatDateTime(primaryRecordDate)
    : generatedMeta;
  const reportId = `MR-${Date.now().toString().slice(-6)}`;

  const recordBlocks = (records.length > 0 ? records : [{}])
    .map((rec, i) => {
      const rawDate = rec.visitDate || rec.createdAt || rec.date;
      const meta = formatDateTime(rawDate);
      const rows = parsePrescriptionRows(rec.prescription);
      const tableRowsHtml = rows
        .map(
          (r) => `
            <tr>
              <td>${r.sno}</td>
              <td><strong>${escapeHtml(r.medicine)}</strong></td>
              <td>${escapeHtml(r.dosage)}</td>
              <td>${escapeHtml(r.route)}</td>
              <td>${escapeHtml(r.duration)}</td>
              <td>${escapeHtml(r.remarks)}</td>
            </tr>
          `
        )
        .join('');

      return `
        <section class="visit-block">
          <div class="visit-meta-bar">
            <span><strong>Record #${escapeHtml(rec.id || i + 1)}</strong> · Diagnosis: ${escapeHtml(
              rec.diagnosis || 'Consultation'
            )}</span>
            <span>Prescribed: ${escapeHtml(meta.date)} · ${escapeHtml(meta.time)}</span>
          </div>
          ${
            rec.symptoms
              ? `<p class="symptoms-line"><strong>Chief Complaints / Symptoms:</strong> ${escapeHtml(
                  rec.symptoms
                )}</p>`
              : ''
          }
          <div class="rx-mark">℞</div>
          <table class="rx-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Medication &amp; Strength</th>
                <th>Dosage / Frequency</th>
                <th>Route</th>
                <th>Duration</th>
                <th>Remarks / Instructions</th>
              </tr>
            </thead>
            <tbody>${tableRowsHtml}</tbody>
          </table>
        </section>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>MediTrack Prescription Report - ${escapeHtml(reportId)}</title>
    <style>
      @page {
        size: A4;
        margin: 115px 16px 22px 16px;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: "Segoe UI", Arial, sans-serif;
        color: #0F2342;
        background: #FFFFFF;
      }
      .fixed-letterhead {
        position: fixed;
        top: -102px;
        left: 0;
        right: 0;
        border-bottom: 2.5px solid #0F2342;
        padding-bottom: 8px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        background: #FFFFFF;
      }
      .brand-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .brand-row img {
        width: 44px;
        height: 44px;
        object-fit: contain;
        border: 1px solid #CBD5E1;
        border-radius: 6px;
        padding: 2px;
      }
      .doc-name {
        font-size: 16px;
        font-weight: 700;
        color: #0F2342;
        margin: 0;
      }
      .doc-sub {
        font-size: 11px;
        color: #B91C3C;
        font-weight: 600;
        margin: 2px 0 0 0;
      }
      .doc-meta {
        font-size: 10.5px;
        color: #475569;
        margin: 2px 0 0 0;
      }
      .report-badge {
        text-align: right;
        font-size: 10.5px;
        color: #334155;
      }
      .report-badge strong {
        color: #B91C3C;
        display: block;
        font-size: 11.5px;
      }
      .patient-strip {
        border: 1px solid #CBD5E1;
        background: #F8FAFC;
        border-radius: 6px;
        padding: 10px 14px;
        margin-bottom: 14px;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px 14px;
        font-size: 12px;
      }
      .visit-block {
        margin-bottom: 18px;
        page-break-inside: avoid;
      }
      .visit-meta-bar {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        background: #EEF2F6;
        padding: 6px 10px;
        border-left: 3px solid #B91C3C;
        font-size: 11.5px;
        margin-bottom: 6px;
      }
      .symptoms-line {
        font-size: 11.5px;
        margin: 4px 0 8px 0;
        color: #334155;
      }
      .rx-mark {
        font-size: 20px;
        font-weight: 700;
        color: #0F2342;
        margin-bottom: 4px;
      }
      .rx-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11px;
      }
      .rx-table th {
        background: #0F2342;
        color: #FFFFFF;
        text-align: left;
        padding: 6px 8px;
        border: 1px solid #0F2342;
      }
      .rx-table td {
        padding: 6px 8px;
        border: 1px solid #CBD5E1;
        vertical-align: top;
      }
      .advice-footer {
        margin-top: 16px;
        border-top: 1.5px solid #CBD5E1;
        padding-top: 10px;
        font-size: 11px;
        color: #475569;
        display: flex;
        justify-content: space-between;
        gap: 16px;
      }
      @media print {
        .no-print { display: none; }
      }
    </style>
  </head>
  <body>
    <header class="fixed-letterhead">
      <div class="brand-row">
        <img src="/medicare-logo.jpeg" alt="MediCare Hospital" />
        <div>
          <p class="doc-name">${escapeHtml(formattedDoctor)}</p>
          <p class="doc-sub">Specialty: ${escapeHtml(specialty)}</p>
          <p class="doc-meta">Medical License ID: ${escapeHtml(licenseId)}</p>
          <p class="doc-meta">Clinic / Hospital: ${escapeHtml(hospitalAddress)}</p>
        </div>
      </div>
      <div class="report-badge">
        <strong>PRESCRIPTION REPORT</strong>
        <span>ID: ${escapeHtml(reportId)}</span><br />
        <span>Prescribed: ${escapeHtml(prescribedMeta.date)}</span><br />
        <span>Exported: ${escapeHtml(generatedMeta.date)} ${escapeHtml(generatedMeta.time)}</span>
      </div>
    </header>

    <div class="patient-strip">
      <div><strong>Patient Name:</strong> ${escapeHtml(patientName)}</div>
      <div><strong>Age:</strong> ${escapeHtml(patientAgeLabel)}</div>
      <div><strong>Gender:</strong> ${escapeHtml(patientGender)}</div>
      <div><strong>Weight:</strong> ${escapeHtml(String(patientWeight))}${
        String(patientWeight).toLowerCase().includes('kg') || patientWeight === '—'
          ? ''
          : ' kg'
      }</div>
      <div><strong>Address:</strong> ${escapeHtml(patientAddress)}</div>
      <div><strong>Prescribed Date:</strong> ${escapeHtml(prescribedMeta.date)}</div>
    </div>

    ${recordBlocks}

    <footer class="advice-footer">
      <div>
        <strong>General Advice:</strong> Maintain hydration, follow dosage timing strictly, and consult immediately if symptoms worsen.
      </div>
      <div style="text-align:right;">
        <strong>Verified Electronic Report</strong><br />
        MediTrack Care Portal
      </div>
    </footer>

    <script>
      window.onload = function () {
        window.print();
      };
    </script>
  </body>
</html>`;

  const printWin = window.open('', '_blank', 'width=900,height=700');
  if (!printWin) {
    throw new Error('Pop-up blocked. Please allow pop-ups to print or save the PDF report.');
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
}

export async function exportRecordsToPdf(recordIds, metaOptions = null) {
  const ids = Array.isArray(recordIds)
    ? recordIds.filter(Boolean)
    : [recordIds].filter(Boolean);

  if (ids.length === 0) {
    throw new Error('No medical records available to download.');
  }

  if (metaOptions?.records) {
    openPrescriptionLetterheadPrint(metaOptions);
    return;
  }

  const token = localStorage.getItem('token');
  const isSingle = ids.length === 1;
  const endpoint = isSingle
    ? `${API_BASE}/api/records/${ids[0]}/pdf`
    : `${API_BASE}/api/records/pdf`;

  try {
    const res = await fetch(endpoint, {
      method: isSingle ? 'GET' : 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(!isSingle ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(isSingle ? {} : { body: JSON.stringify(ids) }),
    });

    if (!res.ok) {
      throw new Error(`PDF download failed (${res.status}).`);
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = isSingle
      ? `meditrack-record-${ids[0]}.pdf`
      : 'meditrack-medical-records.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch {
    openPrescriptionLetterheadPrint({
      records: ids.map((id) => ({ id, diagnosis: 'Medical Record' })),
    });
  }
}
