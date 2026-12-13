import { useCallback, useEffect, useRef, useState } from 'react';
import type { HistoryEntry, PageId } from '../types/appointment';
import { exitNativeApp, registerNativeBackButton, triggerHaptic } from '../utils/capacitorBridge';

const INITIAL_ENTRY: HistoryEntry = { page: 'home', label: 'Home' };

export function useNavigationStack() {
  const [stack, setStack] = useState<HistoryEntry[]>([INITIAL_ENTRY]);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [showExitPrompt, setShowExitPrompt] = useState(false);
  const [appExited, setAppExited] = useState(false);
  const [swipeProgress, setSwipeProgress] = useState(0); // 0 to 1
  const [isSwiping, setIsSwiping] = useState(false);

  const stackRef = useRef(stack);
  stackRef.current = stack;

  const current = stack[stack.length - 1];
  const previous = stack.length > 1 ? stack[stack.length - 2] : null;
  const canGoBack = stack.length > 1;

  // Keep browser history sentinel armed so Back button never drops out unexpectedly
  useEffect(() => {
    window.history.replaceState({ velaStackIndex: 0 }, '');
  }, []);

  const navigateTo = useCallback(
    (page: PageId, param?: string, label?: string) => {
      const currentEntry = stackRef.current[stackRef.current.length - 1];
      if (currentEntry.page === page && currentEntry.param === param) {
        return;
      }
      const nextLabel =
        label ||
        (page === 'home'
          ? 'Home'
          : page === 'explore'
            ? 'Specialists'
            : page === 'specialist'
              ? 'Specialist Profile'
              : page === 'book'
                ? 'Book Appointment'
                : page === 'appointments'
                  ? 'My Appointments'
                  : page === 'calendar'
                    ? 'Calendar'
                    : 'Profile');

      setDirection('forward');
      setShowExitPrompt(false);
      setStack((prev) => {
        const next = [...prev, { page, param, label: nextLabel }];
        window.history.pushState({ velaStackIndex: next.length - 1 }, '');
        return next;
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void triggerHaptic('light');
    },
    [],
  );

  const goBack = useCallback(() => {
    const curStack = stackRef.current;
    if (curStack.length > 1) {
      setDirection('back');
      setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void triggerHaptic('light');
    } else {
      // At Home page: ask user whether to exit the app
      setShowExitPrompt(true);
      void triggerHaptic('medium');
    }
  }, []);

  const resetToHome = useCallback(() => {
    setDirection('back');
    setShowExitPrompt(false);
    setStack([INITIAL_ENTRY]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const cancelExit = useCallback(() => {
    setShowExitPrompt(false);
    // Re-arm sentinel state so next browser back also triggers exit prompt cleanly
    window.history.pushState({ velaStackIndex: 0 }, '');
  }, []);

  const confirmExit = useCallback(async () => {
    setShowExitPrompt(false);
    const nativeExited = await exitNativeApp();
    if (!nativeExited) {
      setAppExited(true);
      try {
        window.close();
      } catch {
        // Browser tabs opened directly cannot be closed programmatically; show exited screen
      }
    }
  }, []);

  const reenterApp = useCallback(() => {
    setAppExited(false);
    setStack([INITIAL_ENTRY]);
    window.history.replaceState({ velaStackIndex: 0 }, '');
  }, []);

  // Intercept Browser Back Button (popstate)
  useEffect(() => {
    const onPopState = () => {
      const curStack = stackRef.current;
      if (curStack.length > 1) {
        setDirection('back');
        setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        // Already on Home: re-push sentinel and ask exit confirmation
        window.history.pushState({ velaStackIndex: 0 }, '');
        setShowExitPrompt(true);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Intercept Capacitor iOS/Android Hardware Back Button
  useEffect(() => {
    const cleanup = registerNativeBackButton(() => {
      goBack();
    });
    return cleanup;
  }, [goBack]);

  // Left-Edge Swipe-to-Go-Back Gesture (Touch + Pointer for Mobile, Tablet, Trackpad)
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let tracking = false;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      // Activate on left edge (within 48px) OR anywhere if horizontal drag clearly dominates
      if (t.clientX <= 48) {
        startX = t.clientX;
        startY = t.clientY;
        tracking = true;
        setIsSwiping(true);
        setSwipeProgress(0);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = Math.abs(t.clientY - startY);
      if (dy > 45 && dx < 30) {
        tracking = false;
        setIsSwiping(false);
        setSwipeProgress(0);
        return;
      }
      if (dx > 0) {
        const progress = Math.min(1, dx / 110);
        setSwipeProgress(progress);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t ? t.clientX - startX : 0;
      setIsSwiping(false);
      setSwipeProgress(0);
      if (dx >= 75) {
        goBack();
      }
    };

    // Mouse / Trackpad edge drag support for desktop testing as well
    let mouseDown = false;
    const handleMouseDown = (e: MouseEvent) => {
      if (e.clientX <= 28 && e.button === 0) {
        mouseDown = true;
        startX = e.clientX;
        startY = e.clientY;
        setIsSwiping(true);
        setSwipeProgress(0);
      }
    };
    const handleMouseMove = (e: MouseEvent) => {
      if (!mouseDown) return;
      const dx = e.clientX - startX;
      const dy = Math.abs(e.clientY - startY);
      if (dy > 60 && dx < 30) {
        mouseDown = false;
        setIsSwiping(false);
        setSwipeProgress(0);
        return;
      }
      if (dx > 0) {
        setSwipeProgress(Math.min(1, dx / 110));
      }
    };
    const handleMouseUp = (e: MouseEvent) => {
      if (!mouseDown) return;
      mouseDown = false;
      const dx = e.clientX - startX;
      setIsSwiping(false);
      setSwipeProgress(0);
      if (dx >= 75) {
        goBack();
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [goBack]);

  return {
    stack,
    current,
    previous,
    canGoBack,
    direction,
    navigateTo,
    goBack,
    resetToHome,
    showExitPrompt,
    cancelExit,
    confirmExit,
    appExited,
    reenterApp,
    swipeProgress,
    isSwiping,
  };
}
