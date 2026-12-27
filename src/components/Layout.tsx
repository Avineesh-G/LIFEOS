import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { attachScrollReveal, refreshScrollReveal } from '../utils/scrollReveal';
import {
  House,
  Barbell,
  ForkKnife,
  ArrowClockwise,
  CalendarCheck,
  CalendarBlank,
  Wallet,
  CheckSquare,
  NotePencil,
  TShirt,
  ShoppingCart,
  Receipt,
  ClockCounterClockwise,
  Gear,
  HardDrive,
  HourglassMedium,
  BookBookmark,
  UsersThree,
  RocketLaunch,
  SuitcaseRolling,
  Scales,
  CaretLeft,
  Palette,
  MagnifyingGlass,
  LunaComicBubbleIcon,
} from '../ui/tokens/icons';
import { TabBar, TabItem } from '../ui/navigation/TabBar';
import { CapsuleHeader } from '../ui/navigation/CapsuleHeader';
import { useUserProfile } from '../utils/userProfileCache';
import MoreHubSheet, { type HubItem } from '../ui/navigation/MoreHubSheet';
import { AmbientLight } from '../ui/feedback/AmbientLight';
import { auth } from '../firebase';
import { triggerHaptic } from '../utils/haptics';
import { handleAppBack } from '../utils/backNavigation';
import { prefetchRoute } from '../utils/routePrefetch';
// Navigation & Layout notifications helper removed from mount (owned by App.tsx / LifeDataSyncWorker)
import { useEdgeSwipeBack } from '../hooks/useEdgeSwipeBack';
import type { AppData, AppSettings } from '../types';
import { useLifeDataActions } from '../hooks/useLifeDataStore';
import LayoutPopupBridge from './common/LayoutPopupBridge';

const GlobalCommandModal = lazy(() => import('./common/GlobalCommandModal'));

interface LayoutProps {
  children: React.ReactNode;
  theme?: AppSettings['theme'];
  setTheme?: (t: AppSettings['theme']) => void;
  accentColor?: string;
  setAccentColor?: (c: string) => void;
  refresh?: () => Promise<any>;
  data?: AppData;
  updateData?: (partial: Partial<AppData>) => Promise<any>;
}

export const ALL_HUB_ITEMS: (HubItem & { route: string })[] = [
  // Plan & Operations
  { id: 'calendar', label: 'Calendar', route: '/calendar', icon: <CalendarBlank size={24} weight="duotone" />, tintKey: 'calendar' },
  { id: 'tasks', label: 'To-Do Tasks', route: '/tasks', icon: <CheckSquare size={24} weight="duotone" />, tintKey: 'tasks' },
  { id: 'timetable', label: 'Timetable', route: '/timetable', icon: <CalendarCheck size={24} weight="duotone" />, tintKey: 'timetable' },
  { id: 'laundry', label: 'Laundry', route: '/laundry', icon: <TShirt size={24} weight="duotone" />, tintKey: 'laundry' },
  { id: 'drive', label: 'Drive & Docs', route: '/drive', icon: <HardDrive size={24} weight="duotone" />, tintKey: 'drive' },

  // Learn & Focus
  { id: 'projects', label: 'Projects', route: '/projects', icon: <RocketLaunch size={24} weight="duotone" />, tintKey: 'projects' },
  { id: 'focus', label: 'Focus Studio', route: '/focus', icon: <HourglassMedium size={24} weight="duotone" />, tintKey: 'focus' },
  { id: 'notes', label: 'Notes & Ideas', route: '/notes', icon: <NotePencil size={24} weight="duotone" />, tintKey: 'notes' },
  { id: 'journal', label: 'Daily Journal', route: '/journal', icon: <BookBookmark size={24} weight="duotone" />, tintKey: 'journal' },
  { id: 'decisions', label: 'Decisions', route: '/decisions', icon: <Scales size={24} weight="duotone" />, tintKey: 'decisions' },

  // Health & Fitness
  { id: 'gym', label: 'Gym', route: '/gym', icon: <Barbell size={24} weight="duotone" />, tintKey: 'gym' },
  { id: 'nutrition', label: 'Nutrition', route: '/nutrition', icon: <ForkKnife size={24} weight="duotone" />, tintKey: 'nutrition' },

  // Money & Finance
  { id: 'spending', label: 'Spending', route: '/spending', icon: <Wallet size={24} weight="duotone" />, tintKey: 'spending' },
  { id: 'shopping', label: 'Shopping Lists', route: '/shopping', icon: <ShoppingCart size={24} weight="duotone" />, tintKey: 'shopping' },
  { id: 'outings', label: 'Outing Splitter', route: '/outings', icon: <Receipt size={24} weight="duotone" />, tintKey: 'outing' },
  { id: 'trips', label: 'Trips & Packing', route: '/trips', icon: <SuitcaseRolling size={24} weight="duotone" />, tintKey: 'trips' },
  { id: 'circle', label: 'Inner Circle', route: '/circle', icon: <UsersThree size={24} weight="duotone" />, tintKey: 'circle' },

  // Security & System
  { id: 'history', label: 'Work History', route: '/history', icon: <ClockCounterClockwise size={24} weight="duotone" />, tintKey: 'history' },
  { id: 'settings', label: 'Settings', route: '/settings', icon: <Gear size={24} weight="duotone" />, tintKey: 'home' },
];

