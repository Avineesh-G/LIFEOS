import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Key, X, Check, Eye, EyeSlash } from '@phosphor-icons/react';
import { triggerHaptic } from '../../../utils/haptics';

// ── Section 1: Groq API Key Configuration Modal ─────────────────────────────
export interface LunaApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialKey: string;
  onSaveKey: (newKey: string) => Promise<void>;
}

export default function LunaApiKeyModal({
  isOpen,
  onClose,
  initialKey,
  onSaveKey,
}: LunaApiKeyModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState(initialKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeySaveSuccess, setApiKeySaveSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setApiKeyInput(initialKey);
      setShowApiKey(false);
      setApiKeySaveSuccess(false);
    }
  }, [isOpen, initialKey]);

  const handleSave = async (val: string) => {
    await onSaveKey(val);
    setApiKeySaveSuccess(true);
    triggerHaptic('success');
    setTimeout(() => {
      setApiKeySaveSuccess(false);
      onClose();
    }, 600);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="fixed inset-0 z-50 bg-black/80"
          />

          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 26, stiffness: 340 }}
              className="w-full max-w-sm rounded-[28px] glass-sheet p-5 shadow-2xl pointer-events-auto border-none space-y-4"
            >
              <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shadow-sm shrink-0"
                    style={{
                      backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                      color: 'var(--app-accent-text, #93C5FD)',
                    }}
                  >
                    <Key size={17} weight="bold" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">Groq AI API Key</h3>
                    <p className="text-[11px] text-white/40">Synchronized with App Settings</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onClose();
                  }}
                  className="w-7 h-7 rounded-full glass-tile flex items-center justify-center text-white/50 hover:text-white transition-colors cursor-pointer touch-manipulation"
                  aria-label="Close"
                >
                  <X size={14} weight="bold" />
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.04] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
                  <span className="text-xs font-semibold text-white/90">
                    {apiKeyInput.trim() ? 'Custom API Key Active' : 'Proxy Fallback Mode'}
                  </span>
                </div>
                <span className="text-[10px] font-medium text-white/40">
                  {apiKeyInput.trim() ? 'Direct Mode' : 'Default Proxy'}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-white/60 uppercase tracking-wider block">
                  API Key
                </label>
                <div className="relative flex items-center rounded-2xl bg-white/[0.06] px-3.5 py-2.5 text-xs transition-[transform,opacity,background-color,color]">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="gsk_••••••••••••••••••••••••"
                    className="w-full bg-transparent text-xs text-white placeholder:text-white/25 focus:outline-none font-mono tracking-wider"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setShowApiKey((prev) => !prev);
                    }}
                    className="p-1 rounded-lg text-white/40 hover:text-white transition-colors shrink-0 ml-1.5 cursor-pointer touch-manipulation"
                    title={showApiKey ? 'Hide API key' : 'Show API key'}
                    aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                  >
                    {showApiKey ? <EyeSlash size={16} weight="bold" /> : <Eye size={16} weight="bold" />}
                  </button>
                </div>
                <p className="text-[10.5px] text-white/40 leading-relaxed pt-0.5">
                  API key is masked in asterisks. Synced directly with Settings &gt; AI and secured in device storage.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {apiKeyInput.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSave('')}
                    className="flex-1 py-2.5 rounded-2xl bg-white/5 hover:bg-[#1B1B20] text-white/60 hover:text-[var(--app-accent-text,#93C5FD)] text-xs font-semibold transition-[transform,opacity,background-color,color] cursor-pointer text-center touch-manipulation"
                  >
                    Clear Key
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSave(apiKeyInput)}
                  className="flex-1 py-2.5 rounded-2xl text-white text-xs font-bold active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer text-center flex items-center justify-center gap-1.5 touch-manipulation shadow-lg"
                  style={{ background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }}
                >
                  {apiKeySaveSuccess ? (
                    <>
                      <Check size={14} weight="bold" />
                      <span>Saved &amp; Synced!</span>
                    </>
                  ) : (
                    <span>Save &amp; Sync</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

