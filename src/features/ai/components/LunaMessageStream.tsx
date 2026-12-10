import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, SpeakerHigh, ArrowClockwise, ShareNetwork, X } from '@phosphor-icons/react';
import { attachScrollReveal, refreshScrollReveal } from '../../../utils/scrollReveal';
import { LunaComicBubbleIcon } from '../../../ui/tokens/icons';
import { FormattedAiMessage } from '../../../components/ai/FormattedAiMessage';
import ActionConfirmationCard from '../../../components/ai/ActionConfirmationCard';
import type { ChatMessage } from '../../../services/aiClient';
import type { AiActionProposal } from '../../../services/aiActionEngine';
import { triggerHaptic } from '../../../utils/haptics';
import { shareContent } from '../../../utils/shareUtils';
import type { AppData } from '../../../types';

// ── Section 1: Isolated Conversation Viewport (Memoized) ────────────────────
export interface LunaMessageStreamProps {
  chatContainerRef: React.RefObject<HTMLDivElement>;
  userName: string;
  messages: ChatMessage[];
  isGenerating: boolean;
  errorMessage: string | null;
  errorCode?: string | null;
  copiedId: string | null;
  speakingMsgId: string | null;
  actionProposals: Record<string, AiActionProposal[]>;
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<any>;
  onCopy: (id: string, content: string) => void;
  onToggleSpeak: (id: string, content: string) => void;
  onRegenerate: () => void;
  onSendRetry: (query: string, history: ChatMessage[]) => void;
  onDismissError: () => void;
  onSwitchFast?: () => void;
  onOpenApiKey?: () => void;
}

