import React from 'react';
import { format, isSameMonth, isSameDay, isToday } from 'date-fns';
import { Plus, CheckCircle, Circle, GraduationCap } from '@phosphor-icons/react';
import type { CalendarEvent, CalendarCategory, Task, TimetableBlock, WorkoutLog } from '../../../types';

export interface DateMapEntry {
  events: CalendarEvent[];
  tasks: Task[];
  classes: TimetableBlock[];
  hasWorkout: boolean;
}

// ── Section 1: Month Grid & Selected Day Agenda ─────────────────────────────
export interface CalendarMonthViewProps {
  currentMonth: Date;
  selectedDate: Date;
  calendarDays: Date[];
  dateMap: Map<string, DateMapEntry>;
  categoryFilter: CalendarCategory | 'all';
  showAgendaPanel: boolean;
  selectedEvents: CalendarEvent[];
  selectedTasks: Task[];
  selectedClasses: TimetableBlock[];
  selectedWorkout?: WorkoutLog;
  onSelectDay: (day: Date) => void;
  onOpenCreate: (prefilledHour?: number) => void;
  onOpenEdit: (ev: CalendarEvent) => void;
  onToggleTask: (taskId: string) => void;
}

export const CalendarMonthView = React.memo(function CalendarMonthView({
  currentMonth,
  selectedDate,
  calendarDays,
  dateMap,
  categoryFilter,
  showAgendaPanel,
  selectedEvents,
  selectedTasks,
  selectedClasses,
  selectedWorkout,
  onSelectDay,
  onOpenCreate,
  onOpenEdit,
  onToggleTask,
}: CalendarMonthViewProps) {
  return (
    <div className="flex flex-col gap-3.5 sm:gap-4">
      <div className="glass-card p-3.5 sm:p-4 rounded-[26px]">
        <div className="grid grid-cols-7 mb-2 text-center">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => (
            <span
              key={idx}
              className={`text-[11px] font-bold tracking-wider uppercase ${
                idx >= 5 ? 'text-white/30' : 'text-white/50'
              }`}
            >
              {day}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {calendarDays.map((day) => {
            const dayStr = format(day, 'yyyy-MM-dd');
            const entry = dateMap.get(dayStr);
            const inCurrentMonth = isSameMonth(day, currentMonth);
            const isSelected = isSameDay(day, selectedDate);
            const isTodayDay = isToday(day);

            const events = (entry?.events || []).filter((e) =>
              categoryFilter === 'all' ? true : e.category === categoryFilter
            );
            const tasks = entry?.tasks || [];
            const totalItems = events.length + tasks.length + (entry?.hasWorkout ? 1 : 0);

            return (
              <button
                key={day.toISOString()}
                type="button"
                onClick={() => onSelectDay(day)}
                className={`relative flex flex-col items-center justify-between h-[46px] sm:h-[50px] p-1.5 rounded-[15px] transition-[transform,opacity,background-color,color] cursor-pointer select-none touch-manipulation ${
                  isSelected
                    ? 'droplet-active shadow-sm'
                    : inCurrentMonth
                    ? 'glass-tile'
                    : 'opacity-20 hover:opacity-35'
                }`}
              >
                <div className="flex items-center justify-center w-full pt-0.5">
                  <span
                    className={`text-[13px] tabular-nums leading-none ${
                      isTodayDay
                        ? 'font-black'
                        : isSelected
                        ? 'text-white font-bold'
                        : inCurrentMonth
                        ? 'text-white/85 font-semibold'
                        : 'text-white/25 font-normal'
                    }`}
                    style={isTodayDay ? { color: 'var(--app-accent-text, #E28BA4)' } : undefined}
                  >
                    {format(day, 'd')}
                  </span>
                </div>

                <div className="flex items-center justify-center gap-0.5 pb-0.5 h-1.5 w-full">
                  {events.slice(0, 3).map((ev) => (
                    <span
                      key={ev.id}
                      className="w-1.5 h-1.5 rounded-full shrink-0 shadow-sm"
                      style={{ backgroundColor: 'var(--app-accent-text, #E28BA4)' }}
                    />
                  ))}
                  {tasks.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#C96180] shrink-0" />}
                  {entry?.hasWorkout && <span className="w-1.5 h-1.5 rounded-full bg-[#B54B6B] shrink-0" />}
                  {totalItems > 4 && <span className="w-1.5 h-1.5 rounded-full bg-white/40 shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {showAgendaPanel && (
        <div className="glass-card p-3.5 sm:p-4 rounded-[24px] space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-tight">
                {format(selectedDate, 'EEEE, d MMMM')}
              </h2>
              {isToday(selectedDate) && (
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                    color: 'var(--app-accent-text, #E28BA4)',
                  }}
                >
                  Today
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenCreate()}
              className="text-xs font-bold hover:text-white flex items-center gap-1 cursor-pointer active:scale-95 transition-[transform,opacity,background-color,color]"
              style={{ color: 'var(--app-accent-text, #E28BA4)' }}
            >
              <Plus size={14} weight="bold" />
              <span>Add Item</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {selectedEvents.length === 0 &&
            selectedTasks.length === 0 &&
            selectedClasses.length === 0 &&
            !selectedWorkout ? (
              <div className="py-5 text-center rounded-2xl glass-tile text-white/50 text-xs">
                No events or tasks scheduled for this date
              </div>
            ) : (
              <>
                {selectedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => onOpenEdit(ev)}
                    className="p-3 rounded-2xl glass-tile lifeos-contain-item flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-[transform,opacity,background-color,color]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-1 h-7 rounded-full shrink-0"
                        style={{ backgroundColor: 'var(--app-accent, #B54B6B)' }}
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold truncate leading-tight" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                          {ev.title}
                        </h4>
                        <p className="text-[11px] text-white/50 font-mono mt-0.5">
                          {ev.isAllDay ? 'All-Day' : `${ev.startTime || '10:00'} – ${ev.endTime || '11:00'}`}
                          {ev.description ? ` • ${ev.description}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0"
                      style={{
                        backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                        color: 'var(--app-accent-text, #E28BA4)',
                      }}
                    >
                      {ev.category}
                    </span>
                  </div>
                ))}

                {selectedTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => onToggleTask(t.id)}
                    className="p-3 rounded-2xl glass-tile flex items-center justify-between gap-3 cursor-pointer select-none active:scale-[0.99] transition-[transform,opacity,background-color,color]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        className={`shrink-0 transition-colors ${
                          t.completed ? '' : 'text-white/30 hover:text-white/60'
                        }`}
                        style={t.completed ? { color: 'var(--app-accent-text, #E28BA4)' } : undefined}
                      >
                        {t.completed ? <CheckCircle size={18} weight="fill" /> : <Circle size={18} weight="bold" />}
                      </button>
                      <p className={`text-xs font-semibold truncate ${t.completed ? 'line-through text-white/40' : 'text-white'}`}>
                        {t.text}
                      </p>
                    </div>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 uppercase tracking-wider"
                      style={{
                        backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                        color: 'var(--app-accent-text, #E28BA4)',
                      }}
                    >
                      Task
                    </span>
                  </div>
                ))}

                {selectedClasses.map((cls) => (
                  <div key={cls.id} className="p-3 rounded-2xl glass-tile flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-7 h-7 rounded-lg glass-flat flex items-center justify-center shrink-0"
                        style={{ color: 'var(--app-accent-text, #E28BA4)' }}
                      >
                        <GraduationCap size={16} weight="duotone" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold truncate" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                          {cls.subject}
                        </h4>
                        <p className="text-[11px] text-white/50 font-mono mt-0.5">
                          {cls.startTime} – {cls.endTime} {cls.room ? `• Room ${cls.room}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                      style={{
                        backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                        color: 'var(--app-accent-text, #E28BA4)',
                      }}
                    >
                      Class
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default CalendarMonthView;

