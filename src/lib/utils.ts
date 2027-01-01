import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ClaimRecord, DeterministicCheck, QaStatus } from '@/types/claim';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateString: string): string {
  if (!dateString) return '—';
  const parsed = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function runDeterministicChecks(claim: ClaimRecord): DeterministicCheck[] {
  const checks: DeterministicCheck[] = [];

  // 1. Date sequence check
  const admission = new Date(`${claim.admissionDate}T00:00:00`);
  const discharge = new Date(`${claim.dischargeDate}T00:00:00`);
  if (Number.isNaN(admission.getTime()) || Number.isNaN(discharge.getTime())) {
    checks.push({
      id: 'dates-valid',
      label: 'Service date sequence',
      category: 'dates',
      severity: 'issue',
      detail: 'Admission or discharge date is missing or invalid.',
    });
  } else if (discharge < admission) {
    checks.push({
      id: 'dates-valid',
      label: 'Service date sequence',
      category: 'dates',
      severity: 'issue',
      detail: `Discharge date (${claim.dischargeDate}) is earlier than admission date (${claim.admissionDate}).`,
    });
  } else {
    const stayDays = Math.round((discharge.getTime() - admission.getTime()) / (1000 * 60 * 60 * 24));
    checks.push({
      id: 'dates-valid',
      label: 'Service date sequence',
      category: 'dates',
      severity: 'pass',
      detail: stayDays === 0 ? 'Same-day service date validated.' : `${stayDays}-day stay sequence validated.`,
    });
  }

  // 2. Line-item reconciliation check
  const lineTotal = claim.lineItems.reduce((sum, item) => sum + item.amount, 0);
  const diff = Math.round((claim.billedAmount - lineTotal) * 100) / 100;
  if (claim.lineItems.length === 0) {
    checks.push({
      id: 'totals-match',
      label: 'Line-item total match',
      category: 'totals',
      severity: 'warning',
      detail: 'No itemized lines entered yet. Add line items to reconcile billed total.',
    });
  } else if (Math.abs(diff) > 0.01) {
    checks.push({
      id: 'totals-match',
      label: 'Line-item total match',
      category: 'totals',
      severity: 'issue',
      detail: `Billed total (${formatCurrency(claim.billedAmount)}) differs from itemized sum (${formatCurrency(lineTotal)}) by ${formatCurrency(Math.abs(diff))}.`,
    });
  } else {
    checks.push({
      id: 'totals-match',
      label: 'Line-item total match',
      category: 'totals',
      severity: 'pass',
      detail: `Itemized sum (${formatCurrency(lineTotal)}) matches billed total exactly.`,
    });
  }

  // 3. Policy cap check
  if (claim.policyLimit <= 0) {
    checks.push({
      id: 'policy-cap',
      label: 'Policy limit check',
      category: 'policy_limit',
      severity: 'warning',
      detail: 'Policy limit is not configured for this claim.',
    });
  } else if (claim.billedAmount > claim.policyLimit) {
    const overage = claim.billedAmount - claim.policyLimit;
    checks.push({
      id: 'policy-cap',
      label: 'Policy limit check',
      category: 'policy_limit',
      severity: 'warning',
      detail: `Billed amount exceeds policy limit (${formatCurrency(claim.policyLimit)}) by ${formatCurrency(overage)}.`,
    });
  } else {
    checks.push({
      id: 'policy-cap',
      label: 'Policy limit check',
      category: 'policy_limit',
      severity: 'pass',
      detail: `Within policy limit (${formatCurrency(claim.billedAmount)} of ${formatCurrency(claim.policyLimit)}).`,
    });
  }

  // 4. Required metadata completeness check
  const missing: string[] = [];
  if (!claim.patientName.trim()) missing.push('patient name');
  if (!claim.policyNumber.trim()) missing.push('policy number');
  if (!claim.payerName.trim()) missing.push('payer name');
  if (!claim.serviceCategory.trim()) missing.push('service category');

  checks.push({
    id: 'completeness',
    label: 'Required fields present',
    category: 'completeness',
    severity: missing.length > 0 ? 'issue' : 'pass',
    detail: missing.length > 0 ? `Missing required field(s): ${missing.join(', ')}.` : 'All core intake fields are populated.',
  });

  return checks;
}

export function deriveQaStatus(claim: ClaimRecord): QaStatus {
  const checks = runDeterministicChecks(claim);
  if (checks.some((c) => c.severity === 'issue')) return 'flagged';
  if (checks.some((c) => c.severity === 'warning')) return 'needs_review';
  return 'ready';
}

export function exportClaimsReport(claims: ClaimRecord[], mode: 'demo' | 'live'): void {
  const enriched = claims.map((claim) => ({
    ...claim,
    qaStatus: deriveQaStatus(claim),
    deterministicChecks: runDeterministicChecks(claim),
  }));

  const payload = {
    application: 'ClaimReady',
    disclaimer: 'Pre-submission claim QA only. This report never approves or rejects claims. Synthetic/local data.',
    mode,
    exportedAt: new Date().toISOString(),
    summary: {
      totalClaims: enriched.length,
      readyCount: enriched.filter((c) => c.qaStatus === 'ready').length,
      needsReviewCount: enriched.filter((c) => c.qaStatus === 'needs_review').length,
      flaggedCount: enriched.filter((c) => c.qaStatus === 'flagged').length,
      totalBilledAmount: enriched.reduce((sum, c) => sum + c.billedAmount, 0),
    },
    claims: enriched,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `claimready-qa-report-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
