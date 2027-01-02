import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useClaims } from '@/context/ClaimContext';
import { cn } from '@/lib/utils';

export function Toast() {
  const { toast, dismissToast } = useClaims();

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex max-w-sm flex-col items-end print:hidden">
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={cn(
              'pointer-events-auto flex w-full items-start gap-3 rounded-card border border-border bg-surface-elevated p-3.5 shadow-sm',
            )}
          >
            <div
              className={cn(
                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center',
                toast.tone === 'success' && 'text-status-green-text',
                toast.tone === 'warning' && 'text-status-amber-text',
                toast.tone === 'neutral' && 'text-accent',
              )}
            >
              {toast.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : toast.tone === 'warning' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-text-primary">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
