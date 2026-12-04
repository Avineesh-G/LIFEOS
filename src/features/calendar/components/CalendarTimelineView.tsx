import React from 'react';
import { format, isSameDay, isToday } from 'date-fns';
import { Plus } from '@phosphor-icons/react';
import type { CalendarEvent, TimetableBlock } from '../../../types';
import { TIMELINE_HOURS } from '../constants';
import type { DateMapEntry } from './CalendarMonthView';

// ── Section 1: 7-Day Week Strip & Hourly Timeline View ──────────────────────
export interface CalendarTimelineViewProps {
  selectedDate: Date;
  weekStripDays: Date[];
  dateMap: Map<string, DateMapEntry>;
  selectedEvents: CalendarEvent[];
  selectedClasses: TimetableBlock[];
  onSelectDay: (day: Date) => void;
  onOpenCreate: (prefilledHour?: number) => void;
  onOpenEdit: (ev: CalendarEvent) => void;
}

export default function CalendarTimelineView({
  selectedDate,
  weekStripDays,
  dateMap,
  selectedEvents,
  selectedClasses,
  onSelectDay,
  onOpenCreate,
  onOpenEdit,
}: CalendarTimelineViewProps) {
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-7 gap-1 p-1.5 rounded-2xl glass-card text-center">
        {weekStripDays.map((day) => {
          const isSelected = isSameDay(day, selectedDate);
          const isTodayDay = isToday(day);
          const dayStr = format(day, 'yyyy-MM-dd');
          const entry = dateMap.get(dayStr);
          const hasItems = (entry?.events?.length || 0) + (entry?.tasks?.length || 0) > 0;

          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => onSelectDay(day)}
              className={`py-1.5 rounded-xl flex flex-col items-center justify-center transition-[transform,opacity,background-color,color] cursor-pointer ${
                isSelected ? 'droplet-active shadow-sm' : 'hover:bg-white/[0.05]'
              }`}
            >
              <span className="text-[10px] font-bold text-white/40 uppercase">{format(day, 'EEE')}</span>
              <span
                className={`text-xs mt-0.5 tabular-nums ${
                  isTodayDay ? 'font-black' : isSelected ? 'text-white font-bold' : 'text-white/80 font-medium'
                }`}
                style={isTodayDay ? { color: 'var(--app-accent-text, #E28BA4)' } : undefined}
              >
                {format(day, 'd')}
              </span>
              {hasItems && <span className="w-1.5 h-1.5 rounded-full bg-[#E28BA4] mt-0.5" />}
            </button>
          );
        })}
      </div>

      <div className="rounded-[24px] glass-card p-3 relative shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between pb-2 mb-1">
          <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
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
          <button
            type="button"
            onClick={() => onOpenCreate()}
            className="w-7 h-7 rounded-full glass-tile flex items-center justify-center text-white active:scale-90"
          >
            <Plus size={14} weight="bold" />
          </button>
        </div>

        <div className="relative pt-1 space-y-2">
          {TIMELINE_HOURS.map((hour) => {
            const hourFormatted = `${String(hour).padStart(2, '0')}:00`;
            const eventsThisHour = selectedEvents.filter((ev) => {
              if (!ev.startTime) return false;
              const [h] = ev.startTime.split(':').map(Number);
              return h === hour;
            });

            const classesThisHour = selectedClasses.filter((cls) => {
              if (!cls.startTime) return false;
              const [h] = cls.startTime.split(':').map(Number);
              return h === hour;
            });

            return (
              <div
                key={hour}
                onClick={() => onOpenCreate(hour)}
                className="flex items-start gap-2.5 min-h-[46px] group cursor-pointer pt-0.5"
              >
                <div className="w-10 text-right shrink-0 pt-0.5">
                  <span className="text-[11px] font-mono font-semibold text-white/40 group-hover:text-white/80 transition-colors">
                    {hourFormatted}
                  </span>
                </div>

                <div className="flex-1 pt-1 min-h-[42px] space-y-1.5">
                  {eventsThisHour.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEdit(ev);
                      }}
                      className="p-2 rounded-xl glass-tile flex items-center justify-between gap-2 shadow-sm"
                    >
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold truncate leading-tight" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                          {ev.title}
                        </h4>
                        <p className="text-[10px] text-white/50 font-mono">
                          {ev.startTime} – {ev.endTime || '1h'}
                        </p>
                      </div>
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
                  ))}

                  {classesThisHour.map((cls) => (
                    <div
                      key={cls.id}
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 rounded-xl glass-tile flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold truncate" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                          {cls.subject}
                        </h4>
                        <p className="text-[10px] text-white/50 font-mono">
                          {cls.startTime} – {cls.endTime}
                        </p>
                      </div>
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase"
                        style={{
                          backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                          color: 'var(--app-accent-text, #E28BA4)',
                        }}
                      >
                        Class
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

