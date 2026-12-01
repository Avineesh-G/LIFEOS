import React from 'react';
import type { MealSlot } from '../../types';
import { triggerHaptic } from '../../utils/haptics';

export interface MealSlotCalorieData {
  slot: MealSlot;
  label: string;
  shortLabel: string;
  time: string;
  color: string;
  textColor?: string;
  calories: number;
  isSkipped: boolean;
  estBudget: number;
}

export interface SplitCalorieCircleProps {
  slotsData: MealSlotCalorieData[];
  caloriesRemaining: number;
  caloriesEaten: number;
  calorieTarget: number;
  onSelectSlot?: (slot: MealSlot) => void;
  selectedSlot?: MealSlot | null;
}

/**
 * Converts polar coordinates to cartesian SVG coordinates.
 * Angle in degrees is measured clockwise from 12 o'clock (0 deg = top).
 */
function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: Number((centerX + radius * Math.cos(angleInRadians)).toFixed(2)),
    y: Number((centerY + radius * Math.sin(angleInRadians)).toFixed(2)),
  };
}

/**
 * Generates an SVG path for a clockwise circular arc from startAngle to endAngle.
 */
function describeArcClockwise(
  centerX: number,
  centerY: number,
  radius: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(centerX, centerY, radius, startAngle);
  const end = polarToCartesian(centerX, centerY, radius, endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    start.x,
    start.y,
    'A',
    radius,
    radius,
    0,
    largeArcFlag,
    1,
    end.x,
    end.y,
  ].join(' ');
}

// 5 symmetric 60-degree meal arcs with clean 12-degree calibrated separations (5 x 72 = 360)
const SLOT_ANGLES: Record<MealSlot, { start: number; end: number }> = {
  breakfast: { start: 6, end: 66 },
  lunch: { start: 78, end: 138 },
  snacks: { start: 150, end: 210 },
  dinner: { start: 222, end: 282 },
  nightCanteen: { start: 294, end: 354 },
};

const SIZE = 204;
const CENTER = SIZE / 2; // 102
const RADIUS = 79;
const STROKE_WIDTH = 14;
const OUTER_SELECT_RADIUS = RADIUS + 11;
const INNER_BEZEL_RADIUS = RADIUS - 13;

// Static background tracks and starter caps for crisp zero-recompute rendering
const STATIC_TRACK_PATHS: Record<MealSlot, string> = {
  breakfast: describeArcClockwise(CENTER, CENTER, RADIUS, 6, 66),
  lunch: describeArcClockwise(CENTER, CENTER, RADIUS, 78, 138),
  snacks: describeArcClockwise(CENTER, CENTER, RADIUS, 150, 210),
  dinner: describeArcClockwise(CENTER, CENTER, RADIUS, 222, 282),
  nightCanteen: describeArcClockwise(CENTER, CENTER, RADIUS, 294, 354),
};

const STATIC_STARTER_CAP_PATHS: Record<MealSlot, string> = {
  breakfast: describeArcClockwise(CENTER, CENTER, RADIUS, 6, 10),
  lunch: describeArcClockwise(CENTER, CENTER, RADIUS, 78, 82),
  snacks: describeArcClockwise(CENTER, CENTER, RADIUS, 150, 154),
  dinner: describeArcClockwise(CENTER, CENTER, RADIUS, 222, 226),
  nightCanteen: describeArcClockwise(CENTER, CENTER, RADIUS, 294, 298),
};

const STATIC_SELECT_PATHS: Record<MealSlot, string> = {
  breakfast: describeArcClockwise(CENTER, CENTER, OUTER_SELECT_RADIUS, 6, 66),
  lunch: describeArcClockwise(CENTER, CENTER, OUTER_SELECT_RADIUS, 78, 138),
  snacks: describeArcClockwise(CENTER, CENTER, OUTER_SELECT_RADIUS, 150, 210),
  dinner: describeArcClockwise(CENTER, CENTER, OUTER_SELECT_RADIUS, 222, 282),
  nightCanteen: describeArcClockwise(CENTER, CENTER, OUTER_SELECT_RADIUS, 294, 354),
};

