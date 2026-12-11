import React, { useState } from 'react';
import type { CurrencyCode } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { getCurrencySymbol } from '../../../utils/currency';
import { Sheet, TextField, Button } from '../../../ui';

const CATEGORIES = ['Education', 'Subscriptions', 'Housing / Mess', 'Health / Gym', 'Transport', 'Other'];

export interface AddRecurringBillSheetProps {
  isOpen: boolean;
  onClose: () => void;
  currency?: CurrencyCode;
  onSave: (payload: {
    title: string;
    amount: number;
    category: string;
    billingDay: number;
    autoPost: boolean;
  }) => Promise<void>;
}

export default function AddRecurringBillSheet({
  isOpen,
  onClose,
  currency = 'INR',
  onSave,
}: AddRecurringBillSheetProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Subscriptions');
  const [billingDay, setBillingDay] = useState('1');
  const [autoPost, setAutoPost] = useState(true);

  const handleSubmit = async () => {
    const cleanTitle = title.trim();
    const num = parseFloat(amount);
    const dayNum = Math.max(1, Math.min(28, parseInt(billingDay, 10) || 1));
    if (!cleanTitle || isNaN(num) || num <= 0) return;

    triggerHaptic('success');
    await onSave({
      title: cleanTitle,
      amount: Math.round(num * 100) / 100,
      category,
      billingDay: dayNum,
      autoPost,
    });
    setTitle('');
    setAmount('');
    setBillingDay('1');
    setAutoPost(true);
    onClose();
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} detent="full" title="Add Fixed Monthly Bill">
      <div className="flex flex-col gap-3.5 py-1.5 pb-6">
        <TextField
          label="Bill Title"
          placeholder="Gym Membership, Mess Fee, Mobile Plan..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />

        <div className="grid grid-cols-2 gap-2.5">
          <TextField
            label={`Amount (${getCurrencySymbol(currency)} ${currency})`}
            type="number"
            placeholder={currency === 'USD' ? '20' : '1500'}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <TextField
            label="Billing Day (1–28)"
            type="number"
            min="1"
            max="28"
            placeholder="1"
            value={billingDay}
            onChange={(e) => setBillingDay(e.target.value)}
          />
        </div>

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
                  setCategory(cat);
                }}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  category === cat
                    ? 'droplet-active font-bold'
                    : 'glass-flat text-[rgba(235,235,245,0.65)] hover:text-white'
                }`}
                style={category === cat ? { color: 'var(--app-accent-text, #38BDF8)' } : undefined}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setAutoPost((v) => !v);
          }}
          className="w-full glass-tile rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-white">Auto-post on billing day</div>
            <div className="text-[11px] text-[rgba(235,235,245,0.55)]">
              Automatically logs once per month without duplicates
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#1B1B20] shrink-0"
            style={{ color: autoPost ? '#4ADE80' : 'rgba(235,235,245,0.45)' }}
          >
            {autoPost ? 'ON' : 'OFF'}
          </span>
        </button>

        <Button
          variant="prominent"
          className="w-full"
          disabled={!title.trim() || !amount.trim()}
          onClick={handleSubmit}
        >
          Save Fixed Bill
        </Button>
      </div>
    </Sheet>
  );
}

