import React, { useState } from 'react';
import { triggerHaptic } from '../../utils/haptics';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  activeColor?: string;
  className?: string;
}

export function Switch({
  checked,
  onChange,
  disabled = false,
  activeColor,
  className = '',
}: SwitchProps) {
  const [isPressed, setIsPressed] = useState(false);

  const toggle = () => {
    if (disabled) return;
    triggerHaptic('light');
    onChange(!checked);
  };

  return (
    <div
      role="switch"
      aria-checked={checked}
      tabIndex={disabled ? -1 : 0}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          toggle();
        }
      }}
      onPointerDown={() => !disabled && setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
      className={`relative inline-flex items-center w-[51px] h-[31px] rounded-full p-[2px] transition-colors duration-200 cursor-pointer select-none ${
        disabled ? 'opacity-40 pointer-events-none' : ''
      } ${className}`}
      style={{
        background: checked ? '#222229' : '#17171B',
      }}
    >
      <div
        className="w-[27px] h-[27px] rounded-full select-none transition-transform duration-150 ease-out"
        style={{
          backgroundColor: checked ? (activeColor || 'var(--app-accent-text, #93C5FD)') : '#D4D4D8',
          transform: `translate3d(${checked ? 20 : 0}px, 0, 0) scaleX(${isPressed ? 1.12 : 1})`,
          boxShadow: isPressed
            ? '0 4px 14px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.6)'
            : '0 2px 6px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.45)',
        }}
      />
    </div>
  );
}
