import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { clearLocalDb, getDocById, listDocs, subscribeDb } from './lib/localDb';
import { clearDemoDataset, seedDemoDataset } from './lib/seedDemoData';
import { ensureUserProfile, markNotificationRead } from './services/labService';
import {
  Booking,
  Equipment,
  MaintenanceRecord,
  NavSection,
  NotificationItem,
  ToastMessage,
  UserProfile,
  UserRole,
  WaitlistEntry,
} from './types/lab';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { EquipmentModule } from './components/EquipmentModule';
import { BookingEngineModal } from './components/BookingEngineModal';
import { MyBookingsView } from './components/MyBookingsView';
import { CalendarView } from './components/CalendarView';
import { AssistantView } from './components/AssistantView';
import { AnalyticsView } from './components/AnalyticsView';
import { MaintenanceView } from './components/MaintenanceView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { ProfileView } from './components/ProfileView';
import { FloatingAssistant } from './components/FloatingAssistant';

// Local mode: a single on-device administrator profile. No sign-in required.
const LOCAL_IDENTITY = {
  uid: 'local_admin',
  displayName: 'Lab Administrator',
  email: 'admin@labsync.local',
  emailVerified: true,
};

export default function App() {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [effectiveRole, setEffectiveRole] = useState<UserRole>('researcher');

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);

  // Local collections (persisted in localStorage)
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState<MaintenanceRecord[]>([]);
  const [waitlists, setWaitlists] = useState<WaitlistEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [demoSeeded, setDemoSeeded] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [seedingBusy, setSeedingBusy] = useState(false);
  const autoSeedAttemptedRef = React.useRef(false);
  const profileRef = useRef<UserProfile | null>(null);
  profileRef.current = profile;

  // Modals & Toasts
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingTargetEquipment, setBookingTargetEquipment] = useState<Equipment | null>(null);
  const [bookingTargetDate, setBookingTargetDate] = useState<string | undefined>(undefined);
  const [faultTargetEquipment, setFaultTargetEquipment] = useState<Equipment | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const loadCollections = useCallback(() => {
    const current = profileRef.current;
    if (!current) return;

    const eq = listDocs<Equipment>('equipment');
    eq.sort((a, b) => a.equipmentCode.localeCompare(b.equipmentCode));
    setEquipment(eq);

    const bk = listDocs<Booking>('bookings');
    bk.sort((a, b) => `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`));
    setBookings(bk);

    setMaintenanceRecords(listDocs<MaintenanceRecord>('maintenanceRecords'));

    const isAdminAccount = current.role === 'admin';
    const wl = isAdminAccount
      ? listDocs<WaitlistEntry>('waitlists')
      : listDocs<WaitlistEntry>('waitlists').filter((w) => w.userId === current.uid);
    setWaitlists(wl);

    const notifs = listDocs<NotificationItem>('notifications')
      .filter((n) => n.userId === current.uid)
      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
    setNotifications(notifs);

    const meta = getDocById<{ demoSeeded?: boolean }>('meta', 'demoState');
    const seeded = meta?.demoSeeded === true;
    setDemoSeeded(seeded);

    if (isAdminAccount) {
      const users = listDocs<UserProfile>('users');
      setUsersList(users);
    } else {
      setUsersList([]);
    }

    setDataLoading(false);

    // First run: seed the sample dataset automatically for the admin
    if (isAdminAccount && !meta && !autoSeedAttemptedRef.current) {
      autoSeedAttemptedRef.current = true;
      setSeedingBusy(true);
      seedDemoDataset(current.uid)
        .catch((err) => console.error('Initial lab seed failed:', err))
        .finally(() => setSeedingBusy(false));
    }
  }, []);

  // Initialize local profile, then keep collections in sync with localDb writes
  useEffect(() => {
    let cancelled = false;

    ensureUserProfile(LOCAL_IDENTITY)
      .then((loadedProfile) => {
        if (cancelled) return;
        setProfile(loadedProfile);
        setEffectiveRole(loadedProfile.role);
        setReady(true);
      })
      .catch((err) => {
        console.error('Failed to initialize local profile:', err);
        setReady(true);
      });

    const unsub = subscribeDb(() => {
      const current = profileRef.current;
      if (!current) return;
      // Refresh profile doc in case role/details changed
      const fresh = getDocById<Omit<UserProfile, 'id'>>('users', current.uid);
      if (fresh) {
        const { id, ...data } = fresh;
        setProfile({ id, ...data } as UserProfile);
      }
      loadCollections();
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [loadCollections]);

  // Initial collection load once profile is ready
  useEffect(() => {
    if (ready && profile) {
      setDataLoading(true);
      loadCollections();
    }
  }, [ready, profile?.uid, profile?.role, loadCollections]);

  const handleLogout = async () => {
    // Local mode has no accounts — "sign out" resets the on-device dataset.
    clearLocalDb();
    window.location.reload();
  };

  const handleSeedDemo = async () => {
    if (!profile) return;
    setSeedingBusy(true);
    try {
      const res = await seedDemoDataset(profile.uid);
      pushToast(
        'success',
        'Sample Lab Dataset Loaded',
        `${res.count} instruments, demo bookings, maintenance records, and notifications populated.`
      );
    } catch (err) {
      pushToast('error', 'Seeding Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setSeedingBusy(false);
    }
  };

  const handleClearDemo = async () => {
    if (!profile) return;
    setSeedingBusy(true);
    try {
      await clearDemoDataset(profile.uid);
      pushToast('info', 'Demo Data Cleared', 'Sample records removed. Ready for live lab entries.');
    } catch (err) {
      pushToast('error', 'Clear Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setSeedingBusy(false);
    }
  };

  const openBookingModal = (eq?: Equipment, date?: string) => {
    setBookingTargetEquipment(eq || null);
    setBookingTargetDate(date);
    setBookingModalOpen(true);
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => markNotificationRead(n.id)));
  };

  if (!ready || !profile) {
    return (
      <div className="min-h-screen bg-[#111827] text-[#F9FAFB] flex items-center justify-center p-6">
        <div className="space-y-3 text-center">
          <div className="w-10 h-10 rounded-xl bg-[#84CC16]/20 border border-[#84CC16]/40 mx-auto animate-pulse" />
          <p className="text-xs font-mono text-[#9CA3AF]">Initializing LabSync AI...</p>
        </div>
      </div>
    );
  }

  if (!profile.isActive) {
    return (
      <div className="min-h-screen bg-[#111827] text-[#F9FAFB] flex items-center justify-center p-6">
        <div className="max-w-md w-full glass-panel rounded-3xl p-8 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-[#F9FAFB]">Account Suspended</h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Your laboratory access has been suspended by an administrator. Contact your lab
            coordinator to restore access.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="px-4 py-2 bg-[#84CC16] text-[#111827] text-xs font-bold rounded-xl cursor-pointer"
          >
            Reset Local Data
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      profile={profile}
      effectiveRole={effectiveRole}
      onChangePreviewRole={setEffectiveRole}
      activeSection={activeSection}
      onSelectSection={(sec) => {
        setActiveSection(sec);
        if (sec !== 'equipment') setSelectedEquipment(null);
      }}
      notifications={notifications}
      onMarkNotificationRead={markNotificationRead}
      onMarkAllRead={handleMarkAllRead}
      onQuickBook={() => openBookingModal()}
      onLogout={handleLogout}
      toasts={toasts}
      onDismissToast={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
    >
      {dataLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-32 rounded-3xl glass-surface animate-pulse"
              />
            ))}
          </div>
          <div className="h-72 rounded-3xl glass-surface animate-pulse" />
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeSection === 'dashboard' && (
              <DashboardView
                profile={profile}
                effectiveRole={effectiveRole}
                equipment={equipment}
                bookings={bookings}
                maintenanceRecords={maintenanceRecords}
                demoSeeded={demoSeeded}
                seedingBusy={seedingBusy}
                onSeedDemo={handleSeedDemo}
                onClearDemo={handleClearDemo}
                onNavigate={setActiveSection}
                onBookEquipment={(eq) => openBookingModal(eq)}
                onInspectEquipment={(eq) => {
                  setSelectedEquipment(eq);
                  setActiveSection('equipment');
                }}
              />
            )}

            {activeSection === 'equipment' && (
              <EquipmentModule
                equipment={equipment}
                bookings={bookings}
                maintenanceRecords={maintenanceRecords}
                effectiveRole={effectiveRole}
                selectedEquipment={selectedEquipment}
                seedingBusy={seedingBusy}
                onSeedDemo={handleSeedDemo}
                onSelectEquipment={setSelectedEquipment}
                onBookEquipment={(eq) => openBookingModal(eq)}
                onReportFault={(eq) => {
                  setFaultTargetEquipment(eq);
                  setActiveSection('maintenance');
                }}
                onNotify={pushToast}
              />
            )}

            {activeSection === 'bookings' && (
              <MyBookingsView
                profile={profile}
                effectiveRole={effectiveRole}
                bookings={bookings}
                waitlists={waitlists}
                onNewBooking={() => openBookingModal()}
                onNotify={pushToast}
              />
            )}

            {activeSection === 'calendar' && (
              <CalendarView
                equipment={equipment}
                bookings={bookings}
                profile={profile}
                onBookSlot={(eq, date) => openBookingModal(eq, date)}
              />
            )}

            {activeSection === 'assistant' && (
              <AssistantView
                equipment={equipment}
                bookings={bookings}
                onBookEquipment={(eq, date) => openBookingModal(eq, date)}
                onInspectEquipment={(eq) => {
                  setSelectedEquipment(eq);
                  setActiveSection('equipment');
                }}
              />
            )}

            {activeSection === 'analytics' && (
              <AnalyticsView equipment={equipment} bookings={bookings} />
            )}

            {activeSection === 'maintenance' && (
              <MaintenanceView
                equipment={equipment}
                maintenanceRecords={maintenanceRecords}
                profile={profile}
                effectiveRole={effectiveRole}
                faultTargetEquipment={faultTargetEquipment}
                onClearFaultTarget={() => setFaultTargetEquipment(null)}
                onNotify={pushToast}
              />
            )}

            {activeSection === 'admin' && profile.role === 'admin' && (
              <AdminConsoleView
                profile={profile}
                users={usersList}
                equipment={equipment}
                bookings={bookings}
                waitlists={waitlists}
                onNotify={pushToast}
              />
            )}

            {activeSection === 'profile' && (
              <ProfileView
                profile={profile}
                onUpdated={(msg) => pushToast('success', 'Profile Saved', msg)}
                onError={(msg) => pushToast('error', 'Profile Error', msg)}
                onLogout={handleLogout}
              />
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Floating LabSync Intelligence Drawer available on all views */}
      {activeSection !== 'assistant' && (
        <FloatingAssistant
          equipment={equipment}
          bookings={bookings}
          onBookEquipment={(eq, date) => openBookingModal(eq, date)}
          onInspectEquipment={(eq) => {
            setSelectedEquipment(eq);
            setActiveSection('equipment');
          }}
          onOpenFullView={() => setActiveSection('assistant')}
        />
      )}

      <BookingEngineModal
        open={bookingModalOpen}
        initialEquipment={bookingTargetEquipment}
        initialDate={bookingTargetDate}
        equipmentList={equipment}
        bookings={bookings}
        profile={profile}
        isAdmin={profile.role === 'admin'}
        seedingBusy={seedingBusy}
        onSeedDemo={handleSeedDemo}
        onClose={() => setBookingModalOpen(false)}
        onSuccess={(title, desc) => pushToast('success', title, desc)}
        onError={(title, desc) => pushToast('error', title, desc)}
      />
    </AppShell>
  );
}
