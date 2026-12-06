import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  Calendar,
  Maximize2,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { AssistantResponse, Booking, Equipment } from '../types/lab';
import { getTodayIso } from '../lib/bookingUtils';

interface FloatingAssistantProps {
  equipment: Equipment[];
  bookings: Booking[];
  onBookEquipment: (eq: Equipment, date?: string) => void;
  onInspectEquipment: (eq: Equipment) => void;
  onOpenFullView: () => void;
}

interface TurnEntry {
  id: string;
  query: string;
  targetDate: string;
  response?: AssistantResponse;
  error?: string;
}

const QUICK_PROMPTS = [
  'Observe cell structures & fluorescence imaging',
  'UV-Vis absorbance of nanoparticles',
  '96-well DNA qPCR amplification',
  'Tensile polymer fracture test',
];

const TypewriterText: React.FC<{ text: string }> = ({ text }) => {
  const [shown, setShown] = useState('');
  useEffect(() => {
    setShown('');
    let idx = 0;
    const step = Math.max(2, Math.ceil(text.length / 45));
    const timer = window.setInterval(() => {
      idx = Math.min(text.length, idx + step);
      setShown(text.slice(0, idx));
      if (idx >= text.length) window.clearInterval(timer);
    }, 18);
    return () => window.clearInterval(timer);
  }, [text]);
  return <span>{shown}</span>;
};

