import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  LogIn,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Video,
} from 'lucide-react';
import type {
  Appointment,
  ConsultationMode,
  PageId,
  Specialist,
} from '../types/appointment';
import { InteractiveCalendar } from '../components/InteractiveCalendar';
import { downloadAppointmentIcs } from '../utils/calendarExport';
import { triggerHaptic } from '../utils/capacitorBridge';
import { formatBdt } from '../utils/currency';
import {
  formatReminderLabel,
  getReminderTriggerDate,
  requestNotificationPermissions,
} from '../utils/notificationScheduler';

export interface CreateBookingPayload {
  specialistId: string;
  serviceId: string;
  date: string;
  timeSlot: string;
  timezone: string;
  mode: ConsultationMode;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  notes: string;
  priority: 'Standard' | 'Urgent';
}

interface BookingViewProps {
  authUser: User | null;
  onSignIn: () => void;
  specialists: Specialist[];
  appointments: Appointment[];
  initialSpecialistId?: string;
  initialServiceId?: string;
  initialDate: string;
  initialSlot?: string;
  timezone: string;
  onCreateAppointment: (payload: CreateBookingPayload) => Promise<Appointment>;
  onNavigate: (page: PageId, param?: string, label?: string) => void;
}

export const BookingView: React.FC<BookingViewProps> = ({
  authUser,
  onSignIn,
  specialists,
  appointments,
  initialSpecialistId,
  initialServiceId,
  initialDate,
  initialSlot,
  timezone,
  onCreateAppointment,
  onNavigate,
}) => {
  const [specialistId, setSpecialistId] = useState(
    initialSpecialistId || specialists[0]?.id || '',
  );
  const specialist = useMemo(
    () => specialists.find((s) => s.id === specialistId) || specialists[0],
    [specialists, specialistId],
  );

  const [serviceId, setServiceId] = useState(
    initialServiceId || specialist?.services[0]?.id || '',
  );
  const [date, setDate] = useState(initialDate);
  const [timeSlot, setTimeSlot] = useState(initialSlot || '');
  const [mode, setMode] = useState<ConsultationMode>(
    specialist?.modes[0] || 'In-Person Studio',
  );

  const [clientName, setClientName] = useState(authUser?.displayName || '');
  const [clientEmail, setClientEmail] = useState(authUser?.email || '');
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<'Standard' | 'Urgent'>('Standard');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);
  const [showEmailPreview, setShowEmailPreview] = useState(true);

  useEffect(() => {
    if (authUser) {
      if (!clientName && authUser.displayName) setClientName(authUser.displayName);
      if (!clientEmail && authUser.email) setClientEmail(authUser.email);
    }
  }, [authUser, clientName, clientEmail]);

  useEffect(() => {
    if (!specialist) return;
    if (!specialist.services.some((s) => s.id === serviceId)) {
      setServiceId(specialist.services[0]?.id || '');
    }
    if (!specialist.modes.includes(mode)) {
      setMode(specialist.modes[0]);
    }
  }, [specialist, serviceId, mode]);

  const takenSlots = useMemo(() => {
    return new Set(
      appointments
        .filter(
          (a) =>
            a.status === 'upcoming' &&
            a.specialistId === specialist?.id &&
            a.date === date,
        )
        .map((a) => a.timeSlot),
    );
  }, [appointments, specialist, date]);

  useEffect(() => {
    if (!specialist) return;
    if (!timeSlot || takenSlots.has(timeSlot) || !specialist.dailySlots.includes(timeSlot)) {
      const firstOpen = specialist.dailySlots.find((s) => !takenSlots.has(s)) || '';
      setTimeSlot(firstOpen);
    }
  }, [specialist, takenSlots, timeSlot]);

  const selectedService =
    specialist?.services.find((s) => s.id === serviceId) || specialist?.services[0];

  const resolvedTimezone = useMemo(() => {
    if (timezone && timezone !== 'local') return timezone;
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka';
    } catch {
      return 'Asia/Dhaka';
    }
  }, [timezone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!authUser || !authUser.emailVerified) {
      setErrorMsg('Please sign in with your verified Google account before confirming your booking.');
      return;
    }
    if (!specialist || !selectedService) return;
    if (!timeSlot) {
      setErrorMsg('All slots for this date are reserved. Please select another date.');
      return;
    }
    if (!clientName.trim() || clientEmail.trim().length < 3) {
      setErrorMsg('Please provide your Full Name and verified Email address.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateAppointment({
        specialistId: specialist.id,
        serviceId: selectedService.id,
        date,
        timeSlot,
        timezone: resolvedTimezone,
        mode,
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        clientPhone: clientPhone.trim(),
        notes: notes.trim(),
        priority,
      });
      await requestNotificationPermissions();
      await triggerHaptic('medium');
      setConfirmed(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div data-aos="fade-up" className="max-w-3xl mx-auto vela-surface rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-mono-tabular font-semibold" style={{ color: 'var(--accent)' }}>
                Reference #{confirmed.referenceCode} · {confirmed.mode}
              </div>
              <h1 className="text-2xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
                Specialist Appointment Confirmed
              </h1>
            </div>
          </div>

          <div className="text-right font-mono-tabular">
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Consultation Fee</div>
            <div className="text-xl font-display font-bold" style={{ color: 'var(--accent)' }}>
              {formatBdt(confirmed.priceBdt)}
            </div>
          </div>
        </div>

        <div
          className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
        >
          <div className="flex items-start gap-2.5 text-xs">
            <Mail className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div className="space-y-0.5">
              <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {confirmed.emailStatus === 'sent'
                  ? `Confirmation Email Sent to ${confirmed.clientEmail}`
                  : `Confirmation Receipt Generated for ${confirmed.clientEmail}`}
              </div>
              <div style={{ color: 'var(--text-secondary)' }}>
                Includes specialist schedule, suite/format details, and 1-hour reminder confirmation.
                {confirmed.emailMessageId ? ` Message ID: ${confirmed.emailMessageId}` : ''}
              </div>
              {confirmed.emailPreviewUrl && /^https?:\/\//i.test(confirmed.emailPreviewUrl) && (
                <a
                  href={confirmed.emailPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Open Email Preview</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
          {confirmed.confirmationEmailSummary && (
            <button
              type="button"
              onClick={() => setShowEmailPreview((v) => !v)}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              {showEmailPreview ? 'Hide Receipt' : 'View Receipt'}
            </button>
          )}
        </div>

        {showEmailPreview && confirmed.confirmationEmailSummary && (
          <pre
            className="p-4 rounded-xl border text-xs font-mono-tabular whitespace-pre-wrap max-h-72 overflow-y-auto"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            {confirmed.confirmationEmailSummary}
          </pre>
        )}

        <div className="p-5 rounded-xl border space-y-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Specialist</span>
              <div className="font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {confirmed.specialistName}
              </div>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Date & Slot</span>
              <div className="font-mono-tabular font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {confirmed.date} · {confirmed.timeSlot}
              </div>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Duration</span>
              <div className="font-mono-tabular font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {confirmed.durationMinutes} min
              </div>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Suite / Format</span>
              <div className="font-semibold mt-0.5" style={{ color: 'var(--accent)' }}>
                {confirmed.suiteName}
              </div>
            </div>
          </div>

          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span className="flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
              <Bell className="w-4 h-4 shrink-0" />
              <span>
                1-Hour Reminder: {formatReminderLabel(getReminderTriggerDate(confirmed.date, confirmed.timeSlot))}
              </span>
            </span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              Cloud Synced &amp; Verified
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => downloadAppointmentIcs(confirmed)}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Add to Calendar (.ics)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('appointments', confirmed.id, 'My Appointments')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            Manage Appointments
          </button>
          <button
            type="button"
            onClick={() => setConfirmed(null)}
            className="px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer hover:underline"
            style={{ color: 'var(--text-secondary)' }}
          >
            Book Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-6">
        {/* Step 1: Specialist & Consultation Package */}
        <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 space-y-4">
          <h1 className="text-xl sm:text-2xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
            01. Choose Specialist & Consultation Package
          </h1>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs">
              <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                Specialist Practitioner
              </span>
              <select
                value={specialist?.id || ''}
                onChange={(e) => setSpecialistId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-solid)',
                  color: 'var(--text-primary)',
                }}
              >
                {specialists.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name} · {sp.category}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                Consultation Package
              </span>
              <select
                value={selectedService?.id || ''}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-solid)',
                  color: 'var(--text-primary)',
                }}
              >
                {specialist?.services.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.title} ({srv.durationMinutes}m · {formatBdt(srv.priceBdt)})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedService && (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {selectedService.description}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 items-end">
            <div className="sm:col-span-2 space-y-2">
              <span className="text-xs font-medium block" style={{ color: 'var(--text-secondary)' }}>
                Consultation Format
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {specialist?.modes.map((m) => {
                  const active = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className="px-3 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      {m === 'In-Person Studio' && <MapPin className="w-3.5 h-3.5 shrink-0" />}
                      {m === 'Encrypted Video' && <Video className="w-3.5 h-3.5 shrink-0" />}
                      {m === 'Priority Phone' && <Phone className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate">{m}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="space-y-1.5 text-xs">
              <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                Priority Level
              </span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Standard' | 'Urgent')}
                className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-solid)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="Standard">Standard Scheduling</option>
                <option value="Urgent">Urgent / Priority Intake</option>
              </select>
            </label>
          </div>
        </section>

        {/* Step 2: Date & Open Time Slot */}
        <section data-aos="fade-up" className="space-y-4">
          <InteractiveCalendar
            selectedDate={date}
            onSelectDate={setDate}
            appointments={appointments}
          />

          <div className="vela-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>02. Select Open Time Slot ({date})</span>
              </h2>
              <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {specialist?.dailySlots.filter((s) => !takenSlots.has(s)).length || 0} slots open
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {specialist?.dailySlots.map((slot) => {
                const taken = takenSlots.has(slot);
                const selected = timeSlot === slot && !taken;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={taken}
                    onClick={() => setTimeSlot(slot)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-mono-tabular font-medium border transition-colors ${
                      taken ? 'opacity-40 line-through cursor-not-allowed' : 'cursor-pointer'
                    }`}
                    style={{
                      backgroundColor: selected ? 'var(--accent)' : 'transparent',
                      color: selected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                      borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Step 3: Google Sign-In & Client Information */}
        <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
              03. Your Details & Confirmation
            </h2>
            {authUser && (
              <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                Signed in as {authUser.email}
              </span>
            )}
          </div>

          {!authUser && (
            <div
              className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
            >
              <div className="text-xs space-y-0.5">
                <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Google Sign-In Required Before Confirming Booking
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  Sign in to save your specialist booking to your account and receive email confirmation.
                </div>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in with Google</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>Full Name *</span>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Your full name"
                className="w-full h-10 px-3 rounded-xl border bg-transparent text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </label>
            <label className="space-y-1.5 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>Email Address (For Confirmation) *</span>
              <input
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full h-10 px-3 rounded-xl border bg-transparent text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </label>
            <label className="space-y-1.5 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>Phone Number (Optional)</span>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+880 17XX-XXXXXX"
                className="w-full h-10 px-3 rounded-xl border bg-transparent text-sm font-mono-tabular outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </label>
            <label className="space-y-1.5 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>Consultation Notes (Optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Questions, goals, or preparation notes..."
                className="w-full h-10 px-3 rounded-xl border bg-transparent text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </label>
          </div>
        </section>
      </div>

      {/* Sticky Specialist Booking Summary */}
      <aside className="lg:col-span-5 lg:sticky lg:top-24 vela-surface rounded-2xl p-6 space-y-5">
        <h2 className="text-lg font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
          Appointment Summary
        </h2>

        {specialist && selectedService && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <img
                src={specialist.avatarUrl}
                alt={specialist.name}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {specialist.name}
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                  {selectedService.title}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {specialist.suiteName} · {mode}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Date</span>
                <span className="font-mono-tabular font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {date}
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Time Slot</span>
                <span className="font-mono-tabular font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {timeSlot || 'Unavailable'} ({resolvedTimezone})
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Session Duration</span>
                <span className="font-mono-tabular font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {selectedService.durationMinutes} minutes
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Priority</span>
                <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {priority}
                </span>
              </div>

              <div className="pt-3 border-t flex justify-between items-baseline" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Consultation Fee (BDT)
                </span>
                <span className="text-2xl font-display font-bold font-mono-tabular" style={{ color: 'var(--accent)' }}>
                  {formatBdt(selectedService.priceBdt)}
                </span>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            className="p-3 rounded-xl text-xs font-medium border"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
          >
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !timeSlot || !authUser}
          className="w-full py-3.5 rounded-xl text-sm font-semibold cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          {submitting
            ? 'Confirming Appointment...'
            : !authUser
              ? 'Sign in with Google to Confirm'
              : `Confirm Specialist Appointment`}
        </button>

        <div className="space-y-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>Automated confirmation email dispatched immediately upon booking.</span>
          </div>
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>1-hour reminder automatically scheduled across iOS & Web.</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>Conflict-free slot locking & instant .ics calendar export.</span>
          </div>
        </div>
      </aside>
    </form>
  );
};
