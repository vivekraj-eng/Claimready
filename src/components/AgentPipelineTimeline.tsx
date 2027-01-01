import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Loader2,
  Play,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import {
  PIPELINE_STAGE_META,
  type PipelineRunResult,
  type PipelineStageKey,
  type StageExecutionState,
} from '@/lib/aiPipeline';
import { cn } from '@/lib/utils';

interface AgentPipelineTimelineProps {
  stageStates: Record<PipelineStageKey, StageExecutionState>;
  result: PipelineRunResult | null;
  running: boolean;
  onRun: () => void;
}

const STATE_BADGE: Record<StageExecutionState, { label: string; className: string }> = {
  pending: {
    label: 'Pending',
    className: 'border-border bg-surface-muted text-text-muted',
  },
  running: {
    label: 'Running',
    className: 'border-accent/40 bg-accent-soft text-accent',
  },
  done: {
    label: 'Done',
    className: 'border-status-green-border bg-status-green-bg text-status-green-text',
  },
  fallback: {
    label: 'Fallback',
    className: 'border-status-amber-border bg-status-amber-bg text-status-amber-text',
  },
};

export function AgentPipelineTimeline({
  stageStates,
  result,
  running,
  onRun,
}: AgentPipelineTimelineProps) {
  const prefersReducedMotion = useReducedMotion();
  const [expandedKey, setExpandedKey] = useState<PipelineStageKey | null>(null);

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  const renderStageDetails = (key: PipelineStageKey) => {
    if (!result) return null;
    const data = result.stages[key];

    if (key === 'intake') {
      const intake = data as PipelineRunResult['stages']['intake'];
      return (
        <div className="space-y-1.5 text-xs text-text-secondary">
          <p>{intake.statusNote}</p>
          {intake.missingDocs.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-status-red-text">
              {intake.missingDocs.map((doc) => (
                <li key={doc}>{doc}</li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    if (key === 'extraction') {
      const extraction = data as PipelineRunResult['stages']['extraction'];
      return (
        <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          {extraction.fields.map((field) => (
            <div key={field.label} className="rounded-control border border-border bg-surface-elevated p-2">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                {field.label}
              </dt>
              <dd className="mt-0.5 font-medium text-text-primary">{field.value}</dd>
              <dd className="mt-0.5 text-[11px] text-text-muted">{field.sourceSnippet}</dd>
            </div>
          ))}
        </dl>
      );
    }

    if (key === 'policy') {
      const policyStage = data as PipelineRunResult['stages']['policy'];
      return (
        <ul className="space-y-1.5 text-xs">
          {policyStage.matchedClauses.map((item) => (
            <li key={`${item.code}-${item.finding}`} className="rounded-control border border-border bg-surface-elevated px-2.5 py-2">
              <span className="font-mono font-semibold text-accent">{item.code}</span>{' '}
              <span className="text-text-secondary">{item.finding}</span>
            </li>
          ))}
        </ul>
      );
    }

    if (key === 'consistency') {
      const consistency = data as PipelineRunResult['stages']['consistency'];
      return (
        <ul className="list-disc space-y-1 pl-4 text-xs text-text-secondary">
          {consistency.findings.map((finding) => (
            <li key={finding}>{finding}</li>
          ))}
        </ul>
      );
    }

    const fix = data as PipelineRunResult['stages']['fix'];
    return (
      <div className="space-y-2 text-xs">
        <ul className="list-disc space-y-1 pl-4 text-text-secondary">
          {fix.actionItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    );
  };

  const renderStageSummary = (key: PipelineStageKey) => {
    if (!result) return null;
    return result.stages[key].summary;
  };

  return (
    <section className="overflow-hidden rounded-card border border-border bg-surface-elevated">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-text-primary">
              Live QA Pipeline Timeline
            </h3>
            {result?.fallbackActive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-status-amber-border bg-status-amber-bg px-2.5 py-0.5 text-[11px] font-semibold text-status-amber-text">
                <WifiOff className="h-3 w-3" />
                Demo Mode — Fallback Active
              </span>
            )}
            {result && !result.fallbackActive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-status-green-border bg-status-green-bg px-2.5 py-0.5 text-[11px] font-semibold text-status-green-text">
                <ShieldCheck className="h-3 w-3" />
                Gemini + Rule Override
              </span>
            )}
          </div>
          <p className="text-xs text-text-muted">
            Deterministic TypeScript rules always override LLM dates, totals, and policy caps.
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={hoverMotion}
          whileTap={tapMotion}
          disabled={running}
          onClick={onRun}
          className="inline-flex h-8 items-center gap-1.5 rounded-control bg-accent px-3.5 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {running ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          {running ? 'Running Pipeline...' : result ? 'Re-run Pipeline' : 'Run QA Pipeline'}
        </motion.button>
      </div>

      {result?.fallbackActive && result.fallbackReason && (
        <div className="flex items-start gap-2 border-b border-status-amber-border bg-status-amber-bg px-5 py-2.5 text-xs text-status-amber-text">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{result.fallbackReason} Showing verified deterministic rule-engine results.</span>
        </div>
      )}

      <ol className="divide-y divide-border">
        {PIPELINE_STAGE_META.map((stage, idx) => {
          const state = stageStates[stage.key];
          const badge = STATE_BADGE[state];
          const summary = state === 'done' || state === 'fallback' ? renderStageSummary(stage.key) : null;
          const isExpanded = expandedKey === stage.key && summary !== null;

          return (
            <motion.li
              key={stage.key}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16, delay: prefersReducedMotion ? 0 : idx * 0.03 }}
              className="bg-surface-elevated"
            >
              <button
                type="button"
                disabled={!summary}
                onClick={() => setExpandedKey((prev) => (prev === stage.key ? null : stage.key))}
                className={cn(
                  'flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors',
                  summary ? 'hover:bg-surface-muted/40' : 'cursor-default',
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                    {state === 'pending' && <Circle className="h-4 w-4 text-text-muted" />}
                    {state === 'running' && <Loader2 className="h-4 w-4 animate-spin text-accent" />}
                    {state === 'done' && <CheckCircle2 className="h-4 w-4 text-status-green-text" />}
                    {state === 'fallback' && <AlertTriangle className="h-4 w-4 text-status-amber-text" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-text-primary">
                        {idx + 1}. {stage.label}
                      </span>
                      <span className="hidden text-[11px] text-text-muted sm:inline">
                        {stage.description}
                      </span>
                    </div>
                    {summary && (
                      <p className="mt-0.5 truncate text-xs text-text-secondary">{summary}</p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                      badge.className,
                    )}
                  >
                    {badge.label}
                  </span>
                  {summary &&
                    (isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 text-text-muted" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
                    ))}
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                    className="overflow-hidden border-t border-border bg-surface px-5 py-3"
                  >
                    {renderStageDetails(stage.key)}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
