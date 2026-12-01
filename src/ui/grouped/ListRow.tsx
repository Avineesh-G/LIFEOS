import React from 'react';
import { CaretRight } from '../tokens/icons';
import { triggerHaptic } from '../../utils/haptics';

export interface ListRowProps {
  icon?: React.ReactNode;
  iconTint?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onClick?: () => void;
  destructive?: boolean;
  showSeparator?: boolean;
  className?: string;
}

export function ListRow({
  icon,
  iconTint,
  title,
  subtitle,
  trailing,
  showChevron = false,
  onClick,
  destructive = false,
  showSeparator = true,
  className = '',
}: ListRowProps) {
  const isClickable = Boolean(onClick);
  const effectiveTint = destructive ? '#FF453A' : (iconTint || 'var(--app-accent-text, #64D2FF)');

  const handleClick = () => {
    if (!isClickable) return;
    triggerHaptic(destructive ? 'error' : 'selection');
    if (onClick) onClick();
  };

  return (
    <div className="relative w-full group contain-paint">
      <div
        role={isClickable ? 'button' : undefined}
        tabIndex={isClickable ? 0 : undefined}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (isClickable && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault();
            handleClick();
          }
        }}
        className={`w-full min-h-[48px] px-3.5 py-2.5 flex items-center gap-3 transition-colors select-none ${
          isClickable ? 'cursor-pointer active:bg-white/[0.06]' : ''
        } ${className}`}
      >
        {/* Leading Icon Tile: 32x32 borderless iOS glass squircle with light single-hue sheen */}
        {icon && (
          <div
            className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0"
            style={{
              background: `linear-gradient(135deg, color-mix(in srgb, ${effectiveTint} 16%, #1D1D22) 0%, color-mix(in srgb, ${effectiveTint} 7%, #17171B) 100%)`,
              color: effectiveTint,
            }}
          >
            {icon}
          </div>
        )}

        {/* Text Content (Crisp White & Legible Subtitles) */}
        <div className="flex-1 flex flex-col justify-center min-w-0">
          <div
            className={`text-[14px] leading-[19px] font-semibold tracking-tight truncate ${
              destructive ? 'text-[#FF453A]' : 'text-white'
            }`}
          >
            {title}
          </div>
          {subtitle && (
            <div className="text-[11.5px] leading-[16px] font-normal text-[rgba(240,240,245,0.68)] truncate mt-0.5">
              {subtitle}
            </div>
          )}
        </div>

        {/* Trailing Value or Actions */}
        {trailing && (
          <div className="text-[12.5px] font-medium text-[rgba(240,240,245,0.82)] shrink-0 flex items-center gap-1.5">
            {trailing}
          </div>
        )}

        {/* Trailing Caret */}
        {showChevron && (
          <div className="text-[rgba(255,255,255,0.48)] shrink-0">
            <CaretRight size={14} weight="bold" />
          </div>
        )}
      </div>

      {/* Hairline Separator */}
      {showSeparator && (
        <div
          className="absolute bottom-0 right-0 h-[0.5px]"
          style={{
            left: icon ? '58px' : '16px',
            backgroundColor: 'rgba(255, 255, 255, 0.07)',
          }}
        />
      )}
    </div>
  );
}