function getInterfaceHeaderMeta(pathname: string): { title: string; icon: React.ReactNode } {
  if (pathname === '/' || pathname === '') return { title: 'Home', icon: <House size={13} weight="fill" /> };
  if (pathname.startsWith('/gym/workout')) return { title: 'Live Workout', icon: <Barbell size={13} weight="fill" /> };
  if (pathname.startsWith('/gym/split')) return { title: 'Weekly Split', icon: <Barbell size={13} weight="fill" /> };
  if (pathname.startsWith('/gym/onboarding')) return { title: 'Gym Setup', icon: <Barbell size={13} weight="fill" /> };
  if (pathname.startsWith('/gym/history/')) return { title: 'Exercise History', icon: <ClockCounterClockwise size={13} weight="bold" /> };
  if (pathname.startsWith('/gym')) return { title: 'Gym', icon: <Barbell size={13} weight="fill" /> };
  if (pathname.startsWith('/nutrition')) return { title: 'Nutrition', icon: <ForkKnife size={13} weight="fill" /> };
  if (pathname.startsWith('/spending')) return { title: 'Spending', icon: <Wallet size={13} weight="fill" /> };
  if (pathname.startsWith('/shopping/') && pathname !== '/shopping') return { title: 'Shopping List', icon: <ShoppingCart size={13} weight="fill" /> };
  if (pathname.startsWith('/shopping')) return { title: 'Shopping', icon: <ShoppingCart size={13} weight="fill" /> };
  if (pathname.startsWith('/outings/') && pathname !== '/outings') return { title: 'Outing Detail', icon: <Receipt size={13} weight="fill" /> };
  if (pathname.startsWith('/outings')) return { title: 'Outings', icon: <Receipt size={13} weight="fill" /> };
  if (pathname.startsWith('/calendar')) return { title: 'Calendar', icon: <CalendarBlank size={13} weight="fill" /> };
  if (pathname.startsWith('/timetable')) return { title: 'Timetable', icon: <CalendarCheck size={13} weight="fill" /> };
  if (pathname.startsWith('/tasks')) return { title: 'Tasks', icon: <CheckSquare size={13} weight="fill" /> };
  if (pathname.startsWith('/laundry')) return { title: 'Laundry', icon: <TShirt size={13} weight="fill" /> };
  if (pathname.startsWith('/history')) return { title: 'Work History', icon: <ClockCounterClockwise size={13} weight="bold" /> };
  if (pathname.startsWith('/settings/appearance') || pathname.startsWith('/settings/interface-colors')) {
    return { title: 'Appearance', icon: <Palette size={13} weight="fill" /> };
  }
  if (pathname.startsWith('/settings')) return { title: 'Settings', icon: <Gear size={13} weight="fill" /> };
  if (pathname.startsWith('/notes')) return { title: 'Notes & Ideas', icon: <NotePencil size={13} weight="fill" /> };
  if (pathname.startsWith('/focus')) return { title: 'Focus Studio', icon: <HourglassMedium size={13} weight="fill" /> };
  if (pathname.startsWith('/journal')) return { title: 'Daily Journal', icon: <BookBookmark size={13} weight="fill" /> };
  if (pathname.startsWith('/circle')) return { title: 'Inner Circle', icon: <UsersThree size={13} weight="fill" /> };
  if (pathname.startsWith('/projects')) return { title: 'Projects', icon: <RocketLaunch size={13} weight="fill" /> };
  if (pathname.startsWith('/trips')) return { title: 'Trips & Packing', icon: <SuitcaseRolling size={13} weight="fill" /> };
  if (pathname.startsWith('/decisions')) return { title: 'Decisions', icon: <Scales size={13} weight="fill" /> };
  if (pathname.startsWith('/drive')) return { title: 'Drive & Docs', icon: <HardDrive size={13} weight="fill" /> };
  return { title: 'Home', icon: <House size={13} weight="fill" /> };
}

