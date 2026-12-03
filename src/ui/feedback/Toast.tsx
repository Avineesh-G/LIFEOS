import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { GlassSurface } from '../glass/GlassSurface';
import { MOTION_SPRINGS } from '../tokens/motion';

export interface ToastProps {
  id: string;
  icon?: React.ReactNode;
  message: string;
  onDismiss: () => void;
  duration?: number;
}

export function Toast({
  id,
  icon,
  message,
  onDismiss,
  duration = 3000,
}: ToastProps) {
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    const t = setTimeout(onDismiss, duration);
    return () => clearTimeout(t);
  }, [id, duration, onDismiss]);

  return (
    <div className="fixed top-3 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
      <GlassSurface
        as={motion.div}
        initial={{ opacity: 0, y: -20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.95 }}
        transition={MOTION_SPRINGS.snappy}
        onPointerDown={(e: React.PointerEvent) => {
          startYRef.current = e.clientY;
        }}
        onPointerUp={(e: React.PointerEvent) => {
          if (startYRef.current !== null && e.clientY - startYRef.current < -20) {
            onDismiss();
          }
          startYRef.current = null;
        }}
        onPointerCancel={() => {
          startYRef.current = null;
        }}
        className="pointer-events-auto px-4 py-2.5 rounded-full flex items-center gap-2.5 shadow-xl select-none touch-pan-x"
      >
        {icon && <span className="text-white text-base shrink-0">{icon}</span>}
        <span className="text-[14px] font-semibold text-white tracking-tight">{message}</span>
      </GlassSurface>
    </div>
  );
}
