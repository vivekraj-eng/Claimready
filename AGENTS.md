# ClaimReady Workspace Rules (Solo Hackathon Build)

## Product & Honesty Rules
- User: Hospital insurance desk staff. Pre-submission claim QA only; never approve or reject claims.
- Synthetic/made-up patient data only. Never invent statistics, accuracy claims, or test results.
- Always keep a one-click "Demo mode" fallback using 3 built-in sample claims so the app works offline or without API keys.

## Design System (Apple-like, Zero Gradients)
- Solid colors only. NO gradients anywhere.
- Light mode: off-white canvas (#F5F5F7), white cards (#FFFFFF), hairline borders, near-black text (#111827).
- Dark mode: deep charcoal canvas, elevated solid dark cards, subtle borders, crisp high-contrast text.
- One primary blue accent; red/amber/green ONLY for status badges and risk flags.
- Font: Inter. Icons: lucide-react on every navigation item, top-bar control, and action button.
- Layout: Collapsible left sidebar (7 working routes) + sticky top bar (breadcrumb, global search bar, Demo Mode indicator, Light/Dark toggle, and 3-stack quick actions menu).
- Motion: Framer Motion for smooth page transitions, card entries, and live agent-stage timeline; one subtle background grid with drifting dots that respects prefers-reduced-motion.

## Tech & Reliability Guardrails
- Stack: React + Vite + TypeScript + Tailwind + shadcn/ui + Framer Motion + Recharts + React Router.
- Gemini API calls MUST run only inside Vercel serverless `/api/*` routes using environment variables. Never expose API keys in the browser.
- Deterministic checks (dates, totals, policy limits) run in plain TypeScript, NOT via the LLM.
- Validate every AI response with `zod`; retry once on failure, then show a clear error state and Demo Mode option.
- Add per-page React Error Boundaries, file type/size limits, and API timeouts.
- Include `vercel.json` SPA rewrites that do NOT break `/api/*` routes.
- Pin package versions, commit the lockfile, and never leave "coming soon" stubs or dead buttons.

## Build Discipline
- Run `npm run build` after every major step and fix ALL TypeScript/build errors before continuing.
- Do not rewrite working files unnecessarily; make minimal, scoped edits.
