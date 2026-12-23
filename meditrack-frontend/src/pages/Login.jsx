import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

const API_BASE = 'https://meditrack-backend-fee1.onrender.com/api/auth';

export default function Login() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(searchParams.get('mode') === 'register');
  const [loginRole, setLoginRole] = useState('PATIENT');
  const [role, setRole] = useState('PATIENT');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [gender, setGender] = useState('Female');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [specialization, setSpecialization] = useState('General Medicine');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [hospitalAddress, setHospitalAddress] = useState('');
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
          gender,
          dateOfBirth,
          phone,
          ...(role === 'DOCTOR'
            ? { specialization, licenseNumber, hospitalAddress }
            : {}),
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

        localStorage.setItem('pendingGender', gender);
        if (dateOfBirth) {
          localStorage.setItem('pendingDob', dateOfBirth);
          localStorage.setItem(`meditrack_dob_${email.trim().toLowerCase()}`, dateOfBirth);
        }
        if (role === 'DOCTOR' && hospitalAddress.trim()) {
          localStorage.setItem('pendingHospitalAddress', hospitalAddress.trim());
        }

        setSuccessMsg(
          'Account created! Your profile is pending quick hospital approval before first sign-in.'
        );
        setIsRegister(false);
      } else {
        const res = await fetch(`${API_BASE}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, role: loginRole }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data.message || data.error || 'Invalid credentials or account pending approval'
          );
        }

        const verifiedRole = String(data.role || '').toUpperCase();
        if (loginRole && verifiedRole && verifiedRole !== loginRole) {
          throw new Error(
            `This account is registered as ${verifiedRole}, not ${loginRole}. Please select ${verifiedRole} and try again.`
          );
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('role', verifiedRole || data.role);
        localStorage.setItem('email', data.email || email);
        if (data.fullName) {
          localStorage.setItem('fullName', data.fullName);
        }
        if (data.gender) {
          localStorage.setItem('gender', data.gender);
        }
        const resolvedDob =
          data.dateOfBirth ||
          localStorage.getItem(`meditrack_dob_${(data.email || email).trim().toLowerCase()}`) ||
          localStorage.getItem('pendingDob');
        if (resolvedDob) {
          localStorage.setItem('dateOfBirth', resolvedDob);
        }
        if (data.hospitalAddress) {
          localStorage.setItem('hospitalAddress', data.hospitalAddress);
        }

        if (verifiedRole === 'ADMIN') navigate('/admin');
        else if (verifiedRole === 'DOCTOR') navigate('/doctor');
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
                Login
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
                Sign Up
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
              {!isRegister && (
                <div>
                  <label className="block text-[13px] font-medium text-[#0F2342] mb-1.5">
                    Login as
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'DOCTOR', label: 'Doctor' },
                      { id: 'PATIENT', label: 'Patient' },
                      { id: 'ADMIN', label: 'Admin' },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setLoginRole(r.id);
                          setError('');
                        }}
                        className={`py-2 rounded-[8px] text-[13px] font-medium border transition-colors cursor-pointer ${
                          loginRole === r.id
                            ? 'bg-[#FDECE8] border-[#B91C3C] text-[#0F2342]'
                            : 'bg-[#FFFFFF] border-[#E5E7EB] text-[#1E293B] hover:bg-[#FBF6F0]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
                          role === 'DOCTOR'
                            ? 'Doctor, First Name, Last Name'
                            : 'First Name Last Name'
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
                        placeholder="+XX XXXXX XXXXX"
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                        Gender
                      </label>
                      <select
                        required
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        required
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] focus:outline-none focus:border-[#0F2342]"
                      />
                    </div>
                  </div>

                  {role === 'DOCTOR' ? (
                    <div className="space-y-3.5">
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
                            placeholder="General Medicine"
                            className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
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
                            placeholder="MED-LIC-XXXX"
                            className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Hospital / Clinic Address
                        </label>
                        <input
                          type="text"
                          required
                          value={hospitalAddress}
                          onChange={(e) => setHospitalAddress(e.target.value)}
                          placeholder="Address, city, state"
                          className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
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
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-[8px] bg-[#FFFFFF] border border-[#E5E7EB] text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0F2342]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F2342] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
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
                  : `Continue to ${
                      loginRole === 'ADMIN'
                        ? 'Admin'
                        : loginRole === 'DOCTOR'
                        ? 'Doctor'
                        : 'Patient'
                    } Portal →`}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
