import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  Booking,
  Equipment,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  EquipmentCategory,
  EquipmentStatus,
  MaintenanceRecord,
  UserRole,
} from '../types/lab';
import {
  calculateEquipmentHealth,
  formatDuration,
  getTodayIso,
  hasTimeOverlap,
  TIME_SLOTS_30M,
  timeToMinutes,
} from '../lib/bookingUtils';
import { createEquipment, deleteEquipment, updateEquipment } from '../services/labService';
import { InstrumentVisual } from './InstrumentVisual';
import { CircularRing, MagneticButton, TiltCard } from './MotionPrimitives';

interface EquipmentModuleProps {
  equipment: Equipment[];
  bookings: Booking[];
  maintenanceRecords: MaintenanceRecord[];
  effectiveRole: UserRole;
  selectedEquipment: Equipment | null;
  seedingBusy?: boolean;
  onSeedDemo?: () => Promise<void>;
  onSelectEquipment: (eq: Equipment | null) => void;
  onBookEquipment: (eq: Equipment) => void;
  onReportFault: (eq: Equipment) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const EMPTY_FORM = {
  equipmentCode: '',
  name: '',
  category: 'Imaging & Microscopy' as EquipmentCategory,
  description: '',
  location: '',
  status: 'Available' as EquipmentStatus,
  operatingInstructions: '',
  specs: '',
  minBookingMinutes: 30,
  maxBookingMinutes: 240,
  usageHours: 0,
  maintenanceThresholdHours: 500,
  lastServiceDate: getTodayIso(),
  nextServiceDate: getTodayIso(),
  imageUrl: '/src/assets/images/equip_3d_printer_1796561610423.jpg',
};

function computeNextAvailableSlot(eq: Equipment, bookings: Booking[], today: string): string {
  if (eq.status === 'Under Maintenance' || eq.status === 'Offline') {
    return 'Service Hold';
  }
  const dayApproved = bookings.filter(
    (b) => b.equipmentId === eq.id && b.date === today && b.status === 'Approved'
  );
  for (let i = 0; i < TIME_SLOTS_30M.length - 1; i += 1) {
    const startStr = TIME_SLOTS_30M[i];
    const startMin = timeToMinutes(startStr);
    const endMin = startMin + 30;
    const blocked = dayApproved.some((b) =>
      hasTimeOverlap(startMin, endMin, b.startMinutes, b.endMinutes)
    );
    if (!blocked) return `Today · ${startStr}`;
  }
  return 'Tomorrow · 07:00';
}

export const EquipmentModule: React.FC<EquipmentModuleProps> = ({
  equipment,
  bookings,
  maintenanceRecords,
  effectiveRole,
  selectedEquipment,
  seedingBusy = false,
  onSeedDemo,
  onSelectEquipment,
  onBookEquipment,
  onReportFault,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);

  const isAdmin = effectiveRole === 'admin';
  const today = getTodayIso();

  const filteredEquipment = useMemo(() => {
    const q = search.trim().toLowerCase();
    return equipment.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.equipmentCode.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.specs.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [equipment, search, categoryFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setEditorOpen(true);
  };

  const openEditModal = (eq: Equipment) => {
    setEditingId(eq.id);
    setForm({
      equipmentCode: eq.equipmentCode,
      name: eq.name,
      category: eq.category,
      description: eq.description,
      location: eq.location,
      status: eq.status,
      operatingInstructions: eq.operatingInstructions,
      specs: eq.specs,
      minBookingMinutes: eq.minBookingMinutes,
      maxBookingMinutes: eq.maxBookingMinutes,
      usageHours: eq.usageHours,
      maintenanceThresholdHours: eq.maintenanceThresholdHours,
      lastServiceDate: eq.lastServiceDate,
      nextServiceDate: eq.nextServiceDate,
      imageUrl: eq.imageUrl,
    });
    setEditorOpen(true);
  };

  const handleSaveEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[a-zA-Z0-9_\-]{2,32}$/.test(form.equipmentCode.trim())) {
      onNotify('error', 'Invalid Equipment ID', 'Use 2–32 letters, numbers, hyphens, or underscores.');
      return;
    }
    if (form.name.trim().length < 2) {
      onNotify('error', 'Invalid Name', 'Equipment name must be at least 2 characters.');
      return;
    }
    if (form.maxBookingMinutes < form.minBookingMinutes) {
      onNotify('error', 'Invalid Duration Limits', 'Max booking duration must be >= minimum duration.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateEquipment(editingId, form);
        onNotify('success', 'Equipment Updated', `${form.name} details saved.`);
        if (selectedEquipment?.id === editingId) {
          onSelectEquipment({ ...selectedEquipment, ...form });
        }
      } else {
        await createEquipment(form);
        onNotify('success', 'Equipment Added', `${form.name} (${form.equipmentCode}) added to inventory.`);
      }
      setEditorOpen(false);
    } catch (err) {
      onNotify('error', 'Save Failed', err instanceof Error ? err.message : 'Unable to save equipment.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteEquipment(deleteTarget.id);
      onNotify('info', 'Equipment Removed', `${deleteTarget.name} deleted from inventory.`);
      if (selectedEquipment?.id === deleteTarget.id) {
        onSelectEquipment(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      onNotify('error', 'Delete Failed', err instanceof Error ? err.message : 'Unable to delete equipment.');
    }
  };

  const renderStatusText = (status: EquipmentStatus) => {
    if (status === 'Available') return <span className="text-[#84CC16]">● Available</span>;
    if (status === 'In Use') return <span className="text-[#6366F1]">● In Use</span>;
    if (status === 'Under Maintenance') return <span className="text-amber-400">▲ Maintenance</span>;
    return <span className="text-rose-400">✖ Offline</span>;
  };

  // Detail View for a single equipment record
  if (selectedEquipment) {
    const eq = equipment.find((e) => e.id === selectedEquipment.id) || selectedEquipment;
    const eqHistory = maintenanceRecords.filter((m) => m.equipmentId === eq.id);
    const eqBookings = bookings
      .filter((b) => b.equipmentId === eq.id && b.status !== 'Cancelled')
      .slice(0, 6);
    const health = calculateEquipmentHealth(eq, maintenanceRecords);
    const nextSlot = computeNextAvailableSlot(eq, bookings, today);
    const healthRingPct = Math.max(12, Math.min(100, 100 - Math.max(0, health.usageRatioPct - 15)));
    const ringColor =
      health.tone === 'emerald' ? '#84CC16' : health.tone === 'amber' ? '#F59E0B' : '#F43F5E';

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectEquipment(null)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F9FAFB] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Equipment Explorer</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onReportFault(eq)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-surface hover:border-amber-400/50 text-[#F9FAFB] text-xs font-semibold transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>Report Fault</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => openEditModal(eq)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-surface hover:border-white/25 text-[#F9FAFB] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(eq)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-surface hover:border-rose-500/50 text-rose-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </>
            )}

            <MagneticButton
              type="button"
              onClick={() => onBookEquipment(eq)}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Book Equipment</span>
            </MagneticButton>
          </div>
        </div>

        {/* Hero Detail Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-3xl glass-surface overflow-hidden">
          <div className="lg:col-span-5 relative">
            <InstrumentVisual
              imageUrl={eq.imageUrl}
              name={eq.name}
              code={eq.equipmentCode}
              className="w-full h-72 lg:h-full min-h-[280px]"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF] mb-2">
                <span className="font-mono text-[#84CC16]">{eq.equipmentCode}</span>
                <span aria-hidden="true">·</span>
                <span>{eq.category}</span>
                <span aria-hidden="true">·</span>
                {renderStatusText(eq.status)}
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#6366F1]">Next: {nextSlot}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB]">
                {eq.name}
              </h2>
              <p className="text-sm text-[#9CA3AF] leading-relaxed mt-2">{eq.description}</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-white/8 text-xs">
              <div>
                <p className="text-[#9CA3AF] mb-1">Laboratory Location</p>
                <p className="text-[#F9FAFB] font-medium flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#84CC16]" />
                  {eq.location}
                </p>
              </div>
              <div>
                <p className="text-[#9CA3AF] mb-1">Booking Duration Limits</p>
                <p className="text-[#F9FAFB] font-mono tabular-nums flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#6366F1]" />
                  {formatDuration(eq.minBookingMinutes)} min – {formatDuration(eq.maxBookingMinutes)} max
                </p>
              </div>
              <div>
                <p className="text-[#9CA3AF] mb-1">Usage Hours / Service Threshold</p>
                <p className="text-[#F9FAFB] font-mono tabular-nums">
                  {eq.usageHours}h / {eq.maintenanceThresholdHours}h ({health.usageRatioPct}%)
                </p>
              </div>
              <div>
                <p className="text-[#9CA3AF] mb-1">Service Schedule</p>
                <p className="text-[#F9FAFB] font-mono tabular-nums">
                  Last: {eq.lastServiceDate || '—'} · Next: {eq.nextServiceDate || '—'}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-white/8">
              <p className="text-xs font-semibold text-[#F9FAFB] mb-1">Technical Specifications</p>
              <p className="text-xs font-mono text-[#9CA3AF] leading-relaxed">{eq.specs}</p>
            </div>
          </div>
        </div>

        {/* Operating Instructions & Health */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-6 rounded-3xl glass-surface space-y-4">
            <h3 className="font-display text-base font-bold text-[#F9FAFB]">
              Standard Operating Instructions
            </h3>
            <p className="text-sm text-[#9CA3AF] leading-relaxed whitespace-pre-line">
              {eq.operatingInstructions}
            </p>

            <div className="pt-4 border-t border-white/8">
              <h4 className="font-display text-sm font-bold text-[#F9FAFB] mb-3">
                Recent Reservations ({eqBookings.length})
              </h4>
              {eqBookings.length === 0 ? (
                <p className="text-xs text-[#9CA3AF]">No reservations logged for this instrument.</p>
              ) : (
                <div className="divide-y divide-white/6">
                  {eqBookings.map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="text-[#F9FAFB] font-medium">{b.userName}</span>
                        <span className="text-[#9CA3AF] ml-2 truncate">{b.purpose}</span>
                      </div>
                      <span className="font-mono text-[#84CC16] tabular-nums shrink-0">
                        {b.date} {b.startTime}–{b.endTime} ({b.status})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 p-6 rounded-3xl glass-surface space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#F9FAFB]">
                  Health & Service Score
                </h3>
                <p
                  className={`text-xs font-mono mt-1 ${
                    health.tone === 'emerald'
                      ? 'text-[#84CC16]'
                      : health.tone === 'amber'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }`}
                >
                  {health.scoreLabel}
                </p>
              </div>
              <CircularRing
                percent={healthRingPct}
                size={84}
                strokeWidth={6}
                color={ringColor}
                sublabel="Health"
              />
            </div>

            <p className="text-xs text-[#9CA3AF] leading-relaxed">{health.recommendation}</p>

            <div className="pt-3 border-t border-white/8 space-y-3">
              {eqHistory.length === 0 ? (
                <p className="text-xs text-[#9CA3AF]">No maintenance records logged.</p>
              ) : (
                eqHistory.map((m) => (
                  <div key={m.id} className="pb-3 border-b last:border-b-0 border-white/6">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F9FAFB]">{m.title}</span>
                      <span className="font-mono text-[#6366F1] shrink-0">{m.status}</span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-1">
                      {m.type} · {m.severity} severity · {m.reportedByName}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#84CC16] tracking-wide mb-1.5">
            Interactive Equipment Explorer
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB]">
            Scientific Instrument Fleet
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Inspect live calibration specs, view next open slots, and launch atomic reservations.
          </p>
        </div>

        {isAdmin && (
          <MagneticButton
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Add Equipment</span>
          </MagneticButton>
        )}
      </div>

      {/* Search & Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by instrument name, code, room, or spec..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-surface text-sm text-[#F9FAFB] placeholder-[#9CA3AF]/70 focus:outline-none focus:border-[#84CC16]/60"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl glass-surface text-sm text-[#F9FAFB] focus:outline-none focus:border-[#84CC16]/60"
          >
            <option value="ALL">All Categories</option>
            {EQUIPMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl glass-surface text-sm text-[#F9FAFB] focus:outline-none focus:border-[#84CC16]/60"
          >
            <option value="ALL">All Availability States</option>
            {EQUIPMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Spatial 3D Tilt Equipment Explorer Grid */}
      {filteredEquipment.length === 0 ? (
        <div className="p-12 rounded-3xl glass-surface text-center space-y-3">
          <Wrench className="w-8 h-8 text-[#9CA3AF] mx-auto" />
          <p className="text-sm font-semibold text-[#F9FAFB]">
            {equipment.length === 0 ? 'Laboratory Inventory Is Empty' : 'No matching equipment found'}
          </p>
          <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">
            {equipment.length === 0
              ? isAdmin
                ? 'Load the 8 sample calibrated instruments or click Add Equipment above.'
                : 'No instruments have been published yet. Ask a Laboratory Administrator to load inventory.'
              : 'Adjust your search query or availability filters to view matching instruments.'}
          </p>
          {equipment.length === 0 && isAdmin && onSeedDemo && (
            <button
              type="button"
              disabled={seedingBusy}
              onClick={onSeedDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-60 text-[#111827] text-xs font-bold cursor-pointer mt-2"
            >
              <span>{seedingBusy ? 'Loading Instruments...' : 'Load Sample Lab Data'}</span>
            </button>
          )}
          {equipment.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B101B] border border-white/10 hover:border-[#84CC16]/50 text-[#F9FAFB] text-xs font-semibold cursor-pointer mt-2"
            >
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredEquipment.map((eq) => {
            const health = calculateEquipmentHealth(eq, maintenanceRecords);
            const nextSlot = computeNextAvailableSlot(eq, bookings, today);
            return (
              <TiltCard
                key={eq.id}
                glowColor={eq.status === 'Available' ? 'lime' : 'violet'}
                className="group rounded-3xl glass-surface border border-white/10 hover:border-[#84CC16]/55 overflow-hidden flex flex-col transition-all duration-300"
              >
                <div onClick={() => onSelectEquipment(eq)} className="cursor-pointer relative">
                  <InstrumentVisual
                    imageUrl={eq.imageUrl}
                    name={eq.name}
                    code={eq.equipmentCode}
                    className="w-full h-48"
                  />
                  {/* Hover Specification Reveal */}
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#0B101B] via-[#0B101B]/85 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <p className="text-[11px] font-mono text-[#F9FAFB] truncate">
                      <Sparkles className="w-3 h-3 inline mr-1 text-[#84CC16]" />
                      {eq.specs}
                    </p>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-mono text-[#6366F1]">{eq.equipmentCode}</span>
                      <span className="font-mono">{renderStatusText(eq.status)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectEquipment(eq)}
                      className="font-display text-lg font-bold text-[#F9FAFB] group-hover:text-[#84CC16] text-left transition-colors cursor-pointer"
                    >
                      {eq.name}
                    </button>

                    <p className="text-xs text-[#9CA3AF] mt-1">
                      {eq.category} · {eq.location}
                    </p>

                    <p className="text-xs text-[#9CA3AF] leading-relaxed mt-2.5 line-clamp-2">
                      {eq.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/8 space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-[#84CC16]">Next: {nextSlot}</span>
                      <span className="text-[#9CA3AF]">
                        {eq.usageHours}h / {eq.maintenanceThresholdHours}h
                        {health.scoreLabel !== 'Healthy' ? ' · Service Watch' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectEquipment(eq)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#0B101B] hover:bg-white/8 border border-white/10 text-[#F9FAFB] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onBookEquipment(eq)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold transition-colors cursor-pointer"
                      >
                        {eq.status === 'Under Maintenance' || eq.status === 'Offline'
                          ? 'Join Waitlist'
                          : 'Book Equipment'}
                      </button>
                    </div>
                  </div>
                </div>
              </TiltCard>
            );
          })}
        </div>
      )}

      {/* Add / Edit Equipment Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-panel rounded-3xl max-w-2xl w-full p-6 my-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-[#F9FAFB]">
                {editingId ? 'Edit Equipment Record' : 'Add Laboratory Equipment'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEquipment} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Unique Equipment ID
                  </label>
                  <input
                    type="text"
                    required
                    value={form.equipmentCode}
                    onChange={(e) => setForm({ ...form, equipmentCode: e.target.value })}
                    placeholder="LAB-MIC-009"
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Instrument Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Confocal Microscope"
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as EquipmentCategory })
                    }
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  >
                    {EQUIPMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Availability Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as EquipmentStatus })
                    }
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  >
                    {EQUIPMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Laboratory Location
                  </label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Suite B-204"
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Visual Preset
                  </label>
                  <select
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  >
                    <option value="/src/assets/images/equip_microscope_1796558246637.jpg">
                      Microscope Studio Photo
                    </option>
                    <option value="/src/assets/images/equip_centrifuge_1796558245987.jpg">
                      Centrifuge Studio Photo
                    </option>
                    <option value="/src/assets/images/equip_spectrophotometer_1796558247636.jpg">
                      Spectrophotometer Studio Photo
                    </option>
                    <option value="/src/assets/images/equip_pcr_1796558247574.jpg">
                      PCR Machine Studio Photo
                    </option>
                    <option value="/src/assets/images/equip_oscilloscope_1796558248828.jpg">
                      Oscilloscope Studio Photo
                    </option>
                    <option value="/src/assets/images/equip_3d_printer_1796561610423.jpg">
                      3D Printer Studio Photo
                    </option>
                    <option value="/src/assets/images/equip_balance_1796561610194.jpg">
                      Analytical Balance Studio Photo
                    </option>
                    <option value="/src/assets/images/equip_utm_1796561610953.jpg">
                      Universal Testing Machine Studio Photo
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Min / Max Booking (Minutes)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={15}
                      max={240}
                      value={form.minBookingMinutes}
                      onChange={(e) =>
                        setForm({ ...form, minBookingMinutes: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                    />
                    <input
                      type="number"
                      min={30}
                      max={1440}
                      value={form.maxBookingMinutes}
                      onChange={(e) =>
                        setForm({ ...form, maxBookingMinutes: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Usage Hours / Threshold (h)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={form.usageHours}
                      onChange={(e) => setForm({ ...form, usageHours: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                    />
                    <input
                      type="number"
                      min={1}
                      value={form.maintenanceThresholdHours}
                      onChange={(e) =>
                        setForm({ ...form, maintenanceThresholdHours: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Last Service Date
                  </label>
                  <input
                    type="date"
                    value={form.lastServiceDate}
                    onChange={(e) => setForm({ ...form, lastServiceDate: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Next Scheduled Service
                  </label>
                  <input
                    type="date"
                    value={form.nextServiceDate}
                    onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Technical Specifications
                </label>
                <input
                  type="text"
                  required
                  value={form.specs}
                  onChange={(e) => setForm({ ...form, specs: e.target.value })}
                  placeholder="Wavelength: 190–1100 nm · Bandwidth: 1.0 nm"
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Operating Instructions
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.operatingInstructions}
                  onChange={(e) => setForm({ ...form, operatingInstructions: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Equipment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#F9FAFB]">
              Confirm Equipment Deletion
            </h3>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Remove <span className="font-semibold text-[#F9FAFB]">{deleteTarget.name}</span> (
              {deleteTarget.equipmentCode}) from the laboratory inventory? This action cannot be
              undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Delete Instrument
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
