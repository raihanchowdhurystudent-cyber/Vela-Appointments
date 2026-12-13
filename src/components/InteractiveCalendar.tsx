import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Appointment } from '../types/appointment';

interface InteractiveCalendarProps {
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  appointments: Appointment[];
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const InteractiveCalendar: React.FC<InteractiveCalendarProps> = ({
  selectedDate,
  onSelectDate,
  appointments,
}) => {
  const todayStr = useMemo(() => toYmd(new Date()), []);
  const [viewMonth, setViewMonth] = useState(() => {
    const [y, m] = selectedDate.split('-').map((n) => parseInt(n, 10));
    return new Date(y || new Date().getFullYear(), (m || new Date().getMonth() + 1) - 1, 1);
  });

  const bookedCountByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const apt of appointments) {
      if (apt.status === 'upcoming') {
        map[apt.date] = (map[apt.date] || 0) + 1;
      }
    }
    return map;
  }, [appointments]);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];

    // Leading days from prev month
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ dateStr: toYmd(d), dayNum: d.getDate(), inMonth: false });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ dateStr: toYmd(d), dayNum: day, inMonth: true });
    }

    // Trailing days to fill 6-row or 5-row grid cleanly
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const need = 7 - remainder;
      for (let i = 1; i <= need; i++) {
        const d = new Date(year, month + 1, i);
        cells.push({ dateStr: toYmd(d), dayNum: i, inMonth: false });
      }
    }
    return cells;
  }, [viewMonth]);

  const monthTitle = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div className="vela-surface rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base sm:text-lg font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
          {monthTitle}
        </h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              onSelectDate(todayStr);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="w-8 h-8 rounded-lg flex items-center justify-center border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="w-8 h-8 rounded-lg flex items-center justify-center border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="text-[11px] font-medium py-1" style={{ color: 'var(--text-muted)' }}>
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((cell) => {
          const isSelected = cell.dateStr === selectedDate;
          const isToday = cell.dateStr === todayStr;
          const count = bookedCountByDate[cell.dateStr] || 0;
          const isPast = cell.dateStr < todayStr;

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => onSelectDate(cell.dateStr)}
              className={`relative h-11 rounded-xl flex flex-col items-center justify-center text-xs font-mono-tabular transition-all cursor-pointer border ${
                !cell.inMonth ? 'opacity-40' : ''
              }`}
              style={{
                backgroundColor: isSelected
                  ? 'var(--accent)'
                  : isToday
                    ? 'var(--accent-soft)'
                    : 'transparent',
                color: isSelected
                  ? 'var(--accent-contrast)'
                  : isPast
                    ? 'var(--text-muted)'
                    : 'var(--text-primary)',
                borderColor: isSelected
                  ? 'var(--accent)'
                  : isToday
                    ? 'var(--border-strong)'
                    : 'transparent',
              }}
            >
              <span className="font-semibold">{cell.dayNum}</span>
              {count > 0 && (
                <span
                  className="text-[9px] leading-none mt-0.5 font-medium"
                  style={{
                    color: isSelected ? 'var(--accent-contrast)' : 'var(--accent)',
                  }}
                >
                  {count} apt
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
