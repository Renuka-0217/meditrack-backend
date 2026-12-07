import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

export default function Login() {
  const [isRegister, setIsRegister] = useState(false);
  const [roleType, setRoleType] = useState('PATIENT');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    licenseNumber: '',
    specialization: '',
    experienceYears: '',
    hospitalName: '',
    clinicAddress: '',
    availableDays: 'Mon-Sat',
    availableTimeSlot: '10:00 AM - 05:00 PM',
    dateOfBirth: '1998-05-15',
    gender: 'Female',
    bloodGroup: 'O+',
    address: 'Amravati, Maharashtra',
    emergencyContact: '9876543219',
    allergies: 'None',
    chronicConditions: 'None',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (isRegister) {
        const endpoint =
          roleType === 'DOCTOR' ? '/auth/register/doctor' : '/auth/register/patient';
        const payload =
          roleType === 'DOCTOR'
            ? {
                fullName: form.fullName.trim(),
                email: form.email.trim(),
                password: form.password,
                phone: form.phone.trim(),
                licenseNumber: form.licenseNumber.trim(),
                specialization: form.specialization.trim(),
                experienceYears: Number(form.experienceYears) || 1,
                hospitalName: form.hospitalName.trim(),
                clinicAddress: form.clinicAddress.trim(),
                availableDays: form.availableDays.trim(),
                availableTimeSlot: form.availableTimeSlot.trim(),
              }
            : {
                fullName: form.fullName.trim(),
                email: form.email.trim(),
                password: form.password,
                phone: form.phone.trim(),
                dateOfBirth: form.dateOfBirth,
                gender: form.gender,
                bloodGroup: form.bloodGroup,
                address: form.address.trim(),
                emergencyContact: form.emergencyContact.trim(),
                allergies: form.allergies.trim() || 'None',
                chronicConditions: form.chronicConditions.trim() || 'None',
              };

        await api.post(endpoint, payload);
        setSuccess(
          'Registration submitted! Your account is awaiting Admin approval before sign-in.'
        );
        setIsRegister(false);
      } else {
        const res = await api.post('/auth/login', {
          email: form.email.trim(),
          password: form.password,
        });

        const token = res.data.token || res.data.jwt;
        const role = res.data.role || '';

        localStorage.setItem('token', token);
        localStorage.setItem('role', role);
        localStorage.setItem('userEmail', res.data.email || form.email.trim());
        if (res.data.userId) localStorage.setItem('userId', String(res.data.userId));
        if (res.data.patientId) localStorage.setItem('patientId', String(res.data.patientId));
        if (res.data.doctorId) localStorage.setItem('doctorId', String(res.data.doctorId));

        if (role.includes('ADMIN')) navigate('/admin');
        else if (role.includes('DOCTOR')) navigate('/doctor');
        else navigate('/patient');
      }
    } catch (err) {
      const errData = err.response?.data;
      setError(
        (typeof errData === 'string' && errData) ||
          errData?.error ||
          errData?.message ||
          'Authentication failed. Please check your credentials or approval status.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Left Clinical Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#0F292E] text-slate-100 p-12 flex-col justify-between border-r border-slate-800">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 font-bold text-sm">
              M+
            </div>
            <span className="text-lg font-semibold tracking-tight text-white">
              MediTrack
            </span>
          </div>

          <div className="mt-16 max-w-sm">
            <p className="text-xs uppercase tracking-widest text-teal-400 font-semibold mb-3">
              Clinical Operations Portal
            </p>
            <h1 className="text-3xl font-semibold leading-snug text-white">
              Coordinated care, verified access, zero paperwork delays.
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Manage outpatient schedules, physician approvals, and patient visit records in one unified clinical workspace.
            </p>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 grid grid-cols-3 gap-4 text-xs">
          <div>
            <p className="font-mono text-teal-300 text-sm font-medium">RBAC</p>
            <p className="text-slate-400 mt-0.5">Role-verified access</p>
          </div>
          <div>
            <p className="font-mono text-teal-300 text-sm font-medium">JWT</p>
            <p className="text-slate-400 mt-0.5">Stateless session</p>
          </div>
          <div>
            <p className="font-mono text-teal-300 text-sm font-medium">24/7</p>
            <p className="text-slate-400 mt-0.5">Audit-ready logs</p>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8 shadow-xs">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900">
              {isRegister ? 'Create clinical account' : 'Sign in to workspace'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isRegister
                ? 'Submit your profile for administrator verification.'
                : 'Enter your registered email and password to continue.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs leading-relaxed">
              {success}
            </div>
          )}

          {isRegister && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg mb-5">
              {['PATIENT', 'DOCTOR'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setRoleType(type)}
                  className={`py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                    roleType === type
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {type === 'PATIENT' ? 'Patient Profile' : 'Physician / Doctor'}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  name="fullName"
                  required
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder={roleType === 'DOCTOR' ? 'Dr. Ananya Deshmukh' : 'Rohan Kulkarni'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            )}

            <div className={isRegister ? 'grid sm:grid-cols-2 gap-3' : 'space-y-4'}>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  name="email"
                  type="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="name@hospital.org"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  name="password"
                  type="password"
                  required
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            {isRegister && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Number
                  </label>
                  <input
                    name="phone"
                    required
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>

                {roleType === 'DOCTOR' ? (
                  <>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Medical License No.
                        </label>
                        <input
                          name="licenseNumber"
                          required
                          value={form.licenseNumber}
                          onChange={handleChange}
                          placeholder="MCI-2026-8491"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-teal-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Specialization
                        </label>
                        <input
                          name="specialization"
                          required
                          value={form.specialization}
                          onChange={handleChange}
                          placeholder="Cardiology"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Hospital / Clinic Name
                        </label>
                        <input
                          name="hospitalName"
                          required
                          value={form.hospitalName}
                          onChange={handleChange}
                          placeholder="City Heart & General Hospital"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Experience (Years)
                        </label>
                        <input
                          name="experienceYears"
                          type="number"
                          min="0"
                          required
                          value={form.experienceYears}
                          onChange={handleChange}
                          placeholder="7"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Clinic Address
                      </label>
                      <input
                        name="clinicAddress"
                        required
                        value={form.clinicAddress}
                        onChange={handleChange}
                        placeholder="MG Road, Sector 4"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Available Days
                        </label>
                        <input
                          name="availableDays"
                          required
                          value={form.availableDays}
                          onChange={handleChange}
                          placeholder="Mon-Sat"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Consultation Hours
                        </label>
                        <input
                          name="availableTimeSlot"
                          required
                          value={form.availableTimeSlot}
                          onChange={handleChange}
                          placeholder="10:00 AM - 05:00 PM"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Date of Birth
                        </label>
                        <input
                          name="dateOfBirth"
                          type="date"
                          required
                          value={form.dateOfBirth}
                          onChange={handleChange}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Gender
                        </label>
                        <select
                          name="gender"
                          value={form.gender}
                          onChange={handleChange}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                        >
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Blood Group
                        </label>
                        <select
                          name="bloodGroup"
                          value={form.bloodGroup}
                          onChange={handleChange}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                        >
                          {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                            <option key={bg} value={bg}>
                              {bg}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Address
                        </label>
                        <input
                          name="address"
                          required
                          value={form.address}
                          onChange={handleChange}
                          placeholder="Amravati, Maharashtra"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Emergency Contact
                        </label>
                        <input
                          name="emergencyContact"
                          required
                          value={form.emergencyContact}
                          onChange={handleChange}
                          placeholder="9876543219"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium py-2.5 rounded-lg transition disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? 'Processing...'
                : isRegister
                ? 'Submit Registration'
                : 'Continue to Dashboard'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError('');
                setSuccess('');
              }}
              className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
            >
              {isRegister
                ? 'Already have an approved account? Sign in'
                : 'New patient or doctor? Request account registration'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}