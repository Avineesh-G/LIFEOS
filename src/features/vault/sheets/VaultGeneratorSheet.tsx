import React, { useMemo } from 'react';
import { ArrowClockwise, Check } from '@phosphor-icons/react';
import { Sheet } from '../../../ui/feedback/Sheet';
import { Button } from '../../../ui/controls/Button';
import {
  generateSecurePassword,
  evaluatePasswordStrength,
  type GeneratorOptions,
} from '../../../utils/cryptoVault';
import { triggerHaptic } from '../../../utils/haptics';

// ── Section 1: Password Generator Sheet ─────────────────────────────────────
export interface VaultGeneratorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  generatedPassword: string;
  genOptions: GeneratorOptions;
  onChangeOptions: (opts: GeneratorOptions) => void;
  onChangePassword: (pw: string) => void;
  onRegenerate: () => void;
  onCopyOnly: () => Promise<void>;
  onUsePassword: () => void;
}

export default function VaultGeneratorSheet({
  isOpen,
  onClose,
  generatedPassword,
  genOptions,
  onChangeOptions,
  onChangePassword,
  onRegenerate,
  onCopyOnly,
  onUsePassword,
}: VaultGeneratorSheetProps) {
  const genPasswordStrength = useMemo(
    () => evaluatePasswordStrength(generatedPassword),
    [generatedPassword]
  );

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Password Generator">
      <div className="space-y-4">
        <div className="p-3.5 rounded-xl glass-card space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-bold text-white break-all select-all">
              {generatedPassword}
            </span>
            <button
              type="button"
              onClick={onRegenerate}
              className="p-2 rounded-lg text-[#8E8E93] hover:text-white hover:bg-white/10"
              title="Regenerate"
            >
              <ArrowClockwise size={16} />
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#8E8E93]">Strength</span>
            <span className={`font-semibold ${genPasswordStrength.color.split(' ')[0]}`}>
              {genPasswordStrength.label}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#8E8E93]">
            <span>Length</span>
            <span className="text-white font-mono">{genOptions.length} chars</span>
          </div>
          <input
            type="range"
            min="8"
            max="32"
            value={genOptions.length}
            onChange={(e) => {
              const l = Number(e.target.value);
              const updated = { ...genOptions, length: l };
              onChangeOptions(updated);
              onChangePassword(generateSecurePassword(updated));
            }}
            className="w-full accent-[#8E7CFF] cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'includeUppercase', label: 'A-Z Uppercase' },
            { key: 'includeLowercase', label: 'a-z Lowercase' },
            { key: 'includeNumbers', label: '0-9 Numbers' },
            { key: 'includeSymbols', label: '!@#$ Symbols' },
          ].map(({ key, label }) => {
            const active = genOptions[key as keyof GeneratorOptions] as boolean;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  const updated = { ...genOptions, [key]: !active };
                  onChangeOptions(updated);
                  onChangePassword(generateSecurePassword(updated));
                }}
                className={`p-2.5 rounded-xl text-xs font-semibold transition-[transform,opacity,background-color,color] flex items-center justify-between ${
                  active ? 'bg-[#8E7CFF]/20 text-[#8E7CFF]' : 'glass-flat text-[#8E8E93]'
                }`}
              >
                <span>{label}</span>
                {active && <Check size={12} weight="bold" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pt-2">
          <Button variant="glass" className="flex-1" onClick={onCopyOnly}>
            Copy Only
          </Button>
          <Button variant="prominent" tint="#8E7CFF" className="flex-1" onClick={onUsePassword}>
            Use Password
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

