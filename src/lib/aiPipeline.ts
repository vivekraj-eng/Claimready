import { z } from 'zod';
import { buildClarificationNote, evaluateClaim, formatDateShort, formatINR } from '@/lib/ruleEngine';
import type { ClaimRecord, PolicyRecord, RuleEvaluation } from '@/types/claim';

export const PipelineStageKeySchema = z.enum([
  'intake',
  'extraction',
  'policy',
  'consistency',
  'fix',
]);

export type PipelineStageKey = z.infer<typeof PipelineStageKeySchema>;

export const StagePayloadSchema = z.object({
  intake: z.object({
    summary: z.string(),
    missingDocs: z.array(z.string()),
    statusNote: z.string(),
  }),
  extraction: z.object({
    summary: z.string(),
    fields: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
        sourceSnippet: z.string(),
      }),
    ),
  }),
  policy: z.object({
    summary: z.string(),
    matchedClauses: z.array(
      z.object({
        code: z.string(),
        finding: z.string(),
      }),
    ),
  }),
  consistency: z.object({
    summary: z.string(),
    findings: z.array(z.string()),
  }),
  fix: z.object({
    summary: z.string(),
    actionItems: z.array(z.string()),
    draftNote: z.string(),
  }),
});

export type StagePayload = z.infer<typeof StagePayloadSchema>;

export const AnalyzeApiResponseSchema = z.object({
  ok: z.literal(true),
  source: z.literal('gemini'),
  model: z.string(),
  attempts: z.number(),
  stages: StagePayloadSchema,
});

export type StageExecutionState = 'pending' | 'running' | 'done' | 'fallback';

export interface PipelineRunResult {
  source: 'gemini' | 'demo_fallback';
  fallbackActive: boolean;
  fallbackReason?: string;
  model?: string;
  deterministicOverride: true;
  stages: StagePayload;
  evaluation: RuleEvaluation;
  completedAt: string;
}

const CLIENT_TIMEOUT_MS = 18000;

export const PIPELINE_STAGE_META: Array<{
  key: PipelineStageKey;
  label: string;
  description: string;
}> = [
  { key: 'intake', label: 'Intake', description: 'Missing documents check' },
  { key: 'extraction', label: 'Extraction', description: 'Key fields & source snippets' },
  { key: 'policy', label: 'Policy', description: 'Clause matching & caps' },
  { key: 'consistency', label: 'Consistency', description: 'Medical vs. billing alignment' },
  { key: 'fix', label: 'Fix Plan', description: 'Actionable fixes & draft note' },
];

/**
 * Deterministic fallback builder used in Demo Mode or when /api/analyze-claim fails.
 * Always computes math, dates, caps, and notes directly from ruleEngine.ts.
 */
