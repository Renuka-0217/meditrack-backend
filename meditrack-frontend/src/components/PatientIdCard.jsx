export default function PatientIdCard({
  patientCode = 'MED-PAT-10001',
  fullName = 'Verified Patient',
  bloodGroup = 'O+',
  status = 'APPROVED',
  consentCount = 1,
}) {
  return (
    <div className="relative rounded-2xl p-6 bg-gradient-to-br from-slate-900 via-[#0B1628] to-slate-950 border border-teal-400/30 shadow-2xl shadow-teal-500/10 overflow-hidden">
      {/* Subtle Geometric Background Pattern */}
      <svg
        aria-hidden="true"
        className="absolute right-0 top-0 h-full w-48 opacity-15 pointer-events-none"
        viewBox="0 0 200 200"
        fill="none"
      >
        <circle cx="150" cy="40" r="80" stroke="#2DD4BF" strokeWidth="1.5" />
        <circle cx="150" cy="40" r="52" stroke="#38BDF8" strokeWidth="1" />
        <path d="M90 160 L190 60" stroke="#2DD4BF" strokeWidth="1" />
      </svg>

      {/* Top Row */}
      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-teal-400 to-cyan-300 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center">
            MT
          </div>
          <div>
            <p className="text-xs font-bold tracking-tight text-white">
              MediTrack Health Pass
            </p>
            <p className="font-mono text-[10px] text-slate-400">
              PORTABLE CLINICAL IDENTITY
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 font-mono text-[10px] font-semibold text-emerald-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          {status}
        </span>
      </div>

      {/* Patient Code & Holder */}
      <div className="relative mt-6 space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-widest text-teal-300">
          Clinical Identifier
        </p>
        <p className="font-mono text-xl sm:text-2xl font-bold tracking-wider text-white">
          {patientCode}
        </p>
        <p className="text-sm font-medium text-slate-300 pt-1">{fullName}</p>
      </div>

      {/* Bottom Metadata Bar */}
      <div className="relative mt-6 pt-4 border-t border-white/10 grid grid-cols-3 gap-3 font-mono text-xs">
        <div>
          <span className="block text-[10px] text-slate-500">BLOOD</span>
          <span className="font-semibold text-white">{bloodGroup}</span>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500">CHART ACCESS</span>
          <span className="font-semibold text-teal-300">
            {consentCount} Active
          </span>
        </div>
        <div className="text-right">
          <span className="block text-[10px] text-slate-500">EHR MODE</span>
          <span className="font-semibold text-cyan-300">Consent-First</span>
        </div>
      </div>
    </div>
  );
}