// 20 calibrated inner dial tick marks aligned with the 5 sector dividers (0, 72, 144, 216, 288)
const CALIBRATION_TICKS = Array.from({ length: 20 }, (_, i) => {
  const angle = i * 18;
  const isMajor = angle % 72 === 0;
  const inner = polarToCartesian(CENTER, CENTER, INNER_BEZEL_RADIUS - (isMajor ? 6 : 3.5), angle);
  const outer = polarToCartesian(CENTER, CENTER, INNER_BEZEL_RADIUS, angle);
  return { angle, isMajor, inner, outer };
});

export const SplitCalorieCircle: React.FC<SplitCalorieCircleProps> = React.memo(({
  slotsData,
  caloriesRemaining,
  caloriesEaten,
  calorieTarget,
  onSelectSlot,
  selectedSlot,
}) => {
  const handleSlotClick = (slot: MealSlot) => {
    triggerHaptic('light');
    if (onSelectSlot) {
      onSelectSlot(slot);
    }
  };

  const safeTarget = Math.max(1, calorieTarget || 2200);
  const isOverTarget = caloriesEaten > safeTarget;
  const deltaCalories = isOverTarget ? caloriesEaten - safeTarget : caloriesRemaining;
  const utilizationPct = Math.round((caloriesEaten / safeTarget) * 100);

  return (
    <div className="flex flex-col items-center w-full gap-3 select-none">
      {/* ── Precision Segmented Instrument Gauge ── */}
      <div className="relative w-[204px] h-[204px] flex items-center justify-center shrink-0">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="overflow-visible"
          aria-label="Daily meal calorie allocation dial"
        >
          {/* Inner precision chronograph reference ring */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={INNER_BEZEL_RADIUS}
            fill="none"
            stroke="rgba(255, 255, 255, 0.045)"
            strokeWidth={1}
          />

          {/* Calibrated watch-bezel degree ticks */}
          {CALIBRATION_TICKS.map(({ angle, isMajor, inner, outer }) => (
            <line
              key={`tick-${angle}`}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke={isMajor ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.055)'}
              strokeWidth={isMajor ? 1.25 : 0.85}
              style={{ strokeLinecap: 'butt' }}
            />
          ))}

          {/* 5 Meal Arcs */}
          {slotsData.map((slot) => {
            const isSelected = selectedSlot === slot.slot;
            const hasCalories = slot.calories > 0;
            const trackPath = STATIC_TRACK_PATHS[slot.slot];
            const capPath = STATIC_STARTER_CAP_PATHS[slot.slot];
            const selectPath = STATIC_SELECT_PATHS[slot.slot];
            const bounds = SLOT_ANGLES[slot.slot];
            if (!trackPath || !bounds) return null;

            const sectorSpan = bounds.end - bounds.start; // 60 deg
            const fillRatio = Math.min(1, slot.calories / Math.max(1, slot.estBudget));
            const activeAngleEnd = hasCalories
              ? bounds.start + Math.max(8, fillRatio * sectorSpan)
              : bounds.start;
            const activePath = hasCalories
              ? describeArcClockwise(CENTER, CENTER, RADIUS, bounds.start, activeAngleEnd)
              : null;

            return (
              <g
                key={slot.slot}
                onClick={() => handleSlotClick(slot.slot)}
                className="cursor-pointer transition-opacity duration-150"
                style={{ opacity: selectedSlot && !isSelected ? 0.45 : 1 }}
              >
                {/* Neutral Slate Track (Zero Muddy Brown) */}
                <path
                  d={trackPath}
                  fill="none"
                  stroke={slot.isSkipped ? 'rgba(255, 69, 58, 0.14)' : '#1E2028'}
                  strokeWidth={isSelected ? STROKE_WIDTH + 2 : STROKE_WIDTH}
                  style={{ strokeLinecap: 'butt', strokeLinejoin: 'miter' }}
                />

                {/* Subtle Keyed Color Cap for Unlogged Slot Identification */}
                {!hasCalories && !slot.isSkipped && capPath && (
                  <path
                    d={capPath}
                    fill="none"
                    stroke={slot.color}
                    strokeWidth={isSelected ? STROKE_WIDTH + 2 : STROKE_WIDTH}
                    opacity={0.78}
                    style={{ strokeLinecap: 'butt', strokeLinejoin: 'miter' }}
                  />
                )}

                {/* Proportional Active Calorie Fill Arc */}
                {activePath && (
                  <path
                    d={activePath}
                    fill="none"
                    stroke={slot.color}
                    strokeWidth={isSelected ? STROKE_WIDTH + 2 : STROKE_WIDTH}
                    style={{ strokeLinecap: 'butt', strokeLinejoin: 'miter' }}
                  />
                )}

                {/* Skipped Meal Pattern Arc */}
                {slot.isSkipped && (
                  <path
                    d={trackPath}
                    fill="none"
                    stroke="#FF453A"
                    strokeWidth={STROKE_WIDTH}
                    strokeDasharray="3 4"
                    opacity={0.48}
                    style={{ strokeLinecap: 'butt', strokeLinejoin: 'miter' }}
                  />
                )}

                {/* Outer Precision Indicator when Selected */}
                {isSelected && selectPath && (
                  <path
                    d={selectPath}
                    fill="none"
                    stroke={slot.color}
                    strokeWidth={2}
                    opacity={0.9}
                    style={{ strokeLinecap: 'round' }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* ── Formal Center Readout ── */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
          <span
            className="text-[9px] font-bold uppercase tracking-[0.16em]"
            style={{
              color: isOverTarget ? '#FF6961' : 'rgba(235, 235, 245, 0.50)',
            }}
          >
            {isOverTarget ? 'Daily Surplus' : 'Remaining'}
          </span>

          <span className="text-[30px] font-extrabold text-white tabular-nums tracking-[-0.03em] leading-none mt-0.5">
            {isOverTarget ? `+${deltaCalories.toLocaleString()}` : deltaCalories.toLocaleString()}
          </span>

          <span className="text-[10px] font-semibold text-[rgba(235,235,245,0.52)] mt-0.5 tracking-tight">
            {isOverTarget ? 'kcal over target' : 'kcal available'}
          </span>

          <span
            className="mt-1.5 px-2.5 py-0.5 rounded-full text-[9.5px] font-bold tabular-nums"
            style={{
              backgroundColor: isOverTarget ? 'rgba(255, 69, 58, 0.16)' : '#1C1E26',
              color: isOverTarget
                ? '#FF6961'
                : caloriesEaten > 0
                  ? '#FFD60A'
                  : 'rgba(235, 235, 245, 0.68)',
            }}
          >
            {utilizationPct}% of {safeTarget.toLocaleString()}
          </span>
        </div>
      </div>

      {/* ── Formal 5-Slot Interactive Meal Allocation Ledger ── */}
      <div className="grid grid-cols-5 gap-1.5 w-full">
        {slotsData.map((slot) => {
          const isSelected = selectedSlot === slot.slot;
          const hasCalories = slot.calories > 0;
          const accentBarColor = slot.isSkipped ? '#FF453A' : slot.color;

          return (
            <button
              key={`ledger-${slot.slot}`}
              type="button"
              onClick={() => handleSlotClick(slot.slot)}
              className="flex flex-col items-start justify-between px-2 py-2 rounded-[14px] text-left transition-transform duration-150 active:scale-[0.97]"
              style={{
                backgroundColor: isSelected
                  ? 'rgba(255, 159, 10, 0.12)'
                  : '#1B1C23',
                opacity: selectedSlot && !isSelected ? 0.68 : 1,
              }}
            >
              {/* Color Key Accent Rule */}
              <span
                className="w-full h-[2.5px] rounded-full mb-1.5"
                style={{
                  backgroundColor: accentBarColor,
                  opacity: hasCalories || slot.isSkipped || isSelected ? 1 : 0.72,
                }}
              />

              <span
                className="text-[9px] font-bold uppercase tracking-[0.06em] whitespace-nowrap leading-none"
                style={{
                  color: slot.isSkipped
                    ? '#FF6961'
                    : isSelected
                      ? '#FFFFFF'
                      : (slot.textColor || 'rgba(235, 235, 245, 0.72)'),
                }}
              >
                {slot.shortLabel}
              </span>

              <span className="text-[12px] font-extrabold text-white tabular-nums leading-tight mt-1 whitespace-nowrap">
                {slot.isSkipped ? 'Skip' : slot.calories.toLocaleString()}
              </span>

              <span className="text-[8.5px] font-semibold text-[rgba(235,235,245,0.42)] tabular-nums leading-none mt-0.5 whitespace-nowrap">
                {slot.isSkipped ? 'Skipped' : `/ ${slot.estBudget}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
