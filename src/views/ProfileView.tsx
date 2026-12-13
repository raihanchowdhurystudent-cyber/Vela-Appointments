import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  CalendarPlus,
  Clock,
  Cloud,
  Download,
  Droplets,
  Globe,
  History,
  LogIn,
  LogOut,
  Palette,
  Search,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type {
  Appointment,
  AppointmentStatus,
  PageId,
  Specialist,
  SurfaceFinish,
  ThemeId,
} from '../types/appointment';
import { isNativePlatform } from '../utils/capacitorBridge';
import { downloadAppointmentIcs, exportAppointmentsCsv } from '../utils/calendarExport';
import { formatBdt } from '../utils/currency';
import {
  formatReminderLabel,
  parseAppointmentDateTime,
  type NotificationPermissionState,
  type ScheduledReminderInfo,
} from '../utils/notificationScheduler';
import { SURFACE_FINISHES, THEME_ORDER, THEMES } from '../utils/themes';

interface ProfileViewProps {
  authUser: User | null;
  appointments: Appointment[];
  specialists: Specialist[];
  remindersEnabled: boolean;
  onToggleRemindersEnabled: () => void;
  permissionState: NotificationPermissionState;
  onRequestPermission: () => Promise<void>;
  scheduledReminders: ScheduledReminderInfo[];
  onTriggerTestReminder: (apt?: Appointment) => void;
  timezone: string;
  onTimezoneChange: (tz: string) => void;
  theme: ThemeId;
  onSelectTheme: (t: ThemeId) => void;
  surfaceFinish: SurfaceFinish;
  onSelectFinish: (f: SurfaceFinish) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onNavigate: (page: PageId, param?: string, label?: string) => void;
}

const TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: 'local', label: 'Device Local Time' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
  { value: 'America/New_York', label: 'Eastern Time (New York)' },
  { value: 'Europe/London', label: 'Greenwich Mean Time (London)' },
  { value: 'Asia/Dhaka', label: 'Bangladesh Standard Time (Dhaka)' },
  { value: 'Asia/Tokyo', label: 'Japan Standard Time (Tokyo)' },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  authUser,
  appointments,
  specialists,
  remindersEnabled,
  onToggleRemindersEnabled,
  permissionState,
  onRequestPermission,
  scheduledReminders,
  onTriggerTestReminder,
  timezone,
  onTimezoneChange,
  theme,
  onSelectTheme,
  surfaceFinish,
  onSelectFinish,
  onSignIn,
  onSignOut,
  onNavigate,
}) => {
  const [historyFilter, setHistoryFilter] = useState<'all' | AppointmentStatus>('all');
  const [historyQuery, setHistoryQuery] = useState('');

  const upcomingAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.status === 'upcoming')
      .slice()
      .sort(
        (a, b) =>
          parseAppointmentDateTime(a.date, a.timeSlot).getTime() -
          parseAppointmentDateTime(b.date, b.timeSlot).getTime(),
      );
  }, [appointments]);

  const completedCount = useMemo(
    () => appointments.filter((a) => a.status === 'completed').length,
    [appointments],
  );

  const cancelledCount = useMemo(
    () => appointments.filter((a) => a.status === 'cancelled').length,
    [appointments],
  );

  const totalInvested = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== 'cancelled')
        .reduce((sum, a) => sum + (a.priceBdt || 0), 0),
    [appointments],
  );

  const reminderMap = useMemo(() => {
    const map = new Map<string, ScheduledReminderInfo>();
    scheduledReminders.forEach((r) => map.set(r.appointmentId, r));
    return map;
  }, [scheduledReminders]);

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return appointments
      .filter((a) => (historyFilter === 'all' ? true : a.status === historyFilter))
      .filter((a) => {
        if (!q) return true;
        return (
          a.referenceCode.toLowerCase().includes(q) ||
          a.specialistName.toLowerCase().includes(q) ||
          a.serviceTitle.toLowerCase().includes(q) ||
          a.date.toLowerCase().includes(q)
        );
      })
      .slice()
      .sort(
        (a, b) =>
          parseAppointmentDateTime(b.date, b.timeSlot).getTime() -
          parseAppointmentDateTime(a.date, a.timeSlot).getTime(),
      );
  }, [appointments, historyFilter, historyQuery]);

  const displayName =
    authUser?.displayName ||
    appointments.find((a) => a.clientName)?.clientName ||
    'Guest Client';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'VC';

  const statusColor = (status: AppointmentStatus): string => {
    if (status === 'upcoming') return 'var(--accent)';
    if (status === 'completed') return 'var(--text-primary)';
    return 'var(--text-muted)';
  };

  return (
    <div className="space-y-6">
      {/* Account Identity & Summary Header */}
      <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            {authUser?.photoURL ? (
              <img
                src={authUser.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover shrink-0 border"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            ) : (
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-lg font-display font-bold shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {initials}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-display font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {displayName}
                </h1>
                {authUser?.emailVerified && (
                  <span
                    className="inline-flex items-center gap-1 text-xs font-medium"
                    style={{ color: 'var(--accent)' }}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified Account</span>
                  </span>
                )}
              </div>

              <div className="text-xs sm:text-sm truncate" style={{ color: 'var(--text-secondary)' }}>
                {authUser?.email || 'Local Session · Sign in with Google for Cloud Sync'}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="inline-flex items-center gap-1">
                  <Cloud className="w-3.5 h-3.5" style={{ color: authUser ? 'var(--accent)' : 'var(--text-muted)' }} />
                  <span>{authUser ? 'Cloud Sync Active' : 'Local Storage Mode'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{isNativePlatform() ? 'Capacitor iOS Runtime' : 'Web Studio'}</span>
                <span aria-hidden="true">·</span>
                <span>{THEMES[theme].name}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {authUser ? (
              <button
                type="button"
                onClick={onSignOut}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in with Google</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('book', specialists[0]?.id, 'Book Appointment')}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
            >
              <CalendarDays className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Book Session</span>
            </button>
          </div>
        </div>

        {/* Metrics Strip */}
        <div
          className="pt-5 border-t grid grid-cols-2 sm:grid-cols-4 gap-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Upcoming
            </div>
            <div className="text-2xl font-display font-bold font-mono-tabular mt-0.5" style={{ color: 'var(--accent)' }}>
              {upcomingAppointments.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Completed
            </div>
            <div className="text-2xl font-display font-bold font-mono-tabular mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {completedCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Cancelled
            </div>
            <div className="text-2xl font-display font-bold font-mono-tabular mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {cancelledCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Total BDT Booked
            </div>
            <div className="text-2xl font-display font-bold font-mono-tabular mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {formatBdt(totalInvested)}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Upcoming Summary + Booking History */}
        <div className="lg:col-span-7 space-y-6">
          {/* Upcoming Appointment Summary */}
          <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <span>Upcoming Appointment Summary</span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Next confirmed consultations and 1-hour reminder queue status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('appointments', undefined, 'My Appointments')}
                className="text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Manage All →
              </button>
            </div>

            {upcomingAppointments.length === 0 ? (
              <div
                className="rounded-xl p-6 border text-center space-y-2.5"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--accent-soft)' }}
              >
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  No upcoming appointments scheduled
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Reserve a suite or encrypted video session to activate your 1-hour reminder queue.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('explore', undefined, 'Specialists')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  Browse Specialists
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingAppointments.slice(0, 3).map((apt) => {
                  const reminder = reminderMap.get(apt.id);
                  return (
                    <div
                      key={apt.id}
                      className="rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={apt.specialistAvatar}
                          alt={apt.specialistName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-mono-tabular" style={{ color: 'var(--accent)' }}>
                            {apt.date} · {apt.timeSlot} · {apt.referenceCode}
                          </div>
                          <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                            {apt.serviceTitle}
                          </div>
                          <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                            {apt.specialistName} · {apt.mode} · {apt.suiteName}
                          </div>
                          {reminder && (
                            <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                              <BellRing className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                              <span>
                                {reminder.status === 'scheduled'
                                  ? `1h reminder at ${formatReminderLabel(reminder.reminderAt)}`
                                  : reminder.status === 'within-window'
                                    ? 'Starts within 1 hour'
                                    : reminder.status === 'muted'
                                      ? 'Reminder muted'
                                      : 'Start time passed'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => downloadAppointmentIcs(apt)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>.ics</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('appointments', apt.id, 'My Appointments')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                        >
                          Open
                        </button>
                      </div>
                    </div>
                  );
                })}
                {upcomingAppointments.length > 3 && (
                  <div className="text-xs text-right" style={{ color: 'var(--text-muted)' }}>
                    +{upcomingAppointments.length - 3} more upcoming session(s) in Bookings
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Booking History Ledger */}
          <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <History className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <span>Booking History</span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Complete record of past, cancelled, and scheduled consultations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportAppointmentsCsv(appointments)}
                disabled={appointments.length === 0}
                className="px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer disabled:opacity-40 hover:bg-[var(--bg-surface-hover)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            {/* Search & Status Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'completed', 'cancelled', 'upcoming'] as const).map((status) => {
                  const active = historyFilter === status;
                  const count =
                    status === 'all'
                      ? appointments.length
                      : appointments.filter((a) => a.status === status).length;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setHistoryFilter(status)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold capitalize border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      {status} ({count})
                    </button>
                  );
                })}
              </div>

              <div
                className="flex items-center gap-2 px-3 h-9 rounded-xl border sm:w-56"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--accent-soft)' }}
              >
                <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="search"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="Filter ID, specialist..."
                  aria-label="Filter booking history"
                  className="w-full bg-transparent text-xs outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="py-10 text-center space-y-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  No matching records in your booking history
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Try clearing your search filter or schedule a consultation to start your ledger.
                </p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filteredHistory.map((apt) => (
                  <div
                    key={apt.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-mono-tabular font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {apt.date} · {apt.timeSlot}
                        </span>
                        <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                        <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                          {apt.referenceCode}
                        </span>
                        <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                        <span className="capitalize font-semibold" style={{ color: statusColor(apt.status) }}>
                          {apt.status}
                        </span>
                      </div>
                      <div className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                        {apt.serviceTitle} — {apt.specialistName}
                      </div>
                      <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                        {apt.mode} · {apt.durationMinutes || 30} min · {formatBdt(apt.priceBdt || 0)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadAppointmentIcs(apt)}
                        title="Download .ics calendar file"
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                      >
                        .ics
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('appointments', apt.id, 'My Appointments')}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                      >
                        Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Account Settings */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Notification & 1-Hour Reminder Preferences */}
          <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <BellRing className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-display font-bold" style={{ color: 'var(--text-primary)' }}>
                  Account & Reminder Settings
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Alerts trigger 60 minutes prior across iOS Capacitor & Web Push.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div
                className="p-3.5 rounded-xl border flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    1-Hour Appointment Reminders
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Permission:{' '}
                    {permissionState === 'granted'
                      ? 'Authorized'
                      : permissionState === 'denied'
                        ? 'Blocked in browser/OS'
                        : permissionState === 'unsupported'
                          ? 'In-app toast fallback'
                          : 'Needs authorization'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleRemindersEnabled}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={{
                    backgroundColor: remindersEnabled ? 'var(--accent)' : 'transparent',
                    color: remindersEnabled ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                    borderColor: remindersEnabled ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  {remindersEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span>{remindersEnabled ? 'Enabled' : 'Paused'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {permissionState === 'prompt' && (
                  <button
                    type="button"
                    onClick={onRequestPermission}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    Allow Push & Local Alerts
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onTriggerTestReminder(upcomingAppointments[0])}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  Test 1h Notification
                </button>
              </div>
            </div>

            {/* Preferred Timezone */}
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <label
                htmlFor="profile-timezone-select"
                className="flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Preferred Display Timezone</span>
              </label>
              <select
                id="profile-timezone-select"
                value={timezone}
                onChange={(e) => onTimezoneChange(e.target.value)}
                className="w-full h-10 px-3 rounded-xl text-xs border outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.value} value={tz.value} style={{ color: '#111827' }}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Theme & Surface Finish Settings */}
          <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h2 className="text-base font-display font-bold" style={{ color: 'var(--text-primary)' }}>
                Appearance & Liquid Glass
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {THEME_ORDER.map((id) => {
                const meta = THEMES[id];
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTheme(id)}
                    className="px-3 py-2.5 rounded-xl flex items-center gap-2 text-left text-xs font-medium border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span
                      className="w-4 h-4 rounded-md border shrink-0"
                      style={{
                        backgroundColor: meta.swatchHex,
                        borderColor: meta.accentHex,
                      }}
                    />
                    <span className="truncate">{meta.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                <Droplets className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Surface Finish</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['liquid', 'glass', 'solid'] as SurfaceFinish[]).map((f) => {
                  const active = surfaceFinish === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => onSelectFinish(f)}
                      className="px-2.5 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      {SURFACE_FINISHES[f].label.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Quick Shortcuts */}
          <section data-aos="fade-up" className="vela-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              <UserIcon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Quick Shortcuts</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('calendar', undefined, 'Calendar')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                Calendar
              </button>
              <button
                type="button"
                onClick={() => onNavigate('appointments', undefined, 'My Appointments')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                All Bookings
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
