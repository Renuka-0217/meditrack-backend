import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LivingTimeline from '../components/LivingTimeline';
import PatientIdCard from '../components/PatientIdCard';
import AiHealthAssistant from '../components/AiHealthAssistant';

const SAMPLE_TIMELINE = [
  {
    id: 'tl-1',
    type: 'REGISTRATION',
    date: '02 DEC 2026',
    code: 'MED-PAT-10001',
    title: 'Personal Health Pass Created',
    subtitle: 'Your unique MediTrack ID is ready to use across all departments',
    details:
      'Your health profile is active and locked by default. Only doctors you approve can view your medical history.',
    meta: 'Privacy: Protected by You',
  },
  {
    id: 'tl-2',
    type: 'CONSULTATION',
    date: '05 DEC 2026',
    code: 'APT-204',
    title: 'Doctor Visit · Heart & Wellness',
    subtitle: 'Dr. Ananya Deshmukh · Morning Appointment',
    details:
      'You shared temporary record access before your visit so the doctor could check your past health notes.',
    meta: 'Status: Visit Completed',
  },
  {
    id: 'tl-3',
    type: 'PRESCRIPTION',
    date: '05 DEC 2026',
    code: 'REC-108',
    title: 'Digital Prescription & Care Plan Saved',
    subtitle: 'Instant access to your medicines and next checkup reminder',
    details:
      'Your doctor’s advice and medicine list are saved safely in your personal health folder—ready to download anytime.',
    prescription: 'Digital prescription & next checkup reminder saved',
    meta: 'Follow-Up: In 14 Days',
  },
];

const SPECIALISTS = [
  {
    id: 1,
    name: 'Dr. Ananya Deshmukh',
    dept: 'Cardiology',
    qual: 'MD, DM (Heart Specialist)',
    slot: 'Today, 04:30 PM',
    img: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 2,
    name: 'Dr. Vikramaditya Kulkarni',
    dept: 'General Medicine',
    qual: 'MBBS, MD (Family Physician)',
    slot: 'Today, 05:15 PM',
    img: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 3,
    name: 'Dr. Meera Krishnan',
    dept: 'Neurology',
    qual: 'MD, DNB (Brain & Nerves)',
    slot: 'Tomorrow, 10:00 AM',
    img: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 4,
    name: 'Dr. Siddharth Nair',
    dept: 'Orthopedics',
    qual: 'MS (Bone & Joint Care)',
    slot: 'Tomorrow, 11:30 AM',
    img: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=500&q=80',
  },
];

const TRIAGE_OPTIONS = [
  {
    symptom: 'Chest Discomfort or Fast Heartbeat',
    recommendedDept: 'Cardiology',
    urgency: 'Priority Visit',
    waitTime: '~15 mins',
    prepNote: 'Bring any past ECG or blood pressure readings for a quicker checkup.',
  },
  {
    symptom: 'Fever, Tiredness or Routine Health Checkup',
    recommendedDept: 'General Medicine',
    urgency: 'Regular Visit',
    waitTime: '~10 mins',
    prepNote: 'Keep a list of any medicines you are currently taking.',
  },
  {
    symptom: 'Frequent Headaches, Migraines or Dizziness',
    recommendedDept: 'Neurology',
    urgency: 'Specialist Visit',
    waitTime: '~20 mins',
    prepNote: 'Note down how often headaches happen and your recent sleep hours.',
  },
  {
    symptom: 'Joint Pain, Backache or Sports Injury',
    recommendedDept: 'Orthopedics',
    urgency: 'Regular Visit',
    waitTime: '~15 mins',
    prepNote: 'Bring any previous X-ray or scan reports if you have them.',
  },
];

const FAQS = [
  {
    q: 'How does MediTrack keep my medical records private?',
    a: 'Your health records stay locked by default. Only doctors whom you personally approve using your MediTrack ID can view your past prescriptions and diagnosis notes.',
  },
  {
    q: 'What if I need urgent medical care in an emergency?',
    a: 'During a medical emergency, an approved hospital doctor can unlock your vital health summary right away to treat you safely, and the system immediately notifies the hospital admin.',
  },
  {
    q: 'Can I remove a doctor’s access after my checkup is over?',
    a: 'Yes! Inside your Patient Dashboard, you can see every doctor who has access to your records and turn off their access with a single click anytime.',
  },
  {
    q: 'Are all doctors on MediTrack verified?',
    a: 'Yes. Every new doctor account is checked and approved by the hospital administrator before they can accept appointments or treat patients.',
  },
];

