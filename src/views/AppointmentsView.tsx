import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarPlus,
  Check,
  Download,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { Appointment, AppointmentStatus, PageId, Specialist } from '../types/appointment';
import { downloadAppointmentIcs, exportAppointmentsCsv } from '../utils/calendarExport';
import { formatBdt } from '../utils/currency';
import {
  formatReminderLabel,
  type NotificationPermissionState,
  type ScheduledReminderInfo,
} from '../utils/notificationScheduler';

interface AppointmentsViewProps {
  appointments: Appointment[];
  specialists: Specialist[];
  highlightId?: string;
  remindersEnabled: boolean;
  onToggleRemindersEnabled: () => void;
  mutedAppointmentIds: string[];
  onToggleMuteAppointment: (id: string) => void;
  permissionState: NotificationPermissionState;
  onRequestPermission: () => Promise<void>;
  scheduledReminders: ScheduledReminderInfo[];
  onTriggerTestReminder: (apt?: Appointment) => void;
  onReschedule: (id: string, nextDate: string, nextSlot: string) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
  onComplete: (id: string) => Promise<void>;
  onNavigate: (page: PageId, param?: string, label?: string) => void;
}

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  appointments,
  specialists,
  highlightId,
  remindersEnabled,
  onToggleRemindersEnabled,
  mutedAppointmentIds,
  onToggleMuteAppointment,
  permissionState,
  onRequestPermission,
  scheduledReminders,
  onTriggerTestReminder,
  onReschedule,
  onCancel,
  onComplete,
  onNavigate,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | AppointmentStatus>('upcoming');
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [nextDate, setNextDate] = useState('');
  const [nextSlot, setNextSlot] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const filtered = useMemo(() => {
    if (filterStatus === 'all') return appointments;
    return appointments.filter((a) => a.status === filterStatus);
  }, [appointments, filterStatus]);

  const openReschedule = (apt: Appointment) => {
    setActionError('');
    setRescheduleTarget(apt);
    setNextDate(apt.date);
    setNextSlot(apt.timeSlot);
  };

  const targetSpecialist = useMemo(
    () => specialists.find((s) => s.id === rescheduleTarget?.specialistId),
    [specialists, rescheduleTarget],
  );

  const takenOnNextDate = useMemo(() => {
    if (!rescheduleTarget) return new Set<string>();
    return new Set(
      appointments
        .filter(
          (a) =>
            a.id !== rescheduleTarget.id &&
            a.status === 'upcoming' &&
            a.specialistId === rescheduleTarget.specialistId &&
            a.date === nextDate,
        )
        .map((a) => a.timeSlot),
    );
  }, [appointments, rescheduleTarget, nextDate]);

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !nextDate || !nextSlot) return;
    setBusyId(rescheduleTarget.id);
    setActionError('');
    try {
      await onReschedule(rescheduleTarget.id, nextDate, nextSlot);
      setRescheduleTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to reschedule slot.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
            My Appointments
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Reschedule, export calendar invites (.ics), or download your complete booking ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportAppointmentsCsv(appointments)}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('book', specialists[0]?.id, 'Book Appointment')}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            + New Booking
          </button>
        </div>
      </section>

      {/* 1-Hour Capacitor Push & Local Notification Scheduler Bar */}
      <section data-aos="fade-up" className="vela-surface rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
              1-Hour Appointment Reminder Scheduler
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {scheduledReminders.filter((r) => r.status === 'scheduled').length} active reminders queued 60 min before start
              {' · '}
              Notifications: {permissionState === 'granted' ? 'Authorized' : permissionState === 'denied' ? 'Blocked in Settings' : permissionState === 'unsupported' ? 'In-App Banner Only' : 'Permission Needed'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            onClick={onToggleRemindersEnabled}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{
              borderColor: remindersEnabled ? 'var(--accent)' : 'var(--border-subtle)',
              color: remindersEnabled ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            {remindersEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            <span>{remindersEnabled ? '1h Reminders On' : '1h Reminders Paused'}</span>
          </button>
          <button
            type="button"
            onClick={() => onTriggerTestReminder(appointments.find((a) => a.status === 'upcoming'))}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            Test 1h Alert
          </button>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['upcoming', 'completed', 'cancelled', 'all'] as const).map((status) => {
          const active = filterStatus === status;
          const count =
            status === 'all'
              ? appointments.length
              : appointments.filter((a) => a.status === status).length;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold capitalize border cursor-pointer transition-colors whitespace-nowrap"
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

      {filtered.length === 0 ? (
        <div className="vela-surface rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
            No {filterStatus === 'all' ? '' : filterStatus} appointments yet
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Reserve a consultation slot to see your schedule, prep checklist, and calendar invites here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('book', specialists[0]?.id, 'Book Appointment')}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            Schedule First Appointment
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((apt) => {
            const isHighlighted = apt.id === highlightId;
            return (
              <article
                key={apt.id}
                data-aos="fade-up"
                className="vela-surface rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                style={{
                  borderColor: isHighlighted ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={apt.specialistAvatar}
                    alt={apt.specialistName}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="font-mono-tabular font-semibold" style={{ color: 'var(--accent)' }}>
                        {apt.referenceCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-medium" style={{ color: 'var(--text-primary)' }}>
                        {apt.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: 'var(--text-muted)' }}>{apt.priority} Priority</span>
                    </div>

                    <h2 className="text-base sm:text-lg font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {apt.serviceTitle}
                    </h2>

                    <div className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                      {apt.specialistName} · {apt.mode} ({apt.suiteName})
                    </div>

                    <div className="text-xs font-mono-tabular pt-1" style={{ color: 'var(--text-muted)' }}>
                      {apt.date} · {apt.timeSlot} · {apt.durationMinutes || 30} min · {formatBdt(apt.priceBdt || 0)} BDT
                    </div>

                    {apt.status === 'upcoming' && (() => {
                      const info = scheduledReminders.find((r) => r.appointmentId === apt.id);
                      const isMuted = mutedAppointmentIds.includes(apt.id) || !remindersEnabled;
                      return (
                        <div className="text-xs pt-1 flex flex-wrap items-center gap-2" style={{ color: isMuted ? 'var(--text-muted)' : 'var(--accent)' }}>
                          <Bell className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isMuted
                              ? '1-hour reminder muted'
                              : info?.status === 'within-window'
                                ? 'Starts within 1 hour'
                                : info?.status === 'passed'
                                  ? 'Appointment time passed'
                                  : info
                                    ? `1h reminder scheduled for ${formatReminderLabel(info.reminderAt)}`
                                    : '1-hour reminder active'}
                          </span>
                        </div>
                      );
                    })()}

                    {apt.notes && (
                      <p className="text-xs italic pt-1" style={{ color: 'var(--text-secondary)' }}>
                        “{apt.notes}”
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {apt.status === 'upcoming' && (
                    <button
                      type="button"
                      onClick={() => onToggleMuteAppointment(apt.id)}
                      title={mutedAppointmentIds.includes(apt.id) ? 'Enable 1-hour reminder' : 'Mute 1-hour reminder'}
                      className="px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: mutedAppointmentIds.includes(apt.id) ? 'var(--text-muted)' : 'var(--accent)',
                      }}
                    >
                      {mutedAppointmentIds.includes(apt.id) ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                      <span>{mutedAppointmentIds.includes(apt.id) ? 'Muted' : '1h Alert'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => downloadAppointmentIcs(apt)}
                    className="px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>.ics</span>
                  </button>

                  {apt.status === 'upcoming' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openReschedule(apt)}
                        className="px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reschedule</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === apt.id}
                        onClick={async () => {
                          setBusyId(apt.id);
                          try {
                            await onComplete(apt.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Complete</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === apt.id}
                        onClick={async () => {
                          setBusyId(apt.id);
                          try {
                            await onCancel(apt.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={submitReschedule} className="vela-island rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
                Reschedule {rescheduleTarget.referenceCode}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1 rounded-lg hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>New Date</span>
              <input
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl border bg-transparent font-mono-tabular text-sm outline-none"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Select Open Slot
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {targetSpecialist?.dailySlots.map((slot) => {
                  const taken = takenOnNextDate.has(slot);
                  const active = nextSlot === slot && !taken;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={taken}
                      onClick={() => setNextSlot(slot)}
                      className={`py-2 rounded-lg text-xs font-mono-tabular border ${
                        taken ? 'opacity-35 line-through cursor-not-allowed' : 'cursor-pointer'
                      }`}
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            {actionError && (
              <div className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                {actionError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                Close
              </button>
              <button
                type="submit"
                disabled={busyId === rescheduleTarget.id}
                className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                Save New Time
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
