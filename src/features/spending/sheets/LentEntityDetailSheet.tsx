import React, { useState, useEffect } from 'react';
import type { MoneyLentItem } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import {
  Sheet,
  TextField,
  Button,
  Clock,
  Check,
  Trash,
  ArrowUpRight,
  ArrowDownLeft,
} from '../../../ui';

// ── Section 1: Selected Entity Status, Returned Selection & Editor Sheet ────
export interface LentEntityDetailSheetProps {
  item: MoneyLentItem | null;
  onClose: () => void;
  onSetStatus: (item: MoneyLentItem, status: 'pending' | 'returned') => Promise<void>;
  onSaveEdits: (
    item: MoneyLentItem,
    edits: { personName: string; amount: number; note: string; type: 'given' | 'borrowed' }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function LentEntityDetailSheet({
  item,
  onClose,
  onSetStatus,
  onSaveEdits,
  onDelete,
}: LentEntityDetailSheetProps) {
  const [editPerson, setEditPerson] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editType, setEditType] = useState<'given' | 'borrowed'>('given');

  useEffect(() => {
    if (!item) return;
    setEditPerson(item.personName);
    setEditAmount(String(item.amount));
    setEditNote(item.note || '');
    setEditType(item.type === 'borrowed' ? 'borrowed' : 'given');
  }, [item]);

  const handleSave = async () => {
    if (!item) return;
    const num = parseFloat(editAmount);
    const person = editPerson.trim();
    if (!person || isNaN(num) || num <= 0) return;
    triggerHaptic('success');
    await onSaveEdits(item, {
      personName: person,
      amount: num,
      note: editNote.trim(),
      type: editType,
    });
    onClose();
  };

  return (
    <Sheet
      isOpen={Boolean(item)}
      onClose={onClose}
      detent="full"
      title={item ? item.personName : 'Record Details'}
    >
      {item && (
        <div className="flex flex-col gap-3.5 pb-6">
          {/* Settlement Status Selector (Pending vs Returned) */}
          <div className="p-3.5 rounded-[20px] glass-tile flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/55 block">
                  Settlement Status
                </span>
                <span className="text-[12px] text-white/75 mt-0.5 block">
                  {item.status === 'returned'
                    ? `Returned${item.returnedDate ? ` on ${item.returnedDate}` : ''}`
                    : 'Currently pending settlement'}
                </span>
              </div>
              <span
                className={`text-[15px] font-bold tabular-nums shrink-0 ${
                  item.type !== 'borrowed' ? 'text-[var(--app-accent-text,#93C5FD)]' : 'text-[#D6708D]'
                }`}
              >
                {item.type !== 'borrowed' ? '+' : '-'}Rs {item.amount}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSetStatus(item, 'pending')}
                className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer touch-manipulation ${
                  item.status === 'pending'
                    ? 'droplet-active'
                    : 'bg-white/[0.06] text-white/60 hover:text-white'
                }`}
                style={item.status === 'pending' ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
              >
                <Clock size={14} weight="bold" />
                <span>Pending</span>
              </button>

              <button
                type="button"
                onClick={() => onSetStatus(item, 'returned')}
                className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                  item.status === 'returned'
                    ? 'bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)]'
                    : 'bg-white/[0.06] text-white/75 hover:text-[var(--app-accent-text,#93C5FD)] hover:bg-[#1B1B20]'
                }`}
              >
                <Check size={14} weight="bold" />
                <span>Returned</span>
              </button>
            </div>
          </div>

          {/* Edit Entity Fields */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
                Transaction Flow
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setEditType('given');
                  }}
                  className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                    editType === 'given'
                      ? 'bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)]'
                      : 'glass-tile text-[rgba(235,235,245,0.60)]'
                  }`}
                >
                  <ArrowUpRight size={14} weight="bold" />
                  <span>I Gave (Lent)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setEditType('borrowed');
                  }}
                  className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                    editType === 'borrowed'
                      ? 'bg-[#1B1B20] text-[#D6708D]'
                      : 'glass-tile text-[rgba(235,235,245,0.60)]'
                  }`}
                >
                  <ArrowDownLeft size={14} weight="bold" />
                  <span>I Borrowed</span>
                </button>
              </div>
            </div>

            <TextField
              label="Person / Contact Name"
              value={editPerson}
              onChange={(e) => setEditPerson(e.target.value)}
            />

            <TextField
              label="Amount (Rs)"
              type="number"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
            />

            <TextField
              label="Note / Purpose"
              placeholder="Biryani, Dinner split, Rent..."
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Button
              variant="destructive"
              size="md"
              onClick={() => onDelete(item.id)}
              icon={<Trash size={14} weight="bold" />}
            >
              Delete
            </Button>
            <Button
              variant="prominent"
              size="md"
              disabled={!editPerson.trim() || !editAmount.trim()}
              onClick={handleSave}
              icon={<Check size={14} weight="bold" />}
            >
              Save
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

