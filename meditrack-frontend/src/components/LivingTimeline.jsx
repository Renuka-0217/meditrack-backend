import { useState } from 'react';

const TYPE_STYLES = {
  REGISTRATION: {
    dot: 'bg-violet-400 ring-violet-400/25',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
    label: 'Onboarding',
  },
  CONSULTATION: {
    dot: 'bg-cyan-400 ring-cyan-400/25',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    label: 'OPD Visit',
  },
  DIAGNOSIS: {
    dot: 'bg-teal-400 ring-teal-400/25',
    badge: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
    label: 'Clinical Note',
  },
  PRESCRIPTION: {
    dot: 'bg-emerald-400 ring-emerald-400/25',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    label: 'Prescription',
  },
  FOLLOW_UP: {
    dot: 'bg-amber-400 ring-amber-400/25',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    label: 'Follow-Up',
  },
};

export default function LivingTimeline({ events = [], compact = false }) {
  const [expandedId, setExpandedId] = useState(events[0]?.id ?? null);

  if (!events.length) {
    return (
      <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-6 text-center">
        <p className="font-mono text-xs text-slate-400">
          No longitudinal clinical milestones recorded yet.
        </p>
      </div>
    );
  }

  return (
    <div className="relative pl-6 sm:pl-8 space-y-4">
      {/* Vertical Connected Pathway Line */}
      <div
        aria-hidden="true"
        className="absolute left-[11px] sm:left-[15px] top-3 bottom-3 w-[2px] bg-gradient-to-b from-violet-400/60 via-teal-400/60 to-emerald-400/20"
      />

      {events.map((item) => {
        const style = TYPE_STYLES[item.type] || TYPE_STYLES.DIAGNOSIS;
        const isOpen = expandedId === item.id;

        return (
          <div key={item.id} className="relative group">
            {/* Milestone Node Dot */}
            <span
              className={`absolute -left-6 sm:-left-8 top-5 w-3.5 h-3.5 rounded-full ring-4 transition-transform duration-300 group-hover:scale-110 ${style.dot}`}
            />

            <div
              onClick={() => setExpandedId(isOpen ? null : item.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setExpandedId(isOpen ? null : item.id);
                }
              }}
              className={`rounded-2xl border transition-all duration-200 cursor-pointer ${
                isOpen
                  ? 'bg-slate-900/90 border-teal-400/40 shadow-lg shadow-teal-500/10'
                  : 'bg-slate-900/55 border-white/10 hover:border-white/25 hover:bg-slate-900/75'
              } ${compact ? 'p-4' : 'p-5'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded-md border ${style.badge}`}
                  >
                    {style.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {item.date}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {item.code && (
                    <span className="font-mono text-[11px] text-slate-500">
                      {item.code}
                    </span>
                  )}
                  <span className="font-mono text-xs text-teal-300">
                    {isOpen ? '−' : '+'}
                  </span>
                </div>
              </div>

              <h4 className="text-sm sm:text-base font-bold text-white mt-2">
                {item.title}
              </h4>

              {item.subtitle && (
                <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>
              )}

              {isOpen && (
                <div className="mt-3.5 pt-3.5 border-t border-white/10 space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  {item.details && <p>{item.details}</p>}

                  {item.prescription && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25 font-mono text-[11px] text-emerald-200">
                      Rx: {item.prescription}
                    </div>
                  )}

                  {item.meta && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[11px] text-slate-400">
                      <span>{item.meta}</span>
                      <span className="text-teal-300">Verified Record</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}