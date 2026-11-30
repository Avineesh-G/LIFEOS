import { useEffect, useRef } from 'react';
import type { User } from 'firebase/auth';
import { App as CapApp } from '@capacitor/app';
import { useData } from '../../hooks/useData';
import { DEFAULT_DATA } from '../../db';
import type { LifeDataStore } from '../../context/lifeDataStore';
import { scheduleWidgetSync } from '../../utils/widgetBridge';
import { checkNotificationPermission, requestAndSyncNotifications, syncAllNotifications } from '../../utils/notifications';
import { handleAppBackgrounded, handleAppForegrounded } from '../../utils/security';

// ── Section 1: Isolated Firestore & Background Sync Worker ──────────────────
/**
 * Hosts useData(user) in an isolated leaf node so Firestore snapshots and optimistic writes
 * push into LifeDataStore without re-rendering the root App shell, Layout, or TabBar.
 */
export function LifeDataSyncWorker({
  user,
  store,
  onForegroundWakeup,
}: {
  user: User | null;
  store: LifeDataStore;
  onForegroundWakeup?: () => void;
}) {
  const { data, updateData, refresh, resetAllData } = useData(user);
  const safeData = data || DEFAULT_DATA;
  const latestDataRef = useRef(safeData);
  latestDataRef.current = safeData;

  // Bind stable mutation actions onto the store before pushing snapshot
  store.setActions({ updateData, refresh, resetAllData });

  useEffect(() => {
    store.setActions({ updateData, refresh, resetAllData });
  }, [store, updateData, refresh, resetAllData]);

  useEffect(() => {
    store.setSnapshot(safeData);
  }, [store, safeData]);

  // Foreground resume & notification sync (isolated from UI shell tree)
  useEffect(() => {
    let stateListener: any;
    const onForeground = () => {
      handleAppForegrounded();
      onForegroundWakeup?.();
      const current = latestDataRef.current;
      if (current) {
        scheduleWidgetSync(current, 500);
        syncAllNotifications(current).catch(() => {});
      }
    };

    const registerStateListener = async () => {
      try {
        stateListener = await CapApp.addListener('appStateChange', (state) => {
          if (!state.isActive) {
            handleAppBackgrounded();
          } else {
            onForeground();
          }
        });
      } catch {}
    };
    registerStateListener();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleAppBackgrounded();
      } else {
        onForeground();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (stateListener) {
        stateListener.remove();
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [onForegroundWakeup]);

  // Deferred notification permission & sync per user session
  useEffect(() => {
    if (!user) return;
    let cleanupTimer: (() => void) | undefined;
    checkNotificationPermission().then((granted) => {
      if (!granted) {
        const t = setTimeout(() => {
          requestAndSyncNotifications(latestDataRef.current, updateData);
        }, 2000);
        cleanupTimer = () => clearTimeout(t);
      } else {
        const t = setTimeout(() => {
          if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
            (window as any).requestIdleCallback(
              () => {
                syncAllNotifications(latestDataRef.current).catch(() => {});
              },
              { timeout: 4000 }
            );
          } else {
            syncAllNotifications(latestDataRef.current).catch(() => {});
          }
        }, 2500);
        cleanupTimer = () => clearTimeout(t);
      }
    });
    return () => {
      cleanupTimer?.();
    };
  }, [user?.uid, updateData]);

  return null;
}

export default LifeDataSyncWorker;

