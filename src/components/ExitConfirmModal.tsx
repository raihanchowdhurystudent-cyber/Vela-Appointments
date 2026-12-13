import React from 'react';
import { ArrowLeft, LogOut, X } from 'lucide-react';

interface ExitConfirmModalProps {
  open: boolean;
  onStay: () => void;
  onConfirmExit: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  open,
  onStay,
  onConfirmExit,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-dialog-title"
    >
      <div className="vela-island rounded-2xl max-w-sm w-full p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="exit-dialog-title"
                className="text-base font-display font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Exit Vela Appointments?
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                You are currently on the Home screen.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStay}
            aria-label="Close prompt"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Would you like to exit the application now, or remain on the Home dashboard?
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onStay}
            className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            No, Stay
          </button>
          <button
            type="button"
            onClick={onConfirmExit}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            Yes, Exit App
          </button>
        </div>
      </div>
    </div>
  );
};

interface SwipeBackOverlayProps {
  isSwiping: boolean;
  progress: number;
  canGoBack: boolean;
  previousLabel?: string;
}

export const SwipeBackOverlay: React.FC<SwipeBackOverlayProps> = ({
  isSwiping,
  progress,
  canGoBack,
  previousLabel,
}) => {
  if (!isSwiping || progress <= 0.05) return null;

  const ready = progress >= 0.68;

  return (
    <div
      className="fixed left-0 top-1/2 -translate-y-1/2 z-50 pointer-events-none flex items-center"
      style={{
        transform: `translate3d(${Math.round(progress * 26)}px, -50%, 0)`,
        opacity: Math.min(1, progress * 1.4),
      }}
    >
      <div
        className="vela-island rounded-r-2xl px-3.5 py-2.5 flex items-center gap-2 border-l-0"
        style={{
          borderColor: ready ? 'var(--accent)' : 'var(--border-strong)',
        }}
      >
        <ArrowLeft
          className="w-4 h-4"
          style={{ color: ready ? 'var(--accent)' : 'var(--text-primary)' }}
        />
        <span className="text-xs font-semibold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
          {canGoBack ? `Back to ${previousLabel || 'Previous'}` : 'Release to Exit Prompt'}
        </span>
      </div>
    </div>
  );
};
