import React, { useState, useEffect, useCallback } from 'react';
import { auth } from '../../../firebase';
import {
  listUserMemories,
  createUserMemory,
  toggleUserMemory,
  updateUserMemoryContent,
  deleteUserMemory,
  type UserMemory,
} from '../../../services/ai/memoryService';
import { triggerHaptic } from '../../../utils/haptics';
import {
  Sheet,
  Button,
  TextField,
  Brain,
  Plus,
  Trash,
  PencilSimple,
  Check,
  X,
  ShieldCheck,
} from '../../../ui';

const MEMORY_CATEGORIES: UserMemory['category'][] = [
  'preference',
  'study',
  'workout',
  'budget',
  'travel',
  'todo',
  'general',
];

export interface LunaMemorySheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LunaMemorySheet({ isOpen, onClose }: LunaMemorySheetProps) {
  const userId = auth.currentUser?.uid || 'guest';
  const [memories, setMemories] = useState<UserMemory[]>([]);
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<UserMemory['category']>('preference');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const refreshMemories = useCallback(() => {
    setMemories(listUserMemories(userId));
  }, [userId]);

  useEffect(() => {
    if (isOpen) {
      refreshMemories();
    }
  }, [isOpen, refreshMemories]);

  const handleCreate = () => {
    const trimmed = newContent.trim();
    if (!trimmed) return;
    triggerHaptic('success');
    const next = createUserMemory(userId, newCategory, trimmed, 'user_created');
    setMemories(next);
    setNewContent('');
  };

  const handleToggle = (id: string, enabled: boolean) => {
    triggerHaptic('selection');
    setMemories(toggleUserMemory(userId, id, !enabled));
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    triggerHaptic('success');
    setMemories(updateUserMemoryContent(userId, id, trimmed));
    setEditingId(null);
    setEditDraft('');
  };

  const handleDelete = (id: string) => {
    triggerHaptic('light');
    setMemories(deleteUserMemory(userId, id));
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      detent="full"
      title={
        <div className="flex items-center gap-2">
          <Brain size={17} weight="duotone" style={{ color: '#C084FC' }} />
          <span>Luna Saved Memory</span>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5 pb-6">
        <div className="glass-flat rounded-[18px] px-3.5 py-2.5 flex items-start gap-2.5 text-[11.5px] text-[rgba(235,235,245,0.68)]">
          <ShieldCheck size={16} weight="duotone" style={{ color: '#4ADE80' }} className="shrink-0 mt-0.5" />
          <span>
            Facts saved here personalize Luna responses. Sensitive keys/OTPs are automatically redacted and Vault records remain strictly excluded.
          </span>
        </div>

        {/* Add Memory Card */}
        <div className="glass-card rounded-[22px] p-3.5 space-y-2.5">
          <TextField
            label="Remember a preference or goal"
            placeholder="e.g., Vegetarian on Tuesdays, studying for OS endsem..."
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreate();
            }}
          />

          <div className="flex flex-wrap gap-1.5">
            {MEMORY_CATEGORIES.map((cat) => {
              const active = newCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setNewCategory(cat);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold capitalize cursor-pointer transition-colors ${
                    active ? 'bg-[#1B1B20]' : 'glass-flat text-[rgba(235,235,245,0.58)]'
                  }`}
                  style={active ? { color: '#C084FC' } : undefined}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <Button
            variant="prominent"
            size="sm"
            className="w-full"
            disabled={!newContent.trim()}
            icon={<Plus size={15} weight="bold" />}
            onClick={handleCreate}
          >
            Save Memory
          </Button>
        </div>

        {/* Stored Memories List */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.48)] px-1">
            Saved Facts ({memories.length})
          </div>

          {memories.length === 0 ? (
            <div className="glass-card rounded-[20px] p-5 text-center space-y-1">
              <div className="text-[13px] font-semibold text-white">No saved memories yet</div>
              <div className="text-[11.5px] text-[rgba(235,235,245,0.55)]">
                Add study goals, dietary rules, or routines above so Luna remembers them automatically.
              </div>
            </div>
          ) : (
            memories.map((mem) => (
              <div
                key={mem.id}
                className={`glass-card rounded-[18px] p-3 flex flex-col gap-2 ${
                  mem.enabled ? '' : 'opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1B1B20]"
                    style={{ color: '#C084FC' }}
                  >
                    {mem.category}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggle(mem.id, mem.enabled)}
                      className="px-2 py-0.5 rounded-full bg-[#1B1B20] text-[10px] font-bold cursor-pointer"
                      style={{ color: mem.enabled ? '#4ADE80' : 'rgba(235,235,245,0.50)' }}
                    >
                      {mem.enabled ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(mem.id);
                        setEditDraft(mem.content);
                      }}
                      className="p-1 text-[rgba(235,235,245,0.50)] hover:text-white cursor-pointer"
                      aria-label="Edit memory"
                    >
                      <PencilSimple size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(mem.id)}
                      className="p-1 text-[rgba(235,235,245,0.50)] hover:text-[#FB7185] cursor-pointer"
                      aria-label="Delete memory"
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </div>

                {editingId === mem.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#1B1B20] text-xs text-white focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(mem.id)}
                      className="p-1.5 rounded-lg bg-[#1B1B20] text-[#4ADE80] cursor-pointer"
                      aria-label="Save edit"
                    >
                      <Check size={14} weight="bold" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-lg bg-[#1B1B20] text-[rgba(235,235,245,0.6)] cursor-pointer"
                      aria-label="Cancel edit"
                    >
                      <X size={14} weight="bold" />
                    </button>
                  </div>
                ) : (
                  <p className="text-[12.5px] text-white leading-snug">{mem.content}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </Sheet>
  );
}

