import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

const API_BASE = 'https://meditrack-backend-fee1.onrender.com/api/auth';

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
    <div className="min-h-screen bg-[#FBF6F0] text-[#1E293B] font-sans flex flex-col justify-between selection:bg-[#B91C3C]/15 selection:text-[#0F2342]">
      <header className="max-w-6xl w-full mx-auto px-6 h-16 flex items-center justify-between border-b border-[#E5E7EB] bg-[#FFFFFF]">
        <Link to="/" className="flex items-center gap-3 group">
          <img
            src="/medicare-logo.jpeg"
            alt="MediCare Hospital"
            className="w-9 h-9 rounded-[8px] object-contain border border-[#E5E7EB] bg-white p-0.5"
          />
          <div>
            <span className="font-semibold tracking-tight text-[#0F2342] text-base block leading-none">
              MediTrack
            </span>
            <span className="text-[11px] text-[#64748B]">
              Connected Care Portal
            </span>
          </div>
        </Link>

        <Link
          to="/"
          className="px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium text-[#0F2342] bg-[#FFFFFF] border border-[#E5E7EB] hover:bg-[#EEF2F6] transition-colors"
        >
          ← Back to Home
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="max-w-4xl w-full grid lg:grid-cols-12 rounded-[12px] overflow-hidden border border-[#E5E7EB] bg-[#FFFFFF] shadow-sm">
          <div className="lg:col-span-5 p-8 bg-[#0F2342] text-white flex flex-col justify-between">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193259] border border-white/15 text-[11px] font-medium text-[#E2E8F0]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#B91C3C]" />
                {isRegister ? 'JOIN MEDITRACK TODAY' : 'YOUR HEALTH, YOUR CONTROL'}
              </span>

              <h1 className="text-2xl sm:text-[28px] font-semibold text-white leading-snug">
                {isRegister
                  ? 'Start your connected health journey.'
                  : 'Smarter care, right at your fingertips.'}
              </h1>

              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {isRegister
                  ? 'Get your personal Digital Health Pass, book verified specialists in seconds, and keep every prescription organized in one place.'
                  : 'Access your prescriptions, book appointments effortlessly, and share records only with doctors you trust.'}
              </p>

              <div className="mt-4 h-36 rounded-[10px] overflow-hidden border border-white/10 bg-[#162F54]">
                <img
                  src="/hospital-reception.jpeg"
                  alt="MediCare Hospital reception and admissions desk"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 space-y-3.5">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-[6px] bg-[#B91C3C] text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                  ✦
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">
                    Instant Appointment Booking
                  </p>
                  <p className="text-[11px] text-[#CBD5E1]">
                    Connect with verified doctors without waiting in queues.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-[6px] bg-[#B91C3C] text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                  ◈
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">
                    Patient-Approved Privacy
                  </p>
                  <p className="text-[11px] text-[#CBD5E1]">
                    You decide which doctor views your medical history.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-[6px] bg-[#B91C3C] text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                  ✓
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">
                    Digital Health Pass &amp; Prescriptions
                  </p>
                  <p className="text-[11px] text-[#CBD5E1]">
                    Download visit summaries and track wellness anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-8 sm:p-10 bg-[#FFFFFF]">
            <div className="flex items-center gap-2 p-1 rounded-[10px] bg-[#FBF6F0] border border-[#E5E7EB] mb-6">
              <button
                type="button"
                onClick={() => {
                  setIsRegister(false);
                  setError('');
                }}
                className={`flex-1 py-2 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                  !isRegister
                    ? 'bg-[#B91C3C] text-white'
                    : 'text-[#0F2342] hover:bg-[#EEF2F6]'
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
                className={`flex-1 py-2 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                  isRegister
                    ? 'bg-[#B91C3C] text-white'
                    : 'text-[#0F2342] hover:bg-[#EEF2F6]'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3.5 rounded-[8px] bg-rose-50 border border-rose-200 text-[13px] text-rose-800">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3.5 rounded-[8px] bg-[#EEF2F6] border border-[#CBD5E1] text-[13px] text-[#0F2342]">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegister && (
                <>
                  <div>
                    <label className="block text-[13px] font-medium text-[#0F2342] mb-1.5">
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
                          className={`py-2.5 rounded-[8px] text-[13px] font-medium border transition-colors cursor-pointer ${
                            role === r.id
                              ? 'bg-[#FDECE8] border-[#B91C3C] text-[#0F2342]'
                              : 'bg-[#FFFFFF] border-[#E5E7EB] text-[#1E293B] hover:bg-[#FBF6F0]'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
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
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                      />
                    </div>
                  </div>

                  {role === 'DOCTOR' ? (
                    <div className="grid sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Department / Specialty
                        </label>
                        <input
                          type="text"
                          required
                          value={specialization}
                          onChange={(e) => setSpecialization(e.target.value)}
                          placeholder="Cardiology"
                          className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Medical License ID
                        </label>
                        <input
                          type="text"
                          required
                          value={licenseNumber}
                          onChange={(e) => setLicenseNumber(e.target.value)}
                          placeholder="MMC-2026-8841"
                          className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                        Blood Group
                      </label>
                      <select
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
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
                <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-[8px] text-sm font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors cursor-pointer disabled:opacity-50 mt-2"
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
