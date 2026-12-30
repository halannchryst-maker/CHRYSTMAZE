import { useEffect, useState } from 'react';

/**
 * Detects touch-first devices (smartphones portrait/landscape, tablets) or compact viewports
 * so virtual controls & safe HUD spacing always adapt ergonomically.
 */
export function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const hasTouch = navigator.maxTouchPoints > 0;
      const compact = window.innerWidth < 640 || window.innerHeight < 520;
      setIsTouch(coarse || compact || (hasTouch && window.innerWidth < 1180));
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  return isTouch;
}
