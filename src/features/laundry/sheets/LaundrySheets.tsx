import React from 'react';
import { Sheet } from '../../../ui/feedback/Sheet';
import { Button } from '../../../ui/controls/Button';
import { Stepper } from '../../../ui/controls/Stepper';
import { TextField } from '../../../ui/controls/TextField';
import type { LaundryBatch } from '../../../types';

// ── Section 1: Log New Laundry Batch Sheet ──────────────────────────────────
export interface LaundryLogSheetProps {
  isOpen: boolean;
  onClose: () => void;
  totalClothesInNewBatch: number;
  submitDate: string;
  returnDate: string;
  allCategoriesForNew: string[];
  itemCounts: Record<string, number>;
  customItemName: string;
  notes: string;
  onChangeSubmitDate: (val: string) => void;
  onChangeReturnDate: (val: string) => void;
  onUpdateItemCount: (cat: string, nextVal: number) => void;
  onChangeCustomItemName: (val: string) => void;
  onAddCustomCategory: () => void;
  onChangeNotes: (val: string) => void;
  onCreateBatch: () => Promise<void>;
}

export function LaundryLogSheet({
  isOpen,
  onClose,
  totalClothesInNewBatch,
  submitDate,
  returnDate,
  allCategoriesForNew,
  itemCounts,
  customItemName,
  notes,
  onChangeSubmitDate,
  onChangeReturnDate,
  onUpdateItemCount,
  onChangeCustomItemName,
  onAddCustomCategory,
  onChangeNotes,
  onCreateBatch,
}: LaundryLogSheetProps) {
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={`Log Laundry (${totalClothesInNewBatch} items)`}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] uppercase tracking-wider text-[#8E8E93] block mb-1">
              Submit Date
            </label>
            <input
              type="date"
              value={submitDate}
              onChange={(e) => onChangeSubmitDate(e.target.value)}
              className="w-full bg-[#2C2C2E] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-[#8E8E93] block mb-1">
              Return Date
            </label>
            <input
              type="date"
              value={returnDate}
              onChange={(e) => onChangeReturnDate(e.target.value)}
              className="w-full bg-[#2C2C2E] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          <label className="text-[11px] uppercase tracking-wider text-[#8E8E93] block">Item Breakdown</label>
          {allCategoriesForNew.map((cat) => (
            <div key={cat} className="flex items-center justify-between p-2.5 rounded-xl bg-[#2C2C2E]">
              <span className="text-xs text-white font-medium">{cat}</span>
              <Stepper
                value={itemCounts[cat] || 0}
                onChange={(val) => onUpdateItemCount(cat, val)}
                min={0}
                max={99}
                size="sm"
              />
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={customItemName}
            onChange={(e) => onChangeCustomItemName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAddCustomCategory();
              }
            }}
            placeholder="Add custom item..."
            className="flex-1 bg-[#2C2C2E] rounded-xl px-3 py-2 text-xs text-white focus:outline-none placeholder:text-[#636366]"
          />
          <Button size="sm" variant="glass" onClick={onAddCustomCategory}>
            Add
          </Button>
        </div>

        <TextField
          label="Notes (optional)"
          value={notes}
          onChange={(e) => onChangeNotes(e.target.value)}
          placeholder="e.g. Iron only shirts, separate whites..."
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="glass" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="prominent"
            tint="#63E6E2"
            disabled={totalClothesInNewBatch === 0}
            onClick={onCreateBatch}
          >
            Save Batch
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

// ── Section 2: Edit Laundry Batch Sheet ─────────────────────────────────────
export interface LaundryEditSheetProps {
  batchToEdit: LaundryBatch | null;
  onClose: () => void;
  editSubmitDate: string;
  editReturnDate: string;
  editItemCounts: Record<string, number>;
  editNotes: string;
  onChangeSubmitDate: (val: string) => void;
  onChangeReturnDate: (val: string) => void;
  onUpdateEditItemCount: (cat: string, nextVal: number) => void;
  onChangeEditNotes: (val: string) => void;
  onSaveEdit: () => Promise<void>;
}

export function LaundryEditSheet({
  batchToEdit,
  onClose,
  editSubmitDate,
  editReturnDate,
  editItemCounts,
  editNotes,
  onChangeSubmitDate,
  onChangeReturnDate,
  onUpdateEditItemCount,
  onChangeEditNotes,
  onSaveEdit,
}: LaundryEditSheetProps) {
  return (
    <Sheet isOpen={!!batchToEdit} onClose={onClose} title="Edit Laundry Batch">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] uppercase tracking-wider text-[#8E8E93] block mb-1">
              Submit Date
            </label>
            <input
              type="date"
              value={editSubmitDate}
              onChange={(e) => onChangeSubmitDate(e.target.value)}
              className="w-full bg-[#2C2C2E] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-[#8E8E93] block mb-1">
              Return Date
            </label>
            <input
              type="date"
              value={editReturnDate}
              onChange={(e) => onChangeReturnDate(e.target.value)}
              className="w-full bg-[#2C2C2E] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          <label className="text-[11px] uppercase tracking-wider text-[#8E8E93] block">Item Breakdown</label>
          {Object.keys(editItemCounts).map((cat) => (
            <div key={cat} className="flex items-center justify-between p-2.5 rounded-xl bg-[#2C2C2E]">
              <span className="text-xs text-white font-medium">{cat}</span>
              <Stepper
                value={editItemCounts[cat] || 0}
                onChange={(val) => onUpdateEditItemCount(cat, val)}
                min={0}
                max={99}
                size="sm"
              />
            </div>
          ))}
        </div>

        <TextField
          label="Notes (optional)"
          value={editNotes}
          onChange={(e) => onChangeEditNotes(e.target.value)}
          placeholder="e.g. Iron only shirts..."
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="glass" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="prominent" tint="#63E6E2" onClick={onSaveEdit}>
            Save Changes
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

