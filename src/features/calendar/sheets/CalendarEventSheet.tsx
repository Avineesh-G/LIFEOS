import React, { useState, useEffect } from 'react';
import { CalendarBlank, X, Tag, WarningCircle, Trash } from '@phosphor-icons/react';
import { Sheet } from '../../../ui';
import { triggerHaptic } from '../../../utils/haptics';
import type { CalendarEvent, CalendarCategory } from '../../../types';
import { CALENDAR_CATEGORIES, NOTIFICATION_LEAD_OPTIONS } from '../constants';

// ── Section 1: Create / Edit Calendar Event Sheet ───────────────────────────
export interface CalendarEventSheetProps {
  isOpen: boolean;
  onClose: () => void;
  editingEvent: CalendarEvent | null;
  defaultDateStr: string;
  prefilledHour?: number;
  onSave: (payload: {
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
  }) => Promise<void>;
  onDelete: (eventId: string) => Promise<void>;
}

export default function CalendarEventSheet({
  isOpen,
  onClose,
  editingEvent,
  defaultDateStr,
  prefilledHour,
  onSave,
  onDelete,
}: CalendarEventSheetProps) {
  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventDate, setEventDate] = useState(defaultDateStr);
  const [isAllDay, setIsAllDay] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [selectedCategory, setSelectedCategory] = useState<CalendarCategory>('general');
  const [notificationLead, setNotificationLead] = useState<number>(20);
  const [syncToTimeline, setSyncToTimeline] = useState(false);
  const [syncToTasks, setSyncToTasks] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    if (editingEvent) {
      setEventTitle(editingEvent.title);
      setEventDescription(editingEvent.description || '');
      setEventDate(editingEvent.date);
      setIsAllDay(Boolean(editingEvent.isAllDay));
      setStartTime(editingEvent.startTime || '10:00');
      setEndTime(editingEvent.endTime || '11:00');
      setSelectedCategory(editingEvent.category || 'general');
      setNotificationLead(
        typeof editingEvent.notificationLeadMinutes === 'number' ? editingEvent.notificationLeadMinutes : 20
      );
      setSyncToTimeline(Boolean(editingEvent.syncToTimeline));
      setSyncToTasks(Boolean(editingEvent.syncToTasks));
    } else {
      setEventTitle('');
      setEventDescription('');
      setEventDate(defaultDateStr);
      setIsAllDay(false);
      if (typeof prefilledHour === 'number') {
        const hStr = String(prefilledHour).padStart(2, '0');
        const endHStr = String(Math.min(23, prefilledHour + 1)).padStart(2, '0');
        setStartTime(`${hStr}:00`);
        setEndTime(`${endHStr}:00`);
      } else {
        setStartTime('10:00');
        setEndTime('11:00');
      }
      setSelectedCategory('general');
      setNotificationLead(20);
      setSyncToTimeline(false);
      setSyncToTasks(false);
    }
  }, [isOpen, editingEvent, defaultDateStr, prefilledHour]);

  const handleSubmit = async () => {
    if (!eventTitle.trim()) {
      setFormError('Please enter an event title');
      triggerHaptic('error');
      return;
    }
    triggerHaptic('save');
    await onSave({
      editingEventId: editingEvent?.id || null,
      title: eventTitle.trim(),
      description: eventDescription.trim(),
      date: eventDate,
      isAllDay,
      startTime,
      endTime,
      category: selectedCategory,
      notificationLead,
      syncToTimeline,
      syncToTasks,
    });
    onClose();
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} detent="full">
      <div className="space-y-3.5 pt-1 pb-4 select-none font-sans text-left">
        <div className="flex items-center justify-between pb-2.5">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center"
              style={{ color: 'var(--app-accent-text, #93C5FD)' }}
            >
              <CalendarBlank size={17} weight="duotone" />
            </div>
            <h2 className="text-sm font-bold text-white tracking-tight">
              {editingEvent ? 'Edit Event' : 'New Calendar Event'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full glass-tile text-white/70 hover:text-white flex items-center justify-center active:scale-90"
          >
            <X size={15} weight="bold" />
          </button>
        </div>

        {formError && (
          <div className="p-2.5 rounded-xl bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)] text-xs flex items-center gap-2">
            <WarningCircle size={15} weight="fill" className="shrink-0 text-[var(--app-accent-text,#93C5FD)]" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-white/70 mb-1">
            Event Title <span style={{ color: 'var(--app-accent-text, #93C5FD)' }}>*</span>
          </label>
          <input
            type="text"
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            placeholder="e.g. Operating Systems Exam, Team Sync"
            className="w-full px-3.5 py-2.5 rounded-xl glass-tile text-xs text-white placeholder:text-white/30 focus:outline-none"
            autoFocus
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-white/70 mb-1">Date</label>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl glass-tile text-xs text-white [color-scheme:dark] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-white/70 mb-1">Reminder</label>
            <select
              value={notificationLead}
              onChange={(e) => setNotificationLead(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl glass-tile text-xs text-white [color-scheme:dark] focus:outline-none"
            >
              {NOTIFICATION_LEAD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#1C1C1E] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-3 rounded-2xl glass-tile space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-white/80">All-Day Event</label>
            <input
              type="checkbox"
              checked={isAllDay}
              onChange={(e) => setIsAllDay(e.target.checked)}
              className="w-4 h-4 accent-[#818CF8] rounded cursor-pointer"
            />
          </div>

          {!isAllDay && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10.5px] font-semibold text-white/60 mb-0.5">Start Time</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl glass-flat text-xs text-white [color-scheme:dark] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-white/60 mb-0.5">End Time</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl glass-flat text-xs text-white [color-scheme:dark] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-white/70 mb-1 flex items-center gap-1">
            <Tag size={12} weight="bold" />
            <span>Category</span>
          </label>
          <div className="flex flex-wrap gap-1">
            {CALENDAR_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedCategory(cat.key);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-[transform,opacity,background-color,color] cursor-pointer ${
                  selectedCategory === cat.key ? 'glass-nav text-white shadow-sm' : 'glass-flat text-white/70'
                }`}
                style={{ color: selectedCategory === cat.key ? '#FFFFFF' : cat.color }}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-white/70 mb-1">Notes (Optional)</label>
          <textarea
            rows={2}
            value={eventDescription}
            onChange={(e) => setEventDescription(e.target.value)}
            placeholder="Notes, topics, or links..."
            className="w-full px-3.5 py-2 rounded-xl glass-tile text-xs text-white placeholder:text-white/30 focus:outline-none resize-none"
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          {editingEvent && (
            <button
              type="button"
              onClick={() => {
                onDelete(editingEvent.id);
                onClose();
              }}
              className="p-3 rounded-xl bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)] active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer"
              title="Delete Event"
            >
              <Trash size={16} weight="bold" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl glass-tile text-xs font-bold text-white/80 active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer text-center"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            className="flex-[2] py-3 rounded-xl text-xs font-bold text-white active:scale-95 transition-[transform,opacity,background-color,color] shadow-lg cursor-pointer text-center"
            style={{ background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }}
          >
            {editingEvent ? 'Update Event' : 'Save Event'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

