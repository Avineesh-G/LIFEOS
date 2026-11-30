import React, { useState, useMemo, useCallback } from 'react';
import { format } from 'date-fns';
import type { AppData, MealSlot, NutritionLog, MealItemLog } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { SplitCalorieCircle, type MealSlotCalorieData } from '../components/nutrition/SplitCalorieCircle';
import { MealSlotCard, type MealSlotConfig } from '../components/nutrition/MealSlotCard';
import { LargeTitleHeader, ProgressBar, Sun, Moon, Drop } from '../ui';
import { resolveItemProteinLocal } from '../utils/aiNutrition';
import { useMessAndProteinData } from '../features/nutrition/hooks/useMessAndProteinData';
import AddCustomFoodSheet from '../features/nutrition/sheets/AddCustomFoodSheet';

interface NutritionProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

const EMPTY_MEAL_ITEMS: MealItemLog[] = [];

const MEAL_SLOTS: MealSlotConfig[] = [
  { slot: 'breakfast', label: 'Breakfast', shortLabel: 'BRK', icon: <Sun size={18} weight="bold" />, time: '7:30–9:45 AM', color: '#7B4B36', textColor: '#E8B89E', estBudget: 500 },
  { slot: 'lunch', label: 'Lunch', shortLabel: 'LUNCH', icon: <Sun size={18} weight="bold" />, time: '12:15–2:45 PM', color: '#8C5841', textColor: '#D29B7E', estBudget: 750 },
  { slot: 'snacks', label: 'Snacks', shortLabel: 'SNACK', icon: <Sun size={18} weight="bold" />, time: '4:15–6:15 PM', color: '#A46D52', textColor: '#F2CEBA', estBudget: 250 },
  { slot: 'dinner', label: 'Dinner', shortLabel: 'DINNER', icon: <Moon size={18} weight="bold" />, time: '7:15–9:30 PM', color: '#6B3F2D', textColor: '#DCA88E', estBudget: 700 },
  { slot: 'nightCanteen', label: 'Night Canteen', shortLabel: 'NIGHT', icon: <Moon size={18} weight="bold" />, time: '10:30 PM–12:30 AM', color: '#945C44', textColor: '#ECC1AB', estBudget: 300 },
];

