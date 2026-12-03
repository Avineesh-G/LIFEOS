import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Task, TimetableBlock, CalendarEvent, NutritionLog, WorkoutLog, WorkoutPlan, LaundryBatch } from '../types';

export const TIMETABLE_CHANNEL_ID = 'lifeos_timetable';
export const TASKS_CHANNEL_ID = 'lifeos_tasks';
export const NUTRITION_CHANNEL_ID = 'lifeos_nutrition';
export const STUDY_CHANNEL_ID = 'lifeos_study';
export const GYM_CHANNEL_ID = 'lifeos_gym';
export const CALENDAR_CHANNEL_ID = 'lifeos_calendar';
export const HYDRATION_CHANNEL_ID = 'lifeos_hydration';
export const LAUNDRY_CHANNEL_ID = 'lifeos_laundry';

export const NOTIFICATION_ICON = 'ic_stat_lifeos';
export const NOTIFICATION_COLOR = '#6366F1';
export const STUDY_TIMER_NOTIF_ID = 88888;
export const FOCUS_COMPLETE_NOTIF_ID = 88889;

let channelCreated = false;
let channelsPromise: Promise<void> | null = null;

async function ensureNotificationChannels(): Promise<void> {
  if (channelCreated || !Capacitor.isNativePlatform()) return;
  if (channelsPromise) return channelsPromise;

  channelsPromise = (async () => {
    try {
      await Promise.all([
        LocalNotifications.createChannel({
          id: TIMETABLE_CHANNEL_ID,
          name: 'Timetable & Classes',
          description: 'Upcoming class and lecture alerts',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#5E5CE6',
        }),
        LocalNotifications.createChannel({
          id: TASKS_CHANNEL_ID,
          name: 'To-Do & Tasks',
          description: 'Fast-track task reminders, deadlines, and completion confirmations',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#0A84FF',
        }),
        LocalNotifications.createChannel({
          id: NUTRITION_CHANNEL_ID,
          name: 'Nutrition & Mess Meals',
          description: 'Mess meal openings and daily nutrition logging reminders',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#FF9F0A',
        }),
        LocalNotifications.createChannel({
          id: STUDY_CHANNEL_ID,
          name: 'Active Study Timer',
          description: 'Ongoing status bar notification showing live focus session timer',
          importance: 3,
          visibility: 1,
          vibration: false,
          lights: false,
          lightColor: '#64D2FF',
        }),
        LocalNotifications.createChannel({
          id: GYM_CHANNEL_ID,
          name: 'Gym & Workouts',
          description: 'Daily training split and workout check-in reminders',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#FF453A',
        }),
        LocalNotifications.createChannel({
          id: HYDRATION_CHANNEL_ID,
          name: 'Hydration Reminders',
          description: 'Water intake reminders during daytime hours',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#64D2FF',
        }),
        LocalNotifications.createChannel({
          id: CALENDAR_CHANNEL_ID,
          name: 'Calendar & Events',
          description: 'Timely alerts for scheduled events and meetings',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#5E5CE6',
        }),
        LocalNotifications.createChannel({
          id: LAUNDRY_CHANNEL_ID,
          name: 'Laundry & Pickup',
          description: 'Dispatch confirmations, pickup checks, and return updates',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#63E6E2',
        }),
      ]);

      channelCreated = true;
    } catch (err) {
      console.warn('[Notifications] Failed to create channels:', err);
    } finally {
      channelsPromise = null;
    }
  })();

  return channelsPromise;
}

let permissionRequestInFlight: Promise<boolean> | null = null;

/**
 * Requests permission directly from the phone operating system to show notifications in the phone notification center.
 * Features strict singleton deduplication so the user is never prompted multiple times on launch.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    // 1. If already granted, return true immediately without triggering any native OS dialog
    const alreadyGranted = await checkNotificationPermission();
    if (alreadyGranted) return true;

    // 2. If a prompt is already in-flight across components, return the existing promise
    if (permissionRequestInFlight) {
      return permissionRequestInFlight;
    }

    permissionRequestInFlight = (async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          await ensureNotificationChannels();
          // Explicitly request display permission only so Android never kicks user to "Alarms & Reminders"
          const status = await (LocalNotifications as any).requestPermissions({ permissions: ['display'] });
          return status.display === 'granted';
        } else if (typeof window !== 'undefined' && 'Notification' in window) {
          const res = await Notification.requestPermission();
          return res === 'granted';
        }
      } catch (err) {
        console.warn('[Notifications] requestPermission error:', err);
      } finally {
        permissionRequestInFlight = null;
      }
      return false;
    })();

    return await permissionRequestInFlight;
  } catch (err) {
    console.warn('[Notifications] requestPermission error:', err);
  }
  return false;
}

/**
 * Requests system permission from the phone OS, and if granted, immediately syncs timetable & task alerts
 * and sends an instant confirmation alert directly into the phone's notification center.
 */
export async function requestAndSyncNotifications(
  data?: any,
  updateData?: (partial: any) => Promise<any>
): Promise<boolean> {
  const granted = await requestNotificationPermission();
  if (granted) {
    if (updateData && data) {
      try {
        await updateData({
          settings: {
            ...data.settings,
            notificationsEnabled: true,
            timetableNotificationsEnabled: true,
            taskNotificationsEnabled: true,
            nutritionNotificationsEnabled: true,
          },
        });
      } catch (e) {
        console.warn('[Notifications] Failed to update settings:', e);
      }
    }

    // Schedule in non-blocking background queue
    setTimeout(() => {
      if (data?.timetable) {
        syncTimetableNotifications(data.timetable, data.settings?.notificationLeadMinutes || 10);
      }
      if (data?.tasks) {
        syncTaskNotifications(data.tasks, data.settings?.notificationLeadMinutes || 10);
      }
      syncNutritionNotifications();
    }, 50);

    // Fire instant alert with app logo into the actual phone notification center ONCE on first grant
    if (!localStorage.getItem('lifeos_initial_test_notif_sent')) {
      localStorage.setItem('lifeos_initial_test_notif_sent', 'true');
      await sendInstantTestNotification(
        'LifeOS Notifications Active',
        'Timetable, TO-DO, Nutrition alerts, and Study timer will appear here with the LifeOS logo.'
      );
    }
    return true;
  }
  return false;
}

/**
 * Checks if notification permission is currently granted.
 */
export async function checkNotificationPermission(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const status = await LocalNotifications.checkPermissions();
      return status.display === 'granted';
    } else if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission === 'granted';
    }
  } catch (err) {
    console.warn('[Notifications] checkPermission error:', err);
  }
  return false;
}

/**
 * Helper to generate a 32-bit positive integer ID for Capacitor notifications
 */
