import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FolderSimplePlus, CheckCircle, X } from '../../../ui/tokens/icons';
import { triggerHaptic } from '../../../utils/haptics';

const FOLDER_COLORS = [
  '#9F1239',
  '#0A84FF',
  '#30D158',
  '#FF9F0A',
  '#BF5AF2',
  '#FF453A',
  '#14B8A6',
  '#64D2FF',
];

// ── Section 1: Create New Folder Dialog ─────────────────────────────────────
export interface DriveNewFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateFolder: (name: string, color: string) => Promise<void>;
}

export default function DriveNewFolderModal({
  isOpen,
  onClose,
  onCreateFolder,
}: DriveNewFolderModalProps) {
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);

  const handleCreate = async () => {
    if (!newFolderName.trim()) return;
    await onCreateFolder(newFolderName.trim(), newFolderColor);
    setNewFolderName('');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/90">
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Create New Folder"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-sm rounded-[28px] bg-[#1C1C1E] p-5 sm:p-6 text-white space-y-4 shadow-2xl relative max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors"
                  style={{ backgroundColor: `${newFolderColor}22`, color: newFolderColor }}
                >
                  <FolderSimplePlus size={18} weight="duotone" />
                </div>
                <h3 className="text-[16px] font-bold text-white">Create New Folder</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div>
              <label className="text-[12px] text-white/50 mb-1.5 block">Folder Name</label>
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g. Academics, Receipts, Certificates"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] text-[13.5px] text-white placeholder-white/30 focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="text-[12px] text-white/50 mb-1.5 block">Color Accent</label>
              <div className="grid grid-cols-4 gap-2.5 sm:flex sm:items-center">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Select folder color ${c}`}
                    onClick={() => {
                      triggerHaptic('light');
                      setNewFolderColor(c);
                    }}
                    className="w-8 h-8 rounded-full transition-[transform,opacity,background-color,color] active:scale-90 flex items-center justify-center cursor-pointer shadow-sm"
                    style={{
                      backgroundColor: c,
                      boxShadow: newFolderColor === c ? `0 0 0 2px #1C1C1E, 0 0 0 4px ${c}` : 'none',
                    }}
                  >
                    {newFolderColor === c && <CheckCircle size={15} weight="bold" className="text-white" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/15 text-[13px] font-medium text-white/80 cursor-pointer active:scale-95 transition-[transform,opacity,background-color,color]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={!newFolderName.trim()}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-white disabled:opacity-40 cursor-pointer active:scale-95 transition-[transform,opacity,background-color,color] shadow-md"
                style={{ backgroundColor: newFolderColor }}
              >
                Create Folder
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

