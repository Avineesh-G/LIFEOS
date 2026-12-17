import React, { useMemo, useState, useEffect } from 'react';
import type { MealSlot, MealItemLog, MenuItem } from '../../types';
import type { SlotWindowStatus } from '../../utils/mealSchedule';
import { formatQuantityWithUnit, resolveFoodNutrition } from '../../utils/foodCatalogResolver';
import { triggerHaptic } from '../../utils/haptics';
import { resolveItemProteinLocal } from '../../utils/aiNutrition';
import { LunaComicBubbleIcon } from '../../ui/tokens/LunaComicBubbleIcon';
import { Plus, Minus, Trash, Prohibit, CaretDown, Clock } from '../../ui';
import {
  lookupMenuItemVerdict,
  type NutritionAiRecommendationResult,
} from '../../services/nutritionAiRecommendation';

export interface MealSlotConfig {
  slot: MealSlot;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  time: string;
  color: string;
  textColor?: string;
  estBudget: number;
}

export interface MealSlotCardProps {
  slotConfig: MealSlotConfig;
  windowStatus?: SlotWindowStatus;
  defaultExpanded?: boolean;
  isPreviewOnly?: boolean;
  isSkipped: boolean;
  slotItems: MealItemLog[];
  messItems: MenuItem[];
  proteinMap?: Record<string, number>;
  recommendation?: NutritionAiRecommendationResult | null;
  isSelected: boolean;
  onToggleSkip: (slot: MealSlot) => void;
  onOpenCustomLog: (slot: MealSlot) => void;
  onToggleMessItem: (slot: MealSlot, item: MenuItem) => void;
  onSetPortion: (slot: MealSlot, itemId: string, nextPortion: number) => void;
  onUpdatePortion: (slot: MealSlot, itemId: string, delta: number) => void;
  onRemoveItem: (slot: MealSlot, itemId: string) => void;
}

type MessFilterMode = 'all' | 'protein' | 'selected' | 'special';

const QUICK_MULTIPLIERS = [0.5, 1, 1.5, 2, 3];

