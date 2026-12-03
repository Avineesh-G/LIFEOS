import React, { useState, useMemo, useEffect } from 'react';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
} from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  CaretLeft,
  CaretRight,
  CalendarDots,
  CheckCircle,
  Barbell,
  GraduationCap,
  MapPin,
  Plus,
  Clock,
  ArrowRight,
} from '@phosphor-icons/react';
import { triggerHaptic } from '../../utils/haptics';
import { MOTION_SPRINGS } from '../../ui/tokens/motion';
import { getOutings } from '../../features/outings/storage/outingsIdb';
import type { Outing } from '../../features/outings/types';
import type { AppData, Task, TimetableBlock } from '../../types';
import CalendarQuickPopup from '../calendar/CalendarQuickPopup';

export interface HomeCalendarSyncProps {
  data: AppData;
  updateData?: (partial: Partial<AppData>) => Promise<AppData>;
}

export function HomeCalendarSync({ data, updateData }: HomeCalendarSyncProps) {
  const navigate = useNavigate();
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [outings, setOutings] = useState<Outing[]>([]);
  const [newTaskText, setNewTaskText] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isEventPopupOpen, setIsEventPopupOpen] = useState(false);
  const [hasOpenedEventPopup, setHasOpenedEventPopup] = useState(false);
  useEffect(() => {
    if (isEventPopupOpen) setHasOpenedEventPopup(true);
  }, [isEventPopupOpen]);

  // Load Outings from IDB
  useEffect(() => {
    let isMounted = true;
    getOutings()
      .then((list) => {
        if (isMounted && list) setOutings(list);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const selectedDateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);
  const selectedDayName = useMemo(() => format(selectedDate, 'EEEE'), [selectedDate]);

  const timetableByDay = useMemo(() => {
    const map = new Map<string, TimetableBlock[]>();
    for (const block of data.timetable || []) {
      const key = block.day?.toLowerCase();
      if (!key) continue;
      const existing = map.get(key);
      if (existing) existing.push(block);
      else map.set(key, [block]);
    }
    return map;
  }, [data.timetable]);

  // Calendar Grid Days
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 }); // Monday start
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [currentMonth]);

  // Sync Data by Date
  const dateMap = useMemo(() => {
    const map = new Map<
      string,
      {
        events: any[];
        tasks: Task[];
        classes: TimetableBlock[];
        outings: Outing[];
        hasWorkout: boolean;
      }
    >();

    // Index Calendar Events
    (data.calendarEvents || []).forEach((ev) => {
      if (ev.date) {
        const entry = map.get(ev.date) || { events: [], tasks: [], classes: [], outings: [], hasWorkout: false };
        entry.events.push(ev);
        map.set(ev.date, entry);
      }
    });

    // Index Tasks
    (data.tasks || []).forEach((t) => {
      const d = t.dueDate || t.date;
      if (d) {
        const entry = map.get(d) || { events: [], tasks: [], classes: [], outings: [], hasWorkout: false };
        entry.tasks.push(t);
        map.set(d, entry);
      }
    });

    // Index Outings
    (outings || []).forEach((o) => {
      const d = o.startDate ? o.startDate.slice(0, 10) : '';
      if (d) {
        const entry = map.get(d) || { events: [], tasks: [], classes: [], outings: [], hasWorkout: false };
        entry.outings.push(o);
        map.set(d, entry);
      }
    });

    // Index Workouts
    (data.workoutLogs || []).forEach((w) => {
      if (w.date) {
        const entry = map.get(w.date) || { events: [], tasks: [], classes: [], outings: [], hasWorkout: false };
        entry.hasWorkout = true;
        map.set(w.date, entry);
      }
    });

    return map;
  }, [data.calendarEvents, data.tasks, data.workoutLogs, outings]);

  // Classes for the selected day of week
  const selectedDayClasses = useMemo(() => {
    return (data.timetable || []).filter(
      (b) => b.day?.toLowerCase() === selectedDayName.toLowerCase()
    );
  }, [data.timetable, selectedDayName]);

  // Calendar Events for the selected day
  const selectedDayEvents = useMemo(() => {
    return (data.calendarEvents || []).filter((e) => e.date === selectedDateStr);
  }, [data.calendarEvents, selectedDateStr]);

  // Tasks for the selected day
  const selectedDayTasks = useMemo(() => {
    return (data.tasks || []).filter((t) => (t.dueDate || t.date) === selectedDateStr);
  }, [data.tasks, selectedDateStr]);

  // Outings for the selected day
  const selectedDayOutings = useMemo(() => {
    return (outings || []).filter((o) => o.startDate && o.startDate.slice(0, 10) === selectedDateStr);
  }, [outings, selectedDateStr]);

  // Workout for the selected day
  const selectedDayWorkout = useMemo(() => {
    const log = (data.workoutLogs || []).find((w) => w.date === selectedDateStr);
    if (log) return { name: log.type, isDone: true };
    const plan = (data.workoutPlans || []).find(
      (p) => p.day?.toLowerCase() === selectedDayName.toLowerCase()
    );
    if (plan) return { name: plan.type, isDone: false };
    return null;
  }, [data.workoutLogs, data.workoutPlans, selectedDateStr, selectedDayName]);

  // Handle Task completion toggle
  const handleToggleTask = (taskId: string) => {
    if (!updateData) return;
    triggerHaptic('success');
    const updated = (data.tasks || []).map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    updateData({ tasks: updated });
  };

  // Handle Quick Task Add
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim() || !updateData) return;
    triggerHaptic('medium');

    const newTask: Task = {
      id: `task-${Date.now()}`,
      text: newTaskText.trim(),
      date: selectedDateStr,
      dueDate: selectedDateStr,
      completed: false,
    };

    updateData({ tasks: [newTask, ...(data.tasks || [])] });
    setNewTaskText('');
    setIsAddingTask(false);
  };

  const handlePrevMonth = () => {
    triggerHaptic('light');
    setCurrentMonth((m) => subMonths(m, 1));
  };

  const handleNextMonth = () => {
    triggerHaptic('light');
    setCurrentMonth((m) => addMonths(m, 1));
  };

  const handleGoToday = () => {
    triggerHaptic('selection');
    const now = new Date();
    setCurrentMonth(now);
    setSelectedDate(now);
  };

  const totalItemsCount =
    selectedDayEvents.length +
    selectedDayTasks.length +
    selectedDayClasses.length +
    selectedDayOutings.length +
    (selectedDayWorkout ? 1 : 0);

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* ── Section Header ── */}
      <div className="flex items-center justify-between px-1 pt-1">
        <div
          onClick={() => {
            triggerHaptic('light');
            setIsEventPopupOpen(true);
          }}
          className="flex items-center gap-2 cursor-pointer group active:scale-[0.99] transition-transform touch-manipulation"
          title="Open today's event schedule"
        >
          <div
            className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center transition-colors shadow-sm"
            style={{ color: 'var(--app-accent-text, #64D2FF)' }}
          >
            <CalendarDots size={18} weight="duotone" />
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-white tracking-tight leading-none transition-colors">
              Synced Schedule & Calendar
            </h2>
            <p className="text-[11.5px] text-[rgba(235,235,245,0.62)] mt-0.5">
              Tap to view today's events & schedule
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!isToday(selectedDate) && (
            <button
              type="button"
              onClick={handleGoToday}
              className="px-2.5 py-1 rounded-full text-[11px] font-bold active:scale-95 transition-transform cursor-pointer"
              style={{
                backgroundColor: 'var(--app-accent-soft, rgba(10, 132, 255, 0.14))',
                color: 'var(--app-accent-text, #64D2FF)',
              }}
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* ── Calendar Liquid Chassis ── */}
      <div className="glass-card p-4 flex flex-col gap-4">
        {/* Month Navigation Row */}
        <div className="flex items-center justify-between">
          <div className="text-[16px] font-bold text-white tracking-tight">
            {format(currentMonth, 'MMMM yyyy')}
          </div>

          <div className="h-8 px-1 rounded-full glass-grouped-toolbar inline-flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:text-white active:scale-90 transition-transform cursor-pointer"
              style={{ color: 'var(--app-accent-text, #64D2FF)' }}
              aria-label="Previous Month"
            >
              <CaretLeft size={14} weight="bold" />
            </button>
            <div className="w-[1px] h-3 bg-white/15" />
            <button
              type="button"
              onClick={handleNextMonth}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:text-white active:scale-90 transition-transform cursor-pointer"
              style={{ color: 'var(--app-accent-text, #64D2FF)' }}
              aria-label="Next Month"
            >
              <CaretRight size={14} weight="bold" />
            </button>
          </div>
        </div>

        {/* Weekday Labels */}
        <div className="grid grid-cols-7 text-center">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => (
            <span
              key={idx}
              className="text-[11px] font-bold uppercase"
              style={{
                color:
                  idx >= 5
                    ? 'color-mix(in srgb, var(--app-accent-text, #64D2FF) 55%, rgba(235,235,245,0.65))'
                    : 'rgba(235,235,245,0.48)',
              }}
            >
              {day}
            </span>
          ))}
        </div>

        {/* Month Grid */}
        <div className="grid grid-cols-7 gap-y-1.5 gap-x-1 text-center">
          {calendarDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const dayOfWeekName = format(day, 'EEEE');
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isCurrentDay = isToday(day);
            const isSelected = isSameDay(day, selectedDate);

            // Sync indicators
            const syncEntry = dateMap.get(dateStr);
            const dayClasses = timetableByDay.get(dayOfWeekName.toLowerCase()) || [];

            const hasTasks = syncEntry && syncEntry.tasks.length > 0;
            const hasClasses = dayClasses.length > 0;
            const hasOutings = syncEntry && syncEntry.outings.length > 0;
            const hasWorkout = syncEntry?.hasWorkout;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedDate(day);
                }}
                className={`relative flex flex-col items-center justify-center h-10 rounded-2xl transition-transform duration-100 active:scale-[0.92] cursor-pointer select-none ${
                  !isCurrentMonth ? 'opacity-25' : 'opacity-100'
                }`}
              >
                {/* Active Day Liquid Droplet Indicator (Crystal Glass + Unified Theme Accent) */}
                {isSelected && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 rounded-2xl -z-10"
                    style={{
                      background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, color-mix(in srgb, var(--app-accent, #0A84FF) 20%, rgba(28, 28, 34, 0.96)) 100%)',
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.55)',
                    }}
                  />
                )}
                {!isSelected && isCurrentDay && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0.5 rounded-2xl -z-10"
                    style={{ backgroundColor: 'var(--app-accent-soft, rgba(10, 132, 255, 0.12))' }}
                  />
                )}

                {/* Day Number: Crisp Readable Typography */}
                <span
                  className={`text-[13px] tabular-nums leading-none ${
                    isCurrentDay
                      ? 'font-black'
                      : isSelected
                      ? 'text-white font-bold'
                      : 'text-[rgba(235,235,245,0.88)] font-semibold'
                  }`}
                  style={isCurrentDay ? { color: 'var(--app-accent-text, #64D2FF)' } : undefined}
                >
                  {format(day, 'd')}
                </span>

                {/* Sync Event Multi-Dots */}
                <div className="flex items-center justify-center gap-1 mt-1 h-1.5">
                  {syncEntry && syncEntry.events && syncEntry.events.length > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#5E5CE6] shrink-0" />
                  )}
                  {hasTasks && <span className="w-1.5 h-1.5 rounded-full bg-[#0A84FF] shrink-0" />}
                  {hasClasses && <span className="w-1.5 h-1.5 rounded-full bg-[#BF5AF2] shrink-0" />}
                  {hasOutings && <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] shrink-0" />}
                  {hasWorkout && <span className="w-1.5 h-1.5 rounded-full bg-[#FF9F0A] shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 pt-2 border-t border-white/[0.06] text-[11px] text-[rgba(235,235,245,0.55)] font-medium">
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0A84FF]" />
            <span>Tasks</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5E5CE6]" />
            <span>Classes</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#30D158]" />
            <span>Outings</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF9F0A]" />
            <span>Workout</span>
          </div>
        </div>
      </div>

      {/* ── Selected Day Agenda Breakdown ── */}
      <div className="glass-card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-[rgba(235,235,245,0.60)] uppercase tracking-wider">
              {isToday(selectedDate) ? 'Today' : selectedDayName}
            </div>
            <div className="text-[17px] font-bold text-white tracking-tight">
              {format(selectedDate, 'EEEE, MMMM d')}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setIsAddingTask((prev) => !prev);
            }}
            className="px-3 py-1.5 rounded-full glass-nav nav-rim-light flex items-center gap-1.5 text-[12px] font-semibold active:scale-95 transition-[transform,opacity,background-color,color]"
            style={{ color: 'var(--app-accent-text, #64D2FF)' }}
          >
            <Plus size={14} weight="bold" />
            <span>Add Task</span>
          </button>
        </div>

        {/* Quick Task Creation Input */}
        <AnimatePresence>
          {isAddingTask && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleAddTask}
              className="flex items-center gap-2 overflow-hidden pt-1"
            >
              <input
                type="text"
                autoFocus
                placeholder={`New task for ${format(selectedDate, 'MMM d')}...`}
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                className="flex-1 h-9 px-3.5 rounded-xl bg-white/[0.08] text-[13.5px] text-white placeholder-[rgba(235,235,245,0.35)] focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-xl text-white text-[12.5px] font-bold active:scale-95 transition-[transform,opacity,background-color,color] shadow-sm"
                style={{
                  background: 'var(--preset-gradient, linear-gradient(135deg, #0A84FF 0%, #38A3FF 100%))',
                }}
              >
                Save
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Items List */}
        <div className="flex flex-col gap-2 pt-1">
          {totalItemsCount === 0 ? (
            <div className="py-4 text-center text-[12.5px] text-[rgba(235,235,245,0.45)] italic">
              No tasks, classes, or events scheduled for this day.
            </div>
          ) : (
            <>
              {/* Calendar Events */}
              {selectedDayEvents.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => navigate('/calendar')}
                  className="p-3 rounded-2xl bg-[#18181A] flex items-center justify-between gap-3 cursor-pointer hover:bg-[#202024] active:scale-[0.99] transition-[transform,opacity,background-color,color] select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: ev.color || '#5E5CE6' }}
                    />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-white leading-tight truncate">
                        {ev.title}
                      </div>
                      <div className="text-[11.5px] text-[rgba(235,235,245,0.55)] flex items-center gap-2 mt-0.5 font-mono">
                        <span>{ev.isAllDay ? 'All-Day' : `${ev.startTime || '10:00'} – ${ev.endTime || '11:00'}`}</span>
                        {ev.description && <span className="truncate">· {ev.description}</span>}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 uppercase tracking-wider"
                    style={{
                      backgroundColor: `${ev.color || '#5E5CE6'}20`,
                      color: ev.color || '#5E5CE6',
                    }}
                  >
                    {ev.category}
                  </span>
                </div>
              ))}

              {/* Tasks */}
              {selectedDayTasks.map((t) => (
                <div
                  key={t.id}
                  onClick={() => handleToggleTask(t.id)}
                  className="p-3 rounded-2xl bg-[#18181A] flex items-start gap-3 cursor-pointer hover:bg-[#202024] active:scale-[0.99] transition-[transform,opacity,background-color,color] select-none"
                >
                  <div className="text-lg mt-0.5">
                    <CheckCircle
                      weight={t.completed ? 'fill' : 'regular'}
                      style={t.completed ? { color: 'var(--app-accent-text, #64D2FF)' } : undefined}
                      className={t.completed ? '' : 'text-[rgba(235,235,245,0.40)]'}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-[13.5px] font-medium leading-tight ${
                        t.completed
                          ? 'line-through text-[rgba(235,235,245,0.40)]'
                          : 'text-white'
                      }`}
                    >
                      {t.text}
                    </div>
                    {t.subtask && (
                      <div className="text-[11.5px] text-[rgba(235,235,245,0.50)] mt-0.5 truncate">
                        {t.subtask}
                      </div>
                    )}
                  </div>
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full glass-flat shrink-0"
                    style={{ color: 'var(--app-accent-text, #64D2FF)' }}
                  >
                    Task
                  </span>
                </div>
              ))}

              {/* Classes / Timetable Blocks */}
              {selectedDayClasses.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-2xl bg-[#18181A] flex items-center justify-between gap-3 select-none"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center shrink-0"
                      style={{ color: 'var(--app-accent-text, #64D2FF)' }}
                    >
                      <GraduationCap size={18} weight="duotone" />
                    </div>
                    <div>
                      <div className="text-[13.5px] font-semibold text-white leading-tight">
                        {c.subject}
                      </div>
                      <div className="text-[11.5px] text-[rgba(235,235,245,0.55)] flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock size={12} />
                          {c.startTime} - {c.endTime}
                        </span>
                        {c.room && <span>· Room {c.room}</span>}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full glass-flat shrink-0"
                    style={{ color: 'var(--app-accent-text, #64D2FF)' }}
                  >
                    Class
                  </span>
                </div>
              ))}

              {/* Gym Workout Split */}
              {selectedDayWorkout && (
                <div className="p-3 rounded-2xl bg-[#18181A] flex items-center justify-between gap-3 select-none">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center shrink-0"
                      style={{ color: 'var(--app-accent-text, #64D2FF)' }}
                    >
                      <Barbell size={18} weight="duotone" />
                    </div>
                    <div>
                      <div className="text-[13.5px] font-semibold text-white leading-tight">
                        {selectedDayWorkout.name}
                      </div>
                      <div className="text-[11.5px] text-[rgba(235,235,245,0.55)] mt-0.5">
                        {selectedDayWorkout.isDone ? 'Completed' : 'Planned workout routine'}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full glass-flat shrink-0"
                    style={{ color: 'var(--app-accent-text, #64D2FF)' }}
                  >
                    Gym
                  </span>
                </div>
              )}

              {/* Outings */}
              {selectedDayOutings.map((o) => (
                <div
                  key={o.id}
                  className="p-3 rounded-2xl bg-[#18181A] flex items-center justify-between gap-3 select-none"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center shrink-0"
                      style={{ color: 'var(--app-accent-text, #64D2FF)' }}
                    >
                      <MapPin size={18} weight="duotone" />
                    </div>
                    <div>
                      <div className="text-[13.5px] font-semibold text-white leading-tight">
                        {o.name}
                      </div>
                      <div className="text-[11.5px] text-[rgba(235,235,245,0.55)] mt-0.5">
                        {o.place || 'Outing plan'} · {o.participantIds?.length || 1} people
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full glass-flat shrink-0"
                    style={{ color: 'var(--app-accent-text, #64D2FF)' }}
                  >
                    Outing
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* ── Today's Event Schedule Popup ── */}
      {updateData && hasOpenedEventPopup && (
        <CalendarQuickPopup
          isOpen={isEventPopupOpen}
          onClose={() => setIsEventPopupOpen(false)}
          data={data}
          updateData={updateData}
        />
      )}
    </div>
  );
}

export default React.memo(HomeCalendarSync);
