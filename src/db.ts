import { doc, getDoc, getDocFromServer, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from './firebase.ts';
import type { AppData } from './types';
import { buildDefaultRoutineForSplit, findExactCatalogExercise } from './utils/exerciseVideoResolver.ts';

const DEFAULT_DATA: AppData = {
  studySessions: [],
  workoutPlans: [
    { day: 'Mon', type: 'PUSH', exercises: buildDefaultRoutineForSplit('PUSH') },
    { day: 'Tue', type: 'PULL', exercises: buildDefaultRoutineForSplit('PULL') },
    { day: 'Wed', type: 'CORE', exercises: buildDefaultRoutineForSplit('CORE') },
    { day: 'Thu', type: 'PUSH', exercises: buildDefaultRoutineForSplit('PUSH') },
    { day: 'Fri', type: 'PULL', exercises: buildDefaultRoutineForSplit('PULL') },
    { day: 'Sat', type: 'SHOULDERS', exercises: buildDefaultRoutineForSplit('SHOULDERS') },
    { day: 'Sun', type: 'REST', exercises: [] },
  ],
  workoutLogs: [],
  expenses: [],
  timetable: [],
  tasks: [],
  reviews: [],
  settings: { theme: 'system', accentColor: '#B54B6B', navPinned: ['gym', 'nutrition'], interfaceColors: {}, performanceMode: 'auto', reduceBlurEffects: false, monthlyReportEnabled: true, currency: 'INR' },
  profile: null,
  account: { email: '', displayName: '', timezone: 'Asia/Kolkata', monthlyReportEnabled: true },
  menuMonths: [],
  nutritionLogs: [],
  messPreference: 'nonveg',
  geminiApiKey: '',
  vaultItems: [],
  vaultConfig: null,
  laundryBatches: [],
  shoppingLists: [],
  notes: [],
  moneyLent: [],
  recurringBills: [],
  aiChatHistory: [],
  calendarEvents: [],
  journalEntries: [],
  circleContacts: [],
  projects: [],
  trips: [],
  decisions: [],
};

function cleanForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(cleanForFirestore);
  const res: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      res[key] = cleanForFirestore(val);
    }
  }
  return res;
}

