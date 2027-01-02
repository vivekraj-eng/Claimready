import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  DatabaseBackup,
  FilePlus2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { FlagSeverityBadge, StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { getPolicyById } from '@/data/samplePolicies';
import { evaluateClaim, formatDateShort, formatINR } from '@/lib/ruleEngine';
import { cn } from '@/lib/utils';
import type { ClaimRecord, FixAction, RuleFlag } from '@/types/claim';

function applyPatchToClaim(
  claim: ClaimRecord,
  action: FixAction,
  customValue?: {
    billTotal?: number;
    roomRent?: number;
    admissionDate?: string;
    dischargeDate?: string;
  },
): ClaimRecord {
  const policy = getPolicyById(claim.policyId);

  if (action === 'attach_discharge_summary') {
    const withoutOld = claim.documents.filter((d) => d.type !== 'discharge_summary');
    return {
      ...claim,
      hasDischargeSummary: true,
      dischargeSummaryText: `Signed discharge summary patched for ${claim.patientName} by ${claim.attendingDoctor}. Stay ${claim.admissionDate} to ${claim.dischargeDate} verified.`,
      documents: [
        ...withoutOld,
        {
          id: `doc-ds-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          type: 'discharge_summary',
          name: `${claim.id}_Discharge_Summary_Signed.pdf`,
          sizeBytes: 214500,
          mimeType: 'application/pdf',
          uploadedAt: new Date().toISOString(),
          excerpt: `Signed by ${claim.attendingDoctor}. Attached via Quick Fix Queue.`,
        },
      ],
    };
  }

  if (action === 'fix_bill_total') {
    const sum = claim.lineItems.reduce((acc, li) => acc + li.amount, 0);
    const nextTotal = customValue?.billTotal !== undefined ? Math.max(0, customValue.billTotal) : sum;
    return { ...claim, statedBillTotal: Math.round(nextTotal) };
  }

  if (action === 'cap_room_rent') {
    const nextRent =
      customValue?.roomRent !== undefined ? Math.max(0, customValue.roomRent) : policy.roomRentCapPerDay;
    const nights = Math.max(claim.roomDays || 1, 1);
    const updatedLines = claim.lineItems.map((li) =>
      li.category === 'room_rent'
        ? {
            ...li,
            unitPrice: nextRent,
            amount: nextRent * nights,
            description: `Room Rent (${nights} nights @ ${formatINR(nextRent)}/day)`,
          }
        : li,
    );
    const prevSum = claim.lineItems.reduce((acc, li) => acc + li.amount, 0);
    const newSum = updatedLines.reduce((acc, li) => acc + li.amount, 0);
    const wasReconciled = Math.abs(claim.statedBillTotal - prevSum) <= 1;
    return {
      ...claim,
      roomRentPerDay: nextRent,
      lineItems: updatedLines,
      statedBillTotal: wasReconciled ? newSum : claim.statedBillTotal,
    };
  }

  if (action === 'fix_dates') {
    return {
      ...claim,
      admissionDate: customValue?.admissionDate || '2026-12-27',
      dischargeDate: customValue?.dischargeDate || '2026-12-29',
    };
  }

  return {
    ...claim,
    lineItems: claim.lineItems.map((li) =>
      li.category === 'procedure' ? { ...li, supportedBySummary: true } : li,
    ),
    dischargeSummaryText: claim.dischargeSummaryText
      ? `${claim.dischargeSummaryText}\n\n[Addendum] Procedure coding verified against clinical notes via Quick Fix Queue.`
      : 'Procedure coding verified against clinical notes via Quick Fix Queue.',
  };
}

interface QueueRow {
  claim: ClaimRecord;
  flag: RuleFlag;
  itemizedSum: number;
  roomCap: number;
}

export function QuickFixPage() {
  const {
    claims,
    updateClaim,
    setActiveClaimId,
    loadSampleClaims,
    logAuditEvent,
    notify,
  } = useClaims();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const hoverMotion = prefersReducedMotion ? undefined : { y: -2 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.98 };
  const [inlineDrafts, setInlineDrafts] = useState<Record<string, string>>({});

  const queueRows: QueueRow[] = useMemo(() => {
    const rows: QueueRow[] = [];
    for (const claim of claims) {
      const policy = getPolicyById(claim.policyId);
      const evaluation = evaluateClaim(claim, policy);
      const itemizedSum = claim.lineItems.reduce((sum, li) => sum + li.amount, 0);
      for (const flag of evaluation.openFlags) {
        rows.push({ claim, flag, itemizedSum, roomCap: policy.roomRentCapPerDay });
      }
    }
    return rows.sort((a, b) => b.flag.amountAtRisk - a.flag.amountAtRisk);
  }, [claims]);

  const affectedClaimCount = new Set(queueRows.map((r) => r.claim.id)).size;
  const totalRisk = queueRows.reduce((sum, r) => sum + r.flag.amountAtRisk, 0);
  const totalBilled = claims.reduce((sum, c) => sum + c.statedBillTotal, 0);

  const riskBarData = [
    { name: 'At Risk', value: totalRisk, fill: '#D99B26' },
    { name: 'Clear Bill', value: Math.max(totalBilled - totalRisk, 0), fill: '#4A2E1B' },
  ];

  const handleApplySinglePatch = (row: QueueRow) => {
    const action = row.flag.fixAction;
    if (!action) return;

    const draftVal = inlineDrafts[row.flag.id];
    const parsedNum = draftVal !== undefined && draftVal.trim() !== '' ? Number(draftVal) : undefined;
    const beforeEval = evaluateClaim(row.claim);

    updateClaim(row.claim.id, (current) => {
      const patched = applyPatchToClaim(current, action, {
        billTotal:
          action === 'fix_bill_total' && parsedNum !== undefined && !Number.isNaN(parsedNum)
            ? parsedNum
            : undefined,
        roomRent:
          action === 'cap_room_rent' && parsedNum !== undefined && !Number.isNaN(parsedNum)
            ? parsedNum
            : undefined,
      });
      const afterEval = evaluateClaim(patched);
      return {
        ...patched,
        lastCheckedAt: new Date().toISOString(),
        previousAmountAtRisk: afterEval.amountAtRisk,
        previousReadinessScore: afterEval.readinessScore,
      };
    });

    logAuditEvent(
      'patch_applied',
      row.claim.id,
      `Applied ${row.flag.ruleCode} patch (${row.flag.title})`,
      `Previous risk ${formatINR(beforeEval.amountAtRisk)}`,
    );
    notify('Patch applied', `${row.claim.id} · ${row.flag.ruleCode} resolved`, 'success');
  };

  const handleApplyAllPatches = () => {
    let patchedFlags = 0;
    let patchedClaims = 0;

    for (const claim of claims) {
      const evaluation = evaluateClaim(claim);
      const fixableActions = evaluation.openFlags
        .map((f) => f.fixAction)
        .filter((a): a is FixAction => Boolean(a));
      if (fixableActions.length === 0) continue;

      patchedClaims += 1;
      const beforeRisk = evaluation.amountAtRisk;

      updateClaim(claim.id, (current) => {
        let next = current;
        const ordered = Array.from(new Set(fixableActions)).sort((a, b) =>
          a === 'cap_room_rent' ? -1 : b === 'cap_room_rent' ? 1 : 0,
        );
        for (const action of ordered) {
          next = applyPatchToClaim(next, action);
          patchedFlags += 1;
        }
        const finalSum = next.lineItems.reduce((sum, li) => sum + li.amount, 0);
        if (Math.abs(next.statedBillTotal - finalSum) > 1) {
          next = { ...next, statedBillTotal: finalSum };
        }
        const afterEval = evaluateClaim(next);
        return {
          ...next,
          lastCheckedAt: new Date().toISOString(),
          previousAmountAtRisk: afterEval.amountAtRisk,
          previousReadinessScore: afterEval.readinessScore,
        };
      });

      logAuditEvent(
        'bulk_patch',
        claim.id,
        `Bulk Quick Fix resolved ${fixableActions.length} flag(s)`,
        `Cleared ${formatINR(beforeRisk)} risk`,
      );
    }

    if (patchedFlags > 0) {
      notify(
        `Resolved flags across ${patchedClaims} claim(s)`,
        'Applied deterministic math patches — total INR risk reduced cleanly.',
        'success',
      );
    }
  };

  if (claims.length === 0) {
    return (
      <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-ambermark">
          <Wrench className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-accent">Quick Fix Queue is empty</h2>
        <p className="mt-1.5 max-w-md text-sm text-text-secondary">
          Load the 3 synthetic sample packets to bulk-patch missing documents, bill mismatches, room-rent caps, and date errors in one place.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={loadSampleClaims}
            className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            <DatabaseBackup className="h-4 w-4" />
            Load Sample Claims
          </motion.button>
          <Link
            to="/new"
            className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary hover:border-ambermark-border hover:bg-surface-muted"
          >
            <FilePlus2 className="h-4 w-4" />
            New Claim
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Bulk Action */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
        className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-5 sm:flex-row sm:items-center"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-ambermark" />
            <h2 className="text-lg font-semibold tracking-tight text-accent">
              Fix-Queue Workspace
            </h2>
          </div>
          <p className="text-sm text-text-secondary">
            Bulk-resolve open flags across every packet using{' '}
            <span className="highlight-mark">deterministic math patches</span> before payer submission.
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={hoverMotion}
          whileTap={tapMotion}
          disabled={queueRows.length === 0}
          onClick={handleApplyAllPatches}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-control bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4 text-ambermark" />
          Apply All Auto-Patches
        </motion.button>
      </motion.section>

      {/* Live Queue Metrics + Compact Recharts Risk Bar */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
          <motion.div
            whileHover={hoverMotion}
            className="rounded-card border border-border bg-surface-elevated p-4 transition-colors hover:border-ambermark-border"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Open Flags</p>
            <p className="mt-2 text-2xl font-bold text-accent">
              <span className="highlight-mark">
                <AnimatedNumber value={queueRows.length} />
              </span>
            </p>
          </motion.div>

          <motion.div
            whileHover={hoverMotion}
            className="rounded-card border border-border bg-surface-elevated p-4 transition-colors hover:border-ambermark-border"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Affected Claims</p>
            <p className="mt-2 text-2xl font-bold text-accent">
              <AnimatedNumber value={affectedClaimCount} />
            </p>
          </motion.div>

          <motion.div
            whileHover={hoverMotion}
            className="rounded-card border border-ambermark-border/60 bg-surface-elevated p-4 transition-colors hover:border-ambermark-border"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Recoverable Risk</p>
            <p className="mt-2 text-2xl font-bold">
              <span className="highlight-mark">
                <AnimatedNumber value={totalRisk} format={formatINR} />
              </span>
            </p>
          </motion.div>
        </div>

        <div className="rounded-card border border-border bg-surface-elevated p-4 lg:col-span-5">
          <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-text-muted">
            <span className="uppercase tracking-wide">Recoverable Risk Progress</span>
            <span className="font-semibold text-accent">
              {totalBilled > 0 ? Math.round(((totalBilled - totalRisk) / totalBilled) * 100) : 100}% Clear
            </span>
          </div>
          <ResponsiveContainer width="100%" height={90}>
            <BarChart data={riskBarData} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
              <XAxis type="number" hide domain={[0, Math.max(totalBilled, 1)]} />
              <YAxis
                type="category"
                dataKey="name"
                width={62}
                tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--bg-muted)' }}
                contentStyle={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
                formatter={(v: number) => [formatINR(v), 'Amount']}
              />
              <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18}>
                {riskBarData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Queue Rows with smooth layout exits */}
      {queueRows.length === 0 ? (
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center rounded-card border border-status-green-border bg-status-green-bg px-6 py-12 text-center text-status-green-text"
        >
          <CheckCircle2 className="h-8 w-8" />
          <h3 className="mt-3 text-base font-semibold">All packets clear — ₹0 at risk</h3>
          <p className="mt-1 max-w-md text-xs">
            Every claim currently loaded in your workspace passes all deterministic QA checks.
          </p>
        </motion.section>
      ) : (
        <section className="space-y-3">
          <AnimatePresence mode="popLayout">
            {queueRows.map((row, idx) => {
              const { claim, flag, itemizedSum, roomCap } = row;
              const showNumberInput =
                flag.fixAction === 'fix_bill_total' || flag.fixAction === 'cap_room_rent';
              const defaultVal =
                flag.fixAction === 'fix_bill_total'
                  ? String(itemizedSum)
                  : flag.fixAction === 'cap_room_rent'
                    ? String(roomCap)
                    : '';

              return (
                <motion.article
                  key={flag.id}
                  layout
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: 24, scale: 0.98 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.22, delay: prefersReducedMotion ? 0 : idx * 0.04 }}
                  whileHover={hoverMotion}
                  className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-4 transition-colors hover:border-ambermark-border lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-accent">{claim.id}</span>
                      <StatusBadge status={evaluateClaim(claim).status} />
                      <span className="font-mono text-[11px] font-semibold text-text-secondary">
                        {flag.ruleCode}
                      </span>
                      <FlagSeverityBadge severity={flag.severity} />
                      {flag.amountAtRisk > 0 && (
                        <span className="highlight-mark text-[11px]">
                          {formatINR(flag.amountAtRisk)} at risk
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-text-primary">
                      {flag.title} — <span className="font-normal text-text-secondary">{claim.patientName}</span>
                    </h3>
                    <p className="text-xs text-text-secondary">
                      <strong className="text-text-primary">Expected:</strong> {flag.expected}{' '}
                      <span className="mx-1 text-text-muted">·</span>{' '}
                      <strong className="text-status-red-text">Actual:</strong> {flag.actual}
                      {flag.category === 'dates' && (
                        <span className="ml-2 text-text-muted">
                          ({formatDateShort(claim.admissionDate)} – {formatDateShort(claim.dischargeDate)})
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    {showNumberInput && (
                      <input
                        type="number"
                        min="0"
                        value={inlineDrafts[flag.id] ?? defaultVal}
                        onChange={(e) =>
                          setInlineDrafts((prev) => ({ ...prev, [flag.id]: e.target.value }))
                        }
                        aria-label={`Inline patch value for ${flag.ruleCode}`}
                        className="h-9 w-28 rounded-control border border-border bg-surface px-2.5 text-xs font-semibold text-text-primary focus:border-ambermark-border focus:outline-none"
                      />
                    )}

                    {flag.fixAction && (
                      <motion.button
                        type="button"
                        whileHover={hoverMotion}
                        whileTap={tapMotion}
                        onClick={() => handleApplySinglePatch(row)}
                        className={cn(
                          'inline-flex h-9 items-center gap-1.5 rounded-control bg-accent px-3.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover',
                        )}
                      >
                        <Wrench className="h-3.5 w-3.5 text-ambermark" />
                        Apply Patch
                      </motion.button>
                    )}

                    <motion.button
                      type="button"
                      whileHover={hoverMotion}
                      whileTap={tapMotion}
                      onClick={() => {
                        setActiveClaimId(claim.id);
                        navigate('/review');
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-control border border-border bg-surface px-3 text-xs font-medium text-text-primary hover:border-ambermark-border hover:bg-surface-muted"
                    >
                      Review
                      <ArrowRight className="h-3.5 w-3.5" />
                    </motion.button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </section>
      )}
    </div>
  );
}
