import { useEffect, useState, useCallback, useRef } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { getData, saveData, sanitizePartialData, migrateAppData, clearAllData, DEFAULT_DATA } from '../db';
import type { AppData } from '../types';
import { User } from 'firebase/auth';
import { scheduleWidgetSync } from '../utils/widgetBridge';
import { Preferences } from '@capacitor/preferences';
import { clearAllReceiptBlobs, clearAllOutingsData } from '../features/outings/storage/outingsIdb';
import { getIdbItem, setIdbItem } from '../utils/idbStorage';
import { getNativeDbItem, setNativeDbItem, removeNativeDbItem, clearNativeDbPrefix } from '../utils/nativeDatabase';
import { getPerformanceBudget } from '../utils/performanceEngine';
import { registerPlugin, Capacitor } from '@capacitor/core';

const SyncManager = registerPlugin<any>('SyncManager');

const CACHE_KEY_PREFIX = 'lifeos_cache_';
const DOM_CACHE_PREFIX = 'lifeos_dom_';
const DOM_META_PREFIX = 'lifeos_dom_meta_';

async function persistPartitionedDomains(
  uid: string,
  payload: AppData,
  dirtyKeys: string[]
): Promise<void> {
  const keysToPersist =
    dirtyKeys.length === 0 || dirtyKeys.includes('__ALL__')
      ? Object.keys(payload).filter((k) => k !== '_ownerUid')
      : dirtyKeys.filter((k) => k !== '_ownerUid');

  if (keysToPersist.length === 0) return;

  const isNative = Capacitor.isNativePlatform();
  for (const domainKey of keysToPersist) {
    const val = (payload as unknown as Record<string, unknown>)[domainKey];
    const storageKey = `${DOM_CACHE_PREFIX}${uid}_${domainKey}`;
    if (isNative) {
      const saved = await setNativeDbItem(storageKey, val);
      if (!saved) await setIdbItem(storageKey, val).catch(() => {});
    } else {
      await setIdbItem(storageKey, val).catch(() => {});
    }
  }

  const meta = {
    _ownerUid: uid,
    keys: Object.keys(payload).filter((k) => k !== '_ownerUid'),
    updatedAt: Date.now(),
  };
  if (isNative) {
    await setNativeDbItem(DOM_META_PREFIX + uid, meta);
  } else {
    await setIdbItem(DOM_META_PREFIX + uid, meta).catch(() => {});
  }
}

async function hydratePartitionedDomains(uid: string): Promise<AppData | null> {
  const isNative = Capacitor.isNativePlatform();
  const readKey = async <T,>(k: string): Promise<T | null> => {
    if (isNative) {
      const nativeVal = await getNativeDbItem<T>(k);
      if (nativeVal !== null) return nativeVal;
    }
    return getIdbItem<T>(k);
  };

  const meta = await readKey<{ _ownerUid?: string; keys?: string[] }>(DOM_META_PREFIX + uid);
  if (meta && (!meta._ownerUid || meta._ownerUid === uid) && Array.isArray(meta.keys) && meta.keys.length > 0) {
    const assembled: Record<string, unknown> = { _ownerUid: uid };
    await Promise.all(
      meta.keys.map(async (domainKey) => {
        const val = await readKey(`${DOM_CACHE_PREFIX}${uid}_${domainKey}`);
        if (val !== null) {
          assembled[domainKey] = val;
        }
      })
    );
    return migrateAppData(assembled as Partial<AppData>);
  }

  return null;
}

