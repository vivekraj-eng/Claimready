import { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { SAMPLE_POLICIES } from '@/data/samplePolicies';
import { formatDateShort, formatINR } from '@/lib/ruleEngine';

export function PoliciesPage() {
  const [filter, setFilter] = useState('');

  const filteredPolicies = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return SAMPLE_POLICIES;
    return SAMPLE_POLICIES.filter(
      (pol) =>
        pol.payerName.toLowerCase().includes(q) ||
        pol.policyPrefix.toLowerCase().includes(q) ||
        pol.planName.toLowerCase().includes(q) ||
        pol.clauses.some((c) => c.quote.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)),
    );
  }, [filter]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface-elevated p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-text-primary">
            Payer Policy Rules &amp; Clauses
          </h2>
          <p className="text-sm text-text-secondary">
            Synthetic clause references enforced by ClaimReady’s <strong>deterministic math checks</strong> and cap rules.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter policies or clauses..."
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
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {filteredPolicies.map((policy) => (
            <article
              key={policy.id}
              className="flex flex-col gap-4 rounded-card border border-border bg-surface-elevated p-5"
            >
              <div className="space-y-1">
                <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-text-secondary">
                  {policy.policyPrefix}*
                </span>
                <h3 className="text-base font-semibold text-text-primary">{policy.payerName}</h3>
                <p className="text-xs text-text-muted">{policy.planName}</p>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-control border border-border bg-surface p-3 text-xs">
                <div>
                  <dt className="text-text-muted">Room Rent Cap</dt>
                  <dd className="mt-0.5 font-semibold text-text-primary">
                    {formatINR(policy.roomRentCapPerDay)}/day
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Sum Insured</dt>
                  <dd className="mt-0.5 font-semibold text-text-primary">
                    {formatINR(policy.maxClaimLimit)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-text-muted">Active Coverage Term</dt>
                  <dd className="mt-0.5 font-medium text-text-primary">
                    {formatDateShort(policy.policyWindowStart)} – {formatDateShort(policy.policyWindowEnd)}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                  Key Clauses
                </p>
                <ul className="space-y-2">
                  {policy.clauses.map((clause) => (
                    <li
                      key={clause.id}
                      className="rounded-control border border-border bg-surface px-3 py-2 text-xs leading-relaxed"
                    >
                      <span className="font-mono font-semibold text-accent">{clause.code}</span>
                      <p className="mt-0.5 text-text-secondary">{clause.quote}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
