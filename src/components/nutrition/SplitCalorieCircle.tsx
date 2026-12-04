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
  summarySlot?: React.ReactNode;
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

// 5 symmetric 56-degree meal arcs with 16-degree gaps to keep round stroke caps cleanly separated
const SLOT_ANGLES: Record<MealSlot, { start: number; end: number }> = {
  breakfast: { start: 8, end: 64 },
  lunch: { start: 80, end: 136 },
  snacks: { start: 152, end: 208 },
  dinner: { start: 224, end: 280 },
  nightCanteen: { start: 296, end: 352 },
};

const SIZE = 148;
const CENTER = SIZE / 2; // 74
const RADIUS = 60;
const STROKE_WIDTH = 9;
const INNER_RING_RADIUS = RADIUS - 10;
const OUTER_HALO_RADIUS = RADIUS + 8;

const STATIC_TRACK_PATHS: Record<MealSlot, string> = {
  breakfast: describeArcClockwise(CENTER, CENTER, RADIUS, 8, 64),
  lunch: describeArcClockwise(CENTER, CENTER, RADIUS, 80, 136),
  snacks: describeArcClockwise(CENTER, CENTER, RADIUS, 152, 208),
  dinner: describeArcClockwise(CENTER, CENTER, RADIUS, 224, 280),
  nightCanteen: describeArcClockwise(CENTER, CENTER, RADIUS, 296, 352),
};

const STATIC_SELECT_PATHS: Record<MealSlot, string> = {
  breakfast: describeArcClockwise(CENTER, CENTER, OUTER_HALO_RADIUS, 8, 64),
  lunch: describeArcClockwise(CENTER, CENTER, OUTER_HALO_RADIUS, 80, 136),
  snacks: describeArcClockwise(CENTER, CENTER, OUTER_HALO_RADIUS, 152, 208),
  dinner: describeArcClockwise(CENTER, CENTER, OUTER_HALO_RADIUS, 224, 280),
  nightCanteen: describeArcClockwise(CENTER, CENTER, OUTER_HALO_RADIUS, 296, 352),
};

const COMPACT_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Brk',
  lunch: 'Lunch',
  snacks: 'Snack',
  dinner: 'Dinner',
  nightCanteen: 'Night',
};

