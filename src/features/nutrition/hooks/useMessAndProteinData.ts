import { useState, useEffect, useMemo, useRef } from 'react';
import type { MonthlyMenu } from '../../../data/messMenu';
import type { NutritionLog } from '../../../types';
import {
  getCachedMonthlyMessMenu,
  loadMonthlyMessMenu,
} from '../../../utils/messMenuCache';
import {
  getInitialAiProteinMap,
  hasNutritionAiCredentials,
  hasPendingBatchProteinItems,
  estimateFoodBatchWithAi,
} from '../../../utils/aiNutrition';

export const NIGHT_CANTEEN_PRESETS = [
  { name: 'Maggi (Plain / Masala)', estCalories: 280 },
  { name: 'Egg Roll / Paneer Roll', estCalories: 320 },
  { name: 'Cold Coffee / Milkshake', estCalories: 220 },
  { name: 'Bread Omelette (2 Eggs)', estCalories: 260 },
  { name: 'Grilled Sandwich', estCalories: 250 },
];

// ── Section 1: Mess Menu Lazy Loader & AI Protein Batch Resolver ────────────
export function useMessAndProteinData(dayOfMonth: number, todayLog: NutritionLog) {
  const [monthlyMessMenu, setMonthlyMessMenu] = useState<MonthlyMenu[]>(
    () => getCachedMonthlyMessMenu() || []
  );
  const [aiProteinMap, setAiProteinMap] = useState<Record<string, number>>(() =>
    getInitialAiProteinMap()
  );
  const lastBatchSignatureRef = useRef('');

  // Lazy-load the mess menu dataset if not already pre-warmed by routePrefetch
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

  const todayMess = useMemo(() => {
    return monthlyMessMenu.find((m) => m.date === dayOfMonth) || monthlyMessMenu[0];
  }, [monthlyMessMenu, dayOfMonth]);

  const messItemsBySlot = useMemo(() => {
    const map: Record<string, { name: string; estCalories: number; estProtein?: number; isSpecial?: boolean }[]> = {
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

  // Batch resolve protein estimates in genuine idle windows (skipped cleanly when offline or cached)
  useEffect(() => {
    if (!hasNutritionAiCredentials()) return;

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
  }, [todayMess, todayLog.mealsEaten]);

  return {
    messItemsBySlot,
    aiProteinMap,
  };
}