function hashStringToInt(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash % 2147483647);
}

const DAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

/**
 * Schedules timetable class alerts in the Android Notification Center:
 * 1) Exactly 20 minutes before class starts (pre-event alert)
 * 2) Exactly 1 minute after class starts (start confirmation alert)
 * Uses exact RTC_WAKEUP alarms (setExactAndAllowWhileIdle) with wakeful lock to prevent delays.
 */
export async function syncTimetableNotifications(
  blocks: TimetableBlock[],
  _leadMinutes?: number
): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return 0;

  await ensureNotificationChannels();

  try {
    const pending = await LocalNotifications.getPending();
    const timetableNotifications = pending.notifications.filter(n =>
      n.extra?.type === 'timetable'
    );
    if (timetableNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: timetableNotifications });
    }

    const now = new Date();
    const currentDay = now.getDay();
    const notificationsToSchedule: any[] = [];

    // Schedule for next 14 days
    for (const block of blocks) {
      if (!block.startTime || !block.day) continue;
      const targetDay = DAY_MAP[block.day];
      if (targetDay === undefined) continue;

      const [hours, minutes] = block.startTime.split(':').map(Number);
      if (isNaN(hours) || isNaN(minutes)) continue;

      let dayDiff = targetDay - currentDay;
      if (dayDiff < 0) dayDiff += 7;

      for (let week = 0; week < 2; week++) {
        const scheduledTime = new Date(now);
        scheduledTime.setDate(now.getDate() + dayDiff + week * 7);
        scheduledTime.setHours(hours, minutes, 0, 0);

        const dateKey = scheduledTime.toISOString().slice(0, 10);

        // ── 1. Alert exactly 20 minutes BEFORE event starts ──
        const preTriggerTime = new Date(scheduledTime.getTime() - 20 * 60 * 1000);
        if (preTriggerTime.getTime() > now.getTime() + 15 * 1000) {
          const preNotifId = hashStringToInt(`tt_pre20_${block.id}_${dateKey}`);
          let bodyText = `Starts at ${block.startTime} — head over in 20m`;
          if (block.room) bodyText += ` · Room ${block.room}`;
          if (block.teacher) bodyText += ` · ${block.teacher}`;

          notificationsToSchedule.push({
            id: preNotifId,
            title: `Class in 20m: ${block.subject || 'Lecture'}`,
            body: bodyText,
            channelId: TIMETABLE_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#5E5CE6',
            isExactNotification: true,
            schedule: { at: preTriggerTime, allowWhileIdle: true },
            extra: {
              type: 'timetable',
              route: '/timetable',
              phase: 'pre20',
              blockId: block.id,
              subject: block.subject,
            },
          });
        }

        // ── 2. Alert exactly 1 minute AFTER event starts ──
        const postTriggerTime = new Date(scheduledTime.getTime() + 1 * 60 * 1000);
        if (postTriggerTime.getTime() > now.getTime() + 15 * 1000) {
          const postNotifId = hashStringToInt(`tt_post1_${block.id}_${dateKey}`);
          let bodyText = `In session now (${block.startTime})`;
          if (block.room) bodyText += ` · Room ${block.room}`;
          if (block.teacher) bodyText += ` · ${block.teacher}`;

          notificationsToSchedule.push({
            id: postNotifId,
            title: `Class Starting: ${block.subject || 'Lecture'}`,
            body: bodyText,
            channelId: TIMETABLE_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#5E5CE6',
            isExactNotification: true,
            schedule: { at: postTriggerTime, allowWhileIdle: true },
            extra: {
              type: 'timetable',
              route: '/timetable',
              phase: 'post1',
              blockId: block.id,
              subject: block.subject,
            },
          });
        }
      }
    }

    if (notificationsToSchedule.length > 0) {
      const capped = notificationsToSchedule.slice(0, 64);
      await LocalNotifications.schedule({ notifications: capped });
      return capped.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing timetable notifications:', err);
  }
  return 0;
}

export type TaskNotificationStateKind = 'empty' | 'pending' | 'all_done';

export interface TaskNotificationStatus {
  kind: TaskNotificationStateKind;
  title: string;
  body: string;
  pendingCount: number;
  completedTodayCount: number;
}

function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatTaskListSummary(tasks: Task[]): string {
  const names = tasks
    .map((t) => String(t?.text || (t as { title?: string })?.title || '').trim())
    .filter(Boolean);
  if (names.length === 0) return 'your planned items';
  if (names.length <= 3) return names.join(', ');
  return `${names.slice(0, 3).join(', ')} +${names.length - 3} more`;
}

export function evaluateTodayTaskNotificationState(
  tasks: Task[],
  now: Date = new Date()
): TaskNotificationStatus {
  const todayStr = toLocalDateKey(now);
  const pendingToday = tasks.filter(
    (t) => !t.completed && (t.dueDate || t.date) <= todayStr
  );
  const completedToday = tasks.filter(
    (t) =>
      t.completed &&
      ((t.completedAt && t.completedAt.startsWith(todayStr)) ||
        (t.dueDate || t.date) === todayStr)
  );

  if (pendingToday.length === 0 && completedToday.length === 0) {
    return {
      kind: 'empty',
      title: 'No Tasks Planned Today',
      body: 'You have not added any To-Do tasks yet. Add today’s priorities so nothing slips.',
      pendingCount: 0,
      completedTodayCount: 0,
    };
  }

  if (pendingToday.length > 0) {
    const summary = formatTaskListSummary(pendingToday);
    return {
      kind: 'pending',
      title:
        pendingToday.length === 1
          ? 'Pending Task Reminder'
          : `${pendingToday.length} Tasks Pending Today`,
      body: `You have your following tasks pending: ${summary}`,
      pendingCount: pendingToday.length,
      completedTodayCount: completedToday.length,
    };
  }

  return {
    kind: 'all_done',
    title: 'All Done for the Day',
    body: `You completed all ${completedToday.length} task${completedToday.length === 1 ? '' : 's'} today — all done for the day, take rest!`,
    pendingCount: 0,
    completedTodayCount: completedToday.length,
  };
}

function dispatchTaskNotificationState(status: TaskNotificationStatus) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('lifeos:task-notification-state', { detail: status })
  );
}

function triggerWebNotificationFallback(title: string, body: string, tag: string) {
  try {
    if (
      !Capacitor.isNativePlatform() &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(title, { body, tag });
    }
  } catch {}
}

/**
 * Fast-track immediate notification when user creates/updates pending tasks.
 */