export function buildDeterministicStages(
  claim: ClaimRecord,
  policy: PolicyRecord,
  evaluation: RuleEvaluation,
): StagePayload {
  const missingDocs: string[] = [];
  if (!claim.hasDischargeSummary) missingDocs.push('Signed Discharge Summary (Clause 2.1)');
  if (!claim.documents.some((d) => d.type === 'id_card')) missingDocs.push('Policy ID Card');
  if (!claim.documents.some((d) => d.type === 'itemized_bill')) missingDocs.push('Itemized Bill Schedule');

  const itemizedSum = claim.lineItems.reduce((sum, li) => sum + li.amount, 0);
  const billDiff = Math.abs(claim.statedBillTotal - itemizedSum);

  const matchedClauses = evaluation.openFlags.length > 0
    ? evaluation.openFlags.map((flag) => ({
        code: flag.clauseRef ?? flag.ruleCode,
        finding: `${flag.title} — ${flag.actual}`,
      }))
    : [
        {
          code: 'Clause 4.2',
          finding: `Room rent ${formatINR(claim.roomRentPerDay)}/day is within the ${formatINR(policy.roomRentCapPerDay)}/day cap.`,
        },
        {
          code: 'Clause 5.1',
          finding: `Itemized sum matches stated bill total (${formatINR(claim.statedBillTotal)}).`,
        },
      ];

  const consistencyFindings: string[] = [];
  if (billDiff > 1) {
    consistencyFindings.push(
      `Bill arithmetic gap of ${formatINR(billDiff)} (${formatINR(claim.statedBillTotal)} stated vs. ${formatINR(itemizedSum)} itemized).`,
    );
  }
  const unsupported = claim.lineItems.filter((li) => li.category === 'procedure' && !li.supportedBySummary);
  if (unsupported.length > 0) {
    consistencyFindings.push(
      `${unsupported.length} billed procedure line(s) lack corroboration in the discharge summary (${unsupported.map((u) => u.code).join(', ')}).`,
    );
  }
  if (evaluation.openFlags.some((f) => f.category === 'dates')) {
    consistencyFindings.push(
      `Encounter dates (${formatDateShort(claim.admissionDate)} to ${formatDateShort(claim.dischargeDate)}) violate sequence or coverage term checks.`,
    );
  }
  if (consistencyFindings.length === 0) {
    consistencyFindings.push('Dates, line-item math, and billed procedures align with the attached clinical summary.');
  }

  return {
    intake: {
      summary:
        missingDocs.length === 0
          ? `Packet complete (${claim.documents.length} document(s) verified locally).`
          : `${missingDocs.length} mandatory document(s) missing before submission.`,
      missingDocs,
      statusNote:
        missingDocs.length === 0
          ? 'All required pre-submission records are attached.'
          : 'Attach missing records before transmitting to the payer desk.',
    },
    extraction: {
      summary: `Extracted 4 core billing fields anchored directly to ${claim.id}.`,
      fields: [
        {
          label: 'Patient & Policy',
          value: `${claim.patientName} · ${claim.policyNumber}`,
          sourceSnippet: `${claim.payerName} (${claim.planName})`,
        },
        {
          label: 'Service Dates',
          value: `${formatDateShort(claim.admissionDate)} – ${formatDateShort(claim.dischargeDate)}`,
          sourceSnippet: `Policy term: ${formatDateShort(policy.policyWindowStart)} – ${formatDateShort(policy.policyWindowEnd)}`,
        },
        {
          label: 'Room Rent Rate',
          value: `${formatINR(claim.roomRentPerDay)}/day × ${claim.roomDays} night(s)`,
          sourceSnippet: `Clause 4.2 limit: ${formatINR(policy.roomRentCapPerDay)}/day`,
        },
        {
          label: 'Bill Reconciliation',
          value: `${formatINR(claim.statedBillTotal)} stated / ${formatINR(itemizedSum)} itemized`,
          sourceSnippet: billDiff > 1 ? `Variance: ${formatINR(billDiff)}` : 'Reconciled within ₹1 tolerance',
        },
      ],
    },
    policy: {
      summary:
        evaluation.openFlags.length === 0
          ? `No policy clause violations detected under ${policy.planName}.`
          : `${evaluation.openFlags.length} rule flag(s) matched policy clauses with ${formatINR(evaluation.amountAtRisk)} at risk.`,
      matchedClauses,
    },
    consistency: {
      summary:
        consistencyFindings.length === 1 && evaluation.openFlags.length === 0
          ? 'Clinical record and billing schedule are fully aligned.'
          : `${consistencyFindings.length} clinical/billing alignment item(s) require desk review.`,
      findings: consistencyFindings,
    },
    fix: {
      summary:
        evaluation.openFlags.length === 0
          ? 'Packet is ready for human desk sign-off (₹0 at risk).'
          : `${evaluation.openFlags.length} actionable fix(es) generated to clear ${formatINR(evaluation.amountAtRisk)} at risk.`,
      actionItems:
        evaluation.openFlags.length === 0
          ? ['Complete final human review and submit packet to payer portal.']
          : evaluation.openFlags.map((f) => `[${f.ruleCode}] ${f.suggestedFix}`),
      draftNote:
        evaluation.openFlags.length === 0
          ? `Pre-submission QA complete for ${claim.id}: 0 open flags, 100% readiness, ₹0 at risk.`
          : buildClarificationNote(claim, evaluation),
    },
  };
}

/**
 * Merges LLM output with deterministic ruleEngine.ts results so TypeScript code
 * always overrides dates, totals, policy limits, and INR amounts at risk.
 */
function mergeWithDeterministicRules(
  claim: ClaimRecord,
  policy: PolicyRecord,
  evaluation: RuleEvaluation,
  aiStages: StagePayload,
): StagePayload {
  const deterministic = buildDeterministicStages(claim, policy, evaluation);

  return {
    intake: {
      ...aiStages.intake,
      missingDocs: deterministic.intake.missingDocs,
      statusNote: deterministic.intake.statusNote,
    },
    extraction: {
      ...aiStages.extraction,
      fields: deterministic.extraction.fields,
    },
    policy: {
      summary: deterministic.policy.summary,
      matchedClauses: deterministic.policy.matchedClauses,
    },
    consistency: {
      ...aiStages.consistency,
      findings: Array.from(new Set([...deterministic.consistency.findings, ...aiStages.consistency.findings])).slice(0, 5),
    },
    fix: {
      summary: deterministic.fix.summary,
      actionItems: deterministic.fix.actionItems,
      draftNote: deterministic.fix.draftNote,
    },
  };
}

