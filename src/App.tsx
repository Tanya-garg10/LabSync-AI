import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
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
import { AuthPortal } from './components/AuthPortal';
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

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [effectiveRole, setEffectiveRole] = useState<UserRole>('researcher');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);

  // Live Firestore collections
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

  // Store pending registration metadata across signInWithPopup
  const pendingRegMetaRef = React.useRef<{
    displayName: string;
    department: string;
    requestedRole: UserRole;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const loadedProfile = await ensureUserProfile(
            user,
            pendingRegMetaRef.current || undefined
          );
          pendingRegMetaRef.current = null;
          setProfile(loadedProfile);
          setEffectiveRole(loadedProfile.role);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to load user profile.');
        }
      } else {
        setProfile(null);
        setEffectiveRole('researcher');
        setEquipment([]);
        setBookings([]);
        setMaintenanceRecords([]);
        setWaitlists([]);
        setNotifications([]);
        setUsersList([]);
        autoSeedAttemptedRef.current = false;
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe to profile updates
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const updated = { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) };
          setProfile(updated);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
    );
    return unsub;
  }, [authReady, firebaseUser]);

  // Subscribe to shared & scoped collections when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;
    setDataLoading(true);
    const uid = profile.uid;
    const isAdminAccount = profile.role === 'admin';

    const unsubEq = onSnapshot(
      query(collection(db, 'equipment'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Equipment, 'id'>) }));
        list.sort((a, b) => a.equipmentCode.localeCompare(b.equipmentCode));
        setEquipment(list);
        setDataLoading(false);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'equipment')
    );

    const unsubBookings = onSnapshot(
      query(collection(db, 'bookings'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }));
        list.sort((a, b) => `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`));
        setBookings(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'bookings')
    );

    const unsubMaint = onSnapshot(
      query(collection(db, 'maintenanceRecords'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MaintenanceRecord, 'id'>),
        }));
        setMaintenanceRecords(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'maintenanceRecords')
    );

    const waitlistQuery = isAdminAccount
      ? query(collection(db, 'waitlists'), limit(100))
      : query(collection(db, 'waitlists'), where('userId', '==', uid), limit(50));

    const unsubWaitlist = onSnapshot(
      waitlistQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaitlistEntry, 'id'>),
        }));
        setWaitlists(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'waitlists')
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        }));
        list.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
        setNotifications(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
    );

    const unsubMeta = onSnapshot(
      doc(db, 'meta', 'demoState'),
      (snap) => {
        const seeded = snap.exists() && snap.data()?.demoSeeded === true;
        setDemoSeeded(seeded);
        if (!snap.exists() && isAdminAccount && !autoSeedAttemptedRef.current) {
          autoSeedAttemptedRef.current = true;
          setSeedingBusy(true);
          seedDemoDataset(uid)
            .catch((err) => console.error('Initial lab seed failed:', err))
            .finally(() => setSeedingBusy(false));
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'meta/demoState')
    );

    let unsubUsers: (() => void) | undefined;
    if (isAdminAccount) {
      unsubUsers = onSnapshot(
        query(collection(db, 'users'), limit(100)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserProfile, 'id'>),
          }));
          setUsersList(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'users')
      );
    }

    return () => {
      unsubEq();
      unsubBookings();
      unsubMaint();
      unsubWaitlist();
      unsubNotifs();
      unsubMeta();
      if (unsubUsers) unsubUsers();
    };
  }, [authReady, firebaseUser, profile?.uid, profile?.role]);

  const handleSignIn = async (registrationMeta?: {
    displayName: string;
    department: string;
    requestedRole: UserRole;
  }) => {
    setAuthLoading(true);
    setAuthError(null);
    pendingRegMetaRef.current = registrationMeta || null;
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      pendingRegMetaRef.current = null;
      const msg = err instanceof Error ? err.message : 'Google authentication failed.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setActiveSection('dashboard');
    setSelectedEquipment(null);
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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#111827] text-[#F9FAFB] flex items-center justify-center p-6">
        <div className="space-y-3 text-center">
          <div className="w-10 h-10 rounded-xl bg-[#84CC16]/20 border border-[#84CC16]/40 mx-auto animate-pulse" />
          <p className="text-xs font-mono text-[#9CA3AF]">Initializing LabSync AI...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <AuthPortal onSignIn={handleSignIn} loading={authLoading} authError={authError} />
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
            Sign Out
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
