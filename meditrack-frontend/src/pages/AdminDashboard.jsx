import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

const API = 'https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:8081/api/admin';

const USER_AVATARS = [
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
];

const formatFriendlyEvent = (rawAction = '') => {
  const clean = String(rawAction).toUpperCase();
  if (clean.includes('EMERGENCY')) return 'Emergency Record Access';
  if (clean.includes('LOGIN')) return 'Account Sign-In';
  if (clean.includes('REGISTER')) return 'New Account Registration';
  if (clean.includes('APPROVED')) return 'Account Approved';
  if (clean.includes('SUSPENDED')) return 'Account Suspended';
  if (clean.includes('STATUS')) return 'Account Status Updated';
  return String(rawAction)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const getLocalDateKey = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const extractLocalDateKey = (rawDate) => {
  if (!rawDate) return '';
  const str = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';
  return getLocalDateKey(parsed);
};

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('approvals'); // approvals | directory | audits
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [accountSearch, setAccountSearch] = useState('');
  const [timeFilter, setTimeFilter] = useState('TODAY'); // TODAY | YESTERDAY | WEEK | ALL | DATE
  const [customDate, setCustomDate] = useState(() => getLocalDateKey(new Date()));
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchAdminData = useCallback(async () => {
    const currentToken = localStorage.getItem('token');
    if (!currentToken) {
      navigate('/login');
      return;
    }

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${currentToken}`,
    };

    try {
      const [usersRes, logsRes] = await Promise.all([
        fetch(`${API}/users`, { headers }),
        fetch(`${API}/audit-logs`, { headers }),
      ]);

      if (usersRes.status === 401 || usersRes.status === 403) {
        localStorage.clear();
        navigate('/login');
        return;
      }

      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsers(Array.isArray(usersData) ? usersData : []);
      }

      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setAuditLogs(Array.isArray(logsData) ? logsData : []);
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Unable to connect to the server on port 8081.',
      });
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  const handleStatusChange = async (userId, status) => {
    const currentToken = localStorage.getItem('token');
    if (!currentToken) {
      navigate('/login');
      return;
    }

    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(
        `${API}/users/${userId}/status?status=${encodeURIComponent(status)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentToken}`,
          },
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to update account status');
      }

      setMessage({
        type: 'success',
        text: data.message || `User #${userId} status updated to ${status}.`,
      });
      await fetchAdminData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const pendingUsers = users.filter((u) => u.status === 'PENDING');
  const approvedDoctors = users.filter(
    (u) => u.role === 'DOCTOR' && u.status === 'APPROVED'
  );
  const approvedPatients = users.filter(
    (u) => u.role === 'PATIENT' && u.status === 'APPROVED'
  );
  const emergencyAudits = auditLogs.filter((log) =>
    String(log.action || log.eventType || '')
      .toUpperCase()
      .includes('EMERGENCY')
  );

  const normalizedQuery = accountSearch.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    if (!matchesRole) return false;
    if (!normalizedQuery) return true;

    const haystack = [
      u.fullName,
      u.email,
      u.specialization,
      u.licenseNumber,
      u.patientCode,
      u.role,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });

  const now = new Date();
  const todayKey = getLocalDateKey(now);

  const yesterdayObj = new Date(now);
  yesterdayObj.setDate(now.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterdayObj);

  const weekStartObj = new Date(now);
  weekStartObj.setDate(now.getDate() - 7);
  const weekStartKey = getLocalDateKey(weekStartObj);

  const filteredLogs = auditLogs.filter((log) => {
    if (timeFilter === 'ALL') return true;
    const rawDate = log.timestamp || log.createdAt;
    const logKey = extractLocalDateKey(rawDate);

    if (!logKey) return timeFilter === 'TODAY';

    if (timeFilter === 'TODAY') return logKey === todayKey;
    if (timeFilter === 'YESTERDAY') return logKey === yesterdayKey;
    if (timeFilter === 'WEEK') return logKey >= weekStartKey && logKey <= todayKey;
    if (timeFilter === 'DATE') return customDate ? logKey === customDate : true;
    return true;
  });

  const totalAccounts = users.length || 1;
  const doctorShare = Math.round((approvedDoctors.length / totalAccounts) * 100);
  const patientShare = Math.round((approvedPatients.length / totalAccounts) * 100);

  const sidebarNavItems = [
    {
      id: 'approvals',
      label: 'Approval Queue',
      icon: '✓',
      badge: pendingUsers.length,
    },
    {
      id: 'directory',
      label: 'All Accounts',
      icon: '◈',
      badge: users.length,
    },
    {
      id: 'audits',
      label: 'Activity Log',
      icon: '◷',
      badge: auditLogs.length,
    },
  ];

  return (
    <Layout
      title="Hospital Management & Activity Log"
      subtitle="Review doctor credentials, approve new registrations, and check daily hospital activity."
      navItems={sidebarNavItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <div className="space-y-8">
        {message.text && (
          <div
            className={`p-4 rounded-2xl border text-xs font-medium flex items-center justify-between gap-3 ${
              message.type === 'error'
                ? 'bg-rose-500/10 border-rose-400/30 text-rose-300'
                : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
            }`}
          >
            <span>{message.text}</span>
            <button
              type="button"
              onClick={() => setMessage({ type: '', text: '' })}
              className="text-[11px] underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Tabs + Summary Cards */}
        <section className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'approvals', label: `Approval Queue (${pendingUsers.length})` },
              { id: 'directory', label: `All Accounts (${users.length})` },
              { id: 'audits', label: `Activity Log (${auditLogs.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/15'
                    : 'bg-[#0B1120] text-slate-300 border border-white/10 hover:border-teal-400/40'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 space-y-2">
              <span className="font-mono text-[11px] text-amber-300">
                AWAITING APPROVAL
              </span>
              <p className="text-3xl font-extrabold text-white font-mono">
                {pendingUsers.length}
              </p>
              <p className="text-xs text-slate-400">
                New accounts waiting for review
              </p>
            </div>

            <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 space-y-2">
              <span className="font-mono text-[11px] text-cyan-300">
                APPROVED DOCTORS
              </span>
              <p className="text-3xl font-extrabold text-white font-mono">
                {approvedDoctors.length}
              </p>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${doctorShare}%` }}
                />
              </div>
            </div>

            <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 space-y-2">
              <span className="font-mono text-[11px] text-teal-300">
                VERIFIED PATIENTS
              </span>
              <p className="text-3xl font-extrabold text-white font-mono">
                {approvedPatients.length}
              </p>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-teal-400 rounded-full"
                  style={{ width: `${patientShare}%` }}
                />
              </div>
            </div>

            <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 space-y-2">
              <span className="font-mono text-[11px] text-rose-300">
                EMERGENCY ACCESS ALERTS
              </span>
              <p className="text-3xl font-extrabold text-white font-mono">
                {emergencyAudits.length}
              </p>
              <p className="text-xs text-slate-400">
                Urgent record unlocks logged
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-10 text-center font-mono text-xs text-slate-400">
            Loading hospital records...
          </div>
        ) : (
          <>
            {/* TAB 1: PENDING APPROVAL QUEUE */}
            {activeTab === 'approvals' && (
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-white">
                  Pending Doctor &amp; Patient Approvals
                </h2>

                {pendingUsers.length === 0 ? (
                  <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center text-xs text-slate-400">
                    All doctor and patient registrations have been reviewed.
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-5">
                    {pendingUsers.map((u, idx) => (
                      <div
                        key={u.id}
                        className="bg-[#0B1120] border border-white/[0.08] hover:border-teal-400/30 rounded-2xl p-5 flex flex-col justify-between space-y-4 transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span
                              className={`px-2.5 py-0.5 rounded font-bold ${
                                u.role === 'DOCTOR'
                                  ? 'bg-cyan-500/15 text-cyan-300'
                                  : 'bg-teal-500/15 text-teal-300'
                              }`}
                            >
                              {u.role}
                            </span>
                            <span className="text-amber-300">STATUS: PENDING</span>
                          </div>
                          <div className="flex items-center gap-3 pt-1">
                            <img
                              src={USER_AVATARS[(u.id || idx) % USER_AVATARS.length]}
                              alt={u.fullName}
                              className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-400/30 shrink-0"
                            />
                            <div>
                              <h3 className="text-base font-bold text-white">
                                {u.fullName}
                              </h3>
                              <p className="text-xs text-slate-400">{u.email}</p>
                            </div>
                          </div>
                          {u.licenseNumber && (
                            <p className="font-mono text-xs text-teal-300 pt-1">
                              License ID: {u.licenseNumber} · {u.specialization}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 pt-3 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(u.id, 'APPROVED')}
                            className="flex-1 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 transition-all cursor-pointer"
                          >
                            Approve Account
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(u.id, 'SUSPENDED')}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/30 hover:bg-rose-500/25 transition-all cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: COMPLETE USER DIRECTORY */}
            {activeTab === 'directory' && (
              <section className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Registered Doctor &amp; Patient Accounts
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Showing {filteredUsers.length} of {users.length} registered accounts.
                    </p>
                  </div>

                  {/* Upper-Right Search Input + Role Filter Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative min-w-[230px] sm:min-w-[270px]">
                      <input
                        type="text"
                        value={accountSearch}
                        onChange={(e) => setAccountSearch(e.target.value)}
                        placeholder="Search doctor or account by name..."
                        aria-label="Search doctor or account by name"
                        className="w-full pl-3.5 pr-8 py-1.5 rounded-xl text-xs bg-[#0B1120] text-white placeholder-slate-500 border border-white/15 focus:outline-none focus:border-teal-400"
                      />
                      {accountSearch && (
                        <button
                          type="button"
                          onClick={() => setAccountSearch('')}
                          title="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    <div className="flex gap-1.5">
                      {['ALL', 'DOCTOR', 'PATIENT', 'ADMIN'].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRoleFilter(r)}
                          className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-semibold cursor-pointer ${
                            roleFilter === r
                              ? 'bg-teal-400 text-slate-950'
                              : 'bg-[#0B1120] text-slate-300 border border-white/10 hover:border-teal-400/40'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
                    <p className="text-xs text-slate-400">
                      No matching doctor or account found for &ldquo;{accountSearch}&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountSearch('');
                        setRoleFilter('ALL');
                      }}
                      className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-teal-400/15 text-teal-300 border border-teal-400/30 hover:bg-teal-400/25 cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B1120]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 font-mono text-[11px] text-slate-400 uppercase">
                          <th className="py-3.5 px-4">Name</th>
                          <th className="py-3.5 px-4">Role</th>
                          <th className="py-3.5 px-4">ID / Department</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4 text-right">Account Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filteredUsers.map((u, idx) => (
                          <tr key={u.id} className="hover:bg-white/[0.02]">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={USER_AVATARS[(u.id || idx) % USER_AVATARS.length]}
                                  alt={u.fullName}
                                  className="w-8 h-8 rounded-full object-cover ring-1 ring-white/15 shrink-0"
                                />
                                <div>
                                  <p className="font-semibold text-white">{u.fullName}</p>
                                  <p className="text-[11px] text-slate-400">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[11px] text-cyan-300">
                              {u.role}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[11px] text-slate-300">
                              {u.patientCode || u.specialization || 'Hospital Admin'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                  u.status === 'APPROVED'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : u.status === 'PENDING'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-rose-500/15 text-rose-300'
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {u.role !== 'ADMIN' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStatusChange(
                                      u.id,
                                      u.status === 'APPROVED' ? 'SUSPENDED' : 'APPROVED'
                                    )
                                  }
                                  className="px-3 py-1 rounded-lg font-mono text-[11px] bg-white/[0.06] hover:bg-teal-400 text-slate-200 hover:text-slate-950 transition-all cursor-pointer"
                                >
                                  {u.status === 'APPROVED' ? 'Suspend' : 'Approve'}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: HOSPITAL ACTIVITY HISTORY WITH UPPER-RIGHT DATE & PERIOD SORTING */}
            {activeTab === 'audits' && (
              <section className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0B1120] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Hospital Activity History
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Showing {filteredLogs.length} of {auditLogs.length} recorded events. Choose a period or date on the right.
                    </p>
                  </div>

                  {/* Upper-Right Time & Date Filter Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {[
                      { id: 'TODAY', label: 'Today' },
                      { id: 'YESTERDAY', label: 'Yesterday' },
                      { id: 'WEEK', label: 'Last 7 Days' },
                      { id: 'ALL', label: 'All History' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTimeFilter(opt.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          timeFilter === opt.id
                            ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow'
                            : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-teal-400/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}

                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => {
                        setCustomDate(e.target.value);
                        setTimeFilter('DATE');
                      }}
                      title="Filter by specific date"
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono bg-[#070B14] text-white border transition cursor-pointer ${
                        timeFilter === 'DATE'
                          ? 'border-cyan-400 text-cyan-200'
                          : 'border-white/15 text-slate-300'
                      }`}
                    />
                  </div>
                </div>

                {filteredLogs.length === 0 ? (
                  <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
                    <p className="text-xs text-slate-400">
                      No activity recorded for this selected time or date.
                    </p>
                    {timeFilter !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setTimeFilter('ALL')}
                        className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-teal-400/15 text-teal-300 border border-teal-400/30 hover:bg-teal-400/25 cursor-pointer"
                      >
                        View All History
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredLogs.map((log) => {
                      const rawAction = log.action || log.eventType || 'SYSTEM_EVENT';
                      const friendlyAction = formatFriendlyEvent(rawAction);
                      const isEmergency = String(rawAction).toUpperCase().includes('EMERGENCY');

                      return (
                        <div
                          key={log.id}
                          className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
                            isEmergency
                              ? 'bg-amber-500/10 border-amber-400/40'
                              : 'bg-[#0B1120] border-white/10'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`text-xs font-bold ${
                                  isEmergency ? 'text-amber-300' : 'text-teal-300'
                                }`}
                              >
                                {friendlyAction}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">
                                · #{log.id}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300">
                              {log.details || log.description || 'Recorded hospital activity'}
                            </p>
                          </div>

                          <div className="text-right font-mono text-[11px] text-slate-400">
                            <p>{log.actorEmail || log.performedBy || 'System'}</p>
                            <p>
                              {log.timestamp || log.createdAt
                                ? new Date(log.timestamp || log.createdAt).toLocaleString()
                                : 'Recorded'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}