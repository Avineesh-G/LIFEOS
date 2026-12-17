import { useState, useEffect, useMemo, useRef } from 'react';
import type { MonthlyMenu } from '../../../data/messMenu';
import type { MealSlot, MenuItem, MessType, NutritionLog } from '../../../types';
import {
  getCachedMonthlyMessMenu,
  loadMonthlyMessMenu,
} from '../../../utils/messMenuCache';
import { resolveMenuForDate } from '../../../utils/mealSchedule';
import { prepareMessSlotItems, resolveFoodNutrition } from '../../../utils/foodCatalogResolver';
import {
  getInitialAiProteinMap,
  hasNutritionAiCredentials,
  hasPendingBatchProteinItems,
  estimateFoodBatchWithAi,
} from '../../../utils/aiNutrition';

function buildNightCanteenPresets(): MenuItem[] {
  const names = [
    'Maggi Noodles',
    'Egg Roll',
    'Paneer Roll',
    'Cold Coffee',
    'Egg Omelette (2 Eggs)',
    'Veg Grilled Sandwich',
    'Boiled Egg',
    'Whey Protein Shake',
  ];
  return names.map((name) => {
    const info = resolveFoodNutrition(name);
    return {
      name: info.canonicalName,
      estCalories: info.estCalories,
      estProtein: info.estProtein,
      estCarbs: info.estCarbs,
      estFats: info.estFats,
      servingUnit: info.servingUnit,
      servingWeightG: info.servingWeightG,
      stepSize: info.stepSize,
      diet: info.diet,
    };
  });
}

export const NIGHT_CANTEEN_PRESETS: MenuItem[] = buildNightCanteenPresets();

// ── Section 1: Day/Weekday-Aware Mess Menu Loader & O(1) Unit Catalog ───────
export function useMessAndProteinData(
  targetDate: Date,
  todayLog: NutritionLog,
  messPreference: MessType = 'nonveg'
) {
  const [monthlyMessMenu, setMonthlyMessMenu] = useState<MonthlyMenu[]>(
    () => getCachedMonthlyMessMenu() || []
  );
  const [aiProteinMap, setAiProteinMap] = useState<Record<string, number>>(() =>
    getInitialAiProteinMap()
  );
  const lastBatchSignatureRef = useRef('');

  useEffect(() => {
    const cached = getCachedMonthlyMessMenu();
    if (cached) {
      setMonthlyMessMenu((prev) => (prev.length === 0 ? cached : prev));
      return;
    }
    let cancelled = false;
    loadMonthlyMessMenu()
      .then((menu) => {
        if (!cancelled) {
          setMonthlyMessMenu(menu);
        }
      })
      .catch((err) => {
        console.warn('Failed to lazy-load mess menu:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const targetDateKey = `${targetDate.getFullYear()}-${targetDate.getMonth()}-${targetDate.getDate()}`;

  const activeDayMess = useMemo(() => {
    return resolveMenuForDate(targetDate, monthlyMessMenu);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthlyMessMenu, targetDateKey]);

  const messItemsBySlot = useMemo<Record<MealSlot, MenuItem[]>>(() => {
    const nightItems = prepareMessSlotItems(NIGHT_CANTEEN_PRESETS, messPreference);
    const map: Record<MealSlot, MenuItem[]> = {
      breakfast: [],
      lunch: [],
      snacks: [],
      dinner: [],
      nightCanteen: nightItems,
    };
    (activeDayMess?.meals || []).forEach((m) => {
      if (map[m.slot]) {
        map[m.slot] = prepareMessSlotItems(m.items, messPreference);
      }
    });
    return map;
  }, [activeDayMess, messPreference]);

  // Batch resolve uncached custom item protein estimates in genuine idle windows
  useEffect(() => {
    if (!hasNutritionAiCredentials()) return;

    const allItemsToResolve: { name: string; estCalories?: number }[] = [
      ...(todayLog.mealsEaten || []).flatMap((m) =>
        m.isSkipped
          ? []
          : m.items
              .filter((it) => it.protein === undefined)
              .map((it) => ({ name: it.name, estCalories: it.calories }))
      ),
    ];

    if (!hasPendingBatchProteinItems(allItemsToResolve)) return;

    const signature = allItemsToResolve.map((i) => i.name.toLowerCase().trim()).join('|');
    if (signature === lastBatchSignatureRef.current) return;

    let cancelled = false;
    let idleHandle: number | null = null;
    const runEstimate = () => {
      idleHandle = null;
      if (cancelled) return;
      lastBatchSignatureRef.current = signature;
      estimateFoodBatchWithAi(allItemsToResolve)
        .then((resolved) => {
          if (cancelled || Object.keys(resolved).length === 0) return;
          setAiProteinMap((prev) => {
            let hasDiff = false;
            for (const [k, v] of Object.entries(resolved)) {
              if (prev[k] !== v) {
                hasDiff = true;
                break;
              }
            }
            return hasDiff ? { ...prev, ...resolved } : prev;
          });
        })
        .catch(() => {});
    };

    const timer = setTimeout(() => {
      if (cancelled) return;
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        idleHandle = (window as any).requestIdleCallback(runEstimate, { timeout: 1500 });
      } else {
        runEstimate();
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (idleHandle !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        try { (window as any).cancelIdleCallback(idleHandle); } catch {}
      }
    };
  }, [todayLog.mealsEaten]);

  return {
    messItemsBySlot,
    aiProteinMap,
    resolvedMenuDayName: activeDayMess?.dayName,
  };
}
