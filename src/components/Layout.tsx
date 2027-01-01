import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  DatabaseBackup,
  Download,
  FilePlus2,
  History,
  Info,
  LayoutDashboard,
  Menu,
  Moon,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  ShieldCheck,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { BackgroundGrid } from '@/components/BackgroundGrid';
import { Toast } from '@/components/Toast';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  section: string;
  Icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', shortLabel: 'Dashboard', section: 'Workspace', Icon: LayoutDashboard },
  { to: '/new', label: 'New Claim', shortLabel: 'New Claim', section: 'Workspace', Icon: FilePlus2 },
  { to: '/review', label: 'Review', shortLabel: 'Review', section: 'Workspace', Icon: ClipboardCheck },
  { to: '/history', label: 'Claim History', shortLabel: 'History', section: 'Workspace', Icon: History },
  { to: '/policies', label: 'Policies', shortLabel: 'Policies', section: 'Reference', Icon: BookOpen },
  { to: '/reports', label: 'Reports', shortLabel: 'Reports', section: 'Reference', Icon: BarChart3 },
  { to: '/about', label: 'About', shortLabel: 'About', section: 'Reference', Icon: Info },
];

export function Layout({ children }: { children: ReactNode }) {
  const {
    theme,
    toggleTheme,
    mode,
    toggleMode,
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
    searchQuery,
    setSearchQuery,
    claims,
    loadSampleClaims,
    exportCurrentReport,
    resetLocalData,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const currentNav =
    NAV_ITEMS.find((item) => (item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to))) ??
    NAV_ITEMS[0];

  // Ctrl+K / Cmd+K global search focus shortcut
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (event.key === 'Escape') {
        setMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setMobileMenuOpen]);

  // Close 3-dot dropdown on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [menuOpen]);

  // Close mobile drawer when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, setMobileMenuOpen]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (location.pathname !== '/history') {
      navigate('/history');
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
  };

  const handleLoadSample = () => {
    setMenuOpen(false);
    loadSampleClaims();
  };

  const handleExportReport = () => {
    setMenuOpen(false);
    exportCurrentReport();
  };

  const handleResetData = () => {
    setMenuOpen(false);
    resetLocalData();
  };

  const matchingCount = searchQuery.trim()
    ? claims.filter((claim) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          claim.id.toLowerCase().includes(q) ||
          claim.patientName.toLowerCase().includes(q) ||
          claim.policyNumber.toLowerCase().includes(q) ||
          claim.payerName.toLowerCase().includes(q)
        );
      }).length
    : 0;

  return (
    <div className="relative flex min-h-screen bg-canvas text-text-primary">
      <BackgroundGrid />

      {/* Mobile sidebar backdrop */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Desktop Left Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-surface transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-[244px]',
          mobileMenuOpen ? 'w-[244px] translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        {/* Brand header */}
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-border px-4',
            sidebarCollapsed ? 'lg:justify-center lg:px-2' : 'justify-between',
          )}
        >
          <NavLink
            to="/"
            className="flex min-w-0 items-center gap-2.5 rounded-control focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            title="ClaimReady — Dashboard"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </span>
            <div className={cn('min-w-0 truncate', sidebarCollapsed && 'lg:hidden')}>
              <span className="block truncate text-[15px] font-semibold leading-tight tracking-tight text-text-primary">
                ClaimReady
              </span>
              <span className="block truncate text-[11px] font-medium leading-tight text-text-muted">
                Pre-Submission QA
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-control p-1.5 text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4">
          {(['Workspace', 'Reference'] as const).map((section) => {
            const items = NAV_ITEMS.filter((item) => item.section === section);
            return (
              <div key={section} className="mb-5 last:mb-0">
                <p
                  className={cn(
                    'mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted',
                    sidebarCollapsed && 'lg:sr-only',
                  )}
                >
                  {section}
                </p>
                <ul className="space-y-1">
                  {items.map(({ to, label, Icon }) => (
                    <li key={to}>
                      <NavLink
                        to={to}
                        end={to === '/'}
                        title={sidebarCollapsed ? label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center gap-3 rounded-control px-2.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                            sidebarCollapsed && 'lg:justify-center lg:px-0',
                            isActive
                              ? 'bg-accent-soft text-accent'
                              : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
                          )
                        }
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
                        <span className={cn('truncate', sidebarCollapsed && 'lg:hidden')}>
                          {label}
                        </span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Footer note */}
        <div
          className={cn(
            'shrink-0 border-t border-border p-3',
            sidebarCollapsed && 'lg:flex lg:justify-center',
          )}
        >
          <div
            className={cn(
              'rounded-control border border-border bg-surface-muted px-3 py-2.5 text-[11px] leading-relaxed text-text-muted',
              sidebarCollapsed && 'lg:hidden',
            )}
          >
            <p className="font-semibold text-text-secondary">QA Assist Only</p>
            <p>Never approves or rejects claims. Synthetic data only.</p>
          </div>
          {sidebarCollapsed && (
            <div
              className="hidden h-9 w-9 items-center justify-center rounded-control border border-border bg-surface-muted text-text-muted lg:flex"
              title="QA assist only — synthetic data"
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header Bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          {/* Left: Sidebar toggle + Breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Desktop collapse toggle */}
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary lg:inline-flex"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            {/* Breadcrumb / Page Title */}
            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-text-muted sm:inline">{currentNav.section}</span>
              <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold tracking-tight text-text-primary">
                {currentNav.label}
              </h1>
            </div>
          </div>

          {/* Center: Global Search */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden max-w-md flex-1 items-center md:flex"
            role="search"
          >
            <div className="relative flex w-full items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-text-muted"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Search claim ID, patient, or policy..."
                aria-label="Global claim search"
                className="h-9 w-full rounded-control border border-border bg-surface-muted pl-9 pr-20 text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              <div className="absolute right-2 flex items-center gap-1">
                {searchQuery ? (
                  <>
                    {location.pathname !== '/history' && (
                      <button
                        type="submit"
                        className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent-soft"
                        title="Open filtered Claim History"
                      >
                        {matchingCount} hit{matchingCount === 1 ? '' : 's'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="rounded p-0.5 text-text-muted transition-colors hover:bg-surface hover:text-text-primary"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-sans text-[10px] font-medium text-text-muted">
                    Ctrl+K
                  </kbd>
                )}
              </div>
            </div>
          </form>

          {/* Right: 3-stack action cluster */}
          <div className="flex shrink-0 items-center gap-2">
            {/* 1. Live / Demo Mode pill indicator */}
            <button
              type="button"
              onClick={toggleMode}
              aria-label={`Current mode: ${mode === 'demo' ? 'Demo Mode' : 'Live Mode'}. Click to toggle.`}
              title={
                mode === 'demo'
                  ? 'Demo Mode (offline synthetic data). Click to preview Live Mode status.'
                  : 'Live Mode (/api/* not yet connected in Step 1). Click to return to Demo Mode.'
              }
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
                mode === 'demo'
                  ? 'border-status-amber-border bg-status-amber-bg text-status-amber-text hover:opacity-90'
                  : 'border-border bg-accent-soft text-accent hover:opacity-90',
              )}
            >
              {mode === 'demo' ? (
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Wifi className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {mode === 'demo' ? 'Demo Mode' : 'Live Mode'}
              </span>
            </button>

            {/* 2. Light / Dark theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            {/* 3. 3-dot quick actions dropdown */}
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Quick actions menu"
                title="Quick actions"
                className={cn(
                  'inline-flex h-9 w-9 items-center justify-center rounded-control border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary',
                  menuOpen && 'bg-surface-muted text-text-primary',
                )}
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    aria-label="Quick actions"
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.14, ease: 'easeOut' }}
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-card border border-border bg-surface-elevated p-1.5 shadow-sm"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLoadSample}
                      className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-sm text-text-primary transition-colors hover:bg-surface-muted"
                    >
                      <DatabaseBackup className="h-4 w-4 shrink-0 text-accent" />
                      <span>Load Sample Claim</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportReport}
                      className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-sm text-text-primary transition-colors hover:bg-surface-muted"
                    >
                      <Download className="h-4 w-4 shrink-0 text-text-secondary" />
                      <span>Export Current Report</span>
                    </button>
                    <div className="my-1 border-t border-border" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleResetData}
                      className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-sm text-status-red-text transition-colors hover:bg-status-red-bg"
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" />
                      <span>Reset Local Data</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Compact mobile search bar */}
        <div className="border-b border-border bg-surface px-4 py-2 md:hidden">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center" role="search">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Search claim ID, patient, or policy..."
              aria-label="Global claim search"
              className="h-9 w-full rounded-control border border-border bg-surface-muted pl-9 pr-9 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 rounded p-1 text-text-muted hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>
        </div>

        {/* Page Content with Framer Motion transition */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <Toast />
    </div>
  );
}
