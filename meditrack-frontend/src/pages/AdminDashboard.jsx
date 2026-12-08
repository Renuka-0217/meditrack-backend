import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

const API = 'http://localhost:8081/api/admin';

const USER_AVATARS = [
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('approvals'); // approvals | directory | audits
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const fetchAdminData = async () => {
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const [usersRes, logsRes] = await Promise.all([
        fetch(`${API}/users`, { headers: authHeaders }),
        fetch(`${API}/audit-logs`, { headers: authHeaders }),
      ]);

      if (usersRes.status === 401 || usersRes.status === 403) {
        localStorage.clear();
        navigate('/login');
        return;
      }

      if (usersRes.ok) setUsers(await usersRes.json());
      if (logsRes.ok) setAuditLogs(await logsRes.json());
    } catch {
      setMessage({ type: 'error', text: 'Unable to sync governance telemetry on port 8081.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleStatusChange = async (userId, status) => {
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(
        `${API}/users/${userId}/status?status=${encodeURIComponent(status)}`,
        {
          method: 'PUT',
          headers: authHeaders,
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
      fetchAdminData();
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
    (log.action || log.eventType || '').toUpperCase().includes('EMERGENCY')
  );

  const filteredUsers =
    roleFilter === 'ALL' ? users : users.filter((u) => u.role === roleFilter);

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
      label: 'Audit Stream',
      icon: '◷',
      badge: auditLogs.length,
    },
  ];

  return (
    <Layout
      title="System Governance & Audit Analytics"
      subtitle="Hospital Compliance & Access Control · Review credentials, manage accounts, and inspect audit logs."
      navItems={sidebarNavItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <div className="space-y-8">
        {message.text && (
          <div
            className={`p-4 rounded-2xl border text-xs font-medium ${
              message.type === 'error'
                ? 'bg-rose-500/10 border-rose-400/30 text-rose-300'
                : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Top Bar + Analytical Telemetry Cards */}
        <section className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'approvals', label: `Approval Queue (${pendingUsers.length})` },
              { id: 'directory', label: `All Accounts (${users.length})` },
              { id: 'audits', label: `Audit Stream (${auditLogs.length})` },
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
                PENDING VERIFICATION
              </span>
              <p className="text-3xl font-extrabold text-white font-mono">
                {pendingUsers.length}
              </p>
              <p className="text-xs text-slate-400">
                Accounts awaiting license or identity review
              </p>
            </div>

            <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-5 space-y-2">
              <span className="font-mono text-[11px] text-cyan-300">
                ACTIVE PHYSICIANS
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
                BREAK-GLASS ALERTS
              </span>
              <p className="text-3xl font-extrabold text-white font-mono">
                {emergencyAudits.length}
              </p>
              <p className="text-xs text-slate-400">
                Emergency chart overrides logged
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-10 text-center font-mono text-xs text-slate-400">
            Synchronizing governance database...
          </div>
        ) : (
          <>
            {/* TAB 1: PENDING VERIFICATION QUEUE */}
            {activeTab === 'approvals' && (
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-white">
                  Pending Credential &amp; Account Approvals
                </h2>

                {pendingUsers.length === 0 ? (
                  <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center text-xs text-slate-400">
                    All physician and patient registrations have been reviewed.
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-white">
                    Registered Clinical &amp; Patient Accounts
                  </h2>

                  <div className="flex gap-2">
                    {['ALL', 'DOCTOR', 'PATIENT', 'ADMIN'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRoleFilter(r)}
                        className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-semibold cursor-pointer ${
                          roleFilter === r
                            ? 'bg-teal-400 text-slate-950'
                            : 'bg-[#0B1120] text-slate-300 border border-white/10'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B1120]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 font-mono text-[11px] text-slate-400 uppercase">
                        <th className="py-3.5 px-4">Name</th>
                        <th className="py-3.5 px-4">Role</th>
                        <th className="py-3.5 px-4">Identifier / Dept</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Governance</th>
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
                            {u.patientCode || u.specialization || 'System Admin'}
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
              </section>
            )}

            {/* TAB 3: IMMUTABLE AUDIT LOGS */}
            {activeTab === 'audits' && (
              <section className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Immutable Clinical Audit Trail
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every chart access grant, record update, and emergency break-glass override is recorded permanently.
                  </p>
                </div>

                {auditLogs.length === 0 ? (
                  <div className="bg-[#0B1120] border border-white/[0.08] rounded-2xl p-8 text-center text-xs text-slate-400">
                    No audit events logged yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {auditLogs.map((log) => {
                      const actionText = log.action || log.eventType || 'SYSTEM_EVENT';
                      const isEmergency = actionText.toUpperCase().includes('EMERGENCY');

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
                            <div className="flex items-center gap-2.5 font-mono text-xs">
                              <span
                                className={`font-bold ${
                                  isEmergency ? 'text-amber-300' : 'text-teal-300'
                                }`}
                              >
                                {actionText}
                              </span>
                              <span className="text-slate-500">· LOG-{log.id}</span>
                            </div>
                            <p className="text-xs text-slate-300">
                              {log.details || log.description || 'Authorized system operation'}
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