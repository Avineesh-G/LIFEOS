import React from 'react';
import { format, isToday } from 'date-fns';
import { Plus, Clock, Bell, CheckCircle, Circle } from '@phosphor-icons/react';
import type { CalendarEvent, Task, TimetableBlock } from '../../../types';

// ── Section 1: Chronological Schedule / Agenda View ─────────────────────────
export interface CalendarScheduleViewProps {
  selectedDate: Date;
  selectedEvents: CalendarEvent[];
  selectedTasks: Task[];
  selectedClasses: TimetableBlock[];
  onOpenCreate: () => void;
  onOpenEdit: (ev: CalendarEvent) => void;
  onToggleTask: (taskId: string) => void;
}

export default function CalendarScheduleView({
  selectedDate,
  selectedEvents,
  selectedTasks,
  selectedClasses,
  onOpenCreate,
  onOpenEdit,
  onToggleTask,
}: CalendarScheduleViewProps) {
  return (
    <div className="space-y-3.5">
      <div className="p-3 rounded-2xl glass-card flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <span>{format(selectedDate, 'EEEE, d MMMM')}</span>
            {isToday(selectedDate) && (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                  color: 'var(--app-accent-text, #E28BA4)',
                }}
              >
                Today
              </span>
            )}
          </h3>
          <p className="text-[11px] text-white/50 mt-0.5">
            {selectedEvents.length + selectedTasks.length + selectedClasses.length} item(s)
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          className="flex items-center gap-1 px-2.5 py-1 rounded-xl glass-tile text-xs font-bold text-white active:scale-95"
        >
          <Plus size={14} weight="bold" />
          <span>Add</span>
        </button>
      </div>

      <div className="space-y-1.5">
        {selectedEvents.map((ev) => (
          <div
            key={ev.id}
            onClick={() => onOpenEdit(ev)}
            className="p-3 rounded-2xl glass-tile flex items-start gap-2.5 cursor-pointer active:scale-[0.99]"
          >
            <div className="w-1 h-8 rounded-full shrink-0" style={{ backgroundColor: 'var(--app-accent, #B54B6B)' }} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold truncate leading-tight" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                  {ev.title}
                </h4>
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase shrink-0"
                  style={{
                    backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                    color: 'var(--app-accent-text, #E28BA4)',
                  }}
                >
                  {ev.category}
                </span>
              </div>
              {ev.description && <p className="text-[11px] text-white/60 mt-0.5 line-clamp-1">{ev.description}</p>}
              <div className="flex items-center gap-2.5 text-[10px] text-white/40 font-mono mt-1">
                <span className="flex items-center gap-1">
                  <Clock size={11} weight="bold" />
                  {ev.isAllDay ? 'All-Day' : `${ev.startTime || '10:00'} – ${ev.endTime || '11:00'}`}
                </span>
                {ev.notificationLeadMinutes !== -1 && (
                  <span className="flex items-center gap-1" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                    <Bell size={11} weight="fill" />
                    {ev.notificationLeadMinutes}m
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}

        {selectedTasks.map((t) => (
          <div
            key={t.id}
            onClick={() => onToggleTask(t.id)}
            className="p-3 rounded-2xl glass-tile flex items-center justify-between gap-2.5 cursor-pointer select-none"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <button
                type="button"
                className={`shrink-0 ${t.completed ? '' : 'text-white/30'}`}
                style={t.completed ? { color: 'var(--app-accent-text, #E28BA4)' } : undefined}
              >
                {t.completed ? <CheckCircle size={18} weight="fill" /> : <Circle size={18} weight="bold" />}
              </button>
              <p className={`text-xs font-semibold truncate ${t.completed ? 'line-through text-white/40' : 'text-white'}`}>
                {t.text}
              </p>
            </div>
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 uppercase"
              style={{
                backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                color: 'var(--app-accent-text, #E28BA4)',
              }}
            >
              To-Do
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

