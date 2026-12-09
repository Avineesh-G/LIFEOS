import { App as CapApp } from '@capacitor/app';
import { triggerHaptic } from './haptics';

export type DismissibleHandler = () => boolean | void;

interface OverlayEntry {
  id: string;
  handler: DismissibleHandler;
}

// Stack of active dismissible overlays (LIFO)
const overlayStack: OverlayEntry[] = [];

/**
 * Register an active modal, sheet, or overlay into the back navigation stack.
 * Returns an unregister cleanup function.
 */
export function registerDismissible(id: string, handler: DismissibleHandler): () => void {
  const existingIdx = overlayStack.findIndex(item => item.id === id);
  if (existingIdx !== -1) {
    overlayStack.splice(existingIdx, 1);
  }

  overlayStack.push({ id, handler });

  return () => {
    unregisterDismissible(id);
  };
}

/**
 * Remove an overlay from the stack.
 */
export function unregisterDismissible(id: string) {
  const idx = overlayStack.findIndex(item => item.id === id);
  if (idx !== -1) {
    overlayStack.splice(idx, 1);
  }
}

/**
 * Attempt to dismiss the topmost active overlay.
 * Returns true if an overlay was dismissed, false if no overlays were active.
 */
export function triggerTopDismissible(): boolean {
  if (overlayStack.length === 0) return false;

  const top = overlayStack.pop();
  if (top) {
    try {
      const result = top.handler();
      if (result === false) {
        return false;
      }
      return true;
    } catch (e) {
      console.warn('[BackNav] Error in dismiss handler:', e);
      return true;
    }
  }
  return false;
}

const navPathStack: string[] = ['/'];
let isPoppingNav = false;
let lastNavWasBack = false;

const RECENT_TABS_KEY = 'lifeos_recent_open_tabs';
const MAX_RECENT_TABS = 5;
let recentTabsCache: string[] | null = null;

function normalizeTabRoute(rawPath: string): string | null {
  const clean = (rawPath.startsWith('/') ? rawPath : `/${rawPath}`).split('?')[0].split('#')[0].toLowerCase() || '/';
  if (
    clean === '/' ||
    clean.startsWith('/auth') ||
    clean.startsWith('/login') ||
    clean.startsWith('/share') ||
    clean.startsWith('/download') ||
    clean.startsWith('/dev')
  ) {
    return null;
  }
  if (clean.startsWith('/chat') || clean.startsWith('/ai')) return '/ai';
  if (clean.startsWith('/gym')) return '/gym';
  if (clean.startsWith('/notes')) return '/notes';
  if (clean.startsWith('/shopping')) return '/shopping';
  if (clean.startsWith('/outings')) return '/outings';
  if (clean.startsWith('/settings')) return '/settings';
  return clean;
}

function loadRecentTabs(): string[] {
  if (recentTabsCache) return recentTabsCache;
  try {
    const raw = localStorage.getItem(RECENT_TABS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        recentTabsCache = parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX_RECENT_TABS);
        return recentTabsCache;
      }
    }
  } catch {}
  recentTabsCache = [];
  return recentTabsCache;
}

export function getRecentOpenTabs(): string[] {
  return [...loadRecentTabs()];
}

export function clearRecentOpenTabs(): void {
  recentTabsCache = [];
  try {
    localStorage.removeItem(RECENT_TABS_KEY);
  } catch {}
}

function recordRecentTab(rawPath: string): void {
  const normalized = normalizeTabRoute(rawPath);
  if (!normalized) return;
  const current = loadRecentTabs();
  if (current[0] === normalized) return;
  const next = [normalized, ...current.filter((p) => p !== normalized)].slice(0, MAX_RECENT_TABS);
  recentTabsCache = next;
  try {
    localStorage.setItem(RECENT_TABS_KEY, JSON.stringify(next));
  } catch {}
}

export function wasLastNavBack(): boolean {
  return lastNavWasBack;
}

export function clearLastNavBack(): void {
  lastNavWasBack = false;
}

/**
 * Record a route into the path memory stack.
 * Prevents duplicates when staying on the same screen or when stepping backwards.
 */
export function recordNavigation(path: string): void {
  if (!path) return;
  const normalized = (path.startsWith('/') ? path : `/${path}`).split('?')[0].split('#')[0] || '/';
  recordRecentTab(normalized);

  // If this route transition was triggered by our own back navigation, do not push
  if (isPoppingNav) {
    isPoppingNav = false;
    return;
  }

  // Prevent duplicate consecutive entries
  const currentTop = navPathStack[navPathStack.length - 1];
  if (currentTop === normalized) {
    return;
  }

  navPathStack.push(normalized);

  // Keep history buffer bounded to 50 steps
  if (navPathStack.length > 50) {
    navPathStack.shift();
  }
}

/**
 * Check if there is history to navigate backwards.
 */
