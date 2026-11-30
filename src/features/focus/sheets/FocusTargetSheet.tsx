import React, { useState } from 'react';
import type { AppData, Task } from '../../../types';
import {
  Sheet,
  TextField,
  Button,
  GroupedList,
  ListRow,
  CheckCircle,
  RocketLaunch,
  Clock,
} from '../../../ui';

type ProjectItem = NonNullable<AppData['projects']>[number];

// ── Section 1: Target & Task Linker Sheet ───────────────────────────────────
export interface FocusTargetSheetProps {
  isOpen: boolean;
  onClose: () => void;
  pendingTasks: Task[];
  projects: ProjectItem[];
  todaySubjects: string[];
  onSelectTarget: (label: string, linkedTaskId?: string, linkedProjectId?: string) => void;
}

export default function FocusTargetSheet({
  isOpen,
  onClose,
  pendingTasks,
  projects,
  todaySubjects,
  onSelectTarget,
}: FocusTargetSheetProps) {
  const [customTargetInput, setCustomTargetInput] = useState('');
  const activeProjects = projects.filter((p) => p.status === 'active').slice(0, 10);

  return (
    <Sheet isOpen={isOpen} onClose={onClose} detent="half" title="Link Task or Subject">
      <div className="space-y-4">
        <div className="flex gap-2">
          <TextField
            placeholder="Custom focus topic..."
            value={customTargetInput}
            onChange={(e) => setCustomTargetInput(e.target.value)}
            onClear={() => setCustomTargetInput('')}
          />
          <Button
            variant="prominent"
            onClick={() => {
              if (customTargetInput.trim()) {
                onSelectTarget(customTargetInput.trim(), undefined, undefined);
                setCustomTargetInput('');
                onClose();
              }
            }}
          >
            Set
          </Button>
        </div>

        {pendingTasks.length > 0 && (
          <GroupedList header="PENDING TO-DO TASKS">
            {pendingTasks.map((task, idx) => (
              <ListRow
                key={task.id}
                icon={<CheckCircle size={18} weight="duotone" />}
                title={task.text}
                subtitle={task.subtask || task.date}
                onClick={() => {
                  onSelectTarget(task.text, task.id, undefined);
                  onClose();
                }}
                showSeparator={idx < pendingTasks.length - 1}
              />
            ))}
          </GroupedList>
        )}

        {activeProjects.length > 0 && (
          <GroupedList header="ACTIVE PROJECTS">
            {activeProjects.map((proj, idx, arr) => {
              const nextMs = proj.milestones.find((m) => !m.completed);
              const label = nextMs ? `${proj.title} — ${nextMs.title}` : proj.title;
              return (
                <ListRow
                  key={proj.id}
                  icon={<RocketLaunch size={18} weight="duotone" />}
                  title={proj.title}
                  subtitle={nextMs ? `Next: ${nextMs.title}` : `${proj.milestones.length} milestones`}
                  onClick={() => {
                    onSelectTarget(label, undefined, proj.id);
                    onClose();
                  }}
                  showSeparator={idx < arr.length - 1}
                />
              );
            })}
          </GroupedList>
        )}

        {todaySubjects.length > 0 && (
          <GroupedList header="TIMETABLE SUBJECTS">
            {todaySubjects.map((subj, idx) => (
              <ListRow
                key={subj}
                icon={<Clock size={18} weight="duotone" />}
                title={subj}
                onClick={() => {
                  onSelectTarget(subj, undefined, undefined);
                  onClose();
                }}
                showSeparator={idx < todaySubjects.length - 1}
              />
            ))}
          </GroupedList>
        )}
      </div>
    </Sheet>
  );
}

