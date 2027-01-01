import { Link } from 'react-router-dom';
import { BarChart3, DatabaseBackup, Download, FilePlus2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { deriveQaStatus, formatCurrency, runDeterministicChecks } from '@/lib/utils';

export function ReportsPage() {
  const { claims, loadSampleClaims, exportCurrentReport } = useApp();

  const readyCount = claims.filter((c) => deriveQaStatus(c) === 'ready').length;
  const needsReviewCount = claims.filter((c) => deriveQaStatus(c) === 'needs_review').length;
  const flaggedCount = claims.filter((c) => deriveQaStatus(c) === 'flagged').length;
  const totalBilled = claims.reduce((sum, c) => sum + c.billedAmount, 0);

  const issueCount = claims.reduce(
    (sum, c) => sum + runDeterministicChecks(c).filter((chk) => chk.severity === 'issue').length,
    0,
  );
  const warningCount = claims.reduce(
    (sum, c) => sum + runDeterministicChecks(c).filter((chk) => chk.severity === 'warning').length,
    0,
  );

  const pct = (count: number) => (claims.length === 0 ? 0 : Math.round((count / claims.length) * 100));

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-text-primary">
            Pre-Submission QA Report
          </h2>
          <p className="text-sm text-text-secondary">
            Live totals calculated solely from claims currently loaded in your local browser workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCurrentReport}
          className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          <Download className="h-4 w-4" />
          Export JSON Report
        </button>
      </section>

      {claims.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
            <BarChart3 className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-text-primary">No claim data to summarize yet</h3>
          <p className="mt-1.5 max-w-md text-sm text-text-secondary">
            Load the 3 synthetic sample claims or create a draft claim to generate a live QA breakdown. You can still export an empty report snapshot above.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={loadSampleClaims}
              className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <DatabaseBackup className="h-4 w-4" />
              Load Sample Claims
            </button>
            <Link
              to="/new"
              className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
            >
              <FilePlus2 className="h-4 w-4" />
              New Claim
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Total Claims</p>
              <p className="mt-2 text-2xl font-semibold text-text-primary">{claims.length}</p>
            </div>
            <div className="rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Total Billed</p>
              <p className="mt-2 text-2xl font-semibold text-text-primary">{formatCurrency(totalBilled)}</p>
            </div>
            <div className="rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Open Warnings</p>
              <p className="mt-2 text-2xl font-semibold text-text-primary">{warningCount}</p>
            </div>
            <div className="rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Blocking Issues</p>
              <p className="mt-2 text-2xl font-semibold text-text-primary">{issueCount}</p>
            </div>
          </section>

          <section className="rounded-card border border-border bg-surface-elevated p-6">
            <h3 className="text-sm font-semibold text-text-primary">QA Status Distribution</h3>
            <p className="mt-0.5 text-xs text-text-muted">
              Based strictly on deterministic checks run against your {claims.length} local claim(s).
            </p>
            <div className="mt-5 space-y-4">
              {[
                { label: 'Ready', count: readyCount, barClass: 'bg-status-green-text' },
                { label: 'Needs Review', count: needsReviewCount, barClass: 'bg-status-amber-text' },
                { label: 'Flagged', count: flaggedCount, barClass: 'bg-status-red-text' },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text-primary">{row.label}</span>
                    <span className="text-text-secondary">
                      {row.count} ({pct(row.count)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full border border-border bg-surface-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                      style={{ width: `${pct(row.count)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
