import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Appointment,
  AppointmentStatus,
  FeedbackEntry,
} from '../types/appointment';

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapAppointmentDoc(id: string, raw: Record<string, unknown>): Appointment {
  return {
    id,
    ownerUid: String(raw.ownerUid || ''),
    referenceCode: String(raw.referenceCode || ''),
    specialistId: String(raw.specialistId || ''),
    specialistName: String(raw.specialistName || ''),
    specialistTitle: String(raw.specialistTitle || ''),
    specialistAvatar: String(raw.specialistAvatar || ''),
    category: raw.category as Appointment['category'],
    serviceId: String(raw.serviceId || ''),
    serviceTitle: String(raw.serviceTitle || ''),
    durationMinutes: Number(raw.durationMinutes || 30),
    priceBdt: Number(raw.priceBdt ?? raw.grandTotalBdt ?? raw.serviceFeeBdt ?? 0),
    date: String(raw.date || ''),
    timeSlot: String(raw.timeSlot || ''),
    timezone: String(raw.timezone || 'Asia/Dhaka'),
    mode: raw.mode as Appointment['mode'],
    suiteName: String(raw.suiteName || ''),
    clientName: String(raw.clientName || ''),
    clientEmail: String(raw.clientEmail || ''),
    clientPhone: String(raw.clientPhone || ''),
    notes: String(raw.notes || ''),
    priority: raw.priority === 'Urgent' ? 'Urgent' : 'Standard',
    status: (raw.status as AppointmentStatus) || 'upcoming',
    createdAt: timestampToIso(raw.createdAt),
  };
}

export function subscribeUserAppointments(
  uid: string,
  onData: (appointments: Appointment[]) => void,
  onError?: (err: Error) => void,
): () => void {
  if (!db) return () => {};
  const path = 'appointments';
  const q = query(collection(db, path), where('ownerUid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapAppointmentDoc(d.id, d.data()));
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createFirestoreAppointment(
  uid: string,
  apt: Appointment,
): Promise<void> {
  if (!db) return;
  const aptPath = `appointments/${apt.id}`;
  try {
    await setDoc(doc(db, 'appointments', apt.id), {
      ownerUid: uid,
      referenceCode: apt.referenceCode,
      specialistId: apt.specialistId,
      specialistName: apt.specialistName.slice(0, 120),
      specialistTitle: apt.specialistTitle.slice(0, 160),
      specialistAvatar: apt.specialistAvatar.slice(0, 300),
      category: apt.category,
      serviceId: apt.serviceId,
      serviceTitle: apt.serviceTitle.slice(0, 160),
      durationMinutes: Math.max(5, Math.min(480, Math.round(apt.durationMinutes || 30))),
      priceBdt: Math.max(0, Math.round(apt.priceBdt || 0)),
      date: apt.date,
      timeSlot: apt.timeSlot.slice(0, 20),
      timezone: (apt.timezone || 'Asia/Dhaka').slice(0, 64),
      mode: apt.mode,
      suiteName: apt.suiteName.slice(0, 120),
      clientName: apt.clientName.slice(0, 120),
      clientEmail: apt.clientEmail.slice(0, 160),
      clientPhone: (apt.clientPhone || '').slice(0, 40),
      notes: (apt.notes || '').slice(0, 1000),
      priority: apt.priority === 'Urgent' ? 'Urgent' : 'Standard',
      status: 'upcoming',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, aptPath);
  }
}

export async function rescheduleFirestoreAppointment(
  appointmentId: string,
  date: string,
  timeSlot: string,
): Promise<void> {
  if (!db) return;
  const path = `appointments/${appointmentId}`;
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), {
      date,
      timeSlot: timeSlot.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateFirestoreAppointmentStatus(
  appointmentId: string,
  status: 'completed' | 'cancelled',
): Promise<void> {
  if (!db) return;
  const path = `appointments/${appointmentId}`;
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePushPreferenceToFirestore(
  uid: string,
  prefs: {
    remindersEnabled: boolean;
    leadMinutes: number;
    fcmToken: string;
    platform: 'web' | 'ios' | 'android';
  },
): Promise<void> {
  if (!db) return;
  const path = `pushPreferences/${uid}`;
  const ref = doc(db, 'pushPreferences', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        remindersEnabled: prefs.remindersEnabled,
        leadMinutes: prefs.leadMinutes,
        fcmToken: prefs.fcmToken.slice(0, 512),
        platform: prefs.platform,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerUid: uid,
        remindersEnabled: prefs.remindersEnabled,
        leadMinutes: prefs.leadMinutes,
        fcmToken: prefs.fcmToken.slice(0, 512),
        platform: prefs.platform,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// TRANSPARENT PUBLIC FEEDBACK
// ============================================================================
export function subscribePublicFeedbacks(
  onData: (items: FeedbackEntry[]) => void,
  onError?: (err: Error) => void,
): () => void {
  if (!db) return () => {};
  const path = 'feedbacks';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: FeedbackEntry[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          ownerUid: String(raw.ownerUid || ''),
          authorName: String(raw.authorName || ''),
          specialistName: String(raw.specialistName || ''),
          bookingRef: String(raw.bookingRef || ''),
          rating: Number(raw.rating || 5),
          comment: String(raw.comment || ''),
          verifiedPurchase: Boolean(raw.verifiedPurchase),
          createdAt: timestampToIso(raw.createdAt),
        };
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createFirestoreFeedback(
  uid: string,
  entry: FeedbackEntry,
): Promise<void> {
  if (!db) return;
  const path = `feedbacks/${entry.id}`;
  try {
    await setDoc(doc(db, 'feedbacks', entry.id), {
      ownerUid: uid,
      authorName: entry.authorName.slice(0, 120),
      specialistName: entry.specialistName.slice(0, 120),
      bookingRef: (entry.bookingRef || '').slice(0, 24),
      rating: Math.max(1, Math.min(5, Math.round(entry.rating))),
      comment: entry.comment.slice(0, 800),
      verifiedPurchase: Boolean(entry.verifiedPurchase),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
