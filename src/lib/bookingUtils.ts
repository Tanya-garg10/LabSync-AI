import { Booking, Equipment, MaintenanceRecord } from '../types/lab';

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(1440, minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function computeSlotIndices(startMinutes: number, endMinutes: number): number[] {
  const startSlot = Math.floor(startMinutes / 30);
  const endSlot = Math.ceil(endMinutes / 30);
  const slots: number[] = [];
  for (let s = startSlot; s < endSlot; s += 1) {
    if (s >= 0 && s < 48) slots.push(s);
  }
  return slots;
}

export function hasTimeOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && endA > startB;
}

export function validateBookingRequest(params: {
  equipment: Equipment;
  date: string;
  startTime: string;
  endTime: string;
  purpose: string;
  existingBookings: Booking[];
}): string | null {
  const { equipment, date, startTime, endTime, purpose, existingBookings } = params;

  if (equipment.status === 'Under Maintenance' || equipment.status === 'Offline') {
    return `${equipment.name} is currently ${equipment.status} and cannot accept new bookings. Join the waitlist or select an alternative instrument.`;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return 'Please select a valid reservation date.';
  }

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  if (startMinutes < 0 || endMinutes < 0) {
    return 'Please choose valid start and end times.';
  }

  if (endMinutes <= startMinutes) {
    return 'End time must be strictly after start time.';
  }

  const duration = endMinutes - startMinutes;
  if (duration < equipment.minBookingMinutes) {
    return `Minimum booking duration for ${equipment.name} is ${formatDuration(equipment.minBookingMinutes)}.`;
  }
  if (duration > equipment.maxBookingMinutes) {
    return `Maximum booking duration for ${equipment.name} is ${formatDuration(equipment.maxBookingMinutes)}.`;
  }

  if (purpose.trim().length < 3 || purpose.trim().length > 500) {
    return 'Experiment purpose must be between 3 and 500 characters.';
  }

  const conflictingApproved = existingBookings.find(
    (b) =>
      b.equipmentId === equipment.id &&
      b.date === date &&
      b.status === 'Approved' &&
      hasTimeOverlap(startMinutes, endMinutes, b.startMinutes, b.endMinutes)
  );

  if (conflictingApproved) {
    return `Slot conflict: ${equipment.name} already has an Approved reservation from ${conflictingApproved.startTime} to ${conflictingApproved.endTime} on ${date}. Please pick another window or join the waitlist.`;
  }

  return null;
}

export interface EquipmentHealthSummary {
  scoreLabel: 'Healthy' | 'Attention Needed' | 'Service Due';
  tone: 'emerald' | 'amber' | 'rose';
  usageRatioPct: number;
  openFaultsCount: number;
  totalServiceCount: number;
  daysSinceLastService: number | null;
  recommendation: string;
}

export function calculateEquipmentHealth(
  equipment: Equipment,
  records: MaintenanceRecord[]
): EquipmentHealthSummary {
  const eqRecords = records.filter((r) => r.equipmentId === equipment.id);
  const openFaultsCount = eqRecords.filter(
    (r) => r.status !== 'Resolved' && (r.type === 'Fault Report' || r.type === 'Emergency Repair')
  ).length;
  const criticalOpen = eqRecords.some(
    (r) => r.status !== 'Resolved' && (r.severity === 'Critical' || r.severity === 'High')
  );
  const totalServiceCount = eqRecords.length;

  const usageRatioPct = Math.round(
    (equipment.usageHours / Math.max(1, equipment.maintenanceThresholdHours)) * 100
  );

  let daysSinceLastService: number | null = null;
  if (equipment.lastServiceDate) {
    const parsed = Date.parse(equipment.lastServiceDate);
    if (!Number.isNaN(parsed)) {
      daysSinceLastService = Math.max(0, Math.floor((Date.now() - parsed) / (1000 * 60 * 60 * 24)));
    }
  }

  const overThreshold = equipment.usageHours >= equipment.maintenanceThresholdHours;
  const approachingThreshold = equipment.usageHours >= equipment.maintenanceThresholdHours * 0.85;
  const isMaintenanceStatus = equipment.status === 'Under Maintenance' || equipment.status === 'Offline';

  if (isMaintenanceStatus || criticalOpen || overThreshold || openFaultsCount >= 2) {
    const reasons: string[] = [];
    if (overThreshold) reasons.push(`usage (${equipment.usageHours}h) exceeded ${equipment.maintenanceThresholdHours}h threshold`);
    if (openFaultsCount > 0) reasons.push(`${openFaultsCount} active fault report(s)`);
    if (isMaintenanceStatus) reasons.push(`status is ${equipment.status}`);
    return {
      scoreLabel: 'Service Due',
      tone: 'rose',
      usageRatioPct,
      openFaultsCount,
      totalServiceCount,
      daysSinceLastService,
      recommendation: `Schedule maintenance inspection: ${reasons.join('; ')}.`,
    };
  }

  if (approachingThreshold || openFaultsCount === 1 || (daysSinceLastService !== null && daysSinceLastService > 150)) {
    const reasons: string[] = [];
    if (approachingThreshold) reasons.push(`at ${usageRatioPct}% of service-hour threshold`);
    if (openFaultsCount === 1) reasons.push('1 open fault logged');
    if (daysSinceLastService !== null && daysSinceLastService > 150) {
      reasons.push(`${daysSinceLastService} days since last service`);
    }
    return {
      scoreLabel: 'Attention Needed',
      tone: 'amber',
      usageRatioPct,
      openFaultsCount,
      totalServiceCount,
      daysSinceLastService,
      recommendation: `Plan upcoming preventive service: ${reasons.join('; ')}.`,
    };
  }

  return {
    scoreLabel: 'Healthy',
    tone: 'emerald',
    usageRatioPct,
    openFaultsCount,
    totalServiceCount,
    daysSinceLastService,
    recommendation: 'Operating within normal service-hour threshold and maintenance schedule.',
  };
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export const TIME_SLOTS_30M: string[] = Array.from({ length: 29 }, (_, idx) =>
  minutesToTime((7 * 60) + idx * 30)
);
