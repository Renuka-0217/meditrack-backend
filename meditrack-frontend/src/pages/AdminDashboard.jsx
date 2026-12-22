import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

const API = 'https://meditrack-backend-fee1.onrender.com/api/admin';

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
  const [activeTab, setActiveTab] = useState('approvals');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [accountSearch, setAccountSearch] = useState('');
  const [timeFilter, setTimeFilter] = useState('TODAY');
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
        text: 'Unable to connect to the server.',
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
            className={`p-4 rounded-[10px] border text-[13px] font-medium flex items-center justify-between gap-3 ${
              message.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#EEF2F6] border-[#CBD5E1] text-[#0F2342]'
            }`}
          >
            <span>{message.text}</span>
            <button
              type="button"
              onClick={() => setMessage({ type: '', text: '' })}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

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
                className={`px-4 py-2.5 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#B91C3C] text-white'
                    : 'bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                AWAITING APPROVAL
              </span>
              <p className="text-3xl font-semibold text-[#0F2342]">
                {pendingUsers.length}
              </p>
              <p className="text-xs text-[#64748B]">
                New accounts waiting for review
              </p>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F2342]">
                APPROVED DOCTORS
              </span>
              <p className="text-3xl font-semibold text-[#0F2342]">
                {approvedDoctors.length}
              </p>
              <div className="w-full h-1.5 rounded-full bg-[#EEF2F6] overflow-hidden">
                <div
                  className="h-full bg-[#0F2342] rounded-full"
                  style={{ width: `${doctorShare}%` }}
                />
              </div>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#B91C3C]">
                VERIFIED PATIENTS
              </span>
              <p className="text-3xl font-semibold text-[#0F2342]">
                {approvedPatients.length}
              </p>
              <div className="w-full h-1.5 rounded-full bg-[#EEF2F6] overflow-hidden">
                <div
                  className="h-full bg-[#B91C3C] rounded-full"
                  style={{ width: `${patientShare}%` }}
                />
              </div>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-5 shadow-sm space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                EMERGENCY ACCESS ALERTS
              </span>
              <p className="text-3xl font-semibold text-[#0F2342]">
                {emergencyAudits.length}
              </p>
              <p className="text-xs text-[#64748B]">
                Urgent record unlocks logged
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-10 text-center text-[13px] text-[#64748B]">
            Loading hospital records...
          </div>
        ) : (
          <>
            {activeTab === 'approvals' && (
              <section className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0F2342]">
                  Pending Doctor &amp; Patient Approvals
                </h2>

                {pendingUsers.length === 0 ? (
                  <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-8 text-center text-[13px] text-[#64748B]">
                    All doctor and patient registrations have been reviewed.
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-5">
                    {pendingUsers.map((u, idx) => (
                      <div
                        key={u.id}
                        className="bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#B91C3C]/50 rounded-[12px] p-5 shadow-sm flex flex-col justify-between space-y-4 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="px-2.5 py-0.5 rounded-[6px] font-semibold bg-[#FDECE8] text-[#B91C3C]">
                              {u.role}
                            </span>
                            <span className="font-medium text-amber-700">
                              STATUS: PENDING
                            </span>
                          </div>
                          <div className="flex items-center gap-3 pt-1">
                            <img
                              src={USER_AVATARS[(u.id || idx) % USER_AVATARS.length]}
                              alt={u.fullName}
                              className="w-10 h-10 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                            />
                            <div>
                              <h3 className="text-base font-semibold text-[#0F2342]">
                                {u.fullName}
                              </h3>
                              <p className="text-xs text-[#64748B]">{u.email}</p>
                            </div>
                          </div>
                          {u.licenseNumber && (
                            <p className="text-xs font-semibold text-[#B91C3C] pt-1">
                              License ID: {u.licenseNumber} · {u.specialization}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 pt-3 border-t border-[#E5E7EB]">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(u.id, 'APPROVED')}
                            className="flex-1 py-2 rounded-[8px] text-[13px] font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white transition-colors cursor-pointer"
                          >
                            Approve Account
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(u.id, 'SUSPENDED')}
                            className="px-4 py-2 rounded-[8px] text-[13px] font-medium bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 transition-colors cursor-pointer"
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

            {activeTab === 'directory' && (
              <section className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#0F2342]">
                      Registered Doctor &amp; Patient Accounts
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Showing {filteredUsers.length} of {users.length} registered accounts.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative min-w-[230px] sm:min-w-[270px]">
                      <input
                        type="text"
                        value={accountSearch}
                        onChange={(e) => setAccountSearch(e.target.value)}
                        placeholder="Search doctor or account by name..."
                        aria-label="Search doctor or account by name"
                        className="w-full pl-3.5 pr-8 py-1.5 rounded-[8px] text-[13px] bg-[#FFFFFF] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] focus:outline-none focus:border-[#0F2342]"
                      />
                      {accountSearch && (
                        <button
                          type="button"
                          onClick={() => setAccountSearch('')}
                          title="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] hover:text-[#0F2342] cursor-pointer"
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
                          className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer transition-colors ${
                            roleFilter === r
                              ? 'bg-[#0F2342] text-white'
                              : 'bg-[#FFFFFF] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-8 text-center space-y-3">
                    <p className="text-[13px] text-[#64748B]">
                      No matching doctor or account found for &ldquo;{accountSearch}&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountSearch('');
                        setRoleFilter('ALL');
                      }}
                      className="px-4 py-1.5 rounded-[8px] text-xs font-medium bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1] hover:bg-[#E2E8F0] cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-[12px] border border-[#E5E7EB] bg-[#FFFFFF] shadow-sm">
                    <table className="w-full text-left border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E5E7EB] bg-[#F8F9FA] text-[11px] font-semibold text-[#0F2342] uppercase tracking-wider">
                          <th className="py-3.5 px-4">Name</th>
                          <th className="py-3.5 px-4">Role</th>
                          <th className="py-3.5 px-4">ID / Department</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4 text-right">Account Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {filteredUsers.map((u, idx) => (
                          <tr key={u.id} className="hover:bg-[#FBF6F0]">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={USER_AVATARS[(u.id || idx) % USER_AVATARS.length]}
                                  alt={u.fullName}
                                  className="w-8 h-8 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                                />
                                <div>
                                  <p className="font-semibold text-[#0F2342]">{u.fullName}</p>
                                  <p className="text-xs text-[#64748B]">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs font-semibold text-[#B91C3C]">
                              {u.role}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#1E293B]">
                              {u.patientCode || u.specialization || 'Hospital Admin'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                  u.status === 'APPROVED'
                                    ? 'bg-[#EEF2F6] text-[#0F2342]'
                                    : u.status === 'PENDING'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-rose-50 text-rose-800 border border-rose-200'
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
                                  className="px-3 py-1 rounded-[8px] text-xs font-medium bg-[#FBF6F0] hover:bg-[#B91C3C] text-[#0F2342] hover:text-white border border-[#E5E7EB] transition-colors cursor-pointer"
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

            {activeTab === 'audits' && (
              <section className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-4 sm:p-5 shadow-sm">
                  <div>
                    <h2 className="text-lg font-semibold text-[#0F2342]">
                      Hospital Activity History
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Showing {filteredLogs.length} of {auditLogs.length} recorded events. Choose a period or date on the right.
                    </p>
                  </div>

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
                        className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                          timeFilter === opt.id
                            ? 'bg-[#B91C3C] text-white'
                            : 'bg-[#FBF6F0] text-[#0F2342] border border-[#E5E7EB] hover:bg-[#EEF2F6]'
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
                      className={`px-3 py-1.5 rounded-[8px] text-xs bg-[#FFFFFF] border transition-colors cursor-pointer ${
                        timeFilter === 'DATE'
                          ? 'border-[#B91C3C] text-[#0F2342] font-medium'
                          : 'border-[#E5E7EB] text-[#1E293B]'
                      }`}
                    />
                  </div>
                </div>

                {filteredLogs.length === 0 ? (
                  <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-[12px] p-8 text-center space-y-3">
                    <p className="text-[13px] text-[#64748B]">
                      No activity recorded for this selected time or date.
                    </p>
                    {timeFilter !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setTimeFilter('ALL')}
                        className="px-4 py-1.5 rounded-[8px] text-xs font-medium bg-[#EEF2F6] text-[#0F2342] border border-[#CBD5E1] hover:bg-[#E2E8F0] cursor-pointer"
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
                          className={`rounded-[10px] p-4 border flex flex-wrap items-center justify-between gap-3 ${
                            isEmergency
                              ? 'bg-amber-50 border-amber-200'
                              : 'bg-[#FFFFFF] border-[#E5E7EB]'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`text-xs font-semibold ${
                                  isEmergency ? 'text-amber-800' : 'text-[#0F2342]'
                                }`}
                              >
                                {friendlyAction}
                              </span>
                              <span className="text-[11px] text-[#64748B]">
                                · #{log.id}
                              </span>
                            </div>
                            <p className="text-xs text-[#475569]">
                              {log.details || log.description || 'Recorded hospital activity'}
                            </p>
                          </div>

                          <div className="text-right text-[11px] text-[#64748B]">
                            <p className="font-semibold text-[#0F2342]">
                              {log.actorEmail || log.performedBy || 'System'}
                            </p>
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
