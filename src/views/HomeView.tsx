import React from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  Star,
  Users,
  Video,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Appointment, FeedbackEntry, PageId, Specialist } from '../types/appointment';
import { STUDIO_HERO_IMAGE } from '../data/specialists';
import { DigitalClockWidget } from '../components/DigitalClockWidget';
import { InteractiveCalendar } from '../components/InteractiveCalendar';
import { FeedbackSection } from '../components/FeedbackSection';
import { formatBdt } from '../utils/currency';

interface HomeViewProps {
  specialists: Specialist[];
  appointments: Appointment[];
  feedbacks: FeedbackEntry[];
  authUser: User | null;
  onSignIn: () => void;
  onSubmitFeedback: (payload: {
    authorName: string;
    specialistName: string;
    bookingRef: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  timezone: string;
  onTimezoneChange: (tz: string) => void;
  onNavigate: (page: PageId, param?: string, label?: string) => void;
  onQuickBook: (specialistId: string, date?: string, slot?: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  specialists,
  appointments,
  feedbacks,
  authUser,
  onSignIn,
  onSubmitFeedback,
  selectedDate,
  onSelectDate,
  timezone,
  onTimezoneChange,
  onNavigate,
  onQuickBook,
}) => {
  const upcomingAppointments = appointments.filter((a) => a.status === 'upcoming');
  const selectedDayAppointments = upcomingAppointments.filter((a) => a.date === selectedDate);

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div
          data-aos="fade-up"
          className="lg:col-span-7 vela-surface rounded-2xl p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="text-xs font-medium tracking-wide" style={{ color: 'var(--accent)' }}>
              Vela Scheduling Studio · Precision Appointments
            </div>

            <h1
              className="font-display font-bold tracking-tight leading-[1.08]"
              style={{
                fontSize: 'clamp(2rem, 4vw, 3.35rem)',
                color: 'var(--text-primary)',
              }}
            >
              Book trusted specialists with live time & studio clarity.
            </h1>

            <p className="text-sm sm:text-base leading-relaxed max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
              Reserve private in-person suites, encrypted video sessions, or priority counsel across
              cardiology, wealth strategy, spatial architecture, and integrative wellness—complete
              with real-time slot conflict protection and instant calendar invites.
            </p>
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('book', specialists[0]?.id, 'Book Appointment')}
                className="px-5 py-3 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <span>Schedule Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('explore', undefined, 'Specialists')}
                className="px-5 py-3 rounded-xl text-sm font-semibold border flex items-center gap-2 cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>Browse Specialists</span>
              </button>
            </div>

            {/* Unboxed Metadata Strip */}
            <div
              className="pt-4 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              <span>6 Specialist Domains</span>
              <span aria-hidden="true">·</span>
              <span>Real-Time Slot Locking</span>
              <span aria-hidden="true">·</span>
              <span>Instant .ics Calendar Export</span>
              <span aria-hidden="true">·</span>
              <span>iOS Capacitor Ready</span>
            </div>
          </div>
        </div>

        {/* Right Architectural Lounge Visual */}
        <div
          data-aos="fade-up"
          data-aos-delay="100"
          className="lg:col-span-5 vela-surface rounded-2xl overflow-hidden relative min-h-[300px] lg:min-h-0 flex flex-col justify-end"
        >
          <img
            src={STUDIO_HERO_IMAGE}
            alt="Vela private architectural consultation lounge"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
          <div className="relative z-10 p-6 text-white space-y-2">
            <div className="text-xs font-medium text-white/80">
              Flagship Sanctuary · Pacific Heights & Midtown
            </div>
            <div className="text-lg font-display font-semibold">
              Private Acoustic Consultation Suites
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-white/80">
                {upcomingAppointments.length} upcoming bookings active
              </span>
              <button
                type="button"
                onClick={() => onNavigate('appointments', undefined, 'My Appointments')}
                className="text-xs font-semibold underline underline-offset-4 hover:opacity-85 cursor-pointer"
              >
                Manage Schedule
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Live Status & Time Strip */}
      <section data-aos="fade-up" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sm:col-span-2">
          <DigitalClockWidget
            timezone={timezone}
            onTimezoneChange={onTimezoneChange}
            compact
          />
        </div>

