const API_BASE = import.meta.env.VITE_API_URL || 'https://meditrack-backend-fee1.onrender.com';

export async function exportRecordsToPdf(recordIds) {
  const ids = Array.isArray(recordIds)
    ? recordIds.filter(Boolean)
    : [recordIds].filter(Boolean);

  if (ids.length === 0) {
    throw new Error('No medical records available to download.');
  }

  const token = localStorage.getItem('token');
  const isSingle = ids.length === 1;
  const endpoint = isSingle
    ? `${API_BASE}/api/records/${ids[0]}/pdf`
    : `${API_BASE}/api/records/pdf`;

  const res = await fetch(endpoint, {
    method: isSingle ? 'GET' : 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(!isSingle ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(isSingle ? {} : { body: JSON.stringify(ids) }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `PDF download failed (${res.status}).`);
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
}
