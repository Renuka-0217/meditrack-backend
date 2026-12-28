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

const extractAdditionalInstructions = (record = {}) => {
  if (record.additionalInstructions && String(record.additionalInstructions).trim()) {
    return String(record.additionalInstructions).trim();
  }
  const text = String(record.prescription || '');
  const match = text.match(/Additional Instructions:\s*([\s\S]*)$/i);
  return match ? match[1].trim() : '';
};

const parsePrescriptionRows = (record = {}) => {
  const structuredList = Array.isArray(record.rxItems)
    ? record.rxItems
    : Array.isArray(record.prescriptionItems)
    ? record.prescriptionItems
    : [];

  if (structuredList.length > 0) {
    return structuredList.map((item, idx) => ({
      sno: idx + 1,
      medicine: item.medication || item.medicine || item.name || 'Medication',
      dosage: item.dosage || item.frequency || '—',
      route: item.route || '—',
      duration: item.duration || '—',
      remarks: item.remarks || '—',
    }));
  }

  const rawText = String(record.prescription || '')
    .replace(/\n?Additional Instructions:\s*[\s\S]*$/i, '')
    .trim();

  const lines = rawText
    .split(/\r?\n|;/)
    .flatMap((line) =>
      line.includes('|') ? [line] : line.split(',').map((s) => s.trim())
    )
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [
      {
        sno: 1,
        medicine: 'No medication listed',
        dosage: '—',
        route: '—',
        duration: '—',
        remarks: '—',
      },
    ];
  }

  return lines.map((line, idx) => {
    const parts = line.split('|').map((p) => p.trim());
    const dosagePart = [parts[1], parts[2]].filter(Boolean).join(' · ');
    return {
      sno: idx + 1,
      medicine: parts[0] || line,
      dosage: dosagePart || '—',
      route: parts[3] || '—',
      duration: parts[4] || '—',
      remarks: parts[5] || '—',
    };
  });
};

const resolveDoctorDetails = (record = {}, doctor = {}, fallbackToStorage = true) => {
  const recDoc = record.doctor || {};
  const recDocUser = recDoc.user || {};

  const doctorName =
    recDocUser.fullName ||
    recDoc.fullName ||
    doctor.fullName ||
    (fallbackToStorage ? localStorage.getItem('fullName') : '') ||
    'Attending Physician';

  const formattedDoctor = doctorName.toLowerCase().startsWith('dr.')
    ? doctorName
    : `Dr. ${doctorName}`;

  const specialty =
    recDoc.specialization || doctor.specialization || 'General Medicine';

  const licenseId =
    recDoc.licenseNumber || doctor.licenseNumber || 'MED-LIC-XXXX';

  const hospitalName =
    record.doctorHospitalNameSnapshot ||
    recDoc.hospitalNameSnapshot ||
    recDoc.hospitalName ||
    doctor.hospitalName ||
    recDoc.clinicName ||
    doctor.clinicName ||
    'MediCare Hospital';

  const hospitalAddress =
    record.doctorHospitalAddressSnapshot ||
    recDoc.hospitalAddressSnapshot ||
    recDoc.clinicAddress ||
    doctor.clinicAddress ||
    recDoc.hospitalAddress ||
    doctor.hospitalAddress ||
    (fallbackToStorage
      ? localStorage.getItem('hospitalAddress') ||
        localStorage.getItem('pendingHospitalAddress')
      : '') ||
    'OPD Wing';

  return {
    formattedDoctor,
    specialty,
    licenseId,
    hospitalName,
    hospitalAddress,
  };
};

