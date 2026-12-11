import React, { useState, useMemo, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { format } from 'date-fns';
import type { AppData, MealSlot, NutritionLog, MealItemLog } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { SplitCalorieCircle, type MealSlotCalorieData } from '../components/nutrition/SplitCalorieCircle';
import { MealSlotCard, type MealSlotConfig } from '../components/nutrition/MealSlotCard';
import { LargeTitleHeader, ProgressBar, Sun, Moon } from '../ui';
import { resolveItemProteinLocal } from '../utils/aiNutrition';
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

const EMPTY_MEAL_ITEMS: MealItemLog[] = [];
const EMPTY_MESS_ITEMS: { name: string; estCalories: number; estProtein?: number; isSpecial?: boolean }[] = [];

const MEAL_SLOTS: MealSlotConfig[] = [
  { slot: 'breakfast', label: 'Breakfast', shortLabel: 'BRK', icon: <Sun size={18} weight="bold" />, time: '7:30–9:45 AM', color: '#4ADE80', textColor: '#4ADE80', estBudget: 500 },
  { slot: 'lunch', label: 'Lunch', shortLabel: 'LUNCH', icon: <Sun size={18} weight="bold" />, time: '12:15–2:45 PM', color: '#34D399', textColor: '#6EE7B7', estBudget: 750 },
  { slot: 'snacks', label: 'Snacks', shortLabel: 'SNACK', icon: <Sun size={18} weight="bold" />, time: '4:15–6:15 PM', color: '#FACC15', textColor: '#FDE047', estBudget: 250 },
  { slot: 'dinner', label: 'Dinner', shortLabel: 'DINNER', icon: <Moon size={18} weight="bold" />, time: '7:15–9:30 PM', color: '#38BDF8', textColor: '#7DD3FC', estBudget: 700 },
  { slot: 'nightCanteen', label: 'Night Canteen', shortLabel: 'NIGHT', icon: <Moon size={18} weight="bold" />, time: '10:30 PM–12:30 AM', color: '#A78BFA', textColor: '#C4B5FD', estBudget: 300 },
];

export default function Nutrition({ data, updateData }: NutritionProps) {
  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const dayName = useMemo(() => format(new Date(), 'EEEE'), []);
  const dayOfMonth = useMemo(() => new Date().getDate(), []);

  const { progressiveHydration } = usePerformanceBudget();
  const [selectedSlot, setSelectedSlot] = useState<MealSlot | null>(null);
  const [hydratedSlotCount, setHydratedSlotCount] = useState<number>(() =>
    progressiveHydration ? 2 : MEAL_SLOTS.length
  );
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [hasOpenedCustomSheet, setHasOpenedCustomSheet] = useState(false);

  useEffect(() => {
    if (!progressiveHydration) {
      setHydratedSlotCount(MEAL_SLOTS.length);
      return;
    }
    if (hydratedSlotCount >= MEAL_SLOTS.length) return;
    let cancelled = false;
    const raf = requestAnimationFrame(() => {
      if (cancelled) return;
      React.startTransition(() => {
        setHydratedSlotCount(MEAL_SLOTS.length);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [progressiveHydration, hydratedSlotCount]);

  useEffect(() => {
    refreshScrollReveal();
  }, [hydratedSlotCount]);
  const [customSlot, setCustomSlot] = useState<MealSlot>('lunch');
  const [aiRecommendation, setAiRecommendation] = useState<NutritionAiRecommendationResult | null>(null);

  // ── Section 2: Active Day Log & Macro Aggregations ────────────────────────
  const todayLog = useMemo(() => {
    return (
      (data.nutritionLogs || []).find((n) => n.date === todayStr) || {
        id: `nut_${todayStr}`,
        date: todayStr,
        dailyTotal: 0,
        mealsEaten: [],
      }
    );
  }, [data.nutritionLogs, todayStr]);

  const { messItemsBySlot, aiProteinMap } = useMessAndProteinData(dayOfMonth, todayLog);

  const activeFuelBoost =
    data.profile?.dailyFuelBoost?.date === todayStr ? data.profile.dailyFuelBoost : null;
  const calorieTarget = (data.profile?.currentCalorieTarget || 2200) + (activeFuelBoost?.extraCalories || 0);
  const proteinTarget = (data.profile?.dailyProteinTarget || 140) + (activeFuelBoost?.extraProtein || 0);
  const caloriesEaten = todayLog.dailyTotal || 0;
  const caloriesRemaining = Math.max(0, calorieTarget - caloriesEaten);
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
    return MEAL_SLOTS.map((slot) => {
      const slotLog = (todayLog.mealsEaten || []).find((m) => m.slot === slot.slot);
      const isSkipped = Boolean(slotLog?.isSkipped);
      const slotItems = isSkipped ? EMPTY_MEAL_ITEMS : slotLog?.items || EMPTY_MEAL_ITEMS;
      const calories = slotItems.reduce((sum, it) => sum + it.calories * (it.portion || 1), 0);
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
  }, [todayLog.mealsEaten]);

  const macroTotals = useMemo(() => {
    let protein = 0;
    let carbs = 0;
    let fats = 0;

    for (const slotLog of todayLog.mealsEaten || []) {
      if (slotLog.isSkipped) continue;
      for (const it of slotLog.items || EMPTY_MEAL_ITEMS) {
        const portion = it.portion || 1;
        const unitProtein =
          it.protein !== undefined
            ? it.protein
            : resolveItemProteinLocal(it.name, it.calories, aiProteinMap);
        protein += unitProtein * portion;
        carbs += (it.carbs !== undefined ? it.carbs : it.calories * 0.12) * portion;
        fats += (it.fats !== undefined ? it.fats : it.calories * 0.03) * portion;
      }
    }

    return {
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fats: Math.round(fats),
    };
  }, [todayLog.mealsEaten, aiProteinMap]);

  // Quantize calorie/protein thresholds so individual item toggles don't re-scan 50+ mess items every tap
  const isTightBudget = caloriesRemaining < 550;
  const quantizedCaloriesEaten = isTightBudget ? Math.max(0, calorieTarget - 450) : 0;
  const quantizedProteinEaten = Math.max(
    0,
    proteinTarget - Math.round(Math.max(0, proteinTarget - macroTotals.protein) / 15) * 15
  );

  const localRecommendation = useMemo(
    () =>
      computeDeterministicRecommendations({
        todayDateStr: todayStr,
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
      todayStr,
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
    if (!canRunAiMealRecommendations()) {
      setAiRecommendation((prev) => (prev === null ? prev : null));
      return;
    }

    let cancelled = false;
    let idleHandle: number | null = null;
    const run = async () => {
      idleHandle = null;
      if (cancelled) return;
      const res = await generateAiMealRecommendations({
        todayDateStr: todayStr,
        dayName,
        workoutPlans: data.workoutPlans || [],
        workoutLogs: data.workoutLogs || [],
        calorieTarget,
        caloriesEaten,
        proteinEaten: macroTotals.protein,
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
    todayStr,
    dayName,
    data.workoutPlans,
    data.workoutLogs,
    calorieTarget,
    caloriesEaten,
    macroTotals.protein,
    proteinTarget,
    messItemsBySlot,
    aiProteinMap,
  ]);

  const activeRecommendation = aiRecommendation || localRecommendation;

  // Preserve per-slot recommendation identity whenever that slot's verdicts & workout label are unchanged,
  // preventing untouched MealSlotCard instances from re-rendering during food toggles/portion edits.
  const prevSlotRecCacheRef = useRef<{
    slots: Partial<Record<MealSlot, NutritionAiRecommendationResult>>;
    messBySlot: Record<string, { name: string; estCalories: number; estProtein?: number; isSpecial?: boolean }[]> | null;
  }>({ slots: {}, messBySlot: null });

  const stableRecommendationsBySlot = useMemo(() => {
    const out: Record<MealSlot, NutritionAiRecommendationResult> = {} as Record<
      MealSlot,
      NutritionAiRecommendationResult
    >;
    const prevCache = prevSlotRecCacheRef.current;
    const messChanged = prevCache.messBySlot !== messItemsBySlot;

    for (const cfg of MEAL_SLOTS) {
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

  // Ref-stabilized latest nutrition state so MealSlotCard action callbacks never break React.memo
  const latestMutationStateRef = useRef({
    todayLog,
    nutritionLogs: data.nutritionLogs,
    aiProteinMap,
  });
  latestMutationStateRef.current = {
    todayLog,
    nutritionLogs: data.nutritionLogs,
    aiProteinMap,
  };

  // ── Section 3: Meal Mutations ─────────────────────────────────────────────
  const commitMealsUpdate = useCallback(
    async (currentMeals: NutritionLog['mealsEaten']) => {
      const newDailyTotal = currentMeals.reduce(
        (sum, m) => sum + m.items.reduce((iSum, it) => iSum + it.calories * (it.portion || 1), 0),
        0
      );

      const { todayLog: liveTodayLog, nutritionLogs: liveLogs } = latestMutationStateRef.current;
      const updatedLog: NutritionLog = {
        ...liveTodayLog,
        dailyTotal: newDailyTotal,
        mealsEaten: currentMeals,
        isSaved: true,
      };

      const updatedLogs = [
        updatedLog,
        ...(liveLogs || []).filter((n) => n.date !== todayStr),
      ];
      await updateData({ nutritionLogs: updatedLogs });
    },
    [todayStr, updateData]
  );

  const handleSelectSlot = useCallback((slot: MealSlot) => {
    setSelectedSlot((prev) => (prev === slot ? null : slot));
    requestAnimationFrame(() => {
      document.getElementById(`meal-slot-${slot}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, []);

  const handleToggleMessItem = useCallback(
    async (slot: MealSlot, itemName: string, estCalories: number, estProtein?: number) => {
      const { todayLog: liveTodayLog, aiProteinMap: liveProteinMap } = latestMutationStateRef.current;
      const currentMeals = (liveTodayLog.mealsEaten || []).map((m) => ({
        ...m,
        items: [...m.items],
      }));
      const slotIndex = currentMeals.findIndex((m) => m.slot === slot);

      if (slotIndex >= 0 && currentMeals[slotIndex].isSkipped) {
        triggerHaptic('error');
        return;
      }

      const resolvedProtein =
        estProtein !== undefined
          ? estProtein
          : resolveItemProteinLocal(itemName, estCalories, liveProteinMap);

      triggerHaptic('selection');

      if (slotIndex >= 0) {
        const existingItemIndex = currentMeals[slotIndex].items.findIndex(
          (it) => it.name.toLowerCase() === itemName.toLowerCase()
        );
        if (existingItemIndex >= 0) {
          currentMeals[slotIndex].items.splice(existingItemIndex, 1);
        } else {
          currentMeals[slotIndex].items.push({
            id: `item_${Date.now()}_${Math.random()}`,
            name: itemName,
            calories: estCalories,
            protein: resolvedProtein,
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
              name: itemName,
              calories: estCalories,
              protein: resolvedProtein,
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

  const handleUpdateItemPortion = useCallback(
    async (slot: MealSlot, itemId: string, delta: number) => {
      const { todayLog: liveTodayLog } = latestMutationStateRef.current;
      let currentMeals = (liveTodayLog.mealsEaten || []).map((m) => ({
        ...m,
        items: [...m.items],
      }));
      const slotIndex = currentMeals.findIndex((m) => m.slot === slot);
      if (slotIndex < 0 || currentMeals[slotIndex].isSkipped) return;
      triggerHaptic('selection');

      const itemIndex = currentMeals[slotIndex].items.findIndex((it) => it.id === itemId);
      if (itemIndex < 0) return;

      const currentItem = currentMeals[slotIndex].items[itemIndex];
      const nextPortion = Math.max(0, Math.round(((currentItem.portion || 1) + delta) * 10) / 10);

      if (nextPortion <= 0) {
        currentMeals[slotIndex].items.splice(itemIndex, 1);
      } else {
        currentMeals[slotIndex].items[itemIndex] = { ...currentItem, portion: nextPortion };
      }

      if (currentMeals[slotIndex].items.length === 0) {
        currentMeals = currentMeals.filter((m) => m.slot !== slot);
      }

      await commitMealsUpdate(currentMeals);
    },
    [commitMealsUpdate]
  );

  const handleLogCustomItems = useCallback(
    async (slot: MealSlot, items: MealItemLog[]) => {
      const { todayLog: liveTodayLog } = latestMutationStateRef.current;
      const currentMeals = (liveTodayLog.mealsEaten || []).map((m) => ({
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
      const { todayLog: liveTodayLog } = latestMutationStateRef.current;
      const slotLog = (liveTodayLog.mealsEaten || []).find((m) => m.slot === slot);
      if (slotLog?.isSkipped) return;
      triggerHaptic('light');
      const currentMeals = (liveTodayLog.mealsEaten || [])
        .map((m) => (m.slot === slot ? { ...m, items: m.items.filter((it) => it.id !== itemId) } : m))
        .filter((m) => m.items.length > 0);
      await commitMealsUpdate(currentMeals);
    },
    [commitMealsUpdate]
  );

  const handleToggleSkipMeal = useCallback(
    async (slot: MealSlot) => {
      const { todayLog: liveTodayLog } = latestMutationStateRef.current;
      const currentMeals = (liveTodayLog.mealsEaten || []).map((m) => ({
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

  // ── Section 4: Page Layout ────────────────────────────────────────────────
  return (
    <div className="w-full text-white">
      <LargeTitleHeader
        title="Nutrition"
        subtitle={`Day ${dayOfMonth} Mess Menu & Diary`}
        actions={
          <span
            className="text-[12px] font-bold px-3 py-1.5 rounded-full tabular-nums glass-flat"
            style={{
              backgroundColor: 'var(--app-accent-soft, #1B1B20)',
              color: 'var(--app-accent-text, #93C5FD)',
            }}
          >
            {caloriesRemaining} kcal left
          </span>
        }
      />

      <div className="flex flex-col gap-3.5 pb-2">
        <div className="glass-hero p-3.5 sm:p-4 flex flex-col gap-2.5 select-none">
          {/* Compact Card Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-card-title text-white truncate">
                Daily Energy
              </h2>
              <span className="text-sub hidden min-[340px]:inline shrink-0">
                Caloric &amp; macro summary
              </span>
            </div>

            <span
              className="text-badge px-2.5 py-0.5 rounded-full shrink-0 glass-flat"
              style={{
                color:
                  caloriesEaten === 0
                    ? 'rgba(235, 235, 245, 0.68)'
                    : 'var(--app-accent-text, #4ADE80)',
              }}
            >
              {caloriesEaten > calorieTarget
                ? 'Over Budget'
                : caloriesEaten === 0
                  ? 'Awaiting Log'
                  : caloriesRemaining <= 250
                    ? 'On Target'
                    : 'In Progress'}
            </span>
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

          {/* Refined Precision Dial + Integrated Caloric Telemetry */}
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
                  color="#4ADE80"
                />

                <div className="flex items-center justify-between text-[10.5px] tabular-nums">
                  <span className="font-medium text-[rgba(235,235,245,0.52)]">
                    Budget Used
                  </span>
                  <span
                    className="font-semibold"
                    style={{
                      color: '#4ADE80',
                    }}
                  >
                    {calorieUtilizationPct}%
                  </span>
                </div>
              </div>
            }
          />

          {/* Compact 1-Row Macronutrient Strip */}
          <div className="grid grid-cols-3 gap-1.5 w-full">
            {macroCards.map((macro) => {
              const pct = Math.min(999, Math.round((macro.grams / macro.target) * 100));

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

                  <div className="flex items-baseline gap-0.5 min-w-0">
                    <span className="text-[14px] font-semibold text-white tabular-nums leading-none">
                      {macro.grams}g
                    </span>
                    <span className="text-[10px] font-normal text-[rgba(235,235,245,0.45)] tabular-nums truncate">
                      /{macro.target}g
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
        </div>

        <div className="flex flex-col gap-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 px-1">
            <span className="text-section-header">Today's Meals Diary & Mess Menu</span>
            <span className="text-[11px] text-[rgba(235,235,245,0.50)] shrink-0">
              Adjust portions & items
            </span>
          </div>

          {MEAL_SLOTS.slice(0, hydratedSlotCount).map((slotConfig) => {
            const slotLog = (todayLog.mealsEaten || []).find((m) => m.slot === slotConfig.slot);
            const isSkipped = Boolean(slotLog?.isSkipped);
            const slotItems = isSkipped ? EMPTY_MEAL_ITEMS : slotLog?.items || EMPTY_MEAL_ITEMS;
            const messItems = messItemsBySlot[slotConfig.slot] || EMPTY_MESS_ITEMS;

            return (
              <MealSlotCard
                key={slotConfig.slot}
                slotConfig={slotConfig}
                isSkipped={isSkipped}
                slotItems={slotItems}
                messItems={messItems}
                proteinMap={aiProteinMap}
                recommendation={stableRecommendationsBySlot[slotConfig.slot]}
                isSelected={selectedSlot === slotConfig.slot}
                onToggleSkip={handleToggleSkipMeal}
                onOpenCustomLog={handleOpenCustomLog}
                onToggleMessItem={handleToggleMessItem}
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