export const MealSlotCard = React.memo(function MealSlotCard({
  slotConfig,
  windowStatus,
  defaultExpanded = true,
  isPreviewOnly = false,
  isSkipped,
  slotItems,
  messItems,
  proteinMap,
  recommendation,
  isSelected,
  onToggleSkip,
  onOpenCustomLog,
  onToggleMessItem,
  onSetPortion,
  onUpdatePortion,
  onRemoveItem,
}: MealSlotCardProps) {
  const hasLoggedItems = slotItems.length > 0;
  const [isExpanded, setIsExpanded] = useState<boolean>(
    () => defaultExpanded || isSelected || hasLoggedItems
  );
  const [filterMode, setFilterMode] = useState<MessFilterMode>('all');

  // Auto-expand cleanly if user clicks this arc on SplitCalorieCircle or selects the slot
  useEffect(() => {
    if (isSelected) {
      setIsExpanded(true);
    }
  }, [isSelected]);

  const slotCalories = useMemo(
    () => Math.round(slotItems.reduce((s, it) => s + it.calories * (it.portion || 1), 0)),
    [slotItems]
  );

  const slotProtein = useMemo(
    () =>
      Math.round(
        slotItems.reduce((s, it) => {
          const perServingProtein =
            it.protein !== undefined
              ? it.protein
              : resolveItemProteinLocal(it.name, it.calories, proteinMap);
          return s + perServingProtein * (it.portion || 1);
        }, 0) * 10
      ) / 10,
    [slotItems, proteinMap]
  );

  const loggedItemMap = useMemo(() => {
    const map = new Map<string, MealItemLog>();
    slotItems.forEach((it) => {
      map.set(it.name.toLowerCase().trim(), it);
    });
    return map;
  }, [slotItems]);

  interface EnrichedRow {
    raw: MenuItem;
    name: string;
    key: string;
    estCalories: number;
    unitProtein: number;
    servingUnit: string;
    servingWeightG?: number;
    stepSize: 0.5 | 1;
    isSpecial: boolean;
    diet?: 'veg' | 'non-veg' | null;
    verdict?: 'eat' | 'avoid' | 'neutral';
    reason?: string;
  }

  const { enrichedRows, specialCount, highProteinCount } = useMemo(() => {
    if (isSkipped || messItems.length === 0) {
      return { enrichedRows: [] as EnrichedRow[], specialCount: 0, highProteinCount: 0 };
    }

    const rows: EnrichedRow[] = [];
    let specCount = 0;
    let hpCount = 0;

    for (const item of messItems) {
      const rec = lookupMenuItemVerdict(recommendation, item.name);
      const rawProtein =
        item.estProtein !== undefined
          ? item.estProtein
          : resolveItemProteinLocal(item.name, item.estCalories, proteinMap);
      const isHighProt = rawProtein >= 8 || rec?.verdict === 'eat';
      if (item.isSpecial) specCount++;
      if (isHighProt) hpCount++;

      rows.push({
        raw: item,
        name: item.name,
        key: item.name.toLowerCase().trim(),
        estCalories: item.estCalories,
        unitProtein: Math.round(rawProtein * 10) / 10,
        servingUnit: item.servingUnit || 'serving',
        servingWeightG: item.servingWeightG,
        stepSize: item.stepSize || 0.5,
        isSpecial: Boolean(item.isSpecial),
        diet: item.diet,
        verdict: rec?.verdict,
        reason: rec?.reason,
      });
    }

    return { enrichedRows: rows, specialCount: specCount, highProteinCount: hpCount };
  }, [isSkipped, messItems, recommendation, proteinMap]);

  const { regularFiltered, specialFiltered } = useMemo(() => {
    const regular: EnrichedRow[] = [];
    const special: EnrichedRow[] = [];

    for (const row of enrichedRows) {
      if (filterMode === 'selected' && !loggedItemMap.has(row.key)) continue;
      if (filterMode === 'protein' && row.unitProtein < 6 && row.verdict !== 'eat') continue;
      if (filterMode === 'special' && !row.isSpecial) continue;

      if (row.isSpecial) special.push(row);
      else regular.push(row);
    }
    return { regularFiltered: regular, specialFiltered: special };
  }, [enrichedRows, filterMode, loggedItemMap]);

  const renderMessItemPill = (item: EnrichedRow, idx: number) => {
    const logged = loggedItemMap.get(item.key);
    const isItemSelected = !!logged;
    const portion = logged?.portion || 1;
    const unit = logged?.unit || item.servingUnit;
    const displayCalories = isItemSelected ? Math.round(item.estCalories * portion) : item.estCalories;
    const displayProtein =
      Math.round((isItemSelected ? item.unitProtein * portion : item.unitProtein) * 10) / 10;

    return (
      <button
        key={`${item.name}_${idx}`}
        type="button"
        disabled={isPreviewOnly}
        title={item.reason || undefined}
        onClick={() => {
          if (isPreviewOnly) return;
          onToggleMessItem(slotConfig.slot, item.raw);
        }}
        className={`px-3 py-1.5 rounded-full text-[12px] font-medium flex items-center gap-1.5 text-left transition-transform select-none touch-manipulation ${
          isPreviewOnly
            ? 'bg-white/[0.05] text-white/75 cursor-default'
            : isItemSelected
            ? 'droplet-active text-[var(--app-accent-text,#4ADE80)] font-semibold shadow-md cursor-pointer active:scale-95'
            : item.verdict === 'eat'
            ? 'bg-[#17171B] text-white/95 hover:bg-white/[0.08] cursor-pointer active:scale-95'
            : item.verdict === 'avoid'
            ? 'bg-[#151519] text-white/75 hover:bg-white/[0.08] cursor-pointer active:scale-95'
            : 'bg-white/[0.055] text-white/80 hover:text-white hover:bg-white/[0.09] cursor-pointer active:scale-95'
        }`}
      >
        {item.verdict === 'eat' && (
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#4ADE80' }} aria-label="Eat with protein" />
        )}
        {item.verdict === 'avoid' && (
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#FB7185' }} aria-label="Avoid" />
        )}
        <span className="leading-snug">{item.name}</span>
        {isItemSelected ? (
          <span className="px-1.5 py-0.2 rounded-md bg-white/20 text-white text-[10px] font-bold shrink-0 tabular-nums">
            {formatQuantityWithUnit(portion, unit)}
          </span>
        ) : (
          <span className="text-[10px] text-white/40 font-medium shrink-0">
            · {item.servingUnit}
          </span>
        )}
        <span
          className={`text-[10.5px] tabular-nums whitespace-nowrap shrink-0 ${
            isItemSelected ? 'text-white/90 font-semibold' : 'text-white/50'
          }`}
        >
          {displayCalories} kcal{displayProtein >= 1 ? ` · ${displayProtein}g P` : ''}
        </span>
      </button>
    );
  };

  const isLiveNow = windowStatus?.state === 'serving' && !isPreviewOnly;

  return (
    <div
      id={`meal-slot-${slotConfig.slot}`}
      className={`p-4 flex flex-col gap-3 transition-[transform,opacity] duration-200 lifeos-slot-contain ${
        isSelected || isLiveNow
          ? 'glass-card droplet-active'
          : isSkipped
          ? 'glass-card opacity-65'
          : 'glass-card'
      }`}
    >
      {/* Header Row — tap left title region to collapse/expand smoothly */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setIsExpanded((p) => !p);
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer touch-manipulation"
            aria-expanded={isExpanded}
          >
            <div
              className="w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 transition-colors bg-[#1B1B20]"
              style={{
                color: isSkipped
                  ? 'rgba(235, 235, 245, 0.45)'
                  : slotConfig.textColor || '#4ADE80',
              }}
            >
              {slotConfig.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  className={`text-[15.5px] font-bold tracking-tight leading-tight ${
                    isSkipped ? 'text-white/60 line-through' : 'text-white'
                  }`}
                >
                  {slotConfig.label}
                </h3>

                {isSkipped ? (
                  <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)] uppercase tracking-wider shrink-0">
                    Skipped
                  </span>
                ) : windowStatus && !isPreviewOnly ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold tracking-wide shrink-0"
                    style={
                      windowStatus.state === 'serving'
                        ? { backgroundColor: 'rgba(74, 222, 128, 0.16)', color: '#4ADE80' }
                        : windowStatus.state === 'upcoming'
                        ? { backgroundColor: 'rgba(147, 197, 253, 0.12)', color: '#93C5FD' }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.06)', color: 'rgba(235, 235, 245, 0.55)' }
                    }
                  >
                    <Clock size={10} weight="bold" />
                    {windowStatus.badgeText}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[rgba(235,235,245,0.52)] tabular-nums">
                <span>{slotConfig.time}</span>
                {hasLoggedItems && !isExpanded && (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="font-semibold text-white/85">
                      {slotCalories} kcal · {slotProtein}g P ({slotItems.length})
                    </span>
                  </>
                )}
              </div>
            </div>

            <CaretDown
              size={15}
              weight="bold"
              className={`text-white/45 shrink-0 transition-transform duration-200 ${
                isExpanded ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </button>

          {!isPreviewOnly && (
            <div className="shrink-0">
              {isSkipped ? (
                <div
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)] select-none cursor-default"
                  title="Meal recorded as skipped"
                >
                  <Prohibit size={12} weight="bold" />
                  <span>Skipped</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={hasLoggedItems}
                  aria-disabled={hasLoggedItems}
                  onClick={() => {
                    if (hasLoggedItems) {
                      triggerHaptic('error');
                      return;
                    }
                    onToggleSkip(slotConfig.slot);
                  }}
                  className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-transform flex items-center gap-1 select-none touch-manipulation ${
                    hasLoggedItems
                      ? 'bg-white/[0.04] text-white/30 cursor-not-allowed opacity-60'
                      : 'active:scale-95 cursor-pointer bg-white/[0.07] hover:bg-white/[0.12] text-white/70 hover:text-white'
                  }`}
                  title={
                    hasLoggedItems
                      ? 'Cannot skip: meal already has logged food items'
                      : 'Mark Meal as Skipped'
                  }
                >
                  <Prohibit size={11} weight="bold" />
                  <span>Skip</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Smooth Expanded Body (Compositor-only transform & opacity entrance) */}
      {isExpanded && (
        <div
          className="flex flex-col gap-3 origin-top"
          style={{ animation: 'subPageEnter 180ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
        >
          {/* Summary + AI Log Action Bar */}
          {!isSkipped && !isPreviewOnly && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] glass-flat">
              <div className="flex items-center gap-1.5 min-w-0 text-[12px] tabular-nums">
                {slotCalories > 0 ? (
                  <>
                    <span className="font-bold text-white">{slotCalories} kcal</span>
                    <span className="text-white/35">·</span>
                    <span className="font-bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
                      {slotProtein}g P
                    </span>
                    <span className="text-white/40 text-[11px]">({slotItems.length})</span>
                  </>
                ) : (
                  <span className="text-[11.5px] text-white/45 font-medium truncate">
                    Tap any item below to log 1 unit, then adjust quantity
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenCustomLog(slotConfig.slot);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold shrink-0 active:scale-[0.97] transition-transform cursor-pointer touch-manipulation select-none"
                style={{
                  backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                  color: 'var(--app-accent-text, #93C5FD)',
                }}
                title="Log Outside / Custom Food with AI"
              >
                <LunaComicBubbleIcon size={12} color="currentColor" />
                <span>Log Outside</span>
              </button>
            </div>
          )}

          {/* Logged Foods & Live Inline Multi-Quantity Stepper */}
          {slotItems.length > 0 && !isPreviewOnly && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.50)]">
                Your Portions &amp; Serving Quantities:
              </span>
              <div className="flex flex-col gap-2">
                {slotItems.map((item) => {
                  const catalog = resolveFoodNutrition(item.name, item.calories, item.protein);
                  const unitLabel = item.unit || catalog.servingUnit;
                  const weightHint = item.servingWeightG || catalog.servingWeightG;
                  const stepSize = catalog.stepSize;
                  const portion = item.portion || 1;
                  const unitProtein =
                    item.protein !== undefined
                      ? item.protein
                      : resolveItemProteinLocal(item.name, item.calories, proteinMap);
                  const unitCarbs = item.carbs !== undefined ? item.carbs : catalog.estCarbs;
                  const unitFats = item.fats !== undefined ? item.fats : catalog.estFats;

                  const totalKcal = Math.round(item.calories * portion);
                  const totalProtein = Math.round(unitProtein * portion * 10) / 10;
                  const totalCarbs = Math.round(unitCarbs * portion * 10) / 10;
                  const totalFats = Math.round(unitFats * portion * 10) / 10;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 px-3 py-2.5 rounded-[14px] text-xs glass-flat"
                    >
                      {/* Top row: item name + scaled kcal/macros + delete */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <span className="text-[13px] text-white/95 font-semibold leading-snug break-words">
                            {item.name}
                          </span>
                          {item.isExtra && (
                            <span
                              className="ml-1.5 inline-flex align-middle px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                              style={{
                                backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                                color: 'var(--app-accent-text, #93C5FD)',
                              }}
                            >
                              Outside
                            </span>
                          )}
                          <div className="text-[10.5px] text-[rgba(235,235,245,0.52)] tabular-nums mt-0.5">
                            {item.calories} kcal · {Math.round(unitProtein * 10) / 10}g P per {unitLabel}
                            {weightHint ? ` (${weightHint}g)` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex flex-col items-end">
                            <span className="font-bold tabular-nums text-white text-[13px] leading-tight whitespace-nowrap">
                              {totalKcal} kcal
                            </span>
                            <span
                              className="text-[10px] font-bold tabular-nums leading-tight whitespace-nowrap"
                              style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                            >
                              {totalProtein}g P · {totalCarbs}g C · {totalFats}g F
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(slotConfig.slot, item.id)}
                            className="w-7 h-7 rounded-full flex items-center justify-center bg-white/[0.05] text-white/45 hover:text-[var(--app-accent-text,#93C5FD)] hover:bg-[#1B1B20] active:scale-90 transition-transform cursor-pointer touch-manipulation"
                            title="Delete food"
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Bottom row: quick multipliers (`0.5×`, `1×`, `1.5×`, `2×`, `3×`) + fine stepper */}
                      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                        <div className="flex items-center gap-1">
                          {QUICK_MULTIPLIERS.map((q) => {
                            const active = Math.abs(portion - q) < 0.01;
                            return (
                              <button
                                key={q}
                                type="button"
                                onClick={() => onSetPortion(slotConfig.slot, item.id, q)}
                                className={`px-2 py-1 rounded-full text-[10.5px] font-bold tabular-nums transition-transform active:scale-90 cursor-pointer touch-manipulation ${
                                  active
                                    ? 'shadow-sm'
                                    : 'bg-white/[0.06] text-white/65 hover:text-white hover:bg-white/[0.12]'
                                }`}
                                style={
                                  active
                                    ? {
                                        backgroundColor: 'var(--app-accent-soft, rgba(74, 222, 128, 0.18))',
                                        color: 'var(--app-accent-text, #4ADE80)',
                                      }
                                    : undefined
                                }
                              >
                                {q}×
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1 bg-white/10 rounded-full px-1 py-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdatePortion(slotConfig.slot, item.id, -stepSize)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 active:scale-90 transition-transform cursor-pointer touch-manipulation"
                            title={`Decrease by ${stepSize} ${unitLabel}`}
                            aria-label={`Decrease ${item.name} quantity`}
                          >
                            <Minus size={11} weight="bold" />
                          </button>
                          <span className="min-w-[54px] px-1 text-center font-bold text-white text-[11px] tabular-nums whitespace-nowrap">
                            {formatQuantityWithUnit(portion, unitLabel)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdatePortion(slotConfig.slot, item.id, stepSize)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 active:scale-90 transition-transform cursor-pointer touch-manipulation"
                            title={`Increase by ${stepSize} ${unitLabel}`}
                            aria-label={`Increase ${item.name} quantity`}
                          >
                            <Plus size={11} weight="bold" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mess Menu Selectable Pills with Unit Benchmarks & Filter Strip */}
          {!isSkipped && messItems.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'all', label: `All (${messItems.length})` },
                    ...(highProteinCount > 0 ? [{ id: 'protein', label: `Protein (${highProteinCount})` }] : []),
                    ...(hasLoggedItems && !isPreviewOnly ? [{ id: 'selected', label: `Picked (${slotItems.length})` }] : []),
                    ...(specialCount > 0 ? [{ id: 'special', label: `Special (${specialCount})` }] : []),
                  ] as { id: MessFilterMode; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setFilterMode(tab.id);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition-transform active:scale-95 cursor-pointer touch-manipulation ${
                      filterMode === tab.id
                        ? 'bg-white/15 text-white'
                        : 'bg-white/[0.04] text-white/55 hover:text-white/85'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {regularFiltered.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {regularFiltered.map((item, idx) => renderMessItemPill(item, idx))}
                </div>
              )}

              {specialFiltered.length > 0 && (
                <>
                  <div className="flex items-center gap-2 pt-1 pb-0.5">
                    <div className="h-px flex-1 bg-white/[0.10]" />
                    <span className="text-[10px] font-semibold tracking-wide text-white/45 shrink-0">
                      Special mess
                    </span>
                    <div className="h-px flex-1 bg-white/[0.10]" />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {specialFiltered.map((item, idx) => renderMessItemPill(item, idx))}
                  </div>
                </>
              )}

              {regularFiltered.length === 0 && specialFiltered.length === 0 && (
                <span className="text-[11px] text-white/45 py-1">
                  No matching items for this filter.
                </span>
              )}
            </div>
          )}

          {/* Skipped Message State (Permanently Locked) */}
          {isSkipped && (
            <div className="py-2.5 px-3 rounded-[16px] bg-[#1B1B20] flex items-center gap-2 text-xs select-none">
              <Prohibit size={14} className="text-[var(--app-accent-text,#93C5FD)] shrink-0" weight="bold" />
              <span className="text-white/80 font-medium">
                Meal recorded as skipped (0 kcal). This entry is permanently locked.
              </span>
            </div>
          )}

          {/* In-Card Legend & Gym-Aware Eat vs Avoid Guide */}
          {!isSkipped && messItems.length > 0 && (
            <div className="pt-2.5 mt-0.5 flex flex-col gap-1.5 rounded-[14px] px-3 py-2.5 select-none glass-flat">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-3 text-[10.5px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-[#4ADE80]">
                    <span className="w-2 h-2 rounded-full bg-[#4ADE80] shrink-0" />
                    Eat with Protein
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#FB7185]">
                    <span className="w-2 h-2 rounded-full bg-[#FB7185] shrink-0" />
                    Avoid
                  </span>
                </div>
                {recommendation?.gymContext && (
                  <span className="text-[10px] font-semibold text-white/50 truncate max-w-[160px]">
                    {recommendation.gymContext.splitType}
                  </span>
                )}
              </div>
              {(() => {
                const topPick = enrichedRows.find((r) => r.verdict === 'eat');
                const topSkip = enrichedRows.find((r) => r.verdict === 'avoid');
                if (!topPick && !topSkip) return null;
                return (
                  <div className="text-[10.5px] text-white/75 leading-snug">
                    {topPick && (
                      <span>
                        <span className="text-[#4ADE80] font-semibold">Pick:</span> {topPick.name} ({topPick.unitProtein}g P/{topPick.servingUnit})
                      </span>
                    )}
                    {topPick && topSkip && <span className="text-white/30"> · </span>}
                    {topSkip && (
                      <span>
                        <span className="text-[#FB7185] font-semibold">Limit:</span> {topSkip.name}
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
