import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { BarChart3, ClipboardCheck, DatabaseBackup, Download, FilePlus2, Printer } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { evaluateClaim, formatINR } from '@/lib/ruleEngine';
import { cn } from '@/lib/utils';

export function ReportsPage() {
  const { claims, loadSampleClaims, exportCurrentReport } = useClaims();
  const [searchParams] = useSearchParams();
  const focusAudit = searchParams.get('focus') === 'audit';
  const auditSectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (focusAudit && auditSectionRef.current) {
      auditSectionRef.current.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }, [focusAudit, claims.length, prefersReducedMotion]);

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  const evaluations = claims.map((claim) => ({ claim, evaluation: evaluateClaim(claim) }));
  const readyCount = evaluations.filter((e) => e.evaluation.status === 'ready').length;
  const needsReviewCount = evaluations.filter((e) => e.evaluation.status === 'needs_review').length;
  const flaggedCount = evaluations.filter((e) => e.evaluation.status === 'flagged').length;
  const totalBilled = claims.reduce((sum, c) => sum + c.statedBillTotal, 0);
  const totalAtRisk = evaluations.reduce((sum, e) => sum + e.evaluation.amountAtRisk, 0);
  const totalOpenFlags = evaluations.reduce((sum, e) => sum + e.evaluation.openFlags.length, 0);

  const pct = (count: number) => (claims.length === 0 ? 0 : Math.round((count / claims.length) * 100));

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-text-primary">
            Pre-Submission QA Report
          </h2>
          <p className="text-sm text-text-secondary">
            Live metrics computed strictly from claims currently stored in your local workspace — <strong>zero fabricated statistics</strong>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <Printer className="h-4 w-4 text-accent" />
            Print QA Summary
          </motion.button>
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={exportCurrentReport}
            className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" />
            Export Current Report
          </motion.button>
        </div>
      </section>

      {claims.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
            <BarChart3 className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-text-primary">No claim data to summarize yet</h3>
          <p className="mt-1.5 max-w-md text-sm text-text-secondary">
            Load the 3 synthetic sample packets or add a custom draft to view live INR risk exposure and readiness breakdowns.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <motion.button
              type="button"
              whileHover={hoverMotion}
              whileTap={tapMotion}
              onClick={loadSampleClaims}
              className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <DatabaseBackup className="h-4 w-4" />
              Load Sample Claims
            </motion.button>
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
              <p className="mt-2 text-2xl font-bold text-text-primary">{claims.length}</p>
            </div>
            <div className="rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Total Billed</p>
              <p className="mt-2 text-2xl font-bold text-text-primary">{formatINR(totalBilled)}</p>
            </div>
            <div className="rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Amount at Risk</p>
              <p className="mt-2 text-2xl font-bold text-text-primary">{formatINR(totalAtRisk)}</p>
            </div>
            <div className="rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Open Flags</p>
              <p className="mt-2 text-2xl font-bold text-text-primary">{totalOpenFlags}</p>
            </div>
          </section>

          <section className="rounded-card border border-border bg-surface-elevated p-6">
            <h3 className="text-sm font-semibold text-text-primary">QA Status Distribution</h3>
            <p className="mt-0.5 text-xs text-text-muted">
              Derived live from deterministic rule evaluations across your {claims.length} local packet(s).
            </p>
            <div className="mt-5 space-y-4">
              {[
                { label: 'Ready', count: readyCount, barClass: 'bg-status-green-text' },
                { label: 'Needs Review', count: needsReviewCount, barClass: 'bg-status-amber-text' },
                { label: 'High Risk', count: flaggedCount, barClass: 'bg-status-red-text' },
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

          <section
            ref={auditSectionRef}
            className={cn(
              'overflow-hidden rounded-card border bg-surface-elevated transition-colors',
              focusAudit ? 'border-accent' : 'border-border',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-6 py-4">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold text-text-primary">
                  Verification &amp; Submission Audit Trail
                </h3>
              </div>
              <span className="text-[11px] text-text-muted">
                Local QA log · never auto-submits or approves claims
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-muted uppercase tracking-wide text-text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Claim</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 font-medium">Readiness</th>
                    <th className="px-5 py-2.5 font-medium">Docs</th>
                    <th className="px-5 py-2.5 text-right font-medium">At Risk</th>
                    <th className="px-5 py-2.5 font-medium">Last Checked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {evaluations.map(({ claim, evaluation }) => (
                    <tr key={claim.id} className="hover:bg-surface-muted/40">
                      <td className="whitespace-nowrap px-5 py-3">
                        <span className="font-mono font-bold text-text-primary">{claim.id}</span>
                        <span className="ml-2 text-text-muted">{claim.policyNumber}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <StatusBadge status={evaluation.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-text-primary">
                        {evaluation.readinessScore}% ({evaluation.passedChecks}/{evaluation.totalChecks})
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-text-secondary">
                        {claim.documents.length} file(s)
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-text-primary">
                        {formatINR(evaluation.amountAtRisk)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-text-muted">
                        {claim.lastCheckedAt
                          ? new Date(claim.lastCheckedAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Not yet re-checked'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
