import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Booking, Equipment } from '../types/lab';
import { AnimatedCounter, CircularRing } from './MotionPrimitives';

interface AnalyticsViewProps {
  equipment: Equipment[];
  bookings: Booking[];
}

const STATUS_COLORS: Record<string, string> = {
  Approved: '#84CC16',
  Pending: '#F59E0B',
  Completed: '#6366F1',
  Rejected: '#F43F5E',
  Cancelled: '#6B7280',
};

const HEATMAP_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ equipment, bookings }) => {
  const stats = useMemo(() => {
    const totalEquipment = equipment.length;
    const activeEquipment = equipment.filter(
      (e) => e.status === 'Available' || e.status === 'In Use'
    ).length;
    const totalReservations = bookings.length;
    const pendingReservations = bookings.filter((b) => b.status === 'Pending').length;

    const totalLoggedHours = equipment.reduce((sum, e) => sum + (e.usageHours || 0), 0);
    const totalCapacityThreshold = equipment.reduce(
      (sum, e) => sum + Math.max(1, e.maintenanceThresholdHours || 500),
      0
    );
    const utilizationPct =
      totalCapacityThreshold > 0
        ? Math.min(100, Math.round((totalLoggedHours / totalCapacityThreshold) * 100))
        : 0;

    const countsByEq = new Map<string, { name: string; bookings: number; usageHours: number }>();
    for (const eq of equipment) {
      countsByEq.set(eq.id, { name: eq.name, bookings: 0, usageHours: eq.usageHours || 0 });
    }
    for (const bk of bookings) {
      if (bk.status === 'Cancelled' || bk.status === 'Rejected') continue;
      const cur = countsByEq.get(bk.equipmentId);
      if (cur) cur.bookings += 1;
    }

    const eqRank = Array.from(countsByEq.values()).sort((a, b) => b.bookings - a.bookings);
    const mostBooked = eqRank[0] || null;
    const leastUtilized =
      [...eqRank].sort((a, b) => a.usageHours - b.usageHours || a.bookings - b.bookings)[0] || null;

    const byDateMap = new Map<string, { date: string; reservations: number; approved: number }>();
    for (const bk of bookings) {
      const existing = byDateMap.get(bk.date) || { date: bk.date, reservations: 0, approved: 0 };
      existing.reservations += 1;
      if (bk.status === 'Approved' || bk.status === 'Completed') {
        existing.approved += 1;
      }
      byDateMap.set(bk.date, existing);
    }
    const bookingTrends = Array.from(byDateMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const usageDistribution = equipment.map((eq) => ({
      name: eq.equipmentCode,
      fullName: eq.name,
      usageHours: eq.usageHours,
      threshold: eq.maintenanceThresholdHours,
    }));

    const hourBuckets = Array.from({ length: 14 }, (_, idx) => {
      const h = idx + 7;
      return {
        hour: `${String(h).padStart(2, '0')}:00`,
        sessions: 0,
      };
    });
    for (const bk of bookings) {
      if (bk.status === 'Cancelled' || bk.status === 'Rejected') continue;
      for (let h = 7; h <= 20; h += 1) {
        if (bk.startMinutes < (h + 1) * 60 && bk.endMinutes > h * 60) {
          hourBuckets[h - 7].sessions += 1;
        }
      }
    }

    const statusMap = new Map<string, number>();
    for (const bk of bookings) {
      statusMap.set(bk.status, (statusMap.get(bk.status) || 0) + 1);
    }
    const statusDistribution = Array.from(statusMap.entries()).map(([name, value]) => ({
      name,
      value,
    }));

    // Instrument x Hour-of-Day Utilization Heatmap
    const heatmapRows = equipment.slice(0, 8).map((eq) => {
      const cells = HEATMAP_HOURS.map((h) => {
        const count = bookings.filter(
          (bk) =>
            bk.equipmentId === eq.id &&
            bk.status !== 'Cancelled' &&
            bk.status !== 'Rejected' &&
            bk.startMinutes < (h + 1) * 60 &&
            bk.endMinutes > h * 60
        ).length;
        return { hour: h, count };
      });
      return { id: eq.id, code: eq.equipmentCode, name: eq.name, cells };
    });

    const activeRatePct =
      totalEquipment > 0 ? Math.round((activeEquipment / totalEquipment) * 100) : 0;

    return {
      totalEquipment,
      activeEquipment,
      activeRatePct,
      totalReservations,
      pendingReservations,
      utilizationPct,
      mostBooked,
      leastUtilized,
      bookingTrends,
      usageDistribution,
      hourBuckets,
      statusDistribution,
      heatmapRows,
    };
  }, [equipment, bookings]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono text-[#84CC16] tracking-wide mb-1.5">
          Telemetry & Resource Intelligence
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB]">
          Utilization Analytics
        </h2>
        <p className="text-sm text-[#9CA3AF] mt-1">
          Live laboratory instrumentation metrics, hourly heatmaps, and service-cycle thresholds.
        </p>
      </div>

      {/* Spatial KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="p-5 rounded-3xl glass-surface">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF] mb-2">
            Total Instruments
          </p>
          <AnimatedCounter
            value={stats.totalEquipment}
            className="text-3xl font-bold text-[#F9FAFB]"
          />
        </div>

        <div className="p-5 rounded-3xl glass-surface flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF] mb-1.5">
              Active Fleet
            </p>
            <AnimatedCounter
              value={stats.activeEquipment}
              className="text-3xl font-bold text-[#84CC16]"
            />
          </div>
          <CircularRing
            percent={stats.activeRatePct}
            size={64}
            strokeWidth={5}
            color="#84CC16"
          />
        </div>

        <div className="p-5 rounded-3xl glass-surface">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF] mb-2">
            Total Reservations
          </p>
          <AnimatedCounter
            value={stats.totalReservations}
            className="text-3xl font-bold text-[#6366F1]"
          />
        </div>

        <div className="p-5 rounded-3xl glass-surface">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF] mb-2">
            Pending Queue
          </p>
          <AnimatedCounter
            value={stats.pendingReservations}
            className="text-3xl font-bold text-amber-400"
          />
        </div>

        <div className="p-5 rounded-3xl glass-surface flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF] mb-1.5">
              Cycle Load
            </p>
            <AnimatedCounter
              value={stats.utilizationPct}
              suffix="%"
              className="text-3xl font-bold text-[#F9FAFB]"
            />
          </div>
          <CircularRing
            percent={stats.utilizationPct}
            size={64}
            strokeWidth={5}
            color="#6366F1"
          />
        </div>
      </div>

      {/* Extremes Callout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl glass-surface border-[#84CC16]/25">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF] mb-1">
            Highest Demand Instrument
          </p>
          <p className="font-display text-lg font-bold text-[#F9FAFB]">
            {stats.mostBooked ? stats.mostBooked.name : 'No booking data yet'}
          </p>
          {stats.mostBooked && (
            <p className="text-xs font-mono text-[#84CC16] mt-1 tabular-nums">
              {stats.mostBooked.bookings} active/completed reservations · {stats.mostBooked.usageHours}h logged
            </p>
          )}
        </div>

        <div className="p-5 rounded-3xl glass-surface border-[#6366F1]/25">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF] mb-1">
            Lowest Logged Utilization
          </p>
          <p className="font-display text-lg font-bold text-[#F9FAFB]">
            {stats.leastUtilized ? stats.leastUtilized.name : 'No inventory data yet'}
          </p>
          {stats.leastUtilized && (
            <p className="text-xs font-mono text-amber-400 mt-1 tabular-nums">
              {stats.leastUtilized.usageHours}h logged · {stats.leastUtilized.bookings} reservations
            </p>
          )}
        </div>
      </div>

      {/* Utilization Heatmap (Instrument x Hour-of-Day) */}
      <section className="p-6 rounded-3xl glass-surface space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F9FAFB]">
              Hourly Equipment Utilization Heatmap
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Session density per instrument across peak laboratory operating hours (08:00–19:00)
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#9CA3AF]">
            <span>Idle</span>
            <span className="w-3.5 h-3.5 rounded bg-[#0B101B] border border-white/10 inline-block" />
            <span className="w-3.5 h-3.5 rounded bg-[#6366F1]/40 inline-block" />
            <span className="w-3.5 h-3.5 rounded bg-[#84CC16]/60 inline-block" />
            <span className="w-3.5 h-3.5 rounded bg-[#84CC16] inline-block" />
            <span>High</span>
          </div>
        </div>

        {stats.heatmapRows.length === 0 ? (
          <p className="text-xs text-[#9CA3AF] py-6 text-center">No equipment data to visualize.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[640px] space-y-1.5">
              <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 text-[10px] font-mono text-[#9CA3AF] pb-1">
                <div className="col-span-2">Instrument</div>
                {HEATMAP_HOURS.map((h) => (
                  <div key={h} className="text-center">
                    {String(h).padStart(2, '0')}h
                  </div>
                ))}
              </div>
              {stats.heatmapRows.map((row) => (
                <div key={row.id} className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 items-center">
                  <div className="col-span-2 text-xs font-mono text-[#F9FAFB] truncate pr-2" title={row.name}>
                    {row.code}
                  </div>
                  {row.cells.map((cell) => {
                    const bg =
                      cell.count === 0
                        ? 'bg-[#0B101B]/80 border-white/6 text-[#9CA3AF]/40'
                        : cell.count === 1
                          ? 'bg-[#6366F1]/40 border-[#6366F1]/50 text-[#F9FAFB]'
                          : cell.count === 2
                            ? 'bg-[#84CC16]/60 border-[#84CC16]/70 text-[#111827] font-bold'
                            : 'bg-[#84CC16] border-[#84CC16] text-[#111827] font-bold';
                    return (
                      <div
                        key={cell.hour}
                        title={`${row.name} at ${String(cell.hour).padStart(2, '0')}:00 — ${cell.count} session(s)`}
                        className={`h-7 rounded-lg border flex items-center justify-center text-[10px] font-mono ${bg}`}
                      >
                        {cell.count > 0 ? cell.count : '·'}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-3xl glass-surface">
          <h3 className="font-display text-base font-bold text-[#F9FAFB] mb-1">
            Booking Trends Over Time
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-4">
            Daily reservation requests vs confirmed & completed sessions
          </p>
          <div className="h-72">
            {stats.bookingTrends.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#9CA3AF]">
                No reservation dates recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.bookingTrends}>
                  <defs>
                    <linearGradient id="trendLimeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#84CC16" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#84CC16" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#9CA3AF" fontSize={11} />
                  <YAxis stroke="#9CA3AF" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B101B',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F9FAFB',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="reservations"
                    name="Total Requests"
                    stroke="#6366F1"
                    fillOpacity={0}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="approved"
                    name="Approved / Completed"
                    stroke="#84CC16"
                    fill="url(#trendLimeFill)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-3xl glass-surface">
          <h3 className="font-display text-base font-bold text-[#F9FAFB] mb-1">
            Reservation Status Distribution
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-4">Lifecycle breakdown across stored bookings</p>
          <div className="h-72">
            {stats.statusDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#9CA3AF]">
                No booking records available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {stats.statusDistribution.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={STATUS_COLORS[entry.name] || '#6366F1'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B101B',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F9FAFB',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-[#9CA3AF]">
            {stats.statusDistribution.map((s) => (
              <span key={s.name} className="font-mono tabular-nums">
                <span style={{ color: STATUS_COLORS[s.name] || '#6366F1' }}>●</span> {s.name}:{' '}
                {s.value}
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-3xl glass-surface">
          <h3 className="font-display text-base font-bold text-[#F9FAFB] mb-1">
            Equipment Usage Distribution (Hours)
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-4">
            Cumulative logged operating hours vs maintenance threshold
          </p>
          <div className="h-72">
            {stats.usageDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#9CA3AF]">
                No equipment metrics available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.usageDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#9CA3AF" fontSize={10} />
                  <YAxis stroke="#9CA3AF" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B101B',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F9FAFB',
                    }}
                  />
                  <Bar dataKey="usageHours" name="Logged Hours" fill="#84CC16" radius={[6, 6, 0, 0]} />
                  <Bar
                    dataKey="threshold"
                    name="Service Threshold"
                    fill="#334155"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-3xl glass-surface">
          <h3 className="font-display text-base font-bold text-[#F9FAFB] mb-1">
            Peak Booking Hours
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-4">
            Hourly session density across active laboratory reservations
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.hourBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="hour" stroke="#9CA3AF" fontSize={10} />
                <YAxis stroke="#9CA3AF" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B101B',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F9FAFB',
                  }}
                />
                <Bar
                  dataKey="sessions"
                  name="Active Sessions"
                  fill="#6366F1"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
