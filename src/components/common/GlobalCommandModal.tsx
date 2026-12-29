import React, {
  useState,
  useEffect,
  useMemo,
  useContext,
  useRef,
  useCallback,
  startTransition,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { LifeDataStoreContext } from '../../context/lifeDataStore';
import { useLifeDataActions } from '../../hooks/useLifeDataStore';
import { useM3Feedback } from '../m3/M3FeedbackContext';
import { triggerHaptic } from '../../utils/haptics';
import { prefetchRoute } from '../../utils/routePrefetch';
import { getRecentOpenTabs } from '../../utils/backNavigation';
import { resolveCurrency } from '../../utils/currency';
import { generateShoppingId } from '../../utils/shoppingStorage';
import {
  buildCommandSearchIndex,
  parseQuickCaptureInput,
  queryCommandSearchIndex,
  type CommandResultDomain,
  type CommandSearchItem,
  type RouteNavTarget,
} from '../../utils/commandParser';
import {
  Sheet,
  MagnifyingGlass,
  Lightning,
  CheckSquare,
  NotePencil,
  Wallet,
  HardDrive,
  ShoppingCart,
  CalendarBlank,
  CalendarCheck,
  RocketLaunch,
  Scales,
  Brain,
  Compass,
  ArrowRight,
  X,
  Barbell,
  ForkKnife,
  HourglassMedium,
  TShirt,
  BookBookmark,
  UsersThree,
  SuitcaseRolling,
  Receipt,
  ClockCounterClockwise,
  Gear,
} from '../../ui';
import type { AppData, Expense, NoteItem, ShoppingList, Task } from '../../types';

export interface GlobalCommandModalProps {
  isOpen: boolean;
  onClose: () => void;
  routes: readonly RouteNavTarget[];
}

function getRouteMeta(routeOrId: string): { icon: React.ReactNode; color: string; shortLabel?: string } {
  const k = (routeOrId || '').toLowerCase();
  if (k.includes('calendar')) return { icon: <CalendarBlank size={16} weight="duotone" />, color: '#818CF8', shortLabel: 'Calendar' };
  if (k.includes('task')) return { icon: <CheckSquare size={16} weight="duotone" />, color: '#60A5FA', shortLabel: 'Tasks' };
  if (k.includes('timetable')) return { icon: <CalendarCheck size={16} weight="duotone" />, color: '#A78BFA', shortLabel: 'Timetable' };
  if (k.includes('laundry')) return { icon: <TShirt size={16} weight="duotone" />, color: '#7DD3FC', shortLabel: 'Laundry' };
  if (k.includes('drive')) return { icon: <HardDrive size={16} weight="duotone" />, color: '#38BDF8', shortLabel: 'Drive' };
  if (k.includes('project')) return { icon: <RocketLaunch size={16} weight="duotone" />, color: '#FB7185', shortLabel: 'Projects' };
  if (k.includes('focus')) return { icon: <HourglassMedium size={16} weight="duotone" />, color: '#A78BFA', shortLabel: 'Focus' };
  if (k.includes('note')) return { icon: <NotePencil size={16} weight="duotone" />, color: '#FBBF24', shortLabel: 'Notes' };
  if (k.includes('journal')) return { icon: <BookBookmark size={16} weight="duotone" />, color: '#F472B6', shortLabel: 'Journal' };
  if (k.includes('decision')) return { icon: <Scales size={16} weight="duotone" />, color: '#F472B6', shortLabel: 'Decisions' };
  if (k.includes('gym')) return { icon: <Barbell size={16} weight="duotone" />, color: '#FFA94D', shortLabel: 'Gym' };
  if (k.includes('nutrition')) return { icon: <ForkKnife size={16} weight="duotone" />, color: '#4ADE80', shortLabel: 'Nutrition' };
  if (k.includes('spending')) return { icon: <Wallet size={16} weight="duotone" />, color: '#38BDF8', shortLabel: 'Spending' };
  if (k.includes('shopping')) return { icon: <ShoppingCart size={16} weight="duotone" />, color: '#4ADE80', shortLabel: 'Shopping' };
  if (k.includes('outing')) return { icon: <Receipt size={16} weight="duotone" />, color: '#FB7185', shortLabel: 'Outings' };
  if (k.includes('trip')) return { icon: <SuitcaseRolling size={16} weight="duotone" />, color: '#2DD4BF', shortLabel: 'Trips' };
  if (k.includes('circle')) return { icon: <UsersThree size={16} weight="duotone" />, color: '#C084FC', shortLabel: 'Circle' };
  if (k.includes('history')) return { icon: <ClockCounterClockwise size={16} weight="bold" />, color: '#94A3B8', shortLabel: 'History' };
  if (k.includes('setting')) return { icon: <Gear size={16} weight="duotone" />, color: '#2DD4BF', shortLabel: 'Settings' };
  if (k.includes('ai') || k.includes('chat')) return { icon: <Brain size={16} weight="duotone" />, color: '#C084FC', shortLabel: 'Luna AI' };
  return { icon: <Compass size={16} weight="duotone" />, color: 'var(--app-accent-text, #2DD4BF)' };
}

function getDomainIcon(
  domain: CommandResultDomain,
  route?: string
): { icon: React.ReactNode; color: string } {
  switch (domain) {
    case 'task':
      return { icon: <CheckSquare size={16} weight="duotone" />, color: '#60A5FA' };
    case 'note':
      return { icon: <NotePencil size={16} weight="duotone" />, color: '#FBBF24' };
    case 'drive':
      return { icon: <HardDrive size={16} weight="duotone" />, color: '#38BDF8' };
    case 'expense':
      return { icon: <Wallet size={16} weight="duotone" />, color: '#38BDF8' };
    case 'shopping':
      return { icon: <ShoppingCart size={16} weight="duotone" />, color: '#4ADE80' };
    case 'timetable':
      return { icon: <CalendarCheck size={16} weight="duotone" />, color: '#A78BFA' };
    case 'project':
      return { icon: <RocketLaunch size={16} weight="duotone" />, color: '#FB7185' };
    case 'decision':
      return { icon: <Scales size={16} weight="duotone" />, color: '#F472B6' };
    default:
      return getRouteMeta(route || '');
  }
}

const QUICK_CAPTURE_ACTIONS: {
  id: string;
  label: string;
  hint: string;
  prefix: string;
  color: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'spend',
    label: 'Log Spend',
    hint: 'spent 180 coffee',
    prefix: 'spent ',
    color: '#38BDF8',
    icon: <Wallet size={17} weight="duotone" />,
  },
  {
    id: 'task',
    label: 'New Task',
    hint: 'task submit lab',
    prefix: 'task ',
    color: '#60A5FA',
    icon: <CheckSquare size={17} weight="duotone" />,
  },
  {
    id: 'focus',
    label: 'Start Focus',
    hint: 'focus dsa 45m',
    prefix: 'focus ',
    color: '#A78BFA',
    icon: <HourglassMedium size={17} weight="duotone" />,
  },
  {
    id: 'buy',
    label: 'Add to Shop',
    hint: 'buy milk, eggs',
    prefix: 'buy ',
    color: '#4ADE80',
    icon: <ShoppingCart size={17} weight="duotone" />,
  },
];

