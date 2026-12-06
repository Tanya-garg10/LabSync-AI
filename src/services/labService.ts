import {
  addDocTo,
  deleteDocById,
  getDocById,
  increment,
  listDocs,
  serverTimestamp,
  setDocById,
  updateDocById,
} from '../lib/localDb';
import { handleFirestoreError, OperationType } from '../lib/firebase';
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

export interface LocalIdentity {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  emailVerified?: boolean;
}

export async function ensureUserProfile(
  identity: LocalIdentity,
  registrationMeta?: { displayName?: string; department?: string; requestedRole?: UserRole }
): Promise<UserProfile> {
  const path = `users/${identity.uid}`;
  try {
    const existing = getDocById<Omit<UserProfile, 'id'>>('users', identity.uid);
    if (existing) {
      const { id, ...data } = existing;
      return { id, ...data } as UserProfile;
    }

    const displayName = (
      registrationMeta?.displayName?.trim() ||
      identity.displayName?.trim() ||
      identity.email?.split('@')[0] ||
      'Lab Member'
    ).slice(0, FIELD_LIMITS.displayNameMax);

    const department = (registrationMeta?.department?.trim() || 'General Research Core').slice(
      0,
      FIELD_LIMITS.departmentMax
    );

    // Local mode: the device owner is always the lab administrator.
    const assignedRole: UserRole = 'admin';
    const requestedRole: UserRole = registrationMeta?.requestedRole || assignedRole;

    const payload = {
      uid: identity.uid,
      displayName,
      email: (identity.email || '').slice(0, FIELD_LIMITS.emailMax),
      department,
      role: assignedRole,
      requestedRole,
      isActive: true,
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    setDocById('users', identity.uid, payload);
    return { id: identity.uid, ...payload } as unknown as UserProfile;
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
    updateDocById('users', uid, {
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
    updateDocById('users', targetUid, payload);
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
    addDocTo('notifications', {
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
    updateDocById('notifications', notificationId, { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createEquipment(
  data: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>
): Promise<string> {
  const path = 'equipment';
  try {
    return addDocTo('equipment', {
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

    updateDocById('equipment', equipmentId, sanitized);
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
    updateDocById('equipment', equipmentId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEquipment(equipmentId: string): Promise<void> {
  const path = `equipment/${equipmentId}`;
  try {
    deleteDocById('equipment', equipmentId);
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
    const bookingId = addDocTo('bookings', {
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
      relatedId: bookingId,
    });

    return bookingId;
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
    const current = getDocById<Omit<Booking, 'id'>>('bookings', booking.id);
    if (!current) {
      throw new Error('Booking record no longer exists.');
    }
    if (current.status !== 'Pending') {
      throw new Error(`Booking cannot be approved because its current status is ${current.status}.`);
    }

    const eqData = getDocById<Omit<Equipment, 'id'>>('equipment', current.equipmentId);
    if (!eqData) {
      throw new Error('Referenced equipment does not exist.');
    }
    if (eqData.status === 'Under Maintenance' || eqData.status === 'Offline') {
      throw new Error(`Cannot approve: ${eqData.name} is currently ${eqData.status}.`);
    }

    // Check all 30-min lock slots before claiming them
    const slotDocs = listDocs<{
      equipmentId: string;
      date: string;
      slotIndex: number;
      bookingId: string;
    }>('bookingSlots');
    const occupied = slotDocs.find(
      (s) =>
        s.equipmentId === current.equipmentId &&
        s.date === current.date &&
        slots.includes(Number(s.slotIndex))
    );
    if (occupied) {
      throw new Error(
        `Conflict detected: ${current.equipmentName} already has an Approved reservation overlapping ${current.startTime}–${current.endTime} on ${current.date}.`
      );
    }

    // Claim all slots and approve the booking
    for (const slotIndex of slots) {
      setDocById('bookingSlots', `${current.equipmentId}_${current.date}_${slotIndex}`, {
        equipmentId: current.equipmentId,
        date: current.date,
        slotIndex,
        bookingId: booking.id,
        createdAt: serverTimestamp(),
      });
    }
    updateDocById('bookings', booking.id, {
      status: 'Approved',
      rejectionReason: '',
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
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
    updateDocById('bookings', booking.id, {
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
    const current = getDocById<Omit<Booking, 'id'>>('bookings', booking.id);
    if (!current) throw new Error('Booking not found.');
    if (current.status !== 'Pending' && current.status !== 'Approved') {
      throw new Error(`Cannot cancel a booking that is already ${current.status}.`);
    }

    if (current.status === 'Approved') {
      const slotDocs = listDocs<{
        equipmentId: string;
        date: string;
        slotIndex: number;
        bookingId: string;
      }>('bookingSlots');
      for (const s of slotDocs) {
        if (
          s.equipmentId === current.equipmentId &&
          s.date === current.date &&
          slots.includes(Number(s.slotIndex)) &&
          s.bookingId === booking.id
        ) {
          deleteDocById('bookingSlots', s.id);
        }
      }
    }

    if (current.userId === actorUid) {
      updateDocById('bookings', booking.id, {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
    } else if (isAdminActor) {
      updateDocById('bookings', booking.id, {
        status: 'Cancelled',
        rejectionReason: 'Cancelled by laboratory administrator.',
        reviewedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      throw new Error('Unauthorized to cancel this reservation.');
    }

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
    updateDocById('bookings', booking.id, {
      status: 'Completed',
      rejectionReason: '',
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    updateDocById('equipment', booking.equipmentId, {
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
    const recordId = addDocTo('maintenanceRecords', {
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
      relatedId: recordId,
    });

    return recordId;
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
    updateDocById('maintenanceRecords', record.id, {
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
    const existing = getDocById<{ status: string }>('waitlists', docId);
    if (existing && existing.status !== 'Cancelled') {
      throw new Error(
        `You are already on the waitlist for ${params.equipment.name} on ${params.date}. Duplicate waitlist entries are prevented.`
      );
    }

    setDocById('waitlists', docId, {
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
    updateDocById('waitlists', waitlistId, {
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
    updateDocById('waitlists', entry.id, {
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
