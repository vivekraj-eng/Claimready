import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  DatabaseBackup,
  FilePlus2,
  FolderOpen,
  History,
  WifiOff,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { evaluateClaim, formatDateShort, formatINR } from '@/lib/ruleEngine';

export function DashboardPage() {
  const { claims, mode, setMode, loadSampleClaims, setActiveClaimId } = useClaims();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  const evaluations = claims.map((claim) => ({ claim, evaluation: evaluateClaim(claim) }));
  const readyCount = evaluations.filter((e) => e.evaluation.status === 'ready').length;
  const openRiskTotal = evaluations.reduce((sum, e) => sum + e.evaluation.amountAtRisk, 0);
  const flaggedCount = evaluations.filter((e) => e.evaluation.status === 'flagged').length;
  const needsReviewCount = evaluations.filter((e) => e.evaluation.status === 'needs_review').length;

  const openInReview = (id: string) => {
    setActiveClaimId(id);
    navigate('/review');
  };

  return (
    <div className="space-y-6">
      {mode === 'live' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-amber-border bg-status-amber-bg px-4 py-3 text-sm text-status-amber-text">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Live verification API is offline. Switch back to <strong>Demo Mode</strong> for instant local QA checks.
            </span>
          </div>
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={() => setMode('demo')}
            className="inline-flex items-center gap-1.5 rounded-control border border-status-amber-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <WifiOff className="h-3.5 w-3.5" />
            Use Demo Mode
          </motion.button>
        </div>
      )}

      {/* Header card */}
      <section className="rounded-card border border-border bg-surface-elevated p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              Hospital Pre-Submission Claim Desk
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
              Catch <strong>preventable denials</strong> before packets leave your desk using{' '}
              <strong>deterministic math checks</strong> and policy caps.{' '}
              <strong>Zero patient data leaves your browser</strong> in Demo Mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              type="button"
              whileHover={hoverMotion}
              whileTap={tapMotion}
              onClick={loadSampleClaims}
              className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
            >
              <DatabaseBackup className="h-4 w-4 text-accent" />
              Load Sample Claims
            </motion.button>
            <motion.div whileHover={hoverMotion} whileTap={tapMotion}>
              <Link
                to="/new"
                className="inline-flex items-center gap-2 rounded-control bg-accent px-3.5 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
              >
                <FilePlus2 className="h-4 w-4" />
                New Claim
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Honest live metrics */}
      <section aria-label="Workspace counts" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Loaded Claims</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-text-primary">{claims.length}</p>
          <p className="mt-1 text-xs text-text-muted">Stored locally in browser</p>
        </div>
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Ready Packets</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-text-primary">{readyCount}</p>
          <p className="mt-1 text-xs text-text-muted">Passed every QA rule</p>
        </div>
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Review / High Risk</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-text-primary">
            {needsReviewCount} / {flaggedCount}
          </p>
          <p className="mt-1 text-xs text-text-muted">Packets with open flags</p>
        </div>
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Amount at Risk</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-text-primary">
            {formatINR(openRiskTotal)}
          </p>
          <p className="mt-1 text-xs text-text-muted">Total flagged INR exposure</p>
        </div>
      </section>

      {claims.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
            <FolderOpen className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-text-primary">No claims loaded yet</h3>
          <p className="mt-1.5 max-w-md text-sm text-text-secondary">
            Load the 3 synthetic sample packets (<strong>CLM-1041</strong>, <strong>CLM-1042</strong>, <strong>CLM-1043</strong>) to run split-screen QA checks, or upload your own synthetic draft.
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
              Load 3 Sample Claims
            </motion.button>
            <motion.div whileHover={hoverMotion} whileTap={tapMotion}>
              <Link
                to="/new"
                className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
              >
                <FilePlus2 className="h-4 w-4" />
                Create Draft Claim
              </Link>
            </motion.div>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-card border border-border bg-surface-elevated">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">Active Claim Queue</h3>
            </div>
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent transition-colors hover:text-accent-hover"
            >
              <History className="h-3.5 w-3.5" />
              View all in History
            </Link>
          </div>
          <div className="divide-y divide-border">
            {evaluations.slice(0, 6).map(({ claim, evaluation }) => (
              <div
                key={claim.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-text-primary">{claim.id}</span>
                    <StatusBadge status={evaluation.status} />
                    <span className="text-[11px] font-medium text-text-muted">
                      {evaluation.readinessScore}% Ready
                    </span>
                  </div>
                  <p className="truncate text-sm font-medium text-text-primary">{claim.patientName}</p>
                  <p className="truncate text-xs text-text-muted">
                    {claim.policyNumber} · {claim.serviceCategory} · {formatDateShort(claim.admissionDate)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-semibold text-text-primary">
                      {formatINR(claim.statedBillTotal)}
                    </p>
                    {evaluation.amountAtRisk > 0 && (
                      <p className="text-[11px] font-medium text-status-red-text">
                        Risk: {formatINR(evaluation.amountAtRisk)}
                      </p>
                    )}
                  </div>
                  <motion.button
                    type="button"
                    whileHover={hoverMotion}
                    whileTap={tapMotion}
                    onClick={() => openInReview(claim.id)}
                    className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                  >
                    Open Review
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
