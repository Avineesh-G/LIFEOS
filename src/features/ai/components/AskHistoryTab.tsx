import React from 'react';
import { MagnifyingGlass, X, ChatCircleText, Trash } from '../../../ui/tokens/icons';
import type { AiChatSession } from '../../../types';

// ── Section 1: Ask Luna History Tab View ────────────────────────────────────
export interface AskHistoryTabProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filteredHistory: AiChatSession[];
  onReopenSession: (session: AiChatSession) => void;
  onDeleteSession: (sessionId: string, e: React.MouseEvent) => void;
}

export default function AskHistoryTab({
  searchQuery,
  onSearchChange,
  filteredHistory,
  onReopenSession,
  onDeleteSession,
}: AskHistoryTabProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-3 px-4 py-2 font-sans-flex">
      <div className="flex items-center gap-2 px-3 py-2 rounded-full glass-flat text-white/80">
        <MagnifyingGlass size={16} className="text-white/50" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search past conversations..."
          className="flex-1 bg-transparent text-sm text-white placeholder-white/40 focus:outline-none font-sans-flex"
        />
        {searchQuery && (
          <button type="button" onClick={() => onSearchChange('')}>
            <X size={14} className="text-white/50 hover:text-white" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 overscroll-contain touch-pan-y">
        {filteredHistory.length === 0 ? (
          <div className="py-12 text-center text-white/40 text-sm font-sans-flex">
            {searchQuery ? 'No matching conversations found.' : 'No conversation history saved yet.'}
          </div>
        ) : (
          filteredHistory.map((session) => (
            <div
              key={session.id}
              onClick={() => onReopenSession(session)}
              className="p-3.5 rounded-[22px] glass-tile active:scale-[0.98] transition-[transform,opacity,background-color,color] flex items-center justify-between cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                <div className="w-9 h-9 rounded-2xl glass-flat text-[var(--app-accent-text,#93C5FD)] flex items-center justify-center shrink-0">
                  <ChatCircleText size={18} weight="duotone" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-white truncate leading-tight group-hover:text-[var(--app-accent-text,#93C5FD)] font-sans-flex">
                    {session.title}
                  </h4>
                  <span className="text-[10px] text-white/40 mt-0.5 block font-sans-flex">
                    {new Date(session.updatedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {' • '}
                    {session.messages.length} messages
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => onDeleteSession(session.id, e)}
                className="p-2 rounded-full text-white/40 hover:text-[var(--app-accent-text,#93C5FD)] hover:bg-[#1B1B20] transition-colors shrink-0"
                title="Delete Session"
              >
                <Trash size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

