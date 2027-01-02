import { useEffect, useState } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  format?: (n: number) => string;
  className?: string;
}

/**
 * Smoothly interpolates numeric KPI changes (count-up / count-down) when patches
 * or re-checks update counts and INR risk totals. Respects prefers-reduced-motion.
 */
export function AnimatedNumber({ value, format, className }: AnimatedNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const motionVal = useMotionValue(value);
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    if (prefersReducedMotion) {
      motionVal.set(value);
      setDisplay(value);
      return;
    }

    const controls = animate(motionVal, value, {
      duration: 0.45,
      ease: 'easeOut',
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });

    return () => controls.stop();
  }, [value, prefersReducedMotion, motionVal]);

  const rendered = format ? format(display) : String(display);
  return <span className={className}>{rendered}</span>;
}
