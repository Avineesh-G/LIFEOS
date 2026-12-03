import React from 'react';
import { triggerHaptic } from '../../utils/haptics';

export type RatingLevel = 'again' | 'hard' | 'good' | 'easy';

export interface RatingButtonProps {
  level: RatingLevel;
  label: string;
  intervalText?: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

const RATING_COLORS: Record<RatingLevel, string> = {
  again: '#FF453A',
  hard: '#FF9F0A',
  good: '#30D158',
  easy: '#0A84FF',
};

export function RatingButton({
  level,
  label,
  intervalText,
  onClick,
  disabled = false,
  className = '',
}: RatingButtonProps) {
  const tint = RATING_COLORS[level];

  const handleClick = () => {
    if (disabled) return;
    triggerHaptic(level === 'again' ? 'error' : level === 'hard' ? 'medium' : 'success');
    onClick();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`glass-flat flex-1 min-w-0 py-2.5 px-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 select-none cursor-pointer active:scale-95 transition-[transform,colors] duration-100 ${
        disabled ? 'opacity-35 pointer-events-none' : ''
      } ${className}`}
      style={{ color: tint }}
    >
      <span className="text-[14px] font-semibold tracking-tight">{label}</span>
      {intervalText && (
        <span className="text-[11px] text-[rgba(235,235,245,0.48)] font-normal">{intervalText}</span>
      )}
    </button>
  );
}

export default RatingButton;
