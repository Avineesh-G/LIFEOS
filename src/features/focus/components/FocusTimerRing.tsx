import React, { useEffect, useState } from 'react';
import { Target } from '../../../ui';
import { triggerHaptic } from '../../../utils/haptics';
import type { FocusPhase, FocusStatus } from '../../../hooks/useFocusTimer';

// ── Section 1: Pure Formatting Helper ───────────────────────────────────────
function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// ── Section 2: Isolated 250ms Ring & Clock Leaf ─────────────────────────────
export interface FocusTimerRingProps {
  status: FocusStatus;
  phase: FocusPhase;
  totalMs: number;
  targetEndMs: number | null;
  pausedRemainingMs: number;
  targetLabel: string;
  accentText: string;
  onOpenTargetPicker: () => void;
}

/**
 * Isolates the sub-second countdown tick inside the ring leaf so FocusStudio controls,
 * metrics cards, and recent sessions experience ZERO parent re-renders while running.
 */
export const FocusTimerRing = React.memo(function FocusTimerRing({
  status,
  phase,
  totalMs,
  targetEndMs,
  pausedRemainingMs,
  targetLabel,
  accentText,
  onOpenTargetPicker,
}: FocusTimerRingProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (status !== 'running' || !targetEndMs) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNowMs(Date.now());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [status, targetEndMs]);

  const remainingMs =
    status === 'running' && targetEndMs ? Math.max(0, targetEndMs - nowMs) : pausedRemainingMs;

  const progressRatio = totalMs > 0 ? Math.min(1, Math.max(0, 1 - remainingMs / totalMs)) : 0;
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div className="relative flex flex-col items-center justify-center py-2">
      <div className="relative w-[240px] h-[240px] flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240" aria-hidden="true">
          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth="10"
          />
          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke={accentText}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span
            className="text-[11px] font-bold uppercase tracking-[0.14em]"
            style={{ color: accentText }}
          >
            {phase === 'break' ? 'Recovery Break' : status === 'paused' ? 'Paused' : 'Deep Focus'}
          </span>
          <div className="text-value-hero text-white mt-1 tabular-nums">
            {formatCountdown(remainingMs)}
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onOpenTargetPicker();
            }}
            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.1] max-w-[180px] transition-colors"
          >
            <Target size={13} weight="duotone" style={{ color: accentText }} className="shrink-0" />
            <span className="text-xs font-medium text-white truncate">{targetLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
});

export default FocusTimerRing;