export function useData(user: User | null) {
  // Track the UID of the user account that current in-memory 'data' belongs to
  const activeUidRef = useRef<string | null>(user?.uid || null);

  const [data, setData] = useState<AppData>(() => {
    // Purge legacy unscoped cache if present
    try {
      localStorage.removeItem('lifeos_cached_app_data');
    } catch {}

    const uid = user?.uid;
    if (uid) {
      try {
        const cached = localStorage.getItem(CACHE_KEY_PREFIX + uid);
        if (cached) {
          const parsed = migrateAppData(JSON.parse(cached));
          // Validate tenant ownership
          if ((parsed as any)._ownerUid && (parsed as any)._ownerUid !== uid) {
            console.warn('[LifeOS Tenant Isolation] Cache ownership mismatch on init, using clean DEFAULT_DATA');
            return DEFAULT_DATA;
          }
          return { ...parsed, _ownerUid: uid };
        }
      } catch {
        // ignore parsing error
      }
    }
    return DEFAULT_DATA;
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep a ref to current data to avoid stale closures in optimistic updates
  const dataRef = useRef<AppData>(data);
  const cacheWriteTimerRef = useRef<any>(null);
  const hasInitialSnapshotRef = useRef<string | null>(null);
  const lastLocalMutationAtRef = useRef<number>(0);
  const dirtyDomainsRef = useRef<Set<string>>(new Set());

  // Schedule non-blocking partitioned cache serialization so taps & navigation never stall
  const scheduleLocalCacheWrite = useCallback((uid: string, payload: AppData) => {
    if (dirtyDomainsRef.current.size === 0) {
      // Skip redundant re-serialization at initial mount when no mutation or server sync dirtied state
      return;
    }
    if (cacheWriteTimerRef.current) {
      clearTimeout(cacheWriteTimerRef.current);
    }
    const budget = getPerformanceBudget();
    const debounceMs = budget.localCacheDebounceMs || 650;
    cacheWriteTimerRef.current = setTimeout(() => {
      cacheWriteTimerRef.current = null;
      const write = () => {
        if (activeUidRef.current !== uid) return;
        const ownerUid = (payload as any)._ownerUid;
        if (ownerUid && ownerUid !== uid) return;
        const dirtyKeys = Array.from(dirtyDomainsRef.current);
        dirtyDomainsRef.current.clear();
        const dataWithOwner = { ...payload, _ownerUid: uid };

        // Partitioned domain writes off main UI thread (SQLite WAL on native Android, IDB on Web)
        persistPartitionedDomains(uid, dataWithOwner, dirtyKeys).catch(() => {});

        // Keep Web instant-boot localStorage fallback only on Tier 1/2 (skip blocking monolith stringify on Tier 3 low-RAM)
        if (!Capacitor.isNativePlatform() && budget.allowRichShadows !== false) {
          try {
            localStorage.setItem(CACHE_KEY_PREFIX + uid, JSON.stringify(dataWithOwner));
          } catch {
            // quota exceeded or private mode — IDB holds full copy
          }
        }
      };
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        (window as any).requestIdleCallback(write, { timeout: 1800 });
      } else {
        write();
      }
    }, debounceMs);
  }, []);

  // Flush pending cache write cleanly when backgrounding/unloading
  useEffect(() => {
    const flushNow = () => {
      if (cacheWriteTimerRef.current && user?.uid && activeUidRef.current === user.uid && dataRef.current) {
        clearTimeout(cacheWriteTimerRef.current);
        cacheWriteTimerRef.current = null;
        const dirtyKeys = Array.from(dirtyDomainsRef.current);
        dirtyDomainsRef.current.clear();
        const payload = { ...dataRef.current, _ownerUid: user.uid };
        if (Capacitor.isNativePlatform()) {
          // Dispatch only changed domain keys to Kotlin SQLite WAL (Dispatchers.IO) without synchronous localStorage blocking
          persistPartitionedDomains(user.uid, payload, dirtyKeys).catch(() => {});
          return;
        }
        persistPartitionedDomains(user.uid, payload, dirtyKeys).catch(() => {});
        if (getPerformanceBudget().localCacheDebounceMs <= 1000) {
          try {
            localStorage.setItem(CACHE_KEY_PREFIX + user.uid, JSON.stringify(payload));
          } catch {}
        }
      }
    };
    const onVisChange = () => {
      if (document.hidden) flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      flushNow();
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [user?.uid]);

  // Tenant-isolated ref sync + deferred cache write (zero synchronous main-thread stall)
  useEffect(() => {
    dataRef.current = data;
    if (user && user.uid && activeUidRef.current === user.uid) {
      const ownerUid = (data as any)._ownerUid;
      if (!ownerUid || ownerUid === user.uid) {
        scheduleLocalCacheWrite(user.uid, data);
      } else {
        console.warn('[LifeOS Tenant Isolation] Refused to cache data belonging to another user:', ownerUid);
      }
    }
  }, [data, user, scheduleLocalCacheWrite]);

  // Tenant switch handler: immediately purge and re-hydrate whenever user account changes
  useEffect(() => {
    const currentUid = user?.uid || null;
    if (activeUidRef.current !== currentUid) {
      console.log('[LifeOS Tenant Isolation] Auth user transitioned from', activeUidRef.current, 'to', currentUid);
      activeUidRef.current = currentUid;
      hasInitialSnapshotRef.current = null;

      if (!currentUid) {
        // User logged out: immediately reset in-memory state to clean DEFAULT_DATA
        setData(DEFAULT_DATA);
        dataRef.current = DEFAULT_DATA;
        setLoading(false);
        setError(null);
        return;
      }

      // User logged in / switched: hydrate strictly from this user's private cache
      let hydratedFromLs = false;
      try {
        const cached = localStorage.getItem(CACHE_KEY_PREFIX + currentUid);
        if (cached) {
          const parsed = migrateAppData(JSON.parse(cached));
          if ((parsed as any)._ownerUid && (parsed as any)._ownerUid !== currentUid) {
            console.warn('[LifeOS Tenant Isolation] Cache ownership mismatch on account switch, resetting to clean DEFAULT_DATA');
            setData(DEFAULT_DATA);
            dataRef.current = DEFAULT_DATA;
          } else {
            const parsedWithOwner = { ...parsed, _ownerUid: currentUid };
            setData(parsedWithOwner);
            dataRef.current = parsedWithOwner;
            hydratedFromLs = true;
          }
          setLoading(false);
        } else {
          setData(DEFAULT_DATA);
          dataRef.current = DEFAULT_DATA;
          setLoading(true);
        }
      } catch {
        setData(DEFAULT_DATA);
        dataRef.current = DEFAULT_DATA;
        setLoading(true);
      }
      if (!hydratedFromLs) {
        const applyAsyncCached = (cachedObj: AppData | null) => {
          if (activeUidRef.current !== currentUid || hasInitialSnapshotRef.current === currentUid) return false;
          if (cachedObj && (!((cachedObj as any)._ownerUid) || (cachedObj as any)._ownerUid === currentUid)) {
            const hydrated = { ...migrateAppData(cachedObj), _ownerUid: currentUid };
            setData(hydrated);
            dataRef.current = hydrated;
            setLoading(false);
            return true;
          }
          return false;
        };
        hydratePartitionedDomains(currentUid)
          .then((partitioned) => {
            if (applyAsyncCached(partitioned)) return;
            return getNativeDbItem<AppData>(CACHE_KEY_PREFIX + currentUid).then((sqliteCached) => {
              if (applyAsyncCached(sqliteCached)) return;
              return getIdbItem<AppData>(CACHE_KEY_PREFIX + currentUid).then((idbCached) => {
                applyAsyncCached(idbCached);
              });
            });
          })
          .catch(() => {});
      }
      setError(null);
    }
  }, [user?.uid]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const currentUid = user.uid;
    setError(null);

    // 2. Attach real-time Firestore synchronization listener
    const docRef = doc(db, 'users', currentUid);
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        // Guard: If user changed while snapshot was in-flight, discard immediately!
        if (activeUidRef.current !== currentUid) {
          console.warn('[LifeOS Tenant Isolation] Dropped in-flight snapshot for old user:', currentUid);
          return;
        }

        // Skip Firestore local-echo snapshots triggered by our own optimistic updateData writes
        const isFirstSnapshotForUser = hasInitialSnapshotRef.current !== currentUid;
        if (
          !isFirstSnapshotForUser &&
          snapshot.metadata.hasPendingWrites &&
          Date.now() - lastLocalMutationAtRef.current < 5000
        ) {
          return;
        }
        hasInitialSnapshotRef.current = currentUid;

        if (snapshot.exists()) {
          const serverData = snapshot.data() as Partial<AppData>;
          const fresh = migrateAppData(serverData);

          // Auto-healing protection: run on first snapshot hydrate for this session only
          if (isFirstSnapshotForUser) {
            try {
              // Reuse in-memory tenant cache first to avoid duplicate synchronous JSON.parse on snapshot
              let localData: any =
                dataRef.current && (dataRef.current as any)._ownerUid === currentUid
                  ? dataRef.current
                  : null;
              if (!localData) {
                const cachedRaw = localStorage.getItem(CACHE_KEY_PREFIX + currentUid);
                if (cachedRaw) {
                  localData = JSON.parse(cachedRaw);
                }
              }
              if (localData && typeof localData === 'object' && (!localData._ownerUid || localData._ownerUid === currentUid)) {
                let needsCloudRestore = false;
                const recoveryPatch: Partial<AppData> = {};

                // 1. Tasks: preserve any newly added tasks AND any locally completed / opted signs (O(N) via Map)
                if (Array.isArray(localData.tasks)) {
                  const serverTasks = Array.isArray(fresh.tasks) ? fresh.tasks : [];
                  let tasksChanged = false;

                  const serverIds = new Set(serverTasks.map((t: any) => t.id));
                  const localTaskMap = new Map<string, any>();
                  for (const lt of localData.tasks) {
                    if (lt?.id) localTaskMap.set(lt.id, lt);
                  }
                  const localOnlyTasks = localData.tasks.filter((t: any) => !serverIds.has(t.id));

                  const mergedTasks = serverTasks.map((st: any) => {
                    const lt = localTaskMap.get(st.id);
                    if (lt && lt.completed && !st.completed) {
                      tasksChanged = true;
                      return { ...st, completed: true, date: lt.date, dueDate: lt.dueDate };
                    }
                    return st;
                  });

                  if (localOnlyTasks.length > 0 || tasksChanged) {
                    fresh.tasks = [...mergedTasks, ...localOnlyTasks];
                    recoveryPatch.tasks = fresh.tasks;
                    needsCloudRestore = true;
                  }
                }

                // 2. Shopping Lists: preserve new lists AND opted signs (checked items, O(N) via Map)
                if (Array.isArray(localData.shoppingLists)) {
                  const serverLists = Array.isArray(fresh.shoppingLists) ? fresh.shoppingLists : [];
                  let shoppingChanged = false;
                  const serverListIds = new Set(serverLists.map((l: any) => l.id));
                  const localListMap = new Map<string, any>();
                  for (const ll of localData.shoppingLists) {
                    if (ll?.id) localListMap.set(ll.id, ll);
                  }
                  const localOnlyLists = localData.shoppingLists.filter((l: any) => !serverListIds.has(l.id));

                  const mergedLists = serverLists.map((sList: any) => {
                    const lList = localListMap.get(sList.id);
                    if (!lList || !Array.isArray(lList.items)) return sList;

                    const serverItemIds = new Set((sList.items || []).map((it: any) => it.id));
                    const localItemMap = new Map<string, any>();
                    for (const li of lList.items) {
                      if (li?.id) localItemMap.set(li.id, li);
                    }
                    const localOnlyItems = (lList.items || []).filter((it: any) => !serverItemIds.has(it.id));

                    const mergedItems = (sList.items || []).map((sItem: any) => {
                      const lItem = localItemMap.get(sItem.id);
                      if (lItem && lItem.checked && !sItem.checked) {
                        shoppingChanged = true;
                        return { ...sItem, checked: true };
                      }
                      return sItem;
                    });

                    if (localOnlyItems.length > 0) shoppingChanged = true;
                    return {
                      ...sList,
                      items: [...mergedItems, ...localOnlyItems],
                    };
                  });

                  if (localOnlyLists.length > 0 || shoppingChanged) {
                    fresh.shoppingLists = [...mergedLists, ...localOnlyLists];
                    recoveryPatch.shoppingLists = fresh.shoppingLists;
                    needsCloudRestore = true;
                  }
                }

                // 3. Workout Logs: preserve completed sets (opted signs) and any offline logs (O(N) via Map)
                if (Array.isArray(localData.workoutLogs)) {
                  const serverLogs = Array.isArray(fresh.workoutLogs) ? fresh.workoutLogs : [];
                  let workoutChanged = false;
                  const serverLogDates = new Set(serverLogs.map((w: any) => w.date));
                  const localLogMap = new Map<string, any>();
                  for (const lw of localData.workoutLogs) {
                    if (lw?.date) localLogMap.set(lw.date, lw);
                  }
                  const localOnlyLogs = localData.workoutLogs.filter((w: any) => !serverLogDates.has(w.date));

                  const mergedWorkoutLogs = serverLogs.map((sLog: any) => {
                    const lLog = localLogMap.get(sLog.date);
                    if (!lLog || !Array.isArray(lLog.exercises)) return sLog;

                    const localCompletedSets = (lLog.exercises || []).reduce(
                      (sum: number, ex: any) => sum + (ex.sets || []).filter((s: any) => s.completed).length,
                      0
                    );
                    const serverCompletedSets = (sLog.exercises || []).reduce(
                      (sum: number, ex: any) => sum + (ex.sets || []).filter((s: any) => s.completed).length,
                      0
                    );
                    if (localCompletedSets > serverCompletedSets) {
                      workoutChanged = true;
                      return lLog;
                    }
                    return sLog;
                  });

                  if (localOnlyLogs.length > 0 || workoutChanged) {
                    fresh.workoutLogs = [...mergedWorkoutLogs, ...localOnlyLogs];
                    recoveryPatch.workoutLogs = fresh.workoutLogs;
                    needsCloudRestore = true;
                  }
                }

                // 4. Notes: preserve any notes created offline or edited locally
                if (Array.isArray(localData.notes)) {
                  const serverNotes = Array.isArray(fresh.notes) ? fresh.notes : [];
                  const serverNoteIds = new Set(serverNotes.map((n: any) => n.id));
                  const localOnlyNotes = localData.notes.filter((n: any) => !serverNoteIds.has(n.id));

                  if (localOnlyNotes.length > 0) {
                    fresh.notes = [...serverNotes, ...localOnlyNotes];
                    recoveryPatch.notes = fresh.notes;
                    needsCloudRestore = true;
                  }
                }

                // 5. Laundry batches
                if ((localData.laundryBatches?.length || 0) > (fresh.laundryBatches?.length || 0)) {
                  fresh.laundryBatches = localData.laundryBatches;
                  recoveryPatch.laundryBatches = localData.laundryBatches;
                  needsCloudRestore = true;
                }

                // 6. Vault items
                if ((localData.vaultItems?.length || 0) > (fresh.vaultItems?.length || 0)) {
                  fresh.vaultItems = localData.vaultItems;
                  recoveryPatch.vaultItems = localData.vaultItems;
                  needsCloudRestore = true;
                }

                // 7. Expenses
                if ((localData.expenses?.length || 0) > (fresh.expenses?.length || 0)) {
                  fresh.expenses = localData.expenses;
                  recoveryPatch.expenses = localData.expenses;
                  needsCloudRestore = true;
                }

                // 8. Timetable
                if ((localData.timetable?.length || 0) > (fresh.timetable?.length || 0)) {
                  fresh.timetable = localData.timetable;
                  recoveryPatch.timetable = localData.timetable;
                  needsCloudRestore = true;
                }

                // 9. Study sessions
                if ((localData.studySessions?.length || 0) > (fresh.studySessions?.length || 0)) {
                  fresh.studySessions = localData.studySessions;
                  recoveryPatch.studySessions = localData.studySessions;
                  needsCloudRestore = true;
                }

                // 10. Profile
                if (localData.profile && !fresh.profile) {
                  fresh.profile = localData.profile;
                  recoveryPatch.profile = localData.profile;
                  needsCloudRestore = true;
                }

                if (needsCloudRestore) {
                  console.log('[LifeOS Tenant Isolation] Auto-healing: Synchronizing local progress back to Firestore cloud', recoveryPatch);
                  saveData(currentUid, recoveryPatch).catch(err => console.error('Cloud restore error:', err));
                }
              }
            } catch (e) {
              console.warn('Auto-healing check error:', e);
            }
          }

          // Sync authoritative Google Auth account metadata for automated month-end reports
          const resolvedTimezone = (() => {
            try {
              return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
            } catch {
              return 'Asia/Kolkata';
            }
          })();
          const authEmail = user.email || fresh.account?.email || '';
          const authDisplayName = user.displayName || fresh.account?.displayName || '';
          const enabledFlag =
            fresh.account?.monthlyReportEnabled !== false &&
            fresh.settings?.monthlyReportEnabled !== false;
          if (
            authEmail &&
            (fresh.account?.email !== authEmail ||
              fresh.account?.displayName !== authDisplayName ||
              fresh.account?.timezone !== resolvedTimezone ||
              fresh.account?.monthlyReportEnabled !== enabledFlag)
          ) {
            const syncedAccount = {
              email: authEmail,
              displayName: authDisplayName,
              timezone: resolvedTimezone,
              monthlyReportEnabled: enabledFlag,
            };
            fresh.account = syncedAccount;
            saveData(currentUid, { account: syncedAccount }).catch((err) =>
              console.warn('Account metadata sync notice:', err)
            );
          }

          const freshWithOwner = { ...fresh, _ownerUid: currentUid };
          dirtyDomainsRef.current.add('__ALL__');
          setData(freshWithOwner);
          dataRef.current = freshWithOwner;
          scheduleWidgetSync(freshWithOwner, 300);
          scheduleLocalCacheWrite(currentUid, freshWithOwner);
          setLoading(false);
          setError(null);
        } else {
          // Document does not exist yet on server (brand new user)
          // Strictly clean user initialization: NEVER seed from previous users!
          const cleanInitialData: AppData = {
            ...DEFAULT_DATA,
            account: {
              email: user.email || '',
              displayName: user.displayName || 'LifeOS User',
              timezone: (() => {
                try {
                  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
                } catch {
                  return 'Asia/Kolkata';
                }
              })(),
              monthlyReportEnabled: true,
            },
            profile: {
              name: user.displayName || 'LifeOS User',
              email: user.email || '',
              photoURL: user.photoURL || undefined,
            } as any,
          };
          (cleanInitialData as any)._ownerUid = currentUid;
          dirtyDomainsRef.current.add('__ALL__');

          setData(cleanInitialData);
          dataRef.current = cleanInitialData;
          setLoading(false);
          scheduleLocalCacheWrite(currentUid, cleanInitialData);
          // Auto-seed clean user document in Firestore cloud so subsequent saves merge seamlessly
          saveData(currentUid, cleanInitialData).catch(err => {
            console.warn('Initial clean cloud seed notice:', err);
          });
        }
      },
      (err) => {
        if (activeUidRef.current !== currentUid) return;
        console.warn('Real-time Firestore listener error, falling back to direct fetch:', err);
        setError(err.message || 'Sync error');
        getData(currentUid, false)
          .then((fresh) => {
            if (activeUidRef.current !== currentUid) return;
            const freshWithOwner = { ...fresh, _ownerUid: currentUid };
            setData(freshWithOwner);
            dataRef.current = freshWithOwner;
            setLoading(false);
          })
          .catch(() => {
            if (activeUidRef.current !== currentUid) return;
            if (!dataRef.current) {
              setData(DEFAULT_DATA);
              dataRef.current = DEFAULT_DATA;
            }
            setLoading(false);
          });
      }
    );

    return () => unsubscribe();
  }, [user]);

  // When internet connection is restored, immediately synchronize current phone storage state to Cloud Firestore
  useEffect(() => {
    if (!user) return;
    const currentUid = user.uid;
    const handleOnline = () => {
      console.log('[LifeOS Tenant Isolation] Online connection restored: syncing local phone data to cloud');
      if (dataRef.current && activeUidRef.current === currentUid) {
        saveData(currentUid, dataRef.current).then(() => {
          if (Capacitor.isNativePlatform()) {
            SyncManager.cancelBackgroundSync().catch(() => {});
          }
        }).catch(err => {
          console.error('[LifeOS] Cloud re-sync error on online event:', err);
        });
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [user]);

  // Synchronous optimistic update: UI updates at 0ms latency!
  const updateData = useCallback(async (partial: Partial<AppData>): Promise<AppData> => {
    if (!user || activeUidRef.current !== user.uid) return DEFAULT_DATA;

    const current = dataRef.current || DEFAULT_DATA;
    const optimistic = sanitizePartialData(current, partial);
    (optimistic as any)._ownerUid = user.uid;
    lastLocalMutationAtRef.current = Date.now();
    for (const key of Object.keys(partial)) {
      dirtyDomainsRef.current.add(key);
    }
    if ('driveFiles' in partial || 'driveFolders' in partial) {
      dirtyDomainsRef.current.add('driveStorage');
    }

    // 1. Instantly update React state (cache persisted asynchronously via scheduleLocalCacheWrite)
    setData(optimistic);
    dataRef.current = optimistic;

    // 3. Save to Firestore in background without blocking caller
    saveData(user.uid, partial)
      .then(() => {
        if (Capacitor.isNativePlatform()) {
          SyncManager.cancelBackgroundSync().catch(() => {});
        }
      })
      .catch(err => {
        console.warn('Background Firestore sync error, enqueueing OS WorkManager background sync:', err);
        if (Capacitor.isNativePlatform()) {
          SyncManager.enqueueBackgroundSync().catch(() => {});
        }
      });

    // If offline when mutating data, preemptively enqueue background sync
    if (typeof navigator !== 'undefined' && !navigator.onLine && Capacitor.isNativePlatform()) {
      SyncManager.enqueueBackgroundSync().catch(() => {});
    }

    // 4. If tasks or study sessions changed, schedule non-blocking Android Home Screen Widget sync
    if (partial.tasks || partial.studySessions) {
      scheduleWidgetSync(optimistic, 150);
    }

    return optimistic;
  }, [user]);

  const refresh = useCallback(async (): Promise<AppData> => {
    if (!user || activeUidRef.current !== user.uid) return DEFAULT_DATA;
    try {
      const fresh = await getData(user.uid, true); // Force fetch from server
      if (activeUidRef.current !== user.uid) return dataRef.current;
      const freshWithOwner = { ...fresh, _ownerUid: user.uid };
      dirtyDomainsRef.current.add('__ALL__');
      setData(freshWithOwner);
      dataRef.current = freshWithOwner;
      scheduleWidgetSync(freshWithOwner, 200);
      scheduleLocalCacheWrite(user.uid, freshWithOwner);
      return freshWithOwner;
    } catch (err) {
      console.error('Force sync error:', err);
      return dataRef.current || DEFAULT_DATA;
    }
  }, [user, scheduleLocalCacheWrite]);

  // Permanent and total data reset: wipes Firestore document, clears localStorage, sessionStorage, and IndexedDB
  const resetAllData = useCallback(async (): Promise<void> => {
    if (!user || activeUidRef.current !== user.uid) return;
    const currentUid = user.uid;
    setData(DEFAULT_DATA);
    dataRef.current = DEFAULT_DATA;
    try {
      await clearAllData(currentUid);
    } catch (err) {
      console.error('[LifeOS] Error wiping Firestore user document:', err);
    }
    try {
      await removeNativeDbItem(CACHE_KEY_PREFIX + currentUid);
      await removeNativeDbItem(DOM_META_PREFIX + currentUid);
      await clearNativeDbPrefix(`${DOM_CACHE_PREFIX}${currentUid}_`);
    } catch {}
    try {
      localStorage.removeItem(CACHE_KEY_PREFIX + currentUid);
    } catch {}
    try {
      localStorage.removeItem('lifeos_cached_app_data');
    } catch {}
    try {
      sessionStorage.clear();
    } catch {}
    try {
      await clearAllReceiptBlobs();
    } catch {}
    try {
      await clearAllOutingsData();
    } catch {}
    try {
      const dbs = await indexedDB.databases?.();
      if (dbs) {
        for (const d of dbs) {
          if (d.name && d.name !== 'firebaseLocalStorageDb') {
            indexedDB.deleteDatabase(d.name);
          }
        }
      }
    } catch {}
    try {
      await Preferences.clear();
    } catch {}
  }, [user]);

  return { data, loading, updateData, refresh, resetAllData, error };
}