const buildReportContext = ({ records = [], patient = {}, doctor = {} } = {}) => {
  const isSingleRecord = records.length === 1;
  const docInfo = resolveDoctorDetails(
    records[0] || {},
    doctor,
    !isSingleRecord
  );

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

  // Snapshot-first for single/viewer records so historical addresses stay frozen
  const patientAddress = isSingleRecord
    ? records[0]?.patientAddressSnapshot ||
      patient.addressSnapshot ||
      patient.address ||
      records[0]?.patient?.address ||
      records[0]?.patient?.user?.address ||
      '—'
    : patient.address ||
      records[0]?.patient?.address ||
      records[0]?.patient?.user?.address ||
      patient.addressSnapshot ||
      records[0]?.patientAddressSnapshot ||
      '—';

  const rawWeight =
    records[0]?.weightKg ??
    patient.weightKg ??
    patient.weight ??
    records[0]?.patient?.weightKg ??
    '—';
  const patientWeightLabel =
    rawWeight === '—' || rawWeight === ''
      ? '—'
      : String(rawWeight).toLowerCase().includes('kg')
      ? String(rawWeight)
      : `${rawWeight} kg`;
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

  return {
    ...docInfo,
    patientName,
    patientAgeLabel,
    patientAddress,
    patientWeightLabel,
    patientGender,
    generatedMeta,
    prescribedMeta,
    reportId,
  };
};

export function buildRecordViewerPayload({ record = {}, patient = {}, doctor = {} } = {}) {
  const docInfo = resolveDoctorDetails(record, doctor, false);
  const ctx = buildReportContext({
    records: [record],
    patient,
    doctor,
  });
  const visitMeta = formatDateTime(record.visitDate || record.createdAt || record.date);
  const recWeight =
    record.weightKg !== undefined && record.weightKg !== null && record.weightKg !== ''
      ? `${record.weightKg} kg`
      : ctx.patientWeightLabel;

  return {
    reportId: ctx.reportId,
    doctorName: docInfo.formattedDoctor,
    specialty: docInfo.specialty,
    licenseId: docInfo.licenseId,
    hospitalName: docInfo.hospitalName,
    hospitalAddress: docInfo.hospitalAddress,
    patientName: ctx.patientName,
    patientAge: ctx.patientAgeLabel,
    patientGender: ctx.patientGender,
    weight: recWeight,
    address: ctx.patientAddress,
    visitDate: visitMeta.date,
    visitTime: visitMeta.time,
    diagnosis: record.diagnosis || 'Consultation',
    symptoms: record.symptoms || '',
    rows: parsePrescriptionRows(record),
    additionalInstructions: extractAdditionalInstructions(record),
  };
}

