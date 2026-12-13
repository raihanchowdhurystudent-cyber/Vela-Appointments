import React, { useEffect, useState } from 'react';
import { Clock, Globe } from 'lucide-react';

interface DigitalClockWidgetProps {
  timezone: string;
  onTimezoneChange: (tz: string) => void;
  compact?: boolean;
}

const TIMEZONES = [
  { id: 'local', label: 'Local Time', iana: undefined },
  { id: 'America/Los_Angeles', label: 'San Francisco (PST)', iana: 'America/Los_Angeles' },
  { id: 'America/New_York', label: 'New York (EST)', iana: 'America/New_York' },
  { id: 'Europe/London', label: 'London (GMT)', iana: 'Europe/London' },
  { id: 'Asia/Dhaka', label: 'Dhaka (BST)', iana: 'Asia/Dhaka' },
  { id: 'Asia/Tokyo', label: 'Tokyo (JST)', iana: 'Asia/Tokyo' },
];

export const DigitalClockWidget: React.FC<DigitalClockWidgetProps> = ({
  timezone,
  onTimezoneChange,
  compact = false,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [use24Hour, setUse24Hour] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const selectedTz = TIMEZONES.find((t) => t.id === timezone) ?? TIMEZONES[0];

  const timeFormatted = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: !use24Hour,
    timeZone: selectedTz.iana,
  }).format(now);

  const dateFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: selectedTz.iana,
  }).format(now);

  return (
    <div className={`vela-surface rounded-2xl ${compact ? 'p-4' : 'p-5 sm:p-6'}`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <span>Live Studio Clock</span>
        </div>

        <button
          type="button"
          onClick={() => setUse24Hour((v) => !v)}
          className="px-2.5 py-1 rounded-lg text-[11px] font-mono-tabular font-medium border cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {use24Hour ? '24H' : '12H'}
        </button>
      </div>

      <div
        className={`font-mono-tabular font-semibold tracking-tight ${
          compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
        }`}
        style={{ color: 'var(--text-primary)' }}
      >
        {timeFormatted}
      </div>

      <div className="mt-1.5 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
        {dateFormatted}
      </div>

      <div className="mt-4 pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span>Timezone</span>
        </div>
        <select
          value={timezone}
          onChange={(e) => onTimezoneChange(e.target.value)}
          aria-label="Select clock timezone"
          className="text-xs font-medium bg-transparent border rounded-lg px-2 py-1 outline-none cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
            backgroundColor: 'var(--bg-surface-solid)',
          }}
        >
          {TIMEZONES.map((tz) => (
            <option key={tz.id} value={tz.id}>
              {tz.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
