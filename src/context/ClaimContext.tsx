import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { SAMPLE_CLAIMS } from '@/data/sampleClaims';
import { evaluateClaim, formatINR } from '@/lib/ruleEngine';
import { exportClaimsReport } from '@/lib/utils';
import type { AppMode, ClaimRecord, ThemeMode } from '@/types/claim';

const STORAGE_KEYS = {
  theme: 'claimready.theme',
  sidebarCollapsed: 'claimready.sidebarCollapsed',
  claims: 'claimready.v2.claims',
  activeClaimId: 'claimready.v2.activeClaimId',
  mode: 'claimready.mode',
  auditLog: 'claimready.v2.auditLog',
} as const;

export type AuditActionType =
  | 'sample_loaded'
  | 'claim_added'
  | 'recheck_run'
  | 'patch_applied'
  | 'bulk_patch'
  | 'report_exported'
  | 'data_reset';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditActionType;
  claimId: string;
  summary: string;
  detail?: string;
}

export interface ToastMessage {
  id: number;
  title: string;
  description?: string;
  tone: 'neutral' | 'success' | 'warning';
}

export interface RecheckDelta {
  claimId: string;
  prevRisk: number;
  nextRisk: number;
  prevScore: number;
  nextScore: number;
  timestamp: number;
}

interface ClaimContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  mode: AppMode;
  toggleMode: () => void;
  setMode: (mode: AppMode) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  claims: ClaimRecord[];
  activeClaimId: string | null;
  setActiveClaimId: (id: string | null) => void;
  addClaim: (claim: ClaimRecord) => void;
  updateClaim: (id: string, updater: (claim: ClaimRecord) => ClaimRecord) => void;
  recheckClaim: (id: string, snapshotPrev?: { risk: number; score: number }) => void;
  lastDelta: RecheckDelta | null;
  clearLastDelta: () => void;
  removeClaim: (id: string) => void;
  loadSampleClaims: () => number;
  loadSingleSampleClaim: (sampleId: string) => ClaimRecord | null;
  exportCurrentReport: () => void;
  resetLocalData: () => void;
  auditLog: AuditLogEntry[];
  logAuditEvent: (action: AuditActionType, claimId: string, summary: string, detail?: string) => void;
  toast: ToastMessage | null;
  dismissToast: () => void;
  notify: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
}

const ClaimContext = createContext<ClaimContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'light' || saved === 'dark') return saved;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function readInitialSidebar(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === 'true';
  } catch {
    return false;
  }
}

function readInitialMode(): AppMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.mode);
    if (saved === 'live' || saved === 'demo') return saved;
  } catch {
    // ignore
  }
  return 'demo';
}

function readInitialClaims(): ClaimRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.claims);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ClaimRecord[]) : [];
  } catch {
    return [];
  }
}

function readInitialActiveId(initialClaims: ClaimRecord[]): string | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.activeClaimId);
    if (saved && initialClaims.some((c) => c.id === saved)) return saved;
  } catch {
    // ignore
  }
  return initialClaims[0]?.id ?? null;
}