export default function Home() {
  const navigate = useNavigate();

  // Interactive Playground Tabs on Homepage
  const [playgroundTab, setPlaygroundTab] = useState('triage'); // triage | bmi | hydration

  // Triage State
  const [selectedTriage, setSelectedTriage] = useState(0);

  // Interactive BMI & Heart Zone Calculator State
  const [heightCm, setHeightCm] = useState(170);
  const [weightKg, setWeightKg] = useState(65);

  // Interactive Hydration & Wellness Tracker State
  const [waterGlasses, setWaterGlasses] = useState(5);

  // Specialist Filter & FAQ
  const [selectedDept, setSelectedDept] = useState('ALL');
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

  const handleSignOut = () => {
    localStorage.clear();
    navigate('/login');
  };

  // Live BMI Calculation
  const heightM = heightCm / 100;
  const bmi = heightM > 0 ? (weightKg / (heightM * heightM)).toFixed(1) : '0.0';
  const bmiCategory =
    bmi < 18.5
      ? { label: 'Underweight', color: 'text-cyan-300', tip: 'Focus on nutrient-rich meals and balanced protein.' }
      : bmi < 25
      ? { label: 'Healthy Weight', color: 'text-emerald-300', tip: 'Great balance! Keep up regular walks and hydration.' }
      : bmi < 30
      ? { label: 'Slightly Overweight', color: 'text-amber-300', tip: 'Light daily cardio and mindful portions can help.' }
      : { label: 'High BMI Range', color: 'text-rose-300', tip: 'Consider booking a routine wellness checkup with a physician.' };

  const departments = ['ALL', 'Cardiology', 'General Medicine', 'Neurology', 'Orthopedics'];
  const visibleSpecialists =
    selectedDept === 'ALL'
      ? SPECIALISTS
      : SPECIALISTS.filter((doc) => doc.dept === selectedDept);

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 relative overflow-hidden flex flex-col selection:bg-teal-400 selection:text-slate-950">
      {/* Ambient Obsidian Glow Orbs */}
      <div className="pointer-events-none absolute -top-36 -left-36 w-[520px] h-[520px] rounded-full bg-teal-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute top-[28%] -right-40 w-[480px] h-[480px] rounded-full bg-cyan-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute top-[65%] -left-36 w-[460px] h-[460px] rounded-full bg-violet-500/12 blur-[130px]" />

      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 bg-[#070B14]/85 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-400 via-emerald-400 to-cyan-300 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center shadow-lg shadow-teal-500/25 group-hover:rotate-6 transition-transform duration-300">
              MT
            </div>
            <div>
              <span className="font-bold tracking-tight text-white text-base block leading-none">
                MediTrack
              </span>
              <span className="font-mono text-[10px] text-slate-400 tracking-wide">
                Your health story. One connected place.
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-xs font-medium text-slate-400">
            <a href="#interactive" className="hover:text-teal-300 transition-colors">
              Health Tools
            </a>
            <a href="#timeline" className="hover:text-teal-300 transition-colors">
              Health Timeline
            </a>
            <a href="#roles" className="hover:text-teal-300 transition-colors">
              Portals
            </a>
            <a href="#specialists" className="hover:text-teal-300 transition-colors">
              Doctors
            </a>
            <a href="#faq" className="hover:text-teal-300 transition-colors">
              Help &amp; FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {dashboardPath ? (
              <>
                <Link
                  to={dashboardPath}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 transition-all active:scale-95"
                >
                  Open Dashboard →
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/30 transition-all cursor-pointer"
                >
                  Sign Out
                </button>
              </>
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
                  Create Free Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-16 space-y-24">
        {/* 1. HERO SECTION */}
        <section className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 reveal-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span className="font-mono text-[11px] text-teal-300 tracking-wide">
                Real-Time Patient-Centric Health Records
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              Your health story,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-cyan-300 to-violet-300">
                connected in one place.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-400 max-w-md leading-relaxed">
              Book doctor appointments in seconds, carry a digital Health Pass everywhere, and keep all your prescriptions organized safely.
            </p>

            {/* Multiple Action Buttons Instead of Just Sign In */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login?mode=register"
                className="px-6 py-3 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-400 text-slate-950 hover:brightness-110 shadow-xl shadow-teal-500/20 transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
              >
                Get Your Health Pass →
              </Link>
              <a
                href="#interactive"
                className="px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold bg-white/[0.05] text-teal-300 border border-teal-400/30 hover:bg-teal-400/10 transition-all"
              >
                Try Free Health Tools
              </a>
              <a
                href="#specialists"
                className="px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold bg-white/[0.04] text-slate-300 border border-white/10 hover:border-white/25 transition-all"
              >
                Browse Doctors
              </a>
            </div>
          </div>

          {/* Right 6 Cols: Connected Care Pathway + Floating Health Pass */}
          <div className="lg:col-span-6 reveal-2 relative">
            <svg
              aria-hidden="true"
              className="w-full h-auto max-h-44 mb-4 text-teal-400/40"
              viewBox="0 0 520 130"
              fill="none"
            >
              <rect
                x="1"
                y="1"
                width="518"
                height="128"
                rx="18"
                fill="rgba(15,23,42,0.55)"
                stroke="rgba(148,163,184,0.14)"
              />
              <path
                d="M78 65 C 165 20, 205 110, 260 65 C 315 20, 355 110, 442 65"
                stroke="#2DD4BF"
                strokeWidth="2"
                className="svg-pathway"
              />
              <circle cx="78" cy="65" r="18" fill="#0F172A" stroke="#2DD4BF" strokeWidth="2" />
              <circle cx="78" cy="65" r="5" fill="#2DD4BF" />
              <text x="78" y="103" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono">
                HEALTH PASS
              </text>

              <circle cx="260" cy="65" r="20" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
              <circle cx="260" cy="65" r="6" fill="#38BDF8" />
              <text x="260" y="103" textAnchor="middle" fill="#38BDF8" fontSize="10" fontFamily="IBM Plex Mono">
                YOUR APPROVAL
              </text>

              <circle cx="442" cy="65" r="18" fill="#0F172A" stroke="#A78BFA" strokeWidth="2" />
              <circle cx="442" cy="65" r="5" fill="#A78BFA" />
              <text x="442" y="103" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono">
                DIGITAL RX
              </text>
            </svg>

            <div className="float-card">
              <PatientIdCard
                patientCode="MED-PAT-10001"
                fullName="Your Personal Digital Health Card"
                bloodGroup="O+"
                status="ACTIVE"
                consentCount={1}
              />
            </div>
          </div>
        </section>

        {/* 2. INTERACTIVE HEALTH PLAYGROUND (FUN TOOLS ON THE HOMEPAGE!) */}
        <section id="interactive" className="space-y-6 reveal-3">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-cyan-300 uppercase tracking-wider">
                Interactive Wellness Hub
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                Explore interactive health tools right now
              </h2>
            </div>

            {/* 3 Fun Interactive Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'triage', label: '1. Symptom & Doctor Finder' },
                { id: 'bmi', label: '2. Live BMI & Fitness Check' },
                { id: 'hydration', label: '3. Daily Water Tracker' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPlaygroundTab(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    playgroundTab === tab.id
                      ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow-lg shadow-teal-500/20'
                      : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-teal-400/40'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* TOOL 1: SYMPTOM & DOCTOR FINDER */}
          {playgroundTab === 'triage' && (
            <div className="grid lg:grid-cols-12 gap-8 items-center glass-tile rounded-3xl p-6 sm:p-8">
              <div className="lg:col-span-5 space-y-3">
                <p className="font-mono text-xs text-teal-300">STEP 1 · PICK A CONCERN</p>
                <h3 className="text-xl font-bold text-white">
                  Which doctor should you visit?
                </h3>
                <div className="space-y-2 pt-1">
                  {TRIAGE_OPTIONS.map((item, idx) => (
                    <button
                      key={item.symptom}
                      type="button"
                      onClick={() => setSelectedTriage(idx)}
                      className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                        selectedTriage === idx
                          ? 'bg-teal-400/20 text-white border border-teal-400/60'
                          : 'bg-slate-950/60 text-slate-300 border border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span>{item.symptom}</span>
                      <span className="text-teal-300">→</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 p-6 rounded-2xl bg-slate-950/75 border border-white/10 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                  <div>
                    <span className="font-mono text-[11px] text-slate-400">
                      BEST MATCHING DEPARTMENT
                    </span>
                    <h4 className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-cyan-300">
                      {TRIAGE_OPTIONS[selectedTriage].recommendedDept}
                    </h4>
                  </div>
                  <span className="px-3 py-1 rounded-full font-mono text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                    Wait Time: {TRIAGE_OPTIONS[selectedTriage].waitTime}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <strong className="text-white">Quick Tip:</strong>{' '}
                  {TRIAGE_OPTIONS[selectedTriage].prepNote}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-slate-400">
                    Ready to book your slot?
                  </span>
                  <Link
                    to="/login"
                    className="px-5 py-2.5 rounded-xl text-xs font-bold bg-teal-400 text-slate-950 hover:brightness-110 transition-all"
                  >
                    Book {TRIAGE_OPTIONS[selectedTriage].recommendedDept} Appointment →
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* TOOL 2: INTERACTIVE LIVE BMI CALCULATOR */}
          {playgroundTab === 'bmi' && (
            <div className="grid lg:grid-cols-12 gap-8 items-center glass-tile rounded-3xl p-6 sm:p-8">
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <span className="font-mono text-xs text-cyan-300">
                    SLIDE TO CALCULATE LIVE
                  </span>
                  <h3 className="text-xl font-bold text-white mt-1">
                    Instant Body Mass Index (BMI) Checker
                  </h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-medium mb-1.5">
                      <span className="text-slate-300">Height</span>
                      <span className="font-mono text-teal-300 font-bold">
                        {heightCm} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min="130"
                      max="210"
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full accent-teal-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium mb-1.5">
                      <span className="text-slate-300">Weight</span>
                      <span className="font-mono text-cyan-300 font-bold">
                        {weightKg} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min="35"
                      max="140"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 p-6 rounded-2xl bg-slate-950/75 border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-slate-400">YOUR BMI SCORE</span>
                  <span className={`font-mono text-xs font-bold ${bmiCategory.color}`}>
                    {bmiCategory.label}
                  </span>
                </div>
                <p className="text-5xl font-extrabold font-mono text-white">
                  {bmi}
                </p>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {bmiCategory.tip}
                </p>
              </div>
            </div>
          )}

          {/* TOOL 3: INTERACTIVE DAILY WATER TRACKER */}
          {playgroundTab === 'hydration' && (
            <div className="grid lg:grid-cols-12 gap-8 items-center glass-tile rounded-3xl p-6 sm:p-8">
              <div className="lg:col-span-6 space-y-4">
                <span className="font-mono text-xs text-teal-300">
                  DAILY WELLNESS HABIT
                </span>
                <h3 className="text-xl font-bold text-white">
                  Interactive Hydration Goal Tracker
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Tap the glasses below to log how much water you have had today (Goal: 8 glasses / 2 Liters).
                </p>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((glass) => (
                    <button
                      key={glass}
                      type="button"
                      onClick={() => setWaterGlasses(glass)}
                      className={`w-11 h-11 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer ${
                        glass <= waterGlasses
                          ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/25 scale-105'
                          : 'bg-slate-950/70 text-slate-400 border border-white/10 hover:border-cyan-400/40'
                      }`}
                    >
                      {glass}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 p-6 rounded-2xl bg-slate-950/75 border border-white/10 space-y-4">
                <div className="flex justify-between items-center font-mono text-xs">
                  <span className="text-slate-400">TODAY&apos;S PROGRESS</span>
                  <span className="text-cyan-300 font-bold">
                    {waterGlasses * 250} ml / 2000 ml
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-teal-400 to-cyan-400 transition-all duration-300"
                    style={{ width: `${(waterGlasses / 8) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-slate-300">
                  {waterGlasses >= 8
                    ? 'Awesome! You reached your daily hydration goal!'
                    : `Drink ${8 - waterGlasses} more glass(es) to hit your daily wellness target.`}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* 3. SIGNATURE FEATURE: LIVING MEDICAL TIMELINE */}
        <section id="timeline" className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <span className="inline-block font-mono text-[11px] px-3 py-1 rounded-full bg-teal-500/15 text-teal-300 border border-teal-400/25">
              SMART HEALTH TIMELINE
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white leading-snug">
              Every doctor visit and prescription in one clear story.
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              No more lost paper files. From your first registration to every checkup and medicine list, MediTrack organizes your health journey automatically.
            </p>
            <div className="p-4 rounded-2xl bg-slate-900/65 border border-white/10 space-y-1.5">
              <p className="font-mono text-[11px] text-cyan-300">TRY CLICKING</p>
              <p className="text-xs text-slate-400">
                Tap any card on the right to see how your visit notes and prescriptions appear.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <LivingTimeline events={SAMPLE_TIMELINE} />
          </div>
        </section>

        {/* 4. THREE PORTALS */}
        <section id="roles" className="space-y-6">
          <div>
            <p className="font-mono text-xs text-teal-300 uppercase tracking-wider">
              Dedicated Portals
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">
              Built for patients, doctors, and hospital staff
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
                    PATIENT PORTAL
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-white group-hover:text-teal-300 transition-colors">
                    For Patients
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Book appointments, download prescriptions &amp; control who sees your records.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-teal-300">
                <span>Open Patient Portal</span>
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
                    alt="Doctor workspace"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-cyan-400 text-slate-950">
                    DOCTOR PORTAL
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors">
                    For Doctors
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    View daily patient visits, check approved records &amp; write digital prescriptions.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-cyan-300">
                <span>Open Doctor Portal</span>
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
                    alt="Hospital admin"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-violet-400 text-slate-950">
                    ADMIN PORTAL
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-white group-hover:text-violet-300 transition-colors">
                    For Hospital Admins
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Verify doctor licenses, approve new accounts &amp; keep the hospital running smoothly.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-violet-300">
                <span>Open Admin Portal</span>
                <span className="group-hover:translate-x-1.5 transition-transform">→</span>
              </div>
            </Link>
          </div>
        </section>

        {/* 5. SPECIALIST DIRECTORY */}
        <section id="specialists" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-teal-300 uppercase tracking-wider">
                Verified Doctors
              </p>
              <h2 className="text-2xl font-bold text-white mt-1">
                Book an appointment with a specialist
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
                      Next Available: {doc.slot}
                    </p>
                  </div>
                </div>
                <div className="px-4 pb-4">
                  <Link
                    to="/login"
                    className="block w-full text-center py-2 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-teal-400 text-slate-200 hover:text-slate-950 border border-white/10 hover:border-teal-400 transition-all"
                  >
                    Book Visit →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. SIMPLE FAQ */}
        <section id="faq" className="max-w-3xl mx-auto w-full space-y-6">
          <div className="text-center">
            <p className="font-mono text-xs text-teal-300 uppercase tracking-wider">
              Common Questions
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">
              How MediTrack works for you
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

      {/* FOOTER */}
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
              Your health story. One connected place. · Real-Time Patient-Centric Record Tracking
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <Link to="/login" className="hover:text-teal-300 transition-colors">
              Patient Portal
            </Link>
            <Link to="/login" className="hover:text-cyan-300 transition-colors">
              Doctor Portal
            </Link>
            <Link to="/login" className="hover:text-violet-300 transition-colors">
              Admin Portal
            </Link>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 font-mono text-[11px] text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              System Online
            </span>
          </div>
        </div>
      </footer>

      {/* Public Website Assistant for Visitors */}
      <AiHealthAssistant mode="public" />
    </div>
  );
}