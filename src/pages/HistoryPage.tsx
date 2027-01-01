import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, DatabaseBackup, FilePlus2, History, SearchX, Trash2, X } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { evaluateClaim, formatDateShort, formatINR } from '@/lib/ruleEngine';
import { cn } from '@/lib/utils';
import type { QaStatus } from '@/types/claim';

type StatusFilter = 'all' | QaStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'ready', label: 'Ready' },
  { value: 'needs_review', label: 'Needs Review' },
  { value: 'flagged', label: 'High Risk' },
];

export function HistoryPage() {
  const { claims, searchQuery, setSearchQuery, setActiveClaimId, removeClaim, loadSampleClaims } = useClaims();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  const filteredClaims = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return claims
      .map((claim) => ({ claim, evaluation: evaluateClaim(claim) }))
      .filter(({ claim, evaluation }) => {
        if (statusFilter !== 'all' && evaluation.status !== statusFilter) return false;
        if (!query) return true;
        return (
          claim.id.toLowerCase().includes(query) ||
          claim.patientName.toLowerCase().includes(query) ||
          claim.policyNumber.toLowerCase().includes(query) ||
          claim.payerName.toLowerCase().includes(query) ||
          claim.serviceCategory.toLowerCase().includes(query)
        );
      });
  }, [claims, searchQuery, statusFilter]);

  const handleOpenReview = (id: string) => {
    setActiveClaimId(id);
    navigate('/review');
  };

  if (claims.length === 0) {
    return (
      <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
          <History className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-text-primary">Claim history is empty</h2>
        <p className="mt-1.5 max-w-md text-sm text-text-secondary">
          Load the 3 synthetic sample packets or create a draft claim to filter with{' '}
          <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-text-primary">
            Ctrl+K
          </kbd>
          .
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

  return (
    <div className="space-y-4">
      <section className="flex flex-col justify-between gap-3 rounded-card border border-border bg-surface-elevated p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((filter) => (
            <motion.button
              key={filter.value}
              type="button"
              whileHover={hoverMotion}
              whileTap={tapMotion}
              onClick={() => setStatusFilter(filter.value)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                statusFilter === filter.value
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary',
              )}
            >
              {filter.label}
            </motion.button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span>
            Showing <strong className="text-text-primary">{filteredClaims.length}</strong> of {claims.length}
          </span>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-text-primary hover:bg-surface"
            >
              &ldquo;{searchQuery}&rdquo;
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </section>

      {filteredClaims.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-12 text-center">
          <SearchX className="h-6 w-6 text-text-muted" />
          <h3 className="mt-3 text-sm font-semibold text-text-primary">No matching claims</h3>
          <p className="mt-1 text-xs text-text-secondary">
            Clear your search query or reset the status filter to All.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        </section>
      ) : (
        <section className="overflow-hidden rounded-card border border-border bg-surface-elevated">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Claim ID</th>
                  <th className="px-4 py-3 font-medium">Patient</th>
                  <th className="px-4 py-3 font-medium">Policy</th>
                  <th className="px-4 py-3 font-medium">Admission</th>
                  <th className="px-4 py-3 text-right font-medium">Billed</th>
                  <th className="px-4 py-3 text-right font-medium">At Risk</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredClaims.map(({ claim, evaluation }) => (
                  <tr key={claim.id} className="transition-colors hover:bg-surface-muted/50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-text-primary">
                      {claim.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-medium text-text-primary">{claim.patientName}</div>
                      <div className="text-xs text-text-muted">{claim.serviceCategory}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono text-xs text-text-primary">{claim.policyNumber}</div>
                      <div className="text-xs text-text-muted">{claim.payerName}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">
                      {formatDateShort(claim.admissionDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-text-primary">
                      {formatINR(claim.statedBillTotal)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold">
                      <span
                        className={
                          evaluation.amountAtRisk > 0 ? 'text-status-red-text' : 'text-status-green-text'
                        }
                      >
                        {formatINR(evaluation.amountAtRisk)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={evaluation.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          whileHover={hoverMotion}
                          whileTap={tapMotion}
                          onClick={() => handleOpenReview(claim.id)}
                          className="inline-flex items-center gap-1 rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                        >
                          Review
                          <ArrowRight className="h-3 w-3" />
                        </motion.button>
                        <button
                          type="button"
                          onClick={() => removeClaim(claim.id)}
                          aria-label={`Remove ${claim.id}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-control border border-border bg-surface text-text-muted transition-colors hover:bg-status-red-bg hover:text-status-red-text"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
