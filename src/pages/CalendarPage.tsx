import React, { useState, useMemo, useCallback, lazy, Suspense } from 'react';
import {
  format,
  addMonths,
  subMonths,
  addDays,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  parseISO,
} from 'date-fns';
import {
  CaretLeft,
  CaretRight,
  CalendarBlank,
  Plus,
  Clock,
  X,
  SquaresFour,
  ListDashes,
  MagnifyingGlass,
} from '@phosphor-icons/react';
import { triggerHaptic } from '../utils/haptics';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import type { AppData, CalendarEvent, CalendarCategory, Task, TimetableBlock } from '../types';
import { CALENDAR_CATEGORIES } from '../features/calendar/constants';
import CalendarMonthView, { type DateMapEntry } from '../features/calendar/components/CalendarMonthView';
const CalendarTimelineView = lazy(() => import('../features/calendar/components/CalendarTimelineView'));
const CalendarScheduleView = lazy(() => import('../features/calendar/components/CalendarScheduleView'));
const CalendarEventSheet = lazy(() => import('../features/calendar/sheets/CalendarEventSheet'));

interface CalendarPageProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<any>;
}

export default function CalendarPage({ data, updateData }: CalendarPageProps) {
  const { confirmDelete, showSavedFeedback, showEditedFeedback } = useM3Feedback();
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'timeline' | 'schedule'>('month');
  const [categoryFilter, setCategoryFilter] = useState<CalendarCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // ── Section 1: Lazy Modal State (Mount-on-First-Open) ─────────────────────
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [hasOpenedEventModal, setHasOpenedEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [prefilledHour, setPrefilledHour] = useState<number | undefined>(undefined);
  const showAgendaPanel = true;

  const selectedDateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);
  const selectedDayName = useMemo(() => format(selectedDate, 'EEEE'), [selectedDate]);

  // ── Section 2: Date Grid & Schedule Indexing ──────────────────────────────
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    return eachDayOfInterval({
      start: startOfWeek(monthStart, { weekStartsOn: 1 }),
      end: endOfWeek(monthEnd, { weekStartsOn: 1 }),
    });
  }, [currentMonth]);

  const weekStripDays = useMemo(() => {
    const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [selectedDate]);

  const dateMap = useMemo(() => {
    const map = new Map<string, DateMapEntry>();
    const getEntry = (dateKey: string) => {
      let entry = map.get(dateKey);
      if (!entry) {
        entry = { events: [], tasks: [], classes: [], hasWorkout: false };
        map.set(dateKey, entry);
      }
      return entry;
    };

    (data.calendarEvents || []).forEach((ev) => {
      if (ev.date) getEntry(ev.date).events.push(ev);
    });
    (data.tasks || []).forEach((t) => {
      const d = t.dueDate || t.date;
      if (d) getEntry(d).tasks.push(t);
    });
    (data.workoutLogs || []).forEach((w) => {
      if (w.date) getEntry(w.date).hasWorkout = true;
    });

    return map;
  }, [data.calendarEvents, data.tasks, data.workoutLogs]);

  const selectedEvents = useMemo(() => {
    return (data.calendarEvents || []).filter((e) => {
      if (e.date !== selectedDateStr) return false;
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return e.title.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [data.calendarEvents, selectedDateStr, categoryFilter, searchQuery]);

  const selectedTasks = useMemo(() => {
    return (data.tasks || []).filter((t) => {
      if ((t.dueDate || t.date) !== selectedDateStr) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return t.text.toLowerCase().includes(q) || (t.subtask || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [data.tasks, selectedDateStr, searchQuery]);

  const selectedClasses = useMemo(() => {
    return (data.timetable || []).filter((b) => {
      if (b.day?.toLowerCase() !== selectedDayName.toLowerCase()) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return b.subject.toLowerCase().includes(q) || (b.room || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [data.timetable, selectedDayName, searchQuery]);

  const selectedWorkout = useMemo(
    () => (data.workoutLogs || []).find((w) => w.date === selectedDateStr),
    [data.workoutLogs, selectedDateStr]
  );

  // ── Section 3: Navigation & CRUD Handlers ─────────────────────────────────
  const handleSelectDay = useCallback(
    (day: Date) => {
      triggerHaptic('selection');
      setSelectedDate(day);
      if (!isSameMonth(day, currentMonth)) setCurrentMonth(day);
    },
    [currentMonth]
  );

  const handleOpenCreateModal = useCallback((hour?: number) => {
    triggerHaptic('medium');
    setEditingEvent(null);
    setPrefilledHour(hour);
    setHasOpenedEventModal(true);
    setIsEventModalOpen(true);
  }, []);

  const handleOpenEditModal = useCallback((event: CalendarEvent) => {
    triggerHaptic('light');
    setEditingEvent(event);
    setPrefilledHour(undefined);
    setHasOpenedEventModal(true);
    setIsEventModalOpen(true);
  }, []);

  const handleSaveEvent = useCallback(
    async (payload: {
      editingEventId: string | null;
      title: string;
      description: string;
      date: string;
      isAllDay: boolean;
      startTime: string;
      endTime: string;
      category: CalendarCategory;
      notificationLead: number;
      syncToTimeline: boolean;
      syncToTasks: boolean;
    }) => {
      const categoryConfig = CALENDAR_CATEGORIES.find((c) => c.key === payload.category);
      const chosenColor = categoryConfig?.color || '#B54B6B';

      const newEvent: CalendarEvent = {
        id: payload.editingEventId || `cal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: payload.title,
        description: payload.description || undefined,
        date: payload.date,
        isAllDay: payload.isAllDay,
        startTime: payload.isAllDay ? undefined : payload.startTime,
        endTime: payload.isAllDay ? undefined : payload.endTime,
        category: payload.category,
        color: chosenColor,
        syncToTimeline: payload.syncToTimeline,
        syncToTasks: payload.syncToTasks,
        notificationLeadMinutes: payload.notificationLead,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      let updatedEvents = [...(data.calendarEvents || [])];
      if (payload.editingEventId) {
        updatedEvents = updatedEvents.map((e) => (e.id === payload.editingEventId ? newEvent : e));
      } else {
        updatedEvents.push(newEvent);
      }

      const partialUpdate: Partial<AppData> = { calendarEvents: updatedEvents };

      if (payload.syncToTimeline && !payload.isAllDay && payload.startTime && payload.endTime) {
        const dayOfWeekShort = format(parseISO(payload.date), 'EEE');
        const newBlock: TimetableBlock = {
          id: `tb_cal_${newEvent.id}`,
          subject: newEvent.title,
          day: dayOfWeekShort,
          startTime: payload.startTime,
          endTime: payload.endTime,
          room: payload.description || 'Calendar Scheduled',
          slot: 'Calendar',
        };
        const existingTimetable = (data.timetable || []).filter((b) => b.id !== `tb_cal_${newEvent.id}`);
        partialUpdate.timetable = [...existingTimetable, newBlock];
      }

      if (payload.syncToTasks) {
        const newTask: Task = {
          id: `task_cal_${newEvent.id}`,
          text: newEvent.title,
          date: payload.date,
          dueDate: payload.date,
          startTime: payload.isAllDay ? undefined : payload.startTime,
          endTime: payload.isAllDay ? undefined : payload.endTime,
          subtask: payload.description || undefined,
          completed: false,
        };
        const existingTasks = (data.tasks || []).filter((t) => t.id !== `task_cal_${newEvent.id}`);
        partialUpdate.tasks = [newTask, ...existingTasks];
      }

      await updateData(partialUpdate);
      const timeDetail = payload.isAllDay ? `${payload.date} · All Day` : `${payload.date} · ${payload.startTime}–${payload.endTime}`;
      if (payload.editingEventId) {
        showEditedFeedback({
          title: 'Event Updated',
          itemName: payload.title,
          message: timeDetail,
          section: 'calendar',
        });
      } else {
        showSavedFeedback({
          title: 'Event Scheduled',
          itemName: payload.title,
          message: timeDetail,
          section: 'calendar',
        });
      }
    },
    [data.calendarEvents, data.timetable, data.tasks, updateData, showSavedFeedback, showEditedFeedback]
  );

  const handleDeleteEvent = useCallback(
    async (eventId: string) => {
      const target = (data.calendarEvents || []).find((e) => e.id === eventId);
      await confirmDelete({
        title: 'Delete Calendar Event?',
        itemName: target?.title,
        message: 'Linked timetable blocks and tasks for this event will also be removed.',
        section: 'calendar',
        onConfirm: async () => {
          await updateData({
            calendarEvents: (data.calendarEvents || []).filter((e) => e.id !== eventId),
            timetable: (data.timetable || []).filter((b) => b.id !== `tb_cal_${eventId}`),
            tasks: (data.tasks || []).filter((t) => t.id !== `task_cal_${eventId}`),
          });
        },
      });
    },
    [data.calendarEvents, data.timetable, data.tasks, updateData, confirmDelete]
  );

  const handleToggleTask = useCallback(
    async (taskId: string) => {
      triggerHaptic('selection');
      await updateData({
        tasks: (data.tasks || []).map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
      });
    },
    [data.tasks, updateData]
  );

  // ── Section 4: Header, Filter Controls & Active View Switch ───────────────
  return (
    <div className="w-full text-white selection:bg-[#B54B6B]/30 pb-28 sm:pb-32 pt-1 select-none font-sans">
      <div className="glass-card px-4 py-3 rounded-[24px] mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center shadow-sm shrink-0"
            style={{ color: 'var(--app-accent-text, #E28BA4)' }}
          >
            <CalendarBlank size={18} weight="duotone" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold tracking-tight text-white leading-tight truncate">
              {format(currentMonth, 'MMMM yyyy')}
            </h1>
            <p className="text-[11px] text-white/60 font-medium tracking-wide leading-none mt-0.5">
              Timeline & Schedule
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              const now = new Date();
              setCurrentMonth(now);
              setSelectedDate(now);
            }}
            className={`px-2.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              isToday(selectedDate) ? 'droplet-active shadow-sm' : 'glass-tile text-white/75 hover:text-white'
            }`}
            style={isToday(selectedDate) ? { color: 'var(--app-accent-text, #E28BA4)' } : undefined}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setCurrentMonth((m) => subMonths(m, 1));
            }}
            aria-label="Previous month"
            className="w-7 h-7 rounded-full glass-tile flex items-center justify-center hover:text-white active:scale-90 transition-transform cursor-pointer"
            style={{ color: 'var(--app-accent-text, #E28BA4)' }}
          >
            <CaretLeft size={14} weight="bold" />
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setCurrentMonth((m) => addMonths(m, 1));
            }}
            aria-label="Next month"
            className="w-7 h-7 rounded-full glass-tile flex items-center justify-center hover:text-white active:scale-90 transition-transform cursor-pointer"
            style={{ color: 'var(--app-accent-text, #E28BA4)' }}
          >
            <CaretRight size={14} weight="bold" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="inline-flex p-0.5 rounded-full glass-tile gap-0.5 max-w-full overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'month', label: 'Month', icon: <SquaresFour size={14} weight="duotone" /> },
              { id: 'timeline', label: 'Timeline', icon: <Clock size={14} weight="bold" /> },
              { id: 'schedule', label: 'Schedule', icon: <ListDashes size={14} weight="bold" /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setViewMode(tab.id);
              }}
              className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-[transform,opacity,background-color,color] cursor-pointer ${
                viewMode === tab.id ? 'glass-nav text-white shadow-sm' : 'text-white/50 hover:text-white/80'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <button
            type="button"
            onClick={() => setIsSearchOpen((prev) => !prev)}
            className="w-8 h-8 rounded-full glass-tile flex items-center justify-center transition-[transform,opacity,background-color,color] cursor-pointer active:scale-90 text-white/60 hover:text-white shrink-0"
            style={isSearchOpen ? { color: 'var(--app-accent-text, #E28BA4)' } : undefined}
            title="Search calendar"
            aria-label="Search calendar"
          >
            <MagnifyingGlass size={16} weight="bold" />
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateModal()}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full glass-nav nav-rim-light active:scale-95 hover:text-white text-xs font-bold whitespace-nowrap shrink-0 transition-[transform,opacity,background-color,color] cursor-pointer shadow-sm"
            style={{ color: 'var(--app-accent-text, #E28BA4)' }}
          >
            <Plus size={14} weight="bold" />
            <span>New</span>
          </button>
        </div>
      </div>

      {isSearchOpen && (
        <div className="mb-2">
          <div className="relative">
            <MagnifyingGlass size={14} weight="bold" className="absolute left-3 top-2.5 text-white/40 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, classes, or to-dos..."
              className="w-full pl-8 pr-7 py-2 rounded-xl glass-tile text-xs text-white placeholder:text-white/30 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-white/40 hover:text-white"
              >
                <X size={14} weight="bold" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-3.5 no-scrollbar scroll-smooth px-0.5 touch-manipulation">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setCategoryFilter('all');
          }}
          className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-[transform,opacity,background-color,color] cursor-pointer select-none ${
            categoryFilter === 'all' ? 'glass-nav text-white shadow-sm' : 'glass-tile text-white/60 hover:text-white'
          }`}
        >
          All
        </button>
        {CALENDAR_CATEGORIES.map((cat) => {
          const isSelected = categoryFilter === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setCategoryFilter(cat.key);
              }}
              className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-[transform,opacity,background-color,color] cursor-pointer select-none flex items-center gap-1.5 ${
                isSelected ? 'glass-nav text-white shadow-sm' : 'glass-tile text-white/70 hover:text-white'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
              <span style={{ color: isSelected ? '#FFFFFF' : cat.color }}>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {viewMode === 'month' && (
        <CalendarMonthView
          currentMonth={currentMonth}
          selectedDate={selectedDate}
          calendarDays={calendarDays}
          dateMap={dateMap}
          categoryFilter={categoryFilter}
          showAgendaPanel={showAgendaPanel}
          selectedEvents={selectedEvents}
          selectedTasks={selectedTasks}
          selectedClasses={selectedClasses}
          selectedWorkout={selectedWorkout}
          onSelectDay={handleSelectDay}
          onOpenCreate={handleOpenCreateModal}
          onOpenEdit={handleOpenEditModal}
          onToggleTask={handleToggleTask}
        />
      )}

      {viewMode === 'timeline' && (
        <Suspense fallback={null}>
          <CalendarTimelineView
            selectedDate={selectedDate}
            weekStripDays={weekStripDays}
            dateMap={dateMap}
            selectedEvents={selectedEvents}
            selectedClasses={selectedClasses}
            onSelectDay={handleSelectDay}
            onOpenCreate={handleOpenCreateModal}
            onOpenEdit={handleOpenEditModal}
          />
        </Suspense>
      )}

      {viewMode === 'schedule' && (
        <Suspense fallback={null}>
          <CalendarScheduleView
            selectedDate={selectedDate}
            selectedEvents={selectedEvents}
            selectedTasks={selectedTasks}
            selectedClasses={selectedClasses}
            onOpenCreate={() => handleOpenCreateModal()}
            onOpenEdit={handleOpenEditModal}
            onToggleTask={handleToggleTask}
          />
        </Suspense>
      )}

      {hasOpenedEventModal && (
        <Suspense fallback={null}>
          <CalendarEventSheet
            isOpen={isEventModalOpen}
            onClose={() => setIsEventModalOpen(false)}
            editingEvent={editingEvent}
            defaultDateStr={selectedDateStr}
            prefilledHour={prefilledHour}
            onSave={handleSaveEvent}
            onDelete={handleDeleteEvent}
          />
        </Suspense>
      )}
    </div>
  );
}
