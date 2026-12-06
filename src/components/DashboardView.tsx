import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Microscope,
  Plus,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import {
  Booking,
  Equipment,
  MaintenanceRecord,
  NavSection,
  UserProfile,
  UserRole,
} from '../types/lab';
import { calculateEquipmentHealth, getTodayIso } from '../lib/bookingUtils';
import { InstrumentVisual } from './InstrumentVisual';
import {
  AnimatedCounter,
  CircularRing,
  MagneticButton,
  ScrollReveal,
  TiltCard,
} from './MotionPrimitives';

interface DashboardViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  equipment: Equipment[];
  bookings: Booking[];
  maintenanceRecords: MaintenanceRecord[];
  demoSeeded: boolean;
  seedingBusy: boolean;
  onSeedDemo: () => Promise<void>;
  onClearDemo: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onBookEquipment: (eq?: Equipment) => void;
  onInspectEquipment: (eq: Equipment) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  effectiveRole,
  equipment,
  bookings,
  maintenanceRecords,
  demoSeeded,
  seedingBusy,
  onSeedDemo,
  onClearDemo,
  onNavigate,
  onBookEquipment,
  onInspectEquipment,
}) => {
  const today = getTodayIso();

  const myBookings = useMemo(
    () => bookings.filter((b) => b.userId === profile.uid),
    [bookings, profile.uid]
  );
  const relevantBookings = effectiveRole === 'researcher' ? myBookings : bookings;

  const totalBookingsCount = relevantBookings.length;
  const upcomingReservations = useMemo(
    () =>
      relevantBookings
        .filter((b) => b.status === 'Approved' && b.date >= today)
        .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)),
    [relevantBookings, today]
  );

  const pendingRequests = relevantBookings.filter((b) => b.status === 'Pending');
  const availableEquipment = equipment.filter((e) => e.status === 'Available');
  const inUseEquipment = equipment.filter((e) => e.status === 'In Use');
  const maintenanceAlerts = equipment.filter(
    (e) => calculateEquipmentHealth(e, maintenanceRecords).scoreLabel !== 'Healthy'
  );

  const readinessPct =
    equipment.length > 0 ? Math.round((availableEquipment.length / equipment.length) * 100) : 0;

  const totalHours = equipment.reduce((acc, e) => acc + (e.usageHours || 0), 0);
  const totalCap = equipment.reduce(
    (acc, e) => acc + Math.max(1, e.maintenanceThresholdHours || 500),
    0
  );
  const cycleUtilizationPct =
    totalCap > 0 ? Math.min(100, Math.round((totalHours / totalCap) * 100)) : 0;

  // Daily booking sparkline series
  const trendData = useMemo(() => {
    const map = new Map<string, { date: string; sessions: number; approved: number }>();
    for (const bk of bookings) {
      const cur = map.get(bk.date) || { date: bk.date.slice(5), sessions: 0, approved: 0 };
      cur.sessions += 1;
      if (bk.status === 'Approved' || bk.status === 'Completed') cur.approved += 1;
      map.set(bk.date, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [bookings]);

  const recommendedInstruments = availableEquipment.slice(0, 4);
  const recentActivity = bookings.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Personalized Spatial Welcome Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-2">
        <div>
          <p className="text-xs font-mono text-[#84CC16] tracking-wide mb-2">
            {profile.department} ·{' '}
            {effectiveRole === 'admin'
              ? 'Administrator Command'
              : effectiveRole === 'technician'
                ? 'Maintenance Engineering'
                : 'Researcher Workspace'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#F9FAFB]">
            Welcome back, {profile.displayName}
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1.5 max-w-2xl">
            Live laboratory telemetry, upcoming calibrated windows, and automated schedule orchestration.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-surface hover:border-[#6366F1]/50 text-[#F9FAFB] text-xs font-semibold transition-all whitespace-nowrap cursor-pointer"
          >
            <Bot className="w-4 h-4 text-[#6366F1]" />
            <span>Open LabSync AI</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-surface hover:border-white/20 text-[#F9FAFB] text-xs font-semibold transition-all whitespace-nowrap cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#9CA3AF]" />
            <span>Lab Calendar</span>
          </button>
          <MagneticButton
            type="button"
            onClick={() => onBookEquipment()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer shadow-lg shadow-[#84CC16]/15"
          >
            <Plus className="w-4 h-4" />
            <span>Reserve Instrument</span>
          </MagneticButton>
        </div>
      </div>

      {/* Admin Demo Dataset Strip */}
      {profile.role === 'admin' && (
        <div className="p-4 sm:p-5 rounded-2xl glass-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#6366F1]/25">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4 text-[#6366F1]" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F9FAFB]">
                {demoSeeded
                  ? 'Demo Laboratory Dataset Active'
                  : 'Sample Laboratory Environment Available'}
              </p>
              <p className="text-xs text-[#9CA3AF] mt-0.5 leading-relaxed">
                {demoSeeded
                  ? 'Sample instruments, bookings, maintenance logs, and waitlist entries are flagged as Demo and can be cleared cleanly anytime.'
                  : 'Populate 8 calibrated scientific instruments, bookings, maintenance work orders, and waitlists to explore all workflows.'}
              </p>
            </div>
          </div>
          <div className="shrink-0">
            {!demoSeeded ? (
              <button
                type="button"
                disabled={seedingBusy}
                onClick={onSeedDemo}
                className="px-4 py-2 rounded-xl bg-[#6366F1] hover:bg-[#7578f7] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {seedingBusy ? 'Populating...' : 'Load Sample Lab Data'}
              </button>
            ) : (
              <button
                type="button"
                disabled={seedingBusy}
                onClick={onClearDemo}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B101B] hover:bg-rose-950/40 border border-white/10 hover:border-rose-500/40 text-[#9CA3AF] hover:text-rose-200 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{seedingBusy ? 'Clearing...' : 'Clear Demo Data'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Asymmetric Spatial Bento Top Row: Large Counters + Circular Rings + Cadence Sparkline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Hero Bento Card (5 cols): Facility Readiness & Utilization Rings */}
        <div className="lg:col-span-5 p-6 rounded-3xl glass-surface relative overflow-hidden flex flex-col justify-between gap-6">
          <div
            className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl opacity-20"
            style={{ background: '#84CC16' }}
          />
          <div className="flex items-start justify-between gap-4 relative">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#9CA3AF]">
                Live Fleet Readiness
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <AnimatedCounter
                  value={availableEquipment.length}
                  className="text-4xl sm:text-5xl font-bold text-[#F9FAFB]"
                />
                <span className="font-mono text-sm text-[#9CA3AF]">
                  / {equipment.length} online
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF] mt-2">
                {inUseEquipment.length} active · {maintenanceAlerts.length} service watch
              </p>
            </div>

            <CircularRing
              percent={readinessPct}
              size={92}
              strokeWidth={7}
              color="#84CC16"
              sublabel="Ready"
            />
          </div>

          {/* Equipment Availability Matrix Visualization */}
          <div className="space-y-2.5 pt-4 border-t border-white/8 relative">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#9CA3AF]">
              <span>Instrument Node Matrix</span>
              <span className="text-[#84CC16]">{readinessPct}% Open</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-4 gap-2">
              {equipment.slice(0, 8).map((eq) => {
                const isAvail = eq.status === 'Available';
                const isUse = eq.status === 'In Use';
                return (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => onInspectEquipment(eq)}
                    title={`${eq.name} — ${eq.status}`}
                    className="p-2 rounded-xl bg-[#0B101B]/80 border border-white/8 hover:border-white/25 transition-all text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isAvail
                            ? 'bg-[#84CC16]'
                            : isUse
                              ? 'bg-[#6366F1]'
                              : 'bg-amber-400'
                        }`}
                      />
                      <span className="font-mono text-[10px] text-[#9CA3AF] truncate">
                        {eq.equipmentCode.split('-').slice(-1)[0]}
                      </span>
                    </div>
                  </button>
                );
              })}
              {equipment.length === 0 && (
                <p className="col-span-full text-xs text-[#9CA3AF]">No instruments indexed yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* Center Bento Stack (3 cols): Animated Numerical Counters */}
        <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-5">
          <div className="p-5 rounded-3xl glass-surface flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#9CA3AF]">
                {effectiveRole === 'researcher' ? 'My Reservations' : 'Total Bookings'}
              </span>
              <Sparkles className="w-4 h-4 text-[#6366F1]" />
            </div>
            <div className="my-3">
              <AnimatedCounter
                value={totalBookingsCount}
                className="text-4xl font-bold text-[#F9FAFB]"
              />
            </div>
            <p className="text-xs text-[#9CA3AF]">
              <span className="font-mono text-[#84CC16]">
                {upcomingReservations.length}
              </span>{' '}
              approved upcoming ·{' '}
              <span className="font-mono text-amber-400">{pendingRequests.length}</span> pending
            </p>
          </div>

          <div className="p-5 rounded-3xl glass-surface flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#9CA3AF]">
                Cycle Load
              </span>
              <div className="mt-2">
                <AnimatedCounter
                  value={cycleUtilizationPct}
                  suffix="%"
                  className="text-3xl font-bold text-[#F9FAFB]"
                />
              </div>
              <p className="text-xs text-[#9CA3AF] mt-1 font-mono tabular-nums">
                {totalHours}h / {totalCap}h
              </p>
            </div>
            <CircularRing
              percent={cycleUtilizationPct}
              size={76}
              strokeWidth={6}
              color="#6366F1"
              sublabel="Hours"
            />
          </div>
        </div>

        {/* Right Bento Card (4 cols): Interactive Reservation Velocity Storytelling */}
        <div className="lg:col-span-4 p-6 rounded-3xl glass-surface flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#9CA3AF]">
                Scheduling Pulse
              </p>
              <h3 className="font-display text-base font-bold text-[#F9FAFB] mt-1">
                Reservation Trajectory
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs text-[#84CC16] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Deep Analytics</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-36 w-full my-2">
            {trendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#9CA3AF]">
                Reservation trajectory will render as bookings accumulate.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="dashLimeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#84CC16" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#84CC16" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#6B7280" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B101B',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '11px',
                      color: '#F9FAFB',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sessions"
                    name="Requests"
                    stroke="#6366F1"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                  <Area
                    type="monotone"
                    dataKey="approved"
                    name="Confirmed"
                    stroke="#84CC16"
                    strokeWidth={2}
                    fill="url(#dashLimeFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <p className="text-xs text-[#9CA3AF]">
            Zero-conflict atomic slot locking active across {equipment.length} instruments.
          </p>
        </div>
      </div>

      {/* Second Asymmetric Section: Explorer Highlights (7 cols) + Floating Booking Timeline (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Ready for Booking Instrument Explorer Strip */}
        <ScrollReveal className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F9FAFB]">
                Ready for Immediate Session
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Calibrated equipment cleared for instant reservation
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('equipment')}
              className="text-xs font-semibold text-[#84CC16] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Explore All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recommendedInstruments.length === 0 ? (
            <div className="p-10 rounded-3xl glass-surface text-center">
              <Microscope className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-[#F9FAFB]">No Available Instruments</p>
              <p className="text-xs text-[#9CA3AF] mt-1">
                Load sample laboratory data above or inspect active maintenance schedules.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recommendedInstruments.map((eq) => (
                <TiltCard
                  key={eq.id}
                  glowColor="lime"
                  className="rounded-2xl glass-surface border border-white/8 hover:border-[#84CC16]/45 overflow-hidden flex flex-col justify-between transition-colors"
                >
                  <div
                    onClick={() => onInspectEquipment(eq)}
                    className="cursor-pointer relative"
                  >
                    <InstrumentVisual
                      imageUrl={eq.imageUrl}
                      name={eq.name}
                      code={eq.equipmentCode}
                      className="w-full h-36"
                    />
                    <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5 text-[11px] font-mono bg-[#111827]/85 px-2 py-0.5 rounded-md text-[#84CC16]">
                      <span>●</span>
                      <span>Available</span>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#9CA3AF]">
                        {eq.equipmentCode} · {eq.location}
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectEquipment(eq)}
                        className="font-display text-sm font-bold text-[#F9FAFB] hover:text-[#84CC16] text-left mt-1 block cursor-pointer"
                      >
                        {eq.name}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/6">
                      <span className="text-[11px] font-mono text-[#9CA3AF]">
                        Max {eq.maxBookingMinutes}m
                      </span>
                      <button
                        type="button"
                        onClick={() => onBookEquipment(eq)}
                        className="px-3 py-1.5 rounded-lg bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold transition-colors cursor-pointer"
                      >
                        Book Slot
                      </button>
                    </div>
                  </div>
                </TiltCard>
              ))}
            </div>
          )}

          {/* Upcoming Approved Reservations */}
          <div className="p-6 rounded-3xl glass-surface space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F9FAFB]">
                Upcoming Confirmed Windows
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('bookings')}
                className="text-xs text-[#6366F1] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>All Reservations</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingReservations.length === 0 ? (
              <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#9CA3AF]">
                  No upcoming approved sessions scheduled.
                </p>
                <button
                  type="button"
                  onClick={() => onBookEquipment()}
                  className="px-3.5 py-2 rounded-xl bg-[#6366F1] hover:bg-[#7578f7] text-white text-xs font-semibold cursor-pointer self-start"
                >
                  Schedule Session
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/6">
                {upcomingReservations.slice(0, 4).map((bk) => (
                  <div key={bk.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F9FAFB] truncate">
                        {bk.equipmentName}
                      </p>
                      <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                        {bk.userName} · {bk.purpose}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono text-[#84CC16] tabular-nums">{bk.date}</p>
                      <p className="text-xs font-mono text-[#9CA3AF] tabular-nums">
                        {bk.startTime}–{bk.endTime}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </ScrollReveal>

        {/* Right 5 cols: Floating Recent Booking Timeline + Service Health Watch */}
        <ScrollReveal delay={0.08} className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-3xl glass-panel space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F9FAFB]">
                Recent Booking Timeline
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('bookings')}
                className="text-xs text-[#84CC16] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Manage</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentActivity.length === 0 ? (
              <p className="text-xs text-[#9CA3AF] py-6 text-center">
                No laboratory activity logged yet.
              </p>
            ) : (
              <div className="relative pl-5 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-white/10">
                {recentActivity.map((act) => {
                  const dotColor =
                    act.status === 'Approved'
                      ? 'bg-[#84CC16]'
                      : act.status === 'Pending'
                        ? 'bg-amber-400'
                        : act.status === 'Completed'
                          ? 'bg-[#6366F1]'
                          : 'bg-rose-400';
                  return (
                    <div key={act.id} className="relative">
                      <span
                        className={`absolute -left-5 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-[#111827] ${dotColor}`}
                      />
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F9FAFB] truncate">
                            {act.equipmentName}
                          </p>
                          <p className="text-[11px] text-[#9CA3AF] truncate mt-0.5">
                            {act.userName} · {act.date} ({act.startTime}–{act.endTime})
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-mono shrink-0 ${
                            act.status === 'Approved'
                              ? 'text-[#84CC16]'
                              : act.status === 'Pending'
                                ? 'text-amber-400'
                                : act.status === 'Completed'
                                  ? 'text-[#6366F1]'
                                  : 'text-rose-400'
                          }`}
                        >
                          {act.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-6 rounded-3xl glass-surface space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F9FAFB]">
                Service & Health Watch
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('maintenance')}
                className="text-xs text-[#6366F1] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open Health</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {maintenanceAlerts.length === 0 ? (
              <div className="flex items-center gap-2.5 text-xs text-[#84CC16] py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All laboratory instruments are within nominal service thresholds.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {maintenanceAlerts.slice(0, 4).map((eq) => {
                  const health = calculateEquipmentHealth(eq, maintenanceRecords);
                  return (
                    <div
                      key={eq.id}
                      className="p-3 rounded-2xl bg-[#0B101B]/70 border border-white/6 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F9FAFB] truncate">
                          {eq.name}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] mt-0.5 leading-relaxed">
                          {health.recommendation}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-mono shrink-0 inline-flex items-center gap-1 ${
                          health.tone === 'rose' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      >
                        <Wrench className="w-3 h-3" />
                        {health.scoreLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="pt-2 border-t border-white/6 flex items-center gap-2 text-[11px] text-[#9CA3AF]">
              <Clock className="w-3.5 h-3.5 text-[#84CC16]" />
              <span>Continuous threshold monitoring synced with Cloud Firestore.</span>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
};
