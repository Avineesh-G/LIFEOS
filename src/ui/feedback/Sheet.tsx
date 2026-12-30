import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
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
  instantExit?: boolean;
}

/**
 * Liquid Glass v2 Sheet (Transform + Opacity GPU-Only Transitions)
 * - Hides dock cleanly via lifeos-subinterface-open / close lifecycle
 * - Zero Framer Motion drag layout measurement (no measureScroll reflows)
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
  instantExit = false,
}: SheetProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const [present, setPresent] = useState(isOpen);
  if (isOpen && !present) {
    setPresent(true);
  }

  const sheetSurfaceRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{ pointerId: number; startY: number; startTime: number; lastY: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.dispatchEvent(new CustomEvent('lifeos-subinterface-open'));

    const unregister = registerDismissible('active-sheet', () => {
      onCloseRef.current();
      return true;
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerHaptic('light');
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      unregister();
      window.removeEventListener('keydown', handleKeyDown);
      window.dispatchEvent(new CustomEvent('lifeos-subinterface-close'));
    };
  }, [isOpen]);

  const handleGrabberPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startTime: performance.now(),
      lastY: e.clientY,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture support
    }
    if (sheetSurfaceRef.current) {
      sheetSurfaceRef.current.style.transition = 'none';
    }
  };

  const handleGrabberPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== e.pointerId) return;
    swipe.lastY = e.clientY;
    const dy = Math.max(0, e.clientY - swipe.startY);
    if (sheetSurfaceRef.current) {
      sheetSurfaceRef.current.style.transform = dy > 0 ? `translate3d(0, ${dy}px, 0)` : '';
    }
  };

  const finishGrabberSwipe = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== e.pointerId) return;
    swipeRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const dy = Math.max(0, swipe.lastY - swipe.startY);
    const dt = Math.max(1, performance.now() - swipe.startTime);
    const velocityPxPerSec = (dy / dt) * 1000;

    if (!cancelled && (dy > 70 || velocityPxPerSec > 350)) {
      if (sheetSurfaceRef.current) {
        sheetSurfaceRef.current.style.transform = '';
        sheetSurfaceRef.current.style.transition = '';
      }
      triggerHaptic('light');
      onCloseRef.current();
      return;
    }

    if (sheetSurfaceRef.current) {
      sheetSurfaceRef.current.style.transition = 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)';
      sheetSurfaceRef.current.style.transform = '';
    }
  };

  const heightStyle =
    heightClass ||
    (detent === 'full'
      ? 'h-[calc((var(--vh,1vh)*100)-max(var(--safe-top),24px)-max(var(--safe-bottom),8px)-12px)]'
      : 'max-h-[calc((var(--vh,1vh)*100)-max(var(--safe-top),24px)-max(var(--safe-bottom),8px)-12px)] h-auto');

  if (typeof document === 'undefined' || (!isOpen && !present)) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex flex-col justify-end"
      style={{ pointerEvents: isOpen ? 'auto' : 'none', isolation: 'isolate' }}
    >
      <AnimatePresence onExitComplete={() => { if (!isOpenRef.current) setPresent(false); }}>
        {isOpen && (
          <motion.div
            key="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={instantExit ? { opacity: 0, transition: { duration: 0.04 } } : { opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={() => {
              triggerHaptic('light');
              onCloseRef.current();
            }}
            className="absolute inset-0 sheet-backdrop cursor-pointer"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.86)' }}
          />
        )}
        {isOpen && (
          <motion.div
            key="sheet-surface"
            ref={sheetSurfaceRef}
            role="dialog"
            aria-modal="true"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={
              instantExit
                ? { opacity: 0, transition: { duration: 0.04 } }
                : { y: '100%' }
            }
            transition={MOTION_SPRINGS.sheet}
            className={`relative mx-2 rounded-[32px] ${heightStyle} liquid-sheet flex flex-col overflow-hidden z-10 ${className}`}
            style={{
              backgroundColor: '#101014',
              marginBottom: 'max(var(--safe-bottom), 8px)',
              marginLeft: 'max(var(--safe-left), 8px)',
              marginRight: 'max(var(--safe-right), 8px)',
              isolation: 'isolate',
              contain: 'layout style paint',
            }}
          >
            {/* Grabber Handle */}
            <div
              onPointerDown={handleGrabberPointerDown}
              onPointerMove={handleGrabberPointerMove}
              onPointerUp={(e) => finishGrabberSwipe(e, false)}
              onPointerCancel={(e) => finishGrabberSwipe(e, true)}
              className="w-full pt-3 pb-2 flex flex-col items-center justify-center shrink-0 cursor-grab active:cursor-grabbing select-none touch-none"
            >
              <div className="w-10 h-1.5 rounded-full bg-white/35 shadow-[0_1px_2px_rgba(0,0,0,0.5)] hover:bg-white/55 transition-colors" />
            </div>

            {/* Optional Title Header */}
            {title && (
              <div className="px-6 py-2 text-center text-[15.5px] font-bold text-white shrink-0 select-none">
                {title}
              </div>
            )}

            {/* Scrollable Content Area */}
            <div
              className={`flex-1 no-scrollbar ${contentClassName ? contentClassName : 'overflow-y-auto px-5 py-3.5 overscroll-contain touch-pan-y'}`}
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
              {children}
            </div>

            {/* Optional Sticky Action Footer */}
            {footer && (
              <div className="px-5 py-3 bg-[#16161B]/95 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
}

export default Sheet;
