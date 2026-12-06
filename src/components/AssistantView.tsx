import React, { useEffect, useState } from 'react';
import { Bot, Calendar, Info, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { AssistantResponse, Booking, Equipment } from '../types/lab';
import { getTodayIso } from '../lib/bookingUtils';
import { MagneticButton, TiltCard } from './MotionPrimitives';

interface AssistantViewProps {
  equipment: Equipment[];
  bookings: Booking[];
  onBookEquipment: (eq: Equipment, date?: string) => void;
  onInspectEquipment: (eq: Equipment) => void;
}

interface TurnEntry {
  id: string;
  query: string;
  targetDate: string;
  response?: AssistantResponse;
  error?: string;
}

const EXAMPLE_PROMPTS = [
  'I need to observe cell structures and capture high-resolution images.',
  'I want to measure UV-Vis absorbance spectra of nanoparticle solutions.',
  'I need to amplify DNA fragments across 96 samples with fluorescence readout.',
  'I need to run tensile fracture testing on a polymer composite specimen.',
];

const StreamingReveal: React.FC<{ text: string }> = ({ text }) => {
  const [visible, setVisible] = useState('');
  useEffect(() => {
    setVisible('');
    let idx = 0;
    const step = Math.max(3, Math.ceil(text.length / 40));
    const timer = window.setInterval(() => {
      idx = Math.min(text.length, idx + step);
      setVisible(text.slice(0, idx));
      if (idx >= text.length) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [text]);
  return <span>{visible}</span>;
};

export const AssistantView: React.FC<AssistantViewProps> = ({
  equipment,
  bookings,
  onBookEquipment,
  onInspectEquipment,
}) => {
  const [prompt, setPrompt] = useState('');
  const [targetDate, setTargetDate] = useState(getTodayIso());
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<TurnEntry[]>([]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    const turnId = `turn_${Date.now()}`;
    const currentHistory = turns.flatMap((t) => {
      const items: { role: 'user' | 'assistant'; content: string }[] = [
        { role: 'user', content: t.query },
      ];
      if (t.response) {
        items.push({ role: 'assistant', content: t.response.summary });
      }
      return items;
    });

    setTurns((prev) => [...prev, { id: turnId, query: trimmed, targetDate }]);
    setPrompt('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          targetDate,
          equipment: equipment.map((eq) => ({
            id: eq.id,
            equipmentCode: eq.equipmentCode,
            name: eq.name,
            category: eq.category,
            status: eq.status,
            location: eq.location,
            specs: eq.specs,
            description: eq.description,
            operatingInstructions: eq.operatingInstructions,
            minBookingMinutes: eq.minBookingMinutes,
            maxBookingMinutes: eq.maxBookingMinutes,
            usageHours: eq.usageHours,
            maintenanceThresholdHours: eq.maintenanceThresholdHours,
          })),
          bookings: bookings
            .filter((b) => b.status === 'Approved' || b.status === 'Pending')
            .map((b) => ({
              equipmentId: b.equipmentId,
              date: b.date,
              startTime: b.startTime,
              endTime: b.endTime,
              status: b.status,
            })),
          history: currentHistory,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to get recommendation from LabSync Intelligence.');
      }

      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, response: data as AssistantResponse } : t))
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI assistant.';
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, error: msg } : t)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#6366F1] tracking-wide mb-1.5">
            AI Resource Orchestration
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB] flex items-center gap-3">
            <Bot className="w-7 h-7 text-[#84CC16]" />
            <span>LabSync Intelligence</span>
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Describe your experiment in natural language to match calibrated instruments and open reservation slots.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label className="text-[#9CA3AF] font-mono">Target Date:</label>
          <input
            type="date"
            value={targetDate}
            min={getTodayIso()}
            onChange={(e) => setTargetDate(e.target.value)}
            className="px-3 py-2 glass-surface rounded-xl text-[#F9FAFB] font-mono"
          />
        </div>
      </div>

      {/* Grounding Notice */}
      <div className="p-4 rounded-2xl glass-surface border-[#6366F1]/25 flex items-start gap-3 text-xs text-[#9CA3AF]">
        <Info className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          LabSync Intelligence grounds recommendations strictly against your live Firestore inventory (
          <span className="font-mono text-[#84CC16]">{equipment.length} instruments</span> indexed).
          Suggestions remain advisory until submitted and locked through the Booking Engine.
        </p>
      </div>

      {/* Prompt Composer */}
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 rounded-3xl glass-surface space-y-4">
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Example: I need to observe cell structures and capture high-resolution fluorescence images..."
          className="w-full px-4 py-3 bg-[#0B101B] border border-white/10 rounded-2xl text-sm text-[#F9FAFB] placeholder-[#9CA3AF]/60 focus:outline-none focus:border-[#84CC16]/60"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setPrompt(ex)}
                className="text-left text-[11px] px-3 py-1.5 rounded-xl bg-[#0B101B] hover:bg-[#6366F1]/15 border border-white/8 hover:border-[#6366F1]/40 text-[#9CA3AF] hover:text-[#F9FAFB] transition-colors cursor-pointer"
              >
                {ex.length > 52 ? `${ex.slice(0, 52)}...` : ex}
              </button>
            ))}
          </div>

          <MagneticButton
            type="submit"
            disabled={loading || prompt.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-50 text-[#111827] text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{loading ? 'Analyzing Inventory...' : 'Match Equipment'}</span>
          </MagneticButton>
        </div>
      </form>

      {/* Conversation Turns */}
      <div className="space-y-6">
        {turns.map((turn) => (
          <div key={turn.id} className="p-6 rounded-3xl glass-surface space-y-5">
            <div className="pb-4 border-b border-white/8">
              <p className="text-[11px] font-mono text-[#84CC16] mb-1">
                Experiment Query · Target Date {turn.targetDate}
              </p>
              <p className="text-sm font-semibold text-[#F9FAFB]">{turn.query}</p>
            </div>

            {!turn.response && !turn.error && (
              <div className="py-6 flex items-center gap-3 text-xs text-[#9CA3AF]">
                <Sparkles className="w-4 h-4 text-[#84CC16]" />
                <span>Evaluating equipment specifications and live schedule records...</span>
              </div>
            )}

            {turn.error && (
              <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{turn.error}</span>
              </div>
            )}

            {turn.response && (
              <div className="space-y-5">
                <p className="text-sm text-[#F9FAFB] leading-relaxed">
                  <StreamingReveal text={turn.response.summary} />
                </p>

                {turn.response.recommendations.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {turn.response.recommendations.map((rec) => {
                      const matchedEq = equipment.find((e) => e.id === rec.equipmentId);
                      return (
                        <TiltCard
                          key={rec.equipmentId}
                          glowColor={rec.isImmediatelyBookable ? 'lime' : 'violet'}
                          className="p-5 rounded-2xl bg-[#0B101B]/90 border border-white/10 hover:border-[#84CC16]/45 flex flex-col justify-between space-y-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs font-mono">
                              <span className="text-[#6366F1]">{rec.equipmentCode}</span>
                              <span
                                className={
                                  rec.isImmediatelyBookable ? 'text-[#84CC16]' : 'text-amber-400'
                                }
                              >
                                {rec.isImmediatelyBookable
                                  ? '● Bookable'
                                  : '▲ Constrained / Alternative'}
                              </span>
                            </div>
                            <h4 className="font-display text-base font-bold text-[#F9FAFB]">
                              {rec.name}
                            </h4>
                            <p className="text-xs text-[#9CA3AF] leading-relaxed">
                              {rec.suitabilityReason}
                            </p>
                            <p className="text-[11px] font-mono text-[#9CA3AF] leading-relaxed">
                              Specs: {rec.specsMatch}
                            </p>
                            <p className="text-xs text-[#F9FAFB]">
                              <span className="text-[#9CA3AF]">Availability:</span>{' '}
                              {rec.availabilitySummary}
                            </p>
                            {rec.alternativeNote && (
                              <p className="text-xs text-amber-300/90">{rec.alternativeNote}</p>
                            )}
                          </div>

                          {matchedEq && (
                            <div className="flex items-center gap-2 pt-3 border-t border-white/8">
                              <button
                                type="button"
                                onClick={() => onInspectEquipment(matchedEq)}
                                className="flex-1 py-2 px-3 bg-[#111827] hover:bg-white/8 border border-white/10 text-[#F9FAFB] text-xs font-semibold rounded-xl cursor-pointer"
                              >
                                Inspect Specs
                              </button>
                              <button
                                type="button"
                                onClick={() => onBookEquipment(matchedEq, turn.targetDate)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
                              >
                                <Calendar className="w-3.5 h-3.5" />
                                <span>
                                  {matchedEq.status === 'Under Maintenance' ||
                                  matchedEq.status === 'Offline'
                                    ? 'Join Waitlist'
                                    : 'Reserve Slot'}
                                </span>
                              </button>
                            </div>
                          )}
                        </TiltCard>
                      );
                    })}
                  </div>
                )}

                {turn.response.safetyAndPrepNotes && (
                  <div className="p-4 rounded-2xl bg-[#0B101B]/80 border border-white/8 text-xs text-[#9CA3AF]">
                    <span className="font-semibold text-[#F9FAFB] block mb-1">
                      Preparation & Safety Notes
                    </span>
                    {turn.response.safetyAndPrepNotes}
                  </div>
                )}

                <p className="text-[11px] text-[#9CA3AF] border-t border-white/8 pt-3">
                  Advisory Notice: {turn.response.reservationDisclaimer}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