// ── Section 1: Field Normalizers & Partial Sanitization ─────────────────────
const FIELD_SANITIZERS: Record<string, (val: any, all?: Partial<AppData>) => any> = {
  workoutLogs: (val) =>
    (val || []).map((w: any) => ({
      ...w,
      exercises: (w?.exercises || []).map((ex: any) => ({
        name: ex?.name || 'Exercise',
        howTo: ex?.howTo || '',
        rest: ex?.rest || '',
        sets: Array.isArray(ex?.sets)
          ? ex.sets.map((s: any) => ({
              reps: Number(s?.reps) || 0,
              weight: Number(s?.weight) || 0,
              completed: Boolean(s?.completed),
            }))
          : [],
      })),
    })),
  workoutPlans: (val) => {
    const plans = Array.isArray(val) ? val : DEFAULT_DATA.workoutPlans;
    const allNonRestEmpty = plans.every(
      (p: any) =>
        String(p?.type || '').toUpperCase() === 'REST' ||
        !Array.isArray(p?.exercises) ||
        p.exercises.length === 0
    );
    return plans.map((p: any) => {
      const normalizedExercises = (p?.exercises || []).map((ex: any) => {
        const matched = findExactCatalogExercise(String(ex?.name || ''), ex?.catalogId);
        const trackingMode =
          matched?.trackingMode ||
          (ex?.trackingMode === 'time' || ex?.trackingMode === 'bodyweight_reps' || ex?.trackingMode === 'weighted'
            ? ex.trackingMode
            : undefined);
        const isTime = trackingMode === 'time';
        const rawSets = Number(ex?.sets);
        const rawReps = Number(ex?.reps);
        const rawDur = Number(ex?.durationSec);

        // Repair any corrupted concatenated ranges (e.g. 1012, 1215, 1520), invalid sets, or 1x45s cardio entries
        const hasCorruptReps = !Number.isFinite(rawReps) || rawReps <= 0 || rawReps > 50;
        const safeSets = !Number.isFinite(rawSets) || rawSets < 2 || rawSets > 10 || (hasCorruptReps && !isTime) ? 3 : rawSets;
        const safeDurationSec = isTime
          ? (Number.isFinite(rawDur) && rawDur >= 60 && rawDur <= 3600
              ? rawDur
              : Math.max(1, Math.round((Number.isFinite(rawDur) && rawDur > 0 ? rawDur : (matched?.defaults.durationSec || 60)) / 60)) * 60)
          : undefined;
        const safeReps = isTime
          ? safeDurationSec!
          : hasCorruptReps
            ? 30
            : rawReps;

        return {
          ...ex,
          sets: safeSets,
          reps: safeReps,
          weight: Number(ex?.weight) || 0,
          ...(matched?.id
            ? { catalogId: matched.id }
            : typeof ex?.catalogId === 'string' && ex.catalogId
              ? { catalogId: ex.catalogId }
              : {}),
          ...(matched?.category
            ? { category: matched.category }
            : typeof ex?.category === 'string' && ex.category
              ? { category: ex.category }
              : {}),
          ...(trackingMode ? { trackingMode } : {}),
          ...(safeDurationSec ? { durationSec: safeDurationSec } : {}),
          ...(ex?.howTo || matched?.howToDoIt?.[0] ? { howTo: ex?.howTo || matched?.howToDoIt?.[0] } : {}),
        };
      });
      return {
        ...p,
        exercises:
          allNonRestEmpty && String(p?.type || '').toUpperCase() !== 'REST'
            ? buildDefaultRoutineForSplit(String(p?.type || 'PUSH'))
            : normalizedExercises,
      };
    });
  },
  expenses: (val) => val || [],
  recurringBills: (val) =>
    Array.isArray(val)
      ? val.map((b: any) => ({
          id: b?.id || `bill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: String(b?.title || 'Monthly Bill'),
          amount: Math.max(0, Number(b?.amount) || 0),
          category: String(b?.category || 'Other'),
          billingDay: Math.max(1, Math.min(28, Math.round(Number(b?.billingDay) || 1))),
          autoPost: b?.autoPost !== false,
          lastPostedMonth: typeof b?.lastPostedMonth === 'string' ? b.lastPostedMonth : undefined,
          active: b?.active !== false,
          createdAt: b?.createdAt || new Date().toISOString(),
        }))
      : [],
  studySessions: (val) => val || [],
  timetable: (val) => val || [],
  tasks: (val) => val || [],
  reviews: (val) => val || [],
  nutritionLogs: (val) => val || [],
  menuMonths: (val) => val || [],
  vaultItems: (val) =>
    (val || []).map((v: any) => ({
      id: v?.id || `vault_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: v?.title || 'Untitled',
      category: v?.category || 'personal',
      usernameOrEmail: v?.usernameOrEmail || '',
      encryptedPassword: v?.encryptedPassword || '',
      iv: v?.iv || '',
      websiteUrl: v?.websiteUrl || '',
      notes: v?.notes || '',
      createdAt: v?.createdAt || new Date().toISOString(),
      updatedAt: v?.updatedAt || new Date().toISOString(),
    })),
  vaultConfig: (val) => val || null,
  laundryBatches: (val) => val || [],
  shoppingLists: (val) =>
    (val || []).map((list: any) => ({
      id: list?.id || `list_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: list?.name || 'Untitled List',
      createdAt: list?.createdAt || new Date().toISOString(),
      updatedAt: list?.updatedAt || new Date().toISOString(),
      isTemplate: Boolean(list?.isTemplate),
      category: list?.category || undefined,
      items: Array.isArray(list?.items)
        ? list.items.map((item: any) => ({
            id: item?.id || `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: item?.name || '',
            quantity: item?.quantity || undefined,
            checked: Boolean(item?.checked),
            notes: item?.notes || undefined,
            estimatedPrice:
              typeof item?.estimatedPrice === 'number' && Number.isFinite(item.estimatedPrice) && item.estimatedPrice >= 0
                ? item.estimatedPrice
                : undefined,
            loggedExpenseId: typeof item?.loggedExpenseId === 'string' ? item.loggedExpenseId : undefined,
          }))
        : [],
    })),
  notes: (val) =>
    (val || []).map((note: any) => ({
      id: note?.id || `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: note?.title || '',
      content: note?.content || '',
      pageView: note?.pageView === 'lined' || note?.pageView === 'grid' ? note.pageView : 'white',
      monthKey: note?.monthKey || new Date().toISOString().slice(0, 7),
      isArchived: Boolean(note?.isArchived),
      isLocked: Boolean(note?.isLocked),
      hideFromAi: Boolean(note?.hideFromAi),
      colorTone: note?.colorTone || '#B54B6B',
      createdAt: note?.createdAt || new Date().toISOString(),
      updatedAt: note?.updatedAt || new Date().toISOString(),
    })),
  moneyLent: (val) =>
    (val || []).map((item: any) => ({
      id: item?.id || `lent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      personName: item?.personName || 'Unnamed',
      amount: Number(item?.amount) || 0,
      date: item?.date || new Date().toISOString().slice(0, 10),
      note: item?.note || '',
      type: (item?.type === 'borrowed' ? 'borrowed' : 'given') as 'given' | 'borrowed',
      status: item?.status === 'returned' ? 'returned' : 'pending',
      returnedDate: item?.returnedDate || undefined,
      createdAt: item?.createdAt || new Date().toISOString(),
    })),
  aiChatHistory: (val) =>
    (val || []).map((sess: any) => ({
      id: sess?.id || `session_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: sess?.title || 'Chat Session',
      createdAt: sess?.createdAt || new Date().toISOString(),
      updatedAt: sess?.updatedAt || new Date().toISOString(),
      pathname: sess?.pathname || '/',
      messages: Array.isArray(sess?.messages)
        ? sess.messages.map((m: any) => ({
            id: m?.id || `msg_${Date.now()}`,
            role: m?.role || 'user',
            content: m?.content || '',
            timestamp: m?.timestamp || new Date().toISOString(),
            dataSentContext: m?.dataSentContext || undefined,
          }))
        : [],
    })),
  driveFolders: (val) =>
    (val || []).map((folder: any) => ({
      id: folder?.id || `folder_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: folder?.name || 'Untitled Folder',
      color: folder?.color || '#B54B6B',
      parentId: folder?.parentId || null,
      createdAt: folder?.createdAt || new Date().toISOString(),
      updatedAt: folder?.updatedAt || new Date().toISOString(),
    })),
  driveFiles: (val) =>
    (val || []).map((file: any) => ({
      id: file?.id || `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file?.name || 'Untitled File',
      folderId: file?.folderId || null,
      fileSize: Number(file?.fileSize) || 0,
      mimeType: file?.mimeType || 'application/octet-stream',
      storagePath: file?.storagePath || '',
      downloadUrl: file?.downloadUrl || '',
      localCachedUri: file?.localCachedUri || undefined,
      createdAt: file?.createdAt || new Date().toISOString(),
      updatedAt: file?.updatedAt || new Date().toISOString(),
    })),
  calendarEvents: (val) =>
    (val || []).map((e: any) => ({
      id: e?.id || 'cal_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      title: e?.title || 'Untitled Event',
      description: e?.description || '',
      date: e?.date || new Date().toISOString().slice(0, 10),
      startTime: e?.startTime || undefined,
      endTime: e?.endTime || undefined,
      isAllDay: Boolean(e?.isAllDay),
      category: e?.category || 'general',
      color: e?.color || '#B54B6B',
      syncToTimeline: Boolean(e?.syncToTimeline),
      syncToTasks: Boolean(e?.syncToTasks),
      notificationLeadMinutes: typeof e?.notificationLeadMinutes === 'number' ? e.notificationLeadMinutes : 20,
      createdAt: e?.createdAt || new Date().toISOString(),
      updatedAt: e?.updatedAt || new Date().toISOString(),
    })),
  settings: (val) => ({
    ...DEFAULT_DATA.settings,
    ...(val || {}),
    performanceMode: val?.performanceMode || 'auto',
    reduceBlurEffects: Boolean(val?.reduceBlurEffects),
    monthlyReportEnabled: val?.monthlyReportEnabled !== false,
    currency: val?.currency === 'USD' ? 'USD' : 'INR',
    monthlyBudget:
      typeof val?.monthlyBudget === 'number' && Number.isFinite(val.monthlyBudget) && val.monthlyBudget > 0
        ? val.monthlyBudget
        : undefined,
    navPinned:
      Array.isArray(val?.navPinned) && val.navPinned.length === 2
        ? [String(val.navPinned[0]), String(val.navPinned[1])]
        : ['gym', 'nutrition'],
  }),
  profile: (val) => {
    if (!val || typeof val !== 'object') return null;
    const boost = val.dailyFuelBoost;
    return {
      ...val,
      dailyFuelBoost:
        boost && typeof boost === 'object' && typeof boost.date === 'string'
          ? {
              date: boost.date,
              extraCalories: Math.max(0, Math.round(Number(boost.extraCalories) || 0)),
              extraProtein: Math.max(0, Math.round(Number(boost.extraProtein) || 0)),
              workoutType: String(boost.workoutType || 'Workout'),
              sourceWorkoutId: typeof boost.sourceWorkoutId === 'string' ? boost.sourceWorkoutId : undefined,
            }
          : undefined,
    };
  },
  account: (val) => ({
    email: typeof val?.email === 'string' ? val.email : '',
    displayName: typeof val?.displayName === 'string' ? val.displayName : '',
    timezone: typeof val?.timezone === 'string' && val.timezone ? val.timezone : 'Asia/Kolkata',
    monthlyReportEnabled: val?.monthlyReportEnabled !== false,
  }),
  journalEntries: (val) =>
    Array.isArray(val)
      ? val.map((entry: any) => ({
          id: entry?.id || `journal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          date: entry?.date || new Date().toISOString().slice(0, 10),
          morningEnergy:
            typeof entry?.morningEnergy === 'number' && entry.morningEnergy >= 1 && entry.morningEnergy <= 5
              ? (entry.morningEnergy as 1 | 2 | 3 | 4 | 5)
              : undefined,
          morningFocusTheme: entry?.morningFocusTheme || '',
          morningPriorityTaskIds: Array.isArray(entry?.morningPriorityTaskIds)
            ? entry.morningPriorityTaskIds.filter((id: any) => typeof id === 'string')
            : [],
          morningNote: entry?.morningNote || '',
          nightMood:
            typeof entry?.nightMood === 'number' && entry.nightMood >= 1 && entry.nightMood <= 5
              ? (entry.nightMood as 1 | 2 | 3 | 4 | 5)
              : undefined,
          wins: Array.isArray(entry?.wins) ? entry.wins.filter((w: any) => typeof w === 'string') : [],
          gratitude: entry?.gratitude || '',
          improve: entry?.improve || '',
          brainDump: entry?.brainDump || '',
          rolledOverAt: entry?.rolledOverAt || undefined,
          hideFromAi: Boolean(entry?.hideFromAi),
          createdAt: entry?.createdAt || new Date().toISOString(),
          updatedAt: entry?.updatedAt || new Date().toISOString(),
        }))
      : [],
  circleContacts: (val) =>
    Array.isArray(val)
      ? val.map((person: any) => ({
          id: person?.id || `circle_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: person?.name || 'Unnamed',
          relation:
            person?.relation === 'family' ||
            person?.relation === 'friend' ||
            person?.relation === 'college' ||
            person?.relation === 'work'
              ? person.relation
              : 'other',
          phone: person?.phone || undefined,
          birthday: person?.birthday || undefined,
          catchUpIntervalDays:
            typeof person?.catchUpIntervalDays === 'number' ? person.catchUpIntervalDays : 14,
          lastContactedDate: person?.lastContactedDate || undefined,
          giftIdeas: Array.isArray(person?.giftIdeas)
            ? person.giftIdeas.map((g: any) => ({
                id: g?.id || `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                text: String(g?.text || ''),
                gifted: Boolean(g?.gifted),
              }))
            : [],
          notes: person?.notes || '',
          linkedMoneyLentName: person?.linkedMoneyLentName || undefined,
          linkedOutingPersonId: person?.linkedOutingPersonId || undefined,
          interactions: Array.isArray(person?.interactions)
            ? person.interactions.map((ix: any) => ({
                id: ix?.id || `ix_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                date: ix?.date || new Date().toISOString().slice(0, 10),
                type: ix?.type === 'call' || ix?.type === 'meetup' ? ix.type : 'message',
                note: ix?.note || undefined,
              }))
            : [],
          createdAt: person?.createdAt || new Date().toISOString(),
          updatedAt: person?.updatedAt || new Date().toISOString(),
        }))
      : [],
  projects: (val) =>
    Array.isArray(val)
      ? val.map((p: any) => ({
          id: p?.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title: p?.title || 'Untitled Project',
          category:
            p?.category === 'build' ||
            p?.category === 'academic' ||
            p?.category === 'career' ||
            p?.category === 'personal'
              ? p.category
              : 'other',
          status:
            p?.status === 'paused' || p?.status === 'completed' || p?.status === 'archived'
              ? p.status
              : 'active',
          targetDate: p?.targetDate || undefined,
          isPinnedCountdown: Boolean(p?.isPinnedCountdown),
          targetFocusHours:
            typeof p?.targetFocusHours === 'number' && Number.isFinite(p.targetFocusHours) && p.targetFocusHours > 0
              ? p.targetFocusHours
              : undefined,
          description: p?.description || '',
          blockerNote: p?.blockerNote || '',
          milestones: Array.isArray(p?.milestones)
            ? p.milestones.map((m: any) => ({
                id: m?.id || `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title: String(m?.title || ''),
                completed: Boolean(m?.completed),
                dueDate: m?.dueDate || undefined,
                pushedTaskId: m?.pushedTaskId || undefined,
              }))
            : [],
          linkedDriveFileIds: Array.isArray(p?.linkedDriveFileIds)
            ? p.linkedDriveFileIds.filter((id: any) => typeof id === 'string')
            : [],
          createdAt: p?.createdAt || new Date().toISOString(),
          updatedAt: p?.updatedAt || new Date().toISOString(),
        }))
      : [],
  trips: (val) =>
    Array.isArray(val)
      ? val.map((t: any) => ({
          id: t?.id || `trip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title: t?.title || 'Untitled Trip',
          destination: t?.destination || '',
          category:
            t?.category === 'home' ||
            t?.category === 'hostel' ||
            t?.category === 'weekend' ||
            t?.category === 'hackathon' ||
            t?.category === 'interview'
              ? t.category
              : 'other',
          departureDate: t?.departureDate || new Date().toISOString().slice(0, 10),
          returnDate: t?.returnDate || undefined,
          bookingRef: t?.bookingRef || '',
          notes: t?.notes || '',
          packingItems: Array.isArray(t?.packingItems)
            ? t.packingItems.map((it: any) => ({
                id: it?.id || `pack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: String(it?.name || ''),
                group:
                  it?.group === 'documents' || it?.group === 'tech' || it?.group === 'clothing'
                    ? it.group
                    : 'essentials',
                packed: Boolean(it?.packed),
                quantity: it?.quantity || undefined,
              }))
            : [],
          linkedOutingId: t?.linkedOutingId || undefined,
          isCompleted: Boolean(t?.isCompleted),
          createdAt: t?.createdAt || new Date().toISOString(),
          updatedAt: t?.updatedAt || new Date().toISOString(),
        }))
      : [],
  decisions: (val) =>
    Array.isArray(val)
      ? val.map((d: any) => ({
          id: d?.id || `dec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          question: d?.question || 'Untitled Decision',
          category:
            d?.category === 'career' ||
            d?.category === 'finance' ||
            d?.category === 'tech' ||
            d?.category === 'study'
              ? d.category
              : 'life',
          status: d?.status === 'decided' || d?.status === 'revisited' ? d.status : 'open',
          criteria: Array.isArray(d?.criteria)
            ? d.criteria.map((c: any) => ({
                id: c?.id || `crit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                label: String(c?.label || 'Criterion'),
                weight:
                  typeof c?.weight === 'number' && c.weight >= 1 && c.weight <= 5
                    ? (c.weight as 1 | 2 | 3 | 4 | 5)
                    : 3,
              }))
            : [],
          options: Array.isArray(d?.options)
            ? d.options.map((o: any) => ({
                id: o?.id || `opt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title: String(o?.title || 'Option'),
                scores: o?.scores && typeof o.scores === 'object' ? o.scores : {},
                pros: Array.isArray(o?.pros) ? o.pros.filter((x: any) => typeof x === 'string') : [],
                cons: Array.isArray(o?.cons) ? o.cons.filter((x: any) => typeof x === 'string') : [],
              }))
            : [],
          expectedOutcome: d?.expectedOutcome || '',
          chosenOptionId: d?.chosenOptionId || undefined,
          decidedAt: d?.decidedAt || undefined,
          revisitDate: d?.revisitDate || undefined,
          calendarEventId: d?.calendarEventId || undefined,
          actualOutcome: d?.actualOutcome || '',
          verdict:
            d?.verdict === 'right_call' ||
            d?.verdict === 'mixed' ||
            d?.verdict === 'lesson_learned'
              ? d.verdict
              : undefined,
          createdAt: d?.createdAt || new Date().toISOString(),
          updatedAt: d?.updatedAt || new Date().toISOString(),
        }))
      : [],
};

/** Normalize only the keys present in `partial` and shallow-merge onto `current` (O(changed) instead of O(all 19 domains)). */
export function sanitizePartialData(current: AppData, partial: Partial<AppData>): AppData {
  if (!partial || typeof partial !== 'object') return current;
  const next: any = { ...current };
  for (const key of Object.keys(partial) as (keyof AppData)[]) {
    const val = (partial as any)[key];
    const sanitizer = FIELD_SANITIZERS[key as string];
    next[key] = sanitizer ? sanitizer(val) : val;
  }
  if ('driveFiles' in partial || 'driveFolders' in partial) {
    const files = next.driveFiles || [];
    const folders = next.driveFolders || [];
    const calculatedUsedBytes = files.reduce((acc: number, f: any) => acc + (f.fileSize || 0), 0);
    next.driveStorage = {
      usedBytes: calculatedUsedBytes,
      maxBytes: 5 * 1024 * 1024 * 1024,
      fileCount: files.length,
      folderCount: folders.length,
      lastCalculatedAt: new Date().toISOString(),
    };
  }
  return next as AppData;
}

export function sanitizeAppData(raw: Partial<AppData> | null | undefined): AppData {
  if (!raw) return DEFAULT_DATA;
  const merged: any = { ...DEFAULT_DATA, ...raw };
  for (const key of Object.keys(FIELD_SANITIZERS)) {
    merged[key] = FIELD_SANITIZERS[key](merged[key]);
  }
  const files = merged.driveFiles || [];
  const folders = merged.driveFolders || [];
  const calculatedUsedBytes = files.reduce((acc: number, f: any) => acc + (f.fileSize || 0), 0);
  merged.driveStorage = {
    usedBytes: calculatedUsedBytes,
    maxBytes: 5 * 1024 * 1024 * 1024,
    fileCount: files.length,
    folderCount: folders.length,
    lastCalculatedAt: new Date().toISOString(),
  };
  return merged as AppData;
}

export async function getData(uid: string, forceServer: boolean = false): Promise<AppData> {
  const docRef = doc(db, 'users', uid);
  let snap;
  if (forceServer) {
    try {
      snap = await getDocFromServer(docRef);
    } catch {
      snap = await getDoc(docRef);
    }
  } else {
    snap = await getDoc(docRef);
  }
  if (snap.exists()) {
    return sanitizeAppData(snap.data() as Partial<AppData>);
  }
  return DEFAULT_DATA;
}

export async function saveData(uid: string, data: Partial<AppData>): Promise<void> {
  const cleaned = cleanForFirestore(data);
  if (Object.keys(cleaned).length > 3) {
    try {
      const jsonStr = JSON.stringify(cleaned);
      if (jsonStr.length > 800 * 1024) {
        console.warn(`[LifeOS Firestore Size Guard] Warning: AppData payload size is ~${(jsonStr.length / 1024).toFixed(1)} KB (approaching 1 MiB limit). Consider archiving older history logs.`);
      }
    } catch {}
  }
  const docRef = doc(db, 'users', uid);
  await setDoc(docRef, cleaned, { merge: true });
}

export async function exportData(uid: string): Promise<string> {
  const data = await getData(uid);
  return JSON.stringify(data, null, 2);
}

export const DATA_SCHEMA_VERSION = 5;

export function migrateAppData(data: any): AppData {
  if (!data || typeof data !== 'object') return DEFAULT_DATA;
  const version = typeof data._schemaVersion === 'number' ? data._schemaVersion : 1;
  const migrated = { ...data };

  // Migrations for schema evolution
  if (version < 2) {
    migrated._schemaVersion = 2;
    if (!Array.isArray(migrated.shoppingLists)) migrated.shoppingLists = [];
    if (!Array.isArray(migrated.vaultItems)) migrated.vaultItems = [];
    if (!Array.isArray(migrated.laundryBatches)) migrated.laundryBatches = [];
    if (!Array.isArray(migrated.notes)) migrated.notes = [];
  }

  if (version < 3) {
    migrated._schemaVersion = 3;
    if (!Array.isArray(migrated.journalEntries)) migrated.journalEntries = [];
    if (!Array.isArray(migrated.circleContacts)) migrated.circleContacts = [];
  }

  if (version < 4) {
    migrated._schemaVersion = 4;
    if (!Array.isArray(migrated.projects)) migrated.projects = [];
    if (!Array.isArray(migrated.trips)) migrated.trips = [];
    if (!Array.isArray(migrated.decisions)) migrated.decisions = [];
  }

  if (version < 5) {
    migrated._schemaVersion = 5;
    if (!migrated.account) {
      migrated.account = { ...DEFAULT_DATA.account };
    }
    if (!migrated.settings) {
      migrated.settings = { ...DEFAULT_DATA.settings };
    } else if (migrated.settings.monthlyReportEnabled === undefined) {
      migrated.settings.monthlyReportEnabled = true;
    }
  }

  return sanitizeAppData(migrated);
}

export async function importData(uid: string, json: string): Promise<void> {
  try {
    const raw = JSON.parse(json);
    const migrated = migrateAppData(raw);
    await saveData(uid, migrated);
  } catch (e) {
    console.error('[LifeOS] Failed to parse or import data JSON:', e);
    throw new Error('Invalid JSON backup file.');
  }
}

export async function clearAllData(uid: string): Promise<void> {
  const docRef = doc(db, 'users', uid);
  await setDoc(docRef, cleanForFirestore(DEFAULT_DATA));
}

export { DEFAULT_DATA, cleanForFirestore };
