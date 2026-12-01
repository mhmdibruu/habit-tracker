import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Animates a displayed number from its previous value to `target` with an ease-out. */
export function useCountUp(target: number, duration = 650): number {
  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    let frame = 0;
    let cancelled = false;
    const start = from.current;
    const t0 = Date.now();

    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce || start === target) {
        from.current = target;
        setValue(target);
        return;
      }
      const tick = () => {
        const t = Math.min((Date.now() - t0) / duration, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        const v = Math.round(start + (target - start) * eased);
        from.current = v;
        setValue(v);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [target, duration]);

  return value;
}