export default function Layout({
  children, refresh: refreshProp }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const userProfile = useUserProfile();
  const storeActions = useLifeDataActions();
  const refresh = refreshProp || storeActions.refresh;

  const [moreOpen, setMoreOpen] = useState(false);
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const [calendarPopupOpen, setCalendarPopupOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const [isSubInterfaceOpen, setIsSubInterfaceOpen] = useState(false);
  const [moreInstantExit, setMoreInstantExit] = useState(false);

  // Path Memory Edge-Swipe back gesture
  useEdgeSwipeBack(!moreOpen && !aiSheetOpen && !commandOpen && !isSubInterfaceOpen);

  // Sub-interface visibility tracking (hides bottom navigation bar during full-screen sheets / modals)
  useEffect(() => {
    let count = 0;
    const handleSubOpen = () => {
      count++;
      setIsSubInterfaceOpen(true);
    };
    const handleSubClose = () => {
      count = Math.max(0, count - 1);
      if (count === 0) setIsSubInterfaceOpen(false);
    };

    window.addEventListener('lifeos-subinterface-open', handleSubOpen);
    window.addEventListener('lifeos-subinterface-close', handleSubClose);
    return () => {
      window.removeEventListener('lifeos-subinterface-open', handleSubOpen);
      window.removeEventListener('lifeos-subinterface-close', handleSubClose);
    };
  }, []);

  useEffect(() => {
    const handleOpenAi = () => {
      setHasOpenedAi(true);
      setAiSheetOpen(true);
    };
    const handleOpenCommand = () => {
      setHasOpenedCommand(true);
      setCommandOpen(true);
    };
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        triggerHaptic('light');
        setMoreOpen(false);
        setHasOpenedCommand(true);
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('lifeos-open-ai', handleOpenAi);
    window.addEventListener('lifeos-open-command', handleOpenCommand);
    window.addEventListener('keydown', handleGlobalKey);
    return () => {
      window.removeEventListener('lifeos-open-ai', handleOpenAi);
      window.removeEventListener('lifeos-open-command', handleOpenCommand);
      window.removeEventListener('keydown', handleGlobalKey);
    };
  }, []);

  // Support lifeos://home?capture=1 widget & shortcut deep link
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('capture') === '1') {
      setMoreOpen(false);
      setHasOpenedCommand(true);
      setCommandOpen(true);
      navigate(location.pathname, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  // Initial notification permission sync is owned centrally by App.tsx / LifeDataSyncWorker

  // Reload & Refresh handler: syncs cloud data and cleanly refreshes the application
  const handleReload = async () => {
    if (isReloading) return;
    triggerHaptic('medium');
    setIsReloading(true);
    const minSpinPromise = new Promise((resolve) => setTimeout(resolve, 650));
    try {
      const refreshPromise = refresh ? refresh() : Promise.resolve();
      await Promise.all([
        Promise.race([refreshPromise, new Promise((resolve) => setTimeout(resolve, 800))]),
        minSpinPromise,
      ]);
      triggerHaptic('success');
    } catch (err) {
      console.warn('Refresh error:', err);
      await minSpinPromise;
      triggerHaptic('error');
    } finally {
      setTimeout(() => {
        window.location.reload();
      }, 100);
    }
  };

  const pathname = (location.pathname || '').toLowerCase();
  const isHomeRoute = pathname === '/' || pathname === '';
  const showUnifiedHeader =
    !pathname.startsWith('/ai') &&
    !pathname.startsWith('/chat') &&
    !pathname.startsWith('/share/');
  const headerMeta = useMemo(() => getInterfaceHeaderMeta(pathname), [pathname]);

  const handleHeaderBack = useCallback(() => {
    triggerHaptic('light');
    const backEvent = new CustomEvent('lifeos-header-back', { cancelable: true });
    const notCancelled = window.dispatchEvent(backEvent);
    if (notCancelled) {
      handleAppBack(navigate);
    }
  }, [navigate]);

  // Exact JioHotstar 4-slot layout: Home, Gym, Nutrition + far-right Profile/More avatar
  const activeTabKey = useMemo(() => {
    if (pathname === '/' || pathname === '') return 'home';
    if (pathname.startsWith('/gym')) return 'gym';
    if (pathname.startsWith('/nutrition')) return 'nutrition';
    return '';
  }, [pathname]);

  const navTabs: TabItem[] = useMemo(() => [
    {
      key: 'home',
      label: 'Home',
      route: '/',
      icon: <House size={22} weight="regular" />,
      activeIcon: <House size={22} weight="fill" />,
      tint: '#93C5FD',
    },
    {
      key: 'gym',
      label: 'Gym',
      route: '/gym',
      icon: <Barbell size={22} weight="regular" />,
      activeIcon: <Barbell size={22} weight="fill" />,
      tint: '#FFA94D',
    },
    {
      key: 'nutrition',
      label: 'Nutrition',
      route: '/nutrition',
      icon: <ForkKnife size={22} weight="regular" />,
      activeIcon: <ForkKnife size={22} weight="fill" />,
      tint: '#4ADE80',
    },
  ], []);

  const handleOpenCommand = useCallback(() => {
    triggerHaptic('light');
    setMoreOpen(false);
    setHasOpenedCommand(true);
    setCommandOpen(true);
  }, []);

  const handleTabChange = useCallback((key: string) => {
    if (key === 'home') {
      if (pathname === '/' || pathname === '') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate('/');
      }
    } else if (key === 'gym') {
      prefetchRoute('/gym');
      navigate('/gym');
    } else if (key === 'nutrition') {
      prefetchRoute('/nutrition');
      navigate('/nutrition');
    }
  }, [pathname, navigate]);

  // Mount-on-first-open trackers updated inline in handlers to avoid double-render passes
  const [hasOpenedMore, setHasOpenedMore] = useState(false);
  const [hasOpenedCalendar, setHasOpenedCalendar] = useState(false);
  const [hasOpenedAi, setHasOpenedAi] = useState(false);
  const [hasOpenedCommand, setHasOpenedCommand] = useState(false);

  const handleCloseCommand = useCallback(() => setCommandOpen(false), []);

  const handleOpenMore = useCallback(() => {
    triggerHaptic('light');
    setMoreInstantExit(false);
    setHasOpenedMore(true);
    setMoreOpen(true);
  }, []);

  const handleCloseMore = useCallback(() => {
    setMoreOpen(false);
  }, []);

  const handleSelectHubItem = useCallback((item: HubItem) => {
    const match = ALL_HUB_ITEMS.find((i) => i.id === item.id);
    setMoreInstantExit(true);
    setMoreOpen(false);
    if (match) {
      prefetchRoute(match.route);
      navigate(match.route);
    }
  }, [navigate]);

  const handleOpenCalendar = useCallback(() => {
    triggerHaptic('light');
    setHasOpenedCalendar(true);
    setCalendarPopupOpen(true);
  }, []);

  const handleCloseCalendar = useCallback(() => setCalendarPopupOpen(false), []);
  const handleCloseAi = useCallback(() => setAiSheetOpen(false), []);

  const mainRef = useRef<HTMLElement>(null);

  // Bidirectional symmetric card scroll reveal across all interfaces
  useEffect(() => {
    return attachScrollReveal(mainRef.current);
  }, []);

  useEffect(() => {
    refreshScrollReveal();
  }, [pathname]);

  // Hide nav on sub-routes that manage their own full-screen flow
  const isSubRoute = useMemo(() => {
    return (
      pathname.startsWith('/gym/workout') ||
      pathname.startsWith('/ai') ||
      pathname.startsWith('/chat') ||
      (pathname.startsWith('/shopping/') && pathname !== '/shopping')
    );
  }, [pathname]);

  return (
    <div className="relative min-h-screen bg-black text-white selection:bg-white/20 font-sans">
      {/* ── Ambient Light (Top 45vh Module Glow) ── */}
      <AmbientLight />

      {/* ── Unified Floating Capsule Header across all interfaces (Home & Sub-Interfaces) ── */}
      {showUnifiedHeader && (
        <CapsuleHeader
          title={headerMeta.title}
          icon={headerMeta.icon}
          onCenterClick={
            isHomeRoute
              ? () => {
                triggerHaptic('light');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
              : undefined
          }
          leading={
            isHomeRoute ? (
              <button
                type="button"
                onClick={handleOpenCommand}
                className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center glass-tile text-white/85 hover:text-white cursor-pointer select-none shadow-sm active:scale-90 transition-transform shrink-0 touch-manipulation"
                title="Search & Quick Capture"
                aria-label="Search & Quick Capture"
              >
                <MagnifyingGlass size={17} weight="bold" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleHeaderBack}
                className="w-9 h-9 rounded-full glass-tile flex items-center justify-center text-white/85 hover:text-white active:scale-90 transition-transform cursor-pointer touch-manipulation shrink-0"
                aria-label="Back"
                title="Back"
              >
                <CaretLeft size={18} weight="bold" />
              </button>
            )
          }
          trailing={
            isHomeRoute ? (
              <>
                <button
                  type="button"
                  onClick={handleOpenCalendar}
                  className="w-9 h-9 rounded-full glass-tile flex items-center justify-center active:scale-90 transition-transform cursor-pointer touch-manipulation shrink-0"
                  style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                  title="Calendar & Timeline"
                  aria-label="Calendar & Timeline"
                >
                  <CalendarBlank size={17} weight="duotone" />
                </button>

                <button
                  type="button"
                  onClick={handleReload}
                  disabled={isReloading}
                  className="w-9 h-9 rounded-full glass-tile flex items-center justify-center active:scale-90 transition-transform cursor-pointer touch-manipulation disabled:opacity-50 shrink-0"
                  style={{
                    color: isReloading
                      ? 'var(--app-accent-text, #93C5FD)'
                      : 'rgba(255, 255, 255, 0.85)',
                  }}
                  title="Sync & Reload"
                  aria-label="Sync & Reload"
                >
                  <motion.div
                    animate={isReloading ? { rotate: 360 } : { rotate: 0 }}
                    transition={
                      isReloading
                        ? { repeat: Infinity, duration: 0.8, ease: 'linear' }
                        : { duration: 0.25, ease: 'easeOut' }
                    }
                    className="flex items-center justify-center pointer-events-none"
                  >
                    <ArrowClockwise size={16} weight="bold" />
                  </motion.div>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleReload}
                disabled={isReloading}
                className="w-9 h-9 rounded-full glass-tile flex items-center justify-center active:scale-90 transition-transform cursor-pointer touch-manipulation disabled:opacity-50 shrink-0"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                title="Sync & Reload"
                aria-label="Sync & Reload"
              >
                <motion.div
                  animate={isReloading ? { rotate: 360 } : { rotate: 0 }}
                  transition={
                    isReloading
                      ? { repeat: Infinity, duration: 0.8, ease: 'linear' }
                      : { duration: 0.25, ease: 'easeOut' }
                  }
                  className="flex items-center justify-center pointer-events-none"
                >
                  <ArrowClockwise size={17} weight="bold" />
                </motion.div>
              </button>
            )
          }
        />
      )}

      {/* ── Main Content Area ── */}
      <main
        ref={mainRef}
        className="relative w-full"
      >
        <div
          className={`w-full max-w-lg mx-auto ${isSubRoute ? 'pt-1' : 'pt-1.5'}`}
          style={{
            paddingLeft: isSubRoute ? 'var(--safe-left)' : 'max(var(--safe-left), 14px)',
            paddingRight: isSubRoute ? 'var(--safe-right)' : 'max(var(--safe-right), 14px)',
          }}
        >

          {children}
          {!isSubRoute && !isSubInterfaceOpen && (
            <div
              className="w-full shrink-0 select-none pointer-events-none"
              style={{
                height: 'var(--dock-clearance)',
              }}
              aria-hidden="true"
            />
          )}
        </div>
      </main>

      {/* ── Floating "Ask" Luna AI Pill with Luminous Animated Gradient Rim ── */}
      {!isSubRoute && !isSubInterfaceOpen && (
        <div
          className="jh-ask-ring fixed z-40"
          style={{
            bottom: 'calc(var(--dock-height) + var(--safe-bottom) + 18px)',
            right: 'max(calc((100vw - 512px) / 2 + 14px), var(--safe-right), 14px)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('ai');
              if (pathname === '/ai' || pathname === '/chat') {
                navigate('/');
              } else {
                navigate('/ai');
              }
            }}
            onMouseEnter={() => prefetchRoute('/ai')}
            onPointerDown={() => prefetchRoute('/ai')}
            aria-label="Ask Luna AI"
            title="Ask Luna AI"
            className="jh-ask-pill h-[36px] px-3.5 rounded-full flex items-center gap-1.5 text-white text-[13px] font-semibold tracking-[-0.01em] cursor-pointer select-none active:scale-95 transition-transform duration-150 touch-manipulation antialiased"
          >
            <span className="flex items-center justify-center shrink-0 text-[#93C5FD]">
              <LunaComicBubbleIcon size={17} />
            </span>
            <span className="leading-none">Ask</span>
          </button>
        </div>
      )}

      {/* ── JioHotstar-Style Full-Width Docked Navigation Bar (unmounts while Sheet / Modal sub-interfaces are open) ── */}
      {!isSubRoute && !isSubInterfaceOpen && (
        <div className="fixed bottom-0 inset-x-0 z-40 pointer-events-none">
          <TabBar
            items={navTabs}
            activeKey={activeTabKey}
            onChange={handleTabChange}
            onProfileClick={handleOpenMore}
            isProfileActive={moreOpen}
            profilePhotoURL={userProfile.photoURL}
            profileInitial={userProfile.displayName ? userProfile.displayName[0].toUpperCase() : 'U'}
          />
        </div>
      )}

      {/* ── More Interfaces Hub Sheet (isolated from AppData subscription) ── */}
      {hasOpenedMore && (
        <MoreHubSheet
          isOpen={moreOpen}
          onClose={handleCloseMore}
          items={ALL_HUB_ITEMS}
          onSelect={handleSelectHubItem}
          instantExit={moreInstantExit}
        />
      )}

      {/* ── Isolated Popup Data Bridge (never subscribes Layout chrome to full AppData) ── */}
      {(hasOpenedCalendar || hasOpenedAi) && (
        <LayoutPopupBridge
          calendarOpen={calendarPopupOpen}
          hasOpenedCalendar={hasOpenedCalendar}
          onCloseCalendar={handleCloseCalendar}
          aiOpen={aiSheetOpen}
          hasOpenedAi={hasOpenedAi}
          onCloseAi={handleCloseAi}
        />
      )}

      {/* ── Lazy Unified Command Search & Quick Capture (0 idle subscription cost) ── */}
      {hasOpenedCommand && (
        <Suspense fallback={null}>
          <GlobalCommandModal
            isOpen={commandOpen}
            onClose={handleCloseCommand}
            routes={ALL_HUB_ITEMS}
          />
        </Suspense>
      )}
    </div>
  );
}
