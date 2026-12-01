import React, { useState, useMemo, useEffect } from 'react';
import { format } from 'date-fns';
import type { AppData, Task } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { triggerConfettiBurst } from '../utils/confetti';
import {
  syncTaskNotifications,
  evaluateTodayTaskNotificationState,
  sendInstantTaskPendingNotification,
  sendInstantTaskAllDoneNotification,
} from '../utils/notifications';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import { Bell, Sparkle } from '@phosphor-icons/react';
import {
  LargeTitleHeader,
  GroupedList,
  ListRow,
  SwipeActions,
  Segmented,
  Button,
  TextField,
  Sheet,
  EmptyState,
  CheckCircle,
  Plus,
  Trash,
  Check,
} from '../ui';

interface TasksProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

type TaskFilter = 'today' | 'upcoming' | 'done';

export default function Tasks({ data, updateData }: TasksProps) {
  const { confirmDelete, showSavedFeedback } = useM3Feedback();
  const [filter, setFilter] = useState<TaskFilter>('today');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [reminderTime, setReminderTime] = useState('');

  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);

  // Fast-track task notification sync cleanly without delaying UI interaction
  useEffect(() => {
    if (!data?.tasks) return;
    const lead = data.settings?.notificationLeadMinutes || 10;
    const timer = setTimeout(() => {
      syncTaskNotifications(data.tasks, lead).catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [data?.tasks, data?.settings?.notificationLeadMinutes]);

  const counts = useMemo(() => {
    const all = data.tasks || [];
    const todayCount = all.filter((t) => !t.completed && t.date <= todayStr).length;
    const upcomingCount = all.filter((t) => !t.completed && t.date > todayStr).length;
    const doneCount = all.filter((t) => t.completed).length;
    return {
      today: todayCount,
      upcoming: upcomingCount,
      done: doneCount,
      pending: todayCount + upcomingCount,
    };
  }, [data.tasks, todayStr]);

  const filteredTasks = useMemo(() => {
    const all = data.tasks || [];
    if (filter === 'done') {
      return all.filter((t) => t.completed);
    }
    if (filter === 'upcoming') {
      return all.filter((t) => !t.completed && t.date > todayStr);
    }
    // Today
    return all.filter((t) => !t.completed && t.date <= todayStr);
  }, [data.tasks, filter, todayStr]);

  const handleToggleTask = async (task: Task) => {
    // Completed tasks are in Seen Mode Only — clicks cannot alter or re-add them to today
    if (task.completed) {
      triggerHaptic('light');
      return;
    }
    triggerHaptic('success');
    triggerConfettiBurst();
    const completedAt = new Date().toISOString();
    const updated = (data.tasks || []).map((t) =>
      t.id === task.id ? { ...t, completed: true, completedAt } : t
    );
    await updateData({ tasks: updated });

    const nextStatus = evaluateTodayTaskNotificationState(updated);
    if (nextStatus.kind === 'all_done') {
      await sendInstantTaskAllDoneNotification(nextStatus.completedTodayCount);
      showSavedFeedback({
        title: 'All Done for the Day',
        message: 'All tasks completed today — take rest!',
        section: 'tasks',
      });
    } else {
      showSavedFeedback({
        title: 'Task Completed',
        message: `${nextStatus.pendingCount} task${nextStatus.pendingCount === 1 ? '' : 's'} remaining today`,
        section: 'tasks',
      });
    }
    syncTaskNotifications(updated, data.settings?.notificationLeadMinutes || 10).catch(() => {});
  };

  const handleRestoreTaskToToday = async (task: Task) => {
    triggerHaptic('medium');
    const updated = (data.tasks || []).map((t) =>
      t.id === task.id ? { ...t, completed: false, completedAt: undefined, date: todayStr } : t
    );
    await updateData({ tasks: updated });
    syncTaskNotifications(updated, data.settings?.notificationLeadMinutes || 10).catch(() => {});
  };

  const handleDeleteTask = async (taskId: string) => {
    const target = (data.tasks || []).find((t) => t.id === taskId);
    await confirmDelete({
      title: 'Delete Task?',
      itemName: target?.text,
      message: 'Remove this task from your schedule permanently?',
      section: 'tasks',
      onConfirm: async () => {
        const updated = (data.tasks || []).filter((t) => t.id !== taskId);
        await updateData({ tasks: updated });
        syncTaskNotifications(updated, data.settings?.notificationLeadMinutes || 10).catch(() => {});
      },
    });
  };

  const handleCreateTask = async () => {
    if (!title.trim()) return;
    triggerHaptic('success');
    const newTask: Task = {
      id: `task_${Date.now()}`,
      text: title.trim(),
      subtask: category.trim() || undefined,
      completed: false,
      date: todayStr,
      reminderTime: reminderTime.trim() || undefined,
    };
    const updated = [newTask, ...(data.tasks || [])];
    await updateData({ tasks: updated });
    setTitle('');
    setReminderTime('');
    setIsAddOpen(false);
    showSavedFeedback({
      title: 'Task Saved',
      itemName: newTask.text,
      message: newTask.reminderTime
        ? `Reminder scheduled for ${newTask.reminderTime}`
        : 'Added to Today’s Schedule',
      detail: newTask.subtask,
      section: 'tasks',
    });
    await sendInstantTaskPendingNotification(updated);
    syncTaskNotifications(updated, data.settings?.notificationLeadMinutes || 10).catch(() => {});
  };

  const notifStatus = useMemo(
    () => evaluateTodayTaskNotificationState(data.tasks || []),
    [data.tasks]
  );

  const priorityColor = (p?: string) => {
    if (p === 'high') return 'var(--app-accent-text, #64D2FF)';
    if (p === 'medium') return 'var(--app-accent-end, #38A3FF)';
    return 'var(--app-accent, #0A84FF)';
  };

  return (
    <div className="w-full text-white">
      <LargeTitleHeader
        title="Tasks"
        subtitle={`${counts.today} due today · ${counts.pending} total pending`}
        tint="#0A84FF"
        actions={
          <Button
            variant="glass"
            tint="#0A84FF"
            size="sm"
            onClick={() => setIsAddOpen(true)}
            icon={<Plus size={15} weight="bold" />}
          >
            Add
          </Button>
        }
      />

      <div className="flex flex-col gap-3.5 pb-2">
        {/* Fast-Track Notification Status Card */}
        <div className="glass-card p-3.5 flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor:
                notifStatus.kind === 'all_done'
                  ? 'rgba(48, 209, 88, 0.16)'
                  : notifStatus.kind === 'pending'
                  ? 'rgba(10, 132, 255, 0.16)'
                  : 'rgba(255, 159, 10, 0.16)',
              color:
                notifStatus.kind === 'all_done'
                  ? '#30D158'
                  : notifStatus.kind === 'pending'
                  ? '#64D2FF'
                  : '#FF9F0A',
            }}
          >
            {notifStatus.kind === 'all_done' ? (
              <Sparkle size={18} weight="fill" />
            ) : (
              <Bell size={18} weight="duotone" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-bold text-white leading-tight truncate">
              {notifStatus.title}
            </div>
            <div className="text-[11px] text-white/65 leading-snug mt-0.5 line-clamp-2">
              {notifStatus.body}
            </div>
          </div>
        </div>

        {/* Filter Segmented Control */}
        <Segmented<TaskFilter>
          options={[
            { value: 'today', label: `Today (${counts.today})` },
            { value: 'upcoming', label: `Upcoming (${counts.upcoming})` },
            { value: 'done', label: `Done (${counts.done})` },
          ]}
          value={filter}
          onChange={setFilter}
          tint="#0A84FF"
        />

        {/* Task List */}
        {filteredTasks.length === 0 ? (
          <EmptyState
            icon={<CheckCircle weight="bold" />}
            title={filter === 'done' ? 'No completed tasks' : 'All clear for now'}
            description={
              filter === 'done'
                ? 'Finish tasks to see them archived here.'
                : 'Great job staying ahead of your schedule!'
            }
            actionLabel={filter !== 'done' ? 'Add Task' : undefined}
            onAction={() => setIsAddOpen(true)}
            tint="#0A84FF"
          />
        ) : (
          <GroupedList
            header={
              filter === 'today'
                ? "Today's Schedule"
                : filter === 'upcoming'
                ? 'Upcoming Queue'
                : 'Completed Log'
            }
          >
            {filteredTasks.map((task) => (
              <SwipeActions
                key={task.id}
                actions={
                  task.completed
                    ? [
                        {
                          key: 'restore',
                          label: 'Restore',
                          icon: <Check size={18} weight="bold" />,
                          color: 'var(--app-accent, #0A84FF)',
                          onClick: () => handleRestoreTaskToToday(task),
                        },
                        {
                          key: 'delete',
                          label: 'Delete',
                          icon: <Trash size={18} weight="bold" />,
                          color: '#FF453A',
                          onClick: () => handleDeleteTask(task.id),
                        },
                      ]
                    : [
                        {
                          key: 'toggle',
                          label: 'Done',
                          icon: <Check size={18} weight="bold" />,
                          color: 'var(--app-accent, #0A84FF)',
                          onClick: () => handleToggleTask(task),
                        },
                        {
                          key: 'delete',
                          label: 'Delete',
                          icon: <Trash size={18} weight="bold" />,
                          color: '#FF453A',
                          onClick: () => handleDeleteTask(task.id),
                        },
                      ]
                }
              >
                <ListRow
                  icon={
                    <CheckCircle
                      weight={task.completed ? 'fill' : 'regular'}
                      style={task.completed ? { color: 'var(--app-accent-text, #64D2FF)' } : undefined}
                      className={task.completed ? '' : 'text-[rgba(235,235,245,0.40)]'}
                    />
                  }
                  iconTint={task.completed ? '#30D158' : '#0A84FF'}
                  title={
                    <span
                      className={
                        task.completed
                          ? 'line-through text-[rgba(235,235,245,0.40)]'
                          : 'text-white'
                      }
                    >
                      {task.text}
                    </span>
                  }
                  subtitle={task.subtask || (task.completed ? 'Completed · Seen mode' : undefined)}
                  trailing={task.startTime || task.reminderTime || undefined}
                  onClick={task.completed ? undefined : () => handleToggleTask(task)}
                />
              </SwipeActions>
            ))}
          </GroupedList>
        )}
      </div>

      {/* Add Task Sheet */}
      <Sheet
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        detent="half"
        title="New Task"
      >
        <div className="flex flex-col gap-4 py-2">
          <TextField
            label="Title"
            placeholder="What needs to be done?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />

          <TextField
            label="Category"
            placeholder="Work, Study, Personal..."
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
              Priority
            </label>
            <Segmented<'low' | 'medium' | 'high'>
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ]}
              value={priority}
              onChange={setPriority}
              tint={priorityColor(priority)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
              Reminder Time (Optional)
            </label>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="w-full h-11 px-3.5 rounded-2xl glass-flat text-sm text-white outline-none"
            />
          </div>

          <div className="pt-3">
            <Button
              variant="prominent"
              tint="#0A84FF"
              className="w-full"
              disabled={!title.trim()}
              onClick={handleCreateTask}
            >
              Add Task
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

