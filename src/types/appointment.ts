export type ThemeId =
  | 'dark-red'
  | 'black'
  | 'classic-green'
  | 'light-aqua'
  | 'brown'
  | 'light-yellow';

export type SurfaceFinish = 'liquid' | 'glass' | 'solid';

export type PageId =
  | 'home'
  | 'explore'
  | 'specialist'
  | 'book'
  | 'appointments'
  | 'calendar'
  | 'profile';

export interface HistoryEntry {
  page: PageId;
  param?: string;
  label: string;
}

export type ConsultationMode = 'In-Person Studio' | 'Encrypted Video' | 'Priority Phone';

export type AppointmentStatus = 'upcoming' | 'completed' | 'cancelled';

export interface ServicePackage {
  id: string;
  title: string;
  durationMinutes: number;
  priceBdt: number;
  description: string;
}

export interface Specialist {
  id: string;
  name: string;
  title: string;
  category: 'Healthcare' | 'Legal & Wealth' | 'Architecture' | 'Wellness';
  location: string;
  suiteName: string;
  rating: number;
  reviewCount: number;
  experienceYears: number;
  languages: string[];
  avatarUrl: string;
  bio: string;
  credentials: string[];
  prepChecklist: string[];
  modes: ConsultationMode[];
  services: ServicePackage[];
  dailySlots: string[];
  nextAvailableLabel: string;
}

export interface Appointment {
  id: string;
  ownerUid?: string;
  referenceCode: string;
  specialistId: string;
  specialistName: string;
  specialistTitle: string;
  specialistAvatar: string;
  category: Specialist['category'];
  serviceId: string;
  serviceTitle: string;
  durationMinutes: number;
  priceBdt: number;
  date: string; // YYYY-MM-DD
  timeSlot: string; // e.g. "10:30 AM"
  timezone: string;
  mode: ConsultationMode;
  suiteName: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  notes: string;
  priority: 'Standard' | 'Urgent';
  status: AppointmentStatus;
  emailStatus?: 'sent' | 'queued_preview';
  emailMessageId?: string;
  emailPreviewUrl?: string;
  emailTransportMode?: 'smtp' | 'ethereal' | 'preview';
  confirmationEmailSummary?: string;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  ownerUid: string;
  authorName: string;
  authorEmail?: string;
  specialistName: string;
  bookingRef: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}
