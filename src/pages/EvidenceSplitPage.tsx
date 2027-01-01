import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Columns2,
  DatabaseBackup,
  FilePlus2,
  FileText,
  Receipt,
} from 'lucide-react';
import { FlagSeverityBadge, StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { getPolicyById } from '@/data/samplePolicies';
import { evaluateClaim, formatDateShort, formatINR } from '@/lib/ruleEngine';
import { cn } from '@/lib/utils';

export function EvidenceSplitPage() {
  const { claims, activeClaimId, setActiveClaimId, loadSampleClaims } = useClaims();
  const prefersReducedMotion = useReducedMotion();

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  const activeClaim = useMemo(
    () => claims.find((c) => c.id === activeClaimId) ?? claims[0] ?? null,
    [claims, activeClaimId],
  );
  const policy = useMemo(
    () => (activeClaim ? getPolicyById(activeClaim.policyId) : null),
    [activeClaim],
  );
  const evaluation = useMemo(
    () => (activeClaim && policy ? evaluateClaim(activeClaim, policy) : null),
    [activeClaim, policy],
  );

  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [selectedClauseCode, setSelectedClauseCode] = useState<string | null>(null);

  useEffect(() => {
    setSelectedLineId(null);
    setSelectedClauseCode(evaluation?.openFlags[0]?.clauseRef ?? null);
  }, [activeClaim?.id]);

  if (!activeClaim || !policy || !evaluation) {
    return (
      <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
          <Columns2 className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-text-primary">
          Evidence Split Inspector is empty
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-text-secondary">
          Load the 3 synthetic sample packets to inspect itemized charges side-by-side against exact policy clauses and discrepancy diffs.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={loadSampleClaims}
            className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
          >
            <DatabaseBackup className="h-4 w-4" />
            Load Sample Claims
          </motion.button>
          <Link
            to="/new"
            className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary hover:bg-surface-muted"
          >
            <FilePlus2 className="h-4 w-4" />
            New Claim
          </Link>
        </div>
      </section>
    );
  }

  const itemizedSum = activeClaim.lineItems.reduce((sum, li) => sum + li.amount, 0);
  const billVariance = activeClaim.statedBillTotal - itemizedSum;

  const mapLineToClause = (category: string): string => {
    if (category === 'room_rent') return 'Clause 4.2';
    if (category === 'procedure') return 'Clause 6.3';
    return 'Clause 5.1';
  };

  return (
    <div className="space-y-5">
      {/* Header selector */}
      <section className="flex flex-col justify-between gap-3 rounded-card border border-border bg-surface-elevated p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <Columns2 className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-text-primary">
            Side-by-Side Evidence &amp; Clause Inspector
          </h2>
          <select
            value={activeClaim.id}
            onChange={(e) => setActiveClaimId(e.target.value)}
            aria-label="Select claim for evidence split"
            className="h-8 rounded-control border border-border bg-surface px-2.5 text-xs font-medium text-text-primary focus:border-accent focus:outline-none"
          >
            {claims.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} — {c.patientName}
              </option>
            ))}
          </select>
          <StatusBadge status={evaluation.status} />
        </div>
        <span className="text-xs text-text-muted">
          Click any line item to sync its matching clause
        </span>
      </section>

      {/* Discrepancy Diff Strip */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-card border border-border bg-surface-elevated p-4 text-xs">
          <p className="font-semibold uppercase tracking-wide text-text-muted">Header vs. Itemized</p>
          <p className="mt-1.5 text-sm font-bold text-text-primary">
            {formatINR(activeClaim.statedBillTotal)} vs. {formatINR(itemizedSum)}
          </p>
          <p
            className={cn(
              'mt-1 font-medium',
              Math.abs(billVariance) > 1 ? 'text-status-red-text' : 'text-status-green-text',
            )}
          >
            {Math.abs(billVariance) > 1 ? `Variance: ${formatINR(Math.abs(billVariance))}` : 'Exact match'}
          </p>
        </div>

        <div className="rounded-card border border-border bg-surface-elevated p-4 text-xs">
          <p className="font-semibold uppercase tracking-wide text-text-muted">Room Rent vs. Cap</p>
          <p className="mt-1.5 text-sm font-bold text-text-primary">
            {formatINR(activeClaim.roomRentPerDay)}/day vs. {formatINR(policy.roomRentCapPerDay)}/day
          </p>
          <p
            className={cn(
              'mt-1 font-medium',
              activeClaim.roomRentPerDay > policy.roomRentCapPerDay
                ? 'text-status-red-text'
                : 'text-status-green-text',
            )}
          >
            {activeClaim.roomRentPerDay > policy.roomRentCapPerDay
              ? `Overage: +${formatINR(activeClaim.roomRentPerDay - policy.roomRentCapPerDay)}/day`
              : 'Within Clause 4.2 limit'}
          </p>
        </div>

        <div className="rounded-card border border-border bg-surface-elevated p-4 text-xs">
          <p className="font-semibold uppercase tracking-wide text-text-muted">Encounter Dates vs. Term</p>
          <p className="mt-1.5 text-sm font-bold text-text-primary">
            {formatDateShort(activeClaim.admissionDate)} – {formatDateShort(activeClaim.dischargeDate)}
          </p>
          <p className="mt-1 text-text-secondary">
            Term: {formatDateShort(policy.policyWindowStart)} – {formatDateShort(policy.policyWindowEnd)}
          </p>
        </div>
      </section>

      {/* Dual Synchronized Inspector Panes */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Claim Document & Line Items */}
        <section className="space-y-4 rounded-card border border-border bg-surface-elevated p-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">Claim Line Items &amp; Docs</h3>
            </div>
            <span className="text-xs text-text-muted">{activeClaim.documents.length} attached doc(s)</span>
          </div>

          <ul className="space-y-2">
            {activeClaim.lineItems.map((item) => {
              const linkedClause = mapLineToClause(item.category);
              const isRoomOver =
                item.category === 'room_rent' && activeClaim.roomRentPerDay > policy.roomRentCapPerDay;
              const isUnsupported = item.category === 'procedure' && !item.supportedBySummary;
              const highlighted = selectedLineId === item.id || selectedClauseCode === linkedClause;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLineId(item.id);
                      setSelectedClauseCode(linkedClause);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-control border p-3 text-left text-xs transition-colors',
                      highlighted
                        ? 'border-accent bg-accent-soft'
                        : isRoomOver
                          ? 'border-status-red-border bg-status-red-bg'
                          : isUnsupported
                            ? 'border-status-amber-border bg-status-amber-bg'
                            : 'border-border bg-surface hover:bg-surface-muted/60',
                    )}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-text-primary">{item.code}</span>
                        <span className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-text-secondary">
                          {linkedClause}
                        </span>
                      </div>
                      <p className="font-medium text-text-primary">{item.description}</p>
                      {(isRoomOver || isUnsupported) && (
                        <p className="flex items-center gap-1 text-[11px] font-medium text-status-red-text">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          {isRoomOver
                            ? `Billed above ${formatINR(policy.roomRentCapPerDay)}/day cap`
                            : 'Not corroborated in discharge summary'}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-bold text-text-primary">
                      {formatINR(item.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
              Attached Evidence Packet
            </p>
            <div className="space-y-1.5">
              {activeClaim.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-start gap-2 rounded-control border border-border bg-surface px-3 py-2 text-xs"
                >
                  <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-text-primary">{doc.name}</p>
                    {doc.excerpt && <p className="text-[11px] text-text-muted">{doc.excerpt}</p>}
                  </div>
                </div>
              ))}
              {!activeClaim.hasDischargeSummary && (
                <div className="flex items-center gap-2 rounded-control border border-status-red-border bg-status-red-bg px-3 py-2 text-xs font-medium text-status-red-text">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Missing mandatory Discharge Summary (Clause 2.1)
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: Policy Clauses & Discrepancy Diffs */}
        <section className="space-y-4 rounded-card border border-border bg-surface-elevated p-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">
                Policy Clauses &amp; Discrepancy Diff
              </h3>
            </div>
            <span className="text-xs text-text-muted">{policy.planName}</span>
          </div>

          <div className="space-y-2.5">
            {policy.clauses.map((clause) => {
              const linkedFlags = evaluation.openFlags.filter((f) => f.clauseRef === clause.code);
              const isSelected = selectedClauseCode === clause.code;

              return (
                <button
                  key={clause.id}
                  type="button"
                  onClick={() => setSelectedClauseCode(clause.code)}
                  className={cn(
                    'w-full rounded-control border p-3.5 text-left text-xs transition-colors',
                    isSelected
                      ? 'border-accent bg-accent-soft'
                      : linkedFlags.length > 0
                        ? 'border-status-amber-border bg-status-amber-bg'
                        : 'border-border bg-surface hover:bg-surface-muted/50',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-text-primary">{clause.code}</span>
                    {linkedFlags.length > 0 ? (
                      <FlagSeverityBadge severity={linkedFlags[0].severity} />
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-status-green-border bg-status-green-bg px-2 py-0.5 text-[10px] font-semibold text-status-green-text">
                        <CheckCircle2 className="h-3 w-3" /> Clear
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 leading-relaxed text-text-primary">{clause.quote}</p>

                  {linkedFlags.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-border pt-2.5 sm:grid-cols-2">
                      <div className="rounded border border-border bg-surface-elevated p-2">
                        <span className="text-[10px] font-semibold uppercase text-text-muted">Expected</span>
                        <p className="mt-0.5 font-medium text-text-primary">{linkedFlags[0].expected}</p>
                      </div>
                      <div className="rounded border border-status-red-border bg-status-red-bg p-2 text-status-red-text">
                        <span className="text-[10px] font-semibold uppercase opacity-80">Actual</span>
                        <p className="mt-0.5 font-semibold">{linkedFlags[0].actual}</p>
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
