import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import type { Appointment } from '../types/appointment';
import { isNativePlatform } from './capacitorBridge';
import { requestFcmWebToken, subscribeFcmForeground } from '../firebase';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface ScheduledReminderInfo {
  appointmentId: string;
  referenceCode: string;
  specialistName: string;
  appointmentAt: Date;
  reminderAt: Date;
  status: 'scheduled' | 'within-window' | 'passed' | 'muted';
}

export const DEFAULT_REMINDER_LEAD_MINUTES =
  Number(import.meta.env.VITE_REMINDER_LEAD_MINUTES) || 60;

const webTimers = new Map<string, number>();

export function parseAppointmentDateTime(dateStr: string, timeSlot: string): Date {
  const [y, m, d] = dateStr.split('-').map((v) => parseInt(v, 10));
  const match = timeSlot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  let hour = 9;
  let minute = 0;
  if (match) {
    hour = parseInt(match[1], 10);
    minute = parseInt(match[2], 10);
    const period = match[3].toUpperCase();
    if (period === 'PM' && hour !== 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
  }
  return new Date(y || 2026, (m || 1) - 1, d || 1, hour, minute, 0, 0);
}

export function getReminderTriggerDate(
  dateStr: string,
  timeSlot: string,
  leadMinutes = DEFAULT_REMINDER_LEAD_MINUTES,
): Date {
  const aptDate = parseAppointmentDateTime(dateStr, timeSlot);
  return new Date(aptDate.getTime() - leadMinutes * 60_000);
}

export function stableNotificationId(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 2_000_000_000 || 1001;
}

export function formatReminderLabel(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const pushPerm = await PushNotifications.checkPermissions();
      const localPerm = await LocalNotifications.checkPermissions();
      if (pushPerm.receive === 'granted' || localPerm.display === 'granted') {
        return 'granted';
      }
      if (pushPerm.receive === 'denied' && localPerm.display === 'denied') {
        return 'denied';
      }
      return 'prompt';
    } catch {
      return 'prompt';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'prompt';
}

export async function requestNotificationPermissions(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const pushStatus = await PushNotifications.requestPermissions();
      if (pushStatus.receive === 'granted') {
        await PushNotifications.register();
      }
      const localStatus = await LocalNotifications.requestPermissions();
      if (pushStatus.receive === 'granted' || localStatus.display === 'granted') {
        return 'granted';
      }
      if (pushStatus.receive === 'denied' && localStatus.display === 'denied') {
        return 'denied';
      }
      return 'prompt';
    } catch {
      return 'prompt';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      const fcmToken = await requestFcmWebToken();
      if (fcmToken) {
        localStorage.setItem('vela_push_token', fcmToken);
      }
    }
    return result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'prompt';
  }
}

export function registerNotificationListeners(
  onOpenAppointment: (appointmentId: string) => void,
  onForegroundAlert: (title: string, body: string, appointmentId?: string) => void,
): () => void {
  const webCleanupFns: Array<() => void> = [];

  if (!isNativePlatform()) {
    void subscribeFcmForeground((title, body, aptId) => {
      onForegroundAlert(title, body, aptId);
    }).then((unsub) => {
      webCleanupFns.push(unsub);
    });
    return () => {
      webCleanupFns.forEach((fn) => fn());
    };
  }

  const removers: Array<() => Promise<void>> = [];

  PushNotifications.addListener('registration', (token) => {
    localStorage.setItem('vela_push_token', token.value);
  })
    .then((h) => removers.push(() => h.remove()))
    .catch(() => {});

  PushNotifications.addListener('pushNotificationReceived', (notification) => {
    const aptId = (notification.data?.appointmentId as string | undefined) || undefined;
    onForegroundAlert(
      notification.title || 'Upcoming Appointment Reminder',
      notification.body || 'Your consultation begins in 1 hour.',
      aptId,
    );
  })
    .then((h) => removers.push(() => h.remove()))
    .catch(() => {});

  PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
    const aptId = action.notification.data?.appointmentId as string | undefined;
    if (aptId) onOpenAppointment(aptId);
  })
    .then((h) => removers.push(() => h.remove()))
    .catch(() => {});

  LocalNotifications.addListener('localNotificationReceived', (notification) => {
    const aptId = (notification.extra?.appointmentId as string | undefined) || undefined;
    onForegroundAlert(
      notification.title || 'Appointment in 1 Hour',
      notification.body || 'Please review your pre-visit checklist.',
      aptId,
    );
  })
    .then((h) => removers.push(() => h.remove()))
    .catch(() => {});

  LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
    const aptId = action.notification.extra?.appointmentId as string | undefined;
    if (aptId) onOpenAppointment(aptId);
  })
    .then((h) => removers.push(() => h.remove()))
    .catch(() => {});

  return () => {
    removers.forEach((fn) => {
      void fn();
    });
  };
}

