import { useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

/**
 * Ultra-subtle drifting warm amber accent dots layered softly over the CSS
 * parchment dot-grid canvas. Never blocks clicks and respects prefers-reduced-motion.
 */
export function BackgroundGrid() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none print:hidden"
    >
      <svg
        className={cn(
          'absolute -inset-12 h-[calc(100%+6rem)] w-[calc(100%+6rem)]',
          !prefersReducedMotion && 'animate-grid-drift',
        )}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="claimready-warm-drift"
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="60" cy="60" r="1.5" fill="var(--grid-dot-drift)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#claimready-warm-drift)" />
      </svg>
    </div>
  );
}
