import type { NavigateFunction } from 'react-router-dom';
import { loadMonthlyMessMenu } from './messMenuCache';
import { getPerformanceBudget } from './performanceEngine';

const prefetchedRoutes = new Set<string>();

/**
 * Dynamically preloads route chunks on pointerDown or idle time
 * so React.lazy routes commit synchronously with zero loading flash.
 */
export function prefetchMoreHub(): void {
  // MoreHubSheet is statically bundled inside Layout for instant synchronous first open
}

export function prefetchRoute(routePath: string): void {
  if (!routePath) return;
  const clean = routePath.split('?')[0].toLowerCase();
  const bucket =
    clean.startsWith('/gym/workout') ? '/gym/workout'
    : clean.startsWith('/gym/split') ? '/gym/split'
    : clean.startsWith('/gym/onboarding') ? '/gym/onboarding'
    : clean.startsWith('/gym/history') ? '/gym/history'
    : clean.startsWith('/gym') ? '/gym'
    : clean.startsWith('/spending') ? '/spending'
    : clean.startsWith('/shopping/') ? '/shopping/:id'
    : clean.startsWith('/shopping') ? '/shopping'
    : clean.startsWith('/outings/') ? '/outings/:id'
    : clean.startsWith('/outings') ? '/outings'
    : clean.startsWith('/calendar') ? '/calendar'
    : clean.startsWith('/ai') || clean.startsWith('/chat') ? '/ai'
    : clean.startsWith('/timetable') ? '/timetable'
    : clean.startsWith('/tasks') ? '/tasks'
    : clean.startsWith('/laundry') ? '/laundry'
    : clean.startsWith('/history') ? '/history'
    : clean.startsWith('/settings/appearance') || clean.startsWith('/settings/interface-colors') ? '/settings/appearance'
    : clean.startsWith('/settings') ? '/settings'
    : clean.startsWith('/notes') ? '/notes'
    : clean.startsWith('/focus') ? '/focus'
    : clean.startsWith('/journal') ? '/journal'
    : clean.startsWith('/circle') ? '/circle'
    : clean.startsWith('/projects') ? '/projects'
    : clean.startsWith('/trips') ? '/trips'
    : clean.startsWith('/decisions') ? '/decisions'
    : clean.startsWith('/drive') ? '/drive'
    : clean;

  if (prefetchedRoutes.has(bucket)) return;
  prefetchedRoutes.add(bucket);

  switch (bucket) {
    case '/gym':
    case '/tasks':
      // Statically bundled primary dock tabs
      break;
    case '/nutrition':
      loadMonthlyMessMenu().catch(() => {});
      break;
    case '/spending':
      import('../pages/Spending').catch(() => {});
      break;
    case '/calendar':
      import('../pages/CalendarPage').catch(() => {});
      break;
    case '/ai':
      import('../pages/LunaChatPage').catch(() => {});
      break;
    case '/timetable':
      import('../pages/Timetable').catch(() => {});
      break;
    case '/notes':
      import('../pages/Notes').catch(() => {});
      break;
    case '/settings':
      import('../pages/Settings').catch(() => {});
      break;
    case '/settings/appearance':
      import('../pages/ThemeSettings').catch(() => {});
      break;
    case '/shopping':
      import('../pages/ShoppingLists').catch(() => {});
      break;
    case '/shopping/:id':
      import('../pages/ShoppingListDetail').catch(() => {});
      break;
    case '/outings':
      import('../features/outings/pages/OutingsListPage').catch(() => {});
      break;
    case '/outings/:id':
      import('../features/outings/pages/OutingDetailPage').catch(() => {});
      break;
    case '/laundry':
      import('../pages/Laundry').catch(() => {});
      break;
    case '/history':
      import('../pages/WorkHistory').catch(() => {});
      break;
    case '/focus':
      import('../pages/Focus').catch(() => {});
      break;
    case '/journal':
      import('../pages/Journal').catch(() => {});
      break;
    case '/circle':
      import('../pages/Circle').catch(() => {});
      break;
    case '/projects':
      import('../pages/Projects').catch(() => {});
      break;
    case '/trips':
      import('../pages/Trips').catch(() => {});
      break;
    case '/decisions':
      import('../pages/Decisions').catch(() => {});
      break;
    case '/drive':
      import('../pages/Drive').catch(() => {});
      break;
    case '/gym/workout':
      import('../pages/GymWorkout').catch(() => {});
      break;
    case '/gym/split':
      import('../pages/GymSplit').catch(() => {});
      break;
    case '/gym/onboarding':
      import('../pages/GymOnboarding').catch(() => {});
      break;
    case '/gym/history':
      import('../pages/GymExerciseHistory').catch(() => {});
      break;
  }
}

