import { useNavigate } from 'react-router-dom';

export default function Layout({ title, subtitle, children }) {
  const navigate = useNavigate();
  const role = (localStorage.getItem('role') || 'USER').replace('ROLE_', '');
  const email = localStorage.getItem('userEmail') || 'clinical.user@meditrack.org';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('userEmail');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Clinical Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-[#0F292E] text-teal-300 font-bold text-sm flex items-center justify-center">
              M+
            </div>
            <span className="font-semibold text-base tracking-tight text-slate-900">
              MediTrack
            </span>
            <span className="hidden sm:inline-block text-slate-300">|</span>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-medium bg-teal-50 text-teal-800 border border-teal-200">
              {role} PORTAL
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden md:block">
              <p className="text-xs font-medium text-slate-800">{email}</p>
              <p className="text-[11px] text-emerald-700 font-medium">
                ● Session Verified
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Page Header & Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 border-b border-slate-200 pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
          )}
        </div>
        {children}
      </main>
    </div>
  );
}