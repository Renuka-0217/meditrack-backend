import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../api/axios';

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
];

export function MediTrackLogo({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="https://meditrack-backend-fee1.onrender.comwww.w3.org/2000/svg"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id="mtObsidianTealGrad"
          x1="0"
          y1="0"
          x2="40"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#mtObsidianTealGrad)" />
      <path
        d="M10.5 21.5H15L17.4 14.5L21 26L23.6 18L25.4 21.5H29.5"
        stroke="#070B14"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="29.5" cy="12" r="2.5" fill="#070B14" />
    </svg>
  );
}

export default function Layout({
  title,
  subtitle,
  navItems = [],
  activeTab = '',
  onSelectTab = null,
  children,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const role = (localStorage.getItem('role') || 'PATIENT').toUpperCase();
  const isDoctor = role === 'DOCTOR';
  const canEditProfile = role === 'PATIENT' || role === 'DOCTOR';

  const [email, setEmail] = useState(
    localStorage.getItem('email') || 'clinical.user@meditrack.org'
  );
  const [displayName, setDisplayName] = useState(
    localStorage.getItem('fullName') ||
      (localStorage.getItem('email') || 'MediTrack User')
        .split('@')[0]
        ?.replace(/[._]/g, ' ')
  );
  const [avatarUrl, setAvatarUrl] = useState(
    localStorage.getItem('avatarUrl') || PRESET_AVATARS[0]
  );
  const [fixedId, setFixedId] = useState(
    localStorage.getItem('userCode') ||
      (isDoctor ? 'DOC-LIC-VERIFIED' : 'MED-PAT-10001')
  );

  // Edit Profile Modal state
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('DETAILS'); // DETAILS | SECURITY
  const [fullNameInput, setFullNameInput] = useState(displayName);
  const [emailInput, setEmailInput] = useState(email);
  const [phoneInput, setPhoneInput] = useState(localStorage.getItem('phone') || '');
  const [addressInput, setAddressInput] = useState(localStorage.getItem('address') || '');
  const [cityInput, setCityInput] = useState(localStorage.getItem('city') || '');
  const [specialtyInput, setSpecialtyInput] = useState(
    localStorage.getItem('specialization') || ''
  );

  // Authenticated password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    const loadAccountMeta = async () => {
      try {
        if (role === 'PATIENT') {
          const res = await api.get('/patient/dashboard');
          const p = res.data?.patient;
          if (p) {
            if (p.patientCode) {
              setFixedId(p.patientCode);
              localStorage.setItem('userCode', p.patientCode);
            }
            if (p.user?.fullName) {
              setDisplayName(p.user.fullName);
              localStorage.setItem('fullName', p.user.fullName);
            }
            if (p.address) {
              setAddressInput(p.address);
              localStorage.setItem('address', p.address);
            }
          }
        } else if (role === 'DOCTOR') {
          const res = await api.get('/doctor/dashboard');
          const d = res.data?.doctor || res.data;
          if (d) {
            const docId = d.licenseNumber || d.doctorCode || (d.id ? `DOC-${d.id}` : null);
            if (docId) {
              setFixedId(String(docId));
              localStorage.setItem('userCode', String(docId));
            }
            if (d.user?.fullName || d.fullName) {
              const nameVal = d.user?.fullName || d.fullName;
              setDisplayName(nameVal);
              localStorage.setItem('fullName', nameVal);
            }
            if (d.specialization) {
              setSpecialtyInput(d.specialization);
              localStorage.setItem('specialization', d.specialization);
            }
            if (d.hospitalAddress || d.address) {
              const addrVal = d.hospitalAddress || d.address;
              setAddressInput(addrVal);
              localStorage.setItem('address', addrVal);
            }
            if (d.city) {
              setCityInput(d.city);
              localStorage.setItem('city', d.city);
            }
          }
        }
      } catch {
        // Keep localStorage fallback if endpoint isn't populated yet
      }
    };
    if (canEditProfile && localStorage.getItem('token')) {
      loadAccountMeta();
    }
  }, [role, canEditProfile]);

  const openEditProfile = () => {
    setStatusMsg({ type: '', text: '' });
    setFullNameInput(displayName);
    setEmailInput(email);
    setPhoneInput(localStorage.getItem('phone') || '');
    setAddressInput(localStorage.getItem('address') || addressInput);
    setCityInput(localStorage.getItem('city') || cityInput);
    setSpecialtyInput(localStorage.getItem('specialization') || specialtyInput);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setModalTab('DETAILS');
    setProfileModalOpen(true);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setStatusMsg({
        type: 'error',
        text: 'Please pick an image under 1.5 MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });

    try {
      const payload = isDoctor
        ? {
            avatarUrl,
            hospitalAddress: addressInput,
            city: cityInput,
            specialization: specialtyInput,
          }
        : {
            fullName: fullNameInput.trim(),
            email: emailInput.trim(),
            phone: phoneInput.trim(),
            address: addressInput.trim(),
            avatarUrl,
          };

      try {
        await api.put('/account/profile', payload);
      } catch (err) {
        // Fallback to existing patient profile endpoint if /account/profile isn't added yet
        if (!isDoctor && err.response?.status === 404) {
          await api.put('/patient/profile', {
            address: addressInput.trim(),
          });
        } else if (err.response?.status && err.response.status !== 404) {
          throw err;
        }
      }

      setAvatarUrl(avatarUrl);
      localStorage.setItem('avatarUrl', avatarUrl);

      if (!isDoctor) {
        if (fullNameInput.trim()) {
          setDisplayName(fullNameInput.trim());
          localStorage.setItem('fullName', fullNameInput.trim());
        }
        if (emailInput.trim()) {
          setEmail(emailInput.trim());
          localStorage.setItem('email', emailInput.trim());
        }
        localStorage.setItem('phone', phoneInput.trim());
      } else {
        localStorage.setItem('city', cityInput.trim());
        localStorage.setItem('specialization', specialtyInput.trim());
      }
      localStorage.setItem('address', addressInput.trim());

      setStatusMsg({
        type: 'success',
        text: isDoctor
          ? 'Doctor profile & photo updated (ID and email remain locked).'
          : 'Profile details & photo updated (your MediTrack ID remains fixed).',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err.response?.data?.error ||
          err.response?.data?.message ||
          'Could not update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });

    if (!currentPassword.trim()) {
      setStatusMsg({
        type: 'error',
        text: 'Please enter your current password to verify your identity.',
      });
      return;
    }
    if (newPassword.length < 6) {
      setStatusMsg({
        type: 'error',
        text: 'New password must be at least 6 characters long.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({
        type: 'error',
        text: 'New password and confirmation password do not match.',
      });
      return;
    }

    setSaving(true);
    try {
      await api.put('/account/change-password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusMsg({
        type: 'success',
        text: 'Password verified and updated successfully.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err.response?.data?.error ||
          err.response?.data?.message ||
          'Current password verification failed or endpoint unavailable.',
      });
    } finally {
      setSaving(false);
    }
  };

  const roleHomePath =
    role === 'ADMIN' ? '/admin' : role === 'DOCTOR' ? '/doctor' : '/patient';

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const handleNavClick = (item) => {
    if (item.onClick) {
      item.onClick();
      return;
    }
    if (item.id && onSelectTab) {
      onSelectTab(item.id);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 relative flex selection:bg-teal-400 selection:text-slate-950">
      {/* Subtle Ambient Teal & Cyan Glows */}
      <div className="pointer-events-none fixed -top-32 -left-32 w-[420px] h-[420px] rounded-full bg-teal-500/10 blur-[130px]" />
      <div className="pointer-events-none fixed bottom-0 right-0 w-[420px] h-[420px] rounded-full bg-cyan-500/10 blur-[130px]" />

      {/* Collapsible Left Sidebar */}
      <aside
        className={`relative z-30 shrink-0 bg-[#0B1120]/95 backdrop-blur-xl border-r border-white/[0.08] flex flex-col justify-between transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        <div className="p-4 space-y-5">
          {/* Brand + Collapse Toggle */}
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="flex items-center gap-2.5 min-w-0 group">
              <MediTrackLogo size={36} />
              {sidebarOpen && (
                <div className="min-w-0">
                  <span className="font-bold text-white text-base tracking-tight block truncate">
                    MediTrack
                  </span>
                  <span className="font-mono text-[10px] text-teal-300/80 block truncate">
                    {role} WORKSPACE
                  </span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-teal-400/15 border border-white/10 text-slate-300 hover:text-teal-300 flex items-center justify-center text-xs font-mono transition cursor-pointer shrink-0"
            >
              {sidebarOpen ? '«' : '»'}
            </button>
          </div>

          {/* Left Sidebar Account Card + Edit Profile Button at Top */}
          {canEditProfile && (
            <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-teal-400/40 shrink-0"
                />
                {sidebarOpen && (
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate capitalize">
                      {displayName}
                    </p>
                    <p className="text-[10px] font-mono text-teal-300 truncate">
                      {fixedId}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={openEditProfile}
                title="Edit Profile & Security"
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-semibold bg-teal-400/15 hover:bg-teal-400/25 text-teal-200 border border-teal-400/35 transition cursor-pointer"
              >
                <span className="font-mono">✎</span>
                {sidebarOpen && <span>Edit Profile</span>}
              </button>
            </div>
          )}

          {/* Primary Navigation */}
          <nav className="space-y-1.5">
            <Link
              to="/"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                location.pathname === '/'
                  ? 'bg-teal-400/15 text-teal-300 border border-teal-400/35'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <span className="font-mono text-sm w-5 text-center shrink-0">⌂</span>
              {sidebarOpen && <span>Home Page</span>}
            </Link>

            {navItems.length > 0 ? (
              navItems.map((item) => {
                const isActive = activeTab && activeTab === item.id;
                return (
                  <button
                    key={item.id || item.label}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                      isActive
                        ? 'bg-gradient-to-r from-teal-400/20 to-cyan-400/10 text-teal-200 border border-teal-400/40 shadow-sm shadow-teal-500/10'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs w-5 text-center text-teal-300 shrink-0">
                        {item.icon || '•'}
                      </span>
                      {sidebarOpen && <span className="truncate">{item.label}</span>}
                    </span>

                    {sidebarOpen && item.badge !== undefined && item.badge !== null && (
                      <span className="px-2 py-0.5 rounded-full font-mono text-[10px] bg-white/[0.08] text-cyan-200 border border-white/10 shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <Link
                to={roleHomePath}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  location.pathname === roleHomePath
                    ? 'bg-teal-400/15 text-teal-300 border border-teal-400/35'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <span className="font-mono text-xs w-5 text-center text-teal-300 shrink-0">
                  ◈
                </span>
                {sidebarOpen && <span>{role} Dashboard</span>}
              </Link>
            )}
          </nav>
        </div>

        {/* Bottom Profile & Sign Out */}
        <div className="p-4 border-t border-white/[0.08] space-y-3">
          {sidebarOpen && (
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.07]">
              <img
                src={avatarUrl}
                alt="Account avatar"
                className="w-8 h-8 rounded-full object-cover ring-2 ring-teal-400/40 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate capitalize">
                  {displayName}
                </p>
                <p className="text-[10px] font-mono text-slate-400 truncate">
                  {email}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 border border-rose-400/25 transition cursor-pointer"
          >
            <span className="font-mono">⎋</span>
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Column: Top Bar + Workspace Content */}
      <div className="flex-1 min-w-0 relative z-10 flex flex-col">
        <header className="sticky top-0 z-20 bg-[#070B14]/85 backdrop-blur-xl border-b border-white/[0.07] px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold bg-teal-400/15 text-teal-300 border border-teal-400/30 shrink-0">
              {role} PORTAL
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline truncate">
              Your health story. One connected place.
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline font-mono text-xs text-slate-400">
              {email}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border border-white/10 transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
          {(title || subtitle) && (
            <div className="mb-6">
              {title && (
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  {subtitle}
                </p>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* EDIT PROFILE & AUTHENTICATED PASSWORD MODAL (PATIENT & DOCTOR) */}
      {profileModalOpen && canEditProfile && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-[#0B1120] border border-white/15 rounded-2xl p-6 space-y-5 shadow-2xl my-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-teal-400/50 shrink-0"
                />
                <div>
                  <h2 className="text-base font-bold text-white">
                    Edit Profile &amp; Security
                  </h2>
                  <p className="text-xs font-mono text-teal-300">
                    Fixed ID: {fixedId} · {role}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="px-2.5 py-1 rounded-lg text-xs font-mono bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Sub-tabs inside modal */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setStatusMsg({ type: '', text: '' });
                  setModalTab('DETAILS');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  modalTab === 'DETAILS'
                    ? 'bg-teal-400 text-slate-950'
                    : 'bg-white/[0.05] text-slate-300 border border-white/10'
                }`}
              >
                Profile &amp; Photo
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusMsg({ type: '', text: '' });
                  setModalTab('SECURITY');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  modalTab === 'SECURITY'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-white/[0.05] text-slate-300 border border-white/10'
                }`}
              >
                Change Password (Verified)
              </button>
            </div>

            {statusMsg.text && (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  statusMsg.type === 'error'
                    ? 'bg-rose-500/10 border-rose-400/30 text-rose-200'
                    : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {modalTab === 'DETAILS' ? (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                {/* Profile Photo Picker */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Profile Photo (Pick Preset or Upload)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {PRESET_AVATARS.map((pic) => (
                      <button
                        key={pic}
                        type="button"
                        onClick={() => setAvatarUrl(pic)}
                        className={`w-10 h-10 rounded-full overflow-hidden border-2 transition cursor-pointer ${
                          avatarUrl === pic
                            ? 'border-teal-400 scale-105'
                            : 'border-white/15 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={pic}
                          alt="Preset avatar"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                    <label className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-teal-200 border border-white/15 cursor-pointer">
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Fixed Non-Editable ID */}
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    {isDoctor ? 'Doctor / License ID (Fixed)' : 'MediTrack Health ID (Fixed)'}
                  </label>
                  <input
                    type="text"
                    value={fixedId}
                    disabled
                    className="w-full px-3 py-2 text-xs font-mono bg-white/[0.03] text-slate-400 border border-white/10 rounded-xl cursor-not-allowed"
                  />
                </div>

                {!isDoctor ? (
                  <>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Address
                      </label>
                      <input
                        type="text"
                        value={addressInput}
                        onChange={(e) => setAddressInput(e.target.value)}
                        placeholder="City, State"
                        className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">
                        Registered Email (Fixed)
                      </label>
                      <input
                        type="email"
                        value={email}
                        disabled
                        className="w-full px-3 py-2 text-xs font-mono bg-white/[0.03] text-slate-400 border border-white/10 rounded-xl cursor-not-allowed"
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          City
                        </label>
                        <input
                          type="text"
                          value={cityInput}
                          onChange={(e) => setCityInput(e.target.value)}
                          placeholder="e.g., Pune"
                          className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Specialty (Optional)
                        </label>
                        <input
                          type="text"
                          value={specialtyInput}
                          onChange={(e) => setSpecialtyInput(e.target.value)}
                          placeholder="e.g., Cardiology"
                          className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Hospital / Clinic Address
                      </label>
                      <input
                        type="text"
                        value={addressInput}
                        onChange={(e) => setAddressInput(e.target.value)}
                        placeholder="Hospital or clinic street address"
                        className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-teal-400"
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-white/15 text-slate-300 hover:bg-white/[0.05] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <p className="text-xs text-slate-400">
                  Enter your current password to authenticate this change before setting a new password.
                </p>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Current Password (Required for Verification)
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3 py-2 text-sm bg-[#070B14] text-white border border-white/15 rounded-xl focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-white/15 text-slate-300 hover:bg-white/[0.05] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Verifying...' : 'Verify & Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}