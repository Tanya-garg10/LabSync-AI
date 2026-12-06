import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { Booking, BookingStatus, Equipment, UserProfile } from '../types/lab';
import { addDaysIso, getTodayIso } from '../lib/bookingUtils';
import { MagneticButton } from './MotionPrimitives';

interface CalendarViewProps {
  equipment: Equipment[];
  bookings: Booking[];
  profile: UserProfile;
  onBookSlot: (eq?: Equipment, date?: string) => void;
}

type CalendarMode = 'day' | 'week' | 'month';

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7);

function getMonthGridDays(anchorDate: string): string[] {
  const [y, m] = anchorDate.split('-').map(Number);
  const firstOfMonth = new Date(Date.UTC(y, (m || 1) - 1, 1));
  const startDow = firstOfMonth.getUTCDay();
  const startDate = new Date(firstOfMonth);
  startDate.setUTCDate(1 - startDow);
  return Array.from({ length: 42 }, (_, idx) => {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + idx);
    return d.toISOString().slice(0, 10);
  });
}

function getWeekDays(anchorDate: string): string[] {
  const [y, m, d] = anchorDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dow = dt.getUTCDay();
  const sunday = new Date(dt);
  sunday.setUTCDate(dt.getUTCDate() - dow);
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(sunday);
    cur.setUTCDate(sunday.getUTCDate() + i);
    return cur.toISOString().slice(0, 10);
  });
}