function readInitialAuditLog(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.auditLog);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuditLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function ClaimProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [mode, setModeState] = useState<AppMode>(readInitialMode);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialSidebar);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [claims, setClaims] = useState<ClaimRecord[]>(readInitialClaims);
  const [activeClaimId, setActiveClaimIdState] = useState<string | null>(() =>
    readInitialActiveId(readInitialClaims()),
  );
  const [lastDelta, setLastDelta] = useState<RecheckDelta | null>(null);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(readInitialAuditLog);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const notify = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'neutral') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), title, description, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3600);
    },
    [],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, String(sidebarCollapsed));
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.mode, mode);
    } catch {
      // ignore
    }
  }, [mode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.claims, JSON.stringify(claims));
    } catch {
      // ignore
    }
  }, [claims]);

  useEffect(() => {
    try {
      if (activeClaimId) {
        localStorage.setItem(STORAGE_KEYS.activeClaimId, activeClaimId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.activeClaimId);
      }
    } catch {
      // ignore
    }
  }, [activeClaimId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.auditLog, JSON.stringify(auditLog));
    } catch {
      // ignore
    }
  }, [auditLog]);

  const logAuditEvent = useCallback(
    (action: AuditActionType, claimId: string, summary: string, detail?: string) => {
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        action,
        claimId,
        summary,
        detail,
      };
      setAuditLog((prev) => [entry, ...prev].slice(0, 120));
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const setActiveClaimId = useCallback((id: string | null) => {
    setActiveClaimIdState(id);
    setLastDelta(null);
  }, []);

  const clearLastDelta = useCallback(() => {
    setLastDelta(null);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setMode = useCallback(
    (next: AppMode) => {
      setModeState(next);
      if (next === 'live') {
        notify(
          'Live Mode selected',
          'Server-side verification API is offline. Switch back to Demo Mode for instant local QA checks.',
          'warning',
        );
      } else {
        notify('Demo Mode active', 'Running offline with synthetic sample claims — zero data leaves your browser.', 'neutral');
      }
    },
    [notify],
  );

  const toggleMode = useCallback(() => {
    setMode(mode === 'demo' ? 'live' : 'demo');
  }, [mode, setMode]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const addClaim = useCallback(
    (claim: ClaimRecord) => {
      const evaluation = evaluateClaim(claim);
      const enriched: ClaimRecord = {
        ...claim,
        lastCheckedAt: new Date().toISOString(),
        previousAmountAtRisk: evaluation.amountAtRisk,
        previousReadinessScore: evaluation.readinessScore,
      };
      setClaims((prev) => [enriched, ...prev.filter((c) => c.id !== claim.id)]);
      setActiveClaimIdState(enriched.id);
      setLastDelta(null);
      logAuditEvent(
        'claim_added',
        enriched.id,
        `Added draft claim for ${enriched.patientName}`,
        `${evaluation.openFlags.length} open flag(s) · ${evaluation.readinessScore}% ready`,
      );
      notify(
        `${enriched.id} checked`,
        `${evaluation.openFlags.length} open flag(s) · ${evaluation.readinessScore}% ready`,
        evaluation.openFlags.length === 0 ? 'success' : 'warning',
      );
    },
    [notify, logAuditEvent],
  );

  const updateClaim = useCallback((id: string, updater: (claim: ClaimRecord) => ClaimRecord) => {
    setClaims((prev) =>
      prev.map((claim) => {
        if (claim.id !== id) return claim;
        const prevEval = evaluateClaim(claim);
        const updated = updater(claim);
        return {
          ...updated,
          previousAmountAtRisk:
            claim.previousAmountAtRisk !== undefined ? claim.previousAmountAtRisk : prevEval.amountAtRisk,
          previousReadinessScore:
            claim.previousReadinessScore !== undefined ? claim.previousReadinessScore : prevEval.readinessScore,
        };
      }),
    );
  }, []);

  const recheckClaim = useCallback(
    (id: string, snapshotPrev?: { risk: number; score: number }) => {
      setClaims((prev) => {
        const target = prev.find((c) => c.id === id);
        if (!target) return prev;
        const nextEval = evaluateClaim(target);
        const prevRisk = snapshotPrev?.risk ?? target.previousAmountAtRisk ?? nextEval.amountAtRisk;
        const prevScore = snapshotPrev?.score ?? target.previousReadinessScore ?? nextEval.readinessScore;

        setLastDelta({
          claimId: id,
          prevRisk,
          nextRisk: nextEval.amountAtRisk,
          prevScore,
          nextScore: nextEval.readinessScore,
          timestamp: Date.now(),
        });

        const riskDropped = prevRisk > nextEval.amountAtRisk;
        logAuditEvent(
          'recheck_run',
          id,
          `Re-checked rule engine (${nextEval.readinessScore}% ready)`,
          riskDropped
            ? `Amount at Risk ${formatINR(prevRisk)} → ${formatINR(nextEval.amountAtRisk)}`
            : `${nextEval.openFlags.length} open flag(s) · ${formatINR(nextEval.amountAtRisk)} at risk`,
        );
        notify(
          riskDropped ? 'Amount at Risk reduced' : 'Claim re-checked',
          riskDropped
            ? `${formatINR(prevRisk)} → ${formatINR(nextEval.amountAtRisk)} · ${nextEval.readinessScore}% ready`
            : `${nextEval.openFlags.length} open flag(s) · ${nextEval.readinessScore}% ready`,
          nextEval.openFlags.length === 0 ? 'success' : riskDropped ? 'success' : 'neutral',
        );

        return prev.map((c) =>
          c.id === id
            ? {
                ...c,
                lastCheckedAt: new Date().toISOString(),
                previousAmountAtRisk: nextEval.amountAtRisk,
                previousReadinessScore: nextEval.readinessScore,
              }
            : c,
        );
      });
    },
    [notify, logAuditEvent],
  );

  const removeClaim = useCallback(
    (id: string) => {
      setClaims((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeClaimId === id) {
          setActiveClaimIdState(next[0]?.id ?? null);
        }
        return next;
      });
      setLastDelta(null);
      notify('Claim removed', `${id} removed from local browser storage.`, 'neutral');
    },
    [activeClaimId, notify],
  );

  const loadSingleSampleClaim = useCallback(
    (sampleId: string): ClaimRecord | null => {
      const sample = SAMPLE_CLAIMS.find((c) => c.id === sampleId);
      if (!sample) return null;
      const evaluation = evaluateClaim(sample);
      const clone: ClaimRecord = {
        ...sample,
        lineItems: sample.lineItems.map((li) => ({ ...li })),
        documents: sample.documents.map((d) => ({ ...d })),
        lastCheckedAt: new Date().toISOString(),
        previousAmountAtRisk: evaluation.amountAtRisk,
        previousReadinessScore: evaluation.readinessScore,
      };
      setClaims((prev) => [clone, ...prev.filter((c) => c.id !== clone.id)]);
      setActiveClaimIdState(clone.id);
      setLastDelta(null);
      setModeState('demo');
      logAuditEvent(
        'sample_loaded',
        clone.id,
        `Loaded synthetic packet ${clone.id}`,
        `${evaluation.openFlags.length} open flag(s) · ${formatINR(evaluation.amountAtRisk)} at risk`,
      );
      notify(
        `Loaded ${clone.id}`,
        `${clone.patientName} · ${evaluation.openFlags.length} open flag(s)`,
        evaluation.openFlags.length === 0 ? 'success' : 'warning',
      );
      return clone;
    },
    [notify, logAuditEvent],
  );

  const loadSampleClaims = useCallback((): number => {
    const existingIds = new Set(claims.map((c) => c.id));
    const missing = SAMPLE_CLAIMS.filter((s) => !existingIds.has(s.id));
    if (missing.length === 0) {
      setActiveClaimIdState(claims[0]?.id ?? SAMPLE_CLAIMS[0].id);
      notify('All sample claims loaded', 'CLM-1041, CLM-1042, and CLM-1043 are active in your workspace.', 'neutral');
      return 0;
    }
    const prepared = missing.map((sample) => {
      const evaluation = evaluateClaim(sample);
      return {
        ...sample,
        lineItems: sample.lineItems.map((li) => ({ ...li })),
        documents: sample.documents.map((d) => ({ ...d })),
        lastCheckedAt: new Date().toISOString(),
        previousAmountAtRisk: evaluation.amountAtRisk,
        previousReadinessScore: evaluation.readinessScore,
      };
    });
    const updated = [...prepared, ...claims];
    setClaims(updated);
    setActiveClaimIdState(prepared.find((c) => c.id === 'CLM-1042')?.id ?? prepared[0].id);
    setLastDelta(null);
    setModeState('demo');
    logAuditEvent(
      'sample_loaded',
      'WORKSPACE',
      `Loaded ${missing.length} synthetic sample claim(s)`,
      missing.map((m) => m.id).join(', '),
    );
    notify(
      missing.length === 3 ? 'Loaded 3 sample claims' : `Loaded ${missing.length} sample claim(s)`,
      'Ready for offline pre-submission QA review.',
      'success',
    );
    return missing.length;
  }, [claims, notify, logAuditEvent]);

  const exportCurrentReport = useCallback(() => {
    const active = claims.find((c) => c.id === activeClaimId) ?? claims[0] ?? null;
    exportClaimsReport(claims, mode, active?.id ?? null);
    logAuditEvent(
      'report_exported',
      active?.id ?? 'WORKSPACE',
      active
        ? `Exported active QA report for ${active.id} (${claims.length} total)`
        : `Exported empty JSON QA report`,
    );
    notify(
      'Report exported',
      active
        ? `Downloaded JSON report for ${active.id} (flags, readiness score, and INR risk).`
        : 'Downloaded empty JSON QA report snapshot.',
      'success',
    );
  }, [claims, mode, activeClaimId, notify, logAuditEvent]);

  const resetLocalData = useCallback(() => {
    setClaims([]);
    setActiveClaimIdState(null);
    setSearchQuery('');
    setLastDelta(null);
    setAuditLog([
      {
        id: `aud-${Date.now()}-reset`,
        timestamp: new Date().toISOString(),
        action: 'data_reset',
        claimId: 'WORKSPACE',
        summary: 'Local synthetic claims cleared',
        detail: 'Audit log reset to clean session baseline.',
      },
    ]);
    try {
      localStorage.removeItem(STORAGE_KEYS.claims);
      localStorage.removeItem(STORAGE_KEYS.activeClaimId);
    } catch {
      // ignore
    }
    notify('Local data reset', 'Cleared all synthetic claims and active search filters.', 'neutral');
  }, [notify]);

  const value = useMemo<ClaimContextValue>(
    () => ({
      theme,
      toggleTheme,
      mode,
      toggleMode,
      setMode,
      sidebarCollapsed,
      toggleSidebar,
      mobileMenuOpen,
      setMobileMenuOpen,
      searchQuery,
      setSearchQuery,
      claims,
      activeClaimId,
      setActiveClaimId,
      addClaim,
      updateClaim,
      recheckClaim,
      lastDelta,
      clearLastDelta,
      removeClaim,
      loadSampleClaims,
      loadSingleSampleClaim,
      exportCurrentReport,
      resetLocalData,
      auditLog,
      logAuditEvent,
      toast,
      dismissToast,
      notify,
    }),
    [
      theme,
      toggleTheme,
      mode,
      toggleMode,
      setMode,
      sidebarCollapsed,
      toggleSidebar,
      mobileMenuOpen,
      searchQuery,
      claims,
      activeClaimId,
      setActiveClaimId,
      addClaim,
      updateClaim,
      recheckClaim,
      lastDelta,
      clearLastDelta,
      removeClaim,
      loadSampleClaims,
      loadSingleSampleClaim,
      exportCurrentReport,
      resetLocalData,
      auditLog,
      logAuditEvent,
      toast,
      dismissToast,
      notify,
    ],
  );

  return <ClaimContext.Provider value={value}>{children}</ClaimContext.Provider>;
}

export function useClaims(): ClaimContextValue {
  const ctx = useContext(ClaimContext);
  if (!ctx) {
    throw new Error('useClaims must be used inside ClaimProvider');
  }
  return ctx;
}
