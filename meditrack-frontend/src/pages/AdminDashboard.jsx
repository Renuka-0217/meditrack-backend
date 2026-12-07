import { useEffect, useState } from 'react';
import api from '../api/axios';
import Layout from '../components/Layout';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('USERS');
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [logFilter, setLogFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
    fetchAuditLogs();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/users');
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch {
      try {
        const res = await api.get('/admin/pending');
        setUsers(Array.isArray(res.data) ? res.data : []);
      } catch {
        setError('Unable to fetch user directory from Admin API.');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await api.get('/admin/audit-logs');
      setAuditLogs(Array.isArray(res.data) ? res.data : []);
    } catch {
      // Silent if endpoint is empty or not exposed yet
    }
  };

  const updateUserStatus = async (userId, targetStatus) => {
    setMessage('');
    setError('');
    const adminEmail = localStorage.getItem('userEmail') || 'admin@meditrack.com';

    try {
      await api.put(
        `/admin/users/${userId}/status`,
        null,
        {
          params: { status: targetStatus },
          headers: { 'X-User-Email': adminEmail },
        }
      );
      setMessage(`User ID #${userId} status updated to ${targetStatus}.`);
      fetchUsers();
      fetchAuditLogs();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          `Failed to update user status to ${targetStatus}.`
      );
    }
  };

  const normalizeRole = (role = '') => role.replace('ROLE_', '').toUpperCase();
  const normalizeStatus = (u) =>
    (u.accountStatus || u.status || 'PENDING').toUpperCase();

  const filteredUsers = users.filter((u) => {
    const r = normalizeRole(u.role);
    const s = normalizeStatus(u);
    const displayName = u.fullName || u.name || '';
    const matchesRole = roleFilter === 'ALL' || r === roleFilter;
    const matchesStatus = statusFilter === 'ALL' || s === statusFilter;
    const matchesSearch =
      !search ||
      displayName.toLowerCase().includes(search.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(search.toLowerCase());
    return matchesRole && matchesStatus && matchesSearch;
  });

  const filteredLogs = auditLogs.filter((log) => {
    if (logFilter === 'ALL') return true;
    if (logFilter === 'EMERGENCY') {
      return (log.action || '').toUpperCase().includes('EMERGENCY');
    }
    return true;
  });

  const pendingCount = users.filter((u) => normalizeStatus(u) === 'PENDING').length;
  const doctorCount = users.filter((u) => normalizeRole(u.role) === 'DOCTOR').length;
  const patientCount = users.filter((u) => normalizeRole(u.role) === 'PATIENT').length;

  const getStatusBadge = (status) => {
    if (status === 'APPROVED' || status === 'ACTIVE') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    if (status === 'SUSPENDED' || status === 'REJECTED') {
      return 'bg-rose-50 text-rose-800 border-rose-200';
    }
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  return (
    <Layout
      title="System Governance & Credential Verification"
      subtitle="Verify physician credentials, approve clinical registrations, and audit portal access."
    >
      {/* Governance KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Total Accounts</p>
          <p className="text-2xl font-mono font-semibold text-slate-900 mt-1">
            {users.length}
          </p>
        </div>
        <div className="bg-white border border-amber-200 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-800">Pending Verification</p>
          <p className="text-2xl font-mono font-semibold text-amber-900 mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Registered Physicians</p>
          <p className="text-2xl font-mono font-semibold text-teal-800 mt-1">
            {doctorCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Registered Patients</p>
          <p className="text-2xl font-mono font-semibold text-slate-900 mt-1">
            {patientCount}
          </p>
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200 pb-4">
        {[
          { id: 'USERS', label: `User Directory (${users.length})` },
          { id: 'AUDIT', label: `Security Audit Logs (${auditLogs.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setError('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#0F292E] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center justify-between">
          <span>{message}</span>
          <button
            onClick={() => setMessage('')}
            className="text-xs font-semibold underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* TAB 1: USER DIRECTORY */}
      {activeTab === 'USERS' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'DOCTOR', 'PATIENT'].map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    roleFilter === r
                      ? 'bg-[#0F292E] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {r === 'ALL' ? 'All Roles' : `${r}S`}
                </button>
              ))}

              <span className="text-slate-300 mx-1">|</span>

              {['ALL', 'PENDING', 'APPROVED'].map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                    statusFilter === s
                      ? 'bg-teal-50 text-teal-900 border-teal-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="w-full sm:w-64 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <button
                onClick={fetchUsers}
                className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Refresh
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Loading directory records...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No user accounts match the current filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-6">User ID</th>
                    <th className="py-3 px-6">Identity & Email</th>
                    <th className="py-3 px-6">Role</th>
                    <th className="py-3 px-6">Account Status</th>
                    <th className="py-3 px-6 text-right">Governance Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredUsers.map((u) => {
                    const role = normalizeRole(u.role);
                    const status = normalizeStatus(u);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-6 font-mono text-xs text-slate-500">
                          USR-{u.id}
                        </td>
                        <td className="py-3.5 px-6">
                          <p className="font-medium text-slate-900">
                            {u.fullName || u.name || 'Clinical User'}
                          </p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className="py-3.5 px-6">
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {role}
                          </span>
                        </td>
                        <td className="py-3.5 px-6">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-mono font-medium border ${getStatusBadge(
                              status
                            )}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right space-x-2">
                          {status !== 'APPROVED' && (
                            <button
                              onClick={() => updateUserStatus(u.id, 'APPROVED')}
                              className="px-3 py-1 rounded-md text-xs font-medium bg-[#0F766E] text-white hover:bg-[#115E59] cursor-pointer"
                            >
                              Approve Access
                            </button>
                          )}
                          {role !== 'ADMIN' && status !== 'SUSPENDED' && (
                            <button
                              onClick={() => updateUserStatus(u.id, 'SUSPENDED')}
                              className="px-2.5 py-1 rounded-md text-xs font-medium border border-slate-300 text-slate-600 hover:text-rose-700 hover:border-rose-200 cursor-pointer"
                            >
                              Suspend
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SECURITY AUDIT LOGS */}
      {activeTab === 'AUDIT' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {[
                { id: 'ALL', label: 'All Events' },
                { id: 'EMERGENCY', label: 'Break-Glass Emergency Only' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setLogFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    logFilter === f.id
                      ? 'bg-[#0F292E] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              onClick={fetchAuditLogs}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Refresh Logs
            </button>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No audit log entries found for this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-6">Log ID</th>
                    <th className="py-3 px-6">Action</th>
                    <th className="py-3 px-6">Actor</th>
                    <th className="py-3 px-6">Details</th>
                    <th className="py-3 px-6">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredLogs.map((log) => {
                    const isEmergency = (log.action || '').toUpperCase().includes('EMERGENCY');
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-6 font-mono text-xs text-slate-400">
                          LOG-{log.id}
                        </td>
                        <td className="py-3 px-6">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-[11px] font-mono font-medium border ${
                              isEmergency
                                ? 'bg-orange-50 text-orange-900 border-orange-300'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-6 font-mono text-xs text-slate-700">
                          {log.actorEmail || log.performedBy || 'System'}
                        </td>
                        <td className="py-3 px-6 text-xs text-slate-600 max-w-md">
                          {log.details || log.description || '—'}
                        </td>
                        <td className="py-3 px-6 font-mono text-xs text-slate-400">
                          {log.timestamp?.replace('T', ' ').slice(0, 19) || 'Recent'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}