async function fetchAnalyzeOnce(claim: ClaimRecord, policy: PolicyRecord): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  try {
    return await fetch('/api/analyze-claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        claim: {
          id: claim.id,
          patientName: claim.patientName,
          patientId: claim.patientId,
          policyNumber: claim.policyNumber,
          payerName: claim.payerName,
          planName: claim.planName,
          hospitalWard: claim.hospitalWard,
          attendingDoctor: claim.attendingDoctor,
          serviceCategory: claim.serviceCategory,
          admissionDate: claim.admissionDate,
          dischargeDate: claim.dischargeDate,
          diagnosisSummary: claim.diagnosisSummary,
          statedBillTotal: claim.statedBillTotal,
          roomRentPerDay: claim.roomRentPerDay,
          roomDays: claim.roomDays,
          policyLimit: claim.policyLimit,
          hasDischargeSummary: claim.hasDischargeSummary,
          dischargeSummaryText: claim.dischargeSummaryText,
          lineItems: claim.lineItems.map((li) => ({
            code: li.code,
            description: li.description,
            category: li.category,
            quantity: li.quantity,
            unitPrice: li.unitPrice,
            amount: li.amount,
            supportedBySummary: li.supportedBySummary,
          })),
          documents: claim.documents.map((d) => ({
            type: d.type,
            name: d.name,
            excerpt: d.excerpt,
          })),
        },
        policy: {
          payerName: policy.payerName,
          planName: policy.planName,
          maxClaimLimit: policy.maxClaimLimit,
          roomRentCapPerDay: policy.roomRentCapPerDay,
          policyWindowStart: policy.policyWindowStart,
          policyWindowEnd: policy.policyWindowEnd,
          clauses: policy.clauses.map((c) => ({
            code: c.code,
            title: c.title,
            quote: c.quote,
          })),
        },
      }),
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function runClaimPipeline(
  claim: ClaimRecord,
  policy: PolicyRecord,
  mode: 'demo' | 'live',
): Promise<PipelineRunResult> {
  const evaluation = evaluateClaim(claim, policy);

  if (mode === 'demo') {
    return {
      source: 'demo_fallback',
      fallbackActive: true,
      fallbackReason: 'Offline Demo Mode active — deterministic rule engine only.',
      deterministicOverride: true,
      stages: buildDeterministicStages(claim, policy, evaluation),
      evaluation,
      completedAt: new Date().toISOString(),
    };
  }

  let fallbackReason = 'Unable to reach /api/analyze-claim.';

  // Attempt once + retry once on malformed JSON / Zod validation failure
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await fetchAnalyzeOnce(claim, policy);
      const raw = (await response.json().catch(() => null)) as
        | { ok?: boolean; reason?: string; error?: string }
        | null;

      if (!response.ok) {
        fallbackReason =
          raw?.reason ?? raw?.error ?? `Server returned HTTP ${response.status}.`;
        // Skip retry if server explicitly says key is missing (503) or bad request (400)
        if (response.status === 503 || response.status === 400 || response.status === 404) {
          break;
        }
        continue;
      }

      const validated = AnalyzeApiResponseSchema.safeParse(raw);
      if (validated.success) {
        return {
          source: 'gemini',
          fallbackActive: false,
          model: validated.data.model,
          deterministicOverride: true,
          stages: mergeWithDeterministicRules(claim, policy, evaluation, validated.data.stages),
          evaluation,
          completedAt: new Date().toISOString(),
        };
      }

      fallbackReason = 'AI response failed Zod validation on client.';
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Network error.';
      if (msg.includes('abort')) {
        fallbackReason = 'Analysis request timed out after 18 seconds.';
        break;
      }
      fallbackReason = msg;
    }
  }

  return {
    source: 'demo_fallback',
    fallbackActive: true,
    fallbackReason,
    deterministicOverride: true,
    stages: buildDeterministicStages(claim, policy, evaluation),
    evaluation,
    completedAt: new Date().toISOString(),
  };
}
