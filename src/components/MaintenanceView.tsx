import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarCheck, Plus, Wrench, X } from 'lucide-react';
import {
  Equipment,
  MAINTENANCE_SEVERITIES,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  MaintenanceRecord,
  MaintenanceSeverity,
  MaintenanceStatus,
  MaintenanceType,
  UserProfile,
  UserRole,
} from '../types/lab';
import { calculateEquipmentHealth, getTodayIso } from '../lib/bookingUtils';
import {
  createMaintenanceRecord,
  updateEquipmentStatusByTech,
  updateMaintenanceRecord,
} from '../services/labService';
import { CircularRing, MagneticButton } from './MotionPrimitives';

interface MaintenanceViewProps {
  equipment: Equipment[];
  maintenanceRecords: MaintenanceRecord[];
  profile: UserProfile;
  effectiveRole: UserRole;
  faultTargetEquipment?: Equipment | null;
  onClearFaultTarget: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  equipment,
  maintenanceRecords,
  profile,
  effectiveRole,
  faultTargetEquipment,
  onClearFaultTarget,
  onNotify,
}) => {
  const canManageService = effectiveRole === 'admin' || effectiveRole === 'technician';

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MaintenanceRecord | null>(null);

  const [equipmentId, setEquipmentId] = useState<string>(
    faultTargetEquipment?.id || equipment[0]?.id || ''
  );
  const [type, setType] = useState<MaintenanceType>('Fault Report');
  const [severity, setSeverity] = useState<MaintenanceSeverity>('Medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledDate, setScheduledDate] = useState(getTodayIso());
  const [markUnderMaint, setMarkUnderMaint] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editStatus, setEditStatus] = useState<MaintenanceStatus>('Open');
  const [editSeverity, setEditSeverity] = useState<MaintenanceSeverity>('Medium');
  const [editAssignedTo, setEditAssignedTo] = useState('');
  const [editScheduledDate, setEditScheduledDate] = useState('');
  const [editResolvedDate, setEditResolvedDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [restoreAvailable, setRestoreAvailable] = useState(true);

  React.useEffect(() => {
    if (faultTargetEquipment) {
      setEquipmentId(faultTargetEquipment.id);
      setType('Fault Report');
      setModalOpen(true);
    }
  }, [faultTargetEquipment]);

  React.useEffect(() => {
    if (!equipmentId && equipment.length > 0) {
      setEquipmentId(equipment[0].id);
    }
  }, [equipment, equipmentId]);

  const fleetHealth = useMemo(
    () =>
      equipment.map((eq) => {
        const health = calculateEquipmentHealth(eq, maintenanceRecords);
        const score = Math.max(
          15,
          Math.min(
            100,
            100 - Math.max(0, health.usageRatioPct - 20) - health.openFaultsCount * 18
          )
        );
        return { eq, health, score };
      }),
    [equipment, maintenanceRecords]
  );

  const thresholdRecommendations = useMemo(
    () => fleetHealth.filter((item) => item.health.scoreLabel !== 'Healthy'),
    [fleetHealth]
  );

  const filteredRecords = useMemo(() => {
    return maintenanceRecords.filter((r) =>
      statusFilter === 'ALL' ? true : r.status === statusFilter
    );
  }, [maintenanceRecords, statusFilter]);

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const eq = equipment.find((item) => item.id === equipmentId);
    if (!eq) {
      onNotify('error', 'Select Equipment', 'Please choose an instrument.');
      return;
    }
    if (title.trim().length < 3) {
      onNotify('error', 'Title Required', 'Enter at least 3 characters.');
      return;
    }

    setSaving(true);
    try {
      const effectiveType: MaintenanceType = canManageService ? type : 'Fault Report';
      const initialStatus: MaintenanceStatus =
        effectiveType === 'Scheduled Service' && canManageService ? 'Scheduled' : 'Open';

      await createMaintenanceRecord({
        equipment: eq,
        type: effectiveType,
        severity,
        title,
        description,
        status: initialStatus,
        reportedBy: profile.uid,
        reportedByName: profile.displayName,
        assignedTo: canManageService ? profile.displayName : '',
        scheduledDate: effectiveType === 'Scheduled Service' ? scheduledDate : '',
        markEquipmentUnderMaintenance: canManageService && markUnderMaint,
      });

      onNotify('success', `${effectiveType} Logged`, `${eq.name}: ${title}`);
      setTitle('');
      setDescription('');
      setMarkUnderMaint(false);
      setModalOpen(false);
      onClearFaultTarget();
    } catch (err) {
      onNotify('error', 'Submission Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  const openEditRecord = (rec: MaintenanceRecord) => {
    setSelectedRecord(rec);
    setEditStatus(rec.status);
    setEditSeverity(rec.severity);
    setEditAssignedTo(rec.assignedTo || profile.displayName);
    setEditScheduledDate(rec.scheduledDate || getTodayIso());
    setEditResolvedDate(rec.resolvedDate || getTodayIso());
    setEditNotes(rec.notes || '');
    setRestoreAvailable(true);
  };

  const handleUpdateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setSaving(true);
    try {
      await updateMaintenanceRecord(
        selectedRecord,
        {
          status: editStatus,
          severity: editSeverity,
          assignedTo: editAssignedTo,
          scheduledDate: editScheduledDate,
          resolvedDate: editStatus === 'Resolved' ? editResolvedDate || getTodayIso() : '',
          notes: editNotes,
        },
        restoreAvailable
      );
      onNotify('success', 'Maintenance Updated', `${selectedRecord.equipmentName} updated to ${editStatus}.`);
      setSelectedRecord(null);
    } catch (err) {
      onNotify('error', 'Update Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (eq: Equipment, nextStatus: 'Available' | 'Under Maintenance') => {
    try {
      await updateEquipmentStatusByTech(eq.id, nextStatus);
      onNotify('info', 'Status Updated', `${eq.name} is now ${nextStatus}.`);
    } catch (err) {
      onNotify('error', 'Update Failed', err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#84CC16] tracking-wide mb-1.5">
            Diagnostics & Calibration Ledger
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB]">
            Equipment Health & Maintenance
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Monitor health score rings, service timelines, fault reports, and usage-hour thresholds.
          </p>
        </div>

        <MagneticButton
          type="button"
          onClick={() => {
            setType(canManageService ? 'Scheduled Service' : 'Fault Report');
            if (!equipmentId && equipment[0]) setEquipmentId(equipment[0].id);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl transition-colors cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{canManageService ? 'Schedule Service / Log Fault' : 'Report Equipment Fault'}</span>
        </MagneticButton>
      </div>

      {/* Equipment Health Score Ring Grid */}
      {fleetHealth.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-[#F9FAFB]">
            Instrument Health Telemetry
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {fleetHealth.slice(0, 8).map(({ eq, health, score }) => {
              const ringColor =
                health.tone === 'emerald'
                  ? '#84CC16'
                  : health.tone === 'amber'
                    ? '#F59E0B'
                    : '#F43F5E';
              return (
                <div
                  key={eq.id}
                  className="p-4 rounded-2xl glass-surface flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-[#6366F1] truncate">
                      {eq.equipmentCode}
                    </p>
                    <p className="text-xs font-bold text-[#F9FAFB] truncate mt-0.5">{eq.name}</p>
                    <p
                      className={`text-[11px] font-mono mt-1 ${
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
                    percent={score}
                    size={62}
                    strokeWidth={5}
                    color={ringColor}
                    sublabel="Score"
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Utilization-Based Maintenance Recommendations */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#F9FAFB]">
            Service-Threshold Alerts ({thresholdRecommendations.length})
          </h3>
          <span className="text-xs text-[#9CA3AF]">
            Computed from logged operating hours, open faults, and service intervals
          </span>
        </div>

        {thresholdRecommendations.length === 0 ? (
          <div className="p-5 rounded-2xl glass-surface text-xs text-[#84CC16]">
            All laboratory instruments are within normal operating-hour thresholds and service schedules.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {thresholdRecommendations.map(({ eq, health }) => (
              <div
                key={eq.id}
                className="p-5 rounded-3xl glass-surface flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-[#6366F1]">{eq.equipmentCode}</span>
                    <span className={health.tone === 'rose' ? 'text-rose-400' : 'text-amber-400'}>
                      {health.scoreLabel} ({health.usageRatioPct}% of {eq.maintenanceThresholdHours}h)
                    </span>
                  </div>
                  <h4 className="font-display text-base font-bold text-[#F9FAFB]">{eq.name}</h4>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">{health.recommendation}</p>
                  <p className="text-[11px] font-mono text-[#9CA3AF]">
                    Usage: {eq.usageHours}h · Open Faults: {health.openFaultsCount} · Last Service:{' '}
                    {eq.lastServiceDate || '—'}
                  </p>
                </div>

                {canManageService && (
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => {
                        setEquipmentId(eq.id);
                        setType('Scheduled Service');
                        setTitle(`Preventive Service: ${eq.name}`);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Schedule Service</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickToggleStatus(
                          eq,
                          eq.status === 'Under Maintenance' ? 'Available' : 'Under Maintenance'
                        )
                      }
                      className="px-3 py-1.5 bg-[#0B101B] border border-white/10 hover:border-white/25 text-[#F9FAFB] text-xs font-medium rounded-xl cursor-pointer"
                    >
                      {eq.status === 'Under Maintenance'
                        ? 'Mark Available'
                        : 'Set Under Maintenance'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Maintenance Timeline + Service Table */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-[#F9FAFB]">
            Service Records & Maintenance Timeline ({filteredRecords.length})
          </h3>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 glass-surface rounded-xl text-xs text-[#F9FAFB]"
          >
            <option value="ALL">All Statuses</option>
            {MAINTENANCE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Timeline Strip */}
          <div className="lg:col-span-4 p-5 rounded-3xl glass-panel space-y-4">
            <h4 className="font-display text-sm font-bold text-[#F9FAFB]">Service Timeline</h4>
            {filteredRecords.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No records in this state.</p>
            ) : (
              <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-white/10">
                {filteredRecords.slice(0, 6).map((rec) => (
                  <div key={rec.id} className="relative">
                    <span
                      className={`absolute -left-5 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-[#111827] ${
                        rec.status === 'Resolved'
                          ? 'bg-[#84CC16]'
                          : rec.status === 'In Progress'
                            ? 'bg-[#6366F1]'
                            : rec.status === 'Scheduled'
                              ? 'bg-amber-400'
                              : 'bg-rose-400'
                      }`}
                    />
                    <p className="text-xs font-semibold text-[#F9FAFB] truncate">{rec.title}</p>
                    <p className="text-[11px] font-mono text-[#9CA3AF] mt-0.5">
                      {rec.equipmentName} · {rec.resolvedDate || rec.scheduledDate || 'Open'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Full Work Orders Table */}
          <div className="lg:col-span-8 rounded-3xl glass-surface overflow-hidden">
            {filteredRecords.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#9CA3AF]">
                <Wrench className="w-6 h-6 text-[#9CA3AF] mx-auto mb-2" />
                No maintenance records match this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/8 text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                      <th className="py-3.5 px-4">Equipment</th>
                      <th className="py-3.5 px-4">Summary</th>
                      <th className="py-3.5 px-4">Type</th>
                      <th className="py-3.5 px-4">Severity</th>
                      <th className="py-3.5 px-4">Status</th>
                      {canManageService && <th className="py-3.5 px-4 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6 text-xs">
                    {filteredRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-white/[0.025]">
                        <td className="py-3.5 px-4 font-semibold text-[#F9FAFB] whitespace-nowrap">
                          {rec.equipmentName}
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="font-medium text-[#F9FAFB]">{rec.title}</p>
                          <p className="text-[#9CA3AF] truncate mt-0.5">{rec.description}</p>
                        </td>
                        <td className="py-3.5 px-4 text-[#9CA3AF] whitespace-nowrap">{rec.type}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                          <span
                            className={
                              rec.severity === 'Critical' || rec.severity === 'High'
                                ? 'text-rose-400 font-semibold'
                                : rec.severity === 'Medium'
                                  ? 'text-amber-400'
                                  : 'text-[#9CA3AF]'
                            }
                          >
                            {rec.severity}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap font-mono font-medium">
                          <span
                            className={
                              rec.status === 'Resolved'
                                ? 'text-[#84CC16]'
                                : rec.status === 'In Progress'
                                  ? 'text-[#6366F1]'
                                  : rec.status === 'Scheduled'
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                            }
                          >
                            {rec.status}
                          </span>
                        </td>
                        {canManageService && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditRecord(rec)}
                              className="px-2.5 py-1 bg-[#0B101B] hover:bg-white/8 border border-white/10 text-[#F9FAFB] rounded-lg cursor-pointer"
                            >
                              Update
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Log Fault / Schedule Maintenance Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-[#F9FAFB] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>{canManageService ? 'Log Maintenance / Fault' : 'Report Equipment Fault'}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  onClearFaultTarget();
                }}
                className="text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRecord} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Instrument</label>
                <select
                  value={equipmentId}
                  onChange={(e) => setEquipmentId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                >
                  {equipment.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.name} ({eq.equipmentCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Record Type</label>
                  <select
                    disabled={!canManageService}
                    value={canManageService ? type : 'Fault Report'}
                    onChange={(e) => setType(e.target.value as MaintenanceType)}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] disabled:opacity-60"
                  >
                    {MAINTENANCE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Severity</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as MaintenanceSeverity)}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  >
                    {MAINTENANCE_SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {canManageService && type === 'Scheduled Service' && (
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Scheduled Service Date
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Summary Title</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Describe symptom or calibration task..."
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Technical Observations
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide error codes, drift measurements, or parts needed..."
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                />
              </div>

              {canManageService && (
                <label className="flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markUnderMaint}
                    onChange={(e) => setMarkUnderMaint(e.target.checked)}
                    className="rounded border-white/20 bg-[#0B101B]"
                  />
                  <span>Immediately mark instrument status as Under Maintenance</span>
                </label>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    onClearFaultTarget();
                  }}
                  className="px-4 py-2 bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
                >
                  {saving ? 'Submitting...' : 'Submit Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Maintenance Work Order Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-[#F9FAFB]">
                Update Service Record: {selectedRecord.equipmentName}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateRecord} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as MaintenanceStatus)}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  >
                    {MAINTENANCE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Severity</label>
                  <select
                    value={editSeverity}
                    onChange={(e) => setEditSeverity(e.target.value as MaintenanceSeverity)}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  >
                    {MAINTENANCE_SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    Assigned Technician
                  </label>
                  <input
                    type="text"
                    value={editAssignedTo}
                    onChange={(e) => setEditAssignedTo(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                    {editStatus === 'Resolved' ? 'Resolved Date' : 'Scheduled Date'}
                  </label>
                  <input
                    type="date"
                    value={editStatus === 'Resolved' ? editResolvedDate : editScheduledDate}
                    onChange={(e) =>
                      editStatus === 'Resolved'
                        ? setEditResolvedDate(e.target.value)
                        : setEditScheduledDate(e.target.value)
                    }
                    className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Technician Service Notes
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB]"
                />
              </div>

              {editStatus === 'Resolved' && (
                <label className="flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restoreAvailable}
                    onChange={(e) => setRestoreAvailable(e.target.checked)}
                    className="rounded border-white/20 bg-[#0B101B]"
                  />
                  <span>Restore instrument status to Available and update Last Service Date</span>
                </label>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
                >
                  {saving ? 'Updating...' : 'Save Work Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
