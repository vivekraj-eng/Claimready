import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { evaluateClaim } from '@/lib/ruleEngine';
import type { ClaimRecord } from '@/types/claim';

export { formatINR, formatDateShort } from '@/lib/ruleEngine';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function exportClaimsReport(
  claims: ClaimRecord[],
  mode: 'demo' | 'live',
  activeClaimId?: string | null,
): void {
  const enriched = claims.map((claim) => {
    const evaluation = evaluateClaim(claim);
    return {
      ...claim,
      evaluation,
    };
  });

  const activeEntry =
    enriched.find((c) => c.id === activeClaimId) ?? enriched[0] ?? null;

  const payload = {
    application: 'ClaimReady',
    disclaimer: 'Pre-submission claim QA only. Never approves or rejects claims. Synthetic/local data.',
    currency: 'INR',
    mode,
    exportedAt: new Date().toISOString(),
    activeClaim: activeEntry
      ? {
          id: activeEntry.id,
          patientName: activeEntry.patientName,
          policyNumber: activeEntry.policyNumber,
          status: activeEntry.evaluation.status,
          readinessScore: activeEntry.evaluation.readinessScore,
          amountAtRiskINR: activeEntry.evaluation.amountAtRisk,
          openFlagsCount: activeEntry.evaluation.openFlags.length,
          flags: activeEntry.evaluation.openFlags,
        }
      : null,
    summary: {
      totalClaims: enriched.length,
      readyCount: enriched.filter((c) => c.evaluation.status === 'ready').length,
      needsReviewCount: enriched.filter((c) => c.evaluation.status === 'needs_review').length,
      flaggedCount: enriched.filter((c) => c.evaluation.status === 'flagged').length,
      totalBilledAmount: enriched.reduce((sum, c) => sum + c.statedBillTotal, 0),
      totalAmountAtRisk: enriched.reduce((sum, c) => sum + c.evaluation.amountAtRisk, 0),
    },
    claims: enriched,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const suffix = activeEntry ? `${activeEntry.id.toLowerCase()}-` : '';
  link.href = url;
  link.download = `claimready-qa-report-${suffix}${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
