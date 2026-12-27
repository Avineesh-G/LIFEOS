import React from 'react';

export function DockSpacer({ className = '' }: { className?: string }) {
  return (
    <div
      className={`w-full shrink-0 select-none pointer-events-none ${className}`}
      style={{
        height: 'var(--dock-clearance)',
      }}
      aria-hidden="true"
    />
  );
}
