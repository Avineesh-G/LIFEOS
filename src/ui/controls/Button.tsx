import React from 'react';
import { triggerHaptic } from '../../utils/haptics';

export type ButtonVariant = 'prominent' | 'glass' | 'plain' | 'destructive' | 'pill';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  tint?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

export function Button({
  variant = 'prominent',
  size = 'lg',
  tint,
  icon,
  children,
  className = '',
  disabled,
  onClick,
  ...props
}: ButtonProps) {
  const accentText = tint || 'var(--app-accent-text, #93C5FD)';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    triggerHaptic(variant === 'destructive' ? 'error' : 'light');
    if (onClick) onClick(e);
  };

  const heightClass = size === 'sm' ? 'h-8 px-3 text-[11.5px]' : size === 'md' ? 'h-10 px-4 text-[13px]' : 'h-[44px] px-5 text-[14px]';
  const tapClass = disabled ? 'opacity-40 pointer-events-none' : 'active:scale-[0.96] transition-[transform,opacity] duration-100';

  if (variant === 'pill' || variant === 'glass') {
    return (
      <button
        onClick={handleClick}
        disabled={disabled}
        className={`${variant === 'pill' ? 'h-8 px-3 text-[12px]' : heightClass} rounded-full inline-flex items-center justify-center gap-1.5 font-semibold glass-nav nav-rim-light select-none cursor-pointer ${tapClass} ${className}`}
        style={{ color: accentText }}
        {...props}
      >
        {icon && <span className="shrink-0">{icon}</span>}
        {children && <span>{children}</span>}
      </button>
    );
  }

  if (variant === 'plain') {
    return (
      <button
        onClick={handleClick}
        disabled={disabled}
        className={`inline-flex items-center justify-center gap-1.5 font-medium select-none cursor-pointer ${
          size === 'sm' ? 'text-[11.5px]' : 'text-[13.5px]'
        } ${tapClass} ${className}`}
        style={{ color: accentText }}
        {...props}
      >
        {icon && <span className="shrink-0">{icon}</span>}
        {children && <span>{children}</span>}
      </button>
    );
  }

  if (variant === 'destructive') {
    return (
      <button
        onClick={handleClick}
        disabled={disabled}
        className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold select-none cursor-pointer glass-tile ${heightClass} ${tapClass} ${className}`}
        style={{ color: '#FB7185' }}
        {...props}
      >
        {icon && <span className="shrink-0">{icon}</span>}
        {children && <span>{children}</span>}
      </button>
    );
  }

  // Prominent Primary Button: Neutral Apple Liquid Glass capsule + vivid chromatic font & icon
  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={`relative inline-flex items-center justify-center gap-2 rounded-full font-semibold select-none cursor-pointer glass-tile nav-rim-light overflow-hidden ${heightClass} ${tapClass} ${className}`}
      style={{ color: accentText }}
      {...props}
    >
      {icon && <span className="relative z-10 shrink-0">{icon}</span>}
      {children && <span className="relative z-10">{children}</span>}
    </button>
  );
}