export function canGoBack(): boolean {
  return navPathStack.length > 1;
}

/**
 * Get a copy of the current navigation history.
 */
export function getNavigationHistory(): string[] {
  return [...navPathStack];
}

/**
 * Main application back press handler.
 * 1. Closes topmost active modal/sheet/dialog (if open).
 * 2. Closes speed dial or floating menus (if open).
 * 3. Retraces navigation path history step-by-step.
 * 4. At root ('/'), shows the double-tap exit guard toast.
 */
export function handleAppBack(navigate: (to: any, options?: any) => void): boolean {
  // 1. Topmost active overlay (modals, bottom sheets, dialogs)
  if (triggerTopDismissible()) {
    triggerHaptic('light');
    return true;
  }

  // 2. Speed dial or quick floating action menus
  if ((window as any).__lifeos_menu_open) {
    window.dispatchEvent(new CustomEvent('lifeos-close-menu'));
    triggerHaptic('light');
    return true;
  }

  // 3. Sequential Path History Retracing
  if (navPathStack.length > 1) {
    navPathStack.pop(); // Remove current route
    const prevRoute = navPathStack[navPathStack.length - 1] || '/';
    isPoppingNav = true;
    lastNavWasBack = true;
    triggerHaptic('nav');
    navigate(prevRoute);
    return true;
  }

  // If at root with only 1 item or empty, ensure at home
  if (navPathStack.length === 1 && navPathStack[0] !== '/') {
    navPathStack[0] = '/';
    isPoppingNav = true;
    lastNavWasBack = true;
    triggerHaptic('nav');
    navigate('/');
    return true;
  }

  // 4. Root Home Page double-tap exit guard
  handleRootBackPress();
  return false;
}

/**
 * Direct back navigation function used by in-app back buttons and headers.
 * Retraces the exact same route step-by-step (LIFO path memory).
 */
export function navigateBack(navigate: (to: any, options?: any) => void): void {
  // 1. Close any active overlay first if open
  if (triggerTopDismissible()) {
    triggerHaptic('light');
    return;
  }

  // 2. Retrace navigation history step-by-step
  if (navPathStack.length > 1) {
    navPathStack.pop(); // Remove current route
    const prevRoute = navPathStack[navPathStack.length - 1] || '/';
    isPoppingNav = true;
    lastNavWasBack = true;
    triggerHaptic('nav');
    navigate(prevRoute);
  } else {
    isPoppingNav = true;
    lastNavWasBack = true;
    triggerHaptic('nav');
    navigate('/');
  }
}

// ── Root Page Double-Tap Exit Guard ──

let lastBackPressedTime = 0;
let exitToastTimeout: any = null;

export function handleRootBackPress(): void {
  const now = Date.now();
  if (now - lastBackPressedTime < 2000) {
    // Second press within 2000ms: cleanly exit the app
    if (exitToastTimeout) clearTimeout(exitToastTimeout);
    removeExitToast();
    CapApp.exitApp();
  } else {
    // First press: register timestamp and display native-style pill toast
    lastBackPressedTime = now;
    triggerHaptic('light');
    showExitToast();
    if (exitToastTimeout) clearTimeout(exitToastTimeout);
    exitToastTimeout = setTimeout(() => {
      removeExitToast();
      lastBackPressedTime = 0;
    }, 2000);
  }
}

const TOAST_ID = 'lifeos-exit-guard-toast';

function showExitToast() {
  removeExitToast();
  const toast = document.createElement('div');
  toast.id = TOAST_ID;
  toast.innerText = 'Press back again to exit';
  toast.style.position = 'fixed';
  toast.style.bottom = 'calc(var(--sab, 0px) + 90px)';
  toast.style.left = '50%';
  toast.style.transform = 'translateX(-50%) translateY(10px)';
  toast.style.backgroundColor = 'rgba(25, 27, 31, 0.92)';
  toast.style.color = '#F3F4F6';
  toast.style.fontSize = '13px';
  toast.style.fontWeight = '500';
  toast.style.padding = '8px 18px';
  toast.style.borderRadius = '9999px';
  toast.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.35)';
  toast.style.zIndex = '99999';
  toast.style.pointerEvents = 'none';
  toast.style.transition = 'all 200ms cubic-bezier(0.2, 0, 0, 1)';
  toast.style.opacity = '0';
  toast.style.backdropFilter = 'blur(8px)';
  toast.style.border = '1px solid rgba(255, 255, 255, 0.08)';

  document.body.appendChild(toast);

  // Trigger smooth fade in
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });
}

function removeExitToast() {
  const existing = document.getElementById(TOAST_ID);
  if (existing) {
    existing.style.opacity = '0';
    existing.style.transform = 'translateX(-50%) translateY(8px)';
    setTimeout(() => {
      existing.remove();
    }, 200);
  }
}
