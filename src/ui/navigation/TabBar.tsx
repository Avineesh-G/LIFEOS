import React, { useCallback, useEffect, useRef, useState } from 'react';
import { triggerHaptic } from '../../utils/haptics';
import { prefetchRoute } from '../../utils/routePrefetch';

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
  onProfileClick?: () => void;
  isProfileActive?: boolean;
  profilePhotoURL?: string | null;
  profileInitial?: string;
  lunaState?: 'idle' | 'listening' | 'thinking' | 'unread';
  className?: string;
}

/**
 * JioHotstar-Matched Full-Width Edge-to-Edge Curved Bottom Navigation Bar
 * - Single seamless inline SVG defines the curved arch body, active spotlight (clipped
 *   exactly to the curved crest with ZERO flat horizontal cropping or seam), and the
 *   luminous breathing gradient rim.
 * - Active tab shows module-colored filled icon + micro-label; inactive tabs show muted
 *   module-colored outline icons only.
 * - Far-right circular gradient avatar opens More / Profile Hub.
 */
export const TabBar = React.memo(function TabBar({
  items,
  activeKey,
  onChange,
  onProfileClick,
  isProfileActive = false,
  profilePhotoURL,
  profileInitial = 'U',
  className = '',
}: TabBarProps) {
  const hasProfileSlot = typeof onProfileClick === 'function';
  const totalSlots = Math.max(1, items.length + (hasProfileSlot ? 1 : 0));

  const activeRouteIndex = items.findIndex((t) => t.key === activeKey);
  const activeIndex = isProfileActive && hasProfileSlot ? items.length : activeRouteIndex;
  const hasActiveSlot = activeIndex >= 0;

  const activeCurveColors =
    isProfileActive && hasProfileSlot
      ? { start: '#60A5FA', mid: '#A855F7', end: '#C084FC', spot: '#8B5CF6' }
      : activeRouteIndex >= 0 && items[activeRouteIndex]?.key === 'gym'
      ? { start: '#FDBA74', mid: '#FB923C', end: '#F59E0B', spot: '#FB923C' }
      : activeRouteIndex >= 0 && items[activeRouteIndex]?.key === 'nutrition'
      ? { start: '#86EFAC', mid: '#4ADE80', end: '#10B981', spot: '#4ADE80' }
      : { start: '#38BDF8', mid: '#60A5FA', end: '#818CF8', spot: '#38BDF8' };

  const handleTabClick = useCallback(
    (tab: TabItem) => {
      triggerHaptic('medium');
      onChange(tab.key);
    },
    [onChange]
  );

  const handleProfileClick = useCallback(() => {
    if (!onProfileClick) return;
    triggerHaptic('medium');
    onProfileClick();
  }, [onProfileClick]);

  const navRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [spotMetrics, setSpotMetrics] = useState<{ cx: number; rx: number }>({ cx: 50, rx: 64 });

  // Measure exact active slot center inside the centered rail so the SVG spotlight
  // aligns dead-center behind the active icon on every width (320px phone → desktop).
  useEffect(() => {
    const updateSpot = () => {
      const navEl = navRef.current;
      const railEl = railRef.current;
      if (!navEl || !railEl || !hasActiveSlot) return;

      const navRect = navEl.getBoundingClientRect();
      const railRect = railEl.getBoundingClientRect();
      if (navRect.width <= 0) return;

      const slotWidth = railRect.width / totalSlots;
      const centerPx = (railRect.left - navRect.left) + (activeIndex + 0.5) * slotWidth;
      const cx = (centerPx / navRect.width) * 400;
      const rx = Math.max(32, Math.min(82, ((slotWidth * 1.15) / navRect.width) * 400));
      setSpotMetrics({ cx, rx });
    };

    updateSpot();
    window.addEventListener('resize', updateSpot, { passive: true });
    return () => window.removeEventListener('resize', updateSpot);
  }, [activeIndex, totalSlots, hasActiveSlot]);

  return (
    <nav
      ref={navRef}
      aria-label="Primary navigation"
      className={`jh-bottom-nav relative w-full select-none pointer-events-auto ${className}`}
      style={{
        paddingBottom: 'var(--safe-bottom)',
        paddingLeft: 'var(--safe-left)',
        paddingRight: 'var(--safe-right)',
      }}
    >
      {/* Top gradient dissolve scrim so scrolling cards melt cleanly behind the curve */}
      <div className="jh-bottom-fade" aria-hidden="true" />

      {/* Single seamless SVG: curved bar fill + curved-clipped spotlight + luminous animated rim */}
      <svg
        className="jh-bar-svg"
        viewBox="0 0 400 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="jhBarArchClip">
            <path d="M0,22 Q200,2 400,22 L400,120 L0,120 Z" />
          </clipPath>

          <linearGradient id="jhBarFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0A0E17" />
            <stop offset="100%" stopColor="#050608" />
          </linearGradient>

          <radialGradient id="jhActiveSpot" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={activeCurveColors.spot} stopOpacity="0.40" />
            <stop offset="45%" stopColor={activeCurveColors.mid} stopOpacity="0.18" />
            <stop offset="100%" stopColor={activeCurveColors.spot} stopOpacity="0" />
          </radialGradient>

          <linearGradient id="jhCurveRim" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={activeCurveColors.start} stopOpacity="0" />
            <stop offset="14%" stopColor={activeCurveColors.start} stopOpacity="0.48" />
            <stop offset="50%" stopColor={activeCurveColors.mid} stopOpacity="1" />
            <stop offset="86%" stopColor={activeCurveColors.end} stopOpacity="0.48" />
            <stop offset="100%" stopColor={activeCurveColors.end} stopOpacity="0" />
          </linearGradient>

          <linearGradient id="jhCurveGlow" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={activeCurveColors.start} stopOpacity="0" />
            <stop offset="50%" stopColor={activeCurveColors.mid} stopOpacity="0.46" />
            <stop offset="100%" stopColor={activeCurveColors.end} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Seamless curved bar background + active spotlight clipped right to the curved border */}
        <g clipPath="url(#jhBarArchClip)">
          <rect x="0" y="0" width="400" height="120" fill="url(#jhBarFill)" />
          {hasActiveSlot && (
            <ellipse
              cx={spotMetrics.cx}
              cy="44"
              rx={spotMetrics.rx}
              ry="56"
              fill="url(#jhActiveSpot)"
              style={{
                transition: 'cx 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
              }}
            />
          )}
        </g>

        {/* Soft luminous halo hugging the curve crest */}
        <path
          className="jh-rim-pulse"
          d="M0,22 Q200,2 400,22"
          fill="none"
          stroke="url(#jhCurveGlow)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />

        {/* Crisp luminous gradient crest stroke along the exact curve */}
        <path
          className="jh-rim-pulse"
          d="M0,22 Q200,2 400,22"
          fill="none"
          stroke="url(#jhCurveRim)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>

      {/* Centered content rail (prevents over-stretching on tablets/landscape) */}
      <div
        ref={railRef}
        className="relative z-10 w-full max-w-lg mx-auto flex items-stretch"
        style={{ height: 'var(--dock-height)' }}
      >
        {/* Navigation Route Slots */}
        {items.map((tab) => {
          const isSelected = !isProfileActive && tab.key === activeKey;
          const tabColor = tab.tint || '#93C5FD';

          return (
            <button
              key={tab.key}
              type="button"
              aria-label={tab.label}
              aria-current={isSelected ? 'page' : undefined}
              title={tab.label}
              onMouseEnter={() => {
                if (tab.route) prefetchRoute(tab.route);
              }}
              onPointerDown={() => {
                if (tab.route) prefetchRoute(tab.route);
              }}
              onClick={() => handleTabClick(tab)}
              className="relative z-10 flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-[3px] cursor-pointer outline-none focus:outline-none focus-visible:outline-none active:scale-95 transition-transform duration-150 touch-manipulation antialiased"
              style={{
                color: tabColor,
                opacity: isSelected ? 1 : 0.62,
              }}
            >
              <span
                className="flex items-center justify-center leading-none transition-transform duration-150"
                style={{
                  transform: isSelected ? 'translate3d(0, -1px, 0) scale(1.06)' : 'translate3d(0, 0, 0) scale(1)',
                  color: tabColor,
                }}
              >
                {isSelected ? tab.activeIcon : tab.icon}
              </span>

              {isSelected && (
                <span
                  className="text-[10.5px] font-semibold tracking-[-0.01em] leading-none whitespace-nowrap"
                  style={{ color: tabColor }}
                >
                  {tab.label}
                </span>
              )}
            </button>
          );
        })}

        {/* Far-Right Gradient Circular Profile / More Avatar Slot */}
        {hasProfileSlot && (
          <button
            type="button"
            aria-label="More and profile"
            aria-expanded={isProfileActive}
            title="More & Profile"
            onClick={handleProfileClick}
            className="relative z-10 flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-[3px] cursor-pointer outline-none focus:outline-none focus-visible:outline-none active:scale-95 transition-transform duration-150 touch-manipulation antialiased"
          >
            <span
              className="w-[28px] h-[28px] rounded-full flex items-center justify-center transition-transform duration-150"
              style={{
                background: 'linear-gradient(135deg, #38BDF8 0%, #6366F1 50%, #C084FC 100%)',
                boxShadow: isProfileActive
                  ? '0 0 16px -1px rgba(168, 85, 247, 0.65), 0 2px 8px rgba(0, 0, 0, 0.55)'
                  : '0 0 12px -2px rgba(99, 102, 241, 0.48), 0 2px 6px rgba(0, 0, 0, 0.5)',
                transform: isProfileActive
                  ? 'translate3d(0, -1px, 0) scale(1.06)'
                  : 'translate3d(0, 0, 0) scale(1)',
                padding: '2px',
              }}
            >
              <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-[#0A0E17] p-[1px]">
                {profilePhotoURL ? (
                  <img
                    src={profilePhotoURL}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <span
                    className="w-full h-full rounded-full flex items-center justify-center text-[11.5px] font-bold text-white leading-none select-none"
                    style={{
                      background: 'radial-gradient(circle at 30% 28%, #60A5FA 0%, #6366F1 55%, #7C3AED 100%)',
                    }}
                  >
                    {profileInitial}
                  </span>
                )}
              </span>
            </span>

            {isProfileActive && (
              <span className="text-[10.5px] font-semibold tracking-[-0.01em] leading-none text-[#C084FC] whitespace-nowrap">
                More
              </span>
            )}
          </button>
        )}
      </div>
    </nav>
  );
});

export default TabBar;