export async function sendInstantTaskPendingNotification(
  tasks: Task[]
): Promise<boolean> {
  const status = evaluateTodayTaskNotificationState(tasks);
  dispatchTaskNotificationState(status);
  if (status.kind !== 'pending') return false;

  try {
    localStorage.removeItem(`lifeos_task_all_done_sent_${toLocalDateKey(new Date())}`);
  } catch {}

  if (!Capacitor.isNativePlatform()) {
    triggerWebNotificationFallback(status.title, status.body, 'lifeos_task_pending');
    return true;
  }

  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return false;
  await ensureNotificationChannels();

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: hashStringToInt(`task_fast_pending_${Date.now()}`),
          title: status.title,
          body: status.body,
          channelId: TASKS_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#0A84FF',
          isExactNotification: true,
          schedule: { at: new Date(Date.now() + 25), allowWhileIdle: true },
          extra: {
            type: 'task',
            route: '/tasks',
            phase: 'fast_pending',
          },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[Notifications] Fast-track pending notification failed:', err);
    return false;
  }
}

/**
 * Fast-track celebratory notification when all of today's tasks are completed.
 */
export async function sendInstantTaskAllDoneNotification(
  completedCount: number
): Promise<boolean> {
  const todayStr = toLocalDateKey(new Date());
  const status: TaskNotificationStatus = {
    kind: 'all_done',
    title: 'All Done for the Day',
    body: `You completed all ${completedCount} task${completedCount === 1 ? '' : 's'} today — all done for the day, take rest!`,
    pendingCount: 0,
    completedTodayCount: completedCount,
  };
  dispatchTaskNotificationState(status);

  const dedupeKey = `lifeos_task_all_done_sent_${todayStr}`;
  const dedupeVal = String(completedCount);
  try {
    if (localStorage.getItem(dedupeKey) === dedupeVal) {
      return true;
    }
    localStorage.setItem(dedupeKey, dedupeVal);
  } catch {}

  if (!Capacitor.isNativePlatform()) {
    triggerWebNotificationFallback(status.title, status.body, 'lifeos_task_all_done');
    return true;
  }

  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return false;
  await ensureNotificationChannels();

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: hashStringToInt(`task_all_done_${todayStr}_${completedCount}`),
          title: status.title,
          body: status.body,
          channelId: TASKS_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#30D158',
          isExactNotification: true,
          schedule: { at: new Date(Date.now() + 25), allowWhileIdle: true },
          extra: {
            type: 'task',
            route: '/tasks',
            phase: 'all_done',
          },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[Notifications] All-done task notification failed:', err);
    return false;
  }
}

/**
 * Fast-track To-Do Task Notifications across 3 states:
 * 1) Empty today -> daily planning reminders + quick fast-track nudge
 * 2) Pending today -> fast-track checkpoints listing pending task names + -20m/+1m timed alarms
 * 3) All done today -> cancels pending nudges & celebrates rest
 */
export async function syncTaskNotifications(
  tasks: Task[],
  _leadMinutes?: number
): Promise<number> {
  const now = new Date();
  const todayStr = toLocalDateKey(now);
  const status = evaluateTodayTaskNotificationState(tasks, now);
  dispatchTaskNotificationState(status);

  if (!Capacitor.isNativePlatform()) return 0;
  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return 0;

  await ensureNotificationChannels();

  try {
    const pending = await LocalNotifications.getPending();
    const taskNotifications = pending.notifications.filter(
      (n) => n.extra?.type === 'task'
    );
    if (taskNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: taskNotifications });
    }

    const notificationsToSchedule: any[] = [];

    if (status.kind === 'empty') {
      // State A: No tasks added today -> schedule fast-track nudges today & tomorrow
      const emptyFastKey = `lifeos_task_empty_nudge_${todayStr}`;
      let alreadyFastNudged = false;
      try {
        alreadyFastNudged = localStorage.getItem(emptyFastKey) === '1';
      } catch {}

      if (!alreadyFastNudged && now.getHours() >= 8 && now.getHours() < 22) {
        try {
          localStorage.setItem(emptyFastKey, '1');
        } catch {}
        notificationsToSchedule.push({
          id: hashStringToInt(`task_empty_fast_${todayStr}`),
          title: status.title,
          body: status.body,
          channelId: TASKS_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#0A84FF',
          isExactNotification: true,
          schedule: { at: new Date(now.getTime() + 150), allowWhileIdle: true },
          extra: { type: 'task', route: '/tasks', phase: 'empty_fast' },
        });
      }

      const emptySlots = [
        { dayOffset: 0, h: 10, m: 0 },
        { dayOffset: 0, h: 14, m: 0 },
        { dayOffset: 0, h: 18, m: 30 },
        { dayOffset: 0, h: 21, m: 0 },
        { dayOffset: 1, h: 9, m: 30 },
        { dayOffset: 1, h: 14, m: 0 },
        { dayOffset: 1, h: 19, m: 0 },
      ];
      for (const s of emptySlots) {
        const trigger = new Date(now);
        trigger.setDate(now.getDate() + s.dayOffset);
        trigger.setHours(s.h, s.m, 0, 0);
        if (trigger.getTime() > now.getTime() + 15 * 1000) {
          notificationsToSchedule.push({
            id: hashStringToInt(`task_empty_${s.dayOffset}_${s.h}_${s.m}`),
            title: status.title,
            body: status.body,
            channelId: TASKS_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#0A84FF',
            isExactNotification: true,
            schedule: { at: trigger, allowWhileIdle: true },
            extra: { type: 'task', route: '/tasks', phase: 'empty_checkin' },
          });
        }
      }
    } else if (status.kind === 'pending') {
      try {
        localStorage.removeItem(`lifeos_task_all_done_sent_${todayStr}`);
      } catch {}

      // State B1: Fast-track pending digest checkpoints listing active pending tasks
      const pendingSlots = [
        { dayOffset: 0, h: 11, m: 0 },
        { dayOffset: 0, h: 15, m: 0 },
        { dayOffset: 0, h: 18, m: 30 },
        { dayOffset: 0, h: 21, m: 15 },
        { dayOffset: 1, h: 10, m: 0 },
        { dayOffset: 1, h: 18, m: 0 },
      ];
      for (const s of pendingSlots) {
        const trigger = new Date(now);
        trigger.setDate(now.getDate() + s.dayOffset);
        trigger.setHours(s.h, s.m, 0, 0);
        if (trigger.getTime() > now.getTime() + 15 * 1000) {
          notificationsToSchedule.push({
            id: hashStringToInt(`task_pending_digest_${todayStr}_${s.dayOffset}_${s.h}`),
            title: status.title,
            body: status.body,
            channelId: TASKS_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#30D158',
            isExactNotification: true,
            schedule: { at: trigger, allowWhileIdle: true },
            extra: { type: 'task', route: '/tasks', phase: 'pending_digest' },
          });
        }
      }

      // State B2: Exact -20m / +1m alerts for any timed tasks
      for (const task of tasks) {
        if (task.completed) continue;
        const targetDateStr = task.dueDate || task.date;
        const targetTimeStr = task.startTime || task.reminderTime;
        if (!targetDateStr || !targetTimeStr) continue;

        const [year, month, day] = targetDateStr.split('-').map(Number);
        const [hours, minutes] = targetTimeStr.split(':').map(Number);
        if (isNaN(year) || isNaN(month) || isNaN(day) || isNaN(hours) || isNaN(minutes)) continue;

        const taskDateTime = new Date(year, month - 1, day, hours, minutes, 0);

        const preTriggerTime = new Date(taskDateTime.getTime() - 20 * 60 * 1000);
        if (preTriggerTime.getTime() > now.getTime() + 15 * 1000) {
          const preNotifId = hashStringToInt(`task_pre20_${task.id}_${taskDateTime.getTime()}`);
          let bodyText = `Starts in 20m at ${targetTimeStr}. Clear the queue and get it done`;
          if (task.subtask) bodyText += ` • ${task.subtask}`;
          if (task.endTime) bodyText += ` (until ${task.endTime})`;

          notificationsToSchedule.push({
            id: preNotifId,
            title: `Upcoming Task in 20m: ${task.text}`,
            body: bodyText,
            channelId: TASKS_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#10B981',
            isExactNotification: true,
            schedule: { at: preTriggerTime, allowWhileIdle: true },
            extra: {
              type: 'task',
              route: '/tasks',
              phase: 'pre20',
              taskId: task.id,
            },
          });
        }

        const postTriggerTime = new Date(taskDateTime.getTime() + 1 * 60 * 1000);
        if (postTriggerTime.getTime() > now.getTime() + 15 * 1000) {
          const postNotifId = hashStringToInt(`task_post1_${task.id}_${taskDateTime.getTime()}`);
          let bodyText = `Task due now (scheduled ${targetTimeStr})`;
          if (task.subtask) bodyText += ` • ${task.subtask}`;

          notificationsToSchedule.push({
            id: postNotifId,
            title: `Task Due: ${task.text}`,
            body: bodyText,
            channelId: TASKS_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#10B981',
            isExactNotification: true,
            schedule: { at: postTriggerTime, allowWhileIdle: true },
            extra: {
              type: 'task',
              route: '/tasks',
              phase: 'post1',
              taskId: task.id,
            },
          });
        }
      }
    } else if (status.kind === 'all_done') {
      // State C: Schedule tomorrow morning fresh check-in only; all of today's pending reminders stay cancelled
      const tomorrowCheck = new Date(now);
      tomorrowCheck.setDate(now.getDate() + 1);
      tomorrowCheck.setHours(9, 30, 0, 0);
      notificationsToSchedule.push({
        id: hashStringToInt(`task_tomorrow_fresh_${toLocalDateKey(tomorrowCheck)}`),
        title: 'Plan Your Tasks for Today',
        body: 'Fresh day ahead! Open To-Do Tasks to queue today’s goals.',
        channelId: TASKS_CHANNEL_ID,
        smallIcon: NOTIFICATION_ICON,
        iconColor: '#0A84FF',
        isExactNotification: true,
        schedule: { at: tomorrowCheck, allowWhileIdle: true },
        extra: { type: 'task', route: '/tasks', phase: 'tomorrow_fresh' },
      });
    }

    if (notificationsToSchedule.length > 0) {
      const capped = notificationsToSchedule.slice(0, 64);
      await LocalNotifications.schedule({ notifications: capped });
      return capped.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing task notifications:', err);
  }
  return 0;
}

