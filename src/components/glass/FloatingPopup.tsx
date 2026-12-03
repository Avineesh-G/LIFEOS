import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Warning, Check } from '@phosphor-icons/react';
import { triggerHaptic } from '../../utils/haptics';
import { registerDismissible } from '../../utils/backNavigation';
import { useModalLayer } from '../../hooks/useModalLayer';

export interface FloatingPopupProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  variant?: 'form' | 'chat';
  isDirty?: boolean;
  onSave?: () => void;
  saveDisabled?: boolean;
  saveLoading?: boolean;
  saveLabel?: string;
  cancelLabel?: string;
  children: React.ReactNode;
  returnFocusRef?: React.RefObject<HTMLElement>;
  maxWidth?: string;
  fullHeightExpandable?: boolean;
}

export default function FloatingPopup({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  variant = 'form',
  isDirty = false,
  onSave,
  saveDisabled = false,
  saveLoading = false,
  saveLabel = 'Save',
  cancelLabel = 'Cancel',
  children,
  returnFocusRef,
  maxWidth = 'max-w-xl',
  fullHeightExpandable = true,
}: FloatingPopupProps) {
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const popupRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{ pointerId: number; startY: number; startTime: number; lastY: number } | null>(null);
  const triggerElementRef = useRef<HTMLElement | null>(null);

  const wasOpenRef = useRef(false);

  // Store trigger element for focus restoration upon close
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      if (!popupRef.current?.contains(document.activeElement)) {
        triggerElementRef.current = (returnFocusRef?.current || document.activeElement) as HTMLElement;
      }
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (triggerElementRef.current && typeof triggerElementRef.current.focus === 'function') {
        triggerElementRef.current.focus();
      }
    }
  }, [isOpen, returnFocusRef]);

  // Request close handler with dirty check guard
  const handleAttemptClose = useCallback(() => {
    if (isDirty) {
      triggerHaptic('medium');
      setShowDiscardConfirm(true);
    } else {
      triggerHaptic('light');
      onClose();
    }
  }, [isDirty, onClose]);

  const handleAttemptCloseRef = useRef(handleAttemptClose);
  useEffect(() => {
    handleAttemptCloseRef.current = handleAttemptClose;
  }, [handleAttemptClose]);

  // Confirm discard changes
  const handleConfirmDiscard = () => {
    triggerHaptic('medium');
    setShowDiscardConfirm(false);
    onClose();
  };

  // Hardware Back Button Integration: Dismiss popup before page back navigation
  useEffect(() => {
    if (!isOpen) return;

    document.body.setAttribute('data-subinterface-open', 'true');
    window.dispatchEvent(new CustomEvent('lifeos-subinterface-open'));

    const unregister = registerDismissible('floating-popup', () => {
      handleAttemptCloseRef.current();
      return true;
    });

    return () => {
      unregister();
      document.body.removeAttribute('data-subinterface-open');
      window.dispatchEvent(new CustomEvent('lifeos-subinterface-close'));
    };
  }, [isOpen]);

  // Restore focus if component unmounts while still open
  useEffect(() => {
    return () => {
      if (wasOpenRef.current && triggerElementRef.current && typeof triggerElementRef.current.focus === 'function') {
        triggerElementRef.current.focus();
      }
    };
  }, []);

  // Prompt L: Freeze background while popup is open
  useModalLayer(isOpen, { allowHeaderChat: variant === 'chat' });

  // Virtual Keyboard resize observer via visualViewport
  useEffect(() => {
    if (!isOpen) return;

    const handleResize = () => {
      if (window.visualViewport) {
        const heightDiff = window.innerHeight - window.visualViewport.height;
        if (heightDiff > 120) {
          setKeyboardOffset(heightDiff);
        } else {
          setKeyboardOffset(0);
        }
      }
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleResize);
      window.visualViewport.addEventListener('scroll', handleResize);
      handleResize();
    }

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize);
        window.visualViewport.removeEventListener('scroll', handleResize);
      }
    };
  }, [isOpen]);

  // Check prefers-reduced-motion
  const prefersReducedMotion = typeof window !== 'undefined'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[140] pointer-events-none flex flex-col justify-end">
          {/* 1. Flat Scrim (z-140): Blocks background taps and absorbs touch */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleAttemptClose}
            className="fixed inset-0 bg-black/75 z-[140] cursor-pointer pointer-events-auto touch-none gpu-composited"
            aria-hidden="true"
          />

          {/* 2. Floating Pop-Up Card (z-150): Material 3 Tonal Surface Container */}
          <motion.div
            ref={popupRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? 'popup-title' : undefined}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : variant === 'chat'
                ? { opacity: 0, scale: 0.92, y: -16 }
                : { opacity: 0, scale: 0.96, y: 24 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.95, y: 16 }
            }
            transition={{
              type: 'spring',
              stiffness: 360,
              damping: 32,
              mass: 0.7,
            }}
            className={`fixed z-[150] left-2 right-2 sm:left-3.5 sm:right-3.5 mx-auto w-[calc(100vw-16px)] sm:w-[calc(100vw-28px)] max-w-full ${maxWidth} pointer-events-auto liquid-sheet text-white border-none shadow-2xl rounded-[28px] overflow-hidden flex flex-col transition-colors duration-150 gpu-composited`}
            style={{
              bottom: keyboardOffset > 0
                ? `calc(${keyboardOffset}px + 8px)`
                : 'calc(var(--nav-h, 56px) + max(8px, var(--sab, env(safe-area-inset-bottom, 0px))) + 8px)',
              maxHeight: isExpanded
                ? 'calc(100vh - var(--sat, env(safe-area-inset-top, 0px)) - 24px)'
                : variant === 'chat'
                ? 'calc(100vh - var(--sat, env(safe-area-inset-top, 0px)) - var(--nav-h, 56px) - var(--sab, env(safe-area-inset-bottom, 0px)) - 72px)'
                : 'calc(100vh - var(--sat, env(safe-area-inset-top, 0px)) - var(--nav-h, 56px) - var(--sab, env(safe-area-inset-bottom, 0px)) - 48px)',
              height: variant === 'chat'
                ? 'calc(100vh - var(--sat, env(safe-area-inset-top, 0px)) - var(--nav-h, 56px) - var(--sab, env(safe-area-inset-bottom, 0px)) - 72px)'
                : undefined,
            }}
          >
            {/* Top Grab Handle Bar */}
            <div
              onPointerDown={(e) => {
                if (variant !== 'form') return;
                swipeRef.current = { pointerId: e.pointerId, startY: e.clientY, startTime: performance.now(), lastY: e.clientY };
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                if (popupRef.current) popupRef.current.style.transition = 'none';
              }}
              onPointerMove={(e) => {
                const s = swipeRef.current;
                if (!s || s.pointerId !== e.pointerId) return;
                s.lastY = e.clientY;
                const dy = e.clientY - s.startY;
                if (popupRef.current) {
                  const clamped = dy < 0 ? Math.max(-96, dy * 0.35) : dy;
                  popupRef.current.style.transform = `translate3d(0, ${clamped}px, 0)`;
                }
              }}
              onPointerUp={(e) => {
                const s = swipeRef.current;
                if (!s || s.pointerId !== e.pointerId) return;
                swipeRef.current = null;
                try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
                const dy = s.lastY - s.startY;
                const dt = Math.max(1, performance.now() - s.startTime);
                const vel = (dy / dt) * 1000;
                if (popupRef.current) {
                  popupRef.current.style.transition = 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)';
                  popupRef.current.style.transform = '';
                }
                if (dy > 90 || vel > 400) {
                  handleAttemptClose();
                } else if (dy < -80 && fullHeightExpandable) {
                  setIsExpanded(true);
                }
              }}
              onPointerCancel={(e) => {
                swipeRef.current = null;
                try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
                if (popupRef.current) {
                  popupRef.current.style.transition = 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)';
                  popupRef.current.style.transform = '';
                }
              }}
              className="w-full py-2.5 flex items-center justify-center cursor-grab active:cursor-grabbing select-none shrink-0 touch-none"
            >
              <div className="w-10 h-1 rounded-full bg-white/30 shadow-[0_1px_2px_rgba(0,0,0,0.6)] hover:bg-white/50 transition-colors" />
            </div>

            {/* Header (if title or icon provided) */}
            {(title || icon) && (
              <div className="px-4 pb-3 flex items-center justify-between gap-3 shrink-0 select-none">
                <div className="flex items-center gap-2.5 min-w-0">
                  {icon && (
                    <div className="w-8 h-8 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                      {icon}
                    </div>
                  )}
                  <div className="min-w-0">
                    {title && (
                      <h2
                        id="popup-title"
                        className="text-base font-bold text-white tracking-tight leading-tight truncate"
                      >
                        {title}
                      </h2>
                    )}
                    {subtitle && (
                      <p className="text-[11px] text-white/60 font-mono truncate">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAttemptClose}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white active:scale-95 transition-[transform,opacity,background-color,color] shrink-0"
                  aria-label="Close dialog"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* Scrollable Body Content with overscroll containment */}
            <div
              className={`flex-1 ${variant === 'chat' ? 'flex flex-col min-h-0 min-w-0 overflow-hidden w-full px-2.5 pt-0.5 pb-2.5 sm:px-4 sm:pt-1 sm:pb-3' : 'overflow-y-auto p-4 sm:p-5 scrollbar-none space-y-4'}`}
              style={{
                overscrollBehavior: 'contain',
                touchAction: 'pan-y',
              }}
            >
              {children}
            </div>

            {/* Footer Actions (for form variant if onSave or cancel provided) */}
            {variant === 'form' && onSave && (
              <div className="p-3.5 sm:p-4 bg-[#141416] flex items-center justify-end gap-2.5 shrink-0 shadow-inner">
                <button
                  type="button"
                  onClick={handleAttemptClose}
                  className="px-4 py-2.5 rounded-2xl bg-white/10 text-xs font-bold text-white/80 hover:text-white hover:opacity-90 active:scale-95 transition-[transform,opacity,background-color,color]"
                >
                  {cancelLabel}
                </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      onSave();
                    }}
                    disabled={saveDisabled || saveLoading}
                    className="px-5 py-2.5 rounded-2xl text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-transform disabled:opacity-40"
                    style={{ background: 'linear-gradient(135deg, var(--app-accent, #0A84FF) 0%, var(--app-accent-end, #5AC8FA) 100%)' }}
                  >
                  {saveLoading ? (
                    <span>Saving...</span>
                  ) : (
                    <>
                      <Check size={14} />
                      <span>{saveLabel}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </motion.div>

          {/* Unsaved Changes Confirmation Modal (Inside Popup system) */}
          <AnimatePresence>
            {showDiscardConfirm && (
              <div className="fixed inset-0 z-[170] flex items-center justify-center p-4 bg-black/75 select-none">
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.92, opacity: 0 }}
                  className="w-full max-w-xs glass-card rounded-3xl p-4 space-y-3 text-white shadow-2xl"
                >
                  <div className="flex items-center gap-2.5" style={{ color: 'var(--app-accent-text, #64D2FF)' }}>
                    <Warning size={20} weight="duotone" />
                    <h3 className="text-sm font-bold text-white">Discard Unsaved Changes?</h3>
                  </div>
                  <p className="text-xs text-[rgba(235,235,245,0.72)] leading-relaxed">
                    You have unsaved edits in this form. If you close now, your changes will be lost.
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowDiscardConfirm(false)}
                      className="py-2.5 rounded-xl bg-white/[0.08] text-xs font-bold text-white hover:bg-white/[0.14] transition-colors"
                    >
                      Keep Editing
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDiscard}
                      className="py-2.5 rounded-xl text-white text-xs font-bold shadow-md transition-opacity hover:opacity-90"
                      style={{
                        backgroundImage:
                          'linear-gradient(135deg, var(--app-accent, #0A84FF) 0%, var(--app-accent-end, #5AC8FA) 100%)',
                      }}
                    >
                      Discard
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
