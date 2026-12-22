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
    prepNote: 'Bring any past heart checkup or blood pressure notes for a quicker visit.',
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
    a: 'Your health records stay locked by default. Only doctors whom you personally approve using your MediTrack ID can view your past prescriptions and visit notes.',
  },
  {
    q: 'What if I need urgent medical care in an emergency?',
    a: 'During a medical emergency, an approved hospital doctor can unlock your vital health summary right away to treat you safely, and the system immediately notifies the hospital team.',
  },
  {
    q: 'Can I remove a doctor’s access after my checkup is over?',
    a: 'Yes! Inside your Patient Portal, you can see every doctor who has access to your records and turn off their access with a single click anytime.',
  },
  {
    q: 'Are all doctors on MediTrack verified?',
    a: 'Yes. Every new doctor account is checked and approved by the hospital team before they can accept appointments or treat patients.',
  },
];

export default function Home() {
  const navigate = useNavigate();

  const [playgroundTab, setPlaygroundTab] = useState('triage');
  const [selectedTriage, setSelectedTriage] = useState(0);
  const [heightCm, setHeightCm] = useState(170);
  const [weightKg, setWeightKg] = useState(65);
  const [waterGlasses, setWaterGlasses] = useState(5);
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

  const heightM = heightCm / 100;
  const bmi = heightM > 0 ? (weightKg / (heightM * heightM)).toFixed(1) : '0.0';
  const bmiCategory =
    bmi < 18.5
      ? { label: 'Underweight', color: 'text-[#0F2342]', tip: 'Focus on nutrient-rich meals and balanced protein.' }
      : bmi < 25
      ? { label: 'Healthy Weight', color: 'text-[#B91C3C]', tip: 'Great balance! Keep up regular walks and hydration.' }
      : bmi < 30
      ? { label: 'Slightly Overweight', color: 'text-amber-700', tip: 'Light daily walks and mindful portions can help.' }
      : { label: 'High Range', color: 'text-[#991B36]', tip: 'Consider booking a routine wellness checkup with a doctor.' };

  const departments = ['ALL', 'Cardiology', 'General Medicine', 'Neurology', 'Orthopedics'];
  const visibleSpecialists =
    selectedDept === 'ALL'
      ? SPECIALISTS
      : SPECIALISTS.filter((doc) => doc.dept === selectedDept);

  return (
    <div className="min-h-screen bg-[#FBF6F0] text-[#1E293B] font-sans relative flex flex-col selection:bg-[#B91C3C]/15 selection:text-[#0F2342]">
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E7EB]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-[8px] bg-[#B91C3C] text-white text-xs font-semibold flex items-center justify-center">
              MT
            </div>
            <div>
              <span className="font-semibold tracking-tight text-[#0F2342] text-base block leading-none">
                MediTrack
              </span>
              <span className="text-[11px] text-[#64748B]">
                Your health story. One connected place.
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-medium text-[#475569]">
            <a href="#interactive" className="hover:text-[#0F2342] transition-colors">
              Health Tools
            </a>
            <a href="#timeline" className="hover:text-[#0F2342] transition-colors">
              Health Timeline
            </a>
            <a href="#roles" className="hover:text-[#0F2342] transition-colors">
              Portals
            </a>
            <a href="#specialists" className="hover:text-[#0F2342] transition-colors">
              Doctors
            </a>
            <a href="#faq" className="hover:text-[#0F2342] transition-colors">
              Help &amp; FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {dashboardPath ? (
              <>
                <Link
                  to={dashboardPath}
                  className="px-4 py-2 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors"
                >
                  Open My Portal →
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-3.5 py-2 rounded-[8px] text-[13px] font-medium bg-[#FFFFFF] hover:bg-[#EEF2F6] text-[#0F2342] border border-[#E5E7EB] transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-[8px] text-[13px] font-medium text-[#0F2342] hover:bg-[#EEF2F6] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/login?mode=register"
                  className="px-4 py-2 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors"
                >
                  Create Free Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-16 space-y-20">
        <section className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 reveal-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E5E7EB]">
              <span className="w-2 h-2 rounded-full bg-[#B91C3C]" />
              <span className="text-xs font-medium text-[#0F2342]">
                Everyday Care &amp; Digital Health Records
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#0F2342] leading-[1.14]">
              Your health story,{' '}
              <span className="text-[#B91C3C]">
                connected in one place.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#475569] max-w-md leading-relaxed">
              Book doctor appointments in seconds, carry a digital Health Pass everywhere, and keep all your prescriptions organized safely.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login?mode=register"
                className="px-6 py-3 rounded-[8px] text-sm font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors"
              >
                Get Your Health Pass →
              </Link>
              <a
                href="#interactive"
                className="px-5 py-3 rounded-[8px] text-sm font-medium bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6] transition-colors"
              >
                Try Free Health Tools
              </a>
              <a
                href="#specialists"
                className="px-5 py-3 rounded-[8px] text-sm font-medium text-[#475569] hover:text-[#0F2342] transition-colors"
              >
                Browse Doctors
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 reveal-2 space-y-4">
            <svg
              aria-hidden="true"
              className="w-full h-auto max-h-40"
              viewBox="0 0 520 130"
              fill="none"
            >
              <rect
                x="1"
                y="1"
                width="518"
                height="128"
                rx="12"
                fill="#FFFFFF"
                stroke="#E5E7EB"
              />
              <path
                d="M78 65 C 165 20, 205 110, 260 65 C 315 20, 355 110, 442 65"
                stroke="#B91C3C"
                strokeWidth="2"
                className="svg-pathway"
              />
              <circle cx="78" cy="65" r="18" fill="#FBF6F0" stroke="#0F2342" strokeWidth="2" />
              <circle cx="78" cy="65" r="5" fill="#B91C3C" />
              <text x="78" y="103" textAnchor="middle" fill="#0F2342" fontSize="10" fontWeight="600">
                HEALTH PASS
              </text>

              <circle cx="260" cy="65" r="20" fill="#FBF6F0" stroke="#B91C3C" strokeWidth="2" />
              <circle cx="260" cy="65" r="6" fill="#0F2342" />
              <text x="260" y="103" textAnchor="middle" fill="#0F2342" fontSize="10" fontWeight="600">
                YOUR APPROVAL
              </text>

              <circle cx="442" cy="65" r="18" fill="#FBF6F0" stroke="#0F2342" strokeWidth="2" />
              <circle cx="442" cy="65" r="5" fill="#B91C3C" />
              <text x="442" y="103" textAnchor="middle" fill="#0F2342" fontSize="10" fontWeight="600">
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

        <section id="interactive" className="space-y-6 reveal-3">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-[#B91C3C] uppercase tracking-wider">
                Interactive Wellness Hub
              </span>
              <h2 className="text-2xl font-semibold text-[#0F2342] mt-1">
                Explore interactive health tools right now
              </h2>
            </div>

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
                  className={`px-4 py-2 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                    playgroundTab === tab.id
                      ? 'bg-[#B91C3C] text-white'
                      : 'bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {playgroundTab === 'triage' && (
            <div className="grid lg:grid-cols-12 gap-8 items-center bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 sm:p-8">
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs font-semibold text-[#B91C3C]">STEP 1 · PICK A CONCERN</p>
                <h3 className="text-lg font-semibold text-[#0F2342]">
                  Which doctor should you visit?
                </h3>
                <div className="space-y-2 pt-1">
                  {TRIAGE_OPTIONS.map((item, idx) => (
                    <button
                      key={item.symptom}
                      type="button"
                      onClick={() => setSelectedTriage(idx)}
                      className={`w-full text-left px-4 py-3 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer flex items-center justify-between ${
                        selectedTriage === idx
                          ? 'bg-[#FDECE8] text-[#0F2342] border border-[#B91C3C]'
                          : 'bg-[#FBF6F0] text-[#1E293B] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
                      }`}
                    >
                      <span>{item.symptom}</span>
                      <span className="text-[#B91C3C]">→</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 p-6 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB] space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5E7EB]">
                  <div>
                    <span className="text-xs text-[#64748B]">
                      BEST MATCHING DEPARTMENT
                    </span>
                    <h4 className="text-2xl font-semibold text-[#0F2342]">
                      {TRIAGE_OPTIONS[selectedTriage].recommendedDept}
                    </h4>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1]">
                    Wait Time: {TRIAGE_OPTIONS[selectedTriage].waitTime}
                  </span>
                </div>

                <p className="text-sm text-[#1E293B] leading-relaxed">
                  <strong className="text-[#0F2342]">Quick Tip:</strong>{' '}
                  {TRIAGE_OPTIONS[selectedTriage].prepNote}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-[#64748B]">
                    Ready to book your slot?
                  </span>
                  <Link
                    to="/login"
                    className="px-5 py-2.5 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors"
                  >
                    Book {TRIAGE_OPTIONS[selectedTriage].recommendedDept} Appointment →
                  </Link>
                </div>
              </div>
            </div>
          )}

          {playgroundTab === 'bmi' && (
            <div className="grid lg:grid-cols-12 gap-8 items-center bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 sm:p-8">
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <span className="text-xs font-semibold text-[#B91C3C]">
                    SLIDE TO CALCULATE LIVE
                  </span>
                  <h3 className="text-lg font-semibold text-[#0F2342] mt-1">
                    Instant Body Balance (BMI) Checker
                  </h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-[13px] font-medium mb-1.5">
                      <span className="text-[#1E293B]">Height</span>
                      <span className="text-[#0F2342] font-semibold">
                        {heightCm} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min="130"
                      max="210"
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full accent-[#B91C3C] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[13px] font-medium mb-1.5">
                      <span className="text-[#1E293B]">Weight</span>
                      <span className="text-[#0F2342] font-semibold">
                        {weightKg} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min="35"
                      max="140"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full accent-[#B91C3C] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 p-6 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B]">YOUR BMI SCORE</span>
                  <span className={`text-xs font-semibold ${bmiCategory.color}`}>
                    {bmiCategory.label}
                  </span>
                </div>
                <p className="text-5xl font-semibold text-[#0F2342]">
                  {bmi}
                </p>
                <p className="text-sm text-[#1E293B] leading-relaxed">
                  {bmiCategory.tip}
                </p>
              </div>
            </div>
          )}

          {playgroundTab === 'hydration' && (
            <div className="grid lg:grid-cols-12 gap-8 items-center bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 sm:p-8">
              <div className="lg:col-span-6 space-y-4">
                <span className="text-xs font-semibold text-[#B91C3C]">
                  DAILY WELLNESS HABIT
                </span>
                <h3 className="text-lg font-semibold text-[#0F2342]">
                  Interactive Hydration Goal Tracker
                </h3>
                <p className="text-sm text-[#475569] leading-relaxed">
                  Tap the glasses below to log how much water you have had today (Goal: 8 glasses / 2 Liters).
                </p>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((glass) => (
                    <button
                      key={glass}
                      type="button"
                      onClick={() => setWaterGlasses(glass)}
                      className={`w-11 h-11 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer ${
                        glass <= waterGlasses
                          ? 'bg-[#B91C3C] text-white'
                          : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
                      }`}
                    >
                      {glass}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 p-6 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB] space-y-4">
                <div className="flex justify-between items-center text-xs font-medium">
                  <span className="text-[#64748B]">TODAY&apos;S PROGRESS</span>
                  <span className="text-[#0F2342] font-semibold">
                    {waterGlasses * 250} ml / 2000 ml
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#E5E7EB] overflow-hidden">
                  <div
                    className="h-full bg-[#B91C3C] transition-all duration-300"
                    style={{ width: `${(waterGlasses / 8) * 100}%` }}
                  />
                </div>
                <p className="text-sm text-[#1E293B]">
                  {waterGlasses >= 8
                    ? 'Awesome! You reached your daily hydration goal!'
                    : `Drink ${8 - waterGlasses} more glass(es) to hit your daily wellness target.`}
                </p>
              </div>
            </div>
          )}
        </section>

        <section id="timeline" className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-[#FDECE8] text-[#B91C3C] border border-[#B91C3C]/25">
              SMART HEALTH TIMELINE
            </span>
            <h2 className="text-2xl font-semibold text-[#0F2342] leading-snug">
              Every doctor visit and prescription in one clear story.
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              No more lost paper files. From your first registration to every checkup and medicine list, MediTrack organizes your health journey automatically.
            </p>
            <div className="p-4 rounded-[10px] bg-[#FFFFFF] border border-[#E5E7EB] space-y-1">
              <p className="text-xs font-semibold text-[#B91C3C]">TRY CLICKING</p>
              <p className="text-xs text-[#475569]">
                Tap any card on the right to see how your visit notes and prescriptions appear.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <LivingTimeline events={SAMPLE_TIMELINE} />
          </div>
        </section>

        <section id="roles" className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#B91C3C] uppercase tracking-wider">
              Dedicated Portals
            </p>
            <h2 className="text-2xl font-semibold text-[#0F2342] mt-1">
              Built for patients, doctors, and hospital staff
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <Link
              to="/login"
              className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] overflow-hidden group flex flex-col justify-between hover:border-[#0F2342]/35 transition-colors"
            >
              <div>
                <div className="h-44 overflow-hidden relative bg-[#EEF2F6]">
                  <img
                    src="https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=800&q=80"
                    alt="Patient care"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-[#0F2342] text-white">
                    PATIENT PORTAL
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-semibold text-[#0F2342]">
                    For Patients
                  </h3>
                  <p className="text-xs text-[#475569] mt-1">
                    Book appointments, download prescriptions &amp; control who sees your records.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-[#B91C3C]">
                <span>Open Patient Portal</span>
                <span>→</span>
              </div>
            </Link>

            <Link
              to="/login"
              className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] overflow-hidden group flex flex-col justify-between hover:border-[#0F2342]/35 transition-colors"
            >
              <div>
                <div className="h-44 overflow-hidden relative bg-[#EEF2F6]">
                  <img
                    src="https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=80"
                    alt="Doctor workspace"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-[#0F2342] text-white">
                    DOCTOR PORTAL
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-semibold text-[#0F2342]">
                    For Doctors
                  </h3>
                  <p className="text-xs text-[#475569] mt-1">
                    View daily patient visits, check approved records &amp; write digital prescriptions.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-[#B91C3C]">
                <span>Open Doctor Portal</span>
                <span>→</span>
              </div>
            </Link>

            <Link
              to="/login"
              className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] overflow-hidden group flex flex-col justify-between hover:border-[#0F2342]/35 transition-colors"
            >
              <div>
                <div className="h-44 overflow-hidden relative bg-[#EEF2F6]">
                  <img
                    src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80"
                    alt="Hospital team"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-[#0F2342] text-white">
                    HOSPITAL TEAM
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-semibold text-[#0F2342]">
                    For Hospital Staff
                  </h3>
                  <p className="text-xs text-[#475569] mt-1">
                    Verify doctor profiles, approve new accounts &amp; keep care running smoothly.
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 flex items-center justify-between text-xs font-semibold text-[#B91C3C]">
                <span>Open Hospital Portal</span>
                <span>→</span>
              </div>
            </Link>
          </div>
        </section>

        <section id="specialists" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#B91C3C] uppercase tracking-wider">
                Verified Clinical Team
              </p>
              <h2 className="text-2xl font-semibold text-[#0F2342] mt-1">
                Specialist Directory
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {departments.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDept(dept)}
                  className={`px-3.5 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                    selectedDept === dept
                      ? 'bg-[#0F2342] text-white'
                      : 'bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
                  }`}
                >
                  {dept === 'ALL' ? 'All Departments' : dept}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleSpecialists.map((doc) => (
              <div
                key={doc.id}
                className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 bg-[#EEF2F6] overflow-hidden">
                    <img
                      src={doc.img}
                      alt={doc.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <span className="text-[11px] font-semibold text-[#B91C3C]">
                      {doc.dept}
                    </span>
                    <h3 className="text-sm font-semibold text-[#0F2342]">
                      {doc.name}
                    </h3>
                    <p className="text-xs text-[#64748B]">{doc.qual}</p>
                  </div>
                </div>
                <div className="px-4 pb-4 pt-2 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                  <span className="text-[#475569]">{doc.slot}</span>
                  <Link
                    to="/login"
                    className="font-semibold text-[#B91C3C] hover:text-[#0F2342]"
                  >
                    Book →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="faq" className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#B91C3C] uppercase tracking-wider">
              Help &amp; Privacy
            </p>
            <h2 className="text-2xl font-semibold text-[#0F2342] mt-1">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[10px] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-semibold text-[#0F2342] hover:bg-[#FBF6F0] transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <span className="text-[#B91C3C] text-base">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#475569] border-t border-[#E5E7EB] pt-3 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="bg-[#0F2342] text-white border-t border-[#0A182E]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <p className="font-semibold text-white">MediTrack</p>
            <p className="text-[#CBD5E1]">
              Patient-Centric Electronic Health Record &amp; Appointment Platform
            </p>
          </div>
          <div className="flex items-center gap-5 text-[#E2E8F0]">
            <Link to="/login" className="hover:text-white">
              Sign In
            </Link>
            <Link to="/login?mode=register" className="hover:text-white">
              Register
            </Link>
          </div>
        </div>
      </footer>

      <AiHealthAssistant mode="public" />
    </div>
  );
}