/**
 * Schedules daily Nutrition and Mess meal reminders (Breakfast, Lunch, Snacks, Dinner):
 * 1) Exactly 20 minutes before meal serving starts
 * 2) Exactly 1 minute after meal serving starts
 * Uses exact RTC_WAKEUP alarms (setExactAndAllowWhileIdle) with wakeful lock to prevent delays.
 */
export async function syncNutritionNotifications(): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return 0;

  await ensureNotificationChannels();

  try {
    const pending = await LocalNotifications.getPending();
    const nutritionNotifications = pending.notifications.filter(n =>
      n.extra?.type === 'nutrition'
    );
    if (nutritionNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: nutritionNotifications });
    }

    // Official mess meal timings
    const MEAL_TIMES = [
      { slot: 'breakfast', hour: 7,  minute: 30, title: 'Breakfast', startTimeStr: '7:30 AM',  windowStr: '7:30–9:45 AM' },
      { slot: 'lunch',     hour: 12, minute: 15, title: 'Lunch',     startTimeStr: '12:15 PM', windowStr: '12:15–2:45 PM' },
      { slot: 'snacks',    hour: 16, minute: 15, title: 'Snacks',    startTimeStr: '4:15 PM',  windowStr: '4:15–6:15 PM' },
      { slot: 'dinner',    hour: 19, minute: 15, title: 'Dinner',    startTimeStr: '7:15 PM',  windowStr: '7:15–9:30 PM' },
    ];

    const now = new Date();
    const notificationsToSchedule: any[] = [];

    // Schedule for next 5 days
    for (let dayOffset = 0; dayOffset < 5; dayOffset++) {
      for (const meal of MEAL_TIMES) {
        const scheduledTime = new Date(now);
        scheduledTime.setDate(now.getDate() + dayOffset);
        scheduledTime.setHours(meal.hour, meal.minute, 0, 0);

        const dateKey = scheduledTime.toISOString().slice(0, 10);

        // ── 1. Alert exactly 20 minutes BEFORE meal starts ──
        const preTriggerTime = new Date(scheduledTime.getTime() - 20 * 60 * 1000);
        if (preTriggerTime.getTime() > now.getTime() + 15 * 1000) {
          const preNotifId = hashStringToInt(`nutri_pre20_${meal.slot}_${dateKey}`);
          notificationsToSchedule.push({
            id: preNotifId,
            title: `${meal.title} in 20m`,
            body: `Mess opens at ${meal.startTimeStr} (${meal.windowStr}). Check high-protein picks.`,
            channelId: NUTRITION_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#FF9F0A',
            isExactNotification: true,
            schedule: { at: preTriggerTime, allowWhileIdle: true },
            extra: {
              type: 'nutrition',
              route: '/nutrition',
              phase: 'pre20',
              slot: meal.slot,
            },
          });
        }

        // ── 2. Alert exactly 1 minute AFTER meal starts ──
        const postTriggerTime = new Date(scheduledTime.getTime() + 1 * 60 * 1000);
        if (postTriggerTime.getTime() > now.getTime() + 15 * 1000) {
          const postNotifId = hashStringToInt(`nutri_post1_${meal.slot}_${dateKey}`);
          notificationsToSchedule.push({
            id: postNotifId,
            title: `${meal.title} Is Now Open`,
            body: `Mess serving now (${meal.windowStr}). Tap to log your meal.`,
            channelId: NUTRITION_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#FF9F0A',
            isExactNotification: true,
            schedule: { at: postTriggerTime, allowWhileIdle: true },
            extra: {
              type: 'nutrition',
              route: '/nutrition',
              phase: 'post1',
              slot: meal.slot,
            },
          });
        }
      }
    }

    if (notificationsToSchedule.length > 0) {
      const capped = notificationsToSchedule.slice(0, 40);
      await LocalNotifications.schedule({ notifications: capped });
      return capped.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing nutrition notifications:', err);
  }
  return 0;
}

