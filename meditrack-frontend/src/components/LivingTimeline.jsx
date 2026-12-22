import { useState } from 'react';

const TYPE_STYLES = {
  REGISTRATION: {
    dot: 'bg-[#0F2342] ring-[#EEF2F6]',
    badge: 'bg-[#EEF2F6] text-[#0F2342] border-[#CBD5E1]',
    label: 'Onboarding',
  },
  CONSULTATION: {
    dot: 'bg-[#B91C3C] ring-[#FDECE8]',
    badge: 'bg-[#FDECE8] text-[#B91C3C] border-[#B91C3C]/30',
    label: 'OPD Visit',
  },
  DIAGNOSIS: {
    dot: 'bg-[#B91C3C] ring-[#FDECE8]',
    badge: 'bg-[#FDECE8] text-[#B91C3C] border-[#B91C3C]/30',
    label: 'Clinical Note',
  },
  PRESCRIPTION: {
    dot: 'bg-[#0F2342] ring-[#EEF2F6]',
    badge: 'bg-[#EEF2F6] text-[#0F2342] border-[#CBD5E1]',
    label: 'Prescription',
  },
  FOLLOW_UP: {
    dot: 'bg-amber-600 ring-amber-100',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    label: 'Follow-Up',
  },
};

export default function LivingTimeline({ events = [], compact = false }) {
  const [expandedId, setExpandedId] = useState(events[0]?.id ?? null);

  if (!events.length) {
    return (
      <div className="rounded-[12px] border border-[#E5E7EB] bg-[#FFFFFF] p-6 text-center">
        <p className="text-xs text-[#64748B]">
          No longitudinal clinical milestones recorded yet.
        </p>
      </div>
    );
  }

  return (
    <div className="relative pl-6 sm:pl-8 space-y-4 font-sans">
      <div
        aria-hidden="true"
        className="absolute left-[11px] sm:left-[15px] top-3 bottom-3 w-[2px] bg-[#B91C3C]/30"
      />

      {events.map((item) => {
        const style = TYPE_STYLES[item.type] || TYPE_STYLES.DIAGNOSIS;
        const isOpen = expandedId === item.id;

        return (
          <div key={item.id} className="relative group">
            <span
              className={`absolute -left-6 sm:-left-8 top-5 w-3.5 h-3.5 rounded-full ring-4 transition-transform duration-200 group-hover:scale-110 ${style.dot}`}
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
              className={`rounded-[12px] border transition-colors duration-200 cursor-pointer ${
                isOpen
                  ? 'bg-[#FFFFFF] border-[#B91C3C] shadow-sm'
                  : 'bg-[#FFFFFF] border-[#E5E7EB] hover:border-[#B91C3C]/45 hover:bg-[#FBF6F0]'
              } ${compact ? 'p-4' : 'p-5'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] border ${style.badge}`}
                  >
                    {style.label}
                  </span>
                  <span className="text-xs text-[#64748B]">
                    {item.date}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {item.code && (
                    <span className="text-xs font-medium text-[#0F2342]/70">
                      {item.code}
                    </span>
                  )}
                  <span className="text-xs font-bold text-[#B91C3C]">
                    {isOpen ? '−' : '+'}
                  </span>
                </div>
              </div>

              <h4 className="text-sm sm:text-base font-semibold text-[#0F2342] mt-2">
                {item.title}
              </h4>

              {item.subtitle && (
                <p className="text-xs text-[#64748B] mt-0.5">{item.subtitle}</p>
              )}

              {isOpen && (
                <div className="mt-3.5 pt-3.5 border-t border-[#E5E7EB] space-y-2.5 text-xs text-[#1E293B] leading-relaxed">
                  {item.details && <p>{item.details}</p>}

                  {item.prescription && (
                    <div className="p-3 rounded-[8px] bg-[#FDECE8] border border-[#B91C3C]/25 text-xs font-medium text-[#0F2342]">
                      <span className="text-[#B91C3C] font-semibold">Rx:</span> {item.prescription}
                    </div>
                  )}

                  {item.meta && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#64748B]">
                      <span>{item.meta}</span>
                      <span className="font-semibold text-[#B91C3C]">Verified Record</span>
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
