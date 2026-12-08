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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#070B14] border border-white/15 text-slate-100 p-6 space-y-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-violet-300">
              Side-by-Side Clinical Diff
            </span>
            <h2 className="text-xl font-bold text-white mt-0.5">
              Smart Report Comparison
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.06] text-slate-300 border border-white/10 hover:border-rose-400/40 hover:text-rose-200 transition cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Record Selectors */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-[#0D1322] border border-white/10 p-3.5">
            <label className="block font-mono text-[11px] text-cyan-300 mb-1.5">
              Baseline Visit (Record A)
            </label>
            <select
              value={leftId}
              onChange={(e) => setLeftId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/15 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              {sorted.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  REC-{rec.id} · {formatDate(rec)} — {rec.diagnosis || 'Visit'}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl bg-[#0D1322] border border-white/10 p-3.5">
            <label className="block font-mono text-[11px] text-teal-300 mb-1.5">
              Follow-Up / Latest Visit (Record B)
            </label>
            <select
              value={rightId}
              onChange={(e) => setRightId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/15 text-xs text-white focus:outline-none focus:border-teal-400"
            >
              {sorted.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  REC-{rec.id} · {formatDate(rec)} — {rec.diagnosis || 'Visit'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="space-y-3">
          {fields.map((f) => {
            const valA = (leftRec?.[f.key] || (f.altKey ? leftRec?.[f.altKey] : '') || '').trim();
            const valB = (rightRec?.[f.key] || (f.altKey ? rightRec?.[f.altKey] : '') || '').trim();
            const changed = valA.toLowerCase() !== valB.toLowerCase();

            return (
              <div
                key={f.key}
                className={`rounded-xl border p-4 transition ${
                  changed
                    ? 'bg-violet-500/[0.06] border-violet-400/35'
                    : 'bg-[#0D1322] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
                    {f.label}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                      changed
                        ? 'bg-violet-500/20 text-violet-200 border-violet-400/35'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                    }`}
                  >
                    {changed ? 'UPDATED BETWEEN VISITS' : 'UNCHANGED'}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-lg bg-[#070B14]/80 border border-white/[0.06] p-3">
                    <p className="font-mono text-[10px] text-cyan-300 mb-1">
                      REC-{leftRec?.id ?? '—'} · {formatDate(leftRec)}
                    </p>
                    <p className="text-slate-200 leading-relaxed whitespace-pre-line">
                      {valA || 'Not specified'}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#070B14]/80 border border-white/[0.06] p-3">
                    <p className="font-mono text-[10px] text-teal-300 mb-1">
                      REC-{rightRec?.id ?? '—'} · {formatDate(rightRec)}
                    </p>
                    <p className="text-slate-200 leading-relaxed whitespace-pre-line">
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