/**
 * Unified master synchronization of all scheduled local notifications:
 * Synchronizes Timetable, Tasks, and Nutrition reminders with dual exact alarms:
 * - 20 minutes before event start
 * - 1 minute after event start
 */
/**
 * Schedules interval reminders every 30 minutes during waking hours (8:00 AM - 9:30 PM)
 * IF the user has not logged any meal items today.
 * If user has logged meals today, ALL pending nutrition nudges are cancelled!
 */
export async function syncNutritionNudgeNotifications(nutritionLogs?: NutritionLog[]): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return 0;

  await ensureNotificationChannels();

  try {
    const pending = await LocalNotifications.getPending();
    const nudgeNotifications = pending.notifications.filter(n =>
      n.extra?.type === 'nutrition_nudge'
    );
    if (nudgeNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: nudgeNotifications });
    }

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // Check if user has logged any meal items or marked meals as skipped today
    const todayLog = (nutritionLogs || []).find(l => l.date === todayStr);
    const hasLoggedFoodToday = Boolean(
      todayLog &&
      Array.isArray(todayLog.mealsEaten) &&
      todayLog.mealsEaten.some(m => (Array.isArray(m.items) && m.items.length > 0) || m.isSkipped)
    );

    // If user has already logged food or marked meals today, DO NOT send reminder messages!
    if (hasLoggedFoodToday) {
      return 0;
    }

    // Schedule 30-minute interval nudges for remainder of active day (8:00 AM to 9:30 PM)
    const notificationsToSchedule: any[] = [];
    const endOfDay = new Date(now);
    endOfDay.setHours(21, 30, 0, 0);

    // Start from next 30-minute slot
    let nextSlot = new Date(now.getTime() + 30 * 60 * 1000);
    // Align to nearest 30m boundary
    const minutes = nextSlot.getMinutes();
    nextSlot.setMinutes(minutes < 30 ? 30 : 0, 0, 0);
    if (minutes >= 30) {
      nextSlot.setHours(nextSlot.getHours() + 1);
    }

    let count = 0;
    while (nextSlot.getTime() <= endOfDay.getTime() && count < 16) {
      if (nextSlot.getHours() >= 8 && nextSlot.getTime() > now.getTime() + 60 * 1000) {
        const timeLabel = nextSlot.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        const nudgeId = hashStringToInt(`nutri_nudge_${todayStr}_${nextSlot.getTime()}`);

        notificationsToSchedule.push({
          id: nudgeId,
          title: 'Meal Log Check-In',
          body: `No meals logged yet today (${timeLabel}). Tap to record what you ate.`,
          channelId: NUTRITION_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#FF9F0A',
          isExactNotification: true,
          schedule: { at: new Date(nextSlot), allowWhileIdle: true },
          extra: {
            type: 'nutrition_nudge',
            route: '/nutrition',
            date: todayStr,
            time: timeLabel,
          },
        });
      }
      nextSlot = new Date(nextSlot.getTime() + 30 * 60 * 1000);
      count++;
    }

    if (notificationsToSchedule.length > 0) {
      const capped = notificationsToSchedule.slice(0, 16);
      await LocalNotifications.schedule({ notifications: capped });
      return capped.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing nutrition nudges:', err);
  }
  return 0;
}

/**
 * Schedules daily Gym workout notifications:
 * 1) Morning alert at 8:00 AM: Motivates the user to prepare for their workout.
 * 2) Evening alert at 6:00 PM: Reminds the user to complete and log their daily workout if not done yet.
 * If user has already logged a workout today, pending reminders are skipped / cancelled!
 */
export async function syncGymNotifications(
  workoutLogs?: WorkoutLog[],
  workoutPlans?: WorkoutPlan[]
): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return 0;

  await ensureNotificationChannels();

  try {
    const pending = await LocalNotifications.getPending();
    const gymNotifications = pending.notifications.filter(n =>
      n.extra?.type === 'gym'
    );
    if (gymNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: gymNotifications });
    }

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // Check if user has already logged a workout for today
    const hasWorkoutToday = (workoutLogs || []).some(w => w.date === todayStr);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const currentDayName = dayNames[now.getDay()];
    const todayPlan = (workoutPlans || []).find(p => p.day?.toLowerCase() === currentDayName.toLowerCase());
    const splitName = todayPlan?.type || 'Today\'s Workout';

    const notificationsToSchedule: any[] = [];

    // Schedule for next 3 days
    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      const targetDate = new Date(now);
      targetDate.setDate(now.getDate() + dayOffset);
      const dateKey = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;
      const isTodayOffset = dayOffset === 0;

      // If today and already logged, skip today's notifications
      if (isTodayOffset && hasWorkoutToday) {
        continue;
      }

      // ── Morning Alert (8:00 AM) ──
      const morningTime = new Date(targetDate);
      morningTime.setHours(8, 0, 0, 0);
      if (morningTime.getTime() > now.getTime() + 60 * 1000) {
        const morningId = hashStringToInt(`gym_morn_${dateKey}`);
        notificationsToSchedule.push({
          id: morningId,
          title: `Today’s Split: ${splitName}`,
          body: 'Training day ahead — stay hydrated and review your target sets.',
          channelId: GYM_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#FF453A',
          isExactNotification: true,
          schedule: { at: morningTime, allowWhileIdle: true },
          extra: {
            type: 'gym',
            route: '/gym',
            phase: 'morning',
            date: dateKey,
          },
        });
      }

      // ── Evening Alert (6:00 PM) ──
      const eveningTime = new Date(targetDate);
      eveningTime.setHours(18, 0, 0, 0);
      if (eveningTime.getTime() > now.getTime() + 60 * 1000) {
        const eveningId = hashStringToInt(`gym_eve_${dateKey}`);
        notificationsToSchedule.push({
          id: eveningId,
          title: `Workout Check-In: ${splitName}`,
          body: 'No session logged today yet — tap to start or record your workout.',
          channelId: GYM_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#FF453A',
          isExactNotification: true,
          schedule: { at: eveningTime, allowWhileIdle: true },
          extra: {
            type: 'gym',
            route: '/gym',
            phase: 'evening',
            date: dateKey,
          },
        });
      }
    }

    if (notificationsToSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: notificationsToSchedule });
      return notificationsToSchedule.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing gym notifications:', err);
  }
  return 0;
}

