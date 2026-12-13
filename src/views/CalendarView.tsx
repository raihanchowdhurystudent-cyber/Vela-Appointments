import React from 'react';
import type { Appointment, Specialist } from '../types/appointment';
import { DigitalClockWidget } from '../components/DigitalClockWidget';
import { InteractiveCalendar } from '../components/InteractiveCalendar';

interface CalendarViewProps {
  selectedDate: string;
  onSelectDate: (d: string) => void;
  timezone: string;
  onTimezoneChange: (tz: string) => void;
  specialists: Specialist[];
  appointments: Appointment[];
  onQuickBook: (specialistId: string, date: string, slot: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  selectedDate,
  onSelectDate,
  timezone,
  onTimezoneChange,
  specialists,
  appointments,
  onQuickBook,
}) => {
  const upcoming = appointments.filter((a) => a.status === 'upcoming');

  return (
    <div className="space-y-6">
      <div data-aos="fade-up" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-6">
          <DigitalClockWidget timezone={timezone} onTimezoneChange={onTimezoneChange} />
          <InteractiveCalendar
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            appointments={appointments}
          />
        </div>

        <div className="lg:col-span-7 vela-surface rounded-2xl p-6 space-y-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
              Full Specialist Matrix · <span className="font-mono-tabular">{selectedDate}</span>
            </h1>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              Click any open time slot below to jump straight into confirmation for that specialist.
            </p>
          </div>

          <div className="space-y-4">
            {specialists.map((sp) => {
              const taken = new Set(
                upcoming
                  .filter((a) => a.specialistId === sp.id && a.date === selectedDate)
                  .map((a) => a.timeSlot),
              );
              return (
                <div
                  key={sp.id}
                  className="p-4 rounded-xl border space-y-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <img
                        src={sp.avatarUrl}
                        alt={sp.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-xl object-cover"
                      />
                      <div>
                        <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {sp.name}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          {sp.category} · {sp.suiteName}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono-tabular" style={{ color: 'var(--accent)' }}>
                      {sp.dailySlots.length - taken.size} open
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {sp.dailySlots.map((slot) => {
                      const isTaken = taken.has(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isTaken}
                          onClick={() => onQuickBook(sp.id, selectedDate, slot)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular border transition-colors ${
                            isTaken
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
    </div>
  );
};