/**
 * Pre-warms core secondary modules gently during idle gaps after initial paint
 * so tapping secondary destinations commits without network wait or CPU bursts.
 */
export function scheduleIdleRoutePrefetch(): () => void {
  const routes = [
    '/nutrition',
    '/spending',
    '/calendar',
    '/settings',
    '/ai',
    '/notes',
    '/timetable',
    '/laundry',
    '/outings',
    '/gym/workout',
    '/gym/split',
  ];
  // Pre-warm primary TabBar Nutrition menu & MoreHub chunk cleanly during initial post-FCP idle
  const budget = getPerformanceBudget();
  if (!budget.enableIdlePrefetch || budget.idlePrefetchRouteLimit <= 0) {
    return () => {};
  }

  const cappedRoutes = routes.slice(0, budget.idlePrefetchRouteLimit);
  let cancelled = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let warmupTimerId: ReturnType<typeof setTimeout> | null = null;
  let idleId: number | null = null;
  let idx = 0;
  let lastActivityAt = 0;

  const markActivity = () => {
    lastActivityAt = Date.now();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', markActivity, { passive: true, capture: true });
    window.addEventListener('pointerdown', markActivity, { passive: true, capture: true });
    window.addEventListener('touchmove', markActivity, { passive: true, capture: true });
  }

  const cleanupListeners = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', markActivity, true);
      window.removeEventListener('pointerdown', markActivity, true);
      window.removeEventListener('touchmove', markActivity, true);
    }
  };

  warmupTimerId = setTimeout(() => {
    if (!cancelled) {
      prefetchRoute('/nutrition');
      if (budget.idlePrefetchRouteLimit >= 2) {
        prefetchMoreHub();
      }
    }
  }, 900);

  const scheduleNext = () => {
    if (cancelled || idx >= cappedRoutes.length) {
      cleanupListeners();
      return;
    }
    const runStep = () => {
      idleId = null;
      if (cancelled) return;
      const idleSinceActivity = Date.now() - lastActivityAt;
      if (lastActivityAt > 0 && idleSinceActivity < 1800) {
        timerId = setTimeout(scheduleNext, 1800 - idleSinceActivity + 120);
        return;
      }
      prefetchRoute(cappedRoutes[idx++]);
      if (idx < cappedRoutes.length) {
        timerId = setTimeout(scheduleNext, 850);
      } else {
        cleanupListeners();
      }
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = (window as any).requestIdleCallback(runStep, { timeout: 2200 });
    } else {
      timerId = setTimeout(runStep, 350);
    }
  };

  // Defer background secondary chunk pre-warming until initial startup & FCP/TTI settle cleanly
  timerId = setTimeout(scheduleNext, 2000);
  return () => {
    cancelled = true;
    cleanupListeners();
    if (warmupTimerId !== null) clearTimeout(warmupTimerId);
    if (timerId !== null) clearTimeout(timerId);
    if (idleId !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
      try { (window as any).cancelIdleCallback(idleId); } catch {}
    }
  };
}

/**
 * Direct synchronous route switch with route module pre-warming.
 */
export function navigateSmooth(navigate: NavigateFunction, to: string): void {
  prefetchRoute(to);
  navigate(to);
}

