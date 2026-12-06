import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  ListPlus,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { Booking, Equipment, UserProfile } from '../types/lab';
import {
  formatDuration,
  getTodayIso,
  hasTimeOverlap,
  minutesToTime,
  TIME_SLOTS_30M,
  timeToMinutes,
  validateBookingRequest,
} from '../lib/bookingUtils';
import { joinWaitlist, submitBookingRequest } from '../services/labService';
import { InstrumentVisual } from './InstrumentVisual';

interface BookingEngineModalProps {
  open: boolean;
  initialEquipment?: Equipment | null;
  initialDate?: string;
  equipmentList: Equipment[];
  bookings: Booking[];
  profile: UserProfile;
  isAdmin?: boolean;
  seedingBusy?: boolean;
  onSeedDemo?: () => Promise<void>;
  onClose: () => void;
  onSuccess: (title: string, description?: string) => void;
  onError: (title: string, description?: string) => void;
}

type WizardStep = 1 | 2 | 3 | 4;

export const BookingEngineModal: React.FC<BookingEngineModalProps> = ({
  open,
  initialEquipment,
  initialDate,
  equipmentList,
  bookings,
  profile,
  isAdmin = false,
  seedingBusy = false,
  onSeedDemo,
  onClose,
  onSuccess,
  onError,
}) => {
  const [step, setStep] = useState<WizardStep>(1);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>(
    initialEquipment?.id || equipmentList[0]?.id || ''
  );
  const [instrumentMenuOpen, setInstrumentMenuOpen] = useState(false);
  const [instrumentSearch, setInstrumentSearch] = useState('');
  const [date, setDate] = useState<string>(initialDate || getTodayIso());
  const [startTime, setStartTime] = useState<string>('09:00');
  const [endTime, setEndTime] = useState<string>('10:30');
  const [purpose, setPurpose] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedMode, setConfirmedMode] = useState<'booking' | 'waitlist'>('booking');

  React.useEffect(() => {
    if (open) {
      setStep(1);
      setConfirmedMode('booking');
      setInstrumentMenuOpen(false);
      setInstrumentSearch('');
      setDate(initialDate || getTodayIso());
    }
  }, [open, initialDate]);

  React.useEffect(() => {
    if (initialEquipment?.id) {
      setSelectedEquipmentId(initialEquipment.id);
    } else if (
      equipmentList.length > 0 &&
      (!selectedEquipmentId || !equipmentList.some((e) => e.id === selectedEquipmentId))
    ) {
      setSelectedEquipmentId(equipmentList[0].id);
    }
  }, [initialEquipment, equipmentList, selectedEquipmentId]);

  const selectedEquipment = useMemo(
    () => equipmentList.find((e) => e.id === selectedEquipmentId) || null,
    [equipmentList, selectedEquipmentId]
  );

  const filteredEquipmentOptions = useMemo(() => {
    const q = instrumentSearch.trim().toLowerCase();
    if (!q) return equipmentList;
    return equipmentList.filter(
      (eq) =>
        eq.name.toLowerCase().includes(q) ||
        eq.equipmentCode.toLowerCase().includes(q) ||
        eq.category.toLowerCase().includes(q) ||
        eq.location.toLowerCase().includes(q)
    );
  }, [equipmentList, instrumentSearch]);

  const dayBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.equipmentId === selectedEquipmentId &&
          b.date === date &&
          (b.status === 'Approved' || b.status === 'Pending')
      ),
    [bookings, selectedEquipmentId, date]
  );

  const timeConflictOrUnavailable = useMemo(() => {
    if (!selectedEquipment) return null;
    if (selectedEquipment.status === 'Under Maintenance' || selectedEquipment.status === 'Offline') {
      return `${selectedEquipment.name} is ${selectedEquipment.status}.`;
    }
    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);
    if (endMin <= startMin) return 'End time must be after start time.';
    const dur = endMin - startMin;
    if (dur < selectedEquipment.minBookingMinutes || dur > selectedEquipment.maxBookingMinutes) {
      return `Allowed duration: ${formatDuration(selectedEquipment.minBookingMinutes)} to ${formatDuration(selectedEquipment.maxBookingMinutes)}.`;
    }
    const conflict = dayBookings.find(
      (b) => b.status === 'Approved' && hasTimeOverlap(startMin, endMin, b.startMinutes, b.endMinutes)
    );
    if (conflict) {
      return `Conflicts with Approved slot (${conflict.startTime}–${conflict.endTime}).`;
    }
    return null;
  }, [selectedEquipment, startTime, endTime, dayBookings]);

  const validationError = useMemo(() => {
    if (!selectedEquipment) return 'Select an instrument from the inventory.';
    if (!purpose.trim()) return null;
    return validateBookingRequest({
      equipment: selectedEquipment,
      date,
      startTime,
      endTime,
      purpose,
      existingBookings: bookings,
    });
  }, [selectedEquipment, date, startTime, endTime, purpose, bookings]);

  if (!open) return null;

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);

  const handleSelectSlotTile = (slotStartStr: string) => {
    const minDur = selectedEquipment?.minBookingMinutes || 30;
    const maxDur = selectedEquipment?.maxBookingMinutes || 240;
    const defaultDur = Math.max(minDur, Math.min(90, maxDur));
    const rawStart = timeToMinutes(slotStartStr);
    const clampedStart = Math.min(rawStart, 21 * 60 - minDur);
    const nextEnd = Math.min(21 * 60, clampedStart + defaultDur);
    setStartTime(minutesToTime(clampedStart));
    setEndTime(minutesToTime(nextEnd));
  };

  const handleApplyDuration = (mins: number) => {
    const nextEnd = Math.min(21 * 60, startMin + mins);
    setEndTime(minutesToTime(nextEnd));
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEquipment) return;

    const fullErr = validateBookingRequest({
      equipment: selectedEquipment,
      date,
      startTime,
      endTime,
      purpose,
      existingBookings: bookings,
    });

    if (fullErr) {
      onError('Validation Error', fullErr);
      return;
    }

    setSubmitting(true);
    try {
      await submitBookingRequest({
        equipment: selectedEquipment,
        userId: profile.uid,
        userName: profile.displayName,
        date,
        startTime,
        endTime,
        purpose,
        existingBookings: bookings,
      });
      setConfirmedMode('booking');
      setStep(4);
      onSuccess(
        'Reservation Request Submitted',
        `${selectedEquipment.name} requested for ${date} (${startTime}–${endTime}).`
      );
    } catch (err) {
      onError('Booking Failed', err instanceof Error ? err.message : 'Unable to submit reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinWaitlist = async () => {
    if (!selectedEquipment) return;
    if (purpose.trim().length < 3) {
      onError('Purpose Required', 'Please briefly describe your experiment purpose before joining the waitlist.');
      return;
    }
    setSubmitting(true);
    try {
      await joinWaitlist({
        equipment: selectedEquipment,
        userId: profile.uid,
        userName: profile.displayName,
        date,
        preferredStartTime: startTime,
        preferredEndTime: endTime,
        purpose,
      });
      setConfirmedMode('waitlist');
      setStep(4);
      onSuccess(
        'Added to Smart Waitlist',
        `You will be notified if ${selectedEquipment.name} opens on ${date}.`
      );
    } catch (err) {
      onError('Waitlist Error', err instanceof Error ? err.message : 'Could not join waitlist.');
    } finally {
      setSubmitting(false);
    }
  };

  const canWaitlist =
    selectedEquipment &&
    (selectedEquipment.status === 'Under Maintenance' ||
      selectedEquipment.status === 'Offline' ||
      dayBookings.some(
        (b) =>
          b.status === 'Approved' &&
          hasTimeOverlap(startMin, endMin, b.startMinutes, b.endMinutes)
      ));

  const stepTitles: { num: WizardStep; label: string }[] = [
    { num: 1, label: 'Instrument' },
    { num: 2, label: 'Time Slot' },
    { num: 3, label: 'Protocol' },
    { num: 4, label: 'Confirmed' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="glass-panel rounded-3xl max-w-3xl w-full p-6 sm:p-7 my-8 space-y-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-[#84CC16]">
              Atomic Booking Engine
            </p>
            <h3 className="font-display text-xl font-bold text-[#F9FAFB] mt-0.5">
              Reserve Laboratory Session
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setPurpose('');
              onClose();
            }}
            className="text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Step Bar */}
        <div className="grid grid-cols-4 gap-2">
          {stepTitles.map((s) => {
            const active = step === s.num;
            const passed = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                disabled={step === 4 || s.num === 4 || (s.num > 1 && !selectedEquipment)}
                onClick={() => {
                  if (s.num < 4 && step < 4) setStep(s.num);
                }}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer disabled:cursor-default ${
                  active
                    ? 'bg-[#84CC16]/15 border-[#84CC16]/55 text-[#F9FAFB]'
                    : passed
                      ? 'bg-[#6366F1]/12 border-[#6366F1]/35 text-[#F9FAFB]'
                      : 'bg-[#0B101B]/60 border-white/8 text-[#9CA3AF]'
                }`}
              >
                <span className="font-mono text-[10px] block opacity-80">0{s.num}</span>
                <span className="text-xs font-semibold block truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* STEP 1: Custom Searchable Laboratory Instrument Dropdown + Date Selection */}
        {step === 1 && (
          <div className="space-y-5">
            {equipmentList.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#0B101B]/80 border border-white/10 text-center space-y-3">
                <Database className="w-8 h-8 text-[#84CC16] mx-auto" />
                <p className="text-sm font-bold text-[#F9FAFB]">
                  No Laboratory Instruments Found
                </p>
                <p className="text-xs text-[#9CA3AF] max-w-md mx-auto leading-relaxed">
                  {isAdmin
                    ? 'Your Firestore equipment inventory is currently empty. Load the 8 sample calibrated instruments or add custom instruments in Explorer.'
                    : 'No instruments are currently available in inventory. Ask your Laboratory Administrator to add instruments or load the lab dataset.'}
                </p>
                {isAdmin && onSeedDemo && (
                  <button
                    type="button"
                    disabled={seedingBusy}
                    onClick={onSeedDemo}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-60 text-[#111827] text-xs font-bold cursor-pointer"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>{seedingBusy ? 'Loading Instruments...' : 'Load 8 Sample Instruments'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="relative">
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                    Laboratory Instrument ({equipmentList.length} available)
                  </label>

                  <button
                    type="button"
                    onClick={() => setInstrumentMenuOpen((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/15 hover:border-[#84CC16]/60 rounded-xl text-sm text-[#F9FAFB] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                  >
                    <span className="truncate flex items-center gap-2">
                      {selectedEquipment ? (
                        <>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              selectedEquipment.status === 'Available'
                                ? 'bg-[#84CC16]'
                                : selectedEquipment.status === 'In Use'
                                  ? 'bg-[#6366F1]'
                                  : 'bg-amber-400'
                            }`}
                          />
                          <span className="font-medium truncate">{selectedEquipment.name}</span>
                          <span className="font-mono text-xs text-[#9CA3AF] shrink-0">
                            ({selectedEquipment.equipmentCode})
                          </span>
                        </>
                      ) : (
                        <span className="text-[#9CA3AF]">Select an instrument...</span>
                      )}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#9CA3AF] shrink-0 transition-transform ${
                        instrumentMenuOpen ? 'rotate-180 text-[#84CC16]' : ''
                      }`}
                    />
                  </button>

                  {instrumentMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setInstrumentMenuOpen(false)}
                      />
                      <div className="absolute left-0 right-0 mt-2 z-30 rounded-2xl bg-[#0B101B] border border-white/15 shadow-2xl overflow-hidden">
                      <div className="p-2 border-b border-white/8 flex items-center gap-2">
                        <Search className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0 ml-1" />
                        <input
                          type="text"
                          value={instrumentSearch}
                          onChange={(e) => setInstrumentSearch(e.target.value)}
                          placeholder="Filter by name, code, room..."
                          className="w-full bg-transparent text-xs text-[#F9FAFB] placeholder-[#9CA3AF]/60 focus:outline-none py-1"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto divide-y divide-white/6">
                        {filteredEquipmentOptions.length === 0 ? (
                          <div className="p-4 text-xs text-[#9CA3AF] text-center">
                            No matching instrument
                          </div>
                        ) : (
                          filteredEquipmentOptions.map((eq) => {
                            const isSelected = eq.id === selectedEquipmentId;
                            return (
                              <button
                                key={eq.id}
                                type="button"
                                onClick={() => {
                                  setSelectedEquipmentId(eq.id);
                                  setInstrumentMenuOpen(false);
                                }}
                                className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#84CC16]/15 text-[#F9FAFB]'
                                    : 'hover:bg-white/6 text-[#F9FAFB]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`w-2 h-2 rounded-full shrink-0 ${
                                        eq.status === 'Available'
                                          ? 'bg-[#84CC16]'
                                          : eq.status === 'In Use'
                                            ? 'bg-[#6366F1]'
                                            : 'bg-amber-400'
                                      }`}
                                    />
                                    <span className="text-xs font-semibold truncate">{eq.name}</span>
                                  </div>
                                  <p className="text-[11px] font-mono text-[#9CA3AF] truncate pl-4 mt-0.5">
                                    {eq.equipmentCode} · {eq.location} · {eq.status}
                                  </p>
                                </div>
                                {isSelected && <Check className="w-4 h-4 text-[#84CC16] shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                    </>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                    Reservation Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    min={getTodayIso()}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/15 rounded-xl text-sm text-[#F9FAFB] font-mono focus:outline-none focus:border-[#84CC16]/60"
                  />
                </div>
              </div>
            )}

            {selectedEquipment && (
              <div className="p-4 rounded-2xl bg-[#0B101B]/80 border border-white/8 grid sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-4 rounded-xl overflow-hidden">
                  <InstrumentVisual
                    imageUrl={selectedEquipment.imageUrl}
                    name={selectedEquipment.name}
                    code={selectedEquipment.equipmentCode}
                    className="w-full h-28"
                  />
                </div>
                <div className="sm:col-span-8 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[#6366F1]">{selectedEquipment.equipmentCode}</span>
                    <span
                      className={`font-mono ${
                        selectedEquipment.status === 'Available'
                          ? 'text-[#84CC16]'
                          : 'text-amber-400'
                      }`}
                    >
                      ● {selectedEquipment.status}
                    </span>
                  </div>
                  <p className="font-display text-base font-bold text-[#F9FAFB]">
                    {selectedEquipment.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#9CA3AF]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#84CC16]" />
                      {selectedEquipment.location}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="w-3.5 h-3.5 text-[#6366F1]" />
                      {formatDuration(selectedEquipment.minBookingMinutes)}–
                      {formatDuration(selectedEquipment.maxBookingMinutes)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedEquipment}
                onClick={() => {
                  setInstrumentMenuOpen(false);
                  setStep(2);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-45 text-[#111827] text-xs font-bold cursor-pointer"
              >
                <span>Select Time Slot</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Animated Available Time Slot Matrix */}
        {step === 2 && selectedEquipment && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#F9FAFB]">
                  Interactive 30-Min Window Matrix · <span className="font-mono text-[#84CC16]">{date}</span>
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Click any open slot block to set start time, or fine-tune using quick duration presets.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="text-[#84CC16]">■ Selected</span>
                <span className="text-amber-400">■ Pending</span>
                <span className="text-rose-400">■ Locked</span>
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 max-h-56 overflow-y-auto p-1">
              {TIME_SLOTS_30M.slice(0, -1).map((slotStr) => {
                const slotStart = timeToMinutes(slotStartStrFix(slotStr));
                const slotEnd = slotStart + 30;
                const approvedBlock = dayBookings.find(
                  (b) =>
                    b.status === 'Approved' &&
                    hasTimeOverlap(slotStart, slotEnd, b.startMinutes, b.endMinutes)
                );
                const pendingBlock = dayBookings.find(
                  (b) =>
                    b.status === 'Pending' &&
                    hasTimeOverlap(slotStart, slotEnd, b.startMinutes, b.endMinutes)
                );
                const isSelected = slotStart >= startMin && slotEnd <= endMin;

                return (
                  <motion.button
                    key={slotStr}
                    type="button"
                    whileHover={{ scale: approvedBlock ? 1 : 1.03 }}
                    whileTap={{ scale: approvedBlock ? 1 : 0.97 }}
                    onClick={() => handleSelectSlotTile(slotStr)}
                    className={`py-2 px-2 rounded-xl border font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                      approvedBlock
                        ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                        : isSelected
                          ? 'bg-[#84CC16] border-[#84CC16] text-[#111827] font-bold shadow-md shadow-[#84CC16]/20'
                          : pendingBlock
                            ? 'bg-amber-950/35 border-amber-500/40 text-amber-200'
                            : 'bg-[#0B101B] border-white/10 text-[#F9FAFB] hover:border-[#84CC16]/50'
                    }`}
                  >
                    {slotStr}
                  </motion.button>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-white/8 items-end">
              <div>
                <label className="block text-[11px] font-medium text-[#9CA3AF] mb-1">
                  Start Time
                </label>
                <select
                  value={startTime}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartTime(nextStart);
                    const nextStartMin = timeToMinutes(nextStart);
                    if (nextStartMin >= endMin) {
                      const minDur = selectedEquipment?.minBookingMinutes || 30;
                      setEndTime(minutesToTime(Math.min(21 * 60, nextStartMin + minDur)));
                    }
                  }}
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-xs text-[#F9FAFB] font-mono"
                >
                  {TIME_SLOTS_30M.slice(0, -1).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#9CA3AF] mb-1">
                  End Time
                </label>
                <select
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B101B] border border-white/10 rounded-xl text-xs text-[#F9FAFB] font-mono"
                >
                  {TIME_SLOTS_30M.slice(1).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[30, 60, 120, 180].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    disabled={
                      mins < selectedEquipment.minBookingMinutes ||
                      mins > selectedEquipment.maxBookingMinutes
                    }
                    onClick={() => handleApplyDuration(mins)}
                    className="px-2.5 py-2 rounded-lg bg-[#0B101B] border border-white/10 hover:border-[#6366F1]/60 disabled:opacity-35 text-[11px] font-mono text-[#F9FAFB] cursor-pointer"
                  >
                    {formatDuration(mins)}
                  </button>
                ))}
              </div>
            </div>

            {timeConflictOrUnavailable && (
              <div className="p-3.5 rounded-2xl bg-amber-950/35 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  {timeConflictOrUnavailable} You can pick another slot or continue to Step 3 to join the Smart Waitlist.
                </span>
              </div>
            )}

            <div className="flex justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-xl bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold cursor-pointer"
              >
                <span>Enter Protocol</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Purpose & Submit / Waitlist */}
        {step === 3 && selectedEquipment && (
          <form onSubmit={handleSubmitBooking} className="space-y-5">
            <div className="p-4 rounded-2xl bg-[#0B101B]/80 border border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-[#F9FAFB]">{selectedEquipment.name}</p>
                <p className="text-[#9CA3AF] mt-0.5">
                  {selectedEquipment.equipmentCode} · {selectedEquipment.location}
                </p>
              </div>
              <div className="text-right font-mono">
                <p className="text-[#84CC16]">{date}</p>
                <p className="text-[#F9FAFB]">
                  {startTime} – {endTime}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                Experiment Purpose & Protocol Summary
              </label>
              <textarea
                rows={4}
                required
                minLength={3}
                maxLength={500}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Describe sample type, assay protocol, reagent constraints, or measurement objective..."
                className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] placeholder-[#9CA3AF]/60 focus:outline-none focus:border-[#84CC16]/60"
              />
            </div>

            {(timeConflictOrUnavailable || validationError) && (
              <div className="p-3.5 rounded-2xl bg-amber-950/35 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>{timeConflictOrUnavailable || validationError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 rounded-xl bg-[#0B101B] border border-white/10 text-[#9CA3AF] text-xs font-semibold cursor-pointer"
              >
                Adjust Slot
              </button>

              <div className="flex flex-wrap items-center gap-3">
                {canWaitlist && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleJoinWaitlist}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#111827] text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    <ListPlus className="w-4 h-4" />
                    <span>Join Waitlist Instead</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={submitting || Boolean(timeConflictOrUnavailable)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-45 text-[#111827] text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{submitting ? 'Submitting...' : 'Submit Booking Request'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* STEP 4: Animated Booking Confirmation */}
        {step === 4 && selectedEquipment && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-6 text-center space-y-5"
          >
            <div className="w-16 h-16 rounded-2xl bg-[#84CC16]/15 border border-[#84CC16]/40 mx-auto flex items-center justify-center text-[#84CC16]">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#84CC16]">
                {confirmedMode === 'booking' ? 'Reservation Queued' : 'Waitlist Confirmed'}
              </p>
              <h4 className="font-display text-2xl font-extrabold text-[#F9FAFB] mt-1">
                {confirmedMode === 'booking'
                  ? 'Request Submitted Successfully'
                  : 'Added to Smart Waitlist'}
              </h4>
              <p className="text-xs text-[#9CA3AF] mt-2 max-w-md mx-auto leading-relaxed">
                {selectedEquipment.name} ·{' '}
                <span className="font-mono text-[#F9FAFB]">
                  {date} ({startTime}–{endTime})
                </span>
                . {confirmedMode === 'booking'
                  ? 'A Laboratory Administrator will atomically lock this slot upon review.'
                  : 'You will receive an instant alert if this window opens.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPurpose('');
                  setStep(1);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#0B101B] border border-white/10 text-[#F9FAFB] text-xs font-semibold cursor-pointer"
              >
                Book Another
              </button>
              <button
                type="button"
                onClick={() => {
                  setPurpose('');
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};

function slotStartStrFix(slotStr: string): string {
  return slotStr;
}
