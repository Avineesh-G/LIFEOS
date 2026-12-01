import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { usePerformanceMode } from '../../hooks/usePerformanceMode';

export interface GlassOrbProps extends HTMLMotionProps<'button'> {
  icon?: React.ReactNode;
  active?: boolean;
  className?: string;
}

export const GlassOrb = React.forwardRef<HTMLButtonElement, GlassOrbProps>(({
  icon,
  active = false,
  className = '',
  style,
  ...props
}, ref) => {
  const { isLite } = usePerformanceMode();

  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.92 }}
      whileHover={{ scale: 1.05 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className={`
        group relative flex h-12 w-12 items-center justify-center rounded-2xl
        bg-[#19191E]/95 text-primary
        shadow-md transition-[transform,opacity,background-color,color] duration-300 touch-manipulation outline-none
        ${active ? 'bg-[rgba(var(--app-accent-rgb),0.22)] text-[var(--app-accent-text,#64D2FF)]' : ''}
        ${className}
      `}
      style={{
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        ...style,
      }}
      {...props}
    >
      {/* Subtle radial aura (Zero blur filter for Android compositor stability) */}
      {!isLite && (
        <div
          className="pointer-events-none absolute -inset-1 rounded-2xl opacity-35 transition-opacity duration-500 group-hover:opacity-75"
          style={{
            background: 'radial-gradient(circle, var(--app-accent, #0A84FF) 0%, transparent 70%)',
          }}
        />
      )}

      <div className="relative z-10 flex items-center justify-center">
        {icon}
      </div>
    </motion.button>
  );
});

GlassOrb.displayName = 'GlassOrb';
export default GlassOrb;
