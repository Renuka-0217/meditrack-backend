import { useState } from 'react';
import { Link } from 'react-router-dom';

const SPECIALISTS = [
  {
    id: 1,
    name: 'Dr. Ananya Deshmukh',
    dept: 'Cardiology',
    qual: 'MD, DM (Cardiology)',
    slot: 'Today, 04:30 PM',
    img: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 2,
    name: 'Dr. Vikramaditya Kulkarni',
    dept: 'General Medicine',
    qual: 'MBBS, MD (Internal Med)',
    slot: 'Today, 05:15 PM',
    img: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 3,
    name: 'Dr. Meera Krishnan',
    dept: 'Neurology',
    qual: 'MD, DNB (Neurology)',
    slot: 'Tomorrow, 10:00 AM',
    img: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 4,
    name: 'Dr. Siddharth Nair',
    dept: 'Orthopedics',
    qual: 'MS (Orthopedics)',
    slot: 'Tomorrow, 11:30 AM',
    img: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=500&q=80',
  },
];

const TRIAGE_OPTIONS = [
  {
    symptom: 'Chest Discomfort or Palpitations',
    recommendedDept: 'Cardiology',
    urgency: 'Priority OPD Consult',
    waitTime: '~15 mins',
    prepNote: 'Bring any previous ECG or blood pressure logs for faster physician review.',
  },
  {
    symptom: 'Fever, Fatigue or Routine Checkup',
    recommendedDept: 'General Medicine',
    urgency: 'Standard OPD Slot',
    waitTime: '~10 mins',
    prepNote: 'Carry current medication list and recent CBC/blood panel reports if available.',
  },
  {
    symptom: 'Recurring Migraines or Dizziness',
    recommendedDept: 'Neurology',
    urgency: 'Specialist Consult',
    waitTime: '~20 mins',
    prepNote: 'Note symptom frequency and sleep pattern over the past 7 days.',
  },
  {
    symptom: 'Joint Pain, Backache or Sports Injury',
    recommendedDept: 'Orthopedics',
    urgency: 'Standard OPD Slot',
    waitTime: '~15 mins',
    prepNote: 'Bring prior X-ray or MRI imaging if already completed.',
  },
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Credential Verification',
    role: 'ADMIN GATEWAY',
    accent: 'text-violet-300 border-violet-400/30 bg-violet-500/10',
    headline: 'Every physician license is verified before clinical activation.',
    detail:
      'Newly registered doctors remain in PENDING state until an administrator reviews their medical registration number and enables portal access.',
    tag: 'Status: PENDING → APPROVED',
  },
  {
    step: '02',
    title: 'OPD Slot Scheduling',
    role: 'PATIENT PORTAL',
    accent: 'text-teal-300 border-teal-400/30 bg-teal-500/10',
    headline: 'Patients book verified specialists and receive a unique clinical ID.',
    detail:
      'Each approved patient receives a portable MED-PAT identifier and books time-slotted consultations directly with verified outpatient departments.',
    tag: 'Identifier: MED-PAT-1000X',
  },
  {
    step: '03',
    title: 'Consent Handshake',
    role: 'ZERO-TRUST EHR',
    accent: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
    headline: 'Clinical charts remain locked until explicit patient approval.',
    detail:
      'Doctors request chart access during consultation. Patients grant or revoke permissions anytime—while urgent care supports audited break-glass unlocks.',
    tag: 'Access: GRANTED | EMERGENCY',
  },
  {
    step: '04',
    title: 'Prescription & Audit Log',
    role: 'IMMUTABLE TRAIL',
    accent: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10',
    headline: 'Structured diagnosis notes sync immediately with full auditability.',
    detail:
      'Once logged, prescriptions appear in the patient timeline while every chart unlock and record creation writes permanently to audit_logs.',
    tag: 'Audit: LOGGED & VERIFIED',
  },
];

