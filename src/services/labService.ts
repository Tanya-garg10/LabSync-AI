import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { computeSlotIndices, timeToMinutes, validateBookingRequest } from '../lib/bookingUtils';
import {
  Booking,
  Equipment,
  EquipmentStatus,
  FIELD_LIMITS,
  MaintenanceRecord,
  MaintenanceSeverity,
  MaintenanceStatus,
  MaintenanceType,
  NotificationCategory,
  UserProfile,
  UserRole,
  WaitlistEntry,
} from '../types/lab';

export async function ensureUserProfile(
  firebaseUser: User,
  registrationMeta?: { displayName?: string; department?: string; requestedRole?: UserRole }
): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  try {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() as Omit<UserProfile, 'id'>;
      return { id: snap.id, ...data };
    }

    const isBootstrapped =
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    const displayName = (
      registrationMeta?.displayName?.trim() ||
      firebaseUser.displayName?.trim() ||
      firebaseUser.email?.split('@')[0] ||
      'Lab Member'
    ).slice(0, FIELD_LIMITS.displayNameMax);

    const department = (registrationMeta?.department?.trim() || 'General Research Core').slice(
      0,
      FIELD_LIMITS.departmentMax
    );

    const requestedRole: UserRole = registrationMeta?.requestedRole || (isBootstrapped ? 'admin' : 'researcher');
    const assignedRole: UserRole = isBootstrapped ? 'admin' : 'researcher';

    const payload = {
      uid: firebaseUser.uid,
      displayName,
      email: (firebaseUser.email || '').slice(0, FIELD_LIMITS.emailMax),
      department,
      role: assignedRole,
      requestedRole,
      isActive: true,
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);
    const created = await getDoc(userRef);
    return { id: created.id, ...(created.data() as Omit<UserProfile, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; department: string; requestedRole: UserRole }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, FIELD_LIMITS.displayNameMax),
      department: updates.department.trim().slice(0, FIELD_LIMITS.departmentMax),
      requestedRole: updates.requestedRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserRole(
  targetUid: string,
  updates: { role: UserRole; isActive: boolean; department?: string }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const payload: Record<string, unknown> = {
      role: updates.role,
      requestedRole: updates.role,
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    };
    if (updates.department !== undefined) {
      payload.department = updates.department.trim().slice(0, FIELD_LIMITS.departmentMax);
    }
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  relatedId?: string;
}): Promise<void> {
  const path = 'notifications';
  try {
    await addDoc(collection(db, 'notifications'), {
      userId: params.userId,
      title: params.title.slice(0, FIELD_LIMITS.notificationTitleMax),
      message: params.message.slice(0, FIELD_LIMITS.notificationMessageMax),
      category: params.category,
      read: false,
      relatedId: (params.relatedId || '').slice(0, FIELD_LIMITS.idMax),
      isDemo: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createEquipment(
  data: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>
): Promise<string> {
  const path = 'equipment';
  try {
    const docRef = await addDoc(collection(db, 'equipment'), {
      equipmentCode: data.equipmentCode.trim().slice(0, FIELD_LIMITS.equipmentCodeMax),
      name: data.name.trim().slice(0, FIELD_LIMITS.equipmentNameMax),
      category: data.category,
      description: data.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
      location: data.location.trim().slice(0, FIELD_LIMITS.locationMax),
      status: data.status,
      operatingInstructions: data.operatingInstructions.trim().slice(0, FIELD_LIMITS.instructionsMax),
      specs: data.specs.trim().slice(0, FIELD_LIMITS.specsMax),
      minBookingMinutes: Math.max(15, Math.min(240, Math.round(data.minBookingMinutes))),
      maxBookingMinutes: Math.max(30, Math.min(1440, Math.round(data.maxBookingMinutes))),
      usageHours: Math.max(0, Number(data.usageHours) || 0),
      maintenanceThresholdHours: Math.max(1, Number(data.maintenanceThresholdHours) || 500),
      lastServiceDate: data.lastServiceDate.slice(0, 32),
      nextServiceDate: data.nextServiceDate.slice(0, 32),
      imageUrl: data.imageUrl.slice(0, 300),
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEquipment(
  equipmentId: string,
  data: Partial<Omit<Equipment, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>>
): Promise<void> {
  const path = `equipment/${equipmentId}`;
  try {
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (data.equipmentCode !== undefined)
      sanitized.equipmentCode = data.equipmentCode.trim().slice(0, FIELD_LIMITS.equipmentCodeMax);
    if (data.name !== undefined)
      sanitized.name = data.name.trim().slice(0, FIELD_LIMITS.equipmentNameMax);
    if (data.category !== undefined) sanitized.category = data.category;
    if (data.description !== undefined)
      sanitized.description = data.description.trim().slice(0, FIELD_LIMITS.descriptionMax);
    if (data.location !== undefined)
      sanitized.location = data.location.trim().slice(0, FIELD_LIMITS.locationMax);
    if (data.status !== undefined) sanitized.status = data.status;
    if (data.operatingInstructions !== undefined)
      sanitized.operatingInstructions = data.operatingInstructions
        .trim()
        .slice(0, FIELD_LIMITS.instructionsMax);
    if (data.specs !== undefined)
      sanitized.specs = data.specs.trim().slice(0, FIELD_LIMITS.specsMax);
    if (data.minBookingMinutes !== undefined)
      sanitized.minBookingMinutes = Math.max(15, Math.min(240, Math.round(data.minBookingMinutes)));
    if (data.maxBookingMinutes !== undefined)
      sanitized.maxBookingMinutes = Math.max(30, Math.min(1440, Math.round(data.maxBookingMinutes)));
    if (data.usageHours !== undefined)
      sanitized.usageHours = Math.max(0, Number(data.usageHours) || 0);
    if (data.maintenanceThresholdHours !== undefined)
      sanitized.maintenanceThresholdHours = Math.max(1, Number(data.maintenanceThresholdHours) || 500);
    if (data.lastServiceDate !== undefined)
      sanitized.lastServiceDate = data.lastServiceDate.slice(0, 32);
    if (data.nextServiceDate !== undefined)
      sanitized.nextServiceDate = data.nextServiceDate.slice(0, 32);
    if (data.imageUrl !== undefined) sanitized.imageUrl = data.imageUrl.slice(0, 300);

    await updateDoc(doc(db, 'equipment', equipmentId), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateEquipmentStatusByTech(
  equipmentId: string,
  status: EquipmentStatus,
  serviceDates?: { lastServiceDate?: string; nextServiceDate?: string }
): Promise<void> {
  const path = `equipment/${equipmentId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (serviceDates?.lastServiceDate !== undefined) {
      payload.lastServiceDate = serviceDates.lastServiceDate.slice(0, 32);
    }
    if (serviceDates?.nextServiceDate !== undefined) {
      payload.nextServiceDate = serviceDates.nextServiceDate.slice(0, 32);
    }
    await updateDoc(doc(db, 'equipment', equipmentId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEquipment(equipmentId: string): Promise<void> {
  const path = `equipment/${equipmentId}`;
  try {
    await deleteDoc(doc(db, 'equipment', equipmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitBookingRequest(params: {
  equipment: Equipment;
  userId: string;
  userName: string;
  date: string;
  startTime: string;
  endTime: string;
  purpose: string;
  existingBookings: Booking[];
}): Promise<string> {
  const validationError = validateBookingRequest({
    equipment: params.equipment,
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    purpose: params.purpose,
    existingBookings: params.existingBookings,
  });

  if (validationError) {
    throw new Error(validationError);
  }

  const startMinutes = timeToMinutes(params.startTime);
  const endMinutes = timeToMinutes(params.endTime);
  const path = 'bookings';

  try {
    const bookingRef = await addDoc(collection(db, 'bookings'), {
      equipmentId: params.equipment.id,
      equipmentName: params.equipment.name.slice(0, FIELD_LIMITS.equipmentNameMax),
      userId: params.userId,
      userName: params.userName.slice(0, FIELD_LIMITS.displayNameMax),
      date: params.date,
      startTime: params.startTime,
      endTime: params.endTime,
      startMinutes,
      endMinutes,
      purpose: params.purpose.trim().slice(0, FIELD_LIMITS.purposeMax),
      status: 'Pending',
      rejectionReason: '',
      reviewedBy: '',
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      userId: params.userId,
      title: `Booking Submitted: ${params.equipment.name}`,
      message: `Your reservation request for ${params.date} (${params.startTime}–${params.endTime}) is Pending administrator approval.`,
      category: 'booking_submitted',
      relatedId: bookingRef.id,
    });

    return bookingRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveBookingAtomic(booking: Booking, adminUid: string): Promise<void> {
  if (booking.userId === adminUid) {
    throw new Error('Security policy: Administrators cannot approve their own booking requests.');
  }

  const bookingPath = `bookings/${booking.id}`;
  const slots = computeSlotIndices(booking.startMinutes, booking.endMinutes);

  try {
    await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, 'bookings', booking.id);
      const bookingSnap = await tx.get(bookingRef);

      if (!bookingSnap.exists()) {
        throw new Error('Booking record no longer exists.');
      }

      const current = bookingSnap.data() as Omit<Booking, 'id'>;
      if (current.status !== 'Pending') {
        throw new Error(`Booking cannot be approved because its current status is ${current.status}.`);
      }

      const eqRef = doc(db, 'equipment', current.equipmentId);
      const eqSnap = await tx.get(eqRef);
      if (!eqSnap.exists()) {
        throw new Error('Referenced equipment does not exist.');
      }
      const eqData = eqSnap.data() as Omit<Equipment, 'id'>;
      if (eqData.status === 'Under Maintenance' || eqData.status === 'Offline') {
        throw new Error(`Cannot approve: ${eqData.name} is currently ${eqData.status}.`);
      }

      // Check all 30-min lock slots atomically BEFORE any writes
      const slotRefs = slots.map((slotIndex) =>
        doc(db, 'bookingSlots', `${current.equipmentId}_${current.date}_${slotIndex}`)
      );
      const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));

      const occupied = slotSnaps.find((s) => s.exists());
      if (occupied) {
        throw new Error(
          `Conflict detected: ${current.equipmentName} already has an Approved reservation overlapping ${current.startTime}–${current.endTime} on ${current.date}.`
        );
      }

      // Atomically claim all slots and update booking to Approved
      slotRefs.forEach((slotRef, idx) => {
        tx.set(slotRef, {
          equipmentId: current.equipmentId,
          date: current.date,
          slotIndex: slots[idx],
          bookingId: booking.id,
          createdAt: serverTimestamp(),
        });
      });

      tx.update(bookingRef, {
        status: 'Approved',
        rejectionReason: '',
        reviewedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    });

    if (!booking.userId.startsWith('demo_')) {
      await createNotification({
        userId: booking.userId,
        title: `Booking Approved: ${booking.equipmentName}`,
        message: `Your reservation on ${booking.date} (${booking.startTime}–${booking.endTime}) has been Approved.`,
        category: 'booking_approved',
        relatedId: booking.id,
      });
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Conflict detected') ||
        error.message.includes('Cannot approve') ||
        error.message.includes('Security policy') ||
        error.message.includes('current status'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, bookingPath);
  }
}

export async function rejectBooking(
  booking: Booking,
  adminUid: string,
  reason: string
): Promise<void> {
  if (booking.userId === adminUid) {
    throw new Error('Security policy: Administrators cannot review their own booking requests.');
  }
  const cleanReason = reason.trim().slice(0, FIELD_LIMITS.rejectionReasonMax);
  if (cleanReason.length < 3) {
    throw new Error('Please provide a clear rejection reason (at least 3 characters).');
  }

  const path = `bookings/${booking.id}`;
  try {
    await updateDoc(doc(db, 'bookings', booking.id), {
      status: 'Rejected',
      rejectionReason: cleanReason,
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    if (!booking.userId.startsWith('demo_')) {
      await createNotification({
        userId: booking.userId,
        title: `Booking Rejected: ${booking.equipmentName}`,
        message: `Request for ${booking.date} (${booking.startTime}–${booking.endTime}) was rejected: ${cleanReason}`,
        category: 'booking_rejected',
        relatedId: booking.id,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelBookingAtomic(
  booking: Booking,
  actorUid: string,
  isAdminActor: boolean
): Promise<void> {
  const path = `bookings/${booking.id}`;
  const slots = computeSlotIndices(booking.startMinutes, booking.endMinutes);

  try {
    await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, 'bookings', booking.id);
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');

      const current = snap.data() as Omit<Booking, 'id'>;
      if (current.status !== 'Pending' && current.status !== 'Approved') {
        throw new Error(`Cannot cancel a booking that is already ${current.status}.`);
      }

      if (current.status === 'Approved') {
        const slotRefs = slots.map((slotIndex) =>
          doc(db, 'bookingSlots', `${current.equipmentId}_${current.date}_${slotIndex}`)
        );
        const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));
        slotSnaps.forEach((slotSnap, idx) => {
          if (slotSnap.exists() && slotSnap.data()?.bookingId === booking.id) {
            tx.delete(slotRefs[idx]);
          }
        });
      }

      if (current.userId === actorUid) {
        tx.update(bookingRef, {
          status: 'Cancelled',
          updatedAt: serverTimestamp(),
        });
      } else if (isAdminActor) {
        tx.update(bookingRef, {
          status: 'Cancelled',
          rejectionReason: 'Cancelled by laboratory administrator.',
          reviewedBy: actorUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        throw new Error('Unauthorized to cancel this reservation.');
      }
    });

    if (!booking.userId.startsWith('demo_')) {
      await createNotification({
        userId: booking.userId,
        title: `Booking Cancelled: ${booking.equipmentName}`,
        message: `Reservation on ${booking.date} (${booking.startTime}–${booking.endTime}) has been cancelled.`,
        category: 'booking_cancelled',
        relatedId: booking.id,
      });
    }
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Cannot cancel') || error.message.includes('Unauthorized'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function completeBooking(booking: Booking, adminUid: string): Promise<void> {
  if (booking.userId === adminUid) {
    throw new Error('Security policy: Another administrator must finalize your own session.');
  }
  const path = `bookings/${booking.id}`;
  const durationHours = Number(((booking.endMinutes - booking.startMinutes) / 60).toFixed(1));
  try {
    await updateDoc(doc(db, 'bookings', booking.id), {
      status: 'Completed',
      rejectionReason: '',
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'equipment', booking.equipmentId), {
      usageHours: increment(durationHours),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createMaintenanceRecord(params: {
  equipment: Equipment;
  type: MaintenanceType;
  severity: MaintenanceSeverity;
  title: string;
  description: string;
  status: MaintenanceStatus;
  reportedBy: string;
  reportedByName: string;
  assignedTo?: string;
  scheduledDate?: string;
  notes?: string;
  markEquipmentUnderMaintenance?: boolean;
}): Promise<string> {
  const path = 'maintenanceRecords';
  try {
    const ref = await addDoc(collection(db, 'maintenanceRecords'), {
      equipmentId: params.equipment.id,
      equipmentName: params.equipment.name.slice(0, FIELD_LIMITS.equipmentNameMax),
      type: params.type,
      severity: params.severity,
      title: params.title.trim().slice(0, FIELD_LIMITS.maintenanceTitleMax),
      description: params.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
      status: params.status,
      reportedBy: params.reportedBy,
      reportedByName: params.reportedByName.slice(0, FIELD_LIMITS.displayNameMax),
      assignedTo: (params.assignedTo || '').slice(0, FIELD_LIMITS.idMax),
      scheduledDate: (params.scheduledDate || '').slice(0, 32),
      resolvedDate: '',
      notes: (params.notes || '').trim().slice(0, FIELD_LIMITS.notesMax),
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.markEquipmentUnderMaintenance) {
      await updateEquipmentStatusByTech(params.equipment.id, 'Under Maintenance', {
        nextServiceDate: params.scheduledDate || params.equipment.nextServiceDate,
      });
    }

    await createNotification({
      userId: params.reportedBy,
      title: `${params.type}: ${params.equipment.name}`,
      message: `${params.title} (${params.severity} severity) logged with status ${params.status}.`,
      category: params.type === 'Fault Report' ? 'fault_reported' : 'maintenance_scheduled',
      relatedId: ref.id,
    });

    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMaintenanceRecord(
  record: MaintenanceRecord,
  updates: {
    status: MaintenanceStatus;
    severity: MaintenanceSeverity;
    assignedTo: string;
    scheduledDate: string;
    resolvedDate: string;
    notes: string;
  },
  syncEquipmentAvailableOnResolve: boolean
): Promise<void> {
  const path = `maintenanceRecords/${record.id}`;
  try {
    await updateDoc(doc(db, 'maintenanceRecords', record.id), {
      status: updates.status,
      severity: updates.severity,
      assignedTo: updates.assignedTo.slice(0, FIELD_LIMITS.idMax),
      scheduledDate: updates.scheduledDate.slice(0, 32),
      resolvedDate: updates.resolvedDate.slice(0, 32),
      notes: updates.notes.trim().slice(0, FIELD_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });

    if (updates.status === 'Resolved' && syncEquipmentAvailableOnResolve) {
      await updateEquipmentStatusByTech(record.equipmentId, 'Available', {
        lastServiceDate: updates.resolvedDate || new Date().toISOString().slice(0, 10),
      });
    } else if (updates.status === 'In Progress') {
      await updateEquipmentStatusByTech(record.equipmentId, 'Under Maintenance');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function joinWaitlist(params: {
  equipment: Equipment;
  userId: string;
  userName: string;
  date: string;
  preferredStartTime: string;
  preferredEndTime: string;
  purpose: string;
}): Promise<string> {
  const docId = `${params.equipment.id}_${params.date}_${params.userId}`;
  const path = `waitlists/${docId}`;
  try {
    const existingSnap = await getDoc(doc(db, 'waitlists', docId));
    if (existingSnap.exists() && existingSnap.data()?.status !== 'Cancelled') {
      throw new Error(
        `You are already on the waitlist for ${params.equipment.name} on ${params.date}. Duplicate waitlist entries are prevented.`
      );
    }

    await setDoc(doc(db, 'waitlists', docId), {
      equipmentId: params.equipment.id,
      equipmentName: params.equipment.name.slice(0, FIELD_LIMITS.equipmentNameMax),
      userId: params.userId,
      userName: params.userName.slice(0, FIELD_LIMITS.displayNameMax),
      date: params.date,
      preferredStartTime: params.preferredStartTime,
      preferredEndTime: params.preferredEndTime,
      purpose: params.purpose.trim().slice(0, FIELD_LIMITS.waitlistPurposeMax),
      status: 'Waiting',
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return docId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Duplicate waitlist')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelWaitlistEntry(waitlistId: string): Promise<void> {
  const path = `waitlists/${waitlistId}`;
  try {
    await updateDoc(doc(db, 'waitlists', waitlistId), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function notifyWaitlistEntry(entry: WaitlistEntry): Promise<void> {
  const path = `waitlists/${entry.id}`;
  try {
    await updateDoc(doc(db, 'waitlists', entry.id), {
      status: 'Notified',
      updatedAt: serverTimestamp(),
    });

    if (!entry.userId.startsWith('demo_')) {
      await createNotification({
        userId: entry.userId,
        title: `Waitlist Slot Open: ${entry.equipmentName}`,
        message: `A slot on ${entry.date} (${entry.preferredStartTime}–${entry.preferredEndTime}) is now available for booking.`,
        category: 'waitlist_available',
        relatedId: entry.equipmentId,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
