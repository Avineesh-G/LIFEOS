import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  PaperPlaneRight,
  Microphone,
  Stop,
  Camera,
  Images,
  X,
  Square,
  CheckSquare,
  Barbell,
  Wallet,
  NotePencil,
} from '@phosphor-icons/react';
import type { AttachedImage } from '../../../utils/imagePicker';
import { triggerHaptic } from '../../../utils/haptics';
import { LUNA_PROMPT_STARTERS } from '../lunaUtils';

// ── Section 1: Isolated Floating Composer Dock ──────────────────────────────
export interface LunaComposerBarProps {
  inputRef: React.RefObject<HTMLTextAreaElement>;
  fileInputRef: React.RefObject<HTMLInputElement>;
  hasMessages: boolean;
  isGenerating: boolean;
  isRecording: boolean;
  attachedImages: AttachedImage[];
  isAttachMenuOpen: boolean;
  onSetAttachMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onRemoveImage: (id: string) => void;
  onCameraCapture: () => void;
  onGalleryPick: () => void;
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onToggleVoiceRecord: () => void;
  onSend: (queryText: string) => void;
  onStopGenerating: () => void;
}

function renderStarterIcon(kind: 'tasks' | 'gym' | 'wallet' | 'study') {
  const style = { color: 'var(--app-accent-text, #E28BA4)' };
  if (kind === 'tasks') return <CheckSquare size={17} weight="duotone" style={style} />;
  if (kind === 'gym') return <Barbell size={17} weight="duotone" style={style} />;
  if (kind === 'wallet') return <Wallet size={17} weight="duotone" style={style} />;
  return <NotePencil size={17} weight="duotone" style={style} />;
}

/**
 * Owns typing inputQuery state locally so keystrokes NEVER re-render the
 * heavy markdown message stream above it.
 */