/**
 * Schedules precision notifications for Calendar Events based on user lead time
 * (Default: 20 minutes before, or customized by user).
 */
export async function syncCalendarNotifications(events: CalendarEvent[]): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return 0;

  await ensureNotificationChannels();

  try {
    const pending = await LocalNotifications.getPending();
    const calendarNotifications = pending.notifications.filter(n =>
      n.extra?.type === 'calendar'
    );
    if (calendarNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: calendarNotifications });
    }

    const now = new Date();
    const notificationsToSchedule: any[] = [];

    for (const event of events) {
      if (!event.date) continue;
      // If notification explicitly disabled (-1), skip
      if (event.notificationLeadMinutes === -1) continue;

      const leadMinutes = typeof event.notificationLeadMinutes === 'number' ? event.notificationLeadMinutes : 20;
      const [year, month, day] = event.date.split('-').map(Number);
      if (isNaN(year) || isNaN(month) || isNaN(day)) continue;

      let hours = 9;
      let minutes = 0;
      if (event.startTime) {
        const [h, m] = event.startTime.split(':').map(Number);
        if (!isNaN(h) && !isNaN(m)) {
          hours = h;
          minutes = m;
        }
      }

      const eventDateTime = new Date(year, month - 1, day, hours, minutes, 0);

      // Trigger time based on lead minutes
      const triggerTime = new Date(eventDateTime.getTime() - leadMinutes * 60 * 1000);
      if (triggerTime.getTime() > now.getTime() + 15 * 1000) {
        const notifId = hashStringToInt(`cal_event_${event.id}_${eventDateTime.getTime()}`);
        let bodyText = leadMinutes > 0
          ? `Starts in ${leadMinutes}m at ${event.startTime || '9:00 AM'}`
          : `Starting now at ${event.startTime || '9:00 AM'}`;
        if (event.description) bodyText += ` • ${event.description}`;

        notificationsToSchedule.push({
          id: notifId,
          title: `Upcoming Event: ${event.title}`,
          body: bodyText,
          channelId: CALENDAR_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: event.color || '#5E5CE6',
          isExactNotification: true,
          schedule: { at: triggerTime, allowWhileIdle: true },
          extra: {
            type: 'calendar',
            route: '/calendar',
            eventId: event.id,
            category: event.category,
          },
        });
      }
    }

    if (notificationsToSchedule.length > 0) {
      const capped = notificationsToSchedule.slice(0, 48);
      await LocalNotifications.schedule({ notifications: capped });
      return capped.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing calendar notifications:', err);
  }
  return 0;
}

/**
 * Schedules daytime hydration reminder notifications every 30 minutes (8:00 AM to 10:00 PM).
 */
