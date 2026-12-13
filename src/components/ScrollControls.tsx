import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

interface ScrollControlsProps {
  atTop: boolean;
  atBottom: boolean;
  onScrollTop: () => void;
  onScrollBottom: () => void;
}

export const ScrollControls: React.FC<ScrollControlsProps> = ({
  atTop,
  atBottom,
  onScrollTop,
  onScrollBottom,
}) => {
  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex flex-col gap-1.5"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Page scroll controls"
    >
      <button
        type="button"
        onClick={onScrollTop}
        disabled={atTop}
        title="Scroll to Top"
        aria-label="Scroll to Top"
        className={`w-10 h-10 rounded-xl vela-island flex items-center justify-center transition-all cursor-pointer ${
          atTop ? 'opacity-40 cursor-default' : 'hover:scale-105 active:scale-95'
        }`}
        style={{ color: 'var(--text-primary)' }}
      >
        <ArrowUp className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onScrollBottom}
        disabled={atBottom}
        title="Scroll to Bottom"
        aria-label="Scroll to Bottom"
        className={`w-10 h-10 rounded-xl vela-island flex items-center justify-center transition-all cursor-pointer ${
          atBottom ? 'opacity-40 cursor-default' : 'hover:scale-105 active:scale-95'
        }`}
        style={{ color: 'var(--text-primary)' }}
      >
        <ArrowDown className="w-4 h-4" />
      </button>
    </div>
  );
};
