import React, { useMemo, useState } from 'react';
import { Eye, EyeSlash, Sparkle } from '@phosphor-icons/react';
import { Sheet } from '../../../ui/feedback/Sheet';
import { TextField } from '../../../ui/controls/TextField';
import { Button } from '../../../ui/controls/Button';
import { evaluatePasswordStrength } from '../../../utils/cryptoVault';
import { triggerHaptic } from '../../../utils/haptics';
import type { VaultCategory, VaultItem } from '../../../types';

// ── Section 1: Add / Edit Vault Credential Sheet ────────────────────────────
export interface VaultCredentialSheetProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: VaultItem | null;
  categoryConfig: Record<
    VaultCategory,
    { label: string; shortLabel: string; icon: any; color: string; bg: string }
  >;
  modalForm: {
    title: string;
    category: VaultCategory;
    usernameOrEmail: string;
    password: string;
    websiteUrl: string;
    notes: string;
  };
  onChangeForm: (updater: (prev: VaultCredentialSheetProps['modalForm']) => VaultCredentialSheetProps['modalForm']) => void;
  onOpenGenerator: () => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export default function VaultCredentialSheet({
  isOpen,
  onClose,
  editingItem,
  categoryConfig,
  modalForm,
  onChangeForm,
  onOpenGenerator,
  onSubmit,
}: VaultCredentialSheetProps) {
  const [showModalPassword, setShowModalPassword] = useState(false);

  const modalPasswordStrength = useMemo(
    () => evaluatePasswordStrength(modalForm.password),
    [modalForm.password]
  );

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={editingItem ? 'Edit Credential' : 'New Password'}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <TextField
          label="Service / Account Name"
          value={modalForm.title}
          onChange={(e) => onChangeForm((p) => ({ ...p, title: e.target.value }))}
          placeholder="e.g. GitHub, Student Portal, Netflix"
          required
        />

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#8E8E93]">Category</label>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(categoryConfig) as VaultCategory[]).map((cat) => {
              const c = categoryConfig[cat];
              const active = modalForm.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onChangeForm((p) => ({ ...p, category: cat }));
                  }}
                  className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl text-xs font-semibold transition-[transform,opacity,background-color,color] ${
                    active ? 'bg-[#8E7CFF] text-white shadow-sm' : 'glass-flat text-[#8E8E93]'
                  }`}
                >
                  <c.icon size={14} className={active ? 'text-white' : c.color} />
                  <span className="truncate">{c.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <TextField
          label="Username / Email"
          value={modalForm.usernameOrEmail}
          onChange={(e) => onChangeForm((p) => ({ ...p, usernameOrEmail: e.target.value }))}
          placeholder="e.g. user@email.com"
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#8E8E93]">Password</label>
            <button
              type="button"
              onClick={onOpenGenerator}
              className="text-xs font-semibold text-[#8E7CFF] flex items-center gap-1"
            >
              <Sparkle size={12} />
              <span>Generate</span>
            </button>
          </div>
          <div className="relative">
            <input
              type={showModalPassword ? 'text' : 'password'}
              required
              value={modalForm.password}
              onChange={(e) => onChangeForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="••••••••••••"
              className="w-full glass-flat rounded-xl px-3 py-2.5 pr-10 text-sm font-mono text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowModalPassword(!showModalPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8E93] hover:text-white"
            >
              {showModalPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {modalForm.password && (
            <div className="flex items-center justify-between text-[11px] pt-1">
              <span className="text-[#8E8E93]">Strength</span>
              <span className={`font-semibold ${modalPasswordStrength.color.split(' ')[0]}`}>
                {modalPasswordStrength.label}
              </span>
            </div>
          )}
        </div>

        <TextField
          label="Website URL (optional)"
          value={modalForm.websiteUrl}
          onChange={(e) => onChangeForm((p) => ({ ...p, websiteUrl: e.target.value }))}
          placeholder="e.g. github.com"
        />

        <TextField
          label="Private Notes (optional)"
          value={modalForm.notes}
          onChange={(e) => onChangeForm((p) => ({ ...p, notes: e.target.value }))}
          placeholder="Recovery codes, security hints..."
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="glass" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="prominent" tint="#8E7CFF" type="submit">
            {editingItem ? 'Update' : 'Save Encrypted'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

