import type { MonthlyMenu } from '../data/messMenu';

let cachedMonthlyMessMenu: MonthlyMenu[] | null = null;
let loadPromise: Promise<MonthlyMenu[]> | null = null;

/** Synchronous read if mess menu dataset was already pre-warmed cleanly. */
export function getCachedMonthlyMessMenu(): MonthlyMenu[] | null {
  return cachedMonthlyMessMenu;
}

/** Singleton dynamic loader shared by route prefetcher and Nutrition hook. */
export function loadMonthlyMessMenu(): Promise<MonthlyMenu[]> {
  if (cachedMonthlyMessMenu) {
    return Promise.resolve(cachedMonthlyMessMenu);
  }
  if (!loadPromise) {
    loadPromise = import('../data/messMenu')
      .then((mod) => {
        cachedMonthlyMessMenu = mod.MONTHLY_MESS_MENU;
        return cachedMonthlyMessMenu;
      })
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  return loadPromise;
}

