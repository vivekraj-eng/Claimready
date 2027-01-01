import { DatabaseBackup, Download, Keyboard, Lock, ShieldCheck, WifiOff } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function AboutPage() {
  const { loadSampleClaims, exportCurrentReport } = useApp();

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-border bg-surface-elevated p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent text-accent-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              About ClaimReady
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
              ClaimReady is a pre-submission claim quality assurance workspace built for hospital insurance desk staff. It helps catch preventable errors—date inversions, mismatched line-item totals, and policy cap overages—before claims are sent to payers.
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="space-y-2 rounded-card border border-border bg-surface-elevated p-5">
          <Lock className="h-[18px] w-[18px] text-accent" />
          <h3 className="text-sm font-semibold text-text-primary">Honesty &amp; Scope Guardrails</h3>
          <p className="text-xs leading-relaxed text-text-secondary">
            Pre-submission QA only. ClaimReady never approves or rejects claims, uses synthetic patient data exclusively, and reports only live counts from loaded records.
          </p>
        </article>

        <article className="space-y-2 rounded-card border border-border bg-surface-elevated p-5">
          <WifiOff className="h-[18px] w-[18px] text-accent" />
          <h3 className="text-sm font-semibold text-text-primary">Offline-First Demo Mode</h3>
          <p className="text-xs leading-relaxed text-text-secondary">
            Build Step 1 runs entirely in the browser with plain TypeScript deterministic checks and 3 built-in synthetic sample claims. Future Gemini calls will run strictly inside Vercel <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px]">/api/*</code> routes.
          </p>
        </article>

        <article className="space-y-2 rounded-card border border-border bg-surface-elevated p-5">
          <Keyboard className="h-[18px] w-[18px] text-accent" />
          <h3 className="text-sm font-semibold text-text-primary">Keyboard Shortcuts</h3>
          <ul className="space-y-1.5 text-xs text-text-secondary">
            <li className="flex items-center justify-between">
              <span>Focus global search</span>
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
                Ctrl/Cmd + K
              </kbd>
            </li>
            <li className="flex items-center justify-between">
              <span>Close menu / drawer</span>
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
                Esc
              </kbd>
            </li>
            <li className="flex items-center justify-between">
              <span>Filter Claim History</span>
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
                Enter
              </kbd>
            </li>
          </ul>
        </article>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface-elevated p-5">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-text-primary">Quick Workspace Actions</h3>
          <p className="text-xs text-text-secondary">
            Load synthetic demo records or download your current local QA summary JSON.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadSampleClaims}
            className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <DatabaseBackup className="h-3.5 w-3.5 text-accent" />
            Load Sample Claims
          </button>
          <button
            type="button"
            onClick={exportCurrentReport}
            className="inline-flex items-center gap-2 rounded-control bg-accent px-3.5 py-2 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            <Download className="h-3.5 w-3.5" />
            Export Current Report
          </button>
        </div>
      </section>
    </div>
  );
}