export const LunaMessageStream = React.memo(function LunaMessageStream({
  chatContainerRef,
  userName,
  messages,
  isGenerating,
  errorMessage,
  errorCode,
  copiedId,
  speakingMsgId,
  actionProposals,
  data,
  updateData,
  onCopy,
  onToggleSpeak,
  onRegenerate,
  onSendRetry,
  onDismissError,
  onSwitchFast,
  onOpenApiKey,
}: LunaMessageStreamProps) {
  useEffect(() => {
    return attachScrollReveal(chatContainerRef.current, chatContainerRef.current);
  }, [chatContainerRef]);

  useEffect(() => {
    refreshScrollReveal();
  }, [messages.length]);

  return (
    <main
      ref={chatContainerRef}
      className={`flex-1 w-full max-w-lg mx-auto px-4 overflow-y-auto custom-table-scrollbar ${
        messages.length === 0 ? 'flex flex-col justify-center' : ''
      }`}
      style={{
        paddingTop: 'calc(max(var(--sat, 0px), env(safe-area-inset-top, 0px), 48px) + 78px)',
        paddingBottom: 'calc(max(var(--sab, 0px), env(safe-area-inset-bottom, 0px), 16px) + 160px)',
      }}
    >
      {messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center select-none py-6 my-auto">
          <div className="relative mb-4 flex items-center justify-center select-none pointer-events-none" aria-hidden="true">
            <div
              className="w-16 h-16 rounded-[20px] flex items-center justify-center text-white shadow-2xl relative border-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 40%, rgba(20,20,24,0.98) 100%)',
                boxShadow: '0 16px 32px -10px rgba(0, 0, 0, 0.92)',
                color: 'var(--app-accent-text, #93C5FD)',
              }}
            >
              <LunaComicBubbleIcon size={34} />
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1.5">
            How can I help you today, {userName}?
          </h2>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-tile text-[11.5px] font-semibold text-white/60 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
            <span>Ask about workouts, schedule, budget, or studies</span>
          </div>
        </div>
      ) : (
        <div className="space-y-5 pt-2">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const proposals = actionProposals[msg.id] || [];

            return (
              <div key={msg.id} className={`flex flex-col w-full ${isUser ? 'items-end' : 'items-start'}`}>
                {isUser ? (
                  <div className="max-w-[86%] rounded-[22px] rounded-br-[6px] bg-[#1C1C22] px-4 py-3 text-white text-[13.5px] leading-relaxed shadow-lg font-sans border-none">
                    {msg.images && msg.images.length > 0 && (
                      <div className="flex gap-1.5 mb-2 overflow-x-auto">
                        {msg.images.map((img, idx) => (
                          <img key={idx} src={img} alt="attachment" className="w-16 h-16 rounded-xl object-cover" />
                        ))}
                      </div>
                    )}
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  </div>
                ) : (
                  <div className="w-full text-left space-y-2 lifeos-contain-item">
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className="w-7 h-7 rounded-xl glass-tile flex items-center justify-center shadow-sm shrink-0"
                        style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                      >
                        <LunaComicBubbleIcon size={15} />
                      </div>
                      <span className="text-xs font-bold text-white/90">Luna</span>
                    </div>

                    <div className="pl-1 w-full text-[13.5px] leading-relaxed text-white/95">
                      {msg.content ? (
                        <div className="relative">
                          <FormattedAiMessage content={msg.content} isUser={false} />
                          {isGenerating && messages[messages.length - 1]?.id === msg.id && (
                            <span
                              className="inline-block w-1.5 h-3.5 ml-1 animate-pulse align-middle rounded-sm"
                              style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }}
                            />
                          )}
                        </div>
                      ) : isGenerating ? (
                        <div className="flex items-center gap-1.5 py-1 text-white/50">
                          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
                          <span className="w-1.5 h-1.5 rounded-full animate-pulse opacity-70 [animation-delay:150ms]" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
                          <span className="w-1.5 h-1.5 rounded-full animate-pulse opacity-40 [animation-delay:300ms]" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
                        </div>
                      ) : null}
                    </div>

                    {proposals.length > 0 && (
                      <div className="space-y-2 mt-2 pt-1 pl-1">
                        {proposals.map((prop, pIdx) => (
                          <ActionConfirmationCard
                            key={pIdx}
                            proposal={prop}
                            updateData={updateData}
                            currentData={data}
                            onExecuted={() => triggerHaptic('success')}
                          />
                        ))}
                      </div>
                    )}

                    {msg.content && !isGenerating && (
                      <div className="flex items-center gap-1.5 pt-1.5 pl-1 text-white/40">
                        <button
                          type="button"
                          onClick={() => onCopy(msg.id, msg.content)}
                          className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                          title="Copy response"
                        >
                          {copiedId === msg.id ? (
                            <Check size={14} weight="bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                          ) : (
                            <Copy size={14} weight="bold" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleSpeak(msg.id, msg.content)}
                          className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer hover:text-white"
                          style={speakingMsgId === msg.id ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
                          title="Read aloud"
                        >
                          <SpeakerHigh size={14} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={onRegenerate}
                          className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                          title="Regenerate response"
                        >
                          <ArrowClockwise size={14} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={() => shareContent(msg.content, 'Luna Response')}
                          className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                          title="Share"
                        >
                          <ShareNetwork size={14} weight="bold" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {!isGenerating && messages.length > 0 && messages[messages.length - 1]?.role === 'user' && (
            <div className="flex items-center gap-2 pl-1 pt-1">
              <button
                type="button"
                onClick={() => onSendRetry(messages[messages.length - 1].content, messages.slice(0, -1))}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer"
                style={{
                  backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                  color: 'var(--app-accent-text, #93C5FD)',
                }}
              >
                <ArrowClockwise size={13} weight="bold" />
                <span>Generate Luna Response</span>
              </button>
            </div>
          )}

          <AnimatePresence mode="popLayout">
            {isGenerating ? (
              <motion.div
                key="generating-state"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="flex items-center gap-2 pl-1 pt-1.5 text-xs font-semibold"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                  className="w-5 h-5 rounded-[6px] flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                    color: 'var(--app-accent-text, #93C5FD)',
                  }}
                >
                  <LunaComicBubbleIcon size={14} />
                </motion.div>
                <span className="tracking-tight">Luna is answering...</span>
              </motion.div>
            ) : (
              messages.length > 0 &&
              messages[messages.length - 1]?.role === 'assistant' && (
                <motion.div
                  key="idle-logo-state"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', damping: 22, stiffness: 320 }}
                  className="flex items-center gap-2 pl-1 pt-2 pb-1"
                >
                  <div
                    className="w-5 h-5 rounded-[6px] flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                      color: 'var(--app-accent-text, #93C5FD)',
                    }}
                    title="Luna Ready"
                  >
                    <LunaComicBubbleIcon size={13} />
                  </div>
                  <span className="text-[11px] font-semibold text-white/35 tracking-tight">Luna is ready</span>
                </motion.div>
              )
            )}
          </AnimatePresence>

          {errorMessage && (
            <div className="p-3 rounded-2xl bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)] text-xs flex flex-col gap-2 mt-2">
              <div className="flex items-center justify-between gap-2">
                <span>{errorMessage}</span>
                <button type="button" onClick={onDismissError} className="p-1 text-[var(--app-accent-text,#93C5FD)] hover:text-white shrink-0">
                  <X size={14} weight="bold" />
                </button>
              </div>
              {(onOpenApiKey || onSwitchFast || messages.some((m) => m.role === 'user')) && (
                <div className="flex items-center gap-2 flex-wrap">
                  {errorCode === 'auth_invalid' && onOpenApiKey && (
                    <button
                      type="button"
                      onClick={onOpenApiKey}
                      className="px-2.5 py-1 rounded-full glass-tile text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Configure API Key
                    </button>
                  )}
                  {(errorCode === 'rate_limited' || errorCode === 'timeout') && onSwitchFast && (
                    <button
                      type="button"
                      onClick={onSwitchFast}
                      className="px-2.5 py-1 rounded-full glass-tile text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Use Fast 20B &amp; Retry
                    </button>
                  )}
                  {messages.some((m) => m.role === 'user') && (
                    <button
                      type="button"
                      onClick={() => {
                        const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
                        if (lastUserIdx !== -1) {
                          const realIdx = messages.length - 1 - lastUserIdx;
                          onSendRetry(messages[realIdx].content, messages.slice(0, realIdx));
                        }
                      }}
                      className="px-2.5 py-1 rounded-full glass-tile text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
});

export default LunaMessageStream;

