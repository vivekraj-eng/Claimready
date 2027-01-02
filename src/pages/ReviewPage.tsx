import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  CreditCard,
  DatabaseBackup,
  FilePlus2,
  FileText,
  Receipt,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  Upload,
  X,
} from 'lucide-react';
import { AgentPipelineTimeline } from '@/components/AgentPipelineTimeline';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { ReadinessRing } from '@/components/ReadinessRing';
import { FlagSeverityBadge, StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { getPolicyById } from '@/data/samplePolicies';
import {
  PIPELINE_STAGE_META,
  runClaimPipeline,
  type PipelineRunResult,
  type PipelineStageKey,
  type StageExecutionState,
} from '@/lib/aiPipeline';
import { buildClarificationNote, evaluateClaim, formatDateShort, formatINR } from '@/lib/ruleEngine';
import { cn, formatBytes } from '@/lib/utils';
import type { ClaimRecord, DocType, RuleFlag } from '@/types/claim';

const DOC_TABS: { key: DocType; label: string; Icon: typeof CreditCard }[] = [
  { key: 'id_card', label: 'ID Card', Icon: CreditCard },
  { key: 'discharge_summary', label: 'Discharge Summary', Icon: FileText },
  { key: 'itemized_bill', label: 'Itemized Bill', Icon: Receipt },
  { key: 'policy_clauses', label: 'Policy Clauses', Icon: BookOpen },
];

const INITIAL_STAGE_STATES: Record<PipelineStageKey, StageExecutionState> = {
  intake: 'pending',
  extraction: 'pending',
  policy: 'pending',
  consistency: 'pending',
  fix: 'pending',
};

export function ReviewPage() {
  const {
    claims,
    mode,
    activeClaimId,
    setActiveClaimId,
    updateClaim,
    recheckClaim,
    lastDelta,
    clearLastDelta,
    loadSampleClaims,
    notify,
  } = useClaims();

  const prefersReducedMotion = useReducedMotion();
  const hoverMotion = prefersReducedMotion ? undefined : { y: -2 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.98 };

  const [activeDocTab, setActiveDocTab] = useState<DocType>('itemized_bill');
  const [selectedFlagId, setSelectedFlagId] = useState<string | null>(null);
  const [expandedFlagId, setExpandedFlagId] = useState<string | null>(null);
  const [copiedNote, setCopiedNote] = useState(false);
  const [searchParams] = useSearchParams();
  const focusParam = searchParams.get('focus');
  const evidenceSectionRef = useRef<HTMLElement>(null);
  const fixesSectionRef = useRef<HTMLElement>(null);

  // Live 5-stage AI / rule-engine pipeline state
  const [stageStates, setStageStates] = useState<Record<PipelineStageKey, StageExecutionState>>(INITIAL_STAGE_STATES);
  const [pipelineResult, setPipelineResult] = useState<PipelineRunResult | null>(null);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const pipelineRunIdRef = useRef(0);

  // Inline edit draft states
  const [billTotalDraft, setBillTotalDraft] = useState('');
  const [roomRentDraft, setRoomRentDraft] = useState('');
  const [admDateDraft, setAdmDateDraft] = useState('');
  const [disDateDraft, setDisDateDraft] = useState('');
  const dsFileInputRef = useRef<HTMLInputElement>(null);

  const activeClaim: ClaimRecord | null = useMemo(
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

  // Keep inline drafts synced when active claim changes
  useEffect(() => {
    if (!activeClaim) return;
    setBillTotalDraft(String(activeClaim.statedBillTotal));
    setRoomRentDraft(String(activeClaim.roomRentPerDay));
    setAdmDateDraft(activeClaim.admissionDate);
    setDisDateDraft(activeClaim.dischargeDate);
    setSelectedFlagId(null);
    setExpandedFlagId(null);
    pipelineRunIdRef.current += 1;
    setPipelineRunning(false);
    setPipelineResult(null);
    setStageStates(INITIAL_STAGE_STATES);
  }, [activeClaim?.id, activeClaim?.statedBillTotal, activeClaim?.roomRentPerDay, activeClaim?.admissionDate, activeClaim?.dischargeDate]);

  // Honor top-bar desk utility pills (?focus=fixes | ?focus=evidence)
  useEffect(() => {
    if (!activeClaim || !evaluation || !focusParam) return;
    if (focusParam === 'fixes') {
      const firstOpen = evaluation.openFlags[0];
      if (firstOpen) {
        setSelectedFlagId(firstOpen.id);
        setExpandedFlagId(firstOpen.id);
      }
      fixesSectionRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    } else if (focusParam === 'evidence') {
      const firstOpen = evaluation.openFlags[0];
      if (firstOpen) {
        setSelectedFlagId(firstOpen.id);
        setActiveDocTab(firstOpen.sourceDoc);
      }
      evidenceSectionRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }, [focusParam, activeClaim?.id]);

  const handleRunPipeline = useCallback(async () => {
    if (!activeClaim || !policy) return;
    const runId = pipelineRunIdRef.current + 1;
    pipelineRunIdRef.current = runId;

    setPipelineRunning(true);
    setPipelineResult(null);
    setStageStates({
      intake: 'running',
      extraction: 'pending',
      policy: 'pending',
      consistency: 'pending',
      fix: 'pending',
    });

    const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
    const pipelinePromise = runClaimPipeline(activeClaim, policy, mode);

    // Animate progress through the first 4 stages cleanly while waiting
    for (let i = 0; i < PIPELINE_STAGE_META.length - 1; i += 1) {
      await delay(prefersReducedMotion ? 20 : 180);
      if (pipelineRunIdRef.current !== runId) return;
      const doneKey = PIPELINE_STAGE_META[i].key;
      const nextKey = PIPELINE_STAGE_META[i + 1].key;
      setStageStates((prev) => ({
        ...prev,
        [doneKey]: mode === 'demo' ? 'fallback' : 'running',
        [nextKey]: 'running',
      }));
    }

    const result = await pipelinePromise;
    if (pipelineRunIdRef.current !== runId) return;

    const finalState: StageExecutionState = result.fallbackActive ? 'fallback' : 'done';
    setStageStates({
      intake: finalState,
      extraction: finalState,
      policy: finalState,
      consistency: finalState,
      fix: finalState,
    });
    setPipelineResult(result);
    setPipelineRunning(false);

    if (result.fallbackActive) {
      notify(
        'Demo Mode — Fallback Active',
        result.fallbackReason ?? 'Deterministic rule engine completed all 5 stages offline.',
        'warning',
      );
    } else {
      notify(
        'AI Pipeline Complete',
        '5 stages validated with Zod and anchored to deterministic rule-engine math.',
        'success',
      );
    }
  }, [activeClaim, policy, mode, prefersReducedMotion, notify]);

  // Snapshot before-fix risk for live delta banner
  const handleRecheck = useCallback(() => {
    if (!activeClaim || !evaluation) return;
    recheckClaim(activeClaim.id);
  }, [activeClaim, evaluation, recheckClaim]);

  // Keyboard shortcut: `R` to Re-check (ignores focused inputs)
  useEffect(() => {
    if (!activeClaim) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        handleRecheck();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeClaim, handleRecheck]);

  if (!activeClaim || !policy || !evaluation) {
    return (
      <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
          <ClipboardCheck className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-text-primary">
          No claim loaded for review
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-text-secondary">
          Load the 3 synthetic sample packets (<strong>CLM-1041</strong>, <strong>CLM-1042</strong>, <strong>CLM-1043</strong>) or create a custom draft to inspect flags and run live re-checks.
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
    );
  }

  const selectedFlag: RuleFlag | null =
    evaluation.flags.find((f) => f.id === selectedFlagId) ?? null;

  const itemizedSum = activeClaim.lineItems.reduce((sum, li) => sum + li.amount, 0);
  const deltaForCurrentClaim = lastDelta && lastDelta.claimId === activeClaim.id ? lastDelta : null;

  const handleSelectFlag = (flag: RuleFlag) => {
    setSelectedFlagId(flag.id);
    setExpandedFlagId((prev) => (prev === flag.id ? null : flag.id));
    setActiveDocTab(flag.sourceDoc);
  };

  const handleCopyClarificationNote = async () => {
    const note = buildClarificationNote(activeClaim, evaluation);
    try {
      await navigator.clipboard.writeText(note);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = note;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedNote(true);
    notify(
      'Clarification note copied',
      `Cited ${evaluation.openFlags.length} open rule code(s) and ${formatINR(evaluation.amountAtRisk)} at risk.`,
      'success',
    );
    window.setTimeout(() => setCopiedNote(false), 2200);
  };

  // Inline fix handlers — each updates the claim and preserves pre-fix snapshot for live delta banner
  const snapshotAndUpdate = (updater: (claim: ClaimRecord) => ClaimRecord, toastTitle: string, toastDesc: string) => {
    const before = evaluateClaim(activeClaim, policy);
    updateClaim(activeClaim.id, (current) => ({
      ...updater(current),
      previousAmountAtRisk:
        current.previousAmountAtRisk !== undefined ? current.previousAmountAtRisk : before.amountAtRisk,
      previousReadinessScore:
        current.previousReadinessScore !== undefined ? current.previousReadinessScore : before.readinessScore,
    }));
    notify(toastTitle, toastDesc, 'success');
  };

  const handleAttachSyntheticSummary = (file?: File) => {
    if (file) {
      const validExt = ['.pdf', '.jpg', '.jpeg', '.png', '.txt'].some((ext) =>
        file.name.toLowerCase().endsWith(ext),
      );
      if (!validExt || file.size > 5 * 1024 * 1024) {
        notify('Invalid file', 'Upload PDF, JPG, PNG, or TXT up to 5 MB.', 'warning');
        return;
      }
    }
    snapshotAndUpdate(
      (c) => {
        const docName = file ? file.name : `${c.id}_Discharge_Summary_Signed.pdf`;
        const withoutOld = c.documents.filter((d) => d.type !== 'discharge_summary');
        return {
          ...c,
          hasDischargeSummary: true,
          dischargeSummaryText: file
            ? `Attached file "${file.name}" (${formatBytes(file.size)}) verified for pre-submission completeness.`
            : `Signed discharge summary attached by ${c.attendingDoctor}. Stay ${c.admissionDate} to ${c.dischargeDate} confirmed with clinical findings matching itemized charges.`,
          documents: [
            ...withoutOld,
            {
              id: `doc-ds-${Date.now()}`,
              type: 'discharge_summary',
              name: docName,
              sizeBytes: file ? file.size : 214500,
              mimeType: file ? file.type || 'application/pdf' : 'application/pdf',
              uploadedAt: new Date().toISOString(),
              excerpt: file
                ? `Uploaded ${file.name} (${formatBytes(file.size)})`
                : `Signed by ${c.attendingDoctor}. Clinical note complete.`,
            },
          ],
        };
      },
      'Discharge summary attached',
      'Press Re-check (R) to refresh your Readiness Score.',
    );
  };

  const handleApplyBillTotal = (targetTotal?: number) => {
    const nextVal = targetTotal ?? Math.round(Number(billTotalDraft));
    if (Number.isNaN(nextVal) || nextVal < 0) return;
    snapshotAndUpdate(
      (c) => ({ ...c, statedBillTotal: nextVal }),
      'Bill total updated',
      `Set header bill total to ${formatINR(nextVal)}. Press R to re-check.`,
    );
  };

  const handleApplyRoomCap = (capValue?: number) => {
    const nextRent = capValue ?? Math.round(Number(roomRentDraft));
    if (Number.isNaN(nextRent) || nextRent < 0) return;
    snapshotAndUpdate(
      (c) => {
        const nights = Math.max(c.roomDays || 1, 1);
        const updatedLines = c.lineItems.map((li) =>
          li.category === 'room_rent'
            ? {
                ...li,
                unitPrice: nextRent,
                amount: nextRent * nights,
                description: `Room Rent (${nights} nights @ ${formatINR(nextRent)}/day)`,
              }
            : li,
        );
        const prevSum = c.lineItems.reduce((sum, li) => sum + li.amount, 0);
        const newSum = updatedLines.reduce((sum, li) => sum + li.amount, 0);
        const wasReconciled = Math.abs(c.statedBillTotal - prevSum) <= 1;
        return {
          ...c,
          roomRentPerDay: nextRent,
          lineItems: updatedLines,
          statedBillTotal: wasReconciled ? newSum : c.statedBillTotal,
        };
      },
      'Room rent updated',
      `Claimable rent set to ${formatINR(nextRent)}/day. Press R to re-check.`,
    );
  };

  const handleApplyDates = (presetValid = false) => {
    const nextAdm = presetValid ? policy.policyWindowStart : admDateDraft;
    const nextDis = presetValid ? policy.policyWindowStart : disDateDraft;
    const safeAdm = presetValid ? '2026-12-27' : nextAdm;
    const safeDis = presetValid ? '2026-12-29' : nextDis;
    snapshotAndUpdate(
      (c) => ({
        ...c,
        admissionDate: safeAdm,
        dischargeDate: safeDis,
      }),
      'Encounter dates updated',
      `${formatDateShort(safeAdm)} – ${formatDateShort(safeDis)}. Press R to re-check.`,
    );
  };

  const handleConfirmProcedureSupported = () => {
    snapshotAndUpdate(
      (c) => ({
        ...c,
        lineItems: c.lineItems.map((li) =>
          li.category === 'procedure' ? { ...li, supportedBySummary: true } : li,
        ),
        dischargeSummaryText: c.dischargeSummaryText
          ? `${c.dischargeSummaryText}\n\n[Addendum] Attending physician confirmed billed procedure codes match clinical record.`
          : 'Attending physician confirmed billed procedure codes match clinical record.',
      }),
      'Procedure documentation confirmed',
      'Press Re-check (R) to update the Readiness Score.',
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Claim Selector & Keyboard Hint Bar */}
      <section className="flex flex-col justify-between gap-3 rounded-card border border-border bg-surface-elevated p-3.5 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="active-claim-select" className="text-xs font-semibold uppercase tracking-wide text-text-muted">
            Active Claim
          </label>
          <select
            id="active-claim-select"
            value={activeClaim.id}
            onChange={(e) => setActiveClaimId(e.target.value)}
            className="h-9 rounded-control border border-border bg-surface px-3 text-sm font-medium text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            {claims.map((claim) => (
              <option key={claim.id} value={claim.id}>
                {claim.id} — {claim.patientName}
              </option>
            ))}
          </select>
          <StatusBadge status={evaluation.status} />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
          <span className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-2 py-1">
            <kbd className="font-mono font-semibold text-text-primary">R</kbd> Re-check
          </span>
          <span className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-2 py-1">
            <kbd className="font-mono font-semibold text-text-primary">Ctrl+K</kbd> Search
          </span>
        </div>
      </section>

      {/* Live Re-check Delta Banner */}
      <AnimatePresence>
        {deltaForCurrentClaim && deltaForCurrentClaim.prevRisk !== deltaForCurrentClaim.nextRisk && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={cn(
              'flex flex-wrap items-center justify-between gap-3 rounded-card border px-4 py-3 text-sm',
              deltaForCurrentClaim.nextRisk < deltaForCurrentClaim.prevRisk
                ? 'border-status-green-border bg-status-green-bg text-status-green-text'
                : 'border-status-amber-border bg-status-amber-bg text-status-amber-text',
            )}
          >
            <div className="flex items-center gap-2.5 font-medium">
              <TrendingDown className="h-4 w-4 shrink-0" />
              <span>
                <strong>
                  Amount at Risk {deltaForCurrentClaim.nextRisk < deltaForCurrentClaim.prevRisk ? 'dropped' : 'changed'} from{' '}
                  {formatINR(deltaForCurrentClaim.prevRisk)} to {formatINR(deltaForCurrentClaim.nextRisk)}
                </strong>{' '}
                · Readiness {deltaForCurrentClaim.prevScore}% → {deltaForCurrentClaim.nextScore}%
              </span>
            </div>
            <button
              type="button"
              onClick={clearLastDelta}
              aria-label="Dismiss delta banner"
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Split-Screen Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT PANEL: Tabbed Document & Evidence Viewer */}
        <section
          ref={evidenceSectionRef}
          className={cn(
            'flex flex-col overflow-hidden rounded-card border bg-surface-elevated transition-colors lg:col-span-6',
            focusParam === 'evidence' ? 'border-accent' : 'border-border',
          )}
        >
          {/* Document Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-border bg-surface px-3 pt-2.5">
            {DOC_TABS.map(({ key, label, Icon }) => {
              const active = activeDocTab === key;
              const docHasFlag = evaluation.openFlags.some((f) => f.sourceDoc === key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveDocTab(key)}
                  className={cn(
                    'relative inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1 text-xs font-medium transition-colors',
                    active
                      ? 'border-accent text-accent'
                      : 'border-transparent text-text-secondary hover:text-text-primary',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                  {docHasFlag && (
                    <span
                      aria-label="Flagged document"
                      className="h-1.5 w-1.5 rounded-full bg-status-red-text"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Evidence highlight banner if a flag points to this tab */}
          {selectedFlag && selectedFlag.sourceDoc === activeDocTab && (
            <div className="flex items-start gap-2.5 border-b border-status-amber-border bg-status-amber-bg px-4 py-2.5 text-xs text-status-amber-text">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div>
                <span className="font-semibold">
                  [{selectedFlag.ruleCode}] Highlighted Evidence:
                </span>{' '}
                {selectedFlag.evidence}
              </div>
            </div>
          )}

          {/* Document content */}
          <div className="flex-1 p-5">
            {activeDocTab === 'id_card' && (
              <div className="space-y-4">
                <div className="rounded-card border border-border bg-surface p-5">
                  <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                        Synthetic Insurance ID Card
                      </p>
                      <h3 className="mt-0.5 text-base font-semibold text-text-primary">
                        {activeClaim.payerName}
                      </h3>
                      <p className="text-xs text-text-muted">{activeClaim.planName}</p>
                    </div>
                    <span className="rounded-control border border-border bg-surface-muted px-2.5 py-1 font-mono text-xs font-bold text-text-primary">
                      {activeClaim.policyNumber}
                    </span>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-text-muted">Member Name</dt>
                      <dd className="mt-0.5 font-semibold text-text-primary">{activeClaim.patientName}</dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Patient ID</dt>
                      <dd className="mt-0.5 font-mono text-text-primary">{activeClaim.patientId}</dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Policy Window</dt>
                      <dd className="mt-0.5 font-medium text-text-primary">
                        {formatDateShort(policy.policyWindowStart)} – {formatDateShort(policy.policyWindowEnd)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Room Rent Cap</dt>
                      <dd className="mt-0.5 font-semibold text-text-primary">
                        {formatINR(policy.roomRentCapPerDay)}/day
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Sum Insured Limit</dt>
                      <dd className="mt-0.5 font-semibold text-text-primary">
                        {formatINR(policy.maxClaimLimit)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Hospital Ward</dt>
                      <dd className="mt-0.5 font-medium text-text-primary">{activeClaim.hospitalWard}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}

            {activeDocTab === 'discharge_summary' && (
              <div className="space-y-4">
                {!activeClaim.hasDischargeSummary ? (
                  <div className="space-y-3 rounded-card border border-status-red-border bg-status-red-bg p-5 text-status-red-text">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                      <div>
                        <h3 className="text-sm font-semibold">Discharge Summary Missing (DOC-001)</h3>
                        <p className="mt-1 text-xs leading-relaxed">
                          Payer rules under <strong>Clause 2.1</strong> require a signed discharge summary prior to pre-submission sign-off.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        ref={dsFileInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.txt"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleAttachSyntheticSummary(file);
                          e.target.value = '';
                        }}
                      />
                      <motion.button
                        type="button"
                        whileHover={hoverMotion}
                        whileTap={tapMotion}
                        onClick={() => dsFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-control border border-status-red-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Upload Summary File
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={hoverMotion}
                        whileTap={tapMotion}
                        onClick={() => handleAttachSyntheticSummary()}
                        className="inline-flex items-center gap-1.5 rounded-control bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground hover:bg-accent-hover"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Attach Signed Sample Summary
                      </motion.button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-card border border-border bg-surface p-5">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                          Discharge Summary Record
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-text-primary">
                          {activeClaim.attendingDoctor}
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-status-green-border bg-status-green-bg px-2.5 py-0.5 text-[11px] font-medium text-status-green-text">
                        <CheckCircle2 className="h-3 w-3" /> Attached
                      </span>
                    </div>
                    <div
                      className={cn(
                        'grid grid-cols-2 gap-3 rounded-control border p-3 text-xs',
                        evaluation.openFlags.some((f) => f.category === 'dates')
                          ? 'border-status-amber-border bg-status-amber-bg text-status-amber-text'
                          : 'border-border bg-surface-muted text-text-primary',
                      )}
                    >
                      <div>
                        <span className="block text-[11px] opacity-80">Admission Date</span>
                        <span className="font-semibold">{formatDateShort(activeClaim.admissionDate)}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] opacity-80">Discharge Date</span>
                        <span className="font-semibold">{formatDateShort(activeClaim.dischargeDate)}</span>
                      </div>
                    </div>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-text-secondary">
                      {activeClaim.dischargeSummaryText || activeClaim.diagnosisSummary}
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeDocTab === 'itemized_bill' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-text-secondary">
                    Stated Total:{' '}
                    <strong
                      className={cn(
                        'text-text-primary',
                        Math.abs(activeClaim.statedBillTotal - itemizedSum) > 1 && 'text-status-red-text',
                      )}
                    >
                      {formatINR(activeClaim.statedBillTotal)}
                    </strong>
                  </span>
                  <span className="text-text-secondary">
                    Itemized Sum: <strong className="text-text-primary">{formatINR(itemizedSum)}</strong>
                  </span>
                </div>

                <div className="overflow-hidden rounded-control border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-surface-muted text-text-muted">
                      <tr>
                        <th className="px-3 py-2 font-medium">Code</th>
                        <th className="px-3 py-2 font-medium">Description</th>
                        <th className="px-3 py-2 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-surface">
                      {activeClaim.lineItems.map((item) => {
                        const roomFlagged =
                          item.category === 'room_rent' && activeClaim.roomRentPerDay > policy.roomRentCapPerDay;
                        const procFlagged = item.category === 'procedure' && !item.supportedBySummary;
                        return (
                          <tr
                            key={item.id}
                            className={cn(
                              roomFlagged && 'bg-status-red-bg text-status-red-text',
                              !roomFlagged && procFlagged && 'bg-status-amber-bg text-status-amber-text',
                            )}
                          >
                            <td className="px-3 py-2.5 font-mono font-medium">{item.code}</td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-text-primary">{item.description}</div>
                              {roomFlagged && (
                                <span className="text-[11px] font-medium text-status-red-text">
                                  Exceeds cap ({formatINR(policy.roomRentCapPerDay)}/day)
                                </span>
                              )}
                              {procFlagged && (
                                <span className="text-[11px] font-medium text-status-amber-text">
                                  Not cited in discharge summary (Clause 6.3)
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-text-primary">
                              {formatINR(item.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {Math.abs(activeClaim.statedBillTotal - itemizedSum) > 1 && (
                  <div className="rounded-control border border-status-red-border bg-status-red-bg px-3 py-2 text-xs font-medium text-status-red-text">
                    Mismatch detected: Stated header ({formatINR(activeClaim.statedBillTotal)}) differs from sum ({formatINR(itemizedSum)}) by {formatINR(Math.abs(activeClaim.statedBillTotal - itemizedSum))}.
                  </div>
                )}
              </div>
            )}

            {activeDocTab === 'policy_clauses' && (
              <div className="space-y-3">
                <p className="text-xs text-text-muted">
                  Active rulebook: <strong className="text-text-primary">{policy.payerName} — {policy.planName}</strong>
                </p>
                {policy.clauses.map((clause) => {
                  const isHighlighted =
                    selectedFlag?.clauseRef === clause.code ||
                    evaluation.openFlags.some((f) => f.clauseRef === clause.code);
                  return (
                    <div
                      key={clause.id}
                      className={cn(
                        'rounded-control border p-3.5 text-xs transition-colors',
                        selectedFlag?.clauseRef === clause.code
                          ? 'border-status-amber-border bg-status-amber-bg'
                          : isHighlighted
                            ? 'border-accent/40 bg-accent-soft/60'
                            : 'border-border bg-surface',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-text-primary">{clause.code}</span>
                        <span className="font-medium text-text-secondary">{clause.title}</span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-text-primary">{clause.quote}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANEL: Readiness Ring, Risk Summary, Flags & Inline Fixes */}
        <section
          ref={fixesSectionRef}
          className={cn(
            'space-y-4 rounded-card lg:col-span-6',
            focusParam === 'fixes' && 'ring-1 ring-accent/40 ring-offset-2 ring-offset-canvas',
          )}
        >
          {/* Score & Actions Card */}
          <div className="rounded-card border border-border bg-surface-elevated p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <ReadinessRing score={evaluation.readinessScore} />
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Amount at Risk
                  </p>
                  <p className="text-2xl font-bold tracking-tight">
                    <span className="highlight-mark">
                      <AnimatedNumber value={evaluation.amountAtRisk} format={formatINR} />
                    </span>
                  </p>
                  <p className="text-xs text-text-secondary">
                    <span className="highlight-mark text-[11px]">
                      {evaluation.passedChecks}/{evaluation.totalChecks} checks passed
                    </span>{' '}
                    · <strong><AnimatedNumber value={evaluation.openFlags.length} /> open flag{evaluation.openFlags.length === 1 ? '' : 's'}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:items-end">
                <motion.button
                  type="button"
                  whileHover={hoverMotion}
                  whileTap={tapMotion}
                  onClick={handleRecheck}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-control bg-accent px-4 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Re-check Claim
                  <kbd className="rounded bg-white/20 px-1 py-0.5 font-mono text-[10px]">R</kbd>
                </motion.button>

                {evaluation.openFlags.length > 0 && (
                  <motion.button
                    type="button"
                    whileHover={hoverMotion}
                    whileTap={tapMotion}
                    onClick={handleCopyClarificationNote}
                    className="inline-flex h-9 items-center justify-center gap-2 rounded-control border border-border bg-surface px-3.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                  >
                    {copiedNote ? <Check className="h-3.5 w-3.5 text-status-green-text" /> : <Copy className="h-3.5 w-3.5 text-accent" />}
                    {copiedNote ? 'Copied Note' : 'Copy Clarification Note'}
                  </motion.button>
                )}
              </div>
            </div>
          </div>

          {/* Flag Cards */}
          {evaluation.openFlags.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-card border border-status-green-border bg-status-green-bg px-6 py-10 text-center text-status-green-text">
              <CheckCircle2 className="h-8 w-8" />
              <h3 className="mt-3 text-base font-semibold">All deterministic QA checks passed</h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed">
                Zero open flags and <strong>₹0 at risk</strong>. Desk staff may proceed with payer submission after final human verification.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {evaluation.openFlags.map((flag) => {
                const isExpanded = expandedFlagId === flag.id || evaluation.openFlags.length === 1;
                const isSelected = selectedFlagId === flag.id;
                return (
                  <motion.article
                    key={flag.id}
                    layout
                    className={cn(
                      'overflow-hidden rounded-card border bg-surface-elevated transition-colors',
                      isSelected ? 'border-accent' : 'border-border',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectFlag(flag)}
                      className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-surface-muted/40"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-text-secondary">
                            {flag.ruleCode}
                          </span>
                          <FlagSeverityBadge severity={flag.severity} />
                          {flag.clauseRef && (
                            <span className="rounded border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                              {flag.clauseRef}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-text-primary">{flag.title}</h3>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {flag.amountAtRisk > 0 && (
                          <span className="rounded-full border border-status-red-border bg-status-red-bg px-2.5 py-0.5 text-xs font-semibold text-status-red-text">
                            {formatINR(flag.amountAtRisk)}
                          </span>
                        )}
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-text-muted" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-text-muted" />
                        )}
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
                          transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                          className="overflow-hidden border-t border-border bg-surface"
                        >
                          <div className="space-y-3 p-4 text-xs">
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <div className="rounded-control border border-border bg-surface-elevated p-2.5">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                                  Expected
                                </span>
                                <p className="mt-0.5 font-medium text-text-primary">{flag.expected}</p>
                              </div>
                              <div className="rounded-control border border-status-red-border bg-status-red-bg p-2.5 text-status-red-text">
                                <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
                                  Actual
                                </span>
                                <p className="mt-0.5 font-semibold">{flag.actual}</p>
                              </div>
                            </div>

                            <p className="leading-relaxed text-text-secondary">
                              <strong className="text-text-primary">Suggested Fix:</strong> {flag.suggestedFix}
                            </p>

                            {/* Contextual Inline Fix Controls */}
                            <div className="rounded-control border border-border bg-surface-elevated p-3">
                              {flag.fixAction === 'attach_discharge_summary' && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <motion.button
                                    type="button"
                                    whileHover={hoverMotion}
                                    whileTap={tapMotion}
                                    onClick={() => handleAttachSyntheticSummary()}
                                    className="inline-flex items-center gap-1.5 rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    Attach Signed Summary
                                  </motion.button>
                                  <span className="text-[11px] text-text-muted">
                                    Or switch to the Discharge Summary tab to upload a file.
                                  </span>
                                </div>
                              )}

                              {flag.fixAction === 'fix_bill_total' && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="number"
                                    min="0"
                                    value={billTotalDraft}
                                    onChange={(e) => setBillTotalDraft(e.target.value)}
                                    aria-label="Edit stated bill total"
                                    className="h-8 w-32 rounded-control border border-border bg-surface px-2.5 text-xs font-semibold text-text-primary focus:border-accent focus:outline-none"
                                  />
                                  <motion.button
                                    type="button"
                                    whileHover={hoverMotion}
                                    whileTap={tapMotion}
                                    onClick={() => handleApplyBillTotal()}
                                    className="rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
                                  >
                                    Save Total
                                  </motion.button>
                                  <motion.button
                                    type="button"
                                    whileHover={hoverMotion}
                                    whileTap={tapMotion}
                                    onClick={() => handleApplyBillTotal(itemizedSum)}
                                    className="rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                                  >
                                    Match {formatINR(itemizedSum)}
                                  </motion.button>
                                </div>
                              )}

                              {flag.fixAction === 'cap_room_rent' && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="number"
                                    min="0"
                                    value={roomRentDraft}
                                    onChange={(e) => setRoomRentDraft(e.target.value)}
                                    aria-label="Edit room rent per day"
                                    className="h-8 w-28 rounded-control border border-border bg-surface px-2.5 text-xs font-semibold text-text-primary focus:border-accent focus:outline-none"
                                  />
                                  <motion.button
                                    type="button"
                                    whileHover={hoverMotion}
                                    whileTap={tapMotion}
                                    onClick={() => handleApplyRoomCap()}
                                    className="rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
                                  >
                                    Save Rent
                                  </motion.button>
                                  <motion.button
                                    type="button"
                                    whileHover={hoverMotion}
                                    whileTap={tapMotion}
                                    onClick={() => handleApplyRoomCap(policy.roomRentCapPerDay)}
                                    className="rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                                  >
                                    Cap at {formatINR(policy.roomRentCapPerDay)}/day
                                  </motion.button>
                                </div>
                              )}

                              {flag.fixAction === 'fix_dates' && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="date"
                                    value={admDateDraft}
                                    onChange={(e) => setAdmDateDraft(e.target.value)}
                                    aria-label="Edit admission date"
                                    className="h-8 rounded-control border border-border bg-surface px-2 text-xs text-text-primary focus:border-accent focus:outline-none"
                                  />
                                  <input
                                    type="date"
                                    value={disDateDraft}
                                    onChange={(e) => setDisDateDraft(e.target.value)}
                                    aria-label="Edit discharge date"
                                    className="h-8 rounded-control border border-border bg-surface px-2 text-xs text-text-primary focus:border-accent focus:outline-none"
                                  />
                                  <motion.button
                                    type="button"
                                    whileHover={hoverMotion}
                                    whileTap={tapMotion}
                                    onClick={() => handleApplyDates(false)}
                                    className="rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
                                  >
                                    Save Dates
                                  </motion.button>
                                  <motion.button
                                    type="button"
                                    whileHover={hoverMotion}
                                    whileTap={tapMotion}
                                    onClick={() => handleApplyDates(true)}
                                    className="rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                                  >
                                    Use Valid 2026 Window
                                  </motion.button>
                                </div>
                              )}

                              {flag.fixAction === 'mark_procedure_supported' && (
                                <motion.button
                                  type="button"
                                  whileHover={hoverMotion}
                                  whileTap={tapMotion}
                                  onClick={handleConfirmProcedureSupported}
                                  className="inline-flex items-center gap-1.5 rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Confirm Procedure Addendum
                                </motion.button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.article>
                );
              })}
            </div>
          )}

          {/* Guardrail disclaimer */}
          <div className="flex items-start gap-2.5 rounded-card border border-border bg-surface-elevated p-3.5 text-xs leading-relaxed text-text-secondary">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              Pre-submission QA assist only. ClaimReady highlights{' '}
              <span className="highlight-mark">preventable denials</span> using deterministic rules and never approves or rejects claims.
            </span>
          </div>
        </section>
      </div>

      {/* Live 5-Stage Agent Pipeline Timeline */}
      <AgentPipelineTimeline
        stageStates={stageStates}
        result={pipelineResult}
        running={pipelineRunning}
        onRun={handleRunPipeline}
      />
    </div>
  );
}
