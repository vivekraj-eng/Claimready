import { motion, useReducedMotion } from 'framer-motion';

interface ReadinessRingProps {
  score: number; // 0 to 100
  size?: number;
  strokeWidth?: number;
}

/**
 * Solid-color circular progress ring showing exact deterministic % Ready score.
 * Zero gradients; respects prefers-reduced-motion.
 */
export function ReadinessRing({ score, size = 108, strokeWidth = 9 }: ReadinessRingProps) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped === 100
      ? 'var(--status-green-text)'
      : clamped >= 70
        ? 'var(--status-amber-text)'
        : 'var(--status-red-text)';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="meter"
      aria-label={`Claim readiness score ${clamped}%`}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-hairline)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={prefersReducedMotion ? { strokeDashoffset: targetOffset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold leading-none tracking-tight text-text-primary">
          {clamped}%
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
          Ready
        </span>
      </div>
    </div>
  );
}
