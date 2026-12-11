import { clearAllOutingsData } from './features/outings/storage/outingsIdb';
import { clearUserProfileCache } from './utils/userProfileCache';
import React, { useEffect, useState, useMemo, useCallback, startTransition, Suspense, lazy } from 'react';
import { useRoutes, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { App as CapApp } from '@capacitor/app';
import { useTheme } from './hooks/useTheme';
import { usePerformanceBudget } from './hooks/usePerformanceBudget';
import Layout from './components/Layout';
import Home from './pages/Home';
import Gym from './pages/Gym';
import Nutrition from './pages/Nutrition';
import Tasks from './pages/Tasks';
import PageLoadingFallback from './components/common/PageLoadingFallback';
import DomainRouteAdapter from './components/common/DomainRouteAdapter';
import LifeDataSyncWorker from './components/common/LifeDataSyncWorker';
import { LifeDataStore, LifeDataStoreContext } from './context/lifeDataStore';
import { scheduleIdleRoutePrefetch } from './utils/routePrefetch';
import { refreshScrollReveal } from './utils/scrollReveal';

function RevealRouteEffect({ path }: { path: string }) {
  useEffect(() => {
    refreshScrollReveal();
  }, [path]);
  return null;
}

// Primary TabBar routes (Home, Gym, Nutrition, Tasks) render eagerly for 0ms tab switches;
// Secondary interfaces code-split & warm-up immediately in background idle windows.
const OutingsRouteScope = lazy(() => import('./features/outings/components/OutingsRouteScope'));
const GymWorkout = lazy(() => import('./pages/GymWorkout'));
const GymSplit = lazy(() => import('./pages/GymSplit'));
const GymExerciseHistory = lazy(() => import('./pages/GymExerciseHistory'));
const GymOnboarding = lazy(() => import('./pages/GymOnboarding'));
const Spending = lazy(() => import('./pages/Spending'));
const ShoppingLists = lazy(() => import('./pages/ShoppingLists'));
const ShoppingListDetail = lazy(() => import('./pages/ShoppingListDetail'));
const Timetable = lazy(() => import('./pages/Timetable'));
const Laundry = lazy(() => import('./pages/Laundry'));
const WorkHistory = lazy(() => import('./pages/WorkHistory'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const DownloadPage = lazy(() => import('./pages/DownloadPage'));
const Auth = lazy(() => import('./pages/Auth'));
const DevShapes = lazy(() => import('./pages/DevShapes'));
const OutingsListPage = lazy(() => import('./features/outings/pages/OutingsListPage'));
const OutingDetailPage = lazy(() => import('./features/outings/pages/OutingDetailPage'));
const ThemeSettings = lazy(() => import('./pages/ThemeSettings'));
const Notes = lazy(() => import('./pages/Notes'));
const Drive = lazy(() => import('./pages/Drive'));
const PublicShareView = lazy(() => import('./pages/PublicShareView'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const LunaChatPage = lazy(() => import('./pages/LunaChatPage'));
const Focus = lazy(() => import('./pages/Focus'));
const Journal = lazy(() => import('./pages/Journal'));
const Circle = lazy(() => import('./pages/Circle'));
const Projects = lazy(() => import('./pages/Projects'));
const Trips = lazy(() => import('./pages/Trips'));
const Decisions = lazy(() => import('./pages/Decisions'));
const KitPreview = lazy(() => import('./ui/kit/KitPreview'));

import { detectSquircleSupport } from './utils/squircleDetect';
import { auth } from './firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { ErrorBoundary, RouteErrorBoundary } from './components/ErrorBoundary';
import AppLockOverlay from './components/security/AppLockOverlay';
import NetworkStatusModal from './components/NetworkStatusModal';
const InAppUpdateModal = lazy(() => import('./components/InAppUpdateModal'));
import { DayThemeProvider } from './theme/DayThemeProvider';
import { ThemeProvider } from './theme/ThemeContext';
import { M3FeedbackProvider } from './components/m3/M3FeedbackContext';
const DevPaletteBoard = import.meta.env.DEV ? lazy(() => import('./components/dev/PaletteBoard')) : null;
const DevShapeBoard = import.meta.env.DEV ? lazy(() => import('./components/dev/ShapeBoard')) : null;
import { subscribeToLockState, isAppLocked } from './utils/security';
import { recordNavigation, handleAppBack } from './utils/backNavigation';

const MainContent = React.memo(function MainContent({
  onSignOut,
}: {
  onSignOut?: () => Promise<void> | void;
}) {
  const location = useLocation();
  const navigate = useNavigate();

  // Direct Interface Deep Linking on Notification Taps
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const notifListenerPromise = LocalNotifications.addListener(
      'localNotificationActionPerformed',
      (action) => {
        const route = action?.notification?.extra?.route;
        if (route && typeof route === 'string') {
          startTransition(() => {
            navigate(route);
          });
        }
      }
    );

    return () => {
      notifListenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [navigate]);

  // Non-blocking scroll reset post-paint (instant zero-transition route switch)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const routeElements = useRoutes([
    { path: '/', element: <RouteErrorBoundary routeName="Home"><DomainRouteAdapter render={({ data, refresh, updateData }) => <Home data={data} refresh={refresh} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/gym', element: <RouteErrorBoundary routeName="Gym"><DomainRouteAdapter domains={['workoutPlans', 'workoutLogs', 'settings', 'profile']} render={({ data, updateData }) => <Gym data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/gym/onboarding', element: <RouteErrorBoundary routeName="Gym Onboarding"><DomainRouteAdapter domains={['profile', 'workoutPlans', 'settings']} render={({ data, updateData }) => <GymOnboarding data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/gym/workout', element: <RouteErrorBoundary routeName="Workout"><DomainRouteAdapter domains={['workoutPlans', 'workoutLogs', 'profile', 'settings']} render={({ data, updateData }) => <GymWorkout data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/gym/split', element: <RouteErrorBoundary routeName="Gym Split"><DomainRouteAdapter domains={['workoutPlans', 'settings']} render={({ data, updateData }) => <GymSplit data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/gym/history/:exerciseName', element: <RouteErrorBoundary routeName="Exercise History"><DomainRouteAdapter domains={['workoutLogs', 'workoutPlans']} render={({ data }) => <GymExerciseHistory data={data} />} /></RouteErrorBoundary> },
    { path: '/nutrition', element: <RouteErrorBoundary routeName="Nutrition"><DomainRouteAdapter domains={['nutritionLogs', 'workoutLogs', 'workoutPlans', 'profile', 'messPreference', 'menuMonths', 'settings']} render={({ data, updateData }) => <Nutrition data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/spending', element: <RouteErrorBoundary routeName="Spending"><DomainRouteAdapter domains={['expenses', 'moneyLent', 'recurringBills', 'settings', 'profile']} render={({ data, updateData }) => <Spending data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/shopping', element: <RouteErrorBoundary routeName="Shopping Lists"><DomainRouteAdapter domains={['shoppingLists', 'settings']} render={({ data, updateData }) => <ShoppingLists data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/shopping/:listId', element: <RouteErrorBoundary routeName="Shopping List Detail"><DomainRouteAdapter domains={['shoppingLists', 'settings']} render={({ data, updateData }) => <ShoppingListDetail data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/outings', element: <RouteErrorBoundary routeName="Outing Expenses"><OutingsRouteScope><OutingsListPage /></OutingsRouteScope></RouteErrorBoundary> },
    { path: '/outings/:id', element: <RouteErrorBoundary routeName="Outing Detail"><OutingsRouteScope><OutingDetailPage /></OutingsRouteScope></RouteErrorBoundary> },
    { path: '/outings/:id/add', element: <RouteErrorBoundary routeName="Add Outing Expense"><OutingsRouteScope><OutingDetailPage /></OutingsRouteScope></RouteErrorBoundary> },
    { path: '/outings/:id/expense/:expenseId', element: <RouteErrorBoundary routeName="Edit Outing Expense"><OutingsRouteScope><OutingDetailPage /></OutingsRouteScope></RouteErrorBoundary> },
    { path: '/outings/:id/settle', element: <RouteErrorBoundary routeName="Settle Outing"><OutingsRouteScope><OutingDetailPage /></OutingsRouteScope></RouteErrorBoundary> },
    { path: '/calendar', element: <RouteErrorBoundary routeName="Calendar"><DomainRouteAdapter domains={['calendarEvents', 'tasks', 'timetable', 'settings']} render={({ data, updateData }) => <CalendarPage data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/ai', element: <RouteErrorBoundary routeName="Luna AI"><DomainRouteAdapter render={({ data, updateData }) => <LunaChatPage data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/chat', element: <RouteErrorBoundary routeName="Luna AI"><DomainRouteAdapter render={({ data, updateData }) => <LunaChatPage data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/timetable', element: <RouteErrorBoundary routeName="Timetable"><DomainRouteAdapter domains={['timetable', 'settings']} render={({ data, updateData }) => <Timetable data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/tasks', element: <RouteErrorBoundary routeName="Tasks"><DomainRouteAdapter domains={['tasks', 'settings']} render={({ data, updateData }) => <Tasks data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/laundry', element: <RouteErrorBoundary routeName="Laundry"><DomainRouteAdapter domains={['laundryBatches', 'settings']} render={({ data, updateData }) => <Laundry data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/history', element: <RouteErrorBoundary routeName="History"><DomainRouteAdapter render={({ data, updateData }) => <WorkHistory data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/settings', element: <RouteErrorBoundary routeName="Settings"><DomainRouteAdapter render={({ data, updateData, refresh, resetAllData }) => <SettingsPage data={data} updateData={updateData} refresh={refresh} resetAllData={resetAllData} onSignOut={onSignOut} />} /></RouteErrorBoundary> },
    { path: '/settings/appearance', element: <RouteErrorBoundary routeName="Appearance & Theme"><ThemeSettings /></RouteErrorBoundary> },
    { path: '/settings/interface-colors', element: <RouteErrorBoundary routeName="Appearance & Theme"><ThemeSettings /></RouteErrorBoundary> },
    { path: '/notes', element: <RouteErrorBoundary routeName="Notes & Ideas"><DomainRouteAdapter domains={['notes', 'settings']} render={({ data, updateData }) => <Notes data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/notes/:id', element: <RouteErrorBoundary routeName="Notes & Ideas Editor"><DomainRouteAdapter domains={['notes', 'settings']} render={({ data, updateData }) => <Notes data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/focus', element: <RouteErrorBoundary routeName="Focus Studio"><DomainRouteAdapter domains={['studySessions', 'tasks', 'projects', 'timetable', 'settings']} render={({ data, updateData }) => <Focus data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/journal', element: <RouteErrorBoundary routeName="Daily Journal"><DomainRouteAdapter domains={['journalEntries', 'reviews', 'settings']} render={({ data, updateData }) => <Journal data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/circle', element: <RouteErrorBoundary routeName="Inner Circle"><DomainRouteAdapter domains={['circleContacts', 'settings']} render={({ data, updateData }) => <Circle data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/projects', element: <RouteErrorBoundary routeName="Projects"><DomainRouteAdapter domains={['projects', 'tasks', 'settings']} render={({ data, updateData }) => <Projects data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/trips', element: <RouteErrorBoundary routeName="Trips & Packing"><OutingsRouteScope><DomainRouteAdapter domains={['trips', 'settings']} render={({ data, updateData }) => <Trips data={data} updateData={updateData} />} /></OutingsRouteScope></RouteErrorBoundary> },
    { path: '/decisions', element: <RouteErrorBoundary routeName="Decisions"><DomainRouteAdapter domains={['decisions', 'calendarEvents', 'settings']} render={({ data, updateData }) => <Decisions data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/drive', element: <RouteErrorBoundary routeName="Drive & Docs"><DomainRouteAdapter domains={['driveFolders', 'driveFiles', 'driveStorage', 'settings']} render={({ data, updateData }) => <Drive data={data} updateData={updateData} />} /></RouteErrorBoundary> },
    { path: '/share/:shareId', element: <RouteErrorBoundary routeName="Shared Document"><PublicShareView /></RouteErrorBoundary> },
    { path: '/kit', element: <RouteErrorBoundary routeName="UI Kit Preview"><Suspense fallback={<PageLoadingFallback />}><KitPreview /></Suspense></RouteErrorBoundary> },
    { path: '/dev/shapes', element: <RouteErrorBoundary routeName="Squircle Shapes Board"><DevShapes /></RouteErrorBoundary> },
    ...(import.meta.env.DEV && DevPaletteBoard ? [{
      path: '/dev/palette',
      element: (
        <RouteErrorBoundary routeName="Palette Board">
          <Suspense fallback={<div className="p-8 text-center text-secondary">Loading Palette Board...</div>}>
            <DevPaletteBoard />
          </Suspense>
        </RouteErrorBoundary>
      )
    }] : []),
    ...(import.meta.env.DEV && DevShapeBoard ? [
      {
        path: '/dev-shapes',
        element: (
          <RouteErrorBoundary routeName="Shape Board">
            <Suspense fallback={<div className="p-8 text-center text-secondary">Loading Shape Board...</div>}>
              <DevShapeBoard />
            </Suspense>
          </RouteErrorBoundary>
        )
      }
    ] : []),
    { path: '*', element: <RouteErrorBoundary routeName="Home"><DomainRouteAdapter render={({ data, refresh, updateData }) => <Home data={data} refresh={refresh} updateData={updateData} />} /></RouteErrorBoundary> },
  ]);

  return (
    <div className="w-full flex-1 flex flex-col min-h-full">
      <Suspense fallback={<PageLoadingFallback />}>
        {routeElements}
        <RevealRouteEffect path={location.pathname} />
      </Suspense>
    </div>
  );
});

function App() {
  const { transitionMode, setTransitionMode } = useTheme();
  const budget = usePerformanceBudget();
  
  // Instantly hydrate cached user from localStorage for zero startup delay
  const [user, setUser] = useState<User | null>(() => {
    try {
      const cached = localStorage.getItem('lifeos_cached_auth_user');
      return cached ? (JSON.parse(cached) as User) : null;
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(() => {
    try {
      return !localStorage.getItem('lifeos_cached_auth_user');
    } catch {
      return true;
    }
  });

  const handleSignOut = useCallback(async () => {
    try {
      localStorage.removeItem('lifeos_cached_auth_user');
      localStorage.removeItem('lifeos_cached_app_data');
      localStorage.removeItem('lifeos_active_outings_uid');
      localStorage.removeItem('lifeos_mock_auth');
      (window as any).__LIFEOS_MOCK_AUTH__ = false;
      setUser(null);
      clearUserProfileCache();
      await clearAllOutingsData().catch(() => {});

      if (Capacitor.isNativePlatform()) {
        try {
          await GoogleAuth.initialize({
            clientId: '527411007566-7gburgck4bkde6pevhn6in759lmr0cg2.apps.googleusercontent.com',
            scopes: ['profile', 'email'],
            grantOfflineAccess: false,
          });
          await Promise.race([
            GoogleAuth.signOut(),
            new Promise((res) => setTimeout(res, 1000)),
          ]);
        } catch (e) {
          console.warn('Native GoogleAuth signout:', e);
        }
      }
      await signOut(auth).catch(() => {});
    } catch (err) {
      console.error('Sign out error:', err);
    } finally {
      setUser(null);
      clearUserProfileCache();
    }
  }, []);

  useEffect(() => {
    const onGlobalSignOut = () => {
      handleSignOut();
    };
    window.addEventListener('lifeos-sign-out', onGlobalSignOut);
    return () => window.removeEventListener('lifeos-sign-out', onGlobalSignOut);
  }, [handleSignOut]);

  useEffect(() => {
    // 5-second timeout safety: never gate render on hanging network auth
    const timer = setTimeout(() => {
      setAuthLoading(false);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      clearTimeout(timer);
      if (currentUser) {
        setUser(currentUser);
        setAuthLoading(false);
        try {
          localStorage.setItem('lifeos_cached_auth_user', JSON.stringify({
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
          }));
        } catch {
          // quota exceeded
        }
      } else {
        if (((window as any).__LIFEOS_MOCK_AUTH__ || localStorage.getItem('lifeos_mock_auth') === 'true') && localStorage.getItem('lifeos_cached_auth_user')) {
          setAuthLoading(false);
          return;
        }
        setUser(null);
        setAuthLoading(false);
        try {
          localStorage.removeItem('lifeos_cached_auth_user');
          localStorage.removeItem('lifeos_mock_auth');
        } catch {
          // quota exceeded
        }
      }
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  const lifeDataStore = useMemo(() => new LifeDataStore(), []);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    recordNavigation(location.pathname);
  }, [location.pathname]);

  // Idle background warm-up for secondary route chunks so transitions fire with 0ms chunk wait
  useEffect(() => {
    return scheduleIdleRoutePrefetch();
  }, []);

  // Hardware / System Back Button: LIFO overlays -> Speed dial -> Sequential Path Memory -> Root Double-Tap Exit
  useEffect(() => {
    let backListener: any;
    const registerBackButton = async () => {
      try {
        backListener = await CapApp.addListener('backButton', () => {
          handleAppBack(navigate);
        });
      } catch {
        // Safe fallback on desktop browsers where Capacitor App plugin is idle
      }
    };
    registerBackButton();

    return () => {
      if (backListener) {
        backListener.remove();
      }
    };
  }, [navigate]);

  // Deep linking for widget tap targets: lifeos://tasks, lifeos://study, lifeos://progress
  useEffect(() => {
    let urlListener: any;
    const registerUrlListener = async () => {
      try {
        urlListener = await CapApp.addListener('appUrlOpen', (event) => {
          if (event?.url) {
            const raw = event.url.replace(/^lifeos:\/\//i, '').trim();
            const cleanWithLeadingSlashCleared = raw.startsWith('/') ? raw.slice(1) : raw;
            const [pathPart, queryPart] = cleanWithLeadingSlashCleared.split('?');
            const clean = (pathPart || '').toLowerCase();
            const suffix = queryPart ? `?${queryPart}` : '';
            startTransition(() => {
              if (clean.startsWith('notes')) {
                navigate(`/notes${suffix}`);
              } else if (clean.startsWith('gym/workout')) {
                navigate(`/gym/workout${suffix}`);
              } else if (clean.startsWith('gym')) {
                navigate(`/gym${suffix}`);
              } else if (clean.startsWith('tasks')) {
                navigate(`/tasks${suffix}`);
              } else if (clean.startsWith('shopping')) {
                navigate(`/shopping${suffix}`);
              } else if (clean.startsWith('spending') || clean.startsWith('spend')) {
                navigate(`/spending${suffix}`);
              } else if (clean.startsWith('study') || clean.startsWith('focus')) {
                navigate(`/focus${suffix}`);
              } else if (clean === 'home' || clean === '' || clean === 'progress') {
                navigate(`/${suffix}`);
              } else {
                navigate(`/${clean}${suffix}`);
              }
            });
          }
        });
      } catch {}
    };
    registerUrlListener();

    return () => {
      if (urlListener) {
        urlListener.remove();
      }
    };
  }, [navigate]);

  // Immediate compositor wakeup helper: forces Android WebView & Chromium to repaint on wake without resize storms
  const triggerCompositorWakeup = useCallback(() => {
    requestAnimationFrame(() => {
      if (document.body) {
        document.body.style.transform = 'translateZ(0)';
        requestAnimationFrame(() => {
          document.body.style.transform = '';
        });
      }
    });
  }, []);

  const [isLocked, setIsLocked] = useState(() => isAppLocked());

  useEffect(() => {
    return subscribeToLockState(setIsLocked);
  }, []);

  if (location.pathname.toLowerCase().startsWith('/share/')) {
    return (
      <ThemeProvider>
        <DayThemeProvider>
          <Suspense fallback={<PageLoadingFallback />}>
            <PublicShareView />
          </Suspense>
        </DayThemeProvider>
      </ThemeProvider>
    );
  }

  if (location.pathname.toLowerCase().startsWith('/download')) {
    return (
      <ThemeProvider>
        <DayThemeProvider>
          <Suspense fallback={<PageLoadingFallback />}>
            <DownloadPage />
          </Suspense>
        </DayThemeProvider>
      </ThemeProvider>
    );
  }

  if (authLoading && !user) {
    return (
      <ThemeProvider>
        <DayThemeProvider>
          <PageLoadingFallback />
        </DayThemeProvider>
      </ThemeProvider>
    );
  }

  if (!user) {
    return (
      <ThemeProvider>
        <DayThemeProvider>
          <NetworkStatusModal />
          <Suspense fallback={<PageLoadingFallback />}>
            <Auth />
          </Suspense>
        </DayThemeProvider>
      </ThemeProvider>
    );
  }

  return (
    <MotionConfig reducedMotion={budget.motionMode}>
      <LifeDataStoreContext.Provider value={lifeDataStore}>
        <LifeDataSyncWorker user={user} store={lifeDataStore} onForegroundWakeup={triggerCompositorWakeup} />
        <ThemeProvider>
          <DayThemeProvider>
            <M3FeedbackProvider>
              <NetworkStatusModal />
              <AppLockOverlay />
              <Suspense fallback={null}>
                <InAppUpdateModal />
              </Suspense>
              <div
                className="w-full min-h-screen bg-black"
                style={{
                  opacity: isLocked ? 0.2 : 1,
                  pointerEvents: isLocked ? 'none' : 'auto',
                }}
              >
                <Layout>
                  <ErrorBoundary>
                    <MainContent onSignOut={handleSignOut} />
                  </ErrorBoundary>
                </Layout>
              </div>
            </M3FeedbackProvider>
          </DayThemeProvider>
        </ThemeProvider>
      </LifeDataStoreContext.Provider>
    </MotionConfig>
  );
}

export default App;
