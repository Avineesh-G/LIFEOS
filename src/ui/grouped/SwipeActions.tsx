import React, { useState, useRef } from 'react';
import { triggerHaptic } from '../../utils/haptics';

export interface SwipeActionItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  onClick: () => void;
}

export interface SwipeActionsProps {
  actions: SwipeActionItem[];
  children: React.ReactNode;
  className?: string;
}

export function SwipeActions({
  actions,
  children,
  className = '',
}: SwipeActionsProps) {
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const swipeStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseOffset: number;
    axis: 'pending' | 'x' | 'y';
  } | null>(null);
  const fgRef = useRef<HTMLDivElement>(null);

  const maxReveal = actions.length * 68;
  const isRevealed = isDragging || offset < 0;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffset: offset,
      axis: 'pending',
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeStateRef.current;
    if (!s || s.pointerId !== e.pointerId) return;

    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;

    if (s.axis === 'pending') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (s.axis === 'x') {
        setIsDragging(true);
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      }
    }

    if (s.axis !== 'x') return;

    const raw = s.baseOffset + dx;
    const clamped = raw > 0 ? 0 : raw < -maxReveal ? -maxReveal + (raw + maxReveal) * 0.15 : raw;
    if (fgRef.current) {
      fgRef.current.style.transition = 'none';
      fgRef.current.style.transform = `translate3d(${clamped}px, 0, 0)`;
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeStateRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    swipeStateRef.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}

    if (s.axis !== 'x') return;
    setIsDragging(false);

    const dx = e.clientX - s.startX;
    const finalOffset = s.baseOffset + dx;
    if (fgRef.current) {
      fgRef.current.style.transition = '';
      fgRef.current.style.transform = '';
    }

    if (dx < -180 && actions.length > 0) {
      triggerHaptic('success');
      actions[0].onClick();
      setOffset(0);
    } else if (finalOffset < -40) {
      triggerHaptic('selection');
      setOffset(-maxReveal);
    } else {
      setOffset(0);
    }
  };

  return (
    <div className={`relative overflow-hidden w-full select-none ${className}`}>
      {/* Background action buttons (hidden from pointer/a11y/focus until swiped open) */}
      <div
        aria-hidden={!isRevealed}
        className={`absolute inset-y-0 right-0 flex items-stretch transition-opacity duration-100 ${
          isRevealed ? 'opacity-100 visible pointer-events-auto' : 'opacity-0 invisible pointer-events-none'
        }`}
      >
        {actions.map((act) => (
          <button
            key={act.key}
            type="button"
            tabIndex={isRevealed ? 0 : -1}
            onClick={() => {
              triggerHaptic('selection');
              act.onClick();
              setOffset(0);
              setIsDragging(false);
            }}
            className="w-[68px] flex flex-col items-center justify-center gap-1 text-white font-medium text-xs transition-opacity active:opacity-80"
            style={{ backgroundColor: act.color }}
          >
            <span className="text-lg">{act.icon}</span>
            <span>{act.label}</span>
          </button>
        ))}
      </div>

      {/* Foreground Content */}
      <div
        ref={fgRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{ transform: offset !== 0 ? `translate3d(${offset}px, 0, 0)` : undefined }}
        className="relative bg-[#130F12] z-10 touch-pan-y transition-transform duration-150 ease-out"
      >
        {children}
      </div>
    </div>
  );
}
