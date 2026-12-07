import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

const API_BASE = 'http://localhost:8081/api/auth';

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
          'Account registered! Status is PENDING until an administrator approves your account.'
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
          throw new Error(data.message || data.error || 'Invalid credentials or account pending approval');
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('role', data.role);
        localStorage.setItem('email', data.email || email);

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
          <span className="font-bold tracking-tight text-white text-base">
            MediTrack
          </span>
        </Link>

        <Link
          to="/"
          className="text-xs font-medium text-slate-400 hover:text-teal-300 transition-colors"
        >
          ← Back to Home
        </Link>
      </header>

      {/* Main Split Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-8">
        <div className="max-w-4xl w-full grid lg:grid-cols-12 rounded-3xl overflow-hidden border border-white/10 bg-slate-900/65 backdrop-blur-xl shadow-2xl reveal-1">
          {/* Left 5 Cols: Brand & Security Context */}
          <div className="lg:col-span-5 p-8 bg-gradient-to-br from-slate-900 via-[#0B1726] to-slate-950 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/25 font-mono text-[11px] text-teal-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                ZERO-TRUST CLINICAL ACCESS
              </span>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-snug">
                {isRegister
                  ? 'Create your verified MediTrack account.'
                  : 'Welcome back to your clinical workspace.'}
              </h1>

              <p className="text-xs text-slate-400 leading-relaxed">
                Role-isolated JWT sessions ensure patients, physicians, and hospital administrators only access authorized records.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 space-y-3 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Session Security</span>
                <span className="font-mono text-teal-300">JWT Bearer</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Account Governance</span>
                <span className="font-mono text-cyan-300">Admin Verified</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>EHR Audit Trail</span>
                <span className="font-mono text-emerald-300">Active</span>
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
                    ? 'bg-teal-400 text-slate-950 shadow'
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
                    ? 'bg-teal-400 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Register Account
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
                      Select Account Role
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {['PATIENT', 'DOCTOR'].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRole(r)}
                          className={`py-2.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                            role === r
                              ? 'bg-cyan-400/15 border-cyan-400 text-cyan-300'
                              : 'bg-white/[0.03] border-white/10 text-slate-400 hover:border-white/25'
                          }`}
                        >
                          {r}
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
                        placeholder="Dr. Ananya Deshmukh"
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
                  placeholder="name@meditrack.org"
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
                  ? 'Authenticating...'
                  : isRegister
                  ? 'Submit Registration →'
                  : 'Sign In to Workspace →'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}