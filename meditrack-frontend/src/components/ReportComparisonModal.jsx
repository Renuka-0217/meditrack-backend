import { useState, useMemo } from 'react';

export default function ReportComparisonModal({ records = [], onClose }) {
  const sorted = useMemo(() => {
    return [...records].sort((a, b) => {
      const dateA = new Date(a.visitDate || a.createdAt || 0).getTime();
      const dateB = new Date(b.visitDate || b.createdAt || 0).getTime();
      return dateB - dateA;
    });
  }, [records]);

  const [leftId, setLeftId] = useState(sorted[1]?.id ?? sorted[0]?.id ?? '');
  const [rightId, setRightId] = useState(sorted[0]?.id ?? '');

  const leftRec = sorted.find((r) => String(r.id) === String(leftId));
  const rightRec = sorted.find((r) => String(r.id) === String(rightId));

  const formatDate = (rec) => {
    if (!rec) return '—';
    const raw = rec.visitDate || rec.createdAt;
    if (!raw) return 'Date not recorded';
    return new Date(raw).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const fields = [
    { key: 'diagnosis', label: 'Diagnosis' },
    { key: 'symptoms', label: 'Symptoms' },
    { key: 'prescription', label: 'Prescription' },
    { key: 'clinicalNotes', label: 'Clinical Notes', altKey: 'notes' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2342]/55 p-4 font-sans">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-[12px] bg-[#FFFFFF] border border-[#E5E7EB] text-[#1E293B] p-6 space-y-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B91C3C]">
              Side-by-Side Clinical Diff
            </span>
            <h2 className="text-xl font-semibold text-[#0F2342] mt-0.5">
              Smart Report Comparison
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#B91C3C] hover:text-white hover:border-[#B91C3C] transition cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB] p-3.5">
            <label className="block text-[11px] font-semibold text-[#0F2342] mb-1.5">
              Baseline Visit (Record A)
            </label>
            <select
              value={leftId}
              onChange={(e) => setLeftId(e.target.value)}
              className="w-full px-3 py-2 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-xs text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
            >
              {sorted.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  REC-{rec.id} · {formatDate(rec)} — {rec.diagnosis || 'Visit'}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB] p-3.5">
            <label className="block text-[11px] font-semibold text-[#B91C3C] mb-1.5">
              Follow-Up / Latest Visit (Record B)
            </label>
            <select
              value={rightId}
              onChange={(e) => setRightId(e.target.value)}
              className="w-full px-3 py-2 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-xs text-[#1E293B] focus:outline-none focus:border-[#B91C3C]"
            >
              {sorted.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  REC-{rec.id} · {formatDate(rec)} — {rec.diagnosis || 'Visit'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {fields.map((f) => {
            const valA = (leftRec?.[f.key] || (f.altKey ? leftRec?.[f.altKey] : '') || '').trim();
            const valB = (rightRec?.[f.key] || (f.altKey ? rightRec?.[f.altKey] : '') || '').trim();
            const changed = valA.toLowerCase() !== valB.toLowerCase();

            return (
              <div
                key={f.key}
                className={`rounded-[10px] border p-4 transition ${
                  changed
                    ? 'bg-[#FBF6F0] border-[#B91C3C]/40'
                    : 'bg-[#FFFFFF] border-[#E5E7EB]'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#0F2342]">
                    {f.label}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      changed
                        ? 'bg-[#B91C3C]/10 text-[#B91C3C] border-[#B91C3C]/25'
                        : 'bg-[#FBF6F0] text-[#0F2342] border-[#E5E7EB]'
                    }`}
                  >
                    {changed ? 'UPDATED BETWEEN VISITS' : 'UNCHANGED'}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-[8px] bg-[#FBF6F0] border border-[#E5E7EB] p-3">
                    <p className="text-[10px] font-semibold text-[#0F2342] mb-1">
                      REC-{leftRec?.id ?? '—'} · {formatDate(leftRec)}
                    </p>
                    <p className="text-[#1E293B] leading-relaxed whitespace-pre-line">
                      {valA || 'Not specified'}
                    </p>
                  </div>

                  <div className="rounded-[8px] bg-[#FBF6F0] border border-[#E5E7EB] p-3">
                    <p className="text-[10px] font-semibold text-[#B91C3C] mb-1">
                      REC-{rightRec?.id ?? '—'} · {formatDate(rightRec)}
                    </p>
                    <p className="text-[#1E293B] leading-relaxed whitespace-pre-line">
                      {valB || 'Not specified'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