function statusColors(status: BookingStatus): string {
  switch (status) {
    case 'Approved':
      return 'bg-[#84CC16]/15 border-[#84CC16]/45 text-[#F9FAFB]';
    case 'Pending':
      return 'bg-amber-500/15 border-amber-400/45 text-amber-100';
    case 'Completed':
      return 'bg-[#6366F1]/18 border-[#6366F1]/50 text-[#F9FAFB]';
    case 'Rejected':
      return 'bg-rose-500/15 border-rose-500/45 text-rose-200';
    default:
      return 'bg-white/5 border-white/10 text-[#9CA3AF]';
  }
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  equipment,
  bookings,
  onBookSlot,
}) => {
  const [mode, setMode] = useState<CalendarMode>('week');
  const [anchorDate, setAnchorDate] = useState<string>(getTodayIso());
  const [equipmentFilter, setEquipmentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE');
  const [selectedEvent, setSelectedEvent] = useState<Booking | null>(null);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (equipmentFilter !== 'ALL' && b.equipmentId !== equipmentFilter) return false;
      if (statusFilter === 'ACTIVE' && (b.status === 'Cancelled' || b.status === 'Rejected')) {
        return false;
      }
      if (statusFilter !== 'ALL' && statusFilter !== 'ACTIVE' && b.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [bookings, equipmentFilter, statusFilter]);

  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);
  const monthDays = useMemo(() => getMonthGridDays(anchorDate), [anchorDate]);
  const currentMonthPrefix = anchorDate.slice(0, 7);

  const stepDate = (dir: -1 | 1) => {
    if (mode === 'day') setAnchorDate(addDaysIso(anchorDate, dir));
    else if (mode === 'week') setAnchorDate(addDaysIso(anchorDate, dir * 7));
    else {
      const [y, m] = anchorDate.split('-').map(Number);
      const next = new Date(Date.UTC(y, (m || 1) - 1 + dir, 1));
      setAnchorDate(next.toISOString().slice(0, 10));
    }
  };

  const selectedEqObj = equipment.find((e) => e.id === equipmentFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#84CC16] tracking-wide mb-1.5">
            Temporal Resource Matrix
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB]">
            Interactive Lab Calendar
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Visualize real-time instrument occupancy across Day, Week, and Month views.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 glass-surface rounded-xl">
            {(['day', 'week', 'month'] as CalendarMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${
                  mode === m
                    ? 'bg-[#84CC16] text-[#111827]'
                    : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <MagneticButton
            type="button"
            onClick={() => onBookSlot(selectedEqObj, anchorDate)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Book Date</span>
          </MagneticButton>
        </div>
      </div>

      {/* Filter & Date Navigation Toolbar */}
      <div className="p-4 rounded-2xl glass-surface flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => stepDate(-1)}
            className="p-2 bg-[#0B101B] border border-white/10 rounded-xl text-[#9CA3AF] hover:text-white cursor-pointer"
            aria-label="Previous"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(getTodayIso())}
            className="px-3.5 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-xs font-semibold text-[#F9FAFB] hover:border-[#84CC16]/50 cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => stepDate(1)}
            className="p-2 bg-[#0B101B] border border-white/10 rounded-xl text-[#9CA3AF] hover:text-white cursor-pointer"
            aria-label="Next"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="ml-2 font-mono text-sm font-bold text-[#84CC16] tabular-nums">
            {mode === 'month' ? currentMonthPrefix : anchorDate}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={equipmentFilter}
            onChange={(e) => setEquipmentFilter(e.target.value)}
            className="px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-xs text-[#F9FAFB]"
          >
            <option value="ALL">All Instruments</option>
            {equipment.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.name} ({eq.equipmentCode})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-xs text-[#F9FAFB]"
          >
            <option value="ACTIVE">Active (Approved / Pending / Completed)</option>
            <option value="ALL">All Statuses</option>
            <option value="Approved">Approved Only</option>
            <option value="Pending">Pending Only</option>
          </select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#9CA3AF]">
        <span className="text-[#84CC16] font-mono">● Approved</span>
        <span className="text-amber-400 font-mono">● Pending</span>
        <span className="text-[#6366F1] font-mono">● Completed</span>
        <span className="text-rose-400 font-mono">● Rejected</span>
        <span>· Click any slot block to inspect reservation details</span>
      </div>

      {/* DAY VIEW */}
      {mode === 'day' && (
        <div className="rounded-3xl glass-surface overflow-hidden">
          <div className="divide-y divide-white/6">
            {HOURS.map((hour) => {
              const hourStart = hour * 60;
              const hourEnd = (hour + 1) * 60;
              const slotEvents = filteredBookings.filter(
                (b) => b.date === anchorDate && b.startMinutes < hourEnd && b.endMinutes > hourStart
              );

              return (
                <div key={hour} className="grid grid-cols-12 min-h-[64px]">
                  <div className="col-span-3 sm:col-span-2 p-3.5 border-r border-white/8 font-mono text-xs text-[#9CA3AF] tabular-nums">
                    {String(hour).padStart(2, '0')}:00
                  </div>
                  <div className="col-span-9 sm:col-span-10 p-2.5 flex flex-wrap items-center gap-2">
                    {slotEvents.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => onBookSlot(selectedEqObj, anchorDate)}
                        className="text-[11px] font-mono text-[#9CA3AF]/70 hover:text-[#84CC16] transition-colors cursor-pointer"
                      >
                        Open window — click to reserve
                      </button>
                    ) : (
                      slotEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className={`px-3 py-1.5 rounded-xl border text-left text-xs transition-transform hover:-translate-y-0.5 cursor-pointer ${statusColors(
                            ev.status
                          )}`}
                        >
                          <span className="font-semibold block">{ev.equipmentName}</span>
                          <span className="font-mono text-[11px] opacity-85">
                            {ev.startTime}–{ev.endTime} · {ev.userName} ({ev.status})
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {mode === 'week' && (
        <div className="rounded-3xl glass-surface overflow-x-auto">
          <div className="min-w-[840px] grid grid-cols-7 divide-x divide-white/8">
            {weekDays.map((day) => {
              const dayEvents = filteredBookings
                .filter((b) => b.date === day)
                .sort((a, b) => a.startMinutes - b.startMinutes);
              const isToday = day === getTodayIso();

              return (
                <div key={day} className="min-h-[340px] flex flex-col">
                  <div
                    className={`p-3 border-b border-white/8 flex items-center justify-between ${
                      isToday ? 'bg-[#84CC16]/10' : ''
                    }`}
                  >
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        isToday ? 'text-[#84CC16]' : 'text-[#F9FAFB]'
                      }`}
                    >
                      {day}
                    </span>
                    <button
                      type="button"
                      onClick={() => onBookSlot(selectedEqObj, day)}
                      className="text-[#9CA3AF] hover:text-[#84CC16] cursor-pointer"
                      title={`Book on ${day}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 space-y-2 flex-1">
                    {dayEvents.length === 0 ? (
                      <p className="text-[11px] text-[#9CA3AF]/50 py-4 text-center font-mono">
                        Open
                      </p>
                    ) : (
                      dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className={`w-full p-2.5 rounded-xl border text-left text-xs transition-transform hover:-translate-y-0.5 cursor-pointer ${statusColors(
                            ev.status
                          )}`}
                        >
                          <p className="font-mono text-[11px] font-bold tabular-nums">
                            {ev.startTime}–{ev.endTime}
                          </p>
                          <p className="font-semibold truncate mt-0.5">{ev.equipmentName}</p>
                          <p className="text-[11px] opacity-80 truncate">{ev.userName}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MONTH VIEW */}
      {mode === 'month' && (
        <div className="rounded-3xl glass-surface overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-7 border-b border-white/8 text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2.5 px-3">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-white/6">
              {monthDays.map((day) => {
                const inMonth = day.startsWith(currentMonthPrefix);
                const dayEvents = filteredBookings.filter((b) => b.date === day);
                const isToday = day === getTodayIso();

                return (
                  <div
                    key={day}
                    className={`min-h-[108px] p-2 space-y-1.5 ${
                      inMonth ? '' : 'bg-[#0B101B]/60 opacity-45'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isToday ? 'text-[#84CC16] font-bold' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {day.slice(8)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBookSlot(selectedEqObj, day)}
                        className="text-[#9CA3AF]/60 hover:text-[#84CC16] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    {dayEvents.slice(0, 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className={`w-full px-1.5 py-1 rounded-lg border text-left text-[10px] truncate cursor-pointer ${statusColors(
                          ev.status
                        )}`}
                      >
                        {ev.startTime} {ev.equipmentName}
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <p className="text-[10px] font-mono text-[#9CA3AF]">
                        +{dayEvents.length - 3} more
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-[#F9FAFB]">
                Reservation Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="text-[#9CA3AF]">
                Instrument:{' '}
                <span className="text-[#F9FAFB] font-semibold">{selectedEvent.equipmentName}</span>
              </p>
              <p className="text-[#9CA3AF]">
                Researcher:{' '}
                <span className="text-[#F9FAFB] font-medium">{selectedEvent.userName}</span>
              </p>
              <p className="text-[#9CA3AF]">
                Schedule:{' '}
                <span className="font-mono text-[#84CC16]">
                  {selectedEvent.date} · {selectedEvent.startTime}–{selectedEvent.endTime}
                </span>
              </p>
              <p className="text-[#9CA3AF]">
                Status: <span className="text-[#F9FAFB] font-semibold">{selectedEvent.status}</span>
              </p>
              <div className="pt-2 border-t border-white/8">
                <p className="text-[#9CA3AF] mb-1">Experiment Purpose</p>
                <p className="text-[#F9FAFB] leading-relaxed">{selectedEvent.purpose}</p>
              </div>
              {selectedEvent.rejectionReason && (
                <p className="text-rose-300">
                  Rejection Reason: {selectedEvent.rejectionReason}
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
