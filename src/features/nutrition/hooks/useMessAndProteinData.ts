import { useState, useEffect, useMemo } from 'react';
import type { MonthlyMenu } from '../../../data/messMenu';
import type { NutritionLog } from '../../../types';
import {
  getInitialAiProteinMap,
  estimateFoodBatchWithAi,
} from '../../../utils/aiNutrition';

export const NIGHT_CANTEEN_PRESETS = [
  { name: 'Maggi (Plain / Masala)', estCalories: 280 },
  { name: 'Egg Roll / Paneer Roll', estCalories: 320 },
  { name: 'Cold Coffee / Milkshake', estCalories: 220 },
  { name: 'Bread Omelette (2 Eggs)', estCalories: 260 },
  { name: 'Grilled Sandwich', estCalories: 250 },
];

let cachedMonthlyMessMenu: MonthlyMenu[] | null = null;

// ── Section 1: Mess Menu Lazy Loader & AI Protein Batch Resolver ────────────
export function useMessAndProteinData(dayOfMonth: number, todayLog: NutritionLog) {
  const [monthlyMessMenu, setMonthlyMessMenu] = useState<MonthlyMenu[]>(
    () => cachedMonthlyMessMenu || []
  );
  const [aiProteinMap, setAiProteinMap] = useState<Record<string, number>>(() =>
    getInitialAiProteinMap()
  );

  // Lazy-load the 5,800-line mess menu dataset after first route paint
  useEffect(() => {
    if (cachedMonthlyMessMenu) return;
    let cancelled = false;
    import('../../../data/messMenu')
      .then((mod) => {
        cachedMonthlyMessMenu = mod.MONTHLY_MESS_MENU;
        if (!cancelled) {
          setMonthlyMessMenu(mod.MONTHLY_MESS_MENU);
        }
      })
      .catch((err) => {
        console.warn('Failed to lazy-load mess menu:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const todayMess = useMemo(() => {
    return monthlyMessMenu.find((m) => m.date === dayOfMonth) || monthlyMessMenu[0];
  }, [monthlyMessMenu, dayOfMonth]);

  const messItemsBySlot = useMemo(() => {
    const map: Record<string, { name: string; estCalories: number; estProtein?: number }[]> = {
      breakfast: [],
      lunch: [],
      snacks: [],
      dinner: [],
      nightCanteen: NIGHT_CANTEEN_PRESETS,
    };
    (todayMess?.meals || []).forEach((m) => {
      if (map[m.slot]) {
        map[m.slot] = m.items;
      }
    });
    return map;
  }, [todayMess]);

  // Batch resolve protein estimates in background idle delay
  useEffect(() => {
    const allItemsToResolve: { name: string; estCalories?: number }[] = [
      ...NIGHT_CANTEEN_PRESETS,
      ...(todayMess?.meals || []).flatMap((m) => m.items),
      ...(todayLog.mealsEaten || []).flatMap((m) =>
        m.isSkipped
          ? []
          : m.items
              .filter((it) => it.protein === undefined)
              .map((it) => ({ name: it.name, estCalories: it.calories }))
      ),
    ];

    if (allItemsToResolve.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      estimateFoodBatchWithAi(allItemsToResolve)
        .then((resolved) => {
          if (cancelled || Object.keys(resolved).length === 0) return;
          setAiProteinMap((prev) => ({ ...prev, ...resolved }));
        })
        .catch(() => {});
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [todayMess, todayLog.mealsEaten]);

  return {
    messItemsBySlot,
    aiProteinMap,
  };
}

