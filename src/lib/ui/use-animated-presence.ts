'use client';

import { useEffect, useState } from 'react';

/**
 * Keeps a conditionally rendered overlay mounted during its exit animation
 * so both opening and closing transitions play smoothly.
 */
export function useAnimatedPresence(
  open: boolean,
  exitDurationMs = 340
): { mounted: boolean; closing: boolean } {
  const [rendered, setRendered] = useState(open);

  useEffect(() => {
    if (open) {
      const showTimer = window.setTimeout(() => {
        setRendered(true);
      }, 0);
      return () => window.clearTimeout(showTimer);
    }

    const hideTimer = window.setTimeout(() => {
      setRendered(false);
    }, exitDurationMs);

    return () => window.clearTimeout(hideTimer);
  }, [open, exitDurationMs]);

  return {
    mounted: open || rendered,
    closing: !open && rendered,
  };
}
