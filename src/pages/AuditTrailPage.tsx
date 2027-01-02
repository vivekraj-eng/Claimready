import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CheckSquare,
  ClipboardCheck,
  Download,
  History,
  Printer,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { useClaims, type AuditActionType } from '@/context/ClaimContext';
import { evaluateClaim, formatINR } from '@/lib/ruleEngine';
import { cn } from '@/lib/utils';

const ACTION_LABELS: Record<AuditActionType, string> = {
  sample_loaded: 'Sample Loaded',
  claim_added: 'Claim Added',
  recheck_run: 'Rule Re-check',
  patch_applied: 'Patch Applied',
  bulk_patch: 'Bulk Fix Run',
  report_exported: 'Report Exported',
  data_reset: 'Workspace Reset',
};

const SIGN_OFF_ITEMS = [
  { id: 'chk-patient', label: 'Verified patient identity and active policy number match the ID card.' },
  { id: 'chk-summary', label: 'Confirmed signed discharge summary is attached for all inpatient claims.' },
  { id: 'chk-math', label: 'Reconciled header bill total against itemized bill lines (≤ ₹1 variance).' },
  { id: 'chk-room', label: 'Reviewed room rent daily cap overages and patient co-pay disclosures.' },
  { id: 'chk-human', label: 'Human desk sign-off complete (ClaimReady never approves or rejects claims).' },
] as const;

export function AuditTrailPage() {
  const { claims, auditLog, notify } = useClaims();
  const prefersReducedMotion = useReducedMotion();
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  const completedCount = SIGN_OFF_ITEMS.filter((item) => checkedItems[item.id]).length;

  const handleToggleItem = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExportAudit = () => {
    const payload = {
      application: 'ClaimReady',
      disclaimer: 'Pre-submission QA verification log. Never approves or rejects claims.',
      exportedAt: new Date().toISOString(),
      signOffChecklist: SIGN_OFF_ITEMS.map((item) => ({
        item: item.label,
        checked: Boolean(checkedItems[item.id]),
      })),
      ruleRunSnapshot: claims.map((claim) => {
        const evalResult = evaluateClaim(claim);
        return {
          claimId: claim.id,
          policyNumber: claim.policyNumber,
          status: evalResult.status,
          readinessScore: evalResult.readinessScore,
          amountAtRisk: evalResult.amountAtRisk,
          openFlags: evalResult.openFlags.length,
          lastCheckedAt: claim.lastCheckedAt ?? null,
        };
      }),
      immutableEventLog: auditLog,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `claimready-audit-trail-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Audit trail exported', `Downloaded ${auditLog.length} verification event(s).`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-accent" />
            <h2 className="text-lg font-semibold tracking-tight text-text-primary">
              Verification Log &amp; Audit Trail
            </h2>
          </div>
          <p className="text-sm text-text-secondary">
            Append-only local event log, rule-engine run history, and <strong>human desk sign-off checklist</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={() => window.print()}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-control border border-border bg-surface px-3.5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <Printer className="h-4 w-4 text-accent" />
            Print QA Summary
          </motion.button>
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={handleExportAudit}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-control bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" />
            Export Audit JSON
          </motion.button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Immutable Verification Event Log */}
        <section className="overflow-hidden rounded-card border border-border bg-surface-elevated lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">Immutable Event Log</h3>
            </div>
            <span className="text-xs text-text-muted">{auditLog.length} event(s)</span>
          </div>

          {auditLog.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-text-muted">
              No verification events recorded yet. Load a sample claim, apply a patch, or run a re-check to populate the log.
            </div>
          ) : (
            <ol className="divide-y divide-border">
              {auditLog.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-text-secondary">
                        {ACTION_LABELS[entry.action]}
                      </span>
                      <span className="font-mono font-bold text-accent">{entry.claimId}</span>
                    </div>
                    <p className="font-medium text-text-primary">{entry.summary}</p>
                    {entry.detail && <p className="text-text-muted">{entry.detail}</p>}
                  </div>
                  <time className="shrink-0 whitespace-nowrap font-mono text-[11px] text-text-muted">
                    {new Date(entry.timestamp).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Right: Sign-Off Checklist */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-card border border-border bg-surface-elevated p-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-semibold text-text-primary">Submission Sign-Off Checklist</h3>
              <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-text-primary">
                {completedCount}/{SIGN_OFF_ITEMS.length}
              </span>
            </div>

            <ul className="mt-3 space-y-2">
              {SIGN_OFF_ITEMS.map((item) => {
                const checked = Boolean(checkedItems[item.id]);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleToggleItem(item.id)}
                      className={cn(
                        'flex w-full items-start gap-2.5 rounded-control border p-3 text-left text-xs transition-colors',
                        checked
                          ? 'border-status-green-border bg-status-green-bg text-status-green-text'
                          : 'border-border bg-surface text-text-primary hover:bg-surface-muted/60',
                      )}
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                      )}
                      <span className="leading-relaxed">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex items-start gap-2.5 rounded-card border border-border bg-surface-elevated p-4 text-xs leading-relaxed text-text-secondary">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              Logs stay strictly inside your browser for this synthetic QA session. ClaimReady never auto-submits, approves, or rejects claims.
            </span>
          </div>
        </section>
      </div>

      {/* Rule-Engine Run History Table */}
      <section className="overflow-hidden rounded-card border border-border bg-surface-elevated">
        <div className="border-b border-border px-5 py-3.5">
          <h3 className="text-sm font-semibold text-text-primary">Rule-Engine Run History</h3>
        </div>
        {claims.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-text-muted">
            No active claim packets in local storage yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Claim</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Readiness</th>
                  <th className="px-5 py-2.5 text-right font-medium">At Risk</th>
                  <th className="px-5 py-2.5 font-medium">Last Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {claims.map((claim) => {
                  const evalResult = evaluateClaim(claim);
                  return (
                    <tr key={claim.id} className="hover:bg-surface-muted/40">
                      <td className="whitespace-nowrap px-5 py-3">
                        <span className="font-mono font-bold text-text-primary">{claim.id}</span>
                        <span className="ml-2 text-text-muted">{claim.patientName}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <StatusBadge status={evalResult.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-text-primary">
                        {evalResult.readinessScore}% ({evalResult.passedChecks}/{evalResult.totalChecks})
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-text-primary">
                        {formatINR(evalResult.amountAtRisk)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-text-muted">
                        {claim.lastCheckedAt
                          ? new Date(claim.lastCheckedAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Pending check'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