const FAQS = [
  {
    q: 'How does MediTrack protect patient medical records from unauthorized viewing?',
    a: 'Every clinical record lookup checks an active RecordAccess permission linking the physician and the patient’s unique MED-PAT code. Without an approved grant, historical diagnosis notes remain strictly inaccessible.',
  },
  {
    q: 'What happens when a doctor uses Break-Glass Emergency Access?',
    a: 'In urgent clinical situations, a physician can trigger an EMERGENCY override to view vital patient history immediately. That action automatically writes a high-priority EMERGENCY_ACCESS_USED event to the administrative audit log.',
  },
  {
    q: 'Can patients revoke chart access after a consultation ends?',
    a: 'Yes. Inside the Patient Care workspace, patients see every active physician permission and can revoke access with a single click at any time.',
  },
  {
    q: 'How are new doctors verified before seeing patients?',
    a: 'All physician registrations enter a PENDING verification queue. Only after an administrator validates credentials and sets the account to APPROVED does the doctor appear in the OPD directory.',
  },
];

export default function Home() {
  const [selectedTriage, setSelectedTriage] = useState(0);
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);

  const role = localStorage.getItem('role');
  const dashboardPath =
    role === 'ADMIN'
      ? '/admin'
      : role === 'DOCTOR'
      ? '/doctor'
      : role === 'PATIENT'
      ? '/patient'
      : null;

  const departments = ['ALL', 'Cardiology', 'General Medicine', 'Neurology', 'Orthopedics'];
  const visibleSpecialists =
    selectedDept === 'ALL'
      ? SPECIALISTS
      : SPECIALISTS.filter((doc) => doc.dept === selectedDept);

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 relative overflow-hidden flex flex-col selection:bg-teal-400 selection:text-slate-950">
      {/* Ambient Vibrant Glow Orbs */}
      <div className="pointer-events-none absolute -top-36 -left-36 w-[520px] h-[520px] rounded-full bg-teal-500/15 blur-[130px] glow-orb" />
      <div className="pointer-events-none absolute top-[28%] -right-40 w-[480px] h-[480px] rounded-full bg-cyan-500/15 blur-[130px] glow-orb" />
      <div className="pointer-events-none absolute top-[62%] -left-36 w-[460px] h-[460px] rounded-full bg-violet-500/12 blur-[130px]" />

      {/* Sticky Glassmorphic Header */}
      <header className="sticky top-0 z-40 bg-[#070B14]/80 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-400 via-emerald-400 to-cyan-300 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center shadow-lg shadow-teal-500/25 group-hover:rotate-6 transition-transform duration-300">
              MT
            </div>
            <span className="font-bold tracking-tight text-white text-base">
              MediTrack
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-400">
            <a href="#roles" className="hover:text-teal-300 transition-colors">
              Workspaces
            </a>
            <a href="#triage" className="hover:text-teal-300 transition-colors">
              OPD Triage
            </a>
            <a href="#specialists" className="hover:text-teal-300 transition-colors">
              Specialists
            </a>
            <a href="#workflow" className="hover:text-teal-300 transition-colors">
              Workflow
            </a>
            <a href="#faq" className="hover:text-teal-300 transition-colors">
              Security FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {dashboardPath ? (
              <Link
                to={dashboardPath}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 transition-all active:scale-95"
              >
                Open Workspace →
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-all"
                >
                  Sign In
                </Link>
                <Link
                  to="/login?mode=register"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 transition-all active:scale-95"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-16 space-y-24">
        {/* 1. HERO SECTION */}
        <section className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 reveal-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span className="font-mono text-[11px] text-teal-300 tracking-wide">
                OPD &amp; Clinical Record Platform
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              Smart outpatient care,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-cyan-300 to-indigo-300">
                protected by consent.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-400 max-w-md leading-relaxed">
              Book verified OPD consultations, manage digital prescriptions, and control chart access with real-time security auditing.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login"
                className="px-6 py-3 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-400 text-slate-950 hover:brightness-110 shadow-xl shadow-teal-500/20 transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
              >
                Enter Clinical Portal →
              </Link>
              <a
                href="#triage"
                className="px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold bg-white/[0.04] text-slate-200 border border-white/10 hover:border-teal-400/40 hover:bg-white/[0.08] transition-all"
              >
                Find Department
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 reveal-2">
            <div className="relative rounded-2xl p-2 bg-gradient-to-b from-white/15 to-white/[0.02] border border-white/10 shadow-2xl float-card">
              <div className="relative rounded-xl overflow-hidden aspect-[16/10] bg-slate-900">
                <img
                  src="https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=85"
                  alt="Digital clinical workspace"
                  className="w-full h-full object-cover opacity-90 hover:scale-105 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/25 to-transparent" />

                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between px-4 py-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="text-xs font-medium text-white">
                      Consent-Protected EHR System
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-teal-300">
                    Active
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. THREE ROLE WORKSPACES */}
        <section id="roles" className="space-y-6 reveal-3">
          <div>
            <p className="font-mono text-xs text-teal-300 uppercase tracking-wider">
              Role Workspaces
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">
              Tailored access for every clinical role
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <Link
              to="/login"
              className="glass-tile rounded-2xl overflow-hidden group flex flex-col justify-between"
            >
              <div>
                <div className="h-44 overflow-hidden relative">
                  <img
                    src="https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=800&q=80"
                    alt="Patient care"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-teal-400 text-slate-950">
                    PATIENT
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-white group-hover:text-teal-300 transition-colors">
                    Patient Care
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Book doctors, control chart consent &amp; view prescriptions.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-teal-300">
                <span>Sign in as Patient</span>
                <span className="group-hover:translate-x-1.5 transition-transform">→</span>
              </div>
            </Link>

            <Link
              to="/login"
              className="glass-tile rounded-2xl overflow-hidden group flex flex-col justify-between"
            >
              <div>
                <div className="h-44 overflow-hidden relative">
                  <img
                    src="https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=80"
                    alt="Physician workspace"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-cyan-400 text-slate-950">
                    DOCTOR
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors">
                    Clinical Queue
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Manage OPD slots, lookup patient codes &amp; write clinical notes.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-cyan-300">
                <span>Sign in as Doctor</span>
                <span className="group-hover:translate-x-1.5 transition-transform">→</span>
              </div>
            </Link>

            <Link
              to="/login"
              className="glass-tile rounded-2xl overflow-hidden group flex flex-col justify-between"
            >
              <div>
                <div className="h-44 overflow-hidden relative">
                  <img
                    src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80"
                    alt="System governance"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-violet-400 text-slate-950">
                    ADMIN
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-white group-hover:text-violet-300 transition-colors">
                    Governance
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Approve physicians &amp; monitor emergency audit logs.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-violet-300">
                <span>Sign in as Admin</span>
                <span className="group-hover:translate-x-1.5 transition-transform">→</span>
              </div>
            </Link>
          </div>
        </section>

        {/* 3. INTERACTIVE OPD SYMPTOM-TO-DEPARTMENT TRIAGE HELPER */}
        <section id="triage" className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-mono text-xs text-cyan-300 uppercase tracking-wider">
              Smart OPD Routing
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white leading-snug">
              Not sure which department to book?
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Select your primary concern to view the recommended specialist department, estimated OPD wait time, and visit preparation tips.
            </p>

            <div className="space-y-2 pt-2">
              {TRIAGE_OPTIONS.map((item, idx) => (
                <button
                  key={item.symptom}
                  type="button"
                  onClick={() => setSelectedTriage(idx)}
                  className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                    selectedTriage === idx
                      ? 'bg-gradient-to-r from-teal-400/20 to-cyan-400/10 text-white border border-teal-400/50 shadow-md'
                      : 'bg-white/[0.03] text-slate-300 border border-white/10 hover:border-white/25'
                  }`}
                >
                  <span>{item.symptom}</span>
                  <span className="text-teal-300">→</span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="glass-tile rounded-2xl p-6 sm:p-8 border border-teal-400/30 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                <div>
                  <span className="font-mono text-[11px] text-slate-400">
                    RECOMMENDED OPD DEPARTMENT
                  </span>
                  <h3 className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-cyan-300 mt-0.5">
                    {TRIAGE_OPTIONS[selectedTriage].recommendedDept}
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full font-mono text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                  {TRIAGE_OPTIONS[selectedTriage].urgency}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
                  <p className="font-mono text-[11px] text-slate-400">
                    ESTIMATED OPD WAIT
                  </p>
                  <p className="text-lg font-bold text-white mt-1">
                    {TRIAGE_OPTIONS[selectedTriage].waitTime}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
                  <p className="font-mono text-[11px] text-slate-400">
                    RECORD PRIVACY
                  </p>
                  <p className="text-lg font-bold text-teal-300 mt-1">
                    Consent Protected
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10">
                <p className="font-mono text-[11px] text-cyan-300 uppercase">
                  Visit Preparation
                </p>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  {TRIAGE_OPTIONS[selectedTriage].prepNote}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-400">
                  Sign in to view live doctor time slots
                </span>
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-teal-400 text-slate-950 hover:brightness-110 transition-all"
                >
                  Book {TRIAGE_OPTIONS[selectedTriage].recommendedDept} →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 4. BENTO GRID SECURITY & PRIVACY ARCHITECTURE */}
        <section className="space-y-6">
          <div>
            <p className="font-mono text-xs text-violet-300 uppercase tracking-wider">
              Privacy &amp; Governance
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">
              Built for real clinical accountability
            </h2>
          </div>

          <div className="grid md:grid-cols-12 gap-5">
            <div className="md:col-span-7 glass-tile rounded-2xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-teal-500/15 text-teal-300 border border-teal-400/20">
                  ZERO-TRUST CONSENT
                </span>
                <span className="font-mono text-xs text-slate-500">01</span>
              </div>
              <div className="mt-6">
                <h3 className="text-lg font-bold text-white">
                  Granular Record-Level Permissions
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                  Patients own their longitudinal medical history and decide which physicians can view or append clinical notes.
                </p>
              </div>
            </div>

            <div className="md:col-span-5 glass-tile rounded-2xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-400/20">
                  PORTABLE ID
                </span>
                <span className="font-mono text-xs text-slate-500">02</span>
              </div>
              <div className="mt-6">
                <h3 className="text-lg font-bold text-white">
                  Unique MED-PAT Chart Codes
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                  Instant cross-department patient lookup without exposing sensitive personal identifiers publicly.
                </p>
              </div>
            </div>

            <div className="md:col-span-5 glass-tile rounded-2xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-violet-500/15 text-violet-300 border border-violet-400/20">
                  CREDENTIAL GATING
                </span>
                <span className="font-mono text-xs text-slate-500">03</span>
              </div>
              <div className="mt-6">
                <h3 className="text-lg font-bold text-white">
                  Verified Specialist Directory
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                  Every physician account undergoes administrative license verification before accepting bookings.
                </p>
              </div>
            </div>

            <div className="md:col-span-7 glass-tile rounded-2xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/20">
                  IMMUTABLE AUDIT STREAM
                </span>
                <span className="font-mono text-xs text-slate-500">04</span>
              </div>
              <div className="mt-6">
                <h3 className="text-lg font-bold text-white">
                  Real-Time Governance &amp; Emergency Oversight
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                  Every OPD appointment transition, chart unlock, and break-glass override is permanently logged for hospital compliance.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. INTERACTIVE SPECIALIST DIRECTORY PREVIEW */}
        <section id="specialists" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-teal-300 uppercase tracking-wider">
                Outpatient Directory
              </p>
              <h2 className="text-2xl font-bold text-white mt-1">
                Book verified specialists
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {departments.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDept(dept)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    selectedDept === dept
                      ? 'bg-teal-400 text-slate-950 shadow-md shadow-teal-500/20'
                      : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-teal-400/40'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleSpecialists.map((doc) => (
              <div
                key={doc.id}
                className="glass-tile rounded-2xl overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  <div className="h-44 overflow-hidden relative bg-slate-900">
                    <img
                      src={doc.img}
                      alt={doc.name}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
                    <span className="absolute bottom-2.5 left-3 font-mono text-[10px] px-2 py-0.5 rounded bg-slate-950/80 text-teal-300 border border-white/10">
                      {doc.dept}
                    </span>
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-bold text-white">{doc.name}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{doc.qual}</p>
                    <p className="font-mono text-[11px] text-emerald-300 mt-3">
                      Next Slot: {doc.slot}
                    </p>
                  </div>
                </div>
                <div className="px-4 pb-4">
                  <Link
                    to="/login"
                    className="block w-full text-center py-2 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-teal-400 text-slate-200 hover:text-slate-950 border border-white/10 hover:border-teal-400 transition-all"
                  >
                    Book Consultation →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. INTERACTIVE 4-STAGE CLINICAL WORKFLOW STEPPER */}
        <section id="workflow" className="space-y-6">
          <div>
            <p className="font-mono text-xs text-cyan-300 uppercase tracking-wider">
              Clinical Lifecycle
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">
              How MediTrack works end-to-end
            </h2>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 space-y-2.5">
              {JOURNEY_STEPS.map((item, idx) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    activeStep === idx
                      ? 'bg-slate-900 border-teal-400/50 shadow-lg shadow-teal-500/10'
                      : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg ${
                        activeStep === idx
                          ? 'bg-teal-400 text-slate-950'
                          : 'bg-white/5 text-slate-400'
                      }`}
                    >
                      {item.step}
                    </span>
                    <span className="text-sm font-bold text-white">
                      {item.title}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">→</span>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7 glass-tile rounded-2xl p-7 flex flex-col justify-between">
              <div className="space-y-4">
                <span
                  className={`inline-block font-mono text-[11px] font-bold px-3 py-1 rounded-full border ${JOURNEY_STEPS[activeStep].accent}`}
                >
                  {JOURNEY_STEPS[activeStep].role}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                  {JOURNEY_STEPS[activeStep].headline}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {JOURNEY_STEPS[activeStep].detail}
                </p>
              </div>

              <div className="mt-8 pt-4 border-t border-white/10 flex items-center justify-between">
                <span className="font-mono text-xs text-teal-300">
                  {JOURNEY_STEPS[activeStep].tag}
                </span>
                <Link
                  to="/login"
                  className="text-xs font-semibold text-white hover:text-teal-300 transition-colors"
                >
                  Launch Workspace →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 7. SECURITY & PRIVACY FAQ ACCORDION */}
        <section id="faq" className="max-w-3xl mx-auto w-full space-y-6">
          <div className="text-center">
            <p className="font-mono text-xs text-teal-300 uppercase tracking-wider">
              Security &amp; Compliance
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-slate-900/70 border border-white/10 overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.02]"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-white">
                      {item.q}
                    </span>
                    <span className="font-mono text-teal-300 text-base shrink-0">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-400 leading-relaxed border-t border-white/5 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* ENTERPRISE FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#050810] mt-12">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-teal-400 to-cyan-300 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center">
                MT
              </div>
              <span className="font-bold text-white text-sm">MediTrack</span>
            </div>
            <p className="text-xs text-slate-500">
              Consent-Driven Outpatient Scheduling &amp; Electronic Health Records
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <Link to="/login" className="hover:text-teal-300 transition-colors">
              Patient Sign In
            </Link>
            <Link to="/login" className="hover:text-cyan-300 transition-colors">
              Physician Portal
            </Link>
            <Link to="/login" className="hover:text-violet-300 transition-colors">
              Admin Governance
            </Link>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 font-mono text-[11px] text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              All Systems Operational
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}