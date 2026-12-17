import React, { useState, useMemo, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { addDays, format, subDays } from 'date-fns';
import type { AppData, MealSlot, NutritionLog, MealItemLog, MenuItem } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { SplitCalorieCircle, type MealSlotCalorieData } from '../components/nutrition/SplitCalorieCircle';
import { MealSlotCard, type MealSlotConfig } from '../components/nutrition/MealSlotCard';
import { LargeTitleHeader, ProgressBar, Sun, Moon, Clock, Sparkle, ArrowsLeftRight } from '../ui';
import { resolveItemProteinLocal } from '../utils/aiNutrition';
import { resolveFoodNutrition } from '../utils/foodCatalogResolver';
import {
  MEAL_SCHEDULE,
  getAllSlotWindowStatuses,
  getSmartOrderedSlots,
  type MealWindowSpec,
} from '../utils/mealSchedule';
import { useMessAndProteinData } from '../features/nutrition/hooks/useMessAndProteinData';
import { usePerformanceBudget } from '../hooks/usePerformanceBudget';
import { refreshScrollReveal } from '../utils/scrollReveal';
const AddCustomFoodSheet = lazy(() => import('../features/nutrition/sheets/AddCustomFoodSheet'));
import {
  canRunAiMealRecommendations,
  computeDeterministicRecommendations,
  generateAiMealRecommendations,
  lookupMenuItemVerdict,
  type NutritionAiRecommendationResult,
} from '../services/nutritionAiRecommendation';

interface NutritionProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

type DayViewMode = 'yesterday' | 'today' | 'tomorrow';
type SlotOrderMode = 'smart' | 'chronological';

const EMPTY_MEAL_ITEMS: MealItemLog[] = [];
const EMPTY_MESS_ITEMS: MenuItem[] = [];

function buildSlotConfigs(specs: MealWindowSpec[]): MealSlotConfig[] {
  return specs.map((s) => ({
    slot: s.slot,
    label: s.label,
    shortLabel: s.shortLabel,
    icon:
      s.slot === 'dinner' || s.slot === 'nightCanteen' ? (
        <Moon size={18} weight="bold" />
      ) : (
        <Sun size={18} weight="bold" />
      ),
    time: s.timeLabel,
    color: s.color,
    textColor: s.textColor,
    estBudget: s.estBudget,
  }));
}

const CHRONO_SLOT_CONFIGS: MealSlotConfig[] = buildSlotConfigs(MEAL_SCHEDULE);

export default function Nutrition({ data, updateData }: NutritionProps) {
  const [dayMode, setDayMode] = useState<DayViewMode>('today');
  const [orderMode, setOrderMode] = useState<SlotOrderMode>('smart');
  const [minuteTick, setMinuteTick] = useState<number>(() => Date.now());

  // Lightweight 60-second clock tick for live meal window badges (no high-frequency timers)
  useEffect(() => {
    const interval = setInterval(() => {
      setMinuteTick(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  const nowDate = useMemo(() => new Date(minuteTick), [minuteTick]);
  const targetDate = useMemo(() => {
    const base = new Date(nowDate);
    if (dayMode === 'yesterday') return subDays(base, 1);
    if (dayMode === 'tomorrow') return addDays(base, 1);
    return base;
  }, [nowDate, dayMode]);

  const activeDateStr = useMemo(() => format(targetDate, 'yyyy-MM-dd'), [targetDate]);
  const todayStr = useMemo(() => format(nowDate, 'yyyy-MM-dd'), [nowDate]);
  const dayName = useMemo(() => format(targetDate, 'EEEE'), [targetDate]);
  const shortDateLabel = useMemo(() => format(targetDate, 'EEE, d MMM'), [targetDate]);
  const isPreviewOnly = dayMode === 'tomorrow';

  const { progressiveHydration } = usePerformanceBudget();
  const [selectedSlot, setSelectedSlot] = useState<MealSlot | null>(null);
  const [hydratedSlotCount, setHydratedSlotCount] = useState<number>(() =>
    progressiveHydration ? 2 : MEAL_SCHEDULE.length
  );
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [hasOpenedCustomSheet, setHasOpenedCustomSheet] = useState(false);

  useEffect(() => {
    if (!progressiveHydration) {
      setHydratedSlotCount(MEAL_SCHEDULE.length);
      return;
    }
    if (hydratedSlotCount >= MEAL_SCHEDULE.length) return;
    let cancelled = false;
    const raf = requestAnimationFrame(() => {
      if (cancelled) return;
      React.startTransition(() => {
        setHydratedSlotCount(MEAL_SCHEDULE.length);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [progressiveHydration, hydratedSlotCount]);

  useEffect(() => {
    refreshScrollReveal();
  }, [hydratedSlotCount, orderMode, dayMode]);

  const [customSlot, setCustomSlot] = useState<MealSlot>('lunch');
  const [aiRecommendation, setAiRecommendation] = useState<NutritionAiRecommendationResult | null>(null);

  const windowSnapshot = useMemo(() => getAllSlotWindowStatuses(nowDate), [nowDate]);

  const orderedSlotConfigs = useMemo<MealSlotConfig[]>(() => {
    if (orderMode === 'chronological' || dayMode !== 'today') {
      return CHRONO_SLOT_CONFIGS;
    }
    return buildSlotConfigs(getSmartOrderedSlots(nowDate));
  }, [orderMode, dayMode, nowDate]);

  // ── Section 2: Active Day Log & Accurate Unit Macro Aggregations ───────────
  const activeDayLog = useMemo<NutritionLog>(() => {
    return (
      (data.nutritionLogs || []).find((n) => n.date === activeDateStr) || {
        id: `nut_${activeDateStr}`,
        date: activeDateStr,
        dailyTotal: 0,
        mealsEaten: [],
      }
    );
  }, [data.nutritionLogs, activeDateStr]);

  const messPreference = data.messPreference || 'nonveg';
  const { messItemsBySlot, aiProteinMap } = useMessAndProteinData(
    targetDate,
    activeDayLog,
    messPreference
  );

  const activeFuelBoost =
    data.profile?.dailyFuelBoost?.date === todayStr && dayMode === 'today'
      ? data.profile.dailyFuelBoost
      : null;
  const calorieTarget = (data.profile?.currentCalorieTarget || 2200) + (activeFuelBoost?.extraCalories || 0);
  const proteinTarget = (data.profile?.dailyProteinTarget || 140) + (activeFuelBoost?.extraProtein || 0);
  const caloriesEaten = Math.round(activeDayLog.dailyTotal || 0);
  const caloriesRemaining = Math.max(0, calorieTarget - caloriesEaten);
  const caloriesOver = Math.max(0, caloriesEaten - calorieTarget);
  const calorieUtilizationPct = Math.round((caloriesEaten / Math.max(1, calorieTarget)) * 100);

  const handleClearFuelBoost = useCallback(async () => {
    if (!data.profile?.dailyFuelBoost) return;
    triggerHaptic('light');
    await updateData({
      profile: {
        ...data.profile,
        dailyFuelBoost: undefined,
      },
    });
  }, [data.profile, updateData]);

  const slotsCalorieData = useMemo<MealSlotCalorieData[]>(() => {
    return CHRONO_SLOT_CONFIGS.map((slot) => {
      const slotLog = (activeDayLog.mealsEaten || []).find((m) => m.slot === slot.slot);
      const isSkipped = Boolean(slotLog?.isSkipped);
      const slotItems = isSkipped ? EMPTY_MEAL_ITEMS : slotLog?.items || EMPTY_MEAL_ITEMS;
      const calories = Math.round(slotItems.reduce((sum, it) => sum + it.calories * (it.portion || 1), 0));
      return {
        slot: slot.slot,
        label: slot.label,
        shortLabel: slot.shortLabel,
        time: slot.time,
        color: slot.color,
        textColor: slot.textColor,
        calories,
        isSkipped,
        estBudget: slot.estBudget,
      };
    });
  }, [activeDayLog.mealsEaten]);

  const macroTotals = useMemo(() => {
    let protein = 0;
    let carbs = 0;
    let fats = 0;

    for (const slotLog of activeDayLog.mealsEaten || []) {
      if (slotLog.isSkipped) continue;
      for (const it of slotLog.items || EMPTY_MEAL_ITEMS) {
        const portion = it.portion || 1;
        const resolvedCatalog =
          it.carbs === undefined || it.fats === undefined || it.protein === undefined
            ? resolveFoodNutrition(it.name, it.calories, it.protein)
            : null;
        const unitProtein =
          it.protein !== undefined
            ? it.protein
            : resolvedCatalog
            ? resolvedCatalog.estProtein
            : resolveItemProteinLocal(it.name, it.calories, aiProteinMap);
        const unitCarbs = it.carbs !== undefined ? it.carbs : resolvedCatalog?.estCarbs || 0;
        const unitFats = it.fats !== undefined ? it.fats : resolvedCatalog?.estFats || 0;
        protein += unitProtein * portion;
        carbs += unitCarbs * portion;
        fats += unitFats * portion;
      }
    }

    return {
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fats: Math.round(fats),
    };
  }, [activeDayLog.mealsEaten, aiProteinMap]);

  // Quantize thresholds so item toggles do not re-scan every card unprompted
  const isTightBudget = caloriesRemaining < 550;
  const quantizedCaloriesEaten = isTightBudget ? Math.max(0, calorieTarget - 450) : 0;
  const quantizedProteinEaten = Math.max(
    0,
    proteinTarget - Math.round(Math.max(0, proteinTarget - macroTotals.protein) / 15) * 15
  );

  const localRecommendation = useMemo(
    () =>
      computeDeterministicRecommendations({
        todayDateStr: activeDateStr,
        dayName,
        workoutPlans: data.workoutPlans || [],
        workoutLogs: data.workoutLogs || [],
        calorieTarget,
        caloriesEaten: quantizedCaloriesEaten,
        proteinEaten: quantizedProteinEaten,
        proteinTarget,
        messItemsBySlot,
        aiProteinMap,
      }),
    [
      activeDateStr,
      dayName,
      data.workoutPlans,
      data.workoutLogs,
      calorieTarget,
      quantizedCaloriesEaten,
      quantizedProteinEaten,
      proteinTarget,
      messItemsBySlot,
      aiProteinMap,
    ]
  );

  useEffect(() => {
    if (!canRunAiMealRecommendations() || dayMode !== 'today') {
      setAiRecommendation((prev) => (prev === null ? prev : null));
      return;
    }

    let cancelled = false;
    let idleHandle: number | null = null;
    const run = async () => {
      idleHandle = null;
      if (cancelled) return;
      const res = await generateAiMealRecommendations({
        todayDateStr: activeDateStr,
        dayName,
        workoutPlans: data.workoutPlans || [],
        workoutLogs: data.workoutLogs || [],
        calorieTarget,
        caloriesEaten: quantizedCaloriesEaten,
        proteinEaten: quantizedProteinEaten,
        proteinTarget,
        messItemsBySlot,
        aiProteinMap,
      });
      if (!cancelled) {
        setAiRecommendation((prev) => {
          if (res.source !== 'ai') {
            return prev === null ? prev : null;
          }
          if (
            prev &&
            prev.source === res.source &&
            prev.headline === res.headline &&
            prev.gymFocusNote === res.gymFocusNote &&
            Object.keys(prev.byItemName).length === Object.keys(res.byItemName).length
          ) {
            return prev;
          }
          return res;
        });
      }
    };
    const timer = setTimeout(() => {
      if (cancelled) return;
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        idleHandle = (window as any).requestIdleCallback(() => { run(); }, { timeout: 1500 });
      } else {
        run();
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (idleHandle !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        try { (window as any).cancelIdleCallback(idleHandle); } catch {}
      }
    };
  }, [
    dayMode,
    activeDateStr,
    dayName,
    data.workoutPlans,
    data.workoutLogs,
    calorieTarget,
    quantizedCaloriesEaten,
    quantizedProteinEaten,
    proteinTarget,
    messItemsBySlot,
    aiProteinMap,
  ]);

  const activeRecommendation = aiRecommendation || localRecommendation;

  const prevSlotRecCacheRef = useRef<{
    slots: Partial<Record<MealSlot, NutritionAiRecommendationResult>>;
    messBySlot: Record<string, MenuItem[]> | null;
  }>({ slots: {}, messBySlot: null });

  const stableRecommendationsBySlot = useMemo(() => {
    const out: Record<MealSlot, NutritionAiRecommendationResult> = {} as Record<
      MealSlot,
      NutritionAiRecommendationResult
    >;
    const prevCache = prevSlotRecCacheRef.current;
    const messChanged = prevCache.messBySlot !== messItemsBySlot;

    for (const cfg of CHRONO_SLOT_CONFIGS) {
      const slot = cfg.slot;
      const prevRec = prevCache.slots[slot];
      const items = messItemsBySlot[slot] || EMPTY_MESS_ITEMS;

      let canReuse =
        Boolean(prevRec) &&
        !messChanged &&
        prevRec!.source === activeRecommendation.source &&
        prevRec!.gymContext.splitType === activeRecommendation.gymContext.splitType;

      if (canReuse && prevRec) {
        for (const item of items) {
          const prevV = lookupMenuItemVerdict(prevRec, item.name);
          const nextV = lookupMenuItemVerdict(activeRecommendation, item.name);
          if (prevV?.verdict !== nextV?.verdict || prevV?.reason !== nextV?.reason) {
            canReuse = false;
            break;
          }
        }
      }

      const chosen = canReuse && prevRec ? prevRec : activeRecommendation;
      prevCache.slots[slot] = chosen;
      out[slot] = chosen;
    }

    prevCache.messBySlot = messItemsBySlot;
    return out;
  }, [activeRecommendation, messItemsBySlot]);

  // Stabilized ref for MealSlotCard callbacks (prevents untouched cards from re-rendering)
  const latestMutationStateRef = useRef({
    activeDayLog,
    activeDateStr,
    nutritionLogs: data.nutritionLogs,
    aiProteinMap,
  });
  latestMutationStateRef.current = {
    activeDayLog,
    activeDateStr,
    nutritionLogs: data.nutritionLogs,
    aiProteinMap,
  };

  // ── Section 3: Meal Mutations (1-tap log, 0.5x/1x/2x scale, delete, skip) ──
  const commitMealsUpdate = useCallback(
    async (currentMeals: NutritionLog['mealsEaten']) => {
      const newDailyTotal = Math.round(
        currentMeals.reduce(
          (sum, m) => sum + m.items.reduce((iSum, it) => iSum + it.calories * (it.portion || 1), 0),
          0
        )
      );

      const { activeDayLog: liveLog, activeDateStr: dateKey, nutritionLogs: liveLogs } =
        latestMutationStateRef.current;
      const updatedLog: NutritionLog = {
        ...liveLog,
        date: dateKey,
        dailyTotal: newDailyTotal,
        mealsEaten: currentMeals,
        isSaved: true,
      };

      const updatedLogs = [
        updatedLog,
        ...(liveLogs || []).filter((n) => n.date !== dateKey),
      ];
      await updateData({ nutritionLogs: updatedLogs });
    },
    [updateData]
  );

  const handleSelectSlot = useCallback((slot: MealSlot) => {
    setSelectedSlot((prev) => (prev === slot ? null : slot));
    requestAnimationFrame(() => {
      document.getElementById(`meal-slot-${slot}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, []);

  const handleToggleMessItem = useCallback(
    async (slot: MealSlot, item: MenuItem) => {
      const { activeDayLog: liveLog, aiProteinMap: liveProteinMap } = latestMutationStateRef.current;
      let currentMeals = (liveLog.mealsEaten || []).map((m) => ({
        ...m,
        items: [...m.items],
      }));
      const slotIndex = currentMeals.findIndex((m) => m.slot === slot);

      if (slotIndex >= 0 && currentMeals[slotIndex].isSkipped) {
        triggerHaptic('error');
        return;
      }

      const resolvedProtein =
        item.estProtein !== undefined
          ? item.estProtein
          : resolveItemProteinLocal(item.name, item.estCalories, liveProteinMap);

      triggerHaptic('selection');

      if (slotIndex >= 0) {
        const existingItemIndex = currentMeals[slotIndex].items.findIndex(
          (it) => it.name.toLowerCase() === item.name.toLowerCase()
        );
        if (existingItemIndex >= 0) {
          currentMeals[slotIndex].items.splice(existingItemIndex, 1);
          if (currentMeals[slotIndex].items.length === 0) {
            currentMeals = currentMeals.filter((m) => m.slot !== slot);
          }
        } else {
          currentMeals[slotIndex].items.push({
            id: `item_${Date.now()}_${Math.random()}`,
            name: item.name,
            calories: item.estCalories,
            protein: resolvedProtein,
            carbs: item.estCarbs,
            fats: item.estFats,
            unit: item.servingUnit,
            servingWeightG: item.servingWeightG,
            portion: 1,
            isExtra: false,
          });
        }
      } else {
        currentMeals.push({
          slot,
          items: [
            {
              id: `item_${Date.now()}_${Math.random()}`,
              name: item.name,
              calories: item.estCalories,
              protein: resolvedProtein,
              carbs: item.estCarbs,
              fats: item.estFats,
              unit: item.servingUnit,
              servingWeightG: item.servingWeightG,
              portion: 1,
              isExtra: false,
            },
          ],
        });
      }

      await commitMealsUpdate(currentMeals);
    },
    [commitMealsUpdate]
  );

  const handleSetItemPortion = useCallback(
    async (slot: MealSlot, itemId: string, exactPortion: number) => {
      const { activeDayLog: liveLog } = latestMutationStateRef.current;
      let currentMeals = (liveLog.mealsEaten || []).map((m) => ({
        ...m,
        items: [...m.items],
      }));
      const slotIndex = currentMeals.findIndex((m) => m.slot === slot);
      if (slotIndex < 0 || currentMeals[slotIndex].isSkipped) return;
      triggerHaptic('selection');

      const itemIndex = currentMeals[slotIndex].items.findIndex((it) => it.id === itemId);
      if (itemIndex < 0) return;

      const clamped = Math.max(0, Math.round(exactPortion * 10) / 10);
      if (clamped <= 0) {
        currentMeals[slotIndex].items.splice(itemIndex, 1);
      } else {
        currentMeals[slotIndex].items[itemIndex] = {
          ...currentMeals[slotIndex].items[itemIndex],
          portion: clamped,
        };
      }

      if (currentMeals[slotIndex].items.length === 0) {
        currentMeals = currentMeals.filter((m) => m.slot !== slot);
      }

      await commitMealsUpdate(currentMeals);
    },
    [commitMealsUpdate]
  );

  const handleUpdateItemPortion = useCallback(
    async (slot: MealSlot, itemId: string, delta: number) => {
      const { activeDayLog: liveLog } = latestMutationStateRef.current;
      const slotLog = (liveLog.mealsEaten || []).find((m) => m.slot === slot);
      if (!slotLog || slotLog.isSkipped) return;
      const item = slotLog.items.find((it) => it.id === itemId);
      if (!item) return;
      const nextPortion = Math.max(0, Math.round(((item.portion || 1) + delta) * 10) / 10);
      await handleSetItemPortion(slot, itemId, nextPortion);
    },
    [handleSetItemPortion]
  );

  const handleLogCustomItems = useCallback(
    async (slot: MealSlot, items: MealItemLog[]) => {
      const { activeDayLog: liveLog } = latestMutationStateRef.current;
      const currentMeals = (liveLog.mealsEaten || []).map((m) => ({
        ...m,
        items: [...m.items],
      }));
      const slotIndex = currentMeals.findIndex((m) => m.slot === slot);
      if (slotIndex >= 0 && currentMeals[slotIndex].isSkipped) {
        triggerHaptic('error');
        return;
      }
      if (slotIndex >= 0) {
        currentMeals[slotIndex].items.push(...items);
      } else {
        currentMeals.push({ slot, items });
      }
      await commitMealsUpdate(currentMeals);
    },
    [commitMealsUpdate]
  );

  const handleRemoveItem = useCallback(
    async (slot: MealSlot, itemId: string) => {
      const { activeDayLog: liveLog } = latestMutationStateRef.current;
      const slotLog = (liveLog.mealsEaten || []).find((m) => m.slot === slot);
      if (slotLog?.isSkipped) return;
      triggerHaptic('light');
      const currentMeals = (liveLog.mealsEaten || [])
        .map((m) => (m.slot === slot ? { ...m, items: m.items.filter((it) => it.id !== itemId) } : m))
        .filter((m) => m.items.length > 0);
      await commitMealsUpdate(currentMeals);
    },
    [commitMealsUpdate]
  );

  const handleToggleSkipMeal = useCallback(
    async (slot: MealSlot) => {
      const { activeDayLog: liveLog } = latestMutationStateRef.current;
      const currentMeals = (liveLog.mealsEaten || []).map((m) => ({
        ...m,
        items: [...m.items],
      }));
      const slotIndex = currentMeals.findIndex((m) => m.slot === slot);

      if (
        slotIndex >= 0 &&
        (currentMeals[slotIndex].isSkipped || currentMeals[slotIndex].items.length > 0)
      ) {
        triggerHaptic('error');
        return;
      }

      triggerHaptic('medium');
      if (slotIndex >= 0) {
        currentMeals[slotIndex].isSkipped = true;
        currentMeals[slotIndex].items = [];
      } else {
        currentMeals.push({ slot, items: [], isSkipped: true });
      }
      await commitMealsUpdate(currentMeals);
    },
    [commitMealsUpdate]
  );

  const handleOpenCustomLog = useCallback((slot: MealSlot) => {
    setCustomSlot(slot);
    setHasOpenedCustomSheet(true);
    setIsAddCustomOpen(true);
  }, []);

  const handleCloseCustomSheet = useCallback(() => {
    setIsAddCustomOpen(false);
  }, []);

  const macroCards = useMemo(
    () => [
      {
        key: 'protein',
        label: 'Protein',
        grams: macroTotals.protein,
        target: proteinTarget,
        color: '#4ADE80',
        textColor: '#4ADE80',
      },
      {
        key: 'carbs',
        label: 'Carbs',
        grams: macroTotals.carbs,
        target: 220,
        color: '#38BDF8',
        textColor: '#38BDF8',
      },
      {
        key: 'fats',
        label: 'Fats',
        grams: macroTotals.fats,
        target: 60,
        color: '#FACC15',
        textColor: '#FACC15',
      },
    ],
    [macroTotals.protein, macroTotals.carbs, macroTotals.fats, proteinTarget]
  );

  const focusSlotConfig = useMemo(
    () => CHRONO_SLOT_CONFIGS.find((s) => s.slot === windowSnapshot.focusSlot) || CHRONO_SLOT_CONFIGS[0],
    [windowSnapshot.focusSlot]
  );
  const focusWindowStatus = windowSnapshot.bySlot[windowSnapshot.focusSlot];
  const focusPick = useMemo(
    () =>
      activeRecommendation.topEat.find((p) => p.slot === windowSnapshot.focusSlot) ||
      activeRecommendation.topEat[0],
    [activeRecommendation.topEat, windowSnapshot.focusSlot]
  );

  // ── Section 4: Page Layout ────────────────────────────────────────────────
  return (
    <div className="w-full text-white">
      <LargeTitleHeader
        title="Nutrition"
        subtitle={`${shortDateLabel} · ${messPreference === 'veg' ? 'Veg' : messPreference === 'special' ? 'Special' : 'Non-Veg'} Mess`}
        actions={
          <span
            className="text-[12px] font-bold px-3 py-1.5 rounded-full tabular-nums glass-flat"
            style={{
              backgroundColor:
                caloriesOver > 0 ? 'rgba(251, 113, 133, 0.16)' : 'var(--app-accent-soft, #1B1B20)',
              color: caloriesOver > 0 ? '#FB7185' : 'var(--app-accent-text, #93C5FD)',
            }}
          >
            {caloriesOver > 0 ? `+${caloriesOver} over` : `${caloriesRemaining} kcal left`}
          </span>
        }
      />

      <div className="flex flex-col gap-3.5 pb-4">
        {/* Compact Responsive Day Switcher & Live Serving Order Toggle */}
        <div className="flex items-center justify-between gap-2 flex-wrap px-0.5">
          <div className="flex items-center gap-1 glass-flat p-1 rounded-full min-w-0">
            {(
              [
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'today', label: 'Today' },
                { id: 'tomorrow', label: 'Tomorrow' },
              ] as { id: DayViewMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setDayMode(opt.id);
                }}
                className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold transition-transform active:scale-95 cursor-pointer touch-manipulation whitespace-nowrap ${
                  dayMode === opt.id
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/55 hover:text-white/85'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {dayMode === 'today' && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setOrderMode((m) => (m === 'smart' ? 'chronological' : 'smart'));
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold glass-flat text-white/75 hover:text-white active:scale-95 transition-transform cursor-pointer touch-manipulation shrink-0 whitespace-nowrap"
              title="Toggle Smart Live Order vs Morning-to-Night"
            >
              <ArrowsLeftRight size={11} weight="bold" />
              <span>{orderMode === 'smart' ? 'Live Order' : 'All Day'}</span>
            </button>
          )}
        </div>

        {/* Daily Energy Hero Card */}
        <div className="glass-hero p-3.5 sm:p-4 flex flex-col gap-2.5 select-none">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-card-title text-white truncate">
                Daily Energy
              </h2>
              <span className="text-sub hidden min-[340px]:inline shrink-0">
                {isPreviewOnly ? 'Menu Preview' : 'Caloric & unit macros'}
              </span>
            </div>

            {dayMode === 'today' ? (
              <button
                type="button"
                onClick={() => handleSelectSlot(focusSlotConfig.slot)}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 glass-flat cursor-pointer active:scale-95 transition-transform touch-manipulation"
                style={{
                  color: focusWindowStatus.state === 'serving' ? '#4ADE80' : 'var(--app-accent-text, #93C5FD)',
                }}
              >
                <Clock size={11} weight="bold" />
                <span>
                  {focusSlotConfig.label}: {focusWindowStatus.badgeText}
                </span>
              </button>
            ) : (
              <span
                className="text-badge px-2.5 py-0.5 rounded-full shrink-0 glass-flat"
                style={{
                  color:
                    caloriesEaten === 0
                      ? 'rgba(235, 235, 245, 0.68)'
                      : 'var(--app-accent-text, #4ADE80)',
                }}
              >
                {isPreviewOnly
                  ? 'Read-Only Preview'
                  : caloriesEaten > calorieTarget
                  ? 'Over Budget'
                  : caloriesEaten === 0
                  ? 'Awaiting Log'
                  : 'Logged'}
              </span>
            )}
          </div>

          {activeFuelBoost && (
            <div className="glass-flat rounded-[14px] px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold truncate" style={{ color: '#FFA94D' }}>
                +{activeFuelBoost.extraCalories} kcal · +{activeFuelBoost.extraProtein}g protein ({activeFuelBoost.workoutType} recovery)
              </span>
              <button
                type="button"
                onClick={handleClearFuelBoost}
                className="text-[rgba(235,235,245,0.58)] hover:text-white font-semibold shrink-0 cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}

          {/* Split Dial + Summary Telemetry */}
          <SplitCalorieCircle
            slotsData={slotsCalorieData}
            caloriesRemaining={caloriesRemaining}
            caloriesEaten={caloriesEaten}
            calorieTarget={calorieTarget}
            selectedSlot={selectedSlot}
            onSelectSlot={handleSelectSlot}
            summarySlot={
              <div className="glass-flat rounded-[16px] px-3 py-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-[10.5px] font-medium text-[rgba(235,235,245,0.52)]">
                      Consumed
                    </span>
                    <span className="text-[15px] font-semibold text-white tabular-nums leading-tight mt-0.5">
                      {caloriesEaten.toLocaleString()}
                      <span className="text-[10.5px] font-normal text-[rgba(235,235,245,0.48)] ml-1">
                        kcal
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-col items-end text-right">
                    <span className="text-[10.5px] font-medium text-[rgba(235,235,245,0.52)]">
                      Target
                    </span>
                    <span className="text-[15px] font-semibold text-white tabular-nums leading-tight mt-0.5">
                      {calorieTarget.toLocaleString()}
                      <span className="text-[10.5px] font-normal text-[rgba(235,235,245,0.48)] ml-1">
                        kcal
                      </span>
                    </span>
                  </div>
                </div>

                <ProgressBar
                  progress={Math.min(1, caloriesEaten / Math.max(1, calorieTarget))}
                  height={4}
                  color={caloriesOver > 0 ? '#FB7185' : '#4ADE80'}
                />

                <div className="flex items-center justify-between text-[10.5px] tabular-nums">
                  <span className="font-medium text-[rgba(235,235,245,0.52)]">
                    Budget Used
                  </span>
                  <span
                    className="font-semibold"
                    style={{ color: caloriesOver > 0 ? '#FB7185' : '#4ADE80' }}
                  >
                    {calorieUtilizationPct}%
                  </span>
                </div>
              </div>
            }
          />

          {/* Compact 1-Row Macronutrient Strip (uses real Food Catalog Carbs/Fats) */}
          <div className="grid grid-cols-3 gap-1.5 w-full">
            {macroCards.map((macro) => {
              const pct = Math.min(999, Math.round((macro.grams / macro.target) * 100));
              const leftG = Math.max(0, macro.target - macro.grams);

              return (
                <div
                  key={macro.key}
                  className="glass-flat rounded-[14px] flex flex-col justify-between gap-1.5 px-2.5 py-2 text-left"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="text-[10.5px] font-medium leading-none"
                      style={{ color: macro.textColor }}
                    >
                      {macro.label}
                    </span>
                    <span className="text-[10px] font-medium text-[rgba(235,235,245,0.52)] tabular-nums leading-none">
                      {pct}%
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-1 min-w-0">
                    <span className="text-[14px] font-semibold text-white tabular-nums leading-none">
                      {macro.grams}g
                    </span>
                    <span className="text-[9.5px] font-normal text-[rgba(235,235,245,0.45)] tabular-nums truncate">
                      {leftG > 0 ? `${leftG}g left` : 'Goal hit'}
                    </span>
                  </div>

                  <ProgressBar
                    progress={Math.min(1, macro.grams / macro.target)}
                    height={3}
                    color={macro.color}
                  />
                </div>
              );
            })}
          </div>

          {/* Gym + Live Meal Coach Callout */}
          {focusPick && (
            <div className="glass-flat rounded-[14px] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkle size={13} weight="fill" className="text-[#4ADE80] shrink-0" />
                <span className="text-white/80 truncate">
                  <span className="font-semibold text-white">{focusSlotConfig.label} Pick:</span>{' '}
                  {focusPick.name} ({focusPick.protein}g P · {focusPick.calories} kcal)
                </span>
              </div>
              <span className="text-[10px] font-semibold text-white/45 shrink-0">
                {activeRecommendation.gymContext.splitType}
              </span>
            </div>
          )}
        </div>

        {/* Meal Diary & Serving-Window Slots */}
        <div className="flex flex-col gap-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 px-1">
            <span className="text-section-header">
              {dayMode === 'yesterday'
                ? "Yesterday's Diary & Portions"
                : dayMode === 'tomorrow'
                ? "Tomorrow's Mess Menu Preview"
                : "Today's Meals Diary & Mess Menu"}
            </span>
            <span className="text-[11px] text-[rgba(235,235,245,0.50)] shrink-0">
              Tap food · adjust 0.5× to 3× quantities
            </span>
          </div>

          {orderedSlotConfigs.slice(0, hydratedSlotCount).map((slotConfig) => {
            const slotLog = (activeDayLog.mealsEaten || []).find((m) => m.slot === slotConfig.slot);
            const isSkipped = Boolean(slotLog?.isSkipped);
            const slotItems = isSkipped ? EMPTY_MEAL_ITEMS : slotLog?.items || EMPTY_MEAL_ITEMS;
            const messItems = messItemsBySlot[slotConfig.slot] || EMPTY_MESS_ITEMS;
            const wStatus = dayMode === 'today' ? windowSnapshot.bySlot[slotConfig.slot] : undefined;
            const shouldDefaultExpand =
              dayMode === 'tomorrow'
                ? slotConfig.slot === 'breakfast' || slotConfig.slot === 'lunch'
                : wStatus?.state === 'serving' ||
                  slotConfig.slot === windowSnapshot.focusSlot ||
                  slotItems.length > 0;

            return (
              <MealSlotCard
                key={`${dayMode}_${slotConfig.slot}`}
                slotConfig={slotConfig}
                windowStatus={wStatus}
                defaultExpanded={shouldDefaultExpand}
                isPreviewOnly={isPreviewOnly}
                isSkipped={isSkipped}
                slotItems={slotItems}
                messItems={messItems}
                proteinMap={aiProteinMap}
                recommendation={stableRecommendationsBySlot[slotConfig.slot]}
                isSelected={selectedSlot === slotConfig.slot}
                onToggleSkip={handleToggleSkipMeal}
                onOpenCustomLog={handleOpenCustomLog}
                onToggleMessItem={handleToggleMessItem}
                onSetPortion={handleSetItemPortion}
                onUpdatePortion={handleUpdateItemPortion}
                onRemoveItem={handleRemoveItem}
              />
            );
          })}
        </div>
      </div>

      {hasOpenedCustomSheet && (
        <Suspense fallback={null}>
          <AddCustomFoodSheet
            isOpen={isAddCustomOpen}
            onClose={handleCloseCustomSheet}
            slot={customSlot}
            aiProteinMap={aiProteinMap}
            onLogItems={handleLogCustomItems}
          />
        </Suspense>
      )}
    </div>
  );
}
