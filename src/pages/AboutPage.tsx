import { motion, useReducedMotion } from 'framer-motion';
import { DatabaseBackup, Download, Keyboard, Lock, ShieldCheck, WifiOff } from 'lucide-react';
import { useClaims } from '@/context/ClaimContext';

export function AboutPage() {
  const { loadSampleClaims, exportCurrentReport } = useClaims();
  const prefersReducedMotion = useReducedMotion();

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-border bg-surface-elevated p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent text-accent-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              About ClaimReady
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
              ClaimReady equips hospital insurance desks to catch <strong>preventable denials</strong> before claims reach payers. Every packet runs through <strong>deterministic math checks</strong>, policy cap rules, and document completeness verification—so desk staff fix errors in minutes instead of waiting weeks on rework.
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="space-y-2 rounded-card border border-border bg-surface-elevated p-5">
          <Lock className="h-[18px] w-[18px] text-accent" />
          <h3 className="text-sm font-semibold text-text-primary">Built for Desk Accountability</h3>
          <p className="text-xs leading-relaxed text-text-secondary">
            Pre-submission QA assist only. ClaimReady <strong>never approves or rejects claims</strong>, operates exclusively on synthetic sample data in Demo Mode, and surfaces only verified live counts.
          </p>
        </article>

        <article className="space-y-2 rounded-card border border-border bg-surface-elevated p-5">
          <WifiOff className="h-[18px] w-[18px] text-accent" />
          <h3 className="text-sm font-semibold text-text-primary">Local-First Privacy</h3>
          <p className="text-xs leading-relaxed text-text-secondary">
            In Demo Mode, <strong>zero patient data leaves your browser</strong>. Deterministic rule checks run locally in TypeScript against 3 realistic synthetic hospital packets stored in browser storage.
          </p>
        </article>

        <article className="space-y-2 rounded-card border border-border bg-surface-elevated p-5">
          <Keyboard className="h-[18px] w-[18px] text-accent" />
          <h3 className="text-sm font-semibold text-text-primary">Keyboard-First Triage</h3>
          <ul className="space-y-1.5 text-xs text-text-secondary">
            <li className="flex items-center justify-between">
              <span>Focus global search</span>
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
                Ctrl+K
              </kbd>
            </li>
            <li className="flex items-center justify-between">
              <span>Re-check active claim</span>
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
                R
              </kbd>
            </li>
            <li className="flex items-center justify-between">
              <span>Close menu / drawer</span>
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
                Esc
              </kbd>
            </li>
          </ul>
        </article>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface-elevated p-5">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-text-primary">Quick Workspace Actions</h3>
          <p className="text-xs text-text-secondary">
            Load the 3 synthetic demo packets or export a complete JSON QA report snapshot.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={loadSampleClaims}
            className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <DatabaseBackup className="h-3.5 w-3.5 text-accent" />
            Load Sample Claims
          </motion.button>
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={exportCurrentReport}
            className="inline-flex items-center gap-2 rounded-control bg-accent px-3.5 py-2 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            <Download className="h-3.5 w-3.5" />
            Export Current Report
          </motion.button>
        </div>
      </section>
    </div>
  );
}
