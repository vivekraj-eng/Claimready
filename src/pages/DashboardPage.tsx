import { Link, useNavigate } from 'react-router-dom';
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
import { useApp } from '@/context/AppContext';
import { deriveQaStatus, formatCurrency, formatDate } from '@/lib/utils';

export function DashboardPage() {
  const { claims, mode, setMode, loadSampleClaims, setActiveClaimId } = useApp();
  const navigate = useNavigate();

  const readyCount = claims.filter((c) => deriveQaStatus(c) === 'ready').length;
  const needsReviewCount = claims.filter((c) => deriveQaStatus(c) === 'needs_review').length;
  const flaggedCount = claims.filter((c) => deriveQaStatus(c) === 'flagged').length;
  const totalBilled = claims.reduce((sum, c) => sum + c.billedAmount, 0);

  const openInReview = (id: string) => {
    setActiveClaimId(id);
    navigate('/review');
  };

  return (
    <div className="space-y-6">
      {/* Live mode notice banner */}
      {mode === 'live' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-amber-border bg-status-amber-bg px-4 py-3 text-sm text-status-amber-text">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Live server-side Gemini endpoints are not configured in Build Step 1. Switch to Demo Mode for offline QA.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMode('demo')}
            className="inline-flex items-center gap-1.5 rounded-control border border-status-amber-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <WifiOff className="h-3.5 w-3.5" />
            Use Demo Mode
          </button>
        </div>
      )}

      {/* Header card */}
      <section className="rounded-card border border-border bg-surface-elevated p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              Pre-Submission Claim QA Workspace
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
              Check hospital insurance claims for date errors, line-item mismatches, and policy cap flags before submission. ClaimReady assists desk staff only and never approves or rejects claims.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadSampleClaims}
              className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
            >
              <DatabaseBackup className="h-4 w-4 text-accent" />
              Load Sample Claims
            </button>
            <Link
              to="/new"
              className="inline-flex items-center gap-2 rounded-control bg-accent px-3.5 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <FilePlus2 className="h-4 w-4" />
              New Claim
            </Link>
          </div>
        </div>
      </section>

      {/* Honest live metrics derived strictly from local claims */}
      <section aria-label="Workspace counts" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Loaded Claims</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-text-primary">{claims.length}</p>
          <p className="mt-1 text-xs text-text-muted">Local synthetic records</p>
        </div>
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Ready</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-text-primary">{readyCount}</p>
          <p className="mt-1 text-xs text-text-muted">Passed deterministic checks</p>
        </div>
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Needs Review / Flagged</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-text-primary">
            {needsReviewCount} / {flaggedCount}
          </p>
          <p className="mt-1 text-xs text-text-muted">Warnings / blocking issues</p>
        </div>
        <div className="rounded-card border border-border bg-surface-elevated p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Total Billed</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-text-primary">
            {formatCurrency(totalBilled)}
          </p>
          <p className="mt-1 text-xs text-text-muted">Sum of loaded drafts</p>
        </div>
      </section>

      {/* Starter state or recent queue */}
      {claims.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
            <FolderOpen className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-text-primary">No claims loaded yet</h3>
          <p className="mt-1.5 max-w-md text-sm text-text-secondary">
            Start with the 3 built-in synthetic sample claims to explore deterministic QA checks, search filtering, and report exports — or enter a draft claim directly.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={loadSampleClaims}
              className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <DatabaseBackup className="h-4 w-4" />
              Load 3 Sample Claims
            </button>
            <Link
              to="/new"
              className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
            >
              <FilePlus2 className="h-4 w-4" />
              Create Draft Claim
            </Link>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-card border border-border bg-surface-elevated">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">Recent Claim Queue</h3>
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
            {claims.slice(0, 5).map((claim) => {
              const status = deriveQaStatus(claim);
              return (
                <div
                  key={claim.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-text-primary">{claim.id}</span>
                      <StatusBadge status={status} />
                    </div>
                    <p className="truncate text-sm font-medium text-text-primary">{claim.patientName}</p>
                    <p className="truncate text-xs text-text-muted">
                      {claim.policyNumber} · {claim.serviceCategory} · {formatDate(claim.admissionDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold text-text-primary">
                      {formatCurrency(claim.billedAmount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openInReview(claim.id)}
                      className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                    >
                      Open Review
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
