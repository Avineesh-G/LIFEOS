import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { triggerHaptic } from '../../utils/haptics';
import { registerDismissible } from '../../utils/backNavigation';
import { getModuleTint } from '../../ui/tokens/colors';
import { Trash, Check, PencilSimple, X } from '../../ui/tokens/icons';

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

function formatCurrentTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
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
    timestamp: string;
    durationMs: number;
  } | null>(null);

  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resolveSectionColor = useCallback((section?: string) => {
    return getModuleTint(section);
  }, []);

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

  const handleExecuteDelete = useCallback(async () => {
    if (!deleteDialog.options) return;
    triggerHaptic('heavy');
    setDeleteDialog((prev) => ({ ...prev, stage: 'deleting' }));

    let succeeded = true;
    try {
      await Promise.all([
        Promise.resolve(deleteDialog.options.onConfirm()),
        new Promise((r) => setTimeout(r, 90)),
      ]);
      setDeleteDialog((prev) => ({ ...prev, stage: 'deleted' }));
      await new Promise((r) => setTimeout(r, 460));
    } catch (err) {
      succeeded = false;
      console.error('[M3Feedback] Delete execution error:', err);
    } finally {
      setDeleteDialog({ isOpen: false, stage: 'confirm', options: null });
      if (resolverRef.current) {
        resolverRef.current(succeeded);
        resolverRef.current = null;
      }
    }
  }, [deleteDialog.options]);

  // 2. Action Feedback (Saved / Edited / Deleted)
  const openFeedbackPopup = useCallback(
    (type: 'saved' | 'edited' | 'deleted', defaultTitle: string, opts: FeedbackOptions) => {
      triggerHaptic(type === 'deleted' ? 'heavy' : 'save');
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      const durationMs = opts.durationMs || 1500;
      setFeedback({
        id: Date.now(),
        type,
        title: opts.title || defaultTitle,
        message: opts.message,
        section: opts.section,
        moduleLabel: opts.moduleLabel,
        itemName: opts.itemName,
        detail: opts.detail,
        timestamp: formatCurrentTime(),
        durationMs,
      });
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
      }, durationMs);
    },
    []
  );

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
  const feedbackStatusVerb =
    feedback?.type === 'deleted' ? 'Removed' : feedback?.type === 'edited' ? 'Updated' : 'Saved';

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
            {/* ── 1. Refined Confirm Delete Modal ── */}
            <AnimatePresence>
              {deleteDialog.isOpen && deleteDialog.options && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="fixed inset-0 z-[100000] bg-black/82 flex items-center justify-center p-4 sm:p-6 select-none"
                  onClick={deleteDialog.stage === 'confirm' ? handleCancelDelete : undefined}
                >
                  <motion.div
                    role="dialog"
                    aria-modal="true"
                    initial={{ opacity: 0, scale: 0.94, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                    className="w-full max-w-[356px] rounded-[24px] glass-sheet shadow-2xl overflow-hidden relative select-none"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Neutral Top Edge Hairline */}
                    <div className="h-[1px] w-full bg-white/[0.06]" />

                    <AnimatePresence mode="popLayout" initial={false}>
                      {deleteDialog.stage === 'confirm' ? (
                        <motion.div
                          key="delete-confirm-stage"
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.12 }}
                          className="p-5 flex flex-col gap-4 text-left"
                        >
                          {/* Structured Executive Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-9 h-9 rounded-[12px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                                style={{ color: '#FB7185' }}
                              >
                                <Trash size={19} weight="bold" />
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span
                                  className="text-[9.5px] font-bold uppercase tracking-[0.12em] truncate"
                                  style={{ color: deleteSectionAccent }}
                                >
                                  {formatSectionLabel(
                                    deleteDialog.options.section,
                                    deleteDialog.options.moduleLabel
                                  )}{' '}
                                  &middot; Permanent Action
                                </span>
                                <h3 className="text-[16px] font-bold text-white tracking-[-0.015em] leading-snug truncate">
                                  {deleteDialog.options.title || 'Delete Entry'}
                                </h3>
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-label="Cancel delete"
                              onClick={handleCancelDelete}
                              className="w-7 h-7 rounded-full glass-flat flex items-center justify-center text-white/55 hover:text-white transition-colors shrink-0 cursor-pointer outline-none focus:outline-none"
                            >
                              <X size={14} weight="bold" />
                            </button>
                          </div>

                          {/* Target Record Detail Box (Borderless OLED Surface) */}
                          <div className="rounded-[16px] glass-tile px-3.5 py-3 flex flex-col gap-1.5">
                            {deleteDialog.options.itemName && (
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-[rgba(235,235,245,0.44)]">
                                    Target Record
                                  </span>
                                  {deleteDialog.options.section && (
                                    <span
                                      className="text-[9px] font-bold uppercase tracking-[0.08em]"
                                      style={{ color: deleteSectionAccent }}
                                    >
                                      {formatSectionLabel(
                                        deleteDialog.options.section,
                                        deleteDialog.options.moduleLabel
                                      )}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[13.5px] font-semibold text-white leading-snug line-clamp-2">
                                  {deleteDialog.options.itemName}
                                </p>
                              </div>
                            )}

                            <p className="text-[12px] text-[rgba(235,235,245,0.68)] leading-relaxed">
                              {deleteDialog.options.message ||
                                'This record and its associated metadata will be permanently erased from local storage and cloud sync.'}
                            </p>
                          </div>

                          {/* Action Bar */}
                          <div className="grid grid-cols-2 gap-2.5 w-full">
                            <button
                              type="button"
                              onClick={handleCancelDelete}
                              className="h-11 px-4 rounded-[14px] glass-flat text-white/90 font-semibold text-[13px] transition-transform active:scale-[0.97] touch-manipulation cursor-pointer outline-none focus:outline-none"
                            >
                              {deleteDialog.options.cancelLabel || 'Keep Record'}
                            </button>
                            <button
                              type="button"
                              onClick={handleExecuteDelete}
                              className="h-11 px-4 rounded-[14px] glass-tile text-[#FB7185] font-bold text-[13px] transition-transform active:scale-[0.97] touch-manipulation cursor-pointer outline-none focus:outline-none"
                            >
                              {deleteDialog.options.confirmLabel || 'Delete'}
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="delete-done-stage"
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                          className="p-5 flex flex-col gap-3 text-left"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-9 h-9 rounded-[12px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                                style={{ color: deleteSectionAccent }}
                              >
                                {deleteDialog.stage === 'deleting' ? (
                                  <Trash size={18} weight="bold" />
                                ) : (
                                  <Check size={18} weight="bold" />
                                )}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span
                                  className="text-[9.5px] font-bold uppercase tracking-[0.12em]"
                                  style={{ color: deleteSectionAccent }}
                                >
                                  {formatSectionLabel(
                                    deleteDialog.options.section,
                                    deleteDialog.options.moduleLabel
                                  )}{' '}
                                  &middot;{' '}
                                  {deleteDialog.stage === 'deleting' ? 'Processing' : 'Complete'}
                                </span>
                                <h4 className="text-[15.5px] font-bold text-white tracking-[-0.015em] leading-snug">
                                  {deleteDialog.stage === 'deleting' ? 'Deleting Record...' : 'Record Deleted'}
                                </h4>
                              </div>
                            </div>
                          </div>

                          <div className="rounded-[14px] glass-tile px-3.5 py-2.5 flex flex-col gap-0.5">
                            {deleteDialog.options.itemName && (
                              <p className="text-[13px] font-semibold text-white truncate">
                                {deleteDialog.options.itemName}
                              </p>
                            )}
                            <p className="text-[12px] text-[rgba(235,235,245,0.65)]">
                              {deleteDialog.stage === 'deleting'
                                ? 'Purging entry from local ledger and cloud storage...'
                                : `Permanently removed from ${formatSectionLabel(
                                    deleteDialog.options.section,
                                    deleteDialog.options.moduleLabel
                                  )}`}
                            </p>
                          </div>

                          {/* Edge-to-Edge GPU Progress Indicator */}
                          <div className="-mx-5 -mb-5 mt-1 h-[2.5px] bg-white/[0.06] overflow-hidden">
                            <motion.div
                              className="h-full w-full"
                              style={{ transformOrigin: 'left', backgroundColor: '#FB7185' }}
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: 0.46, ease: 'linear' }}
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── 2. Executive Action Feedback HUD (Saved / Edited / Deleted, Zero-Blocking) ── */}
            <AnimatePresence>
              {feedback && (
                <div className="fixed inset-0 z-[100000] pointer-events-none flex items-center justify-center p-4 sm:p-6 select-none">
                  <motion.div
                    key={feedback.id}
                    data-feedback-popup="true"
                    role="status"
                    aria-label="Dismiss notification"
                    initial={{ opacity: 0, scale: 0.94, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                    className="pointer-events-auto w-full max-w-[348px] rounded-[22px] glass-sheet shadow-[0_24px_64px_rgba(0,0,0,0.95)] overflow-hidden relative flex flex-col text-left cursor-pointer"
                    onClick={dismissFeedback}
                  >
                    {/* Neutral Header Accent Hairline */}
                    <div className="h-[1px] w-full bg-white/[0.06]" />

                    <div className="px-4 pt-3.5 pb-3.5 flex flex-col gap-2.5">
                      {/* Header Row */}
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-8 h-8 rounded-[10px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                            style={{
                              color: feedbackAccent,
                            }}
                          >
                            {feedback.type === 'deleted' ? (
                              <Trash size={17} weight="bold" />
                            ) : feedback.type === 'saved' ? (
                              <Check size={17} weight="bold" />
                            ) : (
                              <PencilSimple size={17} weight="bold" />
                            )}
                          </div>

                          <div className="flex flex-col min-w-0">
                            <span
                              className="text-[9.5px] font-bold uppercase tracking-[0.12em] truncate"
                              style={{ color: feedbackAccent }}
                            >
                              {formatSectionLabel(feedback.section, feedback.moduleLabel)} &middot;{' '}
                              {feedbackStatusVerb}
                            </span>
                            <h4 className="text-[15px] font-bold text-white tracking-[-0.015em] leading-tight truncate">
                              {feedback.title}
                            </h4>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded-full glass-flat text-[9.5px] font-semibold text-[rgba(235,235,245,0.52)] tabular-nums">
                            {feedback.timestamp}
                          </span>
                          <span className="w-6 h-6 rounded-full glass-flat flex items-center justify-center text-[rgba(235,235,245,0.5)]">
                            <X size={12} weight="bold" />
                          </span>
                        </div>
                      </div>

                      {/* Structured Record Detail Card */}
                      {(feedback.itemName || feedback.message || feedback.detail) && (
                        <div className="rounded-[14px] glass-tile px-3 py-2.5 flex flex-col gap-1">
                          {feedback.itemName && (
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="text-[9px] font-bold uppercase tracking-[0.08em] text-[rgba(235,235,245,0.44)] shrink-0">
                                Record
                              </span>
                              <span className="text-[13px] font-semibold text-white truncate">
                                {feedback.itemName}
                              </span>
                            </div>
                          )}
                          {feedback.message && (
                            <p className="text-[12px] text-[rgba(235,235,245,0.78)] leading-snug">
                              {feedback.message}
                            </p>
                          )}
                          {feedback.detail && (
                            <p className="text-[11px] font-medium text-[rgba(235,235,245,0.48)] leading-tight">
                              {feedback.detail}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Full-Width GPU Edge Progress Timer Bar (scaleX only) */}
                    <div className="h-[2.5px] w-full bg-white/[0.06] overflow-hidden">
                      <motion.div
                        className="h-full w-full"
                        style={{
                          transformOrigin: 'left',
                          backgroundColor: feedbackAccent,
                        }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: Math.max(0.35, (feedback.durationMs - 100) / 1000),
                          ease: 'linear',
                        }}
                      />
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
