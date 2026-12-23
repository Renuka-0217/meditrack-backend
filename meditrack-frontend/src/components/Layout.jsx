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

export function MediTrackLogo({ size = 36 }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 rounded-[10px]"
      >
        <rect width="40" height="40" rx="10" fill="#B91C3C" />
        <rect x="17.5" y="10" width="5" height="20" rx="1.5" fill="#FFFFFF" />
        <rect x="10" y="17.5" width="20" height="5" rx="1.5" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <img
      src="/medicare-logo.jpeg"
      alt="MediTrack official logo"
      width={size}
      height={size}
      onError={() => setImgFailed(true)}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-[10px] object-cover bg-white border border-white/20"
    />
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

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('DETAILS');
  const [fullNameInput, setFullNameInput] = useState(displayName);
  const [emailInput, setEmailInput] = useState(email);
  const [phoneInput, setPhoneInput] = useState(localStorage.getItem('phone') || '');
  const [addressInput, setAddressInput] = useState(localStorage.getItem('address') || '');
  const [cityInput, setCityInput] = useState(localStorage.getItem('city') || '');
  const [specialtyInput, setSpecialtyInput] = useState(
    localStorage.getItem('specialization') || ''
  );
  const [genderInput, setGenderInput] = useState(localStorage.getItem('gender') || '');
  const [dobInput, setDobInput] = useState(() => {
    const emailKey = (localStorage.getItem('email') || '').trim().toLowerCase();
    return (
      localStorage.getItem('dateOfBirth') ||
      (emailKey ? localStorage.getItem(`meditrack_dob_${emailKey}`) : '') ||
      ''
    );
  });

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
            const g = p.gender || p.user?.gender || res.data?.gender || '';
            if (g) {
              setGenderInput(g);
              localStorage.setItem('gender', g);
            }
            const dob = p.dateOfBirth || p.user?.dateOfBirth || res.data?.dateOfBirth || '';
            if (dob) {
              setDobInput(String(dob).slice(0, 10));
              localStorage.setItem('dateOfBirth', String(dob).slice(0, 10));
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
            const g = res.data?.gender || d.gender || d.user?.gender || '';
            if (g) {
              setGenderInput(g);
              localStorage.setItem('gender', g);
            }
            const dob = res.data?.dateOfBirth || d.dateOfBirth || d.user?.dateOfBirth || '';
            if (dob) {
              const cleanDob = String(dob).slice(0, 10);
              setDobInput(cleanDob);
              localStorage.setItem('dateOfBirth', cleanDob);
              const emailKey = (d.user?.email || localStorage.getItem('email') || '')
                .trim()
                .toLowerCase();
              if (emailKey) {
                localStorage.setItem(`meditrack_dob_${emailKey}`, cleanDob);
              }
            }
          }
        }
      } catch {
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
    setGenderInput(localStorage.getItem('gender') || genderInput);
    const emailKey = (localStorage.getItem('email') || '').trim().toLowerCase();
    setDobInput(
      localStorage.getItem('dateOfBirth') ||
        (emailKey ? localStorage.getItem(`meditrack_dob_${emailKey}`) : '') ||
        dobInput
    );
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

  const persistLocalProfile = (
    trimmedName,
    trimmedEmail,
    trimmedPhone,
    trimmedAddress,
    trimmedCity,
    trimmedSpecialty,
    trimmedGender,
    trimmedDob
  ) => {
    localStorage.setItem('avatarUrl', avatarUrl);
    localStorage.setItem('address', trimmedAddress);

    if (trimmedGender) {
      localStorage.setItem('gender', trimmedGender);
    }
    if (trimmedDob) {
      localStorage.setItem('dateOfBirth', trimmedDob);
      const emailKey = (trimmedEmail || email || '').trim().toLowerCase();
      if (emailKey) {
        localStorage.setItem(`meditrack_dob_${emailKey}`, trimmedDob);
      }
    }

    if (!isDoctor) {
      if (trimmedName) {
        setDisplayName(trimmedName);
        localStorage.setItem('fullName', trimmedName);
      }
      if (trimmedEmail) {
        setEmail(trimmedEmail);
        localStorage.setItem('email', trimmedEmail);
      }
      localStorage.setItem('phone', trimmedPhone);
    } else {
      localStorage.setItem('city', trimmedCity);
      localStorage.setItem('specialization', trimmedSpecialty);
      localStorage.setItem('hospitalAddress', trimmedAddress);
      localStorage.setItem('doctorAvatarUrl', avatarUrl);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });

    const trimmedName = fullNameInput.trim();
    const trimmedEmail = emailInput.trim();
    const trimmedPhone = phoneInput.trim();
    const trimmedAddress = addressInput.trim();
    const trimmedCity = cityInput.trim();
    const trimmedSpecialty = specialtyInput.trim();
    const trimmedGender = genderInput.trim();
    const trimmedDob = dobInput.trim();

    const payload = isDoctor
      ? {
          avatarUrl,
          hospitalAddress: trimmedAddress,
          city: trimmedCity,
          specialization: trimmedSpecialty,
          gender: trimmedGender || null,
          dateOfBirth: trimmedDob || null,
        }
      : {
          fullName: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          address: trimmedAddress,
          avatarUrl,
          gender: trimmedGender || null,
          dateOfBirth: trimmedDob || null,
        };

    try {
      let savedLocallyOnly = false;
      let serverData = null;
      try {
        const res = await api.put('/account/profile', payload);
        serverData = res.data || null;
      } catch (err) {
        const status = err.response?.status;
        if (!isDoctor && status === 404) {
          await api.put('/patient/profile', {
            address: trimmedAddress,
          });
        } else if (status === 404 || status === 405) {
          savedLocallyOnly = true;
        } else {
          throw err;
        }
      }

      const finalGender = serverData?.gender || trimmedGender;
      const finalDob = serverData?.dateOfBirth
        ? String(serverData.dateOfBirth).slice(0, 10)
        : trimmedDob;

      persistLocalProfile(
        trimmedName,
        trimmedEmail,
        trimmedPhone,
        trimmedAddress,
        trimmedCity,
        trimmedSpecialty,
        finalGender,
        finalDob
      );

      window.dispatchEvent(
        new CustomEvent('meditrack:profile-updated', {
          detail: {
            gender: finalGender,
            dateOfBirth: finalDob,
            hospitalAddress: trimmedAddress,
            avatarUrl,
          },
        })
      );

      setStatusMsg({
        type: 'success',
        text: savedLocallyOnly
          ? 'Saved locally on this device (server profile endpoint not enabled yet).'
          : 'Profile updated successfully.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err.response?.data?.error ||
          err.response?.data?.message ||
          'Could not update profile on server.',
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
    <div
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif" }}
      className="min-h-screen bg-[#FBF6F0] text-[#1E293B] flex selection:bg-[#B91C3C]/15 selection:text-[#0F2342]"
    >
      <aside
        className={`relative z-30 shrink-0 bg-[#0F2342] text-white border-r border-[#0A182E] flex flex-col justify-between transition-all duration-200 ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        <div className="p-4 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="flex items-center gap-2.5 min-w-0 group">
              <MediTrackLogo size={38} />
              {sidebarOpen && (
                <div className="min-w-0">
                  <span
                    style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}
                    className="font-semibold text-white text-base tracking-tight block truncate"
                  >
                    MediTrack
                  </span>
                  <span className="text-[11px] font-medium text-[#CBD5E1] block truncate">
                    {role} WORKSPACE
                  </span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className="w-8 h-8 rounded-[8px] bg-[#193259] hover:bg-[#224170] border border-white/15 text-white flex items-center justify-center text-xs font-medium transition cursor-pointer shrink-0"
            >
              {sidebarOpen ? '«' : '»'}
            </button>
          </div>

          {canEditProfile && (
            <div className="p-2.5 rounded-[10px] bg-[#162F54] border border-white/10 space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-9 h-9 rounded-full object-cover border border-white/25 shrink-0"
                />
                {sidebarOpen && (
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate capitalize">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-[#CBD5E1] truncate">
                      {fixedId}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={openEditProfile}
                title="Edit Profile & Security"
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition cursor-pointer"
              >
                <span>✎</span>
                {sidebarOpen && <span>Edit Profile</span>}
              </button>
            </div>
          )}

          <nav className="space-y-1">
            <Link
              to="/"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[13px] font-medium transition ${
                location.pathname === '/'
                  ? 'bg-[#B91C3C] text-white'
                  : 'text-[#E2E8F0] hover:text-white hover:bg-[#193259]'
              }`}
            >
              <span className="text-sm w-5 text-center shrink-0">⌂</span>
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
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[8px] text-[13px] font-medium transition cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#B91C3C] text-white'
                        : 'text-[#E2E8F0] hover:text-white hover:bg-[#193259]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="text-xs w-5 text-center text-[#CBD5E1] shrink-0">
                        {item.icon || '•'}
                      </span>
                      {sidebarOpen && <span className="truncate">{item.label}</span>}
                    </span>

                    {sidebarOpen && item.badge !== undefined && item.badge !== null && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#0F2342] text-white border border-white/15 shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <Link
                to={roleHomePath}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[13px] font-medium transition ${
                  location.pathname === roleHomePath
                    ? 'bg-[#B91C3C] text-white'
                    : 'text-[#E2E8F0] hover:text-white hover:bg-[#193259]'
                }`}
              >
                <span className="text-xs w-5 text-center text-[#CBD5E1] shrink-0">
                  ◈
                </span>
                {sidebarOpen && <span>{role} Dashboard</span>}
              </Link>
            )}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          {sidebarOpen && (
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] bg-[#162F54] border border-white/10">
              <img
                src={avatarUrl}
                alt="Account avatar"
                className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate capitalize">
                  {displayName}
                </p>
                <p className="text-[11px] text-[#CBD5E1] truncate">
                  {email}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-[8px] text-[13px] font-medium bg-[#193259] hover:bg-[#991B36] text-white border border-white/15 transition cursor-pointer"
          >
            <span>⎋</span>
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col bg-[#FBF6F0]">
        <header className="sticky top-0 z-20 bg-[#FFFFFF] border-b border-[#E5E7EB] px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}
              className="px-2.5 py-1 rounded-[6px] text-[11px] font-semibold tracking-wide bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1] shrink-0"
            >
              {role} PORTAL
            </span>
            <span className="text-[13px] text-[#64748B] hidden sm:inline truncate">
              Your health story. One connected place.
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-[13px] text-[#475569]">
              {email}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
          {(title || subtitle) && (
            <div className="mb-6">
              {title && (
                <h1
                  style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}
                  className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#0F2342] leading-tight"
                >
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-sm text-[#475569] mt-1">
                  {subtitle}
                </p>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {profileModalOpen && canEditProfile && (
        <div className="fixed inset-0 z-50 bg-[#0F2342]/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-6 space-y-5 shadow-xl my-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-12 h-12 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                />
                <div>
                  <h2
                    style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}
                    className="text-lg font-semibold text-[#0F2342]"
                  >
                    Edit Profile &amp; Security
                  </h2>
                  <p className="text-xs font-medium text-[#B91C3C]">
                    Fixed ID: {fixedId} · {role}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="px-2.5 py-1 rounded-[8px] text-xs font-medium bg-[#F8F9FA] hover:bg-[#EEF2F6] text-[#0F2342] border border-[#E5E7EB] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setStatusMsg({ type: '', text: '' });
                  setModalTab('DETAILS');
                }}
                className={`px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium transition cursor-pointer ${
                  modalTab === 'DETAILS'
                    ? 'bg-[#B91C3C] text-white'
                    : 'bg-[#F8F9FA] text-[#1E293B] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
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
                className={`px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium transition cursor-pointer ${
                  modalTab === 'SECURITY'
                    ? 'bg-[#B91C3C] text-white'
                    : 'bg-[#F8F9FA] text-[#1E293B] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
                }`}
              >
                Change Password (Verified)
              </button>
            </div>

            {statusMsg.text && (
              <div
                className={`p-3 rounded-[8px] border text-[13px] ${
                  statusMsg.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-[#EEF2F6] border-[#CBD5E1] text-[#0F2342]'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {modalTab === 'DETAILS' ? (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-[13px] font-medium text-[#0F2342]">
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
                            ? 'border-[#B91C3C]'
                            : 'border-[#E5E7EB] opacity-80 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={pic}
                          alt="Preset avatar"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                    <label className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#F8F9FA] hover:bg-[#EEF2F6] text-[#0F2342] border border-[#E5E7EB] cursor-pointer">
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

                <div>
                  <label className="block text-[13px] font-medium text-[#64748B] mb-1">
                    {isDoctor ? 'Doctor / License ID (Fixed)' : 'MediTrack Health ID (Fixed)'}
                  </label>
                  <input
                    type="text"
                    value={fixedId}
                    disabled
                    className="w-full px-3 py-2 text-xs font-medium bg-[#F8F9FA] text-[#64748B] border border-[#E5E7EB] rounded-[8px] cursor-not-allowed"
                  />
                </div>

                {!isDoctor ? (
                  <>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Gender
                        </label>
                        <select
                          value={genderInput}
                          onChange={(e) => setGenderInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        >
                          <option value="">Select gender</option>
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={dobInput}
                          onChange={(e) => setDobInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                      />
                    </div>

                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                        Address
                      </label>
                      <input
                        type="text"
                        value={addressInput}
                        onChange={(e) => setAddressInput(e.target.value)}
                        placeholder="City, State"
                        className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-[13px] font-medium text-[#64748B] mb-1">
                        Registered Email (Fixed)
                      </label>
                      <input
                        type="email"
                        value={email}
                        disabled
                        className="w-full px-3 py-2 text-xs font-medium bg-[#F8F9FA] text-[#64748B] border border-[#E5E7EB] rounded-[8px] cursor-not-allowed"
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Gender
                        </label>
                        <select
                          value={genderInput}
                          onChange={(e) => setGenderInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        >
                          <option value="">Select gender</option>
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={dobInput}
                          onChange={(e) => setDobInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          City
                        </label>
                        <input
                          type="text"
                          value={cityInput}
                          onChange={(e) => setCityInput(e.target.value)}
                          placeholder="e.g., Pune"
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                          Specialty (Optional)
                        </label>
                        <input
                          type="text"
                          value={specialtyInput}
                          onChange={(e) => setSpecialtyInput(e.target.value)}
                          placeholder="e.g., Cardiology"
                          className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                        Hospital / Clinic Address
                      </label>
                      <input
                        type="text"
                        value={addressInput}
                        onChange={(e) => setAddressInput(e.target.value)}
                        placeholder="Hospital or clinic street address"
                        className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="px-4 py-2 rounded-[8px] text-[13px] font-medium border border-[#E5E7EB] bg-[#FFFFFF] text-[#1E293B] hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <p className="text-[13px] text-[#475569]">
                  Enter your current password to authenticate this change before setting a new password.
                </p>

                <div>
                  <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#0F2342] mb-1">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] rounded-[8px] focus:outline-none focus:border-[#0F2342]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="px-4 py-2 rounded-[8px] text-[13px] font-medium border border-[#E5E7EB] bg-[#FFFFFF] text-[#1E293B] hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Updating...' : 'Update Password'}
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
