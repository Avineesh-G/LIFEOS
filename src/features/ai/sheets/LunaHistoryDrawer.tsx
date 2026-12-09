import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash, X, MagnifyingGlass, ChatCircleText, ChatCircleDots, Key } from '@phosphor-icons/react';
import { LunaComicBubbleIcon } from '../../../ui/tokens/icons';
import { groupAiSessionsByDate } from '../lunaUtils';
import type { AiChatSession } from '../../../types';

// ── Section 1: Slide-Over Chat History Drawer ───────────────────────────────
export interface LunaHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: AiChatSession[];
  activeSessionId: string | null;
  userName: string;
  userPhotoUrl?: string;
  activeModelDisplay: string;
  onStartNewChat: () => void;
  onReopenSession: (session: AiChatSession) => void;
  onDeleteSession: (sessionId: string, e: React.MouseEvent) => void;
  onClearAllSessions: () => void;
  onOpenApiKeyModal: () => void;
}

export default function LunaHistoryDrawer({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  userName,
  userPhotoUrl,
  activeModelDisplay,
  onStartNewChat,
  onReopenSession,
  onDeleteSession,
  onClearAllSessions,
  onOpenApiKeyModal,
}: LunaHistoryDrawerProps) {
  const [historySearchQuery, setHistorySearchQuery] = useState('');

  const groupedSessions = useMemo(
    () => groupAiSessionsByDate(sessions, historySearchQuery),
    [sessions, historySearchQuery]
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/75 touch-manipulation"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Chat Threads"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed top-0 left-0 bottom-0 z-50 w-[86%] max-w-[340px] bg-[#0E0E12] flex flex-col p-4 shadow-[0_24px_64px_rgba(0,0,0,0.95)] text-left select-none"
            style={{
              paddingTop: 'calc(max(var(--sat, 0px), env(safe-area-inset-top, 0px), 48px) + 12px)',
              paddingBottom: 'calc(max(var(--sab, 0px), env(safe-area-inset-bottom, 0px), 16px) + 14px)',
            }}
          >
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                    color: 'var(--app-accent-text, #93C5FD)',
                  }}
                >
                  <LunaComicBubbleIcon size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white tracking-tight leading-none">Chat Threads</h3>
                  <p className="text-[11px] font-medium text-white/40 mt-1 leading-none">
                    Luna Intelligence History
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full glass-tile flex items-center justify-center text-white/60 hover:text-white active:scale-90 transition-[transform,opacity,background-color,color] cursor-pointer touch-manipulation shrink-0"
                aria-label="Close Drawer"
              >
                <X size={15} weight="bold" />
              </button>
            </div>

            <button
              type="button"
              onClick={onStartNewChat}
              className="w-full mt-2 p-3 rounded-2xl glass-card hover:bg-white/[0.08] active:scale-[0.98] transition-[transform,opacity,background-color,color] flex items-center justify-between shadow-lg cursor-pointer group touch-manipulation text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
                  style={{
                    backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                    color: 'var(--app-accent-text, #93C5FD)',
                  }}
                >
                  <Plus size={15} weight="bold" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white tracking-tight block">Start New Chat</span>
                  <span className="text-[10px] text-white/40 font-medium block">Fresh context thread</span>
                </div>
              </div>
              <div className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[10px] font-bold text-white/50 tracking-wider">
                NEW
              </div>
            </button>

            <div className="relative mt-3 mb-2">
              <div className="relative flex items-center rounded-xl glass-tile px-3 py-2 text-xs">
                <MagnifyingGlass size={14} weight="bold" className="text-white/40 shrink-0 mr-2" />
                <input
                  type="text"
                  value={historySearchQuery}
                  onChange={(e) => setHistorySearchQuery(e.target.value)}
                  placeholder="Search past conversations..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-white/30 focus:outline-none font-medium"
                />
                {historySearchQuery && (
                  <button
                    type="button"
                    onClick={() => setHistorySearchQuery('')}
                    className="text-white/40 hover:text-white p-0.5"
                  >
                    <X size={12} weight="bold" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 mt-1 pr-1 custom-table-scrollbar">
              {groupedSessions.length === 0 ? (
                <div className="py-12 px-4 text-center flex flex-col items-center justify-center select-none">
                  <div className="w-12 h-12 rounded-2xl glass-card flex items-center justify-center text-white/30 mb-3 shadow-inner">
                    <ChatCircleDots size={22} weight="duotone" />
                  </div>
                  <h5 className="text-xs font-bold text-white/70 mb-1">
                    {historySearchQuery ? 'No Results Found' : 'No Conversations Yet'}
                  </h5>
                  <p className="text-[11px] text-white/40 max-w-[200px] leading-relaxed">
                    {historySearchQuery
                      ? 'Try searching with a different keyword or topic.'
                      : 'Conversations you have with Luna will appear here automatically.'}
                  </p>
                </div>
              ) : (
                groupedSessions.map((group) => (
                  <div key={group.label} className="space-y-1">
                    <div className="text-[10px] font-bold tracking-wider uppercase text-white/35 px-2 pt-1 pb-1">
                      {group.label}
                    </div>
                    {group.sessions.map((session) => {
                      const isCurrent = activeSessionId === session.id;
                      return (
                        <div
                          key={session.id}
                          onClick={() => onReopenSession(session)}
                          className={`group relative p-2.5 rounded-xl transition-[transform,opacity,background-color,color] cursor-pointer flex items-center justify-between gap-2.5 touch-manipulation ${
                            isCurrent ? 'droplet-active shadow-md' : 'glass-tile hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="w-6 h-6 rounded-lg glass-flat flex items-center justify-center text-white/50 group-hover:text-white/80 shrink-0">
                            <ChatCircleText size={14} weight="duotone" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-semibold text-white/90 truncate leading-snug">
                              {session.title || 'Untitled Thread'}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-white/40">
                              <span>{session.messages?.length || 0} messages</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => onDeleteSession(session.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-white/30 hover:text-[var(--app-accent-text,#93C5FD)] hover:bg-[#1B1B20] transition-[transform,opacity,background-color,color] touch-manipulation shrink-0"
                            title="Delete thread"
                          >
                            <Trash size={14} weight="bold" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 mt-auto flex items-center justify-between border-t border-white/[0.06]">
              <button
                type="button"
                onClick={onOpenApiKeyModal}
                className="flex items-center gap-2.5 min-w-0 text-left p-1 -ml-1 rounded-2xl hover:bg-white/5 active:scale-[0.98] transition-[transform,opacity,background-color,color] cursor-pointer group flex-1 touch-manipulation"
                title="Configure Groq AI API Key"
              >
                <div
                  className="relative w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-white text-xs font-bold shadow-md shrink-0"
                  style={{ background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }}
                >
                  {userPhotoUrl ? (
                    <img
                      src={userPhotoUrl}
                      alt={userName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <span>{userName.charAt(0).toUpperCase()}</span>
                  )}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Key size={12} weight="fill" className="text-white" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-xs font-bold text-white truncate leading-none">{userName}</h4>
                    <Key size={11} weight="bold" className="text-white/40 transition-colors shrink-0" />
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
                    <span className="text-[10px] text-white/40 font-medium truncate">{activeModelDisplay}</span>
                  </div>
                </div>
              </button>

              {sessions.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllSessions}
                  className="p-2 rounded-xl glass-tile text-white/40 hover:text-[var(--app-accent-text,#93C5FD)] hover:bg-[#1B1B20] transition-colors cursor-pointer shrink-0 ml-1 touch-manipulation"
                  title="Clear all chat history"
                >
                  <Trash size={14} weight="bold" />
                </button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

