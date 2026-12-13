import React from 'react';
import { BellRing, X } from 'lucide-react';

export interface ActiveReminderToast {
  id: string;
  title: string;
  body: string;
  appointmentId?: string;
}

interface ReminderToastProps {
  toast: ActiveReminderToast | null;
  onDismiss: () => void;
  onViewAppointment: (appointmentId?: string) => void;
}

export const ReminderToast: React.FC<ReminderToastProps> = ({
  toast,
  onDismiss,
  onViewAppointment,
}) => {
  if (!toast) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-16 sm:right-auto sm:max-w-sm z-50 vela-island rounded-2xl p-4 flex items-start gap-3"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
      >
        <BellRing className="w-4 h-4" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="text-xs font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
          {toast.title}
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {toast.body}
        </p>
        <div className="pt-1 flex items-center gap-3">
          <button
            type="button"
            onClick={() => onViewAppointment(toast.appointmentId)}
            className="text-xs font-semibold cursor-pointer hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            View Appointment →
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss reminder"
        className="p-1 rounded-lg hover:bg-[var(--bg-surface-hover)] cursor-pointer shrink-0"
        style={{ color: 'var(--text-muted)' }}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