export async function syncHydrationNotifications(): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) return 0;

  await ensureNotificationChannels();

  try {
    const pending = await LocalNotifications.getPending();
    const hydrationNotifications = pending.notifications.filter(n =>
      n.extra?.type === 'hydration_reminder'
    );
    if (hydrationNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: hydrationNotifications });
    }

    const now = new Date();
    const notificationsToSchedule: any[] = [];

    const reminderMessages = [
      {
        title: 'Hydration Check',
        body: 'Time for a fresh glass of water! Staying hydrated keeps your focus and energy sharp.',
      },
      {
        title: 'Drink Water Reminder',
        body: '30-minute hydration pause: Grab a glass of water to refresh your body.',
      },
      {
        title: 'Stay Hydrated',
        body: 'Hydration check: Take a quick water break to maintain your stamina and clarity.',
      },
      {
        title: 'Hydration Reminder',
        body: 'Keep your hydration on track with a refreshing glass of water.',
      },
    ];

    let messageIdx = 0;

    // Rolling 2-day schedule: Today (dayOffset=0) and Tomorrow (dayOffset=1)
    for (let dayOffset = 0; dayOffset < 2; dayOffset++) {
      const baseDate = new Date(now);
      baseDate.setDate(now.getDate() + dayOffset);
      const dateKey = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}`;

      // Active waking hours: 8:00 AM to 10:00 PM (22:00)
      for (let hour = 8; hour <= 21; hour++) {
        for (const minute of [0, 30]) {
          const slotTime = new Date(baseDate);
          slotTime.setHours(hour, minute, 0, 0);

          // Must be at least 45 seconds in the future
          if (slotTime.getTime() > now.getTime() + 45 * 1000) {
            const timeLabel = slotTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
            const reminder = reminderMessages[messageIdx % reminderMessages.length];
            const notifId = hashStringToInt(`hydra_${dateKey}_${hour}_${minute}`);

            notificationsToSchedule.push({
              id: notifId,
              title: reminder.title,
              body: `${reminder.body} (${timeLabel})`,
              channelId: HYDRATION_CHANNEL_ID,
              smallIcon: NOTIFICATION_ICON,
              iconColor: '#64D2FF',
              isExactNotification: true,
              schedule: { at: slotTime, allowWhileIdle: true },
              extra: {
                type: 'hydration_reminder',
                route: '/nutrition',
                date: dateKey,
                time: timeLabel,
              },
            });
            messageIdx++;
          }
        }
      }
    }

    if (notificationsToSchedule.length > 0) {
      const capped = notificationsToSchedule.slice(0, 48);
      await LocalNotifications.schedule({ notifications: capped });
      return capped.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing hydration reminders:', err);
  }
  return 0;
}

export async function syncAllNotifications(data?: any): Promise<{
  timetableCount: number;
  taskCount: number;
  nutritionCount: number;
}> {
  if (!Capacitor.isNativePlatform() || !data) {
    return { timetableCount: 0, taskCount: 0, nutritionCount: 0 };
  }

  const hasPermission = await checkNotificationPermission();
  if (!hasPermission) {
    return { timetableCount: 0, taskCount: 0, nutritionCount: 0 };
  }

  await ensureNotificationChannels();

  const [timetableCount, taskCount, nutritionCount] = await Promise.all([
    data.timetable ? syncTimetableNotifications(data.timetable) : Promise.resolve(0),
    data.tasks ? syncTaskNotifications(data.tasks) : Promise.resolve(0),
    syncNutritionNotifications(),
    syncNutritionNudgeNotifications(data.nutritionLogs),
    syncGymNotifications(data.workoutLogs, data.workoutPlans),
    Array.isArray(data.calendarEvents) ? syncCalendarNotifications(data.calendarEvents) : Promise.resolve(0),
    Array.isArray(data.laundryBatches) ? syncLaundryNotifications(data.laundryBatches) : Promise.resolve(0),
    syncHydrationNotifications(),
  ]);

  return { timetableCount, taskCount, nutritionCount };
}

/**
 * Checks whether the app can schedule exact alarms on Android 12+.
 */
export async function checkExactAlarmPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;
  try {
    if (typeof (LocalNotifications as any).checkExactNotificationSetting === 'function') {
      const res = await (LocalNotifications as any).checkExactNotificationSetting();
      return res?.exact_alarm === 'granted';
    }
  } catch {}
  return true;
}

/**
 * Displays or updates a live, ongoing study timer notification in the phone's notification bar.
 */
export async function showStudyTimerNotification(
  subject: string,
  seconds: number,
  topic?: string,
  isPaused: boolean = false
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ensureNotificationChannels();
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

    const title = isPaused ? `Study Paused: ${subject}` : `Deep Work: ${subject}`;
    const body = `Focus Time: ${timeStr}${topic ? ` • ${topic}` : ''}`;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: STUDY_TIMER_NOTIF_ID,
          title,
          body,
          channelId: STUDY_CHANNEL_ID,
          ongoing: !isPaused,
          autoCancel: false,
          smallIcon: NOTIFICATION_ICON,
          iconColor: NOTIFICATION_COLOR,
          schedule: { at: new Date(Date.now() + 50) },
          extra: {
            type: 'study_timer',
            subject,
          },
        },
      ],
    });
  } catch (err) {
    console.warn('[Notifications] Failed to show study timer notification:', err);
  }
}

/**
 * Cancels the ongoing study timer notification once a session completes or stops.
 */
export async function cancelStudyTimerNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: STUDY_TIMER_NOTIF_ID }],
    });
  } catch (err) {
    console.warn('[Notifications] Failed to cancel study timer notification:', err);
  }
}

export async function scheduleFocusCompleteNotification(
  title: string,
  targetEndMs: number
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (targetEndMs <= Date.now() + 1000) return;
  try {
    await ensureNotificationChannels();
    await LocalNotifications.cancel({ notifications: [{ id: FOCUS_COMPLETE_NOTIF_ID }] }).catch(() => {});
    await LocalNotifications.schedule({
      notifications: [
        {
          id: FOCUS_COMPLETE_NOTIF_ID,
          title,
          body: 'Tap to log your session or start your recovery break.',
          channelId: TASKS_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: NOTIFICATION_COLOR,
          schedule: { at: new Date(targetEndMs), allowWhileIdle: true },
          extra: {
            type: 'focus_complete',
            route: '/focus',
          },
        },
      ],
    });
  } catch (err) {
    console.warn('[Notifications] Failed to schedule focus completion notification:', err);
  }
}

export async function cancelFocusCompleteNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: FOCUS_COMPLETE_NOTIF_ID }],
    });
  } catch (err) {
    console.warn('[Notifications] Failed to cancel focus completion notification:', err);
  }
}

/**
 * Fires an immediate confirmation notification to the device notification center with the LifeOS logo.
 * Instant dispatch without artificial delays.
 */
export async function sendInstantTestNotification(title: string, body: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await ensureNotificationChannels();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Math.random() * 1000000) + 1,
          title,
          body,
          channelId: TASKS_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: NOTIFICATION_COLOR,
          schedule: { at: new Date(Date.now() + 50), allowWhileIdle: true },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[Notifications] Instant notification failed:', err);
    return false;
  }
}

/**
 * Fires test notifications for all app interfaces that have notifications implemented
 * (Laundry, Timetable, Tasks, Nutrition, Gym, Calendar).
 * Each notification uses that interface's dedicated channel, Gen-Z copy, and includes the deep-link route
 * so clicking it directly opens into that specific interface.
 */
export async function sendAllAppInterfaceTestAlerts(): Promise<number> {
  const alerts = [
    {
      id: 91001,
      title: 'Laundry Handed Over',
      body: '14 clothes logged and sent for wash. Pickup checks are scheduled.',
      channelId: LAUNDRY_CHANNEL_ID,
      iconColor: '#63E6E2',
      route: '/laundry',
      type: 'laundry',
    },
    {
      id: 91002,
      title: 'Class in 20m: Mathematics',
      body: 'Starts at 9:00 AM · Room 302. Head over with time to spare.',
      channelId: TIMETABLE_CHANNEL_ID,
      iconColor: '#5E5CE6',
      route: '/timetable',
      type: 'timetable',
    },
    {
      id: 91003,
      title: 'Pending Task Reminder',
      body: 'You have your following tasks pending: Physics problem set (Due 4:00 PM)',
      channelId: TASKS_CHANNEL_ID,
      iconColor: '#0A84FF',
      route: '/tasks',
      type: 'task',
    },
    {
      id: 91004,
      title: 'Lunch in 20m',
      body: 'Mess opens at 12:15 PM (12:15–2:45 PM). Check high-protein picks.',
      channelId: NUTRITION_CHANNEL_ID,
      iconColor: '#FF9F0A',
      route: '/nutrition',
      type: 'nutrition',
    },
    {
      id: 91005,
      title: 'Today’s Split: Push Day',
      body: '6 exercises queued — tap to start or track your sets.',
      channelId: GYM_CHANNEL_ID,
      iconColor: '#FF453A',
      route: '/gym',
      type: 'gym',
    },
    {
      id: 91006,
      title: 'Upcoming Event: Campus Hackathon',
      body: 'Starts in 20m at 2:00 PM — tap to view event details.',
      channelId: CALENDAR_CHANNEL_ID,
      iconColor: '#5E5CE6',
      route: '/calendar',
      type: 'calendar',
    },
  ];

  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNotificationChannels();
      const now = Date.now();
      const notificationsToSchedule = alerts.map((alert, idx) => ({
        id: alert.id,
        title: alert.title,
        body: alert.body,
        channelId: alert.channelId,
        smallIcon: NOTIFICATION_ICON,
        iconColor: alert.iconColor,
        isExactNotification: true,
        schedule: { at: new Date(now + 25 + idx * 25), allowWhileIdle: true },
        extra: {
          type: alert.type,
          route: alert.route,
          isTest: true,
        },
      }));
      await LocalNotifications.schedule({ notifications: notificationsToSchedule });
      return notificationsToSchedule.length;
    } catch (err) {
      console.warn('[Notifications] sendAllAppInterfaceTestAlerts failed:', err);
      return 0;
    }
  } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    alerts.forEach((alert, idx) => {
      setTimeout(() => {
        try {
          new Notification(alert.title, {
            body: alert.body,
            icon: '/pwa-192x192.png',
          });
        } catch {}
      }, idx * 40);
    });
    return alerts.length;
  }
  return 0;
}

/**
 * Fires an instant native phone notification when a new LifeOS update is available.
 * Appears in the Android notification bar/shade immediately.
 */
export async function sendUpdateAvailableNotification(
  currentVersion: string,
  newVersion: string,
  releaseNotes?: string
): Promise<boolean> {
  const body = releaseNotes
    ? releaseNotes.slice(0, 140) + (releaseNotes.length > 140 ? '...' : '')
    : `Open LifeOS to download v${newVersion} now.`;

  if (Capacitor.isNativePlatform()) {
    try {
      const hasPerm = await checkNotificationPermission();
      if (!hasPerm) {
        await requestNotificationPermission();
      }
      await ensureNotificationChannels();

      await LocalNotifications.schedule({
        notifications: [
          {
            id: 99999,
            title: `LifeOS Update Available — v${newVersion}`,
            body,
            channelId: TASKS_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: NOTIFICATION_COLOR,
            schedule: { at: new Date(Date.now() + 50), allowWhileIdle: true },
            extra: {
              type: 'update_available',
              route: '/settings',
              currentVersion,
              newVersion,
            },
          },
        ],
      });
      return true;
    } catch (err) {
      console.warn('[Notifications] Native update notification failed:', err);
    }
  } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(`LifeOS Update Available — v${newVersion}`, {
        body,
        icon: '/pwa-192x192.png',
      });
      return true;
    } catch (e) {
      console.warn('[Notifications] Web update notification failed:', e);
    }
  }
  return false;
}

/**
 * Synchronizes daily reminders for laundry batches that are currently handed over to the dhobi.
 * Runs checks at 11:30 AM and 5:30 PM each day while batch is in 'submitted' status.
 * Daily prompt: "Laundry Check: Is your laundry bag still at dhobi? Go pick it up if ready dude, don't leave your fits waiting."
 */
export async function syncLaundryNotifications(batches?: LaundryBatch[]): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  try {
    await ensureNotificationChannels();

    const pending = await LocalNotifications.getPending();
    const laundryPending = pending.notifications.filter(
      (n: any) => n.extra?.type === 'laundry' && n.extra?.phase === 'daily_check'
    );
    if (laundryPending.length > 0) {
      await LocalNotifications.cancel({ notifications: laundryPending });
    }

    if (!batches || batches.length === 0) return 0;

    // Filter batches currently with the dhobi
    const activeBatches = batches.filter((b) => b.status === 'submitted');
    if (activeBatches.length === 0) return 0;

    const now = new Date();
    const notificationsToSchedule: any[] = [];

    // Schedule reminders for the next 5 days
    for (let dayOffset = 0; dayOffset < 5; dayOffset++) {
      for (const batch of activeBatches) {
        // Morning check at 11:30 AM
        const morningCheck = new Date(now);
        morningCheck.setDate(now.getDate() + dayOffset);
        morningCheck.setHours(11, 30, 0, 0);

        if (morningCheck.getTime() > now.getTime() + 15 * 1000) {
          const dateKey = morningCheck.toISOString().slice(0, 10);
          const morningId = hashStringToInt(`laundry_check_am_${batch.id}_${dateKey}`);
          notificationsToSchedule.push({
            id: morningId,
            title: 'Laundry Pickup Check',
            body: 'Your laundry batch is still out for wash — tap to mark collected once ready.',
            channelId: LAUNDRY_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#63E6E2',
            isExactNotification: true,
            schedule: { at: morningCheck, allowWhileIdle: true },
            extra: {
              type: 'laundry',
              route: '/laundry',
              phase: 'daily_check',
              batchId: batch.id,
            },
          });
        }

        // Evening check at 5:30 PM
        const eveningCheck = new Date(now);
        eveningCheck.setDate(now.getDate() + dayOffset);
        eveningCheck.setHours(17, 30, 0, 0);

        if (eveningCheck.getTime() > now.getTime() + 15 * 1000) {
          const dateKey = eveningCheck.toISOString().slice(0, 10);
          const eveningId = hashStringToInt(`laundry_check_pm_${batch.id}_${dateKey}`);
          notificationsToSchedule.push({
            id: eveningId,
            title: 'Laundry Evening Check',
            body: 'Checked if your laundry batch is ready? Tap to update pickup status.',
            channelId: LAUNDRY_CHANNEL_ID,
            smallIcon: NOTIFICATION_ICON,
            iconColor: '#63E6E2',
            isExactNotification: true,
            schedule: { at: eveningCheck, allowWhileIdle: true },
            extra: {
              type: 'laundry',
              route: '/laundry',
              phase: 'daily_check',
              batchId: batch.id,
            },
          });
        }
      }
    }

    if (notificationsToSchedule.length > 0) {
      const capped = notificationsToSchedule.slice(0, 30);
      await LocalNotifications.schedule({ notifications: capped });
      return capped.length;
    }
  } catch (err) {
    console.warn('[Notifications] Error syncing laundry notifications:', err);
  }
  return 0;
}

/**
 * Fires an instant notification when a laundry batch is handed over / dispatched.
 */
export async function sendInstantLaundryDispatchedNotification(
  totalClothes: number,
  batchId: string
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await ensureNotificationChannels();
    const notifId = hashStringToInt(`laundry_dispatch_${batchId}_${Date.now()}`);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title: 'Laundry Handed Over',
          body: `${totalClothes} clothes logged and sent for wash. Pickup reminders are active.`,
          channelId: LAUNDRY_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#63E6E2',
          schedule: { at: new Date(Date.now() + 25), allowWhileIdle: true },
          extra: {
            type: 'laundry',
            route: '/laundry',
            phase: 'dispatched',
            batchId,
          },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[Notifications] Instant laundry dispatch notification failed:', err);
    return false;
  }
}

/**
 * Fires an instant notification when the laundry batch is collected / received back.
 */
export async function sendInstantLaundryReceivedNotification(batchId: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await ensureNotificationChannels();
    const notifId = hashStringToInt(`laundry_received_${batchId}_${Date.now()}`);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title: 'Clean Laundry Returned',
          body: 'Your laundry batch is back and marked collected in LifeOS.',
          channelId: LAUNDRY_CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: '#30D158',
          schedule: { at: new Date(Date.now() + 25), allowWhileIdle: true },
          extra: {
            type: 'laundry',
            route: '/laundry',
            phase: 'received',
            batchId,
          },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[Notifications] Instant laundry received notification failed:', err);
    return false;
  }
}
