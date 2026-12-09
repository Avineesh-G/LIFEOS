import type { MonthlyMenu } from '../data/messMenu';

let cachedMonthlyMessMenu: MonthlyMenu[] | null = null;
let loadPromise: Promise<MonthlyMenu[]> | null = null;

/** Drop in-memory mess menu dataset when the OS or engine signals memory pressure. */
export function evictMonthlyMessMenu(): void {
  cachedMonthlyMessMenu = null;
  loadPromise = null;
}

if (typeof window !== 'undefined' && !(window as unknown as { __lifeosMessEvictBound?: boolean }).__lifeosMessEvictBound) {
  (window as unknown as { __lifeosMessEvictBound?: boolean }).__lifeosMessEvictBound = true;
  window.addEventListener('lifeos-trim-caches', evictMonthlyMessMenu);
  window.addEventListener('lifeos-memory-pressure', evictMonthlyMessMenu);
}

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

