import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SAMPLE_CLAIMS } from '@/data/sampleClaims';
import { exportClaimsReport } from '@/lib/utils';
import type { AppMode, ClaimRecord, ThemeMode } from '@/types/claim';

const STORAGE_KEYS = {
  theme: 'claimready.theme',
  sidebarCollapsed: 'claimready.sidebarCollapsed',
  claims: 'claimready.claims',
  mode: 'claimready.mode',
} as const;

export interface ToastMessage {
  id: number;
  title: string;
  description?: string;
  tone: 'neutral' | 'success' | 'warning';
}

interface AppContextValue {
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
  removeClaim: (id: string) => void;
  loadSampleClaims: () => number;
  exportCurrentReport: () => void;
  resetLocalData: () => void;
  toast: ToastMessage | null;
  dismissToast: () => void;
  notify: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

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

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [mode, setModeState] = useState<AppMode>(readInitialMode);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialSidebar);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [claims, setClaims] = useState<ClaimRecord[]>(readInitialClaims);
  const [activeClaimId, setActiveClaimId] = useState<string | null>(() => {
    const initial = readInitialClaims();
    return initial[0]?.id ?? null;
  });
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
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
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
          'Server-side /api/* Gemini routes are not wired yet in Build Step 1. Switch back to Demo Mode for offline QA.',
          'warning',
        );
      } else {
        notify('Demo Mode active', 'Using local synthetic data with zero API calls.', 'neutral');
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
      setClaims((prev) => [claim, ...prev.filter((c) => c.id !== claim.id)]);
      setActiveClaimId(claim.id);
      notify('Claim saved locally', `${claim.id} is ready for pre-submission QA checks.`, 'success');
    },
    [notify],
  );

  const removeClaim = useCallback(
    (id: string) => {
      setClaims((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeClaimId === id) {
          setActiveClaimId(next[0]?.id ?? null);
        }
        return next;
      });
      notify('Claim removed', `${id} was removed from local workspace storage.`, 'neutral');
    },
    [activeClaimId, notify],
  );

  const loadSampleClaims = useCallback((): number => {
    const existingIds = new Set(claims.map((c) => c.id));
    const missing = SAMPLE_CLAIMS.filter((s) => !existingIds.has(s.id));
    if (missing.length === 0) {
      setActiveClaimId(claims[0]?.id ?? SAMPLE_CLAIMS[0].id);
      notify('Sample claims already loaded', 'All 3 synthetic demo claims are currently in your workspace.', 'neutral');
      return 0;
    }
    const updated = [...missing, ...claims];
    setClaims(updated);
    setActiveClaimId(missing[0].id);
    setModeState('demo');
    notify(
      missing.length === 3 ? 'Loaded 3 sample claims' : `Loaded ${missing.length} sample claim(s)`,
      'Synthetic records added in Demo Mode for offline QA review.',
      'success',
    );
    return missing.length;
  }, [claims, notify]);

  const exportCurrentReport = useCallback(() => {
    exportClaimsReport(claims, mode);
    notify(
      'Report exported',
      `Downloaded JSON QA summary for ${claims.length} local claim(s).`,
      'success',
    );
  }, [claims, mode, notify]);

  const resetLocalData = useCallback(() => {
    setClaims([]);
    setActiveClaimId(null);
    setSearchQuery('');
    try {
      localStorage.removeItem(STORAGE_KEYS.claims);
    } catch {
      // ignore
    }
    notify('Local data reset', 'Cleared all locally stored synthetic claims and search filters.', 'neutral');
  }, [notify]);

  const value = useMemo<AppContextValue>(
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
      removeClaim,
      loadSampleClaims,
      exportCurrentReport,
      resetLocalData,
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
      addClaim,
      removeClaim,
      loadSampleClaims,
      exportCurrentReport,
      resetLocalData,
      toast,
      dismissToast,
      notify,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
