import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'researcher' | 'admin' | 'technician';

export type EquipmentCategory =
  | 'Imaging & Microscopy'
  | 'Separation & Prep'
  | 'Spectroscopy & Optics'
  | 'Additive Manufacturing'
  | 'Molecular Biology'
  | 'Metrology & Analytical'
  | 'Electronics & Signal'
  | 'Materials Testing';

export type EquipmentStatus = 'Available' | 'In Use' | 'Under Maintenance' | 'Offline';

export type BookingStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | 'Completed';

export type MaintenanceType = 'Scheduled Service' | 'Fault Report' | 'Calibration' | 'Emergency Repair';
export type MaintenanceSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type MaintenanceStatus = 'Open' | 'Scheduled' | 'In Progress' | 'Resolved';

export type WaitlistStatus = 'Waiting' | 'Notified' | 'Fulfilled' | 'Cancelled';

export type NotificationCategory =
  | 'booking_submitted'
  | 'booking_approved'
  | 'booking_rejected'
  | 'booking_cancelled'
  | 'reservation_approaching'
  | 'maintenance_scheduled'
  | 'waitlist_available'
  | 'fault_reported';

export type NavSection =
  | 'dashboard'
  | 'equipment'
  | 'bookings'
  | 'calendar'
  | 'assistant'
  | 'analytics'
  | 'maintenance'
  | 'admin'
  | 'profile';

export const EQUIPMENT_CATEGORIES: EquipmentCategory[] = [
  'Imaging & Microscopy',
  'Separation & Prep',
  'Spectroscopy & Optics',
  'Additive Manufacturing',
  'Molecular Biology',
  'Metrology & Analytical',
  'Electronics & Signal',
  'Materials Testing',
];

export const EQUIPMENT_STATUSES: EquipmentStatus[] = [
  'Available',
  'In Use',
  'Under Maintenance',
  'Offline',
];

export const BOOKING_STATUSES: BookingStatus[] = [
  'Pending',
  'Approved',
  'Rejected',
  'Cancelled',
  'Completed',
];

export const MAINTENANCE_TYPES: MaintenanceType[] = [
  'Scheduled Service',
  'Fault Report',
  'Calibration',
  'Emergency Repair',
];

export const MAINTENANCE_SEVERITIES: MaintenanceSeverity[] = ['Low', 'Medium', 'High', 'Critical'];
export const MAINTENANCE_STATUSES: MaintenanceStatus[] = ['Open', 'Scheduled', 'In Progress', 'Resolved'];

// Synchronized with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idMax: 128,
  displayNameMax: 100,
  emailMax: 160,
  departmentMax: 120,
  equipmentCodeMin: 2,
  equipmentCodeMax: 32,
  equipmentNameMax: 120,
  descriptionMax: 1000,
  locationMax: 120,
  instructionsMax: 2000,
  specsMax: 600,
  purposeMin: 3,
  purposeMax: 500,
  rejectionReasonMax: 300,
  maintenanceTitleMin: 3,
  maintenanceTitleMax: 140,
  notesMax: 1000,
  waitlistPurposeMax: 400,
  notificationTitleMax: 140,
  notificationMessageMax: 500,
} as const;

export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_REGEX = /^\d{2}:\d{2}$/;

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  department: string;
  role: UserRole;
  requestedRole: UserRole;
  isActive: boolean;
  isDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Equipment {
  id: string;
  equipmentCode: string;
  name: string;
  category: EquipmentCategory;
  description: string;
  location: string;
  status: EquipmentStatus;
  operatingInstructions: string;
  specs: string;
  minBookingMinutes: number;
  maxBookingMinutes: number;
  usageHours: number;
  maintenanceThresholdHours: number;
  lastServiceDate: string;
  nextServiceDate: string;
  imageUrl: string;
  isDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Booking {
  id: string;
  equipmentId: string;
  equipmentName: string;
  userId: string;
  userName: string;
  date: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  purpose: string;
  status: BookingStatus;
  rejectionReason: string;
  reviewedBy: string;
  isDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BookingSlot {
  id: string;
  equipmentId: string;
  date: string;
  slotIndex: number;
  bookingId: string;
  createdAt?: Timestamp;
}

export interface MaintenanceRecord {
  id: string;
  equipmentId: string;
  equipmentName: string;
  type: MaintenanceType;
  severity: MaintenanceSeverity;
  title: string;
  description: string;
  status: MaintenanceStatus;
  reportedBy: string;
  reportedByName: string;
  assignedTo: string;
  scheduledDate: string;
  resolvedDate: string;
  notes: string;
  isDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WaitlistEntry {
  id: string;
  equipmentId: string;
  equipmentName: string;
  userId: string;
  userName: string;
  date: string;
  preferredStartTime: string;
  preferredEndTime: string;
  purpose: string;
  status: WaitlistStatus;
  isDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  read: boolean;
  relatedId: string;
  isDemo: boolean;
  createdAt?: Timestamp;
}

export interface AssistantRecommendation {
  equipmentId: string;
  equipmentCode: string;
  name: string;
  suitabilityReason: string;
  specsMatch: string;
  availabilitySummary: string;
  isImmediatelyBookable: boolean;
  alternativeNote: string;
}

export interface AssistantResponse {
  summary: string;
  recommendations: AssistantRecommendation[];
  safetyAndPrepNotes: string;
  reservationDisclaimer: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