const DEFAULT_PINNED_ROUTES = ['/tasks', '/calendar', '/gym', '/nutrition', '/spending', '/notes'];

/**
 * Action-First Unified Command Search & Offline Quick Capture Sheet.
 * Reads LifeDataStore on open only (zero continuous AppData subscriptions while idle).
 */
export default function GlobalCommandModal({ isOpen, onClose, routes }: GlobalCommandModalProps) {
  const navigate = useNavigate();
  const store = useContext(LifeDataStoreContext);
  const { updateData } = useLifeDataActions();
  const { showSavedFeedback } = useM3Feedback();

  const [snapshot, setSnapshot] = useState<AppData | null>(null);
  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Pull a fresh store snapshot ONLY when opened (0 idle re-render cost)
  useEffect(() => {
    if (!isOpen) return;
    if (store) {
      setSnapshot(store.getSnapshot());
    }
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, store]);

  // Reset query cleanly after close
  useEffect(() => {
    if (!isOpen) {
      setRawQuery('');
      setDebouncedQuery('');
    }
  }, [isOpen]);

  // 65ms debounce prevents keystroke jank on large datasets (e.g. T3 Android devices)
  useEffect(() => {
    if (!rawQuery) {
      setDebouncedQuery('');
      return;
    }
    const id = window.setTimeout(() => {
      startTransition(() => {
        setDebouncedQuery(rawQuery);
      });
    }, 65);
    return () => window.clearTimeout(id);
  }, [rawQuery]);

  const currency = resolveCurrency(snapshot?.settings);

  const searchIndex = useMemo(() => {
    if (!isOpen || !snapshot) return [];
    return buildCommandSearchIndex(snapshot, routes);
  }, [isOpen, snapshot, routes]);

  const parsedCapture = useMemo(() => {
    if (!isOpen) return null;
    return parseQuickCaptureInput(rawQuery, currency);
  }, [isOpen, rawQuery, currency]);

  const results = useMemo(() => {
    if (!isOpen) return [];
    return queryCommandSearchIndex(searchIndex, debouncedQuery, 24);
  }, [isOpen, searchIndex, debouncedQuery]);

  // Recent & Pinned horizontal chips (real module icons + colors, max 6)
  const quickChips = useMemo(() => {
    if (!isOpen) return [];
    const byRoute = new Map<string, RouteNavTarget>();
    routes.forEach((r) => byRoute.set(r.route.toLowerCase(), r));

    const orderedRoutes = [...getRecentOpenTabs(), ...DEFAULT_PINNED_ROUTES];
    const seen = new Set<string>();
    const chips: RouteNavTarget[] = [];

    for (const r of orderedRoutes) {
      const key = r.toLowerCase();
      if (seen.has(key)) continue;
      const target = byRoute.get(key);
      if (!target) continue;
      seen.add(key);
      chips.push(target);
      if (chips.length >= 6) break;
    }
    return chips;
  }, [isOpen, routes]);

  // Up to 4 live pending actionable items from snapshot (empty query only)
  const pendingItems = useMemo(() => {
    if (!isOpen || !snapshot) return [];
    const items: { id: string; title: string; subtitle: string; route: string; domain: CommandResultDomain }[] = [];

    const openTasks = (snapshot.tasks || []).filter((t) => !t.completed).slice(0, 3);
    openTasks.forEach((t) => {
      items.push({
        id: `pending_task_${t.id}`,
        title: t.text,
        subtitle: t.dueDate || t.date || 'Pending task',
        route: '/tasks',
        domain: 'task',
      });
    });

    if (items.length < 4) {
      const recentNote = (snapshot.notes || []).find((n) => !n.isArchived);
      if (recentNote) {
        items.push({
          id: `pending_note_${recentNote.id}`,
          title: recentNote.title || recentNote.content.slice(0, 42),
          subtitle: 'Recent note',
          route: '/notes',
          domain: 'note',
        });
      }
    }

    return items.slice(0, 4);
  }, [isOpen, snapshot]);

  const closeAndNavigate = useCallback(
    (route: string) => {
      triggerHaptic('selection');
      prefetchRoute(route);
      onClose();
      startTransition(() => {
        navigate(route);
      });
    },
    [navigate, onClose]
  );

  const handleExecuteCapture = useCallback(async () => {
    if (!parsedCapture || !snapshot || isExecuting) return;
    setIsExecuting(true);
    try {
      const live = store ? store.getSnapshot() : snapshot;
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = format(now, 'yyyy-MM-dd');

      if (parsedCapture.kind === 'focus') {
        triggerHaptic('success');
        onClose();
        const mins = parsedCapture.durationMinutes || 25;
        const subj = parsedCapture.subject || 'Deep Work';
        startTransition(() => {
          navigate(`/focus?subject=${encodeURIComponent(subj)}&duration=${mins}&source=command`);
        });
        return;
      }

      if (parsedCapture.kind === 'expense' && typeof parsedCapture.amount === 'number') {
        const exp: Expense = {
          id: `exp_cmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          amount: parsedCapture.amount,
          category: parsedCapture.category || 'Other',
          note: parsedCapture.noteText,
          date: parsedCapture.dueDate || todayStr,
        };
        triggerHaptic('success');
        await updateData({ expenses: [exp, ...(live.expenses || [])] });
        onClose();
        showSavedFeedback({
          title: 'Expense Captured',
          itemName: exp.note || exp.category,
          message: parsedCapture.title,
          section: 'spending',
        });
        return;
      }

      if (parsedCapture.kind === 'task' && parsedCapture.noteText) {
        const task: Task = {
          id: `task_cmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text: parsedCapture.noteText,
          completed: false,
          date: parsedCapture.dueDate || todayStr,
          dueDate: parsedCapture.dueDate || todayStr,
          reminderTime: parsedCapture.reminderTime,
        };
        triggerHaptic('success');
        await updateData({ tasks: [task, ...(live.tasks || [])] });
        onClose();
        showSavedFeedback({
          title: 'Task Captured',
          itemName: task.text,
          message: parsedCapture.subtitle,
          section: 'tasks',
        });
        return;
      }

      if (parsedCapture.kind === 'note' && parsedCapture.noteText) {
        const note: NoteItem = {
          id: `note_cmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: parsedCapture.noteText.slice(0, 48),
          content: parsedCapture.noteText,
          pageView: 'white',
          monthKey: format(now, 'yyyy-MM'),
          isArchived: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        triggerHaptic('success');
        await updateData({ notes: [note, ...(live.notes || [])] });
        onClose();
        showSavedFeedback({
          title: 'Note Saved',
          itemName: note.title,
          message: 'Saved to Notes & Ideas',
          section: 'notes',
        });
        return;
      }

      if (parsedCapture.kind === 'shopping' && parsedCapture.items && parsedCapture.items.length > 0) {
        const existingLists = live.shoppingLists || [];
        const activeList = existingLists.find((l) => !l.isTemplate);
        const newItems = parsedCapture.items.map((name) => ({
          id: generateShoppingId('item'),
          name,
          checked: false,
        }));

        let nextLists: ShoppingList[];
        if (activeList) {
          nextLists = existingLists.map((l) =>
            l.id === activeList.id
              ? { ...l, items: [...l.items, ...newItems], updatedAt: nowIso }
              : l
          );
        } else {
          nextLists = [
            {
              id: generateShoppingId('list'),
              name: 'Quick Shopping',
              createdAt: nowIso,
              updatedAt: nowIso,
              isTemplate: false,
              items: newItems,
            },
            ...existingLists,
          ];
        }

        triggerHaptic('success');
        await updateData({ shoppingLists: nextLists });
        onClose();
        showSavedFeedback({
          title: 'Added to Shopping',
          itemName: parsedCapture.items.join(', '),
          message: `Added to ${activeList ? activeList.name : 'Quick Shopping'}`,
          section: 'shopping',
        });
      }
    } finally {
      setIsExecuting(false);
    }
  }, [parsedCapture, snapshot, isExecuting, store, updateData, onClose, navigate, showSavedFeedback]);

  const handleSelectItem = useCallback(
    (item: CommandSearchItem) => {
      closeAndNavigate(item.route);
    },
    [closeAndNavigate]
  );

  const isSearching = debouncedQuery.trim().length > 0;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      detent="full"
      instantExit
      title={
        <div className="flex items-center gap-2">
          <MagnifyingGlass size={16} weight="bold" style={{ color: 'var(--app-accent-text, #2DD4BF)' }} />
          <span>Quick Search & Capture</span>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-6">
        {/* Input Pill */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (parsedCapture) {
              handleExecuteCapture();
            } else if (results.length > 0) {
              handleSelectItem(results[0]);
            }
          }}
          className="glass-card rounded-[20px] px-3.5 py-2.5 flex items-center gap-2.5"
        >
          <MagnifyingGlass
            size={17}
            weight="bold"
            style={{ color: 'var(--app-accent-text, #2DD4BF)' }}
            className="shrink-0"
          />
          <input
            ref={inputRef}
            type="text"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Search or type: spent 180 coffee..."
            aria-label="Global Search and Quick Capture"
            className="flex-1 min-w-0 bg-transparent text-[14px] text-white placeholder:text-[rgba(235,235,245,0.42)] focus:outline-none"
          />
          {parsedCapture && !rawQuery.endsWith(' ') && (
            <button
              type="submit"
              className="px-2.5 py-1 rounded-full bg-[#1B1B20] text-[11px] font-bold shrink-0 cursor-pointer"
              style={{ color: '#4ADE80' }}
            >
              Run
            </button>
          )}
          {rawQuery && (
            <button
              type="button"
              onClick={() => setRawQuery('')}
              className="p-1 rounded-full text-[rgba(235,235,245,0.55)] hover:text-white cursor-pointer"
              aria-label="Clear search"
            >
              <X size={15} weight="bold" />
            </button>
          )}
        </form>

        {/* Live Parsed Quick-Capture Confirmation Card */}
        {parsedCapture && (
          <button
            type="button"
            disabled={isExecuting}
            onClick={handleExecuteCapture}
            className="w-full text-left glass-hero rounded-[22px] p-3.5 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.985] transition-transform"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-[12px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                style={{ color: '#4ADE80' }}
              >
                <Lightning size={18} weight="fill" />
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold text-white truncate">
                  {parsedCapture.title}
                </div>
                <div className="text-[11px] font-medium text-[rgba(235,235,245,0.62)] truncate">
                  {parsedCapture.subtitle}
                </div>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-full bg-[#1B1B20] text-[11px] font-bold shrink-0"
              style={{ color: '#4ADE80' }}
            >
              {isExecuting ? 'Saving...' : 'Run'}
            </span>
          </button>
        )}

        {/* ── EMPTY STATE: Action-First Command Palette ── */}
        {!isSearching ? (
          <>
            {/* 1. 2×2 Quick-Capture Action Tiles */}
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.45)] px-1">
                Quick Capture
              </div>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_CAPTURE_ACTIONS.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setRawQuery(action.prefix);
                      inputRef.current?.focus();
                    }}
                    className="glass-tile rounded-[18px] p-3 flex items-center gap-2.5 text-left cursor-pointer active:scale-[0.98] transition-transform min-w-0"
                  >
                    <div
                      className="w-9 h-9 rounded-[11px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                      style={{ color: action.color }}
                    >
                      {action.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-white truncate leading-tight">
                        {action.label}
                      </div>
                      <div className="text-[10.5px] text-[rgba(235,235,245,0.48)] truncate mt-0.5">
                        {action.hint}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Recent & Pinned Chips */}
            {quickChips.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.45)] px-1">
                  Recent & Pinned
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickChips.map((chip) => {
                    const meta = getRouteMeta(chip.route || chip.id);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => closeAndNavigate(chip.route)}
                        className="glass-flat px-3 py-1.5 rounded-full flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                      >
                        <span style={{ color: meta.color }} className="flex items-center shrink-0">
                          {meta.icon}
                        </span>
                        <span className="text-[12px] font-semibold text-white whitespace-nowrap">
                          {meta.shortLabel || chip.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. Today at a Glance (Live Pending Items Only) */}
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.45)] px-1">
                Today at a Glance
              </div>
              {pendingItems.length === 0 ? (
                <div className="glass-flat rounded-[16px] px-3.5 py-3 text-[12px] font-medium text-[rgba(235,235,245,0.55)]">
                  All caught up for today.
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {pendingItems.map((item) => {
                    const { icon, color } = getDomainIcon(item.domain, item.route);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => closeAndNavigate(item.route)}
                        className="w-full text-left px-3 py-2.5 rounded-[16px] glass-tile flex items-center justify-between gap-3 cursor-pointer active:scale-[0.985] transition-transform"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-8 h-8 rounded-[10px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                            style={{ color }}
                          >
                            {icon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-semibold text-white truncate">
                              {item.title}
                            </div>
                            <div className="text-[10.5px] text-[rgba(235,235,245,0.50)] truncate">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        <ArrowRight size={13} weight="bold" className="text-[rgba(235,235,245,0.36)] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. Compact 3-Column Quick Jump Grid (Zero robotic subtitles) */}
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.45)] px-1">
                All Modules
              </div>
              <div className="grid grid-cols-3 gap-2">
                {routes.map((target) => {
                  const meta = getRouteMeta(target.route || target.id);
                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => closeAndNavigate(target.route)}
                      className="glass-flat rounded-[16px] py-3 px-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform min-w-0"
                    >
                      <span
                        className="w-8 h-8 rounded-[10px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                        style={{ color: meta.color }}
                      >
                        {meta.icon}
                      </span>
                      <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.88)] truncate max-w-full leading-tight">
                        {meta.shortLabel || target.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* ── ACTIVE SEARCH RESULTS ── */
          <div className="flex flex-col gap-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.45)] px-1">
              Matches ({results.length})
            </div>

            {results.length === 0 ? (
              <div className="glass-card rounded-[20px] p-5 text-center space-y-2">
                <p className="text-[13px] font-semibold text-white">No local match for "{debouncedQuery}"</p>
                <p className="text-[11px] text-[rgba(235,235,245,0.55)]">
                  Ask Luna AI or try prefixes like spent, task, focus, note, or buy.
                </p>
              </div>
            ) : (
              results.map((item) => {
                const { icon, color } = getDomainIcon(item.domain, item.route);
                const cleanSubtitle =
                  item.subtitle && item.subtitle.startsWith('Open ')
                    ? 'Module'
                    : item.subtitle;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className="w-full text-left px-3 py-2.5 rounded-[18px] glass-tile flex items-center justify-between gap-3 cursor-pointer active:scale-[0.985] transition-transform"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-8 h-8 rounded-[10px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                        style={{ color }}
                      >
                        {icon}
                      </div>
                      <div className="min-w-0">
                        <div className={`text-[13px] font-semibold truncate ${item.completed ? 'line-through text-white/50' : 'text-white'}`}>
                          {item.title}
                        </div>
                        {cleanSubtitle && (
                          <div className="text-[11px] text-[rgba(235,235,245,0.52)] truncate">
                            {cleanSubtitle}
                          </div>
                        )}
                      </div>
                    </div>
                    <ArrowRight size={14} weight="bold" className="text-[rgba(235,235,245,0.38)] shrink-0" />
                  </button>
                );
              })
            )}

            {/* Ask Luna Direct Handoff */}
            {rawQuery.trim().length >= 3 && (
              <button
                type="button"
                onClick={() => closeAndNavigate(`/ai?q=${encodeURIComponent(rawQuery.trim())}`)}
                className="w-full text-left px-3 py-2.5 rounded-[18px] glass-card flex items-center justify-between gap-3 cursor-pointer active:scale-[0.985] transition-transform mt-1"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-8 h-8 rounded-[10px] bg-[#1B1B20] flex items-center justify-center shrink-0"
                    style={{ color: '#34D399' }}
                  >
                    <Brain size={16} weight="duotone" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-white truncate">
                      Ask Luna AI: "{rawQuery.trim()}"
                    </div>
                    <div className="text-[11px] text-[rgba(235,235,245,0.52)]">
                      Open Luna Chat with this prompt
                    </div>
                  </div>
                </div>
                <ArrowRight size={14} weight="bold" className="text-[#34D399] shrink-0" />
              </button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
