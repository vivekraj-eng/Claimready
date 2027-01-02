import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  ClipboardCheck,
  DatabaseBackup,
  FilePlus2,
  FolderOpen,
  History,
  PieChart as PieChartIcon,
  WifiOff,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { evaluateClaim, formatDateShort, formatINR } from '@/lib/ruleEngine';

const STATUS_COLORS = {
  ready: '#166534',
  needs_review: '#D99B26',
  flagged: '#B91C1C',
} as const;

export function DashboardPage() {
  const { claims, mode, setMode, loadSampleClaims, setActiveClaimId } = useClaims();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const hoverMotion = prefersReducedMotion ? undefined : { y: -2 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.98 };
  const cardEnter = (idx: number) =>
    prefersReducedMotion
      ? undefined
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.24, delay: idx * 0.05, ease: 'easeOut' },
        };

  const evaluations = claims.map((claim) => ({ claim, evaluation: evaluateClaim(claim) }));
  const readyCount = evaluations.filter((e) => e.evaluation.status === 'ready').length;
  const openRiskTotal = evaluations.reduce((sum, e) => sum + e.evaluation.amountAtRisk, 0);
  const flaggedCount = evaluations.filter((e) => e.evaluation.status === 'flagged').length;
  const needsReviewCount = evaluations.filter((e) => e.evaluation.status === 'needs_review').length;

  // Live Risk by Rule Category (zero invented stats)
  const riskByCategory = (() => {
    let roomCap = 0;
    let billMath = 0;
    let missingDocsCount = 0;
    let unsupportedProc = 0;

    for (const { evaluation } of evaluations) {
      for (const flag of evaluation.openFlags) {
        if (flag.ruleCode === 'CAP-402' || flag.ruleCode === 'CAP-405') roomCap += flag.amountAtRisk;
        else if (flag.ruleCode === 'TOT-501') billMath += flag.amountAtRisk;
        else if (flag.ruleCode === 'DOC-001') missingDocsCount += 1;
        else if (flag.ruleCode === 'CLN-603') unsupportedProc += flag.amountAtRisk;
      }
    }

    return [
      { label: 'Room Cap', code: 'CAP-402', amount: roomCap, fill: '#4A2E1B' },
      { label: 'Bill Math', code: 'TOT-501', amount: billMath, fill: '#D99B26' },
      { label: 'Unsup. Proc', code: 'CLN-603', amount: unsupportedProc, fill: '#7C4D2B' },
      { label: 'Missing Docs', code: 'DOC-001', amount: missingDocsCount, fill: '#B45309', isCount: true },
    ];
  })();

  const statusChartData = [
    { name: 'Ready', value: readyCount, color: STATUS_COLORS.ready },
    { name: 'Needs Review', value: needsReviewCount, color: STATUS_COLORS.needs_review },
    { name: 'High Risk', value: flaggedCount, color: STATUS_COLORS.flagged },
  ].filter((d) => d.value > 0);

  const openInReview = (id: string) => {
    setActiveClaimId(id);
    navigate('/review');
  };

  return (
    <div className="space-y-6">
      {mode === 'live' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-amber-border bg-status-amber-bg px-4 py-3 text-sm text-status-amber-text">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Live verification API falls back automatically when unconfigured. Switch to{' '}
              <strong>Demo Mode</strong> for instant offline QA.
            </span>
          </div>
          <motion.button
            type="button"
            whileHover={hoverMotion}
            whileTap={tapMotion}
            onClick={() => setMode('demo')}
            className="inline-flex items-center gap-1.5 rounded-control border border-status-amber-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <WifiOff className="h-3.5 w-3.5" />
            Use Demo Mode
          </motion.button>
        </div>
      )}

      {/* Header card */}
      <motion.section
        {...cardEnter(0)}
        className="rounded-card border border-border bg-surface-elevated p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-accent">
              Hospital Pre-Submission Claim Desk
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
              Catch <span className="highlight-mark">preventable denials</span> before packets leave your desk using{' '}
              <span className="highlight-mark">deterministic math checks</span> and policy caps.{' '}
              <strong>Zero patient data leaves your browser</strong> in Demo Mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              type="button"
              whileHover={hoverMotion}
              whileTap={tapMotion}
              onClick={loadSampleClaims}
              className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text-primary transition-colors hover:border-ambermark-border hover:bg-surface-muted"
            >
              <DatabaseBackup className="h-4 w-4 text-ambermark" />
              Load Sample Claims
            </motion.button>
            <motion.div whileHover={hoverMotion} whileTap={tapMotion}>
              <Link
                to="/new"
                className="inline-flex items-center gap-2 rounded-control bg-accent px-3.5 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
              >
                <FilePlus2 className="h-4 w-4" />
                New Claim
              </Link>
            </motion.div>
          </div>
        </div>
      </motion.section>

      {/* Honest live KPIs with animated count transitions */}
      <section aria-label="Workspace counts" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <motion.div
          {...cardEnter(1)}
          whileHover={hoverMotion}
          className="rounded-card border border-border bg-surface-elevated p-5 transition-colors hover:border-ambermark-border"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Loaded Claims</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-accent">
            <AnimatedNumber value={claims.length} />
          </p>
          <p className="mt-1 text-xs text-text-muted">Stored locally in browser</p>
        </motion.div>

        <motion.div
          {...cardEnter(2)}
          whileHover={hoverMotion}
          className="rounded-card border border-border bg-surface-elevated p-5 transition-colors hover:border-ambermark-border"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Ready Packets</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-status-green-text">
            <AnimatedNumber value={readyCount} />
          </p>
          <p className="mt-1 text-xs text-text-muted">Passed every QA rule</p>
        </motion.div>

        <motion.div
          {...cardEnter(3)}
          whileHover={hoverMotion}
          className="rounded-card border border-border bg-surface-elevated p-5 transition-colors hover:border-ambermark-border"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Review / High Risk</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-text-primary">
            <AnimatedNumber value={needsReviewCount} /> / <AnimatedNumber value={flaggedCount} />
          </p>
          <p className="mt-1 text-xs text-text-muted">Packets with open flags</p>
        </motion.div>

        <motion.div
          {...cardEnter(4)}
          whileHover={hoverMotion}
          className="rounded-card border border-ambermark-border/60 bg-surface-elevated p-5 transition-colors hover:border-ambermark-border"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Amount at Risk</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">
            <span className="highlight-mark">
              <AnimatedNumber value={openRiskTotal} format={formatINR} />
            </span>
          </p>
          <p className="mt-1 text-xs text-text-muted">Total flagged INR exposure</p>
        </motion.div>
      </section>

      {/* Interactive Recharts Analytics Row */}
      {claims.length > 0 && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Risk by Rule Category BarChart */}
          <motion.div
            {...cardEnter(5)}
            className="rounded-card border border-border bg-surface-elevated p-5 lg:col-span-7"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-ambermark" />
                <h3 className="text-sm font-semibold text-accent">Risk by Rule Category</h3>
              </div>
              <span className="text-[11px] text-text-muted">INR exposure (CAP / TOT / CLN) &amp; doc count</span>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={riskByCategory} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : String(v))}
                />
                <Tooltip
                  cursor={{ fill: 'var(--bg-muted)' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                  formatter={(value: number, _name: string, props: { payload?: { isCount?: boolean; code?: string } }) =>
                    props.payload?.isCount
                      ? [`${value} missing doc(s)`, props.payload.code ?? 'DOC-001']
                      : [formatINR(value), props.payload?.code ?? 'Risk']
                  }
                />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={54}>
                  {riskByCategory.map((entry) => (
                    <Cell key={entry.code} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </motion.div>

          {/* Status Breakdown Donut PieChart */}
          <motion.div
            {...cardEnter(6)}
            className="flex flex-col rounded-card border border-border bg-surface-elevated p-5 lg:col-span-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PieChartIcon className="h-4 w-4 text-ambermark" />
                <h3 className="text-sm font-semibold text-accent">Claim Status Breakdown</h3>
              </div>
              <span className="text-[11px] text-text-muted">{claims.length} total</span>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center sm:flex-row sm:gap-4">
              <div className="w-full max-w-[220px]">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                      stroke="var(--bg-elevated)"
                      strokeWidth={2}
                    >
                      {statusChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                        borderRadius: '10px',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                      formatter={(value: number, name: string) => [`${value} claim(s)`, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2 text-xs">
                {[
                  { label: 'Ready', count: readyCount, color: STATUS_COLORS.ready },
                  { label: 'Needs Review', count: needsReviewCount, color: STATUS_COLORS.needs_review },
                  { label: 'High Risk', count: flaggedCount, color: STATUS_COLORS.flagged },
                ].map((item) => (
                  <li key={item.label} className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-text-secondary">{item.label}</span>
                    <span className="font-semibold text-text-primary">{item.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        </section>
      )}

      {claims.length === 0 ? (
        <motion.section
          {...cardEnter(5)}
          className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-12 text-center"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-ambermark">
            <FolderOpen className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-accent">No claims loaded yet</h3>
          <p className="mt-1.5 max-w-md text-sm text-text-secondary">
            Load the 3 synthetic sample packets (<strong>CLM-1041</strong>, <strong>CLM-1042</strong>, <strong>CLM-1043</strong>) to explore live risk charts, quick fixes, and split-screen evidence review.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <motion.button
              type="button"
              whileHover={hoverMotion}
              whileTap={tapMotion}
              onClick={loadSampleClaims}
              className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <DatabaseBackup className="h-4 w-4" />
              Load 3 Sample Claims
            </motion.button>
            <motion.div whileHover={hoverMotion} whileTap={tapMotion}>
              <Link
                to="/new"
                className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:border-ambermark-border hover:bg-surface-muted"
              >
                <FilePlus2 className="h-4 w-4" />
                Create Draft Claim
              </Link>
            </motion.div>
          </div>
        </motion.section>
      ) : (
        <motion.section
          {...cardEnter(7)}
          className="overflow-hidden rounded-card border border-border bg-surface-elevated"
        >
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-ambermark" />
              <h3 className="text-sm font-semibold text-accent">Active Claim Queue</h3>
            </div>
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-colors hover:text-accent-hover"
            >
              <History className="h-3.5 w-3.5" />
              View all in History
            </Link>
          </div>
          <div className="divide-y divide-border">
            {evaluations.slice(0, 6).map(({ claim, evaluation }) => (
              <div
                key={claim.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface-muted/40 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-accent">{claim.id}</span>
                    <StatusBadge status={evaluation.status} />
                    <span className="highlight-mark text-[11px]">
                      {evaluation.readinessScore}% Ready
                    </span>
                  </div>
                  <p className="truncate text-sm font-medium text-text-primary">{claim.patientName}</p>
                  <p className="truncate text-xs text-text-muted">
                    {claim.policyNumber} · {claim.serviceCategory} · {formatDateShort(claim.admissionDate)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-semibold text-text-primary">
                      {formatINR(claim.statedBillTotal)}
                    </p>
                    {evaluation.amountAtRisk > 0 && (
                      <p className="text-[11px] font-semibold text-status-red-text">
                        Risk: {formatINR(evaluation.amountAtRisk)}
                      </p>
                    )}
                  </div>
                  <motion.button
                    type="button"
                    whileHover={hoverMotion}
                    whileTap={tapMotion}
                    onClick={() => openInReview(claim.id)}
                    className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-ambermark-border hover:bg-surface-muted"
                  >
                    Open Review
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      )}
    </div>
  );
}
