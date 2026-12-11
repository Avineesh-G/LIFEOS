import React, { useState } from 'react';
import type { CurrencyCode } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { getCurrencySymbol } from '../../../utils/currency';
import { Sheet, TextField, Button } from '../../../ui';

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Other'];

// ── Section 1: Add Expense Modal Sheet ──────────────────────────────────────
export interface AddExpenseSheetProps {
  isOpen: boolean;
  onClose: () => void;
  currency?: CurrencyCode;
  onSave: (amount: number, category: string, note: string) => Promise<void>;
}

export default function AddExpenseSheet({ isOpen, onClose, currency = 'INR', onSave }: AddExpenseSheetProps) {
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Food');
  const [expenseNote, setExpenseNote] = useState('');

  const handleSubmit = async () => {
    const num = parseFloat(expenseAmount);
    if (isNaN(num) || num <= 0) return;
    triggerHaptic('success');
    await onSave(num, expenseCategory, expenseNote.trim());
    setExpenseAmount('');
    setExpenseNote('');
    onClose();
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} detent="half" title="Log Expense">
      <div className="flex flex-col gap-3.5 py-1.5">
        <TextField
          label={`Amount (${getCurrencySymbol(currency)} ${currency})`}
          type="number"
          placeholder={currency === 'USD' ? '15' : '150'}
          value={expenseAmount}
          onChange={(e) => setExpenseAmount(e.target.value)}
          autoFocus
        />

        <TextField
          label="Note / Description"
          placeholder="Lunch, Taxi, Groceries..."
          value={expenseNote}
          onChange={(e) => setExpenseNote(e.target.value)}
        />

        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
            Category
          </label>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setExpenseCategory(cat);
                }}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  expenseCategory === cat
                    ? 'droplet-active font-bold'
                    : 'glass-flat text-[rgba(235,235,245,0.65)] hover:text-white'
                }`}
                style={expenseCategory === cat ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <Button
            variant="prominent"
            className="w-full"
            disabled={!expenseAmount.trim()}
            onClick={handleSubmit}
          >
            Save Expense
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