        <div className="vela-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Upcoming Bookings</span>
            <CalendarCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="mt-3">
            <div className="text-3xl font-display font-bold font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
              {upcomingAppointments.length}
            </div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              Confirmed across {specialists.length} specialists
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('appointments', undefined, 'My Appointments')}
            className="mt-4 text-xs font-semibold text-left cursor-pointer hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            View all appointments →
          </button>
        </div>

        <div className="vela-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Selected Date Slots</span>
            <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="mt-3">
            <div className="text-3xl font-display font-bold font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
              {specialists.reduce((acc, s) => acc + s.dailySlots.length, 0) - selectedDayAppointments.length}
            </div>
            <div className="text-xs mt-1 font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
              Open on {selectedDate}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar', undefined, 'Calendar')}
            className="mt-4 text-xs font-semibold text-left cursor-pointer hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            Open full planner →
          </button>
        </div>
      </section>

      {/* Interactive Monthly Calendar + Day Agenda */}
      <section data-aos="fade-up" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <InteractiveCalendar
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            appointments={appointments}
          />
        </div>

        <div className="lg:col-span-7 vela-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
                Agenda for <span className="font-mono-tabular">{selectedDate}</span>
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {selectedDayAppointments.length} scheduled · Select any specialist slot below to book immediately
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('book', specialists[0]?.id, 'Book Appointment')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              + Reserve Slot
            </button>
          </div>

          {selectedDayAppointments.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Your Confirmed Reservations
              </div>
              {selectedDayAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--accent-soft)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={apt.specialistAvatar}
                      alt={apt.specialistName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                        {apt.serviceTitle}
                      </div>
                      <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                        {apt.specialistName} · {apt.timeSlot} · {apt.mode}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('appointments', apt.id, 'My Appointments')}
                    className="text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ color: 'var(--accent)' }}
                  >
                    {apt.referenceCode} →
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Quick Open Slots by Specialist for Selected Date */}
          <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Instant Open Slots on {selectedDate}
            </div>
            <div className="space-y-3">
              {specialists.slice(0, 3).map((sp) => {
                const takenSlots = new Set(
                  upcomingAppointments
                    .filter((a) => a.specialistId === sp.id && a.date === selectedDate)
                    .map((a) => a.timeSlot),
                );
                return (
                  <div
                    key={sp.id}
                    className="p-3.5 rounded-xl border space-y-2.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('specialist', sp.id, sp.name)}
                        className="text-sm font-semibold text-left hover:underline cursor-pointer"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {sp.name}
                      </button>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {sp.category}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sp.dailySlots.slice(0, 5).map((slot) => {
                        const taken = takenSlots.has(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={taken}
                            onClick={() => onQuickBook(sp.id, selectedDate, slot)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular border transition-colors ${
                              taken
                                ? 'opacity-40 line-through cursor-not-allowed'
                                : 'cursor-pointer hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)]'
                            }`}
                            style={{
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Specialists Grid */}
      <section data-aos="fade-up" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
              Board-Certified & Principal Specialists
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              Direct access to vetted medical, legal, architectural, and wellness practitioners.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore', undefined, 'Specialists')}
            className="text-sm font-semibold flex items-center gap-1.5 cursor-pointer hover:underline whitespace-nowrap"
            style={{ color: 'var(--accent)' }}
          >
            <span>View all {specialists.length} specialists</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {specialists.map((sp, idx) => (
            <article
              key={sp.id}
              data-aos="fade-up"
              data-aos-delay={String((idx % 3) * 75)}
              className="vela-surface rounded-2xl p-5 flex flex-col justify-between gap-5 hover:-translate-y-0.5"
            >
              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <img
                    src={sp.avatarUrl}
                    alt={sp.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                      {sp.category}
                    </div>
                    <h3 className="text-base font-display font-semibold mt-0.5 truncate" style={{ color: 'var(--text-primary)' }}>
                      {sp.name}
                    </h3>
                    <p className="text-xs line-clamp-2 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {sp.title}
                    </p>
                  </div>
                </div>

                {/* Unboxed metadata row */}
                <div
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span className="inline-flex items-center gap-1 font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
                    <Star className="w-3.5 h-3.5 fill-current" style={{ color: 'var(--accent)' }} />
                    {sp.rating.toFixed(2)} ({sp.reviewCount})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{sp.experienceYears} yrs exp</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    From {formatBdt(Math.min(...sp.services.map((s) => s.priceBdt)))}
                  </span>
                </div>

                <div className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                  <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="truncate">{sp.location}</span>
                </div>
              </div>

              <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => onNavigate('specialist', sp.id, sp.name)}
                  className="px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  Profile & Prep
                </button>
                <button
                  type="button"
                  onClick={() => onQuickBook(sp.id, selectedDate)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  Book · {sp.nextAvailableLabel.split('·')[1]?.trim() || 'Open'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Real-Life Consultation Readiness Strip */}
      <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 sm:p-8">
        <div className="max-w-2xl mb-6">
          <h2 className="text-xl sm:text-2xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
            Built for Real-World Appointment Workflows
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Every reservation enforces conflict-free scheduling, preparation checklists, and portable calendar standards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
              01. Conflict-Free Slot Locking
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Server-validated time slots prevent double bookings across dates and automatically update open availability.
            </p>
          </div>
          <div className="space-y-2">
            <Video className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
              02. Hybrid Studio & Telehealth
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Switch seamlessly between private acoustic suites, encrypted video, or priority phone consultations.
            </p>
          </div>
          <div className="space-y-2">
            <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
              03. One-Click .ics & CSV Sync
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Export any confirmed booking directly to Apple Calendar, Google Calendar, or Outlook with a standard .ics invite.
            </p>
          </div>
        </div>
      </section>

      {/* Transparent Public Client Feedback & Service Ledger */}
      <FeedbackSection
        feedbacks={feedbacks}
        specialists={specialists}
        appointments={appointments}
        authUser={authUser}
        onSignIn={onSignIn}
        onSubmitFeedback={onSubmitFeedback}
      />
    </div>
  );
};
