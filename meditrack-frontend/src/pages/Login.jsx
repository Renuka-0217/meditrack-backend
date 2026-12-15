import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

const API_BASE = 'https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:8081/api/auth';

export default function Login() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(searchParams.get('mode') === 'register');
  const [role, setRole] = useState('PATIENT');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [specialization, setSpecialization] = useState('General Medicine');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [phone, setPhone] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setIsRegister(searchParams.get('mode') === 'register');
    setError('');
    setSuccessMsg('');
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (isRegister) {
        const payload = {
          fullName,
          email,
          password,
          role,
          phone,
          ...(role === 'DOCTOR' ? { specialization, licenseNumber } : {}),
          ...(role === 'PATIENT' ? { bloodGroup } : {}),
        };

        const res = await fetch(`${API_BASE}/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || data.error || 'Registration failed');
        }

        setSuccessMsg(
          'Account created! Your profile is pending quick hospital approval before first sign-in.'
        );
        setIsRegister(false);
      } else {
        const res = await fetch(`${API_BASE}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data.message || data.error || 'Invalid credentials or account pending approval'
          );
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('role', data.role);
        localStorage.setItem('email', data.email || email);
        if (data.fullName) {
          localStorage.setItem('fullName', data.fullName);
        }

        if (data.role === 'ADMIN') navigate('/admin');
        else if (data.role === 'DOCTOR') navigate('/doctor');
        else navigate('/patient');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 relative overflow-hidden flex flex-col justify-between selection:bg-teal-400 selection:text-slate-950">
      {/* Ambient Obsidian Glow Orbs */}
      <div className="pointer-events-none absolute -top-36 -left-36 w-[480px] h-[480px] rounded-full bg-teal-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 -right-36 w-[460px] h-[460px] rounded-full bg-cyan-500/15 blur-[130px]" />

      {/* Minimal Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-400 via-emerald-400 to-cyan-300 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center shadow-lg shadow-teal-500/25 group-hover:rotate-6 transition-transform">
            MT
          </div>
          <div>
            <span className="font-bold tracking-tight text-white text-base block leading-none">
              MediTrack
            </span>
            <span className="font-mono text-[10px] text-teal-300/80">
              Connected Care Portal
            </span>
          </div>
        </Link>

        <Link
          to="/"
          className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-slate-300 hover:text-teal-300 bg-white/[0.04] border border-white/10 hover:border-teal-400/35 transition-all"
        >
          ← Back to Home
        </Link>
      </header>

      {/* Main Split Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-8">
        <div className="max-w-4xl w-full grid lg:grid-cols-12 rounded-3xl overflow-hidden border border-white/10 bg-[#0B1120]/90 backdrop-blur-xl shadow-2xl">
          {/* Left 5 Cols: Warm, Catchy Healthcare Welcome */}
          <div className="lg:col-span-5 p-8 bg-gradient-to-br from-[#0E1B2E] via-[#0B1523] to-[#070B14] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between relative overflow-hidden">
            <div className="pointer-events-none -bottom-16 -right-16 absolute w-52 h-52 rounded-full bg-teal-400/10 blur-2xl" />

            <div className="space-y-4 relative z-10">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-[11px] font-semibold text-teal-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                {isRegister ? 'JOIN MEDITRACK TODAY' : 'YOUR HEALTH, YOUR CONTROL'}
              </span>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-snug">
                {isRegister ? (
                  <>
                    Start your{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-emerald-300 to-cyan-300">
                      connected health journey.
                    </span>
                  </>
                ) : (
                  <>
                    Smarter care,{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-emerald-300 to-cyan-300">
                      right at your fingertips.
                    </span>
                  </>
                )}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
                {isRegister
                  ? 'Get your personal Digital Health Pass, book verified specialists in seconds, and keep every prescription organized in one place.'
                  : 'Access your prescriptions, book appointments effortlessly, and share records only with doctors you trust.'}
              </p>
            </div>

            {/* Catchy Feature Highlights */}
            <div className="mt-8 pt-6 border-t border-white/10 space-y-3.5 relative z-10">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-teal-400/15 border border-teal-400/30 text-teal-300 flex items-center justify-center text-xs shrink-0 mt-0.5">
                  ✦
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">
                    Instant Appointment Booking
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Connect with verified doctors without waiting in queues.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center text-xs shrink-0 mt-0.5">
                  ◈
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">
                    100% Patient-Approved Privacy
                  </p>
                  <p className="text-[11px] text-slate-400">
                    You decide which doctor views your medical history.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center text-xs shrink-0 mt-0.5">
                  ✓
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">
                    Digital Health Pass &amp; Prescriptions
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Download visit summaries and track wellness anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Auth Form */}
          <div className="lg:col-span-7 p-8 sm:p-10">
            {/* Mode Switcher */}
            <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-950/80 border border-white/10 mb-6">
              <button
                type="button"
                onClick={() => {
                  setIsRegister(false);
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  !isRegister
                    ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRegister(true);
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isRegister
                    ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-300">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-300">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegister && (
                <>
                  {/* Role Selector */}
                  <div>
                    <label className="block font-mono text-[11px] text-slate-400 uppercase mb-1.5">
                      I am joining as a
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'PATIENT', label: 'Patient' },
                        { id: 'DOCTOR', label: 'Doctor' },
                      ].map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRole(r.id)}
                          className={`py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            role === r.id
                              ? 'bg-cyan-400/15 border-cyan-400 text-cyan-300'
                              : 'bg-white/[0.03] border-white/10 text-slate-400 hover:border-white/25'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={
                          role === 'DOCTOR' ? 'Dr. Ananya Deshmukh' : 'Renuka Agarkar'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                      />
                    </div>
                  </div>

                  {role === 'DOCTOR' ? (
                    <div className="grid sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Department / Specialty
                        </label>
                        <input
                          type="text"
                          required
                          value={specialization}
                          onChange={(e) => setSpecialization(e.target.value)}
                          placeholder="Cardiology"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Medical License ID
                        </label>
                        <input
                          type="text"
                          required
                          value={licenseNumber}
                          onChange={(e) => setLicenseNumber(e.target.value)}
                          placeholder="MMC-2026-8841"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-teal-400"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Blood Group
                      </label>
                      <select
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
                      >
                        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-400 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 transition-all cursor-pointer disabled:opacity-50 mt-2"
              >
                {loading
                  ? 'Signing you in...'
                  : isRegister
                  ? 'Create My Health Account →'
                  : 'Continue to My Portal →'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}