async function downloadPrescriptionPdfDirect(options = {}) {
  const { records = [] } = options;
  const ctx = buildReportContext(options);

  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default || autoTableMod;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  let y = 32;

  doc.setFillColor(15, 35, 66);
  doc.rect(margin, y, contentWidth, 5, 'F');
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 35, 66);
  doc.text(ctx.formattedDoctor, margin, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(185, 28, 60);
  doc.text(`PRESCRIPTION REPORT · ${ctx.reportId}`, pageWidth - margin, y, {
    align: 'right',
  });

  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(71, 85, 105);
  const docSubtitle = doc.splitTextToSize(
    `${ctx.specialty}  |  License: ${ctx.licenseId}  |  ${ctx.hospitalName} — ${ctx.hospitalAddress}`,
    contentWidth
  );
  doc.text(docSubtitle, margin, y);
  y += docSubtitle.length * 12 + 4;

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Prescribed: ${ctx.prescribedMeta.date} ${ctx.prescribedMeta.time}`,
    margin,
    y
  );
  doc.text(
    `Exported: ${ctx.generatedMeta.date} ${ctx.generatedMeta.time}`,
    pageWidth - margin,
    y,
    { align: 'right' }
  );

  y += 14;
  const addressLines = doc.splitTextToSize(
    `Address: ${ctx.patientAddress}`,
    contentWidth - 220
  );
  const cardHeight = Math.max(54, 38 + addressLines.length * 12);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, cardHeight, 5, 5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 35, 66);
  doc.text(`Patient: ${ctx.patientName}`, margin + 12, y + 18);
  doc.setFont('helvetica', 'normal');
  doc.text(`Age: ${ctx.patientAgeLabel}`, margin + 215, y + 18);
  doc.text(`Gender: ${ctx.patientGender}`, margin + 335, y + 18);

  doc.text(`Weight: ${ctx.patientWeightLabel}`, margin + 12, y + 36);
  doc.text(addressLines, margin + 215, y + 36);

  y += cardHeight + 18;

  const list = records.length > 0 ? records : [{}];

  list.forEach((rec, i) => {
    const meta = formatDateTime(rec.visitDate || rec.createdAt || rec.date);
    const recDoc = resolveDoctorDetails(rec, options.doctor || {}, false);
    const rows = parsePrescriptionRows(rec);
    const extraInstructions = extractAdditionalInstructions(rec);
    const recWeight =
      rec.weightKg !== undefined && rec.weightKg !== null && rec.weightKg !== ''
        ? `${rec.weightKg} kg`
        : ctx.patientWeightLabel;

    if (y > pageHeight - 180) {
      doc.addPage();
      y = 40;
    }

    doc.setFillColor(238, 242, 246);
    doc.rect(margin, y, contentWidth, 24, 'F');
    doc.setFillColor(185, 28, 60);
    doc.rect(margin, y, 4, 24, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 35, 66);
    doc.text(
      `Record #${rec.id || i + 1} · Diagnosis: ${rec.diagnosis || 'Consultation'} · Weight: ${recWeight}`,
      margin + 12,
      y + 15
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.text(`${meta.date} ${meta.time}`, pageWidth - margin - 10, y + 15, {
      align: 'right',
    });
    y += 34;

    doc.setFontSize(8.8);
    doc.setTextColor(71, 85, 105);
    const byLines = doc.splitTextToSize(
      `Prescribed by: ${recDoc.formattedDoctor} (${recDoc.specialty}) · ${recDoc.hospitalName}, ${recDoc.hospitalAddress}`,
      contentWidth
    );
    doc.text(byLines, margin, y);
    y += byLines.length * 12 + 4;

    if (rec.symptoms) {
      doc.setFontSize(9.2);
      doc.setTextColor(51, 65, 85);
      const symLines = doc.splitTextToSize(
        `Symptoms / Vitals: ${rec.symptoms}`,
        contentWidth
      );
      doc.text(symLines, margin, y);
      y += symLines.length * 12 + 10;
    }

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      tableWidth: contentWidth,
      head: [
        [
          '#',
          'Medication & Strength',
          'Dosage / Frequency',
          'Route',
          'Duration',
          'Remarks',
        ],
      ],
      body: rows.map((r) => [
        String(r.sno),
        r.medicine,
        r.dosage,
        r.route,
        r.duration,
        r.remarks,
      ]),
      styles: {
        fontSize: 8.8,
        cellPadding: 7,
        textColor: [15, 35, 66],
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: [15, 35, 66],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 26, halign: 'center' },
        1: { cellWidth: 165 },
        2: { cellWidth: 105 },
        3: { cellWidth: 62 },
        4: { cellWidth: 66 },
        5: { cellWidth: contentWidth - (26 + 165 + 105 + 62 + 66) },
      },
      theme: 'grid',
    });

    y = (doc.lastAutoTable?.finalY || y) + 18;

    const remarksContent =
      extraInstructions || 'Follow prescribed schedule and consult if symptoms worsen.';
    const remarkLines = doc.splitTextToSize(remarksContent, contentWidth - 24);
    const boxHeight = Math.max(44, 26 + remarkLines.length * 13);

    if (y + boxHeight > pageHeight - 50) {
      doc.addPage();
      y = 40;
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, boxHeight, 4, 4, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 35, 66);
    doc.text('Additional Instructions & Remarks', margin + 12, y + 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(remarkLines, margin + 12, y + 32);

    y += boxHeight + 18;
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Verified Electronic Report · MediTrack Care Portal',
    margin,
    pageHeight - 24
  );
  doc.text('Page 1', pageWidth - margin, pageHeight - 24, { align: 'right' });

  const safeSlug = String(ctx.patientName || 'patient')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const fileName =
    records.length === 1 && records[0]?.id
      ? `meditrack-record-${records[0].id}.pdf`
      : `meditrack-${safeSlug || 'patient'}-records.pdf`;

  doc.save(fileName);
}

