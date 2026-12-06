import React, { useMemo, useState } from 'react';
import { CalendarX2, Clock, Plus, XCircle } from 'lucide-react';
import {
  Booking,
  BOOKING_STATUSES,
  UserProfile,
  UserRole,
  WaitlistEntry,
} from '../types/lab';
import { cancelBookingAtomic, cancelWaitlistEntry } from '../services/labService';
import { MagneticButton } from './MotionPrimitives';

interface MyBookingsViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  bookings: Booking[];
  waitlists: WaitlistEntry[];
  onNewBooking: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export const MyBookingsView: React.FC<MyBookingsViewProps> = ({
  profile,
  effectiveRole,
  bookings,
  waitlists,
  onNewBooking,
  onNotify,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [scope, setScope] = useState<'mine' | 'all'>(
    effectiveRole === 'admin' ? 'all' : 'mine'
  );
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const visibleBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (scope === 'mine' && b.userId !== profile.uid) return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      return true;
    });
  }, [bookings, scope, statusFilter, profile.uid]);

  const myWaitlists = useMemo(
    () =>
      waitlists.filter(
        (w) => (effectiveRole === 'admin' || w.userId === profile.uid) && w.status !== 'Cancelled'
      ),
    [waitlists, effectiveRole, profile.uid]
  );

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    try {
      await cancelBookingAtomic(cancelTarget, profile.uid, profile.role === 'admin');
      onNotify(
        'info',
        'Reservation Cancelled',
        `${cancelTarget.equipmentName} on ${cancelTarget.date} has been released.`
      );
      setCancelTarget(null);
    } catch (err) {
      onNotify('error', 'Cancellation Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelWaitlist = async (entry: WaitlistEntry) => {
    setBusyId(entry.id);
    try {
      await cancelWaitlistEntry(entry.id);
      onNotify('info', 'Removed from Waitlist', `${entry.equipmentName} (${entry.date})`);
    } catch (err) {
      onNotify('error', 'Waitlist Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#84CC16] tracking-wide mb-1.5">
            Schedule & Queue Management
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB]">
            Reservations & Smart Waitlist
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Monitor booking approvals, release locked slots atomically, and track waitlist openings.
          </p>
        </div>

        <MagneticButton
          type="button"
          onClick={onNewBooking}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl transition-colors cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>New Booking</span>
        </MagneticButton>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 glass-surface rounded-xl">
          <button
            type="button"
            onClick={() => setScope('mine')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              scope === 'mine'
                ? 'bg-[#84CC16] text-[#111827]'
                : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
            }`}
          >
            My Reservations
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              scope === 'all'
                ? 'bg-[#84CC16] text-[#111827]'
                : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
            }`}
          >
            All Lab Bookings
          </button>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 glass-surface rounded-xl text-xs text-[#F9FAFB] focus:outline-none focus:border-[#84CC16]/60"
        >
          <option value="ALL">All Statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Bookings Table */}
      <div className="rounded-3xl glass-surface overflow-hidden">
        {visibleBookings.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarX2 className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#F9FAFB]">No matching reservations</p>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Submit a new equipment booking request to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/8 text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                  <th className="py-3.5 px-5">Equipment</th>
                  <th className="py-3.5 px-5">Researcher</th>
                  <th className="py-3.5 px-5">Schedule</th>
                  <th className="py-3.5 px-5">Purpose</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-xs">
                {visibleBookings.map((bk) => {
                  const canCancel =
                    (bk.userId === profile.uid &&
                      (bk.status === 'Pending' || bk.status === 'Approved')) ||
                    (profile.role === 'admin' && bk.status === 'Approved');

                  return (
                    <tr key={bk.id} className="hover:bg-white/[0.025] transition-colors">
                      <td className="py-3.5 px-5 font-semibold text-[#F9FAFB] whitespace-nowrap">
                        {bk.equipmentName}
                      </td>
                      <td className="py-3.5 px-5 text-[#9CA3AF] whitespace-nowrap">
                        {bk.userName}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-[#84CC16] tabular-nums whitespace-nowrap">
                        {bk.date} · {bk.startTime}–{bk.endTime}
                      </td>
                      <td className="py-3.5 px-5 text-[#9CA3AF] max-w-xs truncate">
                        {bk.purpose}
                        {bk.rejectionReason && (
                          <span className="block text-rose-300 mt-0.5">
                            Reason: {bk.rejectionReason}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap font-mono font-medium">
                        <span
                          className={
                            bk.status === 'Approved'
                              ? 'text-[#84CC16]'
                              : bk.status === 'Pending'
                                ? 'text-amber-400'
                                : bk.status === 'Rejected'
                                  ? 'text-rose-400'
                                  : bk.status === 'Completed'
                                    ? 'text-[#6366F1]'
                                    : 'text-[#9CA3AF]'
                          }
                        >
                          {bk.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {canCancel ? (
                          <button
                            type="button"
                            disabled={busyId === bk.id}
                            onClick={() => setCancelTarget(bk)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0B101B] hover:bg-rose-950/50 border border-white/10 hover:border-rose-500/50 text-[#9CA3AF] hover:text-rose-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        ) : (
                          <span className="text-[#9CA3AF]/40">—</span>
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

      {/* Smart Waitlist Queue */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-bold text-[#F9FAFB]">Active Waitlist Queue</h3>
        <div className="rounded-3xl glass-surface overflow-hidden">
          {myWaitlists.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#9CA3AF]">
              <Clock className="w-5 h-5 text-[#9CA3AF] mx-auto mb-2" />
              No active waitlist requests. Join a waitlist whenever a preferred slot is locked.
            </div>
          ) : (
            <div className="divide-y divide-white/6">
              {myWaitlists.map((w) => (
                <div
                  key={w.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F9FAFB]">
                      {w.equipmentName} ·{' '}
                      <span className="font-mono text-[#84CC16]">{w.date}</span> (
                      {w.preferredStartTime}–{w.preferredEndTime})
                    </p>
                    <p className="text-[#9CA3AF] mt-0.5">
                      {w.userName} · {w.purpose}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono font-medium ${
                        w.status === 'Notified' ? 'text-[#84CC16]' : 'text-amber-400'
                      }`}
                    >
                      {w.status === 'Notified' ? 'Slot Available — Notified' : w.status}
                    </span>
                    {w.userId === profile.uid && (
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => handleCancelWaitlist(w)}
                        className="px-2.5 py-1 bg-[#0B101B] border border-white/10 hover:border-rose-500/50 text-[#9CA3AF] hover:text-rose-200 rounded-lg cursor-pointer"
                      >
                        Leave
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Cancel Confirmation Dialog */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#F9FAFB]">
              Cancel Reservation?
            </h3>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Cancel booking for{' '}
              <span className="font-semibold text-[#F9FAFB]">{cancelTarget.equipmentName}</span> on{' '}
              <span className="font-mono text-[#84CC16]">{cancelTarget.date}</span> (
              {cancelTarget.startTime}–{cancelTarget.endTime})? Any locked time slots will be
              released immediately.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-3.5 py-2 bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={busyId === cancelTarget.id}
                onClick={handleConfirmCancel}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
