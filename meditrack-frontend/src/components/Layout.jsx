import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';

export function MediTrackLogo({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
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
  const email = localStorage.getItem('email') || 'clinical.user@meditrack.org';
  const displayName =
    localStorage.getItem('fullName') ||
    email.split('@')[0]?.replace(/[._]/g, ' ') ||
    'MediTrack User';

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
        <div className="p-4 space-y-6">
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
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"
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
    </div>
  );
}