export function openPrescriptionLetterheadPrint(options = {}) {
  const { records = [] } = options;
  const ctx = buildReportContext(options);

  const recordBlocks = (records.length > 0 ? records : [{}])
    .map((rec, i) => {
      const rawDate = rec.visitDate || rec.createdAt || rec.date;
      const meta = formatDateTime(rawDate);
      const recDoc = resolveDoctorDetails(rec, options.doctor || {}, false);
      const rows = parsePrescriptionRows(rec);
      const extraInstructions = extractAdditionalInstructions(rec);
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
          <p class="symptoms-line"><strong>Prescribed by:</strong> ${escapeHtml(
            recDoc.formattedDoctor
          )} (${escapeHtml(recDoc.specialty)}) · ${escapeHtml(
            recDoc.hospitalName
          )}, ${escapeHtml(recDoc.hospitalAddress)}</p>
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
          ${
            extraInstructions
              ? `<p class="instructions-line"><strong>Additional Instructions:</strong> ${escapeHtml(
                  extraInstructions
                )}</p>`
              : ''
          }
        </section>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>MediTrack Prescription Report - ${escapeHtml(ctx.reportId)}</title>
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
      .symptoms-line,
      .instructions-line {
        font-size: 11.5px;
        margin: 6px 0 8px 0;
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
    </style>
  </head>
  <body>
    <header class="fixed-letterhead">
      <div class="brand-row">
        <img src="/medicare-logo.jpeg" alt="MediCare Hospital" />
        <div>
          <p class="doc-name">${escapeHtml(ctx.formattedDoctor)}</p>
          <p class="doc-sub">Specialty: ${escapeHtml(ctx.specialty)}</p>
          <p class="doc-meta">Medical License ID: ${escapeHtml(ctx.licenseId)}</p>
          <p class="doc-meta">Clinic / Hospital: ${escapeHtml(ctx.hospitalName)} — ${escapeHtml(ctx.hospitalAddress)}</p>
        </div>
      </div>
      <div class="report-badge">
        <strong>PRESCRIPTION REPORT</strong>
        <span>ID: ${escapeHtml(ctx.reportId)}</span><br />
        <span>Prescribed: ${escapeHtml(ctx.prescribedMeta.date)} ${escapeHtml(ctx.prescribedMeta.time)}</span><br />
        <span>Exported: ${escapeHtml(ctx.generatedMeta.date)} ${escapeHtml(ctx.generatedMeta.time)}</span>
      </div>
    </header>

    <div class="patient-strip">
      <div><strong>Patient Name:</strong> ${escapeHtml(ctx.patientName)}</div>
      <div><strong>Age:</strong> ${escapeHtml(ctx.patientAgeLabel)}</div>
      <div><strong>Gender:</strong> ${escapeHtml(ctx.patientGender)}</div>
      <div><strong>Weight:</strong> ${escapeHtml(ctx.patientWeightLabel)}</div>
      <div><strong>Address:</strong> ${escapeHtml(ctx.patientAddress)}</div>
      <div><strong>Prescribed Date:</strong> ${escapeHtml(ctx.prescribedMeta.date)}</div>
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

  if (ids.length === 0 && !metaOptions?.records?.length) {
    throw new Error('No medical records available to download.');
  }

  if (metaOptions?.records) {
    try {
      await downloadPrescriptionPdfDirect(metaOptions);
      return;
    } catch {
      openPrescriptionLetterheadPrint(metaOptions);
      return;
    }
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
    await downloadPrescriptionPdfDirect({
      records: ids.map((id) => ({ id, diagnosis: 'Medical Record' })),
    });
  }
}
