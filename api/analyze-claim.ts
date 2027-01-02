import { z } from 'zod';

const RequestSchema = z.object({
  claim: z.object({
    id: z.string().min(1),
    patientName: z.string(),
    patientId: z.string(),
    policyNumber: z.string(),
    payerName: z.string(),
    planName: z.string(),
    hospitalWard: z.string(),
    attendingDoctor: z.string(),
    serviceCategory: z.string(),
    admissionDate: z.string(),
    dischargeDate: z.string(),
    diagnosisSummary: z.string(),
    statedBillTotal: z.number(),
    roomRentPerDay: z.number(),
    roomDays: z.number(),
    policyLimit: z.number(),
    hasDischargeSummary: z.boolean(),
    dischargeSummaryText: z.string(),
    lineItems: z.array(
      z.object({
        code: z.string(),
        description: z.string(),
        category: z.string(),
        quantity: z.number(),
        unitPrice: z.number(),
        amount: z.number(),
        supportedBySummary: z.boolean(),
      }),
    ),
    documents: z.array(
      z.object({
        type: z.string(),
        name: z.string(),
        excerpt: z.string().optional(),
      }),
    ),
  }),
  policy: z.object({
    payerName: z.string(),
    planName: z.string(),
    maxClaimLimit: z.number(),
    roomRentCapPerDay: z.number(),
    policyWindowStart: z.string(),
    policyWindowEnd: z.string(),
    clauses: z.array(
      z.object({
        code: z.string(),
        title: z.string(),
        quote: z.string(),
      }),
    ),
  }),
});

const StagePayloadSchema = z.object({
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

type MinimalReq = {
  method?: string;
  body?: unknown;
};

type MinimalRes = {
  status: (code: number) => MinimalRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
};

const GEMINI_TIMEOUT_MS = 15000;
const GEMINI_MODEL = 'gemini-2.0-flash';

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

async function callGemini(apiKey: string, prompt: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Gemini returned empty candidate content.');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: MinimalReq, res: MinimalRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed. Use POST.' });
    return;
  }

  let rawBody: unknown = req.body;
  if (typeof rawBody === 'string') {
    try {
      rawBody = JSON.parse(rawBody);
    } catch {
      res.status(400).json({
        ok: false,
        fallbackRecommended: true,
        error: 'Malformed JSON request body.',
      });
      return;
    }
  }

  const parsedInput = RequestSchema.safeParse(rawBody);
  if (!parsedInput.success) {
    res.status(400).json({
      ok: false,
      fallbackRecommended: true,
      error: 'Invalid claim analysis request payload.',
    });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      ok: false,
      fallbackRecommended: true,
      reason: 'GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const { claim, policy } = parsedInput.data;

  const basePrompt = [
    'You are ClaimReady, a hospital pre-submission claim QA assistant.',
    'STRICT RULES:',
    '- Never approve or reject claims. Provide pre-submission QA guidance only.',
    '- Do NOT invent statistics, external facts, or unprovided diagnoses.',
    '- Return STRICT JSON matching this exact shape with zero extra commentary:',
    JSON.stringify({
      intake: { summary: 'string', missingDocs: ['string'], statusNote: 'string' },
      extraction: {
        summary: 'string',
        fields: [{ label: 'string', value: 'string', sourceSnippet: 'string' }],
      },
      policy: {
        summary: 'string',
        matchedClauses: [{ code: 'Clause X.Y', finding: 'string' }],
      },
      consistency: { summary: 'string', findings: ['string'] },
      fix: { summary: 'string', actionItems: ['string'], draftNote: 'string' },
    }),
    '',
    'Claim JSON:',
    JSON.stringify(claim),
    '',
    'Policy JSON:',
    JSON.stringify(policy),
  ].join('\n');

  let lastError = 'Invalid AI response format.';

  // Attempt 1 + single retry on invalid JSON or Zod schema failure
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const prompt =
      attempt === 1
        ? basePrompt
        : `${basePrompt}\n\nPREVIOUS OUTPUT FAILED VALIDATION (${lastError}). Return valid JSON matching every required key and array type strictly.`;

    try {
      const rawText = await callGemini(apiKey, prompt);
      const jsonText = extractJsonText(rawText);
      const rawJson = JSON.parse(jsonText);
      const validated = StagePayloadSchema.safeParse(rawJson);

      if (validated.success) {
        res.status(200).json({
          ok: true,
          source: 'gemini',
          model: GEMINI_MODEL,
          attempts: attempt,
          stages: validated.data,
        });
        return;
      }

      lastError = 'Schema validation failed for 5-stage response.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Request failed.';
      if (message.includes('aborted')) {
        lastError = 'Gemini request timed out after 15 seconds.';
        break;
      }
      lastError = message.includes('JSON') ? 'Gemini returned malformed JSON.' : message;
    }
  }

  res.status(502).json({
    ok: false,
    fallbackRecommended: true,
    reason: lastError,
  });
}
