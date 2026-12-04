import React from 'react';
import { Plus, Minus } from '../tokens/icons';
import { triggerHaptic } from '../../utils/haptics';
import { GlassSurface } from '../glass/GlassSurface';

export interface StepperProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
  unit?: string;
  tint?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Stepper({
  value,
  min = 0,
  max = 9999,
  step = 1,
  onChange,
  unit = '',
  tint = 'var(--app-accent-text, #E28BA4)',
  size = 'md',
  className = '',
}: StepperProps) {
  const handleDecrement = () => {
    if (value > min) {
      triggerHaptic('light');
      onChange(Math.max(min, value - step));
    }
  };

  const handleIncrement = () => {
    if (value < max) {
      triggerHaptic('light');
      onChange(Math.min(max, value + step));
    }
  };

  const btnSize = size === 'lg' ? 'w-9 h-9 min-[360px]:w-11 min-[360px]:h-11 text-base min-[360px]:text-lg' : size === 'sm' ? 'w-8 h-8 text-sm' : 'w-9 h-9 text-base';
  const valSize = size === 'lg' ? 'text-xl min-[360px]:text-2xl' : size === 'sm' ? 'text-sm' : 'text-xl';

  return (
    <div className={`inline-flex items-center gap-1.5 min-[360px]:gap-3 select-none max-w-full ${className}`}>
      <GlassSurface
        as="button"
        interactive={value > min}
        onClick={handleDecrement}
        disabled={value <= min}
        aria-label="Decrease"
        className={`${btnSize} rounded-full flex items-center justify-center text-white shrink-0 ${
          value <= min ? 'opacity-30 pointer-events-none' : ''
        }`}
      >
        <Minus weight="bold" />
      </GlassSurface>

      <div className="flex items-baseline justify-center gap-1 text-center min-w-[2.25rem] min-[360px]:min-w-[3rem]">
        <span className={`font-bold tabular-nums text-white ${valSize}`} style={{ color: tint }}>
          {value}
        </span>
        {unit && <span className="text-xs text-[rgba(235,235,245,0.60)]">{unit}</span>}
      </div>

      <GlassSurface
        as="button"
        interactive={value < max}
        onClick={handleIncrement}
        disabled={value >= max}
        aria-label="Increase"
        className={`${btnSize} rounded-full flex items-center justify-center text-white shrink-0 ${
          value >= max ? 'opacity-30 pointer-events-none' : ''
        }`}
      >
        <Plus weight="bold" />
      </GlassSurface>
    </div>
  );
}
