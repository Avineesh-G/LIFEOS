import React, { useState } from 'react';
import type { CurrencyCode } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { getCurrencySymbol } from '../../../utils/currency';
import { Sheet, TextField, Button, ArrowUpRight, ArrowDownLeft } from '../../../ui';

// ── Section 1: Add Money Lent / Borrowed Modal Sheet ────────────────────────
export interface AddLentRecordSheetProps {
  isOpen: boolean;
  onClose: () => void;
  currency?: CurrencyCode;
  onSave: (payload: {
    personName: string;
    amount: number;
    note: string;
    type: 'given' | 'borrowed';
  }) => Promise<void>;
}

export default function AddLentRecordSheet({ isOpen, onClose, currency = 'INR', onSave }: AddLentRecordSheetProps) {
  const [lentType, setLentType] = useState<'given' | 'borrowed'>('given');
  const [lentPerson, setLentPerson] = useState('');
  const [lentAmount, setLentAmount] = useState('');
  const [lentNote, setLentNote] = useState('');

  const handleSubmit = async () => {
    const num = parseFloat(lentAmount);
    const person = lentPerson.trim();
    if (!person || isNaN(num) || num <= 0) return;
    triggerHaptic('success');
    await onSave({
      personName: person,
      amount: num,
      note: lentNote.trim(),
      type: lentType,
    });
    setLentPerson('');
    setLentAmount('');
    setLentNote('');
    setLentType('given');
    onClose();
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} detent="half" title="Add Lent / Borrowed Record">
      <div className="flex flex-col gap-3.5 py-1.5">
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
            Transaction Flow
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setLentType('given');
              }}
              className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                lentType === 'given'
                  ? 'bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)] shadow-sm'
                  : 'glass-tile text-[rgba(235,235,245,0.65)]'
              }`}
            >
              <ArrowUpRight size={14} weight="bold" />
              <span>I Gave (Lent)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setLentType('borrowed');
              }}
              className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                lentType === 'borrowed'
                  ? 'bg-[#1B1B20] text-[#D6708D] shadow-sm'
                  : 'glass-tile text-[rgba(235,235,245,0.65)]'
              }`}
            >
              <ArrowDownLeft size={14} weight="bold" />
              <span>I Borrowed</span>
            </button>
          </div>
        </div>

        <TextField
          label="Person / Contact Name"
          placeholder="Shivansh, Rahul, Priya..."
          value={lentPerson}
          onChange={(e) => setLentPerson(e.target.value)}
          autoFocus
        />

        <TextField
          label={`Amount (${getCurrencySymbol(currency)} ${currency})`}
          type="number"
          placeholder={currency === 'USD' ? '50' : '500'}
          value={lentAmount}
          onChange={(e) => setLentAmount(e.target.value)}
        />

        <TextField
          label="Note / Purpose (Optional)"
          placeholder="Biryani, Dinner split, Rent..."
          value={lentNote}
          onChange={(e) => setLentNote(e.target.value)}
        />

        <div className="pt-2">
          <Button
            variant="prominent"
            className="w-full"
            disabled={!lentPerson.trim() || !lentAmount.trim()}
            onClick={handleSubmit}
          >
            {lentType === 'given' ? 'Save Lent Entry' : 'Save Borrowed Entry'}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

