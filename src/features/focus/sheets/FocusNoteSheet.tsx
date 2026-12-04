import React, { useState } from 'react';
import { Sheet, TextField, Button } from '../../../ui';

// ── Section 1: Mid-Session Thought Capture Sheet ────────────────────────────
export interface FocusNoteSheetProps {
  isOpen: boolean;
  onClose: () => void;
  accentText: string;
  onSaveNote: (note: string, countAsDistraction: boolean) => void;
}

export default function FocusNoteSheet({
  isOpen,
  onClose,
  accentText,
  onSaveNote,
}: FocusNoteSheetProps) {
  const [quickNoteInput, setQuickNoteInput] = useState('');
  const [markDistraction, setMarkDistraction] = useState(false);

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      detent="half"
      title="Capture Thought Without Breaking Flow"
    >
      <div className="space-y-4 py-1">
        <TextField
          label="Quick note or parked idea"
          placeholder="e.g., Check assignment submission format after block"
          value={quickNoteInput}
          onChange={(e) => setQuickNoteInput(e.target.value)}
          onClear={() => setQuickNoteInput('')}
        />
        <div className="flex items-center justify-between p-3 rounded-2xl glow-card">
          <span className="text-sm text-white font-medium">Log as distraction interruption</span>
          <button
            type="button"
            onClick={() => setMarkDistraction((v) => !v)}
            className="px-3 py-1 rounded-full text-xs font-bold"
            style={{
              background: markDistraction
                ? 'color-mix(in srgb, var(--app-accent-text, #E28BA4) 22%, #1C1C22)'
                : 'rgba(255,255,255,0.06)',
              color: markDistraction ? accentText : 'rgba(240,240,245,0.7)',
            }}
          >
            {markDistraction ? 'Counted' : 'Note Only'}
          </button>
        </div>
        <Button
          variant="prominent"
          className="w-full"
          onClick={() => {
            if (quickNoteInput.trim()) {
              onSaveNote(quickNoteInput, markDistraction);
              setQuickNoteInput('');
              setMarkDistraction(false);
              onClose();
            }
          }}
        >
          Save Note & Stay Focused
        </Button>
      </div>
    </Sheet>
  );
}

