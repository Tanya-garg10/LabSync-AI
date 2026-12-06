import React, { useState } from 'react';
import { BellRing, Check, CheckCircle2, Shield, UserCheck, X, XCircle } from 'lucide-react';
import {
  Booking,
  Equipment,
  EquipmentStatus,
  EQUIPMENT_STATUSES,
  UserProfile,
  UserRole,
  WaitlistEntry,
} from '../types/lab';
import {
  adminUpdateUserRole,
  approveBookingAtomic,
  completeBooking,
  notifyWaitlistEntry,
  rejectBooking,
  updateEquipmentStatusByTech,
} from '../services/labService';

interface AdminConsoleViewProps {
  profile: UserProfile;
  users: UserProfile[];
  equipment: Equipment[];
  bookings: Booking[];
  waitlists: WaitlistEntry[];
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  profile,
  users,
  equipment,
  bookings,
  waitlists,
  onNotify,
}) => {
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingBookings = bookings.filter((b) => b.status === 'Pending');
  const approvedBookings = bookings.filter((b) => b.status === 'Approved');
  const activeWaitlists = waitlists.filter((w) => w.status === 'Waiting' || w.status === 'Notified');

  const handleApprove = async (bk: Booking) => {
    setBusyId(bk.id);
    try {
      await approveBookingAtomic(bk, profile.uid);
      onNotify(
        'success',
        'Booking Approved Atomically',
        `${bk.equipmentName} locked for ${bk.userName} on ${bk.date} (${bk.startTime}–${bk.endTime}).`
      );
    } catch (err) {
      onNotify('error', 'Approval Blocked', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      await rejectBooking(rejectTarget, profile.uid, rejectionReason);
      onNotify('info', 'Booking Rejected', `${rejectTarget.equipmentName} request declined.`);
      setRejectTarget(null);
      setRejectionReason('');
    } catch (err) {
      onNotify('error', 'Rejection Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (bk: Booking) => {
    setBusyId(bk.id);
    try {
      await completeBooking(bk, profile.uid);
      onNotify(
        'success',
        'Session Marked Completed',
        `Usage hours logged to ${bk.equipmentName}.`
      );
    } catch (err) {
      onNotify('error', 'Action Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleChange = async (user: UserProfile, role: UserRole, isActive: boolean) => {
    setBusyId(user.uid);
    try {
      await adminUpdateUserRole(user.uid, { role, isActive });
      onNotify('success', 'User Updated', `${user.displayName} is now ${role}.`);
    } catch (err) {
      onNotify('error', 'Update Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleEquipmentStatus = async (eq: Equipment, status: EquipmentStatus) => {
    setBusyId(eq.id);
    try {
      await updateEquipmentStatusByTech(eq.id, status);
      onNotify('info', 'Availability Updated', `${eq.name} set to ${status}.`);
    } catch (err) {
      onNotify('error', 'Status Update Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleNotifyWaitlist = async (entry: WaitlistEntry) => {
    setBusyId(entry.id);
    try {
      await notifyWaitlistEntry(entry);
      onNotify(
        'success',
        'Waitlist Notified',
        `${entry.userName} notified about open slot on ${entry.equipmentName}.`
      );
    } catch (err) {
      onNotify('error', 'Notification Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono text-[#6366F1] tracking-wide mb-1.5">
          Institutional Governance & RBAC
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB] flex items-center gap-3">
          <Shield className="w-7 h-7 text-[#84CC16]" />
          <span>Administrator Console</span>
        </h2>
        <p className="text-sm text-[#9CA3AF] mt-1">
          Approve or reject reservations with atomic slot locking, manage roles, and control instrument states.
        </p>
      </div>

      {/* Pending Booking Approvals Queue */}
      <section className="p-6 rounded-3xl glass-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#F9FAFB]">
            Pending Booking Approvals ({pendingBookings.length})
          </h3>
          <span className="text-xs text-[#9CA3AF]">
            Self-approval of your own bookings is restricted by policy
          </span>
        </div>

        {pendingBookings.length === 0 ? (
          <p className="text-xs text-[#9CA3AF] py-4">No pending reservation requests.</p>
        ) : (
          <div className="divide-y divide-white/6">
            {pendingBookings.map((bk) => {
              const isOwn = bk.userId === profile.uid;
              return (
                <div
                  key={bk.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#F9FAFB] text-sm">{bk.equipmentName}</span>
                      <span className="text-[#9CA3AF]/60">·</span>
                      <span className="text-[#84CC16] font-mono">
                        {bk.date} {bk.startTime}–{bk.endTime}
                      </span>
                      <span className="text-[#9CA3AF]/60">·</span>
                      <span className="text-[#9CA3AF]">Requested by {bk.userName}</span>
                    </div>
                    <p className="text-xs text-[#9CA3AF]">{bk.purpose}</p>
                    {isOwn && (
                      <p className="text-[11px] text-amber-400">
                        Your own booking — another administrator must review it.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isOwn || busyId === bk.id}
                      onClick={() => handleApprove(bk)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-40 text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={isOwn || busyId === bk.id}
                      onClick={() => setRejectTarget(bk)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0B101B] hover:bg-rose-950/50 disabled:opacity-40 border border-white/10 hover:border-rose-500/50 text-rose-300 text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Approved Sessions */}
      <section className="p-6 rounded-3xl glass-surface space-y-4">
        <h3 className="font-display text-base font-bold text-[#F9FAFB]">
          Approved Sessions Ready for Completion ({approvedBookings.length})
        </h3>
        {approvedBookings.length === 0 ? (
          <p className="text-xs text-[#9CA3AF] py-2">No active approved bookings.</p>
        ) : (
          <div className="divide-y divide-white/6">
            {approvedBookings.map((bk) => {
              const isOwn = bk.userId === profile.uid;
              return (
                <div
                  key={bk.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#F9FAFB]">{bk.equipmentName}</span>
                    <span className="text-[#9CA3AF] ml-2">
                      {bk.userName} · {bk.date} ({bk.startTime}–{bk.endTime})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isOwn || busyId === bk.id}
                    onClick={() => handleComplete(bk)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#6366F1]/20 hover:bg-[#6366F1] disabled:opacity-40 border border-[#6366F1]/40 text-[#F9FAFB] rounded-xl font-semibold cursor-pointer self-start sm:self-center"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Completed & Log Hours</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Equipment Availability Controls + Waitlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 p-6 rounded-3xl glass-surface space-y-4">
          <h3 className="font-display text-base font-bold text-[#F9FAFB]">
            Equipment Availability Controls
          </h3>
          <div className="divide-y divide-white/6">
            {equipment.map((eq) => (
              <div key={eq.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#F9FAFB] truncate">{eq.name}</p>
                  <p className="font-mono text-[#9CA3AF]">
                    {eq.equipmentCode} · {eq.location}
                  </p>
                </div>
                <select
                  disabled={busyId === eq.id}
                  value={eq.status}
                  onChange={(e) => handleEquipmentStatus(eq, e.target.value as EquipmentStatus)}
                  className="px-2.5 py-1.5 bg-[#0B101B] border border-white/10 rounded-xl text-xs text-[#F9FAFB]"
                >
                  {EQUIPMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 p-6 rounded-3xl glass-surface space-y-4">
          <h3 className="font-display text-base font-bold text-[#F9FAFB]">
            Waitlist Dispatch ({activeWaitlists.length})
          </h3>
          {activeWaitlists.length === 0 ? (
            <p className="text-xs text-[#9CA3AF] py-4">No active waitlist requests.</p>
          ) : (
            <div className="divide-y divide-white/6">
              {activeWaitlists.map((w) => (
                <div key={w.id} className="py-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#F9FAFB]">{w.equipmentName}</span>
                    <span className="font-mono text-[#84CC16]">{w.date}</span>
                  </div>
                  <p className="text-[#9CA3AF]">
                    {w.userName} · {w.preferredStartTime}–{w.preferredEndTime} ({w.status})
                  </p>
                  {w.status === 'Waiting' && (
                    <button
                      type="button"
                      disabled={busyId === w.id}
                      onClick={() => handleNotifyWaitlist(w)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#111827] font-bold rounded-xl cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>Notify Slot Available</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* User Management & Role Approvals */}
      <section className="p-6 rounded-3xl glass-surface space-y-4">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#84CC16]" />
          <h3 className="font-display text-base font-bold text-[#F9FAFB]">
            User Management & Role Access ({users.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/8 text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Email</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Requested</th>
                <th className="py-2.5 px-3">Assigned Role</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6 text-xs">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 px-3 font-semibold text-[#F9FAFB] whitespace-nowrap">
                    {u.displayName}
                    {u.isDemo && <span className="ml-2 text-[#9CA3AF] font-normal">(Demo)</span>}
                  </td>
                  <td className="py-3 px-3 text-[#9CA3AF] whitespace-nowrap">{u.email}</td>
                  <td className="py-3 px-3 text-[#9CA3AF]">{u.department}</td>
                  <td className="py-3 px-3 whitespace-nowrap font-mono">
                    <span
                      className={
                        u.requestedRole !== u.role ? 'text-amber-400 font-semibold' : 'text-[#9CA3AF]'
                      }
                    >
                      {u.requestedRole}
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <select
                      disabled={busyId === u.uid}
                      value={u.role}
                      onChange={(e) =>
                        handleRoleChange(u, e.target.value as UserRole, u.isActive)
                      }
                      className="px-2.5 py-1 bg-[#0B101B] border border-white/10 rounded-lg text-xs text-[#F9FAFB]"
                    >
                      <option value="researcher">researcher</option>
                      <option value="technician">technician</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={busyId === u.uid || u.uid === profile.uid}
                      onClick={() => handleRoleChange(u, u.role, !u.isActive)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-40 ${
                        u.isActive
                          ? 'border-[#84CC16]/45 text-[#84CC16] bg-[#84CC16]/10'
                          : 'border-rose-500/45 text-rose-400 bg-rose-950/30'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Suspended'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rejection Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-[#F9FAFB]">
                Reject Booking Request
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} className="space-y-4">
              <p className="text-xs text-[#9CA3AF]">
                Decline <span className="font-semibold text-[#F9FAFB]">{rejectTarget.userName}</span>'s
                request for <span className="font-semibold text-[#F9FAFB]">{rejectTarget.equipmentName}</span> on{' '}
                {rejectTarget.date}.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Rejection Reason (Required)
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  maxLength={300}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Provide reason (e.g. scheduled calibration overlap, safety clearance required)..."
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-3.5 py-2 bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === rejectTarget.id}
                  className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
