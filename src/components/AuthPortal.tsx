import React, { useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  ArrowDownRight,
  ArrowRight,
  Bot,
  CalendarCheck2,
  Cpu,
  Layers,
  Microscope,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { UserRole } from '../types/lab';
import { HeroInstrument3D } from './HeroInstrument3D';
import { MagneticButton, ParticleField, ScrollReveal, TiltCard } from './MotionPrimitives';
import imgMicroscope from '../assets/images/equip_microscope_1796558246637.jpg';
import imgSpectro from '../assets/images/equip_spectrophotometer_1796558247636.jpg';
import imgPcr from '../assets/images/equip_pcr_1796558247574.jpg';
import imgHeroFacility from '../assets/images/hero_lab_facility_1796558245748.jpg';

interface AuthPortalProps {
  onSignIn: (registrationMeta?: {
    displayName: string;
    department: string;
    requestedRole: UserRole;
  }) => Promise<void>;
  loading: boolean;
  authError: string | null;
}

const PREVIEW_INSTRUMENTS = [
  {
    code: 'LAB-MIC-001',
    name: 'Confocal Digital Microscope',
    category: 'Imaging & Microscopy',
    location: 'Bio-Imaging Suite B-204',
    status: 'Available',
    image: imgMicroscope,
    spec: '100x Plan-Apo · 4.2MP sCMOS · 405–640 nm',
  },
  {
    code: 'LAB-SPC-003',
    name: 'UV-Vis Spectrophotometer',
    category: 'Spectroscopy & Optics',
    location: 'Analytical Chemistry C-301',
    status: 'Available',
    image: imgSpectro,
    spec: '190–1100 nm · 1.0 nm Bandwidth · Dual Si',
  },
  {
    code: 'LAB-PCR-005',
    name: 'Real-Time Thermal Cycler',
    category: 'Molecular Biology',
    location: 'Genomics Suite B-210',
    status: 'Available',
    image: imgPcr,
    spec: '96-Well · 6.0 °C/s · 5-Plex Optical Readout',
  },
];

export const AuthPortal: React.FC<AuthPortalProps> = ({ onSignIn, loading, authError }) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [department, setDepartment] = useState('Bioengineering & Core Microscopy');
  const [requestedRole, setRequestedRole] = useState<UserRole>('researcher');
  const [formError, setFormError] = useState<string | null>(null);

  const { scrollYProgress } = useScroll();
  const heroParallaxY = useTransform(scrollYProgress, [0, 0.35], [0, 60]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (mode === 'register') {
      if (displayName.trim().length < 2) {
        setFormError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (department.trim().length < 2) {
        setFormError('Please enter your laboratory or department name.');
        return;
      }
      await onSignIn({
        displayName: displayName.trim(),
        department: department.trim(),
        requestedRole,
      });
    } else {
      await onSignIn();
    }
  };

  return (
    <div className="min-h-screen bg-[#111827] text-[#F9FAFB] relative selection:bg-[#84CC16]/30">
      {/* Minimal Top Floating Bar */}
      <header className="sticky top-0 z-40 h-16 px-6 lg:px-12 bg-[#111827]/80 backdrop-blur-xl border-b border-white/8 flex items-center justify-between gap-8">
        <a href="#top" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#84CC16] to-[#6366F1] p-[1px]">
            <div className="w-full h-full rounded-[7px] bg-[#111827] flex items-center justify-center">
              <Microscope className="w-4 h-4 text-[#84CC16]" />
            </div>
          </div>
          <span className="font-display font-bold text-base tracking-tight text-[#F9FAFB] whitespace-nowrap">
            LabSync AI
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#9CA3AF]">
          <button
            type="button"
            onClick={() => scrollToSection('discover-labsync')}
            className="hover:text-[#F9FAFB] transition-colors whitespace-nowrap cursor-pointer"
          >
            Capabilities
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('equipment-showcase')}
            className="hover:text-[#F9FAFB] transition-colors whitespace-nowrap cursor-pointer"
          >
            Instruments
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('lab-access')}
            className="hover:text-[#F9FAFB] transition-colors whitespace-nowrap cursor-pointer"
          >
            Access Portal
          </button>
        </nav>

        <MagneticButton
          type="button"
          onClick={() => scrollToSection('lab-access')}
          className="px-4 py-2 rounded-lg bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Launch Workspace
        </MagneticButton>
      </header>

      {/* SECTION 1: IMMERSIVE HERO WITH 3D INSTRUMENT & FLOATING TELEMETRY */}
      <section
        id="top"
        className="relative min-h-[calc(100vh-4rem)] flex items-center overflow-hidden bg-spatial-grid"
      >
        <ParticleField className="absolute inset-0 w-full h-full opacity-80" />
        <div
          className="pointer-events-none absolute -top-32 -left-32 w-[540px] h-[540px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #6366F1 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute bottom-0 right-10 w-[480px] h-[480px] rounded-full opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(circle, #84CC16 0%, transparent 70%)' }}
        />

        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 lg:px-12 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 items-center">
          {/* Left Typography & CTAs */}
          <motion.div
            style={{ y: heroParallaxY }}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-7"
          >
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#9CA3AF]">
              <span className="text-[#84CC16] font-semibold">● Live Laboratory Sync</span>
              <span aria-hidden="true">·</span>
              <span>Atomic Firestore Scheduling</span>
              <span aria-hidden="true">·</span>
              <span>Gemini Grounded AI</span>
            </div>

            <h1 className="font-display font-extrabold text-4xl sm:text-6xl xl:text-[68px] leading-[1.03] tracking-tight text-[#F9FAFB]">
              THE FUTURE OF RESEARCH IS{' '}
              <span className="text-[#84CC16] inline-block">CONNECTED.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#9CA3AF] leading-relaxed max-w-xl">
              Orchestrate shared university instrumentation, eliminate booking collisions with
              transactional slot locks, and match experimental protocols using grounded AI
              intelligence.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <MagneticButton
                type="button"
                onClick={() => scrollToSection('lab-access')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-sm font-bold transition-colors shadow-lg shadow-[#84CC16]/15 cursor-pointer"
              >
                <span>Explore Laboratory</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>

              <MagneticButton
                type="button"
                onClick={() => scrollToSection('discover-labsync')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl glass-panel hover:border-[#6366F1]/60 text-[#F9FAFB] text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Discover LabSync AI</span>
                <ArrowDownRight className="w-4 h-4 text-[#6366F1]" />
              </MagneticButton>
            </div>
          </motion.div>

          {/* Right Interactive 3D Scientific Equipment + Floating Glassmorphism Cards */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative flex items-center justify-center min-h-[440px] lg:min-h-[540px]"
          >
            <div className="w-full h-[440px] lg:h-[540px] rounded-2xl border border-white/8 bg-[#0D1322]/60 relative overflow-hidden">
              <HeroInstrument3D className="w-full h-full" />

              {/* Floating Glassmorphism Card 1 */}
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35, duration: 0.5 }}
                className="hidden sm:block absolute top-5 left-5 p-3.5 rounded-xl glass-panel max-w-[220px] pointer-events-none"
              >
                <p className="text-[11px] font-mono text-[#84CC16]">LAB-MIC-001 · ONLINE</p>
                <p className="text-xs font-semibold text-[#F9FAFB] mt-1">
                  Confocal Optical Rig
                </p>
                <p className="text-[11px] text-[#9CA3AF] mt-0.5 font-mono">
                  488 nm Excitation · Ready
                </p>
              </motion.div>

              {/* Floating Glassmorphism Card 2 */}
              <motion.div
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
                className="hidden sm:block absolute bottom-5 right-5 p-3.5 rounded-xl glass-panel max-w-[235px] pointer-events-none"
              >
                <p className="text-[11px] font-mono text-[#6366F1]">CONFLICT GUARD ACTIVE</p>
                <p className="text-xs font-semibold text-[#F9FAFB] mt-1">
                  30-Min Atomic Slot Locking
                </p>
                <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                  Drag to inspect optical assembly
                </p>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION 2: SPATIAL CAPABILITIES BENTO */}
      <section id="discover-labsync" className="py-24 px-6 lg:px-12 max-w-[1440px] mx-auto">
        <ScrollReveal>
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-mono uppercase tracking-widest text-[#84CC16] mb-3">
              01 · Connected Architecture
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F9FAFB]">
              Engineered for high-throughput research labs.
            </h2>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <ScrollReveal delay={0.05} className="md:col-span-7">
            <TiltCard
              glowColor="lime"
              className="h-full p-8 rounded-2xl glass-surface flex flex-col justify-between space-y-6"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#84CC16]/15 border border-[#84CC16]/30 flex items-center justify-center text-[#84CC16]">
                  <CalendarCheck2 className="w-5 h-5" />
                </div>
                <h3 className="font-display text-2xl font-bold text-[#F9FAFB]">
                  Zero-Conflict Transactional Booking
                </h3>
                <p className="text-sm text-[#9CA3AF] leading-relaxed max-w-xl">
                  Every approved reservation claims deterministic 30-minute lock documents inside
                  an atomic Firestore transaction—preventing simultaneous double-bookings while
                  enforcing equipment duration limits and maintenance blocks.
                </p>
              </div>
              <div className="flex flex-wrap gap-6 pt-4 border-t border-white/8 text-xs font-mono text-[#9CA3AF]">
                <span>30-min Slot Precision</span>
                <span>·</span>
                <span>Smart Waitlist Dispatch</span>
                <span>·</span>
                <span>Non-Self-Approval Guard</span>
              </div>
            </TiltCard>
          </ScrollReveal>

          <ScrollReveal delay={0.12} className="md:col-span-5">
            <TiltCard
              glowColor="violet"
              className="h-full p-8 rounded-2xl glass-surface flex flex-col justify-between space-y-6"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center text-[#6366F1]">
                  <Bot className="w-5 h-5" />
                </div>
                <h3 className="font-display text-2xl font-bold text-[#F9FAFB]">
                  LabSync Intelligence AI
                </h3>
                <p className="text-sm text-[#9CA3AF] leading-relaxed">
                  Describe an assay or imaging goal in plain language. Our Gemini-powered assistant
                  matches instruments directly against live Firestore inventory specs and open
                  calendar windows.
                </p>
              </div>
              <p className="text-xs font-mono text-[#6366F1]">
                Server-Side Grounded · Zero Hallucinated Specs
              </p>
            </TiltCard>
          </ScrollReveal>

          <ScrollReveal delay={0.18} className="md:col-span-5">
            <TiltCard
              glowColor="violet"
              className="h-full p-7 rounded-2xl glass-surface space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center text-[#6366F1]">
                <Wrench className="w-5 h-5" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#F9FAFB]">
                Threshold-Driven Maintenance
              </h3>
              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                Track logged operating hours, open fault reports, and service intervals with
                transparent equipment health score rings.
              </p>
            </TiltCard>
          </ScrollReveal>

          <ScrollReveal delay={0.24} className="md:col-span-7">
            <TiltCard
              glowColor="lime"
              className="h-full p-7 rounded-2xl glass-surface space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#84CC16]/15 border border-[#84CC16]/30 flex items-center justify-center text-[#84CC16]">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#F9FAFB]">
                Role-Verified Multi-Lab Operations
              </h3>
              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                Dedicated permissions and telemetry for Researchers, Maintenance Technicians, and
                Laboratory Administrators—all enforced at the database layer.
              </p>
            </TiltCard>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE INSTRUMENT PREVIEW */}
      <section id="equipment-showcase" className="py-20 px-6 lg:px-12 max-w-[1440px] mx-auto">
        <ScrollReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#6366F1] mb-2">
                02 · Core Instrumentation
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F9FAFB]">
                Precision instruments ready to reserve.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('lab-access')}
              className="text-xs font-semibold text-[#84CC16] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Sign in to view all 8 instruments</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PREVIEW_INSTRUMENTS.map((inst, idx) => (
            <ScrollReveal key={inst.code} delay={idx * 0.08}>
              <TiltCard
                glowColor={idx % 2 === 0 ? 'lime' : 'violet'}
                className="group rounded-2xl glass-surface overflow-hidden hover:border-[#84CC16]/45 transition-colors"
              >
                <div className="h-48 overflow-hidden relative bg-[#0B101B]">
                  <img
                    src={inst.image}
                    alt={inst.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-transparent to-transparent" />
                </div>
                <div className="p-6 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#9CA3AF]">{inst.code}</span>
                    <span className="text-[#84CC16]">● {inst.status}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#F9FAFB]">{inst.name}</h3>
                  <p className="text-xs text-[#9CA3AF]">
                    {inst.category} · {inst.location}
                  </p>
                  <p className="text-[11px] font-mono text-[#9CA3AF]/90 pt-2 border-t border-white/8">
                    {inst.spec}
                  </p>
                </div>
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* SECTION 4: AUTHENTICATION & REGISTRATION PORTAL */}
      <section id="lab-access" className="py-24 px-6 lg:px-12 max-w-[1440px] mx-auto">
        <ScrollReveal>
          <div className="grid lg:grid-cols-12 gap-8 items-stretch rounded-3xl overflow-hidden border border-white/10 bg-[#0D1322]">
            <div className="lg:col-span-6 relative p-8 sm:p-12 flex flex-col justify-between min-h-[340px] overflow-hidden">
              <img
                src={imgHeroFacility}
                alt="Connected university research laboratory"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B101B] via-[#0B101B]/80 to-[#0B101B]/50" />

              <div className="relative z-10 flex items-center gap-2 text-xs font-mono text-[#84CC16]">
                <Cpu className="w-4 h-4" />
                <span>INSTITUTIONAL ACCESS PORTAL</span>
              </div>

              <div className="relative z-10 space-y-4 my-8">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F9FAFB]">
                  Enter your live laboratory workspace.
                </h2>
                <p className="text-sm text-[#9CA3AF] leading-relaxed max-w-md">
                  Sign in with Firebase Google Authentication or register your department profile to
                  reserve instruments, run LabSync Intelligence queries, and inspect analytics.
                </p>
              </div>

              <div className="relative z-10 flex items-center gap-2.5 text-xs text-[#9CA3AF]">
                <ShieldCheck className="w-4 h-4 text-[#84CC16] shrink-0" />
                <span>
                  Enforced by Firebase Auth, Role-Based Security Rules & Atomic Transactions
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 p-8 sm:p-12 flex items-center justify-center bg-[#111827]/95">
              <div className="w-full max-w-md">
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B101B] border border-white/8 rounded-xl mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setFormError(null);
                    }}
                    className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'signin'
                        ? 'bg-[#6366F1] text-white'
                        : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setFormError(null);
                    }}
                    className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-[#6366F1] text-white'
                        : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                    }`}
                  >
                    Register Profile
                  </button>
                </div>

                <form onSubmit={handleContinue} className="space-y-4">
                  {mode === 'register' && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Dr. Jordan Patel"
                          maxLength={100}
                          className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] placeholder-[#9CA3AF]/50 focus:outline-none focus:border-[#84CC16]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                          Department / Laboratory Wing
                        </label>
                        <input
                          type="text"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          placeholder="Bioengineering & Core Microscopy"
                          maxLength={120}
                          className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] placeholder-[#9CA3AF]/50 focus:outline-none focus:border-[#84CC16]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                          Requested Role
                        </label>
                        <select
                          value={requestedRole}
                          onChange={(e) => setRequestedRole(e.target.value as UserRole)}
                          className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] focus:outline-none focus:border-[#84CC16]"
                        >
                          <option value="researcher">Researcher / Student (Immediate Access)</option>
                          <option value="technician">Maintenance Technician (Admin Verified)</option>
                          <option value="admin">Laboratory Administrator (Admin Verified)</option>
                        </select>
                      </div>
                    </>
                  )}

                  {(formError || authError) && (
                    <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 leading-relaxed">
                      {formError || authError}
                    </div>
                  )}

                  <MagneticButton
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-60 text-[#111827] text-sm font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                      />
                    </svg>
                    <span>
                      {loading
                        ? 'Authenticating...'
                        : mode === 'signin'
                          ? 'Continue with Google'
                          : 'Register & Continue with Google'}
                    </span>
                    <Sparkles className="w-4 h-4 shrink-0" />
                  </MagneticButton>
                </form>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <footer className="py-8 px-6 lg:px-12 border-t border-white/8 text-xs text-[#9CA3AF] flex flex-col sm:flex-row items-center justify-between gap-4 max-w-[1440px] mx-auto">
        <span>LabSync AI · Smarter Labs. Better Research. Zero Scheduling Conflicts.</span>
        <span className="font-mono">Connected Laboratory Resource Management</span>
      </footer>
    </div>
  );
};