export const LunaComposerBar = React.memo(function LunaComposerBar({
  inputRef,
  fileInputRef,
  hasMessages,
  isGenerating,
  isRecording,
  attachedImages,
  isAttachMenuOpen,
  onSetAttachMenuOpen,
  onRemoveImage,
  onCameraCapture,
  onGalleryPick,
  onFileInputChange,
  onToggleVoiceRecord,
  onSend,
  onStopGenerating,
}: LunaComposerBarProps) {
  const [inputQuery, setInputQuery] = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);
  const lastTranscriptRef = useRef('');

  useEffect(() => {
    const el = inputRef.current;
    if (el) {
      el.style.height = '36px';
      el.style.height = `${Math.min(Math.max(el.scrollHeight, 36), 130)}px`;
    }
  }, [inputQuery, inputRef]);

  // Listen for voice transcript updates dispatched by parent voice engine
  useEffect(() => {
    const onVoiceUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ text: string; append?: boolean }>).detail;
      if (!detail) return;
      if (detail.append) {
        setInputQuery((prev) => (prev ? `${prev} ${detail.text}` : detail.text));
      } else {
        lastTranscriptRef.current = detail.text;
        setInputQuery(detail.text);
      }
    };
    window.addEventListener('lifeos-luna-transcript', onVoiceUpdate);
    return () => window.removeEventListener('lifeos-luna-transcript', onVoiceUpdate);
  }, []);

  const triggerSend = (override?: string) => {
    const text = (override !== undefined ? override : inputQuery).trim();
    if (!text && attachedImages.length === 0) return;
    if (override === undefined) setInputQuery('');
    onSend(text);
  };

  return (
    <footer
      className="fixed bottom-0 inset-x-0 z-40 max-w-lg mx-auto pointer-events-none pb-2.5"
      style={{
        paddingBottom: 'calc(max(var(--sab, 0px), env(safe-area-inset-bottom, 0px), 12px) + 6px)',
      }}
    >
      <div
        className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.88) 22%, rgba(0,0,0,0.72) 44%, rgba(0,0,0,0.45) 68%, rgba(0,0,0,0.15) 88%, rgba(0,0,0,0) 100%)',
        }}
        aria-hidden="true"
      />

      <div className="relative px-3.5 pointer-events-auto">
        <AnimatePresence>
          {!hasMessages && !inputQuery.trim() && !isInputFocused && attachedImages.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="grid grid-cols-2 gap-2 mb-2.5 w-full pointer-events-auto"
            >
              {LUNA_PROMPT_STARTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => triggerSend(item.query)}
                  className="p-2 rounded-xl glass-card hover:bg-white/[0.08] active:scale-[0.98] transition-[transform,opacity,background-color,color] cursor-pointer flex items-center gap-2 text-left border-none shadow-md touch-manipulation select-none"
                >
                  <div className="w-6 h-6 rounded-md glass-tile flex items-center justify-center shrink-0 shadow-sm text-white">
                    {renderStarterIcon(item.kind)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-[11px] font-bold text-white tracking-tight truncate leading-tight">
                      {item.title}
                    </h4>
                    <p className="text-[9.5px] text-white/45 truncate leading-tight mt-0.5">{item.subtitle}</p>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isAttachMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              className="mb-2 p-1.5 rounded-2xl glass-nav nav-rim-light shadow-2xl flex flex-col gap-1 w-48 text-left"
            >
              <button
                type="button"
                onClick={onCameraCapture}
                className="px-3 py-2 rounded-xl text-xs font-bold text-white/90 hover:text-white hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
              >
                <Camera size={16} weight="duotone" style={{ color: 'var(--app-accent-text, #E28BA4)' }} />
                <span>Take Photo</span>
              </button>
              <button
                type="button"
                onClick={onGalleryPick}
                className="px-3 py-2 rounded-xl text-xs font-bold text-white/90 hover:text-white hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
              >
                <Images size={16} weight="duotone" style={{ color: 'var(--app-accent-text, #E28BA4)' }} />
                <span>Photo Gallery</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {attachedImages.length > 0 && (
          <div className="flex items-center gap-2 mb-2 px-1">
            {attachedImages.map((img) => (
              <div key={img.id} className="relative w-12 h-12 rounded-xl overflow-hidden glass-tile shadow-md">
                <img src={img.dataUrl} alt="attach" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => onRemoveImage(img.id)}
                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  <X size={10} weight="bold" />
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={onFileInputChange}
        />

        <div className="flex items-end gap-2 w-full">
          <div className="flex-1 min-w-0 min-h-[50px] p-1.5 rounded-[25px] glass-nav nav-rim-light shadow-2xl flex items-center gap-1 border-none">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onSetAttachMenuOpen((prev) => !prev);
              }}
              className="w-[38px] h-[38px] rounded-full glass-tile flex items-center justify-center text-white/70 hover:text-white active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer shrink-0"
              title="Attach photo"
              aria-label="Attach photo"
            >
              <Plus size={18} weight="bold" />
            </button>

            <textarea
              ref={inputRef}
              rows={1}
              value={inputQuery}
              onFocus={() => setIsInputFocused(true)}
              onBlur={() => setIsInputFocused(false)}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  triggerSend();
                }
              }}
              placeholder="Message Luna..."
              className="flex-1 py-1.5 px-2 bg-transparent text-[14px] leading-[22px] text-white placeholder:text-white/35 focus:outline-none resize-none max-h-36 font-sans"
              style={{ height: '36px' }}
            />

            <button
              type="button"
              onClick={onToggleVoiceRecord}
              className={`w-[38px] h-[38px] rounded-full flex items-center justify-center transition-[transform,opacity,background-color,color] cursor-pointer shrink-0 ${
                isRecording
                  ? 'bg-[#B54B6B] text-white animate-pulse shadow-[0_0_12px_rgba(181,75,107,0.5)]'
                  : 'glass-tile text-white/70 hover:text-white active:scale-95'
              }`}
              title="Voice Dictation"
              aria-label="Voice Dictation"
            >
              {isRecording ? <Stop size={16} weight="fill" /> : <Microphone size={17} weight="bold" />}
            </button>
          </div>

          <button
            type="button"
            disabled={!isGenerating && !inputQuery.trim() && attachedImages.length === 0}
            onClick={() => {
              triggerHaptic('medium');
              if (isGenerating) onStopGenerating();
              else triggerSend();
            }}
            className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-[transform,opacity,background-color,color] shrink-0 select-none shadow-xl ${
              isGenerating
                ? 'bg-white/20 text-white hover:bg-white/30 active:scale-95 shadow-[0_0_14px_rgba(255,255,255,0.25)] cursor-pointer'
                : inputQuery.trim().length > 0 || attachedImages.length > 0
                ? 'text-white active:scale-95 cursor-pointer'
                : 'bg-[#232329] text-white/70 hover:text-white cursor-default shadow-lg'
            }`}
            style={
              !isGenerating && (inputQuery.trim().length > 0 || attachedImages.length > 0)
                ? { background: 'var(--preset-gradient, linear-gradient(135deg, #B54B6B 0%, #C96180 100%))' }
                : undefined
            }
            title={isGenerating ? 'Stop generating' : 'Send message'}
            aria-label={isGenerating ? 'Stop generating' : 'Send message'}
          >
            {isGenerating ? (
              <Square size={14} weight="fill" />
            ) : (
              <PaperPlaneRight size={20} weight="fill" className="translate-x-[1px]" />
            )}
          </button>
        </div>

        <p className="text-[10px] text-white/40 text-center mt-1.5 tracking-tight font-medium">
          Luna can make mistakes. Verify important info.
        </p>
      </div>
    </footer>
  );
});

export default LunaComposerBar;