export default function Nutrition({ data, updateData }: NutritionProps) {
  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const dayOfMonth = useMemo(() => new Date().getDate(), []);

  const [selectedSlot, setSelectedSlot] = useState<MealSlot | null>(null);
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [hasOpenedCustomSheet, setHasOpenedCustomSheet] = useState(false);
  const [customSlot, setCustomSlot] = useState<MealSlot>('lunch');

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

  const calorieTarget = data.profile?.currentCalorieTarget || 2200;
  const caloriesEaten = todayLog.dailyTotal || 0;
  const caloriesRemaining = Math.max(0, calorieTarget - caloriesEaten);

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

  // ── Section 3: Meal Mutations ─────────────────────────────────────────────
  const commitMealsUpdate = useCallback(
    async (currentMeals: NutritionLog['mealsEaten']) => {
      const newDailyTotal = currentMeals.reduce(
        (sum, m) => sum + m.items.reduce((iSum, it) => iSum + it.calories * (it.portion || 1), 0),
        0
      );

      const updatedLog: NutritionLog = {
        ...todayLog,
        dailyTotal: newDailyTotal,
        mealsEaten: currentMeals,
        isSaved: true,
      };

      const updatedLogs = [
        updatedLog,
        ...(data.nutritionLogs || []).filter((n) => n.date !== todayStr),
      ];
      await updateData({ nutritionLogs: updatedLogs });
    },
    [todayLog, data.nutritionLogs, todayStr, updateData]
  );

  const handleSelectSlot = useCallback((slot: MealSlot) => {
    setSelectedSlot((prev) => (prev === slot ? null : slot));
    requestAnimationFrame(() => {
      document.getElementById(`meal-slot-${slot}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, []);

  const handleToggleMessItem = useCallback(
    async (slot: MealSlot, itemName: string, estCalories: number, estProtein?: number) => {
      const currentMeals = (todayLog.mealsEaten || []).map((m) => ({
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
          : resolveItemProteinLocal(itemName, estCalories, aiProteinMap);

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
    [todayLog.mealsEaten, aiProteinMap, commitMealsUpdate]
  );

  const handleUpdateItemPortion = useCallback(
    async (slot: MealSlot, itemId: string, delta: number) => {
      let currentMeals = (todayLog.mealsEaten || []).map((m) => ({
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
    [todayLog.mealsEaten, commitMealsUpdate]
  );

  const handleLogCustomItems = useCallback(
    async (slot: MealSlot, items: MealItemLog[]) => {
      const currentMeals = (todayLog.mealsEaten || []).map((m) => ({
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
    [todayLog.mealsEaten, commitMealsUpdate]
  );

  const handleRemoveItem = useCallback(
    async (slot: MealSlot, itemId: string) => {
      const slotLog = (todayLog.mealsEaten || []).find((m) => m.slot === slot);
      if (slotLog?.isSkipped) return;
      triggerHaptic('light');
      const currentMeals = (todayLog.mealsEaten || [])
        .map((m) => (m.slot === slot ? { ...m, items: m.items.filter((it) => it.id !== itemId) } : m))
        .filter((m) => m.items.length > 0);
      await commitMealsUpdate(currentMeals);
    },
    [todayLog.mealsEaten, commitMealsUpdate]
  );

  const handleToggleSkipMeal = useCallback(
    async (slot: MealSlot) => {
      const currentMeals = (todayLog.mealsEaten || []).map((m) => ({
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
    [todayLog.mealsEaten, commitMealsUpdate]
  );

  const handleOpenCustomLog = useCallback((slot: MealSlot) => {
    setCustomSlot(slot);
    setHasOpenedCustomSheet(true);
    setIsAddCustomOpen(true);
  }, []);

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
              backgroundColor: 'var(--app-accent-soft, rgba(164, 109, 82, 0.14))',
              color: 'var(--app-accent-text, #D29B7E)',
            }}
          >
            {caloriesRemaining} kcal left
          </span>
        }
      />

      <div className="flex flex-col gap-3.5 pb-2">
        <div className="glass-hero p-5 flex flex-col items-center gap-4 select-none min-h-[140px]">
          <div className="flex flex-col items-center justify-center pt-1 w-full">
            <SplitCalorieCircle
              slotsData={slotsCalorieData}
              caloriesRemaining={caloriesRemaining}
              caloriesEaten={caloriesEaten}
              calorieTarget={calorieTarget}
              selectedSlot={selectedSlot}
              onSelectSlot={handleSelectSlot}
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5 w-full pt-2">
            <div className="droplet-tile flex flex-col items-center gap-1.5 p-2.5">
              <span className="text-[12px] font-bold text-white tabular-nums">
                {macroTotals.protein} / 140g
              </span>
              <ProgressBar progress={Math.min(1, macroTotals.protein / 140)} height={4} />
              <span className="text-[11px] text-[rgba(235,235,245,0.65)] font-medium">Protein</span>
            </div>

            <div className="droplet-tile flex flex-col items-center gap-1.5 p-2.5">
              <span className="text-[12px] font-bold text-white tabular-nums">
                {macroTotals.carbs} / 220g
              </span>
              <ProgressBar progress={Math.min(1, macroTotals.carbs / 220)} height={4} />
              <span className="text-[11px] text-[rgba(235,235,245,0.65)] font-medium">Carbs</span>
            </div>

            <div className="droplet-tile flex flex-col items-center gap-1.5 p-2.5">
              <span className="text-[12px] font-bold text-white tabular-nums">
                {macroTotals.fats} / 60g
              </span>
              <ProgressBar progress={Math.min(1, macroTotals.fats / 60)} height={4} />
              <span className="text-[11px] text-[rgba(235,235,245,0.65)] font-medium">Fats</span>
            </div>
          </div>
        </div>

        <div className="droplet-card p-3.5 flex items-center justify-between gap-3 select-none">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--app-accent-soft, rgba(164, 109, 82, 0.14))',
                color: 'var(--app-accent-text, #D29B7E)',
              }}
            >
              <Drop size={22} weight="fill" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[13.5px] font-bold text-white leading-tight">
                Smart Hydration Active
              </span>
              <span className="text-[11.5px] text-[rgba(235,235,245,0.64)] mt-0.5 truncate">
                Automated 30-min reminders sent to your phone
              </span>
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0"
            style={{
              backgroundColor: 'var(--app-accent-soft, rgba(164, 109, 82, 0.14))',
              color: 'var(--app-accent-text, #D29B7E)',
            }}
          >
            Every 30m
          </span>
        </div>

        <div className="flex flex-col gap-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 px-1">
            <span className="text-section-header">Today's Meals Diary & Mess Menu</span>
            <span className="text-[11px] text-[rgba(235,235,245,0.50)] shrink-0">
              Adjust portions & items
            </span>
          </div>

          {MEAL_SLOTS.map((slotConfig) => {
            const slotLog = (todayLog.mealsEaten || []).find((m) => m.slot === slotConfig.slot);
            const isSkipped = Boolean(slotLog?.isSkipped);
            const slotItems = isSkipped ? EMPTY_MEAL_ITEMS : slotLog?.items || EMPTY_MEAL_ITEMS;
            const messItems = messItemsBySlot[slotConfig.slot] || [];

            return (
              <MealSlotCard
                key={slotConfig.slot}
                slotConfig={slotConfig}
                isSkipped={isSkipped}
                slotItems={slotItems}
                messItems={messItems}
                proteinMap={aiProteinMap}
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
        <AddCustomFoodSheet
          isOpen={isAddCustomOpen}
          onClose={() => setIsAddCustomOpen(false)}
          slot={customSlot}
          aiProteinMap={aiProteinMap}
          onLogItems={handleLogCustomItems}
        />
      )}
    </div>
  );
}
