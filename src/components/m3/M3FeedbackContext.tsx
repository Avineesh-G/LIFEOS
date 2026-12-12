import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { triggerHaptic } from '../../utils/haptics';
import { registerDismissible } from '../../utils/backNavigation';
import { getModuleTint } from '../../ui/tokens/colors';
import { Trash, Check, PencilSimple } from '../../ui/tokens/icons';

export interface ConfirmDeleteOptions {
  title?: string;
  itemName?: string;
  message?: string;
  section?: string;
  moduleLabel?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => Promise<void> | void;
}

export interface FeedbackOptions {
  message: string;
  title?: string;
  section?: string;
  moduleLabel?: string;
  itemName?: string;
  detail?: string;
  durationMs?: number;
}

interface M3FeedbackContextValue {
  confirmDelete: (options: ConfirmDeleteOptions) => Promise<boolean>;
  showSavedFeedback: (options: FeedbackOptions) => void;
  showEditedFeedback: (options: FeedbackOptions) => void;
  showDeleteFeedback: (options: FeedbackOptions) => void;
}

const SECTION_LABELS: Record<string, string> = {
  home: 'Home',
  gym: 'Gym & Split',
  nutrition: 'Nutrition',
  spending: 'Spending',
  finance: 'Spending',
  tasks: 'To-Do Tasks',
  notes: 'Notes & Ideas',
  journal: 'Daily Journal',
  calendar: 'Calendar',
  timetable: 'Timetable',
  laundry: 'Laundry',
  shopping: 'Shopping Lists',
  outing: 'Outings',
  outings: 'Outings',
  projects: 'Projects',
  trips: 'Trips & Packing',
  decisions: 'Decisions',
  circle: 'Inner Circle',
  drive: 'Drive & Docs',
  study: 'Study',
  focus: 'Focus Studio',
  luna: 'Luna AI',
};

function formatSectionLabel(section?: string, explicitLabel?: string): string {
  if (explicitLabel) return explicitLabel;
  if (!section) return 'LifeOS';
  const k = section.toLowerCase();
  return SECTION_LABELS[k] || `${section.charAt(0).toUpperCase()}${section.slice(1)}`;
}

const M3FeedbackContext = createContext<M3FeedbackContextValue | null>(null);

export function useM3Feedback() {
  const ctx = useContext(M3FeedbackContext);
  if (!ctx) {
    throw new Error('useM3Feedback must be used within an M3FeedbackProvider');
  }
  return ctx;
}

