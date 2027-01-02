import { useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

/**
 * Subtle solid-color line grid with slow drifting dots.
 * Uses pure SVG patterns (zero CSS gradients), never captures pointer events,
 * and disables drift animation when prefers-reduced-motion is enabled.
 */
export function BackgroundGrid() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none print:hidden"
    >
      {/* Static faint line grid */}
      <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="claimready-line-grid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="var(--grid-line)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#claimready-line-grid)" />
      </svg>

      {/* Slow drifting dot layer (oversized slightly so edges never clip during drift) */}
      <svg
        className={cn(
          'absolute -inset-12 h-[calc(100%+6rem)] w-[calc(100%+6rem)]',
          !prefersReducedMotion && 'animate-grid-drift',
        )}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="claimready-dot-grid"
            width="96"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="48" cy="48" r="1.25" fill="var(--grid-dot)" />
            <circle cx="0" cy="0" r="1" fill="var(--grid-dot)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#claimready-dot-grid)" />
      </svg>
    </div>
  );
}
