import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { triggerHaptic } from '../../utils/haptics';
import { prefetchRoute } from '../../utils/routePrefetch';
import { LunaComicBubbleIcon } from '../tokens/icons';
import { MOTION_SPRINGS } from '../tokens/motion';

export interface TabItem {
  key: string;
  label: string;
  route?: string;
  icon: React.ReactNode;
  activeIcon: React.ReactNode;
  tint?: string;
}

export interface TabBarProps {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  onAiClick?: () => void;
  lunaState?: 'idle' | 'listening' | 'thinking' | 'unread';
  className?: string;
}

/**
 * Pure Apple Liquid Navigation Bar — 4-Slot Icon-Only Floating Capsule
 * Features fluid horizontal swipe-drag droplet kinematics with instant route switching
 * and zero long-press slot editing friction.
 */
export function TabBar({
  items,
  activeKey,
  onChange,
  onAiClick,
  lunaState = 'idle',
  className = '',
}: TabBarProps) {
  const [optimisticKey, setOptimisticKey] = useState<string | null>(null);

  // Horizontal Swipe-Drag Gesture State
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [dragHoverIndex, setDragHoverIndex] = useState<number | null>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);
  const lastHapticIndexRef = useRef<number>(-1);
  const suppressClickRef = useRef(false);

  // Sync optimistic key back when parent activeKey updates
  useEffect(() => {
    setOptimisticKey(null);
  }, [activeKey]);

  const rawActiveIndex = items.findIndex((t) => t.key === (optimisticKey || activeKey));
  const hasValidActiveTab = rawActiveIndex !== -1;
  const activeIndex = Math.max(0, rawActiveIndex);
  const currentKey = optimisticKey || activeKey;

  const dispatchNavigation = useCallback(
    (targetKey: string) => {
      setOptimisticKey(targetKey);
      onChange(targetKey);
    },
    [onChange]
  );

  const calculateSlotFromCoord = useCallback(
    (clientX: number): { index: number; offsetPx: number } => {
      if (!trackRef.current) return { index: activeIndex, offsetPx: 0 };
      const rect = trackRef.current.getBoundingClientRect();
      const trackWidth = rect.width;
      const tabCount = Math.max(1, items.length);
      const tabWidth = trackWidth / tabCount;

      const relX = Math.max(0, Math.min(trackWidth, clientX - rect.left));
      const targetIndex = Math.min(tabCount - 1, Math.max(0, Math.floor(relX / tabWidth)));
      const dropletLeft = Math.max(0, Math.min(trackWidth - tabWidth, relX - tabWidth / 2));

      return { index: targetIndex, offsetPx: dropletLeft };
    },
    [items.length, activeIndex]
  );

  const handlePointerStart = (clientX: number, clientY: number) => {
    isDraggingRef.current = false;
    suppressClickRef.current = false;
    touchStartPosRef.current = { x: clientX, y: clientY };
    lastHapticIndexRef.current = activeIndex;
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!touchStartPosRef.current) return;
    const dx = Math.abs(clientX - touchStartPosRef.current.x);
    const dy = Math.abs(clientY - touchStartPosRef.current.y);

    if (dx > 6 || dy > 6) {
      if (!isDraggingRef.current && dx > 6) {
        isDraggingRef.current = true;
        setIsDragging(true);
        triggerHaptic('light');
      }

      if (isDraggingRef.current) {
        const { index, offsetPx } = calculateSlotFromCoord(clientX);
        setDragOffsetPx(offsetPx);
        setDragHoverIndex(index);

        if (index !== lastHapticIndexRef.current) {
          lastHapticIndexRef.current = index;
          triggerHaptic('selection');
          setOptimisticKey(items[index].key);
        }
      }
    }
  };

  const handlePointerEnd = (clientX?: number) => {
    const wasDragging = isDraggingRef.current;
    touchStartPosRef.current = null;
    isDraggingRef.current = false;
    setIsDragging(false);
    setDragHoverIndex(null);

    if (wasDragging) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);

      if (clientX !== undefined) {
        const { index } = calculateSlotFromCoord(clientX);
        triggerHaptic('save');
        const targetTab = items[index];
        if (targetTab) {
          dispatchNavigation(targetTab.key);
        }
      }
    }
  };

  const handleTabClick = (tab: TabItem) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    triggerHaptic('medium');
    dispatchNavigation(tab.key);
  };

  const tabWidthPercent = 100 / Math.max(1, items.length);
  const activeTabItem = items[activeIndex];
  const activeTint = activeTabItem?.tint || 'var(--app-accent-text, #64D2FF)';

  return (
    <div className={`relative flex items-center justify-center pointer-events-auto select-none gap-2.5 sm:gap-3 ${className}`}>
      {/* ── Icon-Only Water Liquid Glass Navigation Capsule (4 Fixed Slots) ── */}
      <div
        className="h-[54px] sm:h-[56px] px-2 sm:px-2.5 rounded-full glass-nav shadow-2xl flex items-center min-w-[238px] max-w-[280px] sm:min-w-[264px] sm:max-w-[300px] touch-none cursor-pointer"
        onMouseMove={(e) => isDraggingRef.current && handlePointerMove(e.clientX, e.clientY)}
        onMouseUp={(e) => handlePointerEnd(e.clientX)}
        onMouseLeave={() => isDraggingRef.current && handlePointerEnd()}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) handlePointerMove(t.clientX, t.clientY);
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          handlePointerEnd(t?.clientX);
        }}
        onTouchCancel={() => handlePointerEnd()}
      >
        {/* Navigation Track */}
        <div ref={trackRef} className="flex-1 flex items-center relative h-[44px] sm:h-[46px]">
          {/* Realistic Circular Water Droplet Lens (1:1 aspect circle, zero white focus rings) */}
          <div
            className="absolute top-0 bottom-0 pointer-events-none z-0 flex items-center justify-center"
            style={{
              width: `${tabWidthPercent}%`,
              opacity: hasValidActiveTab ? 1 : 0,
              willChange: isDragging ? 'transform' : 'auto',
              transform: isDragging
                ? `translate3d(${dragOffsetPx}px, 0, 0) scale(1.06, 0.94)`
                : `translate3d(${activeIndex * 100}%, 0, 0) scale(1, 1)`,
              transition: isDragging
                ? 'none'
                : 'transform 0.16s cubic-bezier(0.2, 0, 0, 1)',
            }}
          >
            <div
              className="relative w-[42px] h-[42px] sm:w-[44px] sm:h-[44px] rounded-full overflow-hidden"
              style={{
                background: `radial-gradient(ellipse 84% 52% at 50% 18%, rgba(255, 255, 255, 0.19) 0%, rgba(255, 255, 255, 0.04) 56%, transparent 86%), radial-gradient(circle at 50% 62%, color-mix(in srgb, ${activeTint} 13%, rgba(255, 255, 255, 0.05)) 0%, rgba(255, 255, 255, 0.06) 72%, rgba(255, 255, 255, 0.03) 100%)`,
                boxShadow: '0 6px 16px rgba(0, 0, 0, 0.68), 0 2px 6px rgba(0, 0, 0, 0.45)',
              }}
            >
              <div
                className="absolute inset-0 rounded-full pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse 68% 36% at 50% 22%, rgba(255, 255, 255, 0.13) 0%, transparent 78%), radial-gradient(ellipse 80% 40% at 50% 90%, rgba(0, 0, 0, 0.22) 0%, transparent 75%)',
                }}
              />
            </div>
          </div>

          {items.map((tab, idx) => {
            const isSelected =
              hasValidActiveTab &&
              (isDragging ? dragHoverIndex === idx : tab.key === currentKey);
            const iconTint = tab.tint || activeTint;

            return (
              <button
                key={tab.key}
                type="button"
                aria-label={tab.label}
                title={tab.label}
                onMouseEnter={() => {
                  if (tab.route) prefetchRoute(tab.route);
                }}
                onMouseDown={(e) => {
                  if (tab.route) prefetchRoute(tab.route);
                  handlePointerStart(e.clientX, e.clientY);
                }}
                onTouchStart={(e) => {
                  if (tab.route) prefetchRoute(tab.route);
                  const t = e.touches[0];
                  if (t) handlePointerStart(t.clientX, t.clientY);
                }}
                onTouchMove={(e) => {
                  const t = e.touches[0];
                  if (t) handlePointerMove(t.clientX, t.clientY);
                }}
                onTouchEnd={(e) => {
                  const t = e.changedTouches[0];
                  handlePointerEnd(t?.clientX);
                }}
                onClick={() => handleTabClick(tab)}
                className="relative flex-1 min-w-0 h-[44px] sm:h-[46px] rounded-full flex items-center justify-center select-none cursor-pointer transition-colors z-10 px-1 touch-none outline-none focus:outline-none focus-visible:outline-none"
                style={{
                  color: isSelected
                    ? iconTint
                    : 'rgba(235, 235, 245, 0.64)',
                }}
              >
                <div
                  className="flex items-center justify-center text-[22px] sm:text-[23px] shrink-0 transition-transform duration-150"
                  style={{ transform: isSelected ? 'scale(1.1)' : 'scale(1)' }}
                >
                  {isSelected ? tab.activeIcon : tab.icon}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Separate Standalone Luna AI Floating Orb ── */}
      {onAiClick && (
        <motion.button
          type="button"
          aria-label="Ask Luna AI"
          title="Ask Luna AI"
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.04 }}
          transition={MOTION_SPRINGS.bouncy}
          onMouseEnter={() => prefetchRoute('/ai')}
          onPointerDown={() => prefetchRoute('/ai')}
          onClick={() => {
            triggerHaptic('ai');
            onAiClick();
          }}
          className="relative h-[54px] w-[54px] sm:h-[56px] sm:w-[56px] rounded-full glass-nav shadow-2xl flex items-center justify-center cursor-pointer select-none shrink-0 outline-none focus:outline-none focus-visible:outline-none"
        >
          {lunaState === 'thinking' && (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-2 rounded-full border-2 border-transparent"
              style={{
                borderTopColor: 'var(--app-accent-text, #64D2FF)',
                borderRightColor: 'rgba(255, 255, 255, 0.35)',
              }}
            />
          )}

          {lunaState === 'listening' ? (
            <div className="flex items-center gap-0.5 h-4">
              {[0.4, 0.9, 0.6, 1.0, 0.5].map((scale, i) => (
                <motion.div
                  key={i}
                  animate={{ scaleY: [0.3, scale, 0.3] }}
                  transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                  className="w-0.5 rounded-full h-full"
                  style={{ backgroundColor: 'var(--app-accent-text, #64D2FF)' }}
                />
              ))}
            </div>
          ) : (
            <div className="relative z-10 flex items-center justify-center text-white/95">
              <LunaComicBubbleIcon size={23} />
            </div>
          )}

          {lunaState === 'unread' && (
            <span
              className="absolute top-2 right-2 w-2 h-2 rounded-full"
              style={{ backgroundColor: 'var(--app-accent-text, #64D2FF)' }}
            />
          )}
        </motion.button>
      )}
    </div>
  );
}

export default TabBar;
