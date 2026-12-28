export default function PatientIdCard({
  patientCode = 'MED-PAT-10001',
  fullName = 'Verified Patient',
  bloodGroup = 'O+',
  gender = 'Not Specified',
  age = 'Not set',
  status = 'APPROVED',
  consentCount = 1,
}) {
  return (
    <div className="relative rounded-[14px] bg-[#FFFFFF] border border-[#E5E7EB] shadow-sm overflow-hidden font-sans">
      <div className="bg-[#0F2342] px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-[8px] bg-white border border-white/25 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src="/medicare-logo.jpeg"
              alt="MediTrack logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="text-[13px] font-semibold tracking-tight text-white leading-none">
              MediTrack Health Pass
            </p>
            <p className="text-[10px] text-[#CBD5E1] uppercase tracking-wider mt-0.5">
              Portable Clinical Identity
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#193259] border border-white/15 text-[10px] font-medium text-white shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#B91C3C]" />
          {status}
        </span>
      </div>

      <div className="p-5 space-y-5 bg-[#FFFFFF]">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B91C3C]">
              Patient Name
            </p>
            <p className="text-lg font-semibold text-[#0F2342] truncate">
              {fullName}
            </p>
            <p className="text-[11px] font-medium text-[#64748B] tracking-wide">
              ID: <span className="text-[#0F2342] font-semibold">{patientCode}</span>
            </p>
          </div>

          <div className="w-12 h-12 rounded-[8px] bg-[#FBF6F0] border border-[#E5E7EB] flex items-center justify-center text-[10px] font-semibold text-[#0F2342]/70 shrink-0">
            ID
          </div>
        </div>

        <div className="pt-4 border-t border-[#E5E7EB] grid grid-cols-5 gap-2 text-xs">
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              Age
            </span>
            <span className="font-semibold text-[#0F2342] mt-0.5 block truncate">
              {age}
            </span>
          </div>

          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              Blood
            </span>
            <span className="font-semibold text-[#0F2342] mt-0.5 block">
              {bloodGroup}
            </span>
          </div>

          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              Gender
            </span>
            <span className="font-semibold text-[#0F2342] mt-0.5 block truncate">
              {gender}
            </span>
          </div>

          <div title="Direct ID-based chart access only (excludes appointments and self-requests)">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              Access
            </span>
            <span className="font-semibold text-[#B91C3C] mt-0.5 block">
              {consentCount} Active
            </span>
          </div>

          <div className="text-right">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              Mode
            </span>
            <span className="font-semibold text-[#0F2342] mt-0.5 block">
              Direct Access
            </span>
          </div>
        </div>
      </div>

      <div className="h-1.5 bg-[#B91C3C]" />
    </div>
  );
}
