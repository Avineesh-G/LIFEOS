import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Key, CaretRight, Brain, Lightning, Sparkle } from '@phosphor-icons/react';
import { triggerHaptic } from '../../../utils/haptics';
import { LUNA_MODELS } from '../lunaUtils';

// ── Section 1: Model Selection Bottom Sheet ─────────────────────────────────
export interface LunaModelSheetProps {
  isOpen: boolean;
  onClose: () => void;
  selectedModel: string;
  hasCustomKey: boolean;
  onSelectModel: (modelId: string) => void;
  onOpenApiKeyModal: () => void;
  onOpenMemorySheet?: () => void;
}

export default function LunaModelSheet({
  isOpen,
  onClose,
  selectedModel,
  hasCustomKey,
  onSelectModel,
  onOpenApiKeyModal,
  onOpenMemorySheet,
}: LunaModelSheetProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Select Intelligence Model"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 280 }}
            className="fixed bottom-0 inset-x-0 z-50 max-w-lg mx-auto p-4 rounded-t-[28px] glass-sheet shadow-2xl text-left max-h-[85dvh] overflow-y-auto"
            style={{
              paddingBottom: 'calc(max(var(--sab, 0px), env(safe-area-inset-bottom, 0px), 16px) + 12px)',
            }}
          >
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-sm font-bold text-white tracking-tight">Select Intelligence Model</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-7 h-7 rounded-full glass-tile flex items-center justify-center text-white/60 hover:text-white"
              >
                <X size={14} weight="bold" />
              </button>
            </div>

            <div className="space-y-2 mt-3">
              {LUNA_MODELS.map((m) => {
                const isSelected = selectedModel === m.id;
                const iconColor = { color: 'var(--app-accent-text, #93C5FD)' };
                return (
                  <div
                    key={m.id}
                    onClick={() => {
                      triggerHaptic('selection');
                      onSelectModel(m.id);
                      onClose();
                    }}
                    className={`p-3.5 rounded-2xl transition-[transform,opacity,background-color,color] cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected ? 'droplet-active shadow-md' : 'glass-tile'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl glass-flat flex items-center justify-center shrink-0">
                        {m.kind === 'auto' ? (
                          <Sparkle size={18} weight="duotone" style={iconColor} />
                        ) : m.kind === 'brain' ? (
                          <Brain size={18} weight="duotone" style={iconColor} />
                        ) : (
                          <Lightning size={18} weight="duotone" style={iconColor} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-white">{m.name}</h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/[0.08] text-white/70">
                            {m.tag}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/50 mt-0.5 leading-snug truncate">{m.desc}</p>
                      </div>
                    </div>
                    {isSelected && (
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0"
                        style={{ background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }}
                      >
                        <Check size={12} weight="bold" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-3 mt-3 space-y-2">
              {onOpenMemorySheet && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onClose();
                    onOpenMemorySheet();
                  }}
                  className="w-full p-3 rounded-2xl glass-tile flex items-center justify-between text-xs font-semibold text-white/80 hover:text-white transition-colors cursor-pointer touch-manipulation"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-[#1B1B20]"
                      style={{ color: '#C084FC' }}
                    >
                      <Brain size={14} weight="duotone" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold text-white">Saved Memory & Context</div>
                      <div className="text-[10.5px] text-white/40">
                        Manage facts Luna remembers about you
                      </div>
                    </div>
                  </div>
                  <CaretRight size={14} weight="bold" className="text-white/40" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onClose();
                  onOpenApiKeyModal();
                }}
                className="w-full p-3 rounded-2xl glass-tile flex items-center justify-between text-xs font-semibold text-white/80 hover:text-white transition-colors cursor-pointer touch-manipulation"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                      color: 'var(--app-accent-text, #93C5FD)',
                    }}
                  >
                    <Key size={14} weight="bold" />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold text-white">Groq AI API Key</div>
                    <div className="text-[10.5px] text-white/40">
                      {hasCustomKey ? 'Custom Key Synced (Masked)' : 'Using Default Intelligence Proxy'}
                    </div>
                  </div>
                </div>
                <CaretRight size={14} weight="bold" className="text-white/40" />
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

