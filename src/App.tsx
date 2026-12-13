import { useCallback, useEffect, useMemo, useState } from 'react';
import AOS from 'aos';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { SPECIALISTS } from './data/specialists';
import type {
  Appointment,
  FeedbackEntry,
  Specialist,
  SurfaceFinish,
  ThemeId,
} from './types/appointment';
import { getNextCycleTheme, THEMES } from './utils/themes';
import { formatBdt } from './utils/currency';
import { isNativePlatform, syncNativeStatusBar, triggerHaptic } from './utils/capacitorBridge';
import { useNavigationStack } from './hooks/useNavigationStack';
import { useScrollDirection } from './hooks/useScrollDirection';
import { FloatingNavbarIsland } from './components/FloatingNavbarIsland';
import { ScrollControls } from './components/ScrollControls';
import { ExitConfirmModal, SwipeBackOverlay } from './components/ExitConfirmModal';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  signInWithGooglePopup,
  signOutFirebase,
  trackFirebaseEvent,
} from './firebase';
import {
  createFirestoreAppointment,
  createFirestoreFeedback,
  rescheduleFirestoreAppointment,
  savePushPreferenceToFirestore,
  subscribePublicFeedbacks,
  subscribeUserAppointments,
  updateFirestoreAppointmentStatus,
} from './services/firestoreAppointments';
import {
  DEFAULT_REMINDER_LEAD_MINUTES,
  getNotificationPermissionStatus,
  registerNotificationListeners,
  requestNotificationPermissions,
  syncAppointmentReminders,
  triggerTestReminder,
  type NotificationPermissionState,
  type ScheduledReminderInfo,
} from './utils/notificationScheduler';
import { ReminderToast, type ActiveReminderToast } from './components/ReminderToast';
import { HomeView } from './views/HomeView';
import { ExploreView } from './views/ExploreView';
import { SpecialistDetailView } from './views/SpecialistDetailView';
import { BookingView, type CreateBookingPayload } from './views/BookingView';
import { AppointmentsView } from './views/AppointmentsView';
import { CalendarView } from './views/CalendarView';
import { ProfileView } from './views/ProfileView';

const STORAGE_APTS_KEY = 'vela_appointments_cache_v1';
const STORAGE_THEME_KEY = 'vela_theme_v1';
const STORAGE_FINISH_KEY = 'vela_finish_v1';
const STORAGE_REMINDERS_KEY = 'vela_reminders_enabled_v1';
const STORAGE_MUTED_KEY = 'vela_reminders_muted_v1';

function getTodayYmd(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface SafeFetchResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage?: string;
  isBackendUnavailable: boolean;
}

