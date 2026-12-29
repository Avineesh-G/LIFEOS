import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { GlassSurface } from '../glass/GlassSurface';
import { MOTION_SPRINGS } from '../tokens/motion';
import { triggerHaptic } from '../../utils/haptics';
import { registerDismissible } from '../../utils/backNavigation';

export interface ActionSheetOption {
  key?: string;
  label: string;
  icon?: React.ReactNode;
  destructive?: boolean;
  onClick: () => void;
}

export interface ActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  options: ActionSheetOption[];
  cancelLabel?: string;
}

export function ActionSheet({
  isOpen,
  onClose,
  title,
  message,
  options,
  cancelLabel = 'Cancel',
}: ActionSheetProps) {
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.dispatchEvent(new CustomEvent('lifeos-subinterface-open'));

    const unregister = registerDismissible('active-actionsheet', () => {
      onClose();
      return true;
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerHaptic('light');
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      unregister();
      window.removeEventListener('keydown', handleKeyDown);
      window.dispatchEvent(new CustomEvent('lifeos-subinterface-close'));
    };
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[99999] flex flex-col justify-end p-3"
          style={{
            pointerEvents: isOpen ? 'auto' : 'none',
            paddingBottom: 'max(var(--safe-bottom), 12px)',
            isolation: 'isolate',
          }}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="absolute inset-0 sheet-backdrop"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.86)' }}
          />

          <motion.div
            initial={{ y: 36, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 28, scale: 0.97, opacity: 0 }}
            transition={MOTION_SPRINGS.sheet}
            className="relative z-10 flex flex-col gap-2 w-full max-w-md mx-auto"
          >
            {/* Options Group (borderless dark Liquid Glass items with hairline ambient spacing) */}
            <GlassSurface className="rounded-[24px] overflow-hidden flex flex-col gap-[1px] shadow-2xl">
              {(title || message) && (
                <div className="px-4 py-3 text-center bg-black/15">
                  {title && <div className="text-[13px] font-semibold text-white">{title}</div>}
                  {message && <div className="text-[11.5px] text-[rgba(235,235,245,0.60)] mt-0.5">{message}</div>}
                </div>
              )}

              {options.map((opt) => (
                <button
                  key={opt.key || opt.label}
                  type="button"
                  onClick={() => {
                    triggerHaptic(opt.destructive ? 'error' : 'selection');
                    onClose();
                    opt.onClick();
                  }}
                  className="w-full py-3.5 px-4 flex items-center justify-center gap-2.5 font-semibold text-[14.5px] bg-white/[0.02] hover:bg-white/[0.06] active:scale-[0.99] transition-colors select-none cursor-pointer"
                  style={{ color: opt.destructive ? '#FB7185' : 'var(--app-accent-text, #93C5FD)' }}
                >
                  {opt.icon && <span className="flex items-center justify-center shrink-0">{opt.icon}</span>}
                  <span>{opt.label}</span>
                </button>
              ))}
            </GlassSurface>

            {/* Cancel Button */}
            <GlassSurface
              as="button"
              interactive
              onClick={() => {
                triggerHaptic('light');
                onClose();
              }}
              className="w-full py-3.5 px-4 rounded-[24px] text-center font-bold text-[14.5px] select-none cursor-pointer shadow-xl"
              style={{ color: 'var(--app-accent-text, #93C5FD)' }}
            >
              {cancelLabel}
            </GlassSurface>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
