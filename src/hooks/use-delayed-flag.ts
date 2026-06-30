import { useEffect, useRef, useState } from 'react';

const DEFAULT_DELAY_MS = 150;
const DEFAULT_MIN_VISIBLE_MS = 400;

/**
 * Debounced loading flag: stays false unless `active` persists past `delayMs`
 * (prevents skeleton flash on fast/cached responses), and once shown stays
 * true for at least `minVisibleMs` (prevents a single-frame skeleton blink).
 */
export function useDelayedFlag(
  active: boolean,
  delayMs = DEFAULT_DELAY_MS,
  minVisibleMs = DEFAULT_MIN_VISIBLE_MS
): boolean {
  const [visible, setVisible] = useState(false);
  const visibleSinceRef = useRef<number | null>(null);

  useEffect(() => {
    if (active) {
      const showTimer = setTimeout(() => {
        visibleSinceRef.current = Date.now();
        setVisible(true);
      }, delayMs);
      return () => clearTimeout(showTimer);
    }

    // Never became visible (show timer was cleared) — nothing to hide.
    if (visibleSinceRef.current === null) return;

    const elapsed = Date.now() - visibleSinceRef.current;
    const remaining = Math.max(minVisibleMs - elapsed, 0);
    const hideTimer = setTimeout(() => {
      visibleSinceRef.current = null;
      setVisible(false);
    }, remaining);
    return () => clearTimeout(hideTimer);
  }, [active, delayMs, minVisibleMs]);

  return visible;
}
