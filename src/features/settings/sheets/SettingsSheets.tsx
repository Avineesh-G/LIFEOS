import React from 'react';
import { Sheet } from '../../../ui/feedback/Sheet';
import { Button } from '../../../ui/controls/Button';
import { TextField } from '../../../ui/controls/TextField';
import { WarningCircle, LunaComicBubbleIcon } from '../../../ui/tokens/icons';
import { triggerHaptic } from '../../../utils/haptics';

// ── Section 1: Groq AI Key Configuration Sheet ──────────────────────────────
export interface SettingsAiKeySheetProps {
  isOpen: boolean;
  onClose: () => void;
  groqKey: string;
  onChangeGroqKey: (val: string) => void;
}

export function SettingsAiKeySheet({
  isOpen,
  onClose,
  groqKey,
  onChangeGroqKey,
}: SettingsAiKeySheetProps) {
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center justify-center gap-2">
          <LunaComicBubbleIcon size={20} />
          <span>Groq AI Settings</span>
        </div>
      }
      footer={
        <div className="flex justify-end">
          <Button
            variant="prominent"
            className="w-full font-bold"
            onClick={() => {
              triggerHaptic('medium');
              onClose();
            }}
          >
            Save Key
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-white">
        <div className="p-3.5 rounded-2xl glass-card flex items-center gap-3.5 shadow-lg">
          <div
            className="w-12 h-12 rounded-2xl glass-tile shrink-0 shadow-md flex items-center justify-center"
            style={{ color: 'var(--app-accent-text, #93C5FD)' }}
          >
            <LunaComicBubbleIcon size={26} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white tracking-tight">Luna AI Engine</h4>
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                  color: 'var(--app-accent-text, #93C5FD)',
                }}
              >
                {groqKey ? 'Direct Key' : 'Proxy Mode'}
              </span>
            </div>
            <p className="text-[11px] text-white/60 mt-0.5 leading-snug">
              High-speed conversational inference with automated model fallback.
            </p>
          </div>
        </div>

        <p className="text-xs text-white/70 leading-relaxed">
          Enter your custom Groq API key to power Luna AI directly with high-speed Llama models, or leave empty to use the built-in LifeOS intelligence proxy.
        </p>
        <TextField
          label="Groq API Key"
          value={groqKey}
          onChange={(e) => onChangeGroqKey(e.target.value)}
          placeholder="gsk_..."
        />
      </div>
    </Sheet>
  );
}

// ── Section 2: Reset Confirmation Sheet ─────────────────────────────────────
export interface SettingsResetSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmReset: () => Promise<void>;
}

export function SettingsResetSheet({
  isOpen,
  onClose,
  onConfirmReset,
}: SettingsResetSheetProps) {
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Reset All Data?">
      <div className="space-y-4 py-2 text-white text-center">
        <WarningCircle size={40} className="text-[var(--app-accent-text,#93C5FD)] mx-auto" />
        <p className="text-sm text-white/80 leading-relaxed">
          This will permanently delete all local tasks, workout logs, nutrition history, and routines.
        </p>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button variant="glass" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              triggerHaptic('error');
              onClose();
              await onConfirmReset();
            }}
          >
            Reset Data
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

