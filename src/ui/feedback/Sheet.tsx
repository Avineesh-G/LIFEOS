import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import { MOTION_SPRINGS } from '../tokens/motion';
import { triggerHaptic } from '../../utils/haptics';
import { registerDismissible } from '../../utils/backNavigation';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  detent?: 'half' | 'full'; // 'half' = 62%, 'full' = 92%
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  contentClassName?: string;
  heightClass?: string;
}

/**
 * Liquid Glass v2 Sheet (Transform + Opacity GPU-Only Transitions)
 * - Hides dock cleanly via lifeos-subinterface-open / close lifecycle
 * - Zero hard outline/borders
 * - Swipe-down, backdrop tap, Escape key, and Android hardware Back support
 */
export function Sheet({
  isOpen,
  onClose,
  detent = 'half',
  title,
  children,
  footer,
  className = '',
  contentClassName = '',
  heightClass,
}: SheetProps) {
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.dispatchEvent(new CustomEvent('lifeos-subinterface-open'));

    const unregister = registerDismissible('active-sheet', () => {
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

  const handleDragEnd = (_: any, info: PanInfo) => {
    if (info.offset.y > 70 || info.velocity.y > 350) {
      triggerHaptic('light');
      onClose();
    }
  };

  const heightStyle = heightClass || (detent === 'full' ? 'h-[90vh] max-h-[92vh]' : 'max-h-[64vh] h-auto');

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[99999] flex flex-col justify-end"
          style={{ pointerEvents: isOpen ? 'auto' : 'none' }}
        >
          {/* Dimmed Deep Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="absolute inset-0 bg-black/82 sheet-backdrop cursor-pointer"
          />

          {/* Inset Sheet Surface (Liquid Water Glass) */}
          <motion.div
            initial={{ y: '100%', scale: 0.98, opacity: 0.9 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: '100%', scale: 0.98, opacity: 0.9 }}
            transition={MOTION_SPRINGS.sheet}
            className={`relative mx-2 mb-2 rounded-[32px] ${heightStyle} liquid-sheet flex flex-col overflow-hidden z-10 ${className}`}
          >
            {/* Grabber Handle */}
            <motion.div
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.22}
              onDragEnd={handleDragEnd}
              className="w-full pt-3 pb-2 flex flex-col items-center justify-center shrink-0 cursor-grab active:cursor-grabbing select-none touch-none"
            >
              <div className="w-10 h-1.5 rounded-full bg-white/35 shadow-[0_1px_2px_rgba(0,0,0,0.5)] hover:bg-white/55 transition-colors" />
            </motion.div>

            {/* Optional Title Header */}
            {title && (
              <div className="px-6 py-2 text-center text-[15.5px] font-bold text-white shrink-0 select-none">
                {title}
              </div>
            )}

            {/* Scrollable Content Area */}
            <div className={`flex-1 ${contentClassName ? contentClassName : 'overflow-y-auto px-5 py-3.5 overscroll-contain touch-pan-y'}`}>
              {children}
            </div>

            {/* Optional Sticky Action Footer */}
            {footer && (
              <div className="px-5 py-3 bg-[#16161A]/95 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default Sheet;
