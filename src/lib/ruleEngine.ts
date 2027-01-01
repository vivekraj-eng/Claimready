import { getPolicyById } from '@/data/samplePolicies';
import type { ClaimRecord, PolicyRecord, QaStatus, RuleEvaluation, RuleFlag } from '@/types/claim';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatDateShort(dateString: string): string {
  if (!dateString) return '—';
  const parsed = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Pure TypeScript deterministic pre-submission QA rule engine.
 * Never calls an LLM — evaluates documents, dates, arithmetic totals, policy caps, and procedure support.
 */
export function evaluateClaim(claim: ClaimRecord, policyOverride?: PolicyRecord): RuleEvaluation {
  const policy = policyOverride ?? getPolicyById(claim.policyId);
  const flags: RuleFlag[] = [];
  const totalChecks = 7;

  // 1. Mandatory Discharge Summary (DOC-001)
  if (!claim.hasDischargeSummary) {
    flags.push({
      id: `${claim.id}-doc-001`,
      severity: 'high',
      category: 'documents',
      ruleCode: 'DOC-001',
      title: 'Missing Discharge Summary',
      evidence: 'No signed hospital discharge summary attached in the claim packet.',
      expected: 'Signed Discharge Summary (PDF/JPG/PNG/TXT)',
      actual: 'Not attached',
      amountAtRisk: 0,
      suggestedFix: 'Upload or attach the signed discharge summary before submitting to the payer.',
      sourceDoc: 'discharge_summary',
      clauseRef: 'Clause 2.1',
      resolved: false,
      fixAction: 'attach_discharge_summary',
    });
  }

  // 2. Date sequence validity (DAT-301)
  const adm = new Date(`${claim.admissionDate}T00:00:00`);
  const dis = new Date(`${claim.dischargeDate}T00:00:00`);
  const datesValid = !Number.isNaN(adm.getTime()) && !Number.isNaN(dis.getTime());

  if (!datesValid) {
    flags.push({
      id: `${claim.id}-dat-301`,
      severity: 'high',
      category: 'dates',
      ruleCode: 'DAT-301',
      title: 'Missing or Invalid Service Dates',
      evidence: `Admission: ${claim.admissionDate || 'missing'} · Discharge: ${claim.dischargeDate || 'missing'}`,
      expected: 'Valid YYYY-MM-DD admission and discharge dates',
      actual: 'Invalid or incomplete date entry',
      amountAtRisk: 0,
      suggestedFix: 'Enter valid admission and discharge dates matching the discharge summary.',
      sourceDoc: 'discharge_summary',
      clauseRef: 'Clause 3.4',
      resolved: false,
      fixAction: 'fix_dates',
    });
  } else if (dis < adm) {
    flags.push({
      id: `${claim.id}-dat-301`,
      severity: 'medium',
      category: 'dates',
      ruleCode: 'DAT-301',
      title: 'Discharge Date Precedes Admission',
      evidence: `Discharge (${claim.dischargeDate}) is earlier than admission (${claim.admissionDate}).`,
      expected: `Discharge date on or after ${formatDateShort(claim.admissionDate)}`,
      actual: `${formatDateShort(claim.dischargeDate)} (inverted)`,
      amountAtRisk: 0,
      suggestedFix: 'Correct the admission and discharge dates to match hospital registration records.',
      sourceDoc: 'discharge_summary',
      clauseRef: 'Clause 3.4',
      resolved: false,
      fixAction: 'fix_dates',
    });
  }

  // 3. Policy coverage window check (DAT-302)
  if (datesValid) {
    const winStart = new Date(`${policy.policyWindowStart}T00:00:00`);
    const winEnd = new Date(`${policy.policyWindowEnd}T00:00:00`);
    const outOfWindow = adm < winStart || adm > winEnd || dis < winStart || dis > winEnd;
    if (outOfWindow) {
      flags.push({
        id: `${claim.id}-dat-302`,
        severity: 'medium',
        category: 'dates',
        ruleCode: 'DAT-302',
        title: 'Service Dates Outside Policy Window',
        evidence: `Encounter (${claim.admissionDate} to ${claim.dischargeDate}) falls outside ${policy.planName} term.`,
        expected: `${formatDateShort(policy.policyWindowStart)} – ${formatDateShort(policy.policyWindowEnd)}`,
        actual: `${formatDateShort(claim.admissionDate)} – ${formatDateShort(claim.dischargeDate)}`,
        amountAtRisk: 0,
        suggestedFix: 'Verify the active policy term or correct mistyped encounter dates.',
        sourceDoc: 'policy_clauses',
        clauseRef: 'Clause 3.4',
        resolved: false,
        fixAction: 'fix_dates',
      });
    }
  }

  // 4. Arithmetic bill total reconciliation (TOT-501)
  const itemizedSum = Math.round(claim.lineItems.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
  const billDiff = Math.round((claim.statedBillTotal - itemizedSum) * 100) / 100;
  if (claim.lineItems.length > 0 && Math.abs(billDiff) > 1) {
    flags.push({
      id: `${claim.id}-tot-501`,
      severity: 'high',
      category: 'arithmetic',
      ruleCode: 'TOT-501',
      title: 'Itemized Bill Total Mismatch',
      evidence: `Header bill total (${formatINR(claim.statedBillTotal)}) does not match itemized sum (${formatINR(itemizedSum)}).`,
      expected: `${formatINR(itemizedSum)} (exact line-item sum)`,
      actual: `${formatINR(claim.statedBillTotal)} (gap of ${formatINR(Math.abs(billDiff))})`,
      amountAtRisk: Math.abs(billDiff),
      suggestedFix: `Reconcile header bill total to ${formatINR(itemizedSum)} or attach the missing charge line.`,
      sourceDoc: 'itemized_bill',
      clauseRef: 'Clause 5.1',
      resolved: false,
      fixAction: 'fix_bill_total',
    });
  }

  // 5. Room rent daily cap (CAP-402)
  const effectiveDays = Math.max(claim.roomDays || 1, 1);
  if (claim.roomRentPerDay > policy.roomRentCapPerDay) {
    const perDayOverage = claim.roomRentPerDay - policy.roomRentCapPerDay;
    const totalOverage = perDayOverage * effectiveDays;
    flags.push({
      id: `${claim.id}-cap-402`,
      severity: 'high',
      category: 'policy_cap',
      ruleCode: 'CAP-402',
      title: 'Room Rent Exceeds Daily Policy Cap',
      evidence: `Billed at ${formatINR(claim.roomRentPerDay)}/day for ${effectiveDays} night(s) under ${policy.planName}.`,
      expected: `≤ ${formatINR(policy.roomRentCapPerDay)}/day (Clause 4.2)`,
      actual: `${formatINR(claim.roomRentPerDay)}/day (+${formatINR(perDayOverage)}/day overage)`,
      amountAtRisk: totalOverage,
      suggestedFix: `Adjust claimable room rent to ${formatINR(policy.roomRentCapPerDay)}/day and bill balance directly or via co-pay.`,
      sourceDoc: 'policy_clauses',
      clauseRef: 'Clause 4.2',
      resolved: false,
      fixAction: 'cap_room_rent',
    });
  }

  // 6. Overall policy limit check (CAP-405)
  if (claim.policyLimit > 0 && claim.statedBillTotal > claim.policyLimit) {
    const overage = claim.statedBillTotal - claim.policyLimit;
    flags.push({
      id: `${claim.id}-cap-405`,
      severity: 'medium',
      category: 'policy_cap',
      ruleCode: 'CAP-405',
      title: 'Claim Exceeds Policy Sum Insured',
      evidence: `Billed total (${formatINR(claim.statedBillTotal)}) exceeds remaining policy cap (${formatINR(claim.policyLimit)}).`,
      expected: `≤ ${formatINR(claim.policyLimit)}`,
      actual: `${formatINR(claim.statedBillTotal)} (+${formatINR(overage)})`,
      amountAtRisk: overage,
      suggestedFix: 'Check secondary coverage or document patient balance liability before submission.',
      sourceDoc: 'policy_clauses',
      clauseRef: 'Clause 4.2',
      resolved: false,
    });
  }

  // 7. Unsupported billed procedure check (CLN-603)
  const unsupportedProcedures = claim.lineItems.filter(
    (item) => item.category === 'procedure' && !item.supportedBySummary,
  );
  if (unsupportedProcedures.length > 0) {
    const unsupportedTotal = unsupportedProcedures.reduce((sum, item) => sum + item.amount, 0);
    const names = unsupportedProcedures.map((item) => `${item.code} (${item.description})`).join(', ');
    flags.push({
      id: `${claim.id}-cln-603`,
      severity: 'medium',
      category: 'clinical_doc',
      ruleCode: 'CLN-603',
      title: 'Unsupported Billed Procedure',
      evidence: `Billed procedure(s) missing explicit mention in discharge notes: ${names}.`,
      expected: 'All billed procedures corroborated in discharge summary',
      actual: `${unsupportedProcedures.length} uncorroborated procedure line(s)`,
      amountAtRisk: unsupportedTotal,
      suggestedFix: 'Ask the attending doctor to amend the discharge summary or confirm procedure coding.',
      sourceDoc: 'itemized_bill',
      clauseRef: 'Clause 6.3',
      resolved: false,
      fixAction: 'mark_procedure_supported',
    });
  }

  const openFlags = flags.filter((flag) => !flag.resolved);
  const amountAtRisk = openFlags.reduce((sum, flag) => sum + flag.amountAtRisk, 0);
  const passedChecks = Math.max(totalChecks - openFlags.length, 0);
  const readinessScore = openFlags.length === 0 ? 100 : Math.round((passedChecks / totalChecks) * 100);

  let status: QaStatus = 'ready';
  if (openFlags.some((flag) => flag.severity === 'high')) {
    status = 'flagged';
  } else if (openFlags.length > 0) {
    status = 'needs_review';
  }

  return {
    flags,
    openFlags,
    totalChecks,
    passedChecks,
    readinessScore,
    amountAtRisk,
    status,
  };
}

/**
 * Generates a structured plain-text dispute/clarification note citing exact rule codes,
 * policy clauses, and INR amounts at risk.
 */
export function buildClarificationNote(claim: ClaimRecord, evaluation: RuleEvaluation): string {
  const lines: string[] = [
    `PRE-SUBMISSION CLARIFICATION REQUEST — ${claim.id}`,
    `Patient: ${claim.patientName} (${claim.patientId})`,
    `Policy: ${claim.policyNumber} · ${claim.payerName} (${claim.planName})`,
    `Attending Doctor: ${claim.attendingDoctor} | Ward: ${claim.hospitalWard}`,
    `Total Amount at Risk: ${formatINR(evaluation.amountAtRisk)} | Readiness: ${evaluation.readinessScore}%`,
    '',
    'Open Pre-Submission Checks:',
  ];

  evaluation.openFlags.forEach((flag, idx) => {
    lines.push(
      `${idx + 1}. [${flag.ruleCode}${flag.clauseRef ? ` · ${flag.clauseRef}` : ''}] ${flag.title}`,
      `   - Expected: ${flag.expected}`,
      `   - Actual:   ${flag.actual}`,
      flag.amountAtRisk > 0 ? `   - At Risk:  ${formatINR(flag.amountAtRisk)}` : '   - Impact:   Submission blocker / query risk',
      `   - Action:   ${flag.suggestedFix}`,
    );
  });

  lines.push(
    '',
    'Note: Generated by ClaimReady pre-submission QA desk assist. This does not approve or reject the claim.',
  );
  return lines.join('\n');
}
