import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Check,
  ChevronDown,
  LogOut,
  Menu,
  Microscope,
  Plus,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { NavSection, NotificationItem, ToastMessage, UserProfile, UserRole } from '../types/lab';
import { MagneticButton } from './MotionPrimitives';

interface AppShellProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  onChangePreviewRole: (role: UserRole) => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onQuickBook: () => void;
  onLogout: () => Promise<void>;
  toasts: ToastMessage[];
  onDismissToast: (id: string) => void;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  researcher: 'Researcher / Student',
  technician: 'Maintenance Technician',
  admin: 'Laboratory Administrator',
};

export const AppShell: React.FC<AppShellProps> = ({
  profile,
  effectiveRole,
  onChangePreviewRole,
  activeSection,
  onSelectSection,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  onQuickBook,
  onLogout,
  toasts,
  onDismissToast,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { id: NavSection; label: string; roles: UserRole[] }[] = [
    { id: 'dashboard', label: 'Overview', roles: ['researcher', 'technician', 'admin'] },
    { id: 'equipment', label: 'Explorer', roles: ['researcher', 'technician', 'admin'] },
    { id: 'bookings', label: 'Bookings', roles: ['researcher', 'technician', 'admin'] },
    { id: 'calendar', label: 'Calendar', roles: ['researcher', 'technician', 'admin'] },
    { id: 'assistant', label: 'LabSync AI', roles: ['researcher', 'technician', 'admin'] },
    { id: 'analytics', label: 'Analytics', roles: ['researcher', 'technician', 'admin'] },
    { id: 'maintenance', label: 'Health', roles: ['researcher', 'technician', 'admin'] },
    { id: 'admin', label: 'Admin', roles: ['admin'] },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(effectiveRole));

  return (
    <div className="min-h-screen bg-[#111827] text-[#F9FAFB] flex flex-col relative">
      {/* Minimalist Top Spatial Navigation */}
      <header className="sticky top-0 z-40 h-16 px-4 sm:px-6 lg:px-10 bg-[#111827]/85 backdrop-blur-xl border-b border-white/8">
        <div className="max-w-[1440px] h-full mx-auto flex items-center justify-between gap-6">
          {/* Left: Custom Logo Treatment */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#9CA3AF] hover:text-[#F9FAFB] rounded-lg cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('dashboard')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#84CC16] to-[#6366F1] p-[1px]">
                <div className="w-full h-full rounded-[7px] bg-[#111827] flex items-center justify-center">
                  <Microscope className="w-4 h-4 text-[#84CC16]" />
                </div>
              </div>
              <span className="font-display font-bold text-base tracking-tight text-[#F9FAFB] whitespace-nowrap">
                LabSync AI
              </span>
            </button>
          </div>

          {/* Center: Animated Top Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1">
            {visibleNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`relative px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'text-[#F9FAFB]' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="top-nav-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute left-3 right-3 -bottom-[13px] h-[2px] bg-[#84CC16] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Notification Center, Quick Book CTA, Profile Dropdown */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Notification Center */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-xl bg-[#171F2E] border border-white/8 text-[#9CA3AF] hover:text-[#F9FAFB] hover:border-white/20 transition-colors cursor-pointer"
                aria-label="Open notification center"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#84CC16] text-[10px] font-mono font-bold text-[#111827] flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-2xl glass-panel shadow-2xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F9FAFB]">
                        Notification Center ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllRead}
                          className="text-xs text-[#84CC16] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-white/6">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#9CA3AF]">
                          No notifications yet. Activity alerts appear here in real time.
                        </div>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <div
                            key={n.id}
                            onClick={() => {
                              if (!n.read) onMarkNotificationRead(n.id);
                            }}
                            className={`p-3.5 transition-colors cursor-pointer ${
                              n.read ? 'opacity-70 hover:bg-white/4' : 'bg-[#6366F1]/10 hover:bg-[#6366F1]/15'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <p className="text-xs font-semibold text-[#F9FAFB]">{n.title}</p>
                              {!n.read && (
                                <span className="text-[10px] font-mono text-[#84CC16] shrink-0">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#9CA3AF] leading-relaxed">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <MagneticButton
              type="button"
              onClick={onQuickBook}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#84CC16] hover:bg-[#95dc22] text-[#111827] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Book Equipment</span>
              <span className="sm:hidden">Book</span>
            </MagneticButton>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl bg-[#171F2E] border border-white/8 hover:border-white/20 transition-colors cursor-pointer"
              >
                <div className="w-6 h-6 rounded-lg bg-[#6366F1]/25 text-[#F9FAFB] font-mono text-[11px] font-bold flex items-center justify-center">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </div>
                <span className="hidden sm:inline text-xs font-medium text-[#F9FAFB] max-w-[110px] truncate">
                  {profile.displayName.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2.5 w-64 rounded-2xl glass-panel shadow-2xl z-50 p-3 space-y-2">
                    <div className="px-2 py-2 border-b border-white/8">
                      <p className="text-xs font-semibold text-[#F9FAFB] truncate">
                        {profile.displayName}
                      </p>
                      <p className="text-[11px] text-[#9CA3AF] truncate">{profile.email}</p>
                      <p className="text-[11px] font-mono text-[#84CC16] mt-1">
                        {ROLE_LABELS[effectiveRole]}
                      </p>
                    </div>

                    {profile.role === 'admin' && (
                      <div className="px-2 py-1.5 space-y-1 border-b border-white/8">
                        <label className="block text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                          Switch Perspective
                        </label>
                        <select
                          value={effectiveRole}
                          onChange={(e) => {
                            const nextRole = e.target.value as UserRole;
                            onChangePreviewRole(nextRole);
                            if (nextRole !== 'admin' && activeSection === 'admin') {
                              onSelectSection('dashboard');
                            }
                          }}
                          className="w-full px-2.5 py-1.5 bg-[#0B101B] border border-white/10 rounded-lg text-xs text-[#F9FAFB]"
                        >
                          <option value="admin">Administrator</option>
                          <option value="researcher">Researcher View</option>
                          <option value="technician">Technician View</option>
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSelectSection('profile');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#F9FAFB] hover:bg-white/6 transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      <span>Profile & Role Settings</span>
                    </button>

                    {profile.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSection('admin');
                          setProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#F9FAFB] hover:bg-white/6 transition-colors cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#6366F1]" />
                        <span>Admin Console</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onLogout}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full bg-[#111827] border-r border-white/10 p-5 z-10 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base text-[#F9FAFB]">LabSync AI</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1 text-[#9CA3AF] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {visibleNav.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectSection(item.id);
                        setMobileOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#84CC16]/15 text-[#84CC16] border border-[#84CC16]/30'
                          : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-2 text-xs text-rose-300 py-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8">
        {children}
      </main>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 left-5 z-50 space-y-2 max-w-sm w-full pointer-events-none">
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className={`pointer-events-auto p-4 rounded-2xl glass-panel shadow-2xl flex items-start justify-between gap-3 ${
                t.type === 'success'
                  ? 'border-[#84CC16]/50'
                  : t.type === 'error'
                    ? 'border-rose-500/50'
                    : 'border-[#6366F1]/50'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#F9FAFB]">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-[#9CA3AF] mt-0.5 leading-relaxed">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismissToast(t.id)}
                className="text-[#9CA3AF] hover:text-white shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