export const FloatingAssistant: React.FC<FloatingAssistantProps> = ({
  equipment,
  bookings,
  onBookEquipment,
  onInspectEquipment,
  onOpenFullView,
}) => {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [targetDate, setTargetDate] = useState(getTodayIso());
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<TurnEntry[]>([]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    const turnId = `fturn_${Date.now()}`;
    const currentHistory = turns.flatMap((t) => {
      const items: { role: 'user' | 'assistant'; content: string }[] = [
        { role: 'user', content: t.query },
      ];
      if (t.response) items.push({ role: 'assistant', content: t.response.summary });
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
        throw new Error(data?.error || 'Failed to get recommendation.');
      }
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, response: data as AssistantResponse } : t))
      );
    } catch (err) {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? { ...t, error: err instanceof Error ? err.message : 'Unable to reach LabSync AI.' }
            : t
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Launcher Button */}
      <div className="fixed bottom-5 right-5 z-40">
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setOpen((prev) => !prev)}
          className="group flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-2xl bg-[#111827]/95 border border-[#6366F1]/50 hover:border-[#84CC16]/70 shadow-2xl shadow-[#6366F1]/25 backdrop-blur-xl cursor-pointer transition-colors"
          aria-label="Toggle LabSync Intelligence Assistant"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#84CC16] flex items-center justify-center text-[#111827]">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="text-left hidden sm:block">
            <p className="text-xs font-bold text-[#F9FAFB] leading-none">LabSync Intelligence</p>
            <p className="text-[10px] font-mono text-[#84CC16] mt-1 leading-none">
              {loading ? 'Analyzing inventory...' : `${equipment.length} instruments indexed`}
            </p>
          </div>
        </motion.button>
      </div>

      {/* Expandable Floating Conversational Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-20 right-5 z-50 w-[calc(100vw-2.5rem)] sm:w-[440px] max-h-[75vh] rounded-3xl glass-panel shadow-2xl border border-[#6366F1]/35 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#0B101B]/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#6366F1]/20 border border-[#6366F1]/40 flex items-center justify-center text-[#84CC16]">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#F9FAFB]">
                    LabSync Intelligence
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="flex gap-0.5 items-end h-2.5">
                      <span
                        className={`w-0.5 rounded-full bg-[#84CC16] transition-all ${
                          loading ? 'h-2.5 animate-bounce' : 'h-1.5'
                        }`}
                      />
                      <span
                        className={`w-0.5 rounded-full bg-[#6366F1] transition-all ${
                          loading ? 'h-2 animate-bounce' : 'h-2.5'
                        }`}
                      />
                      <span
                        className={`w-0.5 rounded-full bg-[#84CC16] transition-all ${
                          loading ? 'h-2.5 animate-bounce' : 'h-1'
                        }`}
                      />
                    </span>
                    <span className="text-[10px] font-mono text-[#9CA3AF]">
                      {loading ? 'Querying Gemini...' : 'Live Inventory Grounded'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenFullView();
                  }}
                  title="Expand Full Workspace"
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F9FAFB] hover:bg-white/8 cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F9FAFB] hover:bg-white/8 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {turns.length === 0 ? (
                <div className="space-y-4 py-2">
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Describe your assay, imaging resolution, or materials test. I match grounded
                    laboratory instruments and live open slots.
                  </p>
                  <div className="space-y-2">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                      Suggested Experiment Prompts
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {QUICK_PROMPTS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setPrompt(q)}
                          className="text-left text-xs px-3 py-2 rounded-xl bg-[#0B101B]/80 hover:bg-[#6366F1]/15 border border-white/8 hover:border-[#6366F1]/40 text-[#F9FAFB] transition-colors cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                turns.map((turn) => (
                  <div key={turn.id} className="space-y-3">
                    <div className="ml-6 p-3 rounded-2xl bg-[#6366F1]/18 border border-[#6366F1]/30 text-xs text-[#F9FAFB]">
                      <span className="font-mono text-[10px] text-[#84CC16] block mb-1">
                        Target {turn.targetDate}
                      </span>
                      {turn.query}
                    </div>

                    {!turn.response && !turn.error && (
                      <div className="p-3 rounded-2xl bg-[#0B101B]/80 border border-white/8 text-xs text-[#9CA3AF] flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#84CC16]" />
                        <span>Matching specs and slot windows...</span>
                      </div>
                    )}

                    {turn.error && (
                      <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
                        <span>{turn.error}</span>
                      </div>
                    )}

                    {turn.response && (
                      <div className="p-3.5 rounded-2xl bg-[#0B101B]/90 border border-white/10 space-y-3">
                        <p className="text-xs text-[#F9FAFB] leading-relaxed">
                          <TypewriterText text={turn.response.summary} />
                        </p>

                        {turn.response.recommendations.map((rec) => {
                          const matchedEq = equipment.find((e) => e.id === rec.equipmentId);
                          return (
                            <div
                              key={rec.equipmentId}
                              className="p-3 rounded-xl bg-[#111827] border border-white/10 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                                <span className="text-[#6366F1]">{rec.equipmentCode}</span>
                                <span
                                  className={
                                    rec.isImmediatelyBookable ? 'text-[#84CC16]' : 'text-amber-400'
                                  }
                                >
                                  {rec.isImmediatelyBookable ? '● Bookable' : '▲ Alternative'}
                                </span>
                              </div>
                              <p className="text-xs font-bold text-[#F9FAFB]">{rec.name}</p>
                              <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                                {rec.suitabilityReason}
                              </p>
                              <p className="text-[11px] font-mono text-[#84CC16]">
                                {rec.availabilitySummary}
                              </p>
                              {matchedEq && (
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => onInspectEquipment(matchedEq)}
                                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0B101B] border border-white/10 text-[11px] font-semibold text-[#F9FAFB] cursor-pointer"
                                  >
                                    Inspect
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onBookEquipment(matchedEq, turn.targetDate)}
                                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-[#84CC16] text-[#111827] text-[11px] font-bold cursor-pointer"
                                  >
                                    <Calendar className="w-3 h-3" />
                                    <span>Reserve</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        <p className="text-[10px] text-[#9CA3AF] pt-1 border-t border-white/6">
                          {turn.response.reservationDisclaimer}
                        </p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="p-3.5 border-t border-white/10 bg-[#0B101B]/90 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#9CA3AF] font-mono">Target Date</span>
                <input
                  type="date"
                  value={targetDate}
                  min={getTodayIso()}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="px-2 py-1 bg-[#111827] border border-white/10 rounded-lg text-[#F9FAFB] font-mono text-[11px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ask about an experiment or instrument..."
                  className="flex-1 px-3 py-2 bg-[#111827] border border-white/10 rounded-xl text-xs text-[#F9FAFB] placeholder-[#9CA3AF]/60 focus:outline-none focus:border-[#84CC16]/60"
                />
                <button
                  type="submit"
                  disabled={loading || prompt.trim().length < 2}
                  className="p-2.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-45 text-[#111827] transition-colors cursor-pointer"
                  aria-label="Send query"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
