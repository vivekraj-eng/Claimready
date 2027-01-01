import { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { SYNTHETIC_POLICIES } from '@/data/sampleClaims';
import { formatCurrency } from '@/lib/utils';

export function PoliciesPage() {
  const [filter, setFilter] = useState('');

  const filteredPolicies = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return SYNTHETIC_POLICIES;
    return SYNTHETIC_POLICIES.filter(
      (pol) =>
        pol.payerName.toLowerCase().includes(q) ||
        pol.policyPrefix.toLowerCase().includes(q) ||
        pol.planTier.toLowerCase().includes(q) ||
        pol.coveredCategories.some((cat) => cat.toLowerCase().includes(q)),
    );
  }, [filter]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-text-primary">
            Synthetic Policy Rules Reference
          </h2>
          <p className="text-sm text-text-secondary">
            Deterministic caps and stay thresholds applied by ClaimReady during offline pre-submission QA checks.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter policies..."
            aria-label="Filter synthetic policies"
            className="h-9 w-full rounded-control border border-border bg-surface pl-9 pr-8 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter('')}
              aria-label="Clear policy filter"
              className="absolute right-2 top-2 rounded p-0.5 text-text-muted hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>

      {filteredPolicies.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-12 text-center">
          <BookOpen className="h-6 w-6 text-text-muted" />
          <p className="mt-3 text-sm font-medium text-text-primary">No matching policy rules</p>
          <button
            type="button"
            onClick={() => setFilter('')}
            className="mt-3 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
          >
            Clear filter
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {filteredPolicies.map((policy) => (
            <article
              key={policy.id}
              className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-5"
            >
              <div className="space-y-3">
                <div className="space-y-1">
                  <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-text-secondary">
                    {policy.policyPrefix}*
                  </span>
                  <h3 className="text-base font-semibold text-text-primary">{policy.payerName}</h3>
                  <p className="text-xs text-text-muted">{policy.planTier}</p>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-control border border-border bg-surface p-3 text-xs">
                  <div>
                    <dt className="text-text-muted">Max Claim Cap</dt>
                    <dd className="mt-0.5 font-semibold text-text-primary">
                      {formatCurrency(policy.maxClaimLimit)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Prior Auth Over</dt>
                    <dd className="mt-0.5 font-semibold text-text-primary">
                      {formatCurrency(policy.requiresPriorAuthOver)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-text-muted">Max Covered Stay</dt>
                    <dd className="mt-0.5 font-semibold text-text-primary">
                      {policy.maxStayDays} days
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                    Covered Categories
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {policy.coveredCategories.map((category) => (
                      <span
                        key={category}
                        className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-text-secondary"
                      >
                        {category}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <p className="border-t border-border pt-3 text-xs leading-relaxed text-text-muted">
                {policy.notes}
              </p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
