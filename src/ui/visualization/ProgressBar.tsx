import React from 'react';

export interface ProgressBarProps {
  progress: number; // 0 to 1
  height?: number;
  color?: string;
  trackColor?: string;
  className?: string;
}

export const ProgressBar = React.memo(function ProgressBar({
  progress,
  height = 8,
  color,
  trackColor = 'rgba(255, 255, 255, 0.08)',
  className = '',
}: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  const fillBg = color || 'var(--app-accent-text, #93C5FD)';

  return (
    <div
      className={`w-full overflow-hidden rounded-full ${className}`}
      style={{
        height: `${height}px`,
        backgroundColor: trackColor,
      }}
    >
      <div className="h-full w-full lifeos-progress-enter">
        <div
          className="h-full w-full rounded-full"
          style={{
            transformOrigin: 'left',
            transform: `scaleX(${clamped})`,
            transition: 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1)',
            background: fillBg,
          }}
        />
      </div>
    </div>
  );
});