function buildApiUrl(endpoint: string): string {
  const rawBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').trim();
  const cleanBase = rawBase.replace(/\/+$/, '') || '/api';
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${cleanBase}${cleanEndpoint}`;
}

async function safeFetchJson<T>(
  endpoint: string,
  init?: RequestInit,
): Promise<SafeFetchResult<T>> {
  try {
    const res = await fetch(buildApiUrl(endpoint), init);
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const trimmed = rawText.trim();

    let parsed: unknown = null;
    if (trimmed.length > 0 && !trimmed.startsWith('<')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = null;
      }
    }

    const errorMessage =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : undefined;

    const isJsonResponse = contentType.includes('application/json') && parsed !== null;
    const isBackendUnavailable =
      !isJsonResponse ||
      ((res.status === 404 || res.status === 405) && !errorMessage) ||
      res.status >= 502;

    return {
      ok: res.ok && isJsonResponse,
      status: res.status,
      data: isJsonResponse ? (parsed as T) : null,
      errorMessage,
      isBackendUnavailable,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      errorMessage: 'Backend API unreachable',
      isBackendUnavailable: true,
    };
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY) as ThemeId | null;
    if (saved && saved in THEMES) return saved;
    const envDefault = import.meta.env.VITE_DEFAULT_THEME as ThemeId | undefined;
    return envDefault && envDefault in THEMES ? envDefault : 'dark-red';
  });

  const [surfaceFinish, setSurfaceFinish] = useState<SurfaceFinish>(() => {
    const saved = localStorage.getItem(STORAGE_FINISH_KEY) as SurfaceFinish | null;
    if (saved === 'liquid' || saved === 'glass' || saved === 'solid') return saved;
    const envFinish = import.meta.env.VITE_DEFAULT_SURFACE_FINISH as SurfaceFinish | undefined;
    return envFinish === 'liquid' || envFinish === 'glass' || envFinish === 'solid'
      ? envFinish
      : 'liquid';
  });

  const [specialists, setSpecialists] = useState<Specialist[]>(SPECIALISTS);
  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    try {
      const cached = localStorage.getItem(STORAGE_APTS_KEY);
      return cached ? (JSON.parse(cached) as Appointment[]) : [];
    } catch {
      return [];
    }
  });
  const [selectedDate, setSelectedDate] = useState<string>(getTodayYmd);
  const [bookingContext, setBookingContext] = useState<{
    specialistId?: string;
    serviceId?: string;
    slot?: string;
  }>({});
  const [timezone, setTimezone] = useState<string>('local');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_REMINDERS_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [mutedAppointmentIds, setMutedAppointmentIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MUTED_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [permissionState, setPermissionState] = useState<NotificationPermissionState>('prompt');
  const [scheduledReminders, setScheduledReminders] = useState<ScheduledReminderInfo[]>([]);
  const [reminderToast, setReminderToast] = useState<ActiveReminderToast | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);

  const nav = useNavigationStack();
  const scroll = useScrollDirection();

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authUser) {
      try {
        const token = await authUser.getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch {
        // Ignore token refresh errors
      }
    }
    return headers;
  }, [authUser]);

  // Initialize AOS
  useEffect(() => {
    AOS.init({
      duration: 600,
      easing: 'ease-out-cubic',
      once: false,
      mirror: true,
      offset: 36,
    });
  }, []);

  // Refresh AOS whenever current page or param updates
  useEffect(() => {
    const timer = window.setTimeout(() => {
      AOS.refreshHard();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [nav.current.page, nav.current.param]);

  // Apply Theme & Surface Finish to documentElement and Capacitor StatusBar
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.finish = surfaceFinish;
    localStorage.setItem(STORAGE_THEME_KEY, theme);
    localStorage.setItem(STORAGE_FINISH_KEY, surfaceFinish);
    void syncNativeStatusBar(THEMES[theme].isLight);
  }, [theme, surfaceFinish]);

  // Auth state listener
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load Specialists, Public Feedbacks, & Appointments
  useEffect(() => {
    let active = true;
    void safeFetchJson<Specialist[]>('/specialists').then((res) => {
      if (active && res.ok && Array.isArray(res.data) && res.data.length > 0) {
        setSpecialists(res.data);
      }
    });

    void safeFetchJson<FeedbackEntry[]>('/feedback').then((res) => {
      if (active && res.ok && Array.isArray(res.data)) {
        const items = res.data;
        setFeedbacks((prev) => {
          const byId = new Map<string, FeedbackEntry>();
          items.forEach((f) => byId.set(f.id, f));
          prev.forEach((f) => byId.set(f.id, f));
          return Array.from(byId.values()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );
        });
      }
    });

    const unsubFeedback = subscribePublicFeedbacks(
      (fsItems) => {
        if (!active) return;
        setFeedbacks((prev) => {
          const byId = new Map<string, FeedbackEntry>();
          prev.forEach((f) => byId.set(f.id, f));
          fsItems.forEach((f) => byId.set(f.id, f));
          return Array.from(byId.values()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );
        });
      },
      () => {},
    );

    if (authReady && authUser) {
      const unsubApts = subscribeUserAppointments(
        authUser.uid,
        (items) => {
          if (!active) return;
          setAppointments(items);
          localStorage.setItem(STORAGE_APTS_KEY, JSON.stringify(items));
        },
        (err) => {
          console.warn('Firestore subscription notice:', err.message);
        },
      );
      return () => {
        active = false;
        unsubFeedback();
        unsubApts();
      };
    }

    void safeFetchJson<Appointment[]>('/appointments').then((res) => {
      if (active && res.ok && Array.isArray(res.data)) {
        setAppointments(res.data);
        localStorage.setItem(STORAGE_APTS_KEY, JSON.stringify(res.data));
      }
    });

    return () => {
      active = false;
      unsubFeedback();
    };
  }, [authReady, authUser]);

  const showForegroundAlert = useCallback(
    (title: string, body: string, appointmentId?: string) => {
      setReminderToast({
        id: `${Date.now()}`,
        title,
        body,
        appointmentId,
      });
    },
    [],
  );

  // Check notification permissions & register Capacitor Push/Local listeners
  useEffect(() => {
    void getNotificationPermissionStatus().then(setPermissionState);
    const cleanup = registerNotificationListeners(
      (appointmentId) => {
        nav.navigateTo('appointments', appointmentId, 'My Appointments');
      },
      showForegroundAlert,
    );
    return cleanup;
  }, [nav.navigateTo, showForegroundAlert]);

  // Sync 1-hour-before scheduled reminders whenever appointments or settings change
  useEffect(() => {
    let active = true;
    localStorage.setItem(STORAGE_REMINDERS_KEY, String(remindersEnabled));
    localStorage.setItem(STORAGE_MUTED_KEY, JSON.stringify(mutedAppointmentIds));

    void syncAppointmentReminders(
      appointments,
      remindersEnabled,
      mutedAppointmentIds,
      showForegroundAlert,
    ).then((info) => {
      if (active) setScheduledReminders(info);
    });

    return () => {
      active = false;
    };
  }, [appointments, remindersEnabled, mutedAppointmentIds, showForegroundAlert]);

  const handleRequestNotificationPermission = useCallback(async () => {
    const next = await requestNotificationPermissions();
    setPermissionState(next);
    const info = await syncAppointmentReminders(
      appointments,
      remindersEnabled,
      mutedAppointmentIds,
      showForegroundAlert,
    );
    setScheduledReminders(info);
    if (authUser && authUser.emailVerified) {
      const token = localStorage.getItem('vela_push_token') || '';
      void savePushPreferenceToFirestore(authUser.uid, {
        remindersEnabled,
        leadMinutes: DEFAULT_REMINDER_LEAD_MINUTES,
        fcmToken: token,
        platform: isNativePlatform() ? 'ios' : 'web',
      }).catch(() => {});
    }
  }, [appointments, remindersEnabled, mutedAppointmentIds, showForegroundAlert, authUser]);

  const handleToggleRemindersEnabled = useCallback(() => {
    setRemindersEnabled((prev) => {
      const next = !prev;
      if (authUser && authUser.emailVerified) {
        const token = localStorage.getItem('vela_push_token') || '';
        void savePushPreferenceToFirestore(authUser.uid, {
          remindersEnabled: next,
          leadMinutes: DEFAULT_REMINDER_LEAD_MINUTES,
          fcmToken: token,
          platform: isNativePlatform() ? 'ios' : 'web',
        }).catch(() => {});
      }
      return next;
    });
  }, [authUser]);

  const handleToggleMuteAppointment = useCallback((id: string) => {
    setMutedAppointmentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    try {
      await signInWithGooglePopup();
      void trackFirebaseEvent('login', { method: 'google' });
    } catch (err) {
      console.warn('Google sign-in cancelled or failed:', err);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    await signOutFirebase();
    void trackFirebaseEvent('logout');
  }, []);

  const handleCycleTheme = useCallback(() => {
    setTheme((prev) => getNextCycleTheme(prev));
    void triggerHaptic('light');
  }, []);

  const handleSelectTheme = useCallback((next: ThemeId) => {
    setTheme(next);
    void triggerHaptic('light');
  }, []);

  const handleQuickBook = useCallback(
    (specialistId: string, date?: string, slot?: string) => {
      if (date) setSelectedDate(date);
      setBookingContext({ specialistId, slot });
      const sp = specialists.find((s) => s.id === specialistId);
      nav.navigateTo('book', specialistId, sp ? `Book · ${sp.name}` : 'Book Appointment');
    },
    [specialists, nav],
  );

  const handleBookService = useCallback(
    (specialistId: string, serviceId: string) => {
      setBookingContext({ specialistId, serviceId });
      const sp = specialists.find((s) => s.id === specialistId);
      nav.navigateTo('book', specialistId, sp ? `Book · ${sp.name}` : 'Book Appointment');
    },
    [specialists, nav],
  );

  const handleCreateAppointment = useCallback(
    async (payload: CreateBookingPayload): Promise<Appointment> => {
      if (!authUser || !authUser.emailVerified) {
        throw new Error('Please sign in with your verified Google account before booking.');
      }

      const conflict = appointments.some(
        (a) =>
          a.status === 'upcoming' &&
          a.specialistId === payload.specialistId &&
          a.date === payload.date &&
          a.timeSlot === payload.timeSlot,
      );
      if (conflict) {
        throw new Error(
          `The ${payload.timeSlot} slot on ${payload.date} is already reserved. Please select another time.`,
        );
      }

      const headers = await getAuthHeaders();
      const result = await safeFetchJson<Appointment>('/appointments', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      let created: Appointment;

      if (result.ok && result.data?.id) {
        created = result.data;
      } else if (result.isBackendUnavailable) {
        const specialist = specialists.find((s) => s.id === payload.specialistId);
        const service = specialist?.services.find((srv) => srv.id === payload.serviceId);
        if (!specialist || !service) {
          throw new Error('Specialist or service package not found.');
        }

        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const nowIso = new Date().toISOString();
        const aptId = `apt-${Date.now()}-${randomNum}`;
        const referenceCode = `VEL-${randomNum}`;

        const summaryLines = [
          `Vela Appointments · Specialist Confirmation`,
          `Reference: ${referenceCode}`,
          `Client: ${payload.clientName} (${payload.clientEmail})`,
          `Specialist: ${specialist.name} · ${service.title}`,
          `Consultation Fee: ${formatBdt(service.priceBdt)} BDT (${service.durationMinutes} min)`,
          `Schedule: ${payload.date} at ${payload.timeSlot} (${payload.timezone || 'Asia/Dhaka'})`,
          `Format: ${payload.mode} (${specialist.suiteName})`,
          `Notes: ${payload.notes || 'None'}`,
        ].join('\n');

        created = {
          id: aptId,
          ownerUid: authUser.uid,
          referenceCode,
          specialistId: specialist.id,
          specialistName: specialist.name,
          specialistTitle: specialist.title,
          specialistAvatar: specialist.avatarUrl,
          category: specialist.category,
          serviceId: service.id,
          serviceTitle: service.title,
          durationMinutes: service.durationMinutes,
          priceBdt: service.priceBdt,
          date: payload.date,
          timeSlot: payload.timeSlot,
          timezone: (payload.timezone || 'Asia/Dhaka').slice(0, 64),
          mode: payload.mode,
          suiteName: specialist.suiteName,
          clientName: payload.clientName.trim().slice(0, 120),
          clientEmail: payload.clientEmail.trim().slice(0, 160),
          clientPhone: payload.clientPhone.trim().slice(0, 40),
          emailStatus: 'queued_preview',
          emailTransportMode: 'preview',
          confirmationEmailSummary: summaryLines,
          notes: payload.notes.trim().slice(0, 1000),
          priority: payload.priority,
          status: 'upcoming',
          createdAt: nowIso,
        };
      } else {
        throw new Error(result.errorMessage || 'Booking failed. Please verify your details.');
      }

      await createFirestoreAppointment(authUser.uid, created);
      void trackFirebaseEvent('appointment_booked', {
        category: created.category,
        mode: created.mode,
      });
      return created;
    },
    [authUser, getAuthHeaders, appointments, specialists],
  );

  const handleReschedule = useCallback(
    async (id: string, nextDate: string, nextSlot: string) => {
      if (authUser && authUser.emailVerified) {
        await rescheduleFirestoreAppointment(id, nextDate, nextSlot);
      }
      const headers = await getAuthHeaders();
      const result = await safeFetchJson<Appointment>(`/appointments/${id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ date: nextDate, timeSlot: nextSlot }),
      });
      if (!result.ok && !result.isBackendUnavailable && !(authUser && authUser.emailVerified)) {
        throw new Error(result.errorMessage || 'Could not reschedule');
      }
      if (!authUser) {
        setAppointments((prev) => {
          const next = prev.map((a) => {
            if (a.id !== id) return a;
            if (result.ok && result.data) return result.data;
            return { ...a, date: nextDate, timeSlot: nextSlot };
          });
          localStorage.setItem(STORAGE_APTS_KEY, JSON.stringify(next));
          return next;
        });
      }
      void trackFirebaseEvent('appointment_rescheduled');
    },
    [authUser, getAuthHeaders],
  );

  const handleCancel = useCallback(
    async (id: string) => {
      if (authUser && authUser.emailVerified) {
        await updateFirestoreAppointmentStatus(id, 'cancelled');
      }
      const headers = await getAuthHeaders();
      const result = await safeFetchJson<Appointment>(`/appointments/${id}`, {
        method: 'DELETE',
        headers,
      });
      if (!result.ok && !result.isBackendUnavailable && !(authUser && authUser.emailVerified)) {
        throw new Error(result.errorMessage || 'Could not cancel');
      }
      if (!authUser) {
        setAppointments((prev) => {
          const next = prev.map((a) => {
            if (a.id !== id) return a;
            if (result.ok && result.data) return result.data;
            return { ...a, status: 'cancelled' as const };
          });
          localStorage.setItem(STORAGE_APTS_KEY, JSON.stringify(next));
          return next;
        });
      }
      void trackFirebaseEvent('appointment_cancelled');
    },
    [authUser, getAuthHeaders],
  );

  const handleComplete = useCallback(
    async (id: string) => {
      if (authUser && authUser.emailVerified) {
        await updateFirestoreAppointmentStatus(id, 'completed');
      }
      const headers = await getAuthHeaders();
      const result = await safeFetchJson<Appointment>(`/appointments/${id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'completed' }),
      });
      if (!result.ok && !result.isBackendUnavailable && !(authUser && authUser.emailVerified)) {
        throw new Error(result.errorMessage || 'Could not update');
      }
      if (!authUser) {
        setAppointments((prev) => {
          const next = prev.map((a) => {
            if (a.id !== id) return a;
            if (result.ok && result.data) return result.data;
            return { ...a, status: 'completed' as const };
          });
          localStorage.setItem(STORAGE_APTS_KEY, JSON.stringify(next));
          return next;
        });
      }
      void trackFirebaseEvent('appointment_completed');
    },
    [authUser, getAuthHeaders],
  );

  const handleSubmitFeedback = useCallback(
    async (payload: {
      authorName: string;
      specialistName: string;
      bookingRef: string;
      rating: number;
      comment: string;
    }) => {
      if (!authUser || !authUser.emailVerified) {
        throw new Error('Please sign in with Google to submit transparent feedback.');
      }
      if (payload.comment.trim().length < 5) {
        throw new Error('Feedback comment must be at least 5 characters.');
      }

      const headers = await getAuthHeaders();
      const result = await safeFetchJson<FeedbackEntry>('/feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      let created: FeedbackEntry;
      if (result.ok && result.data) {
        created = result.data;
      } else if (result.isBackendUnavailable) {
        const refTrim = payload.bookingRef.trim();
        const matchesRef =
          refTrim.length > 0 &&
          appointments.some(
            (a) => a.referenceCode.toLowerCase() === refTrim.toLowerCase(),
          );
        created = {
          id: `fb-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
          ownerUid: authUser.uid,
          authorName: payload.authorName.trim().slice(0, 120) || 'Verified Client',
          authorEmail: authUser.email || undefined,
          specialistName: payload.specialistName.trim().slice(0, 120) || 'Vela Specialist',
          bookingRef: refTrim.slice(0, 24),
          rating: Math.max(1, Math.min(5, Math.round(payload.rating))),
          comment: payload.comment.trim().slice(0, 800),
          verifiedPurchase: matchesRef || refTrim.length > 0,
          createdAt: new Date().toISOString(),
        };
      } else {
        throw new Error(result.errorMessage || 'Unable to submit feedback.');
      }

      await createFirestoreFeedback(authUser.uid, created);
      setFeedbacks((prev) => [created, ...prev.filter((f) => f.id !== created.id)]);
    },
    [authUser, getAuthHeaders, appointments],
  );

  const activeSpecialist = useMemo(
    () =>
      specialists.find((s) => s.id === nav.current.param) ||
      specialists[0],
    [specialists, nav.current.param],
  );

  if (nav.appExited) {
    return (
      <div className="min-h-screen liquid-ambient-bg flex items-center justify-center p-6">
        <div className="vela-island rounded-2xl max-w-sm w-full p-8 text-center space-y-4">
          <h1 className="text-xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
            Session Closed
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            You exited Vela Appointments. Your confirmed reservations remain saved.
          </p>
          <button
            type="button"
            onClick={nav.reenterApp}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Re-open Vela Appointments</span>
          </button>
        </div>
      </div>
    );
  }

  const slideOffset = nav.direction === 'forward' ? 28 : -28;

  return (
    <div className="min-h-screen liquid-ambient-bg relative overflow-x-hidden">
      {/* Subtle Ambient Liquid Mesh Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <div
          className="liquid-orb absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl opacity-60"
          style={{ backgroundColor: 'var(--mesh-1)' }}
        />
        <div
          className="liquid-orb absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-50"
          style={{ backgroundColor: 'var(--mesh-2)', animationDelay: '-5s' }}
        />
      </div>

      {/* Floating Fluid Navbar Island */}
      <FloatingNavbarIsland
        currentPage={nav.current.page}
        canGoBack={nav.canGoBack}
        previousLabel={nav.previous?.label}
        isHidden={scroll.isNavHidden}
        onBack={nav.goBack}
        onNavigate={nav.navigateTo}
        theme={theme}
        onCycleTheme={handleCycleTheme}
        onSelectTheme={handleSelectTheme}
        surfaceFinish={surfaceFinish}
        onSelectFinish={setSurfaceFinish}
        specialists={specialists}
        appointments={appointments}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        authUserEmail={authUser?.email}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
      />

      {/* Edge Swipe-Back Visual Feedback */}
      <SwipeBackOverlay
        isSwiping={nav.isSwiping}
        progress={nav.swipeProgress}
        canGoBack={nav.canGoBack}
        previousLabel={nav.previous?.label}
      />

      {/* Main Content Container */}
      <main
        className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 pt-24 pb-20"
        style={{ paddingTop: 'calc(5.75rem + env(safe-area-inset-top))' }}
      >
        {/* Navigation Stack Trail (Breadcrumb for real back-press clarity) */}
        {nav.stack.length > 1 && (
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            {nav.stack.map((entry, idx) => {
              const isLast = idx === nav.stack.length - 1;
              return (
                <span key={`${entry.page}-${idx}`} className="inline-flex items-center gap-2">
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  {isLast ? (
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {entry.label}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (idx === 0) nav.resetToHome();
                        else nav.goBack();
                      }}
                      className="hover:underline cursor-pointer"
                    >
                      {entry.label}
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={`${nav.current.page}:${nav.current.param || ''}`}
            initial={{ opacity: 0, x: slideOffset }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -slideOffset }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {nav.current.page === 'home' && (
              <HomeView
                specialists={specialists}
                appointments={appointments}
                feedbacks={feedbacks}
                authUser={authUser}
                onSignIn={handleGoogleSignIn}
                onSubmitFeedback={handleSubmitFeedback}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                timezone={timezone}
                onTimezoneChange={setTimezone}
                onNavigate={nav.navigateTo}
                onQuickBook={handleQuickBook}
              />
            )}

            {nav.current.page === 'explore' && (
              <ExploreView
                specialists={specialists}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                onNavigate={nav.navigateTo}
                onQuickBook={(spId) => handleQuickBook(spId, selectedDate)}
              />
            )}

            {nav.current.page === 'specialist' && activeSpecialist && (
              <SpecialistDetailView
                specialist={activeSpecialist}
                onNavigate={nav.navigateTo}
                onBookService={handleBookService}
              />
            )}

            {nav.current.page === 'book' && (
              <BookingView
                authUser={authUser}
                onSignIn={handleGoogleSignIn}
                specialists={specialists}
                appointments={appointments}
                initialSpecialistId={bookingContext.specialistId || nav.current.param}
                initialServiceId={bookingContext.serviceId}
                initialDate={selectedDate}
                initialSlot={bookingContext.slot}
                timezone={timezone}
                onCreateAppointment={handleCreateAppointment}
                onNavigate={nav.navigateTo}
              />
            )}

            {nav.current.page === 'appointments' && (
              <AppointmentsView
                appointments={appointments}
                specialists={specialists}
                highlightId={nav.current.param}
                remindersEnabled={remindersEnabled}
                onToggleRemindersEnabled={handleToggleRemindersEnabled}
                mutedAppointmentIds={mutedAppointmentIds}
                onToggleMuteAppointment={handleToggleMuteAppointment}
                permissionState={permissionState}
                onRequestPermission={handleRequestNotificationPermission}
                scheduledReminders={scheduledReminders}
                onTriggerTestReminder={(apt) => void triggerTestReminder(apt, showForegroundAlert)}
                onReschedule={handleReschedule}
                onCancel={handleCancel}
                onComplete={handleComplete}
                onNavigate={nav.navigateTo}
              />
            )}

            {nav.current.page === 'calendar' && (
              <CalendarView
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                timezone={timezone}
                onTimezoneChange={setTimezone}
                specialists={specialists}
                appointments={appointments}
                onQuickBook={handleQuickBook}
              />
            )}

            {nav.current.page === 'profile' && (
              <ProfileView
                authUser={authUser}
                appointments={appointments}
                specialists={specialists}
                remindersEnabled={remindersEnabled}
                onToggleRemindersEnabled={handleToggleRemindersEnabled}
                permissionState={permissionState}
                onRequestPermission={handleRequestNotificationPermission}
                scheduledReminders={scheduledReminders}
                onTriggerTestReminder={(apt) => void triggerTestReminder(apt, showForegroundAlert)}
                timezone={timezone}
                onTimezoneChange={setTimezone}
                theme={theme}
                onSelectTheme={handleSelectTheme}
                surfaceFinish={surfaceFinish}
                onSelectFinish={setSurfaceFinish}
                onSignIn={handleGoogleSignIn}
                onSignOut={handleGoogleSignOut}
                onNavigate={nav.navigateTo}
              />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Quiet Editorial Footer */}
        <footer
          className="mt-16 pt-6 border-t flex flex-wrap items-center justify-between gap-4 text-xs"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <span>© {new Date().getFullYear()} Vela Appointments · Specialist Consultation Scheduling</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => nav.navigateTo('explore', undefined, 'Specialists')}
              className="hover:underline cursor-pointer"
            >
              Specialists
            </button>
            <button
              type="button"
              onClick={() => nav.navigateTo('calendar', undefined, 'Calendar')}
              className="hover:underline cursor-pointer"
            >
              Calendar
            </button>
            <button
              type="button"
              onClick={() => nav.navigateTo('appointments', undefined, 'My Appointments')}
              className="hover:underline cursor-pointer"
            >
              Bookings
            </button>
            <button
              type="button"
              onClick={() => nav.navigateTo('profile', undefined, 'Profile')}
              className="hover:underline cursor-pointer"
            >
              Profile
            </button>
          </div>
        </footer>
      </main>

      {/* Dual Scroll-to-Top & Scroll-to-Bottom Controls */}
      <ScrollControls
        atTop={scroll.atTop}
        atBottom={scroll.atBottom}
        onScrollTop={scroll.scrollToTop}
        onScrollBottom={scroll.scrollToBottom}
      />

      {/* Home Exit Confirmation Dialog */}
      <ExitConfirmModal
        open={nav.showExitPrompt}
        onStay={nav.cancelExit}
        onConfirmExit={nav.confirmExit}
      />

      {/* 1-Hour Reminder Foreground Toast */}
      <ReminderToast
        toast={reminderToast}
        onDismiss={() => setReminderToast(null)}
        onViewAppointment={(aptId) => {
          setReminderToast(null);
          nav.navigateTo('appointments', aptId, 'My Appointments');
        }}
      />
    </div>
  );
}
