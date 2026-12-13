import { useCallback, useEffect, useRef, useState } from 'react';

export function useScrollDirection() {
  const [isNavHidden, setIsNavHidden] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [atBottom, setAtBottom] = useState(false);
  const lastYRef = useRef(0);
  const tickingRef = useRef(false);

  useEffect(() => {
    lastYRef.current = window.scrollY || 0;

    const update = () => {
      const y = window.scrollY || 0;
      const delta = y - lastYRef.current;
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;

      setAtTop(y <= 24);
      setAtBottom(y + winHeight >= docHeight - 24);

      if (y <= 64) {
        setIsNavHidden(false);
      } else if (delta > 6) {
        // Scrolling down -> hide floating navbar island
        setIsNavHidden(true);
      } else if (delta < -5) {
        // Scrolling up -> reveal floating navbar island
        setIsNavHidden(false);
      }

      lastYRef.current = y;
      tickingRef.current = false;
    };

    const onScroll = () => {
      if (!tickingRef.current) {
        tickingRef.current = true;
        requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setIsNavHidden(false);
  }, []);

  const scrollToBottom = useCallback(() => {
    const target = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
    );
    window.scrollTo({ top: target, behavior: 'smooth' });
  }, []);

  return {
    isNavHidden,
    atTop,
    atBottom,
    scrollToTop,
    scrollToBottom,
  };
}