export const SplitCalorieCircle: React.FC<SplitCalorieCircleProps> = React.memo(({
  slotsData,
  caloriesRemaining,
  caloriesEaten,
  calorieTarget,
  onSelectSlot,
  selectedSlot,
  summarySlot,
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
    <div className="flex flex-col w-full gap-2.5 select-none">
      {/* ── Dial + Summary Side-by-Side Row ── */}
      <div className="flex flex-col min-[350px]:flex-row items-center gap-3 w-full">
        <div className="relative w-[148px] h-[148px] flex items-center justify-center shrink-0">
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="overflow-visible"
            aria-label="Daily meal calorie allocation dial"
          >
            {/* Subtle concentric hairline guide */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={INNER_RING_RADIUS}
              fill="none"
              stroke="rgba(255, 255, 255, 0.05)"
              strokeWidth={1}
            />

            {/* 5 Calibrated Rounded Meal Sectors */}
            {slotsData.map((slot) => {
              const isSelected = selectedSlot === slot.slot;
              const hasCalories = slot.calories > 0;
              const trackPath = STATIC_TRACK_PATHS[slot.slot];
              const selectPath = STATIC_SELECT_PATHS[slot.slot];
              const bounds = SLOT_ANGLES[slot.slot];
              if (!trackPath || !bounds) return null;

              const sectorSpan = bounds.end - bounds.start; // 56 deg
              const fillRatio = Math.min(1, slot.calories / Math.max(1, slot.estBudget));
              const activeAngleEnd = hasCalories
                ? bounds.start + Math.max(5, fillRatio * sectorSpan)
                : bounds.start;
              const activePath = hasCalories
                ? describeArcClockwise(CENTER, CENTER, RADIUS, bounds.start, activeAngleEnd)
                : null;

              return (
                <g
                  key={slot.slot}
                  onClick={() => handleSlotClick(slot.slot)}
                  className="cursor-pointer transition-opacity duration-150"
                  style={{ opacity: selectedSlot && !isSelected ? 0.42 : 1 }}
                >
                  {/* Base OLED Slate Track */}
                  <path
                    d={trackPath}
                    fill="none"
                    stroke={slot.isSkipped ? 'rgba(181, 75, 107, 0.16)' : 'rgba(226, 139, 164, 0.08)'}
                    strokeWidth={isSelected ? STROKE_WIDTH + 1.5 : STROKE_WIDTH}
                    strokeLinecap="round"
                  />

                  {/* Subtle Color Sector Identity Tint when Empty */}
                  {!hasCalories && !slot.isSkipped && (
                    <path
                      d={trackPath}
                      fill="none"
                      stroke={slot.color}
                      strokeWidth={isSelected ? STROKE_WIDTH + 1.5 : STROKE_WIDTH}
                      strokeLinecap="round"
                      opacity={isSelected ? 0.42 : 0.16}
                    />
                  )}

                  {/* Active Logged Calorie Fill */}
                  {activePath && (
                    <path
                      d={activePath}
                      fill="none"
                      stroke={slot.color}
                      strokeWidth={isSelected ? STROKE_WIDTH + 1.5 : STROKE_WIDTH}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Outer Focus Arc */}
                  {isSelected && selectPath && (
                    <path
                      d={selectPath}
                      fill="none"
                      stroke={slot.color}
                      strokeWidth={1.75}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* ── Clean Center Typography (Google Sans Flex hierarchy) ── */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
            <span
              className="text-[10.5px] font-medium leading-none"
              style={{
                color: isOverTarget ? '#E28BA4' : 'rgba(235, 235, 245, 0.56)',
              }}
            >
              {isOverTarget ? 'Over' : 'Remaining'}
            </span>

            <span className="text-[25px] font-semibold text-white tabular-nums tracking-[-0.025em] leading-none mt-1">
              {isOverTarget ? `+${deltaCalories.toLocaleString()}` : deltaCalories.toLocaleString()}
            </span>

            <span className="text-[10px] font-medium tabular-nums text-[rgba(235,235,245,0.48)] leading-none mt-1">
              {utilizationPct}% of {safeTarget.toLocaleString()}
            </span>
          </div>
        </div>

        {summarySlot && <div className="flex-1 w-full min-w-0">{summarySlot}</div>}
      </div>

      {/* ── Compact 5-Slot Interactive Pill Strip ── */}
      <div className="grid grid-cols-5 gap-1.5 w-full">
        {slotsData.map((slot) => {
          const isSelected = selectedSlot === slot.slot;
          const hasCalories = slot.calories > 0;
          const dotColor = slot.isSkipped ? '#B54B6B' : slot.color;

          return (
            <button
              key={`ledger-${slot.slot}`}
              type="button"
              onClick={() => handleSlotClick(slot.slot)}
              className="flex flex-col items-start justify-center px-2 py-1.5 rounded-[12px] text-left transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              style={{
                background: isSelected
                  ? 'linear-gradient(155deg, rgba(201, 97, 128, 0.22) 0%, rgba(181, 75, 107, 0.12) 100%)'
                  : 'linear-gradient(155deg, rgba(201, 97, 128, 0.07) 0%, rgba(22, 16, 20, 0.96) 100%)',
                opacity: selectedSlot && !isSelected ? 0.65 : 1,
              }}
            >
              <div className="flex items-center gap-1 min-w-0 w-full">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: dotColor,
                    opacity: hasCalories || slot.isSkipped || isSelected ? 1 : 0.72,
                  }}
                />
                <span
                  className="text-[10px] font-medium truncate leading-none"
                  style={{
                    color: slot.isSkipped
                      ? '#D6708D'
                      : isSelected
                        ? '#FFFFFF'
                        : 'rgba(235, 235, 245, 0.68)',
                  }}
                >
                  {COMPACT_SLOT_LABELS[slot.slot] || slot.shortLabel}
                </span>
              </div>

              <span className="text-[12px] font-semibold text-white tabular-nums leading-tight mt-1 whitespace-nowrap">
                {slot.isSkipped ? 'Skip' : `${slot.calories.toLocaleString()}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