function clearWebTimers() {
  webTimers.forEach((timerId) => window.clearTimeout(timerId));
  webTimers.clear();
}

function dispatchNotificationNow(
  title: string,
  body: string,
  appointmentId: string | undefined,
  onForegroundAlert: (title: string, body: string, appointmentId?: string) => void,
) {
  onForegroundAlert(title, body, appointmentId);
  if (!isNativePlatform() && typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          tag: appointmentId || 'vela-reminder',
        });
      } catch {
        // Ignore browser notification restrictions inside sandboxed iframes
      }
    }
  }
}

export async function syncAppointmentReminders(
  appointments: Appointment[],
  globalEnabled: boolean,
  mutedIds: string[],
  onForegroundAlert: (title: string, body: string, appointmentId?: string) => void,
  leadMinutes = DEFAULT_REMINDER_LEAD_MINUTES,
): Promise<ScheduledReminderInfo[]> {
  const now = Date.now();
  const mutedSet = new Set(mutedIds);
  const upcoming = appointments.filter((a) => a.status === 'upcoming');
  const results: ScheduledReminderInfo[] = [];

  clearWebTimers();

  if (isNativePlatform()) {
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }
    } catch {
      // Ignore if LocalNotifications unavailable
    }
  }

  const nativeToSchedule: Array<{
    id: number;
    title: string;
    body: string;
    schedule: { at: Date; allowWhileIdle: boolean };
    extra: { appointmentId: string; referenceCode: string };
  }> = [];

  for (const apt of upcoming) {
    const appointmentAt = parseAppointmentDateTime(apt.date, apt.timeSlot);
    const reminderAt = getReminderTriggerDate(apt.date, apt.timeSlot, leadMinutes);
    const isMuted = !globalEnabled || mutedSet.has(apt.id);

    if (isMuted) {
      results.push({
        appointmentId: apt.id,
        referenceCode: apt.referenceCode,
        specialistName: apt.specialistName,
        appointmentAt,
        reminderAt,
        status: 'muted',
      });
      continue;
    }

    const msUntilApt = appointmentAt.getTime() - now;
    const msUntilReminder = reminderAt.getTime() - now;

    if (msUntilApt <= 0) {
      results.push({
        appointmentId: apt.id,
        referenceCode: apt.referenceCode,
        specialistName: apt.specialistName,
        appointmentAt,
        reminderAt,
        status: 'passed',
      });
      continue;
    }

    if (msUntilReminder <= 0) {
      // Appointment is less than 1 hour away
      results.push({
        appointmentId: apt.id,
        referenceCode: apt.referenceCode,
        specialistName: apt.specialistName,
        appointmentAt,
        reminderAt,
        status: 'within-window',
      });
      continue;
    }

    results.push({
      appointmentId: apt.id,
      referenceCode: apt.referenceCode,
      specialistName: apt.specialistName,
      appointmentAt,
      reminderAt,
      status: 'scheduled',
    });

    const title = `Appointment in 1 Hour · ${apt.referenceCode}`;
    const body = `${apt.serviceTitle} with ${apt.specialistName} at ${apt.timeSlot} (${apt.mode}).`;

    if (isNativePlatform()) {
      nativeToSchedule.push({
        id: stableNotificationId(apt.id),
        title,
        body,
        schedule: { at: reminderAt, allowWhileIdle: true },
        extra: { appointmentId: apt.id, referenceCode: apt.referenceCode },
      });
    } else if (msUntilReminder <= 2_073_600_000) {
      // Schedule web timer (within 24 days safe setTimeout limit)
      const timerId = window.setTimeout(() => {
        dispatchNotificationNow(title, body, apt.id, onForegroundAlert);
      }, msUntilReminder);
      webTimers.set(apt.id, timerId);
    }
  }

  if (isNativePlatform() && nativeToSchedule.length > 0) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') {
        await LocalNotifications.schedule({ notifications: nativeToSchedule });
      }
    } catch {
      // Graceful fallback
    }
  }

  return results;
}

export async function triggerTestReminder(
  apt: Appointment | undefined,
  onForegroundAlert: (title: string, body: string, appointmentId?: string) => void,
): Promise<void> {
  const title = apt
    ? `1-Hour Reminder · ${apt.referenceCode}`
    : '1-Hour Appointment Reminder';
  const body = apt
    ? `${apt.serviceTitle} with ${apt.specialistName} begins in 1 hour (${apt.timeSlot} · ${apt.mode}).`
    : 'Your scheduled consultation begins in 1 hour. Review your preparation checklist.';

  if (isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: stableNotificationId(`test-${Date.now()}`),
              title,
              body,
              schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true },
              extra: apt ? { appointmentId: apt.id, referenceCode: apt.referenceCode } : {},
            },
          ],
        });
      }
    } catch {
      // Fall back to in-app alert
    }
  }

  dispatchNotificationNow(title, body, apt?.id, onForegroundAlert);
}
