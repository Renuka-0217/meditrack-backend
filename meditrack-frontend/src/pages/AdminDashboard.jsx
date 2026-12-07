import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API = 'http://localhost:8081/api/admin';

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
      const res = await fetch(`${API}/users/${userId}/status`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ status }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to update account status');

      setMessage({
        type: 'success',
        text: `User #${userId} status updated to ${status}.`,
      });
      fetchAdminData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  // Governance Telemetry Calculations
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

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 relative overflow-x-hidden selection:bg-violet-400 selection:text-slate-950">
      {/* Ambient Glow */}
      <div className="pointer-events-none absolute -top-32 -left-32 w-[460px] h-[460px] rounded-full bg-violet-500/14 blur-[130px]" />
      <div className="pointer-events-none absolute top-1/3 -right-32 w-[420px] h-[420px] rounded-full bg-teal-500/12 blur-[130px]" />

      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#070B14]/85 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-400 to-teal-300 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center">
                MT
              </div>
              <span className="font-bold text-white text-base">MediTrack</span>
            </Link>
            <span className="hidden sm:inline-block font-mono text-[11px] px-2.5 py-0.5 rounded-md bg-violet-500/15 text-violet-300 border border-violet-400/25">
              GOVERNANCE CONSOLE
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline font-mono text-xs text-slate-400">
              {localStorage.getItem('email')}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/30 hover:bg-rose-500/25 transition-all cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-6 py-8 space-y-8">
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

        {/* Top Title + Analytics Overview */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-violet-300 uppercase tracking-wider">
                Hospital Compliance &amp; Access Control
              </span>
              <h1 className="text-3xl font-extrabold text-white mt-1">
                System Governance &amp; Audit Analytics
              </h1>
            </div>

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
                      ? 'bg-violet-400 text-slate-950 shadow-lg shadow-violet-500/20'
                      : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:border-violet-400/40'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Analytical Telemetry Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="glass-tile rounded-2xl p-5 space-y-2">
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

            <div className="glass-tile rounded-2xl p-5 space-y-2">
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

            <div className="glass-tile rounded-2xl p-5 space-y-2">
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

            <div className="glass-tile rounded-2xl p-5 space-y-2">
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
          <div className="glass-tile rounded-2xl p-10 text-center font-mono text-xs text-slate-400">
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
                  <div className="glass-tile rounded-2xl p-8 text-center text-xs text-slate-400">
                    All physician and patient registrations have been reviewed.
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-5">
                    {pendingUsers.map((u) => (
                      <div
                        key={u.id}
                        className="glass-tile rounded-2xl p-5 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-1.5">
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
                          <h3 className="text-base font-bold text-white pt-1">
                            {u.fullName}
                          </h3>
                          <p className="text-xs text-slate-400">{u.email}</p>
                          {u.licenseNumber && (
                            <p className="font-mono text-xs text-violet-300 pt-1">
                              License ID: {u.licenseNumber} · {u.specialization}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 pt-3 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(u.id, 'APPROVED')}
                            className="flex-1 py-2 rounded-xl text-xs font-bold bg-emerald-400 text-slate-950 hover:brightness-110 transition-all cursor-pointer"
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
                            ? 'bg-violet-400 text-slate-950'
                            : 'bg-white/[0.04] text-slate-300 border border-white/10'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/60">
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
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-white">{u.fullName}</p>
                            <p className="text-[11px] text-slate-400">{u.email}</p>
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
                                className="px-3 py-1 rounded-lg font-mono text-[11px] bg-white/[0.06] hover:bg-violet-400 text-slate-200 hover:text-slate-950 transition-all cursor-pointer"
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
                  <div className="glass-tile rounded-2xl p-8 text-center text-xs text-slate-400">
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
                              : 'bg-slate-900/65 border-white/10'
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
      </main>
    </div>
  );
}