export function M3FeedbackProvider({ children }: { children: React.ReactNode }) {
  // Confirm Delete Dialog State
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    stage: 'confirm' | 'deleting' | 'deleted';
    options: ConfirmDeleteOptions | null;
  }>({
    isOpen: false,
    stage: 'confirm',
    options: null,
  });

  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  // Executive Floating Action Feedback HUD (Saved / Edited / Deleted)
  const [feedback, setFeedback] = useState<{
    id: number;
    type: 'saved' | 'edited' | 'deleted';
    title: string;
    message: string;
    section?: string;
    moduleLabel?: string;
    itemName?: string;
    detail?: string;
    durationMs: number;
  } | null>(null);

  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStartYRef = useRef<number | null>(null);

  const handleCancelDelete = useCallback(() => {
    triggerHaptic('light');
    setDeleteDialog({ isOpen: false, stage: 'confirm', options: null });
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
  }, []);

  const dismissFeedback = useCallback(() => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setFeedback(null);
  }, []);

  // Dismiss Delete Confirmation on Android Hardware Back / Escape
  useEffect(() => {
    if (!deleteDialog.isOpen || deleteDialog.stage !== 'confirm') return;
    const unregister = registerDismissible('m3-confirm-dialog', () => {
      handleCancelDelete();
      return true;
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCancelDelete();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unregister();
      window.removeEventListener('keydown', onKey);
    };
  }, [deleteDialog.isOpen, deleteDialog.stage, handleCancelDelete]);

  // Dismiss Action Feedback Pop-up on Android Back / Escape
  useEffect(() => {
    if (!feedback) return;
    const unregister = registerDismissible('m3-feedback-popup', () => {
      dismissFeedback();
      return true;
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissFeedback();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unregister();
      window.removeEventListener('keydown', onKey);
    };
  }, [feedback, dismissFeedback]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // 1. Confirm Delete Flow (Confirm -> Fast Execute -> Concise Confirmation -> Close)
  const confirmDelete = useCallback((options: ConfirmDeleteOptions): Promise<boolean> => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setFeedback(null);
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      triggerHaptic('medium');
      setDeleteDialog({
        isOpen: true,
        stage: 'confirm',
        options,
      });
    });
  }, []);

  // 2. Action Feedback (Saved / Edited / Deleted)
  const openFeedbackPopup = useCallback(
    (type: 'saved' | 'edited' | 'deleted', defaultTitle: string, opts: FeedbackOptions) => {
      triggerHaptic(type === 'deleted' ? 'heavy' : 'save');
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      const durationMs = opts.durationMs || 2200;
      setFeedback({
        id: Date.now(),
        type,
        title: opts.title || defaultTitle,
        message: opts.message,
        section: opts.section,
        moduleLabel: opts.moduleLabel,
        itemName: opts.itemName,
        detail: opts.detail,
        durationMs,
      });
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
      }, durationMs);
    },
    []
  );

  const handleExecuteDelete = useCallback(async () => {
    const currentOpts = deleteDialog.options;
    if (!currentOpts) return;
    triggerHaptic('heavy');
    setDeleteDialog((prev) => ({ ...prev, stage: 'deleting' }));

    let succeeded = true;
    try {
      await Promise.resolve(currentOpts.onConfirm());
    } catch (err) {
      succeeded = false;
      console.error('[M3Feedback] Delete execution error:', err);
    } finally {
      setDeleteDialog({ isOpen: false, stage: 'confirm', options: null });
      if (resolverRef.current) {
        resolverRef.current(succeeded);
        resolverRef.current = null;
      }
      if (succeeded) {
        openFeedbackPopup('deleted', 'Removed', {
          section: currentOpts.section,
          moduleLabel: currentOpts.moduleLabel,
          itemName: currentOpts.itemName,
          message: currentOpts.itemName
            ? `Permanently removed`
            : `Removed from ${formatSectionLabel(currentOpts.section, currentOpts.moduleLabel)}`,
          durationMs: 2000,
        });
      }
    }
  }, [deleteDialog.options, openFeedbackPopup]);

  const showSavedFeedback = useCallback(
    (opts: FeedbackOptions) => openFeedbackPopup('saved', 'Entry Saved', opts),
    [openFeedbackPopup]
  );

  const showEditedFeedback = useCallback(
    (opts: FeedbackOptions) => openFeedbackPopup('edited', 'Changes Applied', opts),
    [openFeedbackPopup]
  );

  const showDeleteFeedback = useCallback(
    (opts: FeedbackOptions) => openFeedbackPopup('deleted', 'Entry Removed', opts),
    [openFeedbackPopup]
  );

  const deleteSectionAccent = deleteDialog.options?.section
    ? getModuleTint(deleteDialog.options.section)
    : 'var(--app-accent-text, #93C5FD)';
  const feedbackAccent = feedback?.type === 'deleted'
    ? '#FB7185'
    : feedback?.section
    ? getModuleTint(feedback.section)
    : 'var(--app-accent-text, #93C5FD)';

  const contextValue = useMemo<M3FeedbackContextValue>(
    () => ({
      confirmDelete,
      showSavedFeedback,
      showEditedFeedback,
      showDeleteFeedback,
    }),
    [confirmDelete, showSavedFeedback, showEditedFeedback, showDeleteFeedback]
  );

  return (
    <M3FeedbackContext.Provider value={contextValue}>
      {children}

      {/* ── Portaled directly to document.body above all Sheets & Modals ── */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* ── 1. Apple Liquid Glass Confirm Delete Alert ── */}
            <AnimatePresence>
              {deleteDialog.isOpen && deleteDialog.options && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="fixed inset-0 z-[100000] bg-black/78 flex items-center justify-center p-5 select-none"
                  onClick={deleteDialog.stage === 'confirm' ? handleCancelDelete : undefined}
                >
                  <motion.div
                    role="dialog"
                    aria-modal="true"
                    initial={{ opacity: 0, scale: 0.94, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                    className="w-full max-w-[324px] rounded-[28px] glass-sheet bg-[#121218]/[0.97] shadow-[0_28px_72px_rgba(0,0,0,0.94)] overflow-hidden p-6 flex flex-col items-center text-center gap-3.5 select-none"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div
                      className="w-12 h-12 rounded-[16px] glass-tile flex items-center justify-center shrink-0"
                      style={{ color: '#FB7185' }}
                    >
                      <Trash size={21} weight="duotone" />
                    </div>

                    <div className="flex flex-col items-center gap-1.5 min-w-0 w-full">
                      <span
                        className="text-[10px] font-bold uppercase tracking-[0.12em]"
                        style={{ color: deleteSectionAccent }}
                      >
                        {formatSectionLabel(
                          deleteDialog.options.section,
                          deleteDialog.options.moduleLabel
                        )}
                      </span>
                      <h3 className="text-[17px] font-bold text-white tracking-[-0.02em] leading-snug">
                        {deleteDialog.options.title || 'Delete Entry?'}
                      </h3>
                      {deleteDialog.options.itemName && (
                        <p className="text-[13.5px] font-semibold text-white/95 leading-snug line-clamp-2 max-w-[260px]">
                          {deleteDialog.options.itemName}
                        </p>
                      )}
                      <p className="text-[12.5px] text-[rgba(235,235,245,0.62)] leading-relaxed max-w-[264px]">
                        {deleteDialog.options.message ||
                          'This cannot be undone once removed from your records.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
                      <button
                        type="button"
                        disabled={deleteDialog.stage !== 'confirm'}
                        onClick={handleCancelDelete}
                        className="h-11 px-4 rounded-[15px] glass-flat text-white/85 hover:text-white font-semibold text-[13.5px] transition-transform active:scale-[0.97] disabled:opacity-45 touch-manipulation cursor-pointer outline-none focus:outline-none"
                      >
                        {deleteDialog.options.cancelLabel || 'Cancel'}
                      </button>
                      <button
                        type="button"
                        disabled={deleteDialog.stage !== 'confirm'}
                        onClick={handleExecuteDelete}
                        className="h-11 px-4 rounded-[15px] glass-tile text-[#FB7185] font-bold text-[13.5px] transition-transform active:scale-[0.97] disabled:opacity-60 touch-manipulation cursor-pointer outline-none focus:outline-none"
                      >
                        {deleteDialog.stage === 'deleting'
                          ? 'Deleting...'
                          : deleteDialog.options.confirmLabel || 'Delete'}
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── 2. Top Floating Liquid Glass Status Pill (Saved / Updated / Removed) ── */}
            <AnimatePresence>
              {feedback && (
                <div
                  className="fixed inset-x-0 z-[100000] pointer-events-none flex justify-center px-4 select-none"
                  style={{ top: 'max(14px, env(safe-area-inset-top, 14px))' }}
                >
                  <motion.div
                    key={feedback.id}
                    data-feedback-popup="true"
                    role="status"
                    aria-label="Dismiss notification"
                    initial={{ opacity: 0, y: -18, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -14, scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                    onPointerDown={(e) => {
                      swipeStartYRef.current = e.clientY;
                    }}
                    onPointerUp={(e) => {
                      if (swipeStartYRef.current !== null && e.clientY - swipeStartYRef.current < -16) {
                        dismissFeedback();
                      }
                      swipeStartYRef.current = null;
                    }}
                    onClick={dismissFeedback}
                    className="pointer-events-auto w-full max-w-[356px] rounded-[22px] glass-sheet bg-[#121218]/[0.97] shadow-[0_20px_52px_rgba(0,0,0,0.95)] px-4 py-3 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <div
                      className="w-9 h-9 rounded-[12px] glass-tile flex items-center justify-center shrink-0"
                      style={{ color: feedbackAccent }}
                    >
                      {feedback.type === 'deleted' ? (
                        <Trash size={17} weight="bold" />
                      ) : feedback.type === 'saved' ? (
                        <Check size={17} weight="bold" />
                      ) : (
                        <PencilSimple size={17} weight="bold" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <h4 className="text-[13.5px] font-bold text-white tracking-[-0.01em] leading-tight truncate">
                          {feedback.title}
                        </h4>
                        <span
                          className="text-[10.5px] font-bold uppercase tracking-[0.08em] shrink-0"
                          style={{ color: feedbackAccent }}
                        >
                          {formatSectionLabel(feedback.section, feedback.moduleLabel)}
                        </span>
                      </div>

                      <p className="text-[12px] text-[rgba(235,235,245,0.68)] leading-snug line-clamp-2">
                        {feedback.itemName && (
                          <span className="font-semibold text-white/90">{feedback.itemName}</span>
                        )}
                        {feedback.itemName && feedback.message ? ' — ' : ''}
                        {feedback.message}
                      </p>

                      {feedback.detail && (
                        <p className="text-[11px] text-[rgba(235,235,245,0.48)] leading-tight truncate">
                          {feedback.detail}
                        </p>
                      )}
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </M3FeedbackContext.Provider>
  );
}
