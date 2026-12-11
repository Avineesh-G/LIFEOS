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
  CalendarCheck,
  RocketLaunch,
  Scales,
  Brain,
  Compass,
  ArrowRight,
  X,
} from '../../ui';
import type { AppData, Expense, NoteItem, ShoppingList, Task } from '../../types';

export interface GlobalCommandModalProps {
  isOpen: boolean;
  onClose: () => void;
  routes: readonly RouteNavTarget[];
}

function getDomainIcon(domain: CommandResultDomain): { icon: React.ReactNode; color: string } {
  switch (domain) {
    case 'task':
      return { icon: <CheckSquare size={16} weight="bold" />, color: '#60A5FA' };
    case 'note':
      return { icon: <NotePencil size={16} weight="bold" />, color: '#FBBF24' };
    case 'drive':
      return { icon: <HardDrive size={16} weight="bold" />, color: '#38BDF8' };
    case 'expense':
      return { icon: <Wallet size={16} weight="bold" />, color: '#38BDF8' };
    case 'shopping':
      return { icon: <ShoppingCart size={16} weight="bold" />, color: '#4ADE80' };
    case 'timetable':
      return { icon: <CalendarCheck size={16} weight="bold" />, color: '#A78BFA' };
    case 'project':
      return { icon: <RocketLaunch size={16} weight="bold" />, color: '#FB7185' };
    case 'decision':
      return { icon: <Scales size={16} weight="bold" />, color: '#F472B6' };
    default:
      return { icon: <Compass size={16} weight="bold" />, color: 'var(--app-accent-text, #93C5FD)' };
  }
}

const CAPTURE_EXAMPLES = [
  'spent 180 coffee',
  'task submit lab tomorrow',
  'focus dsa 45m',
  'buy milk, eggs, oats',
];

/**
 * Unified Command Search & Offline Quick Capture Sheet.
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

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      detent="full"
      instantExit
      title={
        <div className="flex items-center gap-2">
          <MagnifyingGlass size={16} weight="bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
          <span>Quick Search & Capture</span>
        </div>
      }
    >
      <div className="flex flex-col gap-3 pb-4">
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
          <MagnifyingGlass size={17} weight="bold" className="text-[rgba(235,235,245,0.55)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Search anything or type: spent 180 coffee..."
            aria-label="Global Search and Quick Capture"
            className="flex-1 min-w-0 bg-transparent text-[14px] text-white placeholder:text-[rgba(235,235,245,0.42)] focus:outline-none"
          />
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

        {/* Quick-Capture Action Card */}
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

        {/* Quick Syntax Chips when Empty */}
        {!rawQuery.trim() && (
          <div className="flex flex-wrap gap-1.5 px-0.5">
            {CAPTURE_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setRawQuery(ex);
                  inputRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-full glass-flat text-[11px] font-medium text-[rgba(235,235,245,0.68)] hover:text-white cursor-pointer"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {/* Results List (Capped at 24 rows for constant frame budget) */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.45)] px-1">
            {debouncedQuery.trim() ? `Matches (${results.length})` : 'Quick Jump & Pending'}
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
              const { icon, color } = getDomainIcon(item.domain);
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
                      <div className="text-[11px] text-[rgba(235,235,245,0.52)] truncate">
                        {item.subtitle}
                      </div>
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
                  style={{ color: '#C084FC' }}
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
              <ArrowRight size={14} weight="bold" className="text-[#C084FC] shrink-0" />
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
