/**
 * LifeOS — Luna AI Standalone Interface
 * Modularized architecture: header capsule, memoized message stream,
 * isolated composer bar, and lazy-mounted history/model/API-key sheets.
 */

import React, { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CaretLeft, CaretDown, ClockCounterClockwise, NotePencil } from '@phosphor-icons/react';
import { LunaComicBubbleIcon } from '../ui/tokens/icons';
import { streamChatCompletion, transcribeAudio, stripUrls, type ChatMessage } from '../services/aiClient';
import { extractAiActionProposals, type AiActionProposal } from '../services/aiActionEngine';
import { buildTargetedAiContext } from '../services/aiContextBuilder';
import { recordScreenView } from '../services/aiUsageTracker';
import { triggerHaptic } from '../utils/haptics';
import { speakText, stopSpeaking } from '../utils/textToSpeech';
import {
  capturePhotoFromCamera,
  pickPhotoFromGallery,
  processFileToAttachedImage,
  type AttachedImage,
} from '../utils/imagePicker';
import { auth } from '../firebase';
import { getCachedUserName } from '../utils/dailyBriefEngine';
import { useUserProfile } from '../utils/userProfileCache';
import { getGroqApiKey, setGroqApiKey } from '../utils/aiSecurity';
import { navigateBack } from '../utils/backNavigation';
import { GROQ_CONFIG } from '../config/ai';
import { setIdbItem, removeIdbItem } from '../utils/idbStorage';
import { ALLOWED_CHAT_MODELS, RETIRED_MODELS } from '../config/aiModels';
import type { AppData, AiChatSession } from '../types';
import { LUNA_AUTO_MODEL_ID, LUNA_MODELS, extractMainTopicHeading } from '../features/ai/lunaUtils';
import LunaMessageStream from '../features/ai/components/LunaMessageStream';
import LunaComposerBar from '../features/ai/components/LunaComposerBar';
import LunaHistoryDrawer from '../features/ai/sheets/LunaHistoryDrawer';
import LunaModelSheet from '../features/ai/sheets/LunaModelSheet';
import LunaApiKeyModal from '../features/ai/sheets/LunaApiKeyModal';
const LunaMemorySheet = lazy(() => import('../features/ai/sheets/LunaMemorySheet'));

interface LunaChatPageProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<any>;
}

export default function LunaChatPage({ data, updateData }: LunaChatPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const userProfile = useUserProfile();

  // ── Section 1: User Identity & Model / API Key State ──────────────────────
  const userName = useMemo(() => {
    try {
      const full = userProfile.displayName || auth.currentUser?.displayName || getCachedUserName() || '';
      if (full) {
        const parts = full.trim().split(/\s+/);
        const avineesh = parts.find((p) => /avineesh/i.test(p));
        if (avineesh) return 'Avineesh';
        if (parts.length > 1 && /gujjeti/i.test(parts[0])) {
          const second = parts[1];
          return second.charAt(0).toUpperCase() + second.slice(1).toLowerCase();
        }
        const first = parts[0];
        return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
      }
    } catch {}
    return 'there';
  }, [userProfile.displayName]);

  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [hasOpenedApiKeyModal, setHasOpenedApiKeyModal] = useState(false);
  const [isMemorySheetOpen, setIsMemorySheetOpen] = useState(false);
  const [hasOpenedMemorySheet, setHasOpenedMemorySheet] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    try {
      const autoMigrated = localStorage.getItem('lifeos_luna_auto_v1');
      if (!autoMigrated) {
        localStorage.setItem('lifeos_luna_auto_v1', '1');
        localStorage.setItem('lifeos_active_luna_model', LUNA_AUTO_MODEL_ID);
        return LUNA_AUTO_MODEL_ID;
      }
      const saved = localStorage.getItem('lifeos_active_luna_model');
      if (saved === LUNA_AUTO_MODEL_ID) return LUNA_AUTO_MODEL_ID;
      if (
        saved &&
        (ALLOWED_CHAT_MODELS as readonly string[]).includes(saved) &&
        !(RETIRED_MODELS as readonly string[]).includes(saved)
      ) {
        return saved;
      }
      localStorage.setItem('lifeos_active_luna_model', LUNA_AUTO_MODEL_ID);
      return LUNA_AUTO_MODEL_ID;
    } catch {
      return LUNA_AUTO_MODEL_ID;
    }
  });

  const [isModelSheetOpen, setIsModelSheetOpen] = useState(false);
  const [hasOpenedModelSheet, setHasOpenedModelSheet] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [hasOpenedHistoryDrawer, setHasOpenedHistoryDrawer] = useState(false);

  useEffect(() => {
    const currentCached = getGroqApiKey();
    const legacySettingsKey = (data?.geminiApiKey || '').trim();
    if (legacySettingsKey && !currentCached) {
      setGroqApiKey(legacySettingsKey);
    }
  }, [data?.geminiApiKey]);

  const handleSaveApiKey = useCallback(async (newKey: string) => {
    await setGroqApiKey(newKey.trim());
  }, []);

  // ── Section 2: Active Session & Streaming Conversation State ──────────────
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      return (location.state as any)?.sessionId || null;
    } catch {
      return null;
    }
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const stateSessionId = (location.state as any)?.sessionId;
      if (stateSessionId && data?.aiChatHistory) {
        const found = data.aiChatHistory.find((s) => s.id === stateSessionId);
        if (found?.messages?.length) return found.messages;
      }
      return [];
    } catch {
      return [];
    }
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [actionProposals, setActionProposals] = useState<Record<string, AiActionProposal[]>>({});
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecognitionRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    recordScreenView('Luna AI Interface');
    const stateSessionId = (location.state as any)?.sessionId;
    if (!stateSessionId) {
      void removeIdbItem(GROQ_CONFIG.STORAGE_KEYS.CHAT_HISTORY);
      try {
        localStorage.removeItem('lifeos_active_session_id');
      } catch {}
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [location.state]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      void removeIdbItem(GROQ_CONFIG.STORAGE_KEYS.CHAT_HISTORY);
      try {
        localStorage.removeItem('lifeos_active_session_id');
      } catch {}
    };
  }, []);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: isGenerating ? 'auto' : 'smooth',
      });
    }
  }, [messages, isGenerating]);

  // ── Section 3: Thread History Persistence & Session Controls ──────────────
  const persistSessionToHistory = useCallback(
    (sessionMessages: ChatMessage[], currentSessionId: string | null) => {
      if (sessionMessages.length === 0) return currentSessionId;
      const firstUserMsg = sessionMessages.find((m) => m.role === 'user');
      if (!firstUserMsg) return currentSessionId;

      const firstAssistantMsg = sessionMessages.find((m) => m.role === 'assistant');
      const existingHistory: AiChatSession[] = data?.aiChatHistory || [];
      const sessionId = currentSessionId || `session_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const existingIndex = existingHistory.findIndex((s) => s.id === sessionId);
      const existingSession = existingIndex >= 0 ? existingHistory[existingIndex] : null;

      let sessionTitle = '';
      if (
        existingSession?.title &&
        !existingSession.title.endsWith('...') &&
        existingSession.title !== 'Chat with Luna' &&
        !/^(what\s+are|what\s+is|can\s+you|please|could\s+you|tell\s+me)/i.test(existingSession.title)
      ) {
        sessionTitle = existingSession.title;
      } else {
        sessionTitle = extractMainTopicHeading(firstUserMsg.content, firstAssistantMsg?.content);
      }

      const sessionObj: AiChatSession = {
        id: sessionId,
        title: sessionTitle,
        createdAt: existingSession ? existingSession.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pathname: '/ai',
        messages: sessionMessages,
      };

      const remaining = existingIndex >= 0 ? existingHistory.filter((s) => s.id !== sessionId) : existingHistory;
      const updatedHistory = [sessionObj, ...remaining];

      updateData({ aiChatHistory: updatedHistory });
      void setIdbItem('lifeos_ai_history_sessions', updatedHistory);
      try {
        localStorage.removeItem('lifeos_ai_history_sessions');
        localStorage.setItem('lifeos_active_session_id', sessionId);
      } catch {}

      return sessionId;
    },
    [data?.aiChatHistory, updateData]
  );

  const handleStartNewChat = useCallback(() => {
    triggerHaptic('medium');
    setMessages([]);
    setActionProposals({});
    setAttachedImages([]);
    setErrorMessage(null);
    setActiveSessionId(null);
    setIsHistoryDrawerOpen(false);
    void removeIdbItem(GROQ_CONFIG.STORAGE_KEYS.CHAT_HISTORY);
    try {
      localStorage.removeItem('lifeos_active_session_id');
    } catch {}
    setTimeout(() => inputRef.current?.focus(), 150);
  }, []);

  const handleReopenSession = useCallback((session: AiChatSession) => {
    triggerHaptic('light');
    setMessages(session.messages || []);
    setActiveSessionId(session.id);
    setIsHistoryDrawerOpen(false);
    setErrorMessage(null);
    void setIdbItem(GROQ_CONFIG.STORAGE_KEYS.CHAT_HISTORY, session.messages || []);
    try {
      localStorage.setItem('lifeos_active_session_id', session.id);
    } catch {}
    setTimeout(() => inputRef.current?.focus(), 150);
  }, []);

  const handleDeleteSession = useCallback(
    (sessionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      triggerHaptic('medium');
      const updated = (data?.aiChatHistory || []).filter((s) => s.id !== sessionId);
      updateData({ aiChatHistory: updated });
      void setIdbItem('lifeos_ai_history_sessions', updated);
      try {
        localStorage.removeItem('lifeos_ai_history_sessions');
      } catch {}
      if (activeSessionId === sessionId) handleStartNewChat();
    },
    [data?.aiChatHistory, updateData, activeSessionId, handleStartNewChat]
  );

  const handleClearAllSessions = useCallback(() => {
    triggerHaptic('medium');
    if (window.confirm('Delete all past conversation threads? This action cannot be undone.')) {
      updateData({ aiChatHistory: [] });
      void removeIdbItem('lifeos_ai_history_sessions');
      try {
        localStorage.removeItem('lifeos_ai_history_sessions');
        localStorage.removeItem('lifeos_active_session_id');
      } catch {}
      handleStartNewChat();
    }
  }, [updateData, handleStartNewChat]);

  // ── Section 4: Streaming Query & Multimodal / Voice Controls ──────────────
  const handleSendQuery = useCallback(
    async (queryText: string, baseHistory?: ChatMessage[], modelOverride?: string) => {
      const historyBase = baseHistory ?? messages;
      const trimmed = queryText.trim();
      const imagesToSend = attachedImages.map((i) => i.dataUrl);
      const hasImages = imagesToSend.length > 0;
      if ((!trimmed && !hasImages) || isGenerating) return;

      triggerHaptic('selection');
      setAttachedImages([]);
      setIsAttachMenuOpen(false);
      setErrorMessage(null);
      setErrorCode(null);

      const userMessageId = `msg_${Date.now()}_u`;
      const assistantMessageId = `msg_${Date.now()}_a`;
      const userMsgContent =
        trimmed || (hasImages ? 'Please extract and organize the points from these attached images.' : '');

      const userMsg: ChatMessage = {
        id: userMessageId,
        role: 'user',
        content: userMsgContent,
        timestamp: new Date().toISOString(),
        images: hasImages ? imagesToSend : undefined,
      };

      const newMessages = [...historyBase, userMsg];
      setIsGenerating(true);
      setMessages([
        ...newMessages,
        { id: assistantMessageId, role: 'assistant', content: '', timestamp: new Date().toISOString() },
      ]);

      const targetedContext = buildTargetedAiContext(userMsgContent, data);
      abortControllerRef.current = new AbortController();

      try {
        let accumulatedResponse = '';
        let pendingToken = '';
        let flushTimer: ReturnType<typeof setTimeout> | null = null;
        let lastFlushAt = 0;

        const commitStreamedText = (textToRender: string) => {
          accumulatedResponse = textToRender;
          setMessages((prev) =>
            prev.some((m) => m.id === assistantMessageId)
              ? prev.map((msg) => (msg.id === assistantMessageId ? { ...msg, content: accumulatedResponse } : msg))
              : [
                  ...prev,
                  {
                    id: assistantMessageId,
                    role: 'assistant',
                    content: accumulatedResponse,
                    timestamp: new Date().toISOString(),
                  },
                ]
          );
        };

        const scheduleTokenUpdate = (token: string) => {
          pendingToken = token;
          const now = Date.now();
          if (now - lastFlushAt >= 55) {
            if (flushTimer) {
              clearTimeout(flushTimer);
              flushTimer = null;
            }
            lastFlushAt = now;
            commitStreamedText(pendingToken);
            return;
          }
          if (!flushTimer) {
            flushTimer = setTimeout(() => {
              flushTimer = null;
              lastFlushAt = Date.now();
              commitStreamedText(pendingToken);
            }, 55);
          }
        };

        await streamChatCompletion(
          newMessages.map((m) => ({ role: m.role, content: m.content, images: m.images })),
          '/ai',
          targetedContext,
          scheduleTokenUpdate,
          (fullText: string) => {
            if (flushTimer) {
              clearTimeout(flushTimer);
              flushTimer = null;
            }
            accumulatedResponse = fullText;
            const { proposals } = extractAiActionProposals(accumulatedResponse);
            if (proposals.length > 0) {
              setActionProposals((prev) => ({ ...prev, [assistantMessageId]: proposals }));
            }

            const finalMessages: ChatMessage[] = [
              ...newMessages,
              {
                id: assistantMessageId,
                role: 'assistant',
                content: accumulatedResponse,
                timestamp: new Date().toISOString(),
              },
            ];
            setMessages(finalMessages);
            const updatedSessionId = persistSessionToHistory(finalMessages, activeSessionId);
            setActiveSessionId(updatedSessionId);
            setIsGenerating(false);
            triggerHaptic('light');
          },
          (err: Error, payload) => {
            if (flushTimer) {
              clearTimeout(flushTimer);
              flushTimer = null;
            }
            setIsGenerating(false);
            setErrorMessage(err?.message || 'Luna response encountered an issue.');
            setErrorCode(payload?.code || null);
            if (!accumulatedResponse.trim()) {
              setMessages(newMessages);
            } else {
              const partialMessages: ChatMessage[] = [
                ...newMessages,
                {
                  id: assistantMessageId,
                  role: 'assistant',
                  content: accumulatedResponse,
                  timestamp: new Date().toISOString(),
                },
              ];
              setMessages(partialMessages);
              persistSessionToHistory(partialMessages, activeSessionId);
            }
          },
          abortControllerRef.current.signal,
          { preferredModel: modelOverride || selectedModel, userId: auth.currentUser?.uid, appData: data }
        );
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          setIsGenerating(false);
          return;
        }
        setErrorMessage(err?.message || 'Luna engine temporarily unreachable. Please try again.');
        setIsGenerating(false);
        triggerHaptic('error');
        setMessages((prev) => prev.filter((m) => m.id !== assistantMessageId || m.content.trim().length > 0));
      }
    },
    [messages, attachedImages, isGenerating, data, selectedModel, activeSessionId, persistSessionToHistory]
  );

  const handleCopyMessage = useCallback((msgId: string, content: string) => {
    triggerHaptic('light');
    navigator.clipboard.writeText(stripUrls(content));
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const handleToggleSpeak = useCallback(
    (msgId: string, content: string) => {
      triggerHaptic('light');
      if (speakingMsgId === msgId) {
        stopSpeaking();
        setSpeakingMsgId(null);
      } else {
        const started = speakText(stripUrls(content), (speaking) => {
          if (!speaking) setSpeakingMsgId(null);
        });
        if (started) setSpeakingMsgId(msgId);
      }
    },
    [speakingMsgId]
  );

  const handleRegenerate = useCallback(async () => {
    if (isGenerating || messages.length === 0) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const realUserIdx = messages.length - 1 - lastUserIdx;
    const lastUserQuery = messages[realUserIdx].content;
    const trimmedMessages = messages.slice(0, realUserIdx);
    setMessages(trimmedMessages);
    await handleSendQuery(lastUserQuery, trimmedMessages);
  }, [isGenerating, messages, handleSendQuery]);

  const handleCameraCapture = useCallback(async () => {
    setIsAttachMenuOpen(false);
    triggerHaptic('light');
    try {
      const attached = await capturePhotoFromCamera();
      if (attached) {
        setAttachedImages((prev) => [...prev, attached].slice(0, 3));
        triggerHaptic('success');
      }
    } catch {
      setErrorMessage('Camera access was cancelled or unavailable.');
    }
  }, []);

  const handleGalleryPick = useCallback(async () => {
    setIsAttachMenuOpen(false);
    triggerHaptic('light');
    try {
      const attached = await pickPhotoFromGallery();
      if (attached) {
        setAttachedImages((prev) => [...prev, attached].slice(0, 3));
        triggerHaptic('success');
      }
    } catch {
      setErrorMessage('Gallery selection was cancelled.');
    }
  }, []);

  const handleFileInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      try {
        const newImages: AttachedImage[] = [];
        for (const file of files.slice(0, 3 - attachedImages.length)) {
          const attached = await processFileToAttachedImage(file);
          if (attached) newImages.push(attached);
        }
        if (newImages.length > 0) {
          setAttachedImages((prev) => [...prev, ...newImages].slice(0, 3));
          triggerHaptic('success');
        }
      } catch {
        setErrorMessage('Failed to load selected photo.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [attachedImages.length]
  );

  const handleToggleVoiceRecord = useCallback(async () => {
    triggerHaptic('medium');
    if (isRecording) {
      try {
        speechRecognitionRef.current?.stop();
      } catch {}
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.onresult = (e: any) => {
          const transcript = Array.from(e.results)
            .map((r: any) => r[0].transcript)
            .join('');
          window.dispatchEvent(new CustomEvent('lifeos-luna-transcript', { detail: { text: transcript } }));
        };
        recognition.onerror = () => setIsRecording(false);
        recognition.onend = () => setIsRecording(false);
        speechRecognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          try {
            const res = await transcribeAudio(audioBlob);
            if (res?.text) {
              window.dispatchEvent(
                new CustomEvent('lifeos-luna-transcript', { detail: { text: res.text, append: true } })
              );
            }
          } catch {
            setErrorMessage('Failed to transcribe audio.');
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setIsRecording(true);
      }
    } catch {
      setErrorMessage('Microphone permission not granted.');
      setIsRecording(false);
    }
  }, [isRecording]);

  const activeModelDisplay = useMemo(
    () => LUNA_MODELS.find((m) => m.id === selectedModel)?.name || 'Luna 2.0',
    [selectedModel]
  );

  // ── Section 5: Floating Header, Isolated Stream, Composer & Lazy Sheets ───
  return (
    <div className="w-full min-h-screen text-white select-none font-sans flex flex-col bg-black relative overflow-x-hidden">
      <header
        className="fixed top-0 inset-x-0 z-40 max-w-lg mx-auto pointer-events-none"
        style={{ paddingTop: 'calc(max(var(--sat, 0px), env(safe-area-inset-top, 0px), 48px) + 8px)' }}
      >
        <div className="capsule-header-scrim pointer-events-none" aria-hidden="true" />
        <div className="relative mx-3.5 h-[52px] px-2 rounded-full glass-nav nav-rim-light shadow-2xl grid grid-cols-[auto_minmax(0,1fr)_auto] min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] items-center gap-1.5 pointer-events-auto">
          <div className="flex items-center justify-start gap-1.5 z-10 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                navigateBack(navigate);
              }}
              className="w-9 h-9 rounded-full glass-tile flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-[transform,opacity,background-color,color] cursor-pointer touch-manipulation shrink-0"
              aria-label="Back"
              title="Back"
            >
              <CaretLeft size={18} weight="bold" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setHasOpenedHistoryDrawer(true);
                setIsHistoryDrawerOpen(true);
              }}
              className="w-9 h-9 rounded-full glass-tile flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-[transform,opacity,background-color,color] cursor-pointer touch-manipulation shrink-0"
              aria-label="Chat Threads"
              title="Chat Threads"
            >
              <ClockCounterClockwise size={18} weight="bold" />
            </button>
          </div>

          <div className="flex items-center justify-center z-10 min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setHasOpenedModelSheet(true);
                setIsModelSheetOpen(true);
              }}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full glass-tile hover:bg-white/[0.08] active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer select-none touch-manipulation shadow-sm group max-w-full min-w-0"
              aria-label="Select Intelligence Model"
            >
              <div
                className="w-5 h-5 rounded-[6px] flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                  color: 'var(--app-accent-text, #93C5FD)',
                }}
              >
                <LunaComicBubbleIcon size={13} />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[12.5px] sm:text-[13px] font-bold tracking-tight text-white leading-none whitespace-nowrap truncate min-w-0">
                  {activeModelDisplay}
                </span>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }}
                  title="Online & Ready"
                />
              </div>
              <CaretDown size={11} weight="bold" className="text-white/40 group-hover:text-white/80 transition-colors ml-0.5 shrink-0" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-1.5 z-10 min-w-0">
            <button
              type="button"
              onClick={handleStartNewChat}
              className="w-9 h-9 rounded-full glass-tile flex items-center justify-center hover:text-white active:scale-90 transition-[transform,opacity,background-color,color] cursor-pointer touch-manipulation shrink-0"
              style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              aria-label="Start New Chat"
              title="Start New Chat"
            >
              <NotePencil size={18} weight="bold" />
            </button>
          </div>
        </div>
      </header>

      {hasOpenedHistoryDrawer && (
        <LunaHistoryDrawer
          isOpen={isHistoryDrawerOpen}
          onClose={() => setIsHistoryDrawerOpen(false)}
          sessions={data?.aiChatHistory || []}
          activeSessionId={activeSessionId}
          userName={userName}
          userPhotoUrl={userProfile.photoURL || undefined}
          activeModelDisplay={activeModelDisplay}
          onStartNewChat={handleStartNewChat}
          onReopenSession={handleReopenSession}
          onDeleteSession={handleDeleteSession}
          onClearAllSessions={handleClearAllSessions}
          onOpenApiKeyModal={() => {
            triggerHaptic('light');
            setHasOpenedApiKeyModal(true);
            setIsApiKeyModalOpen(true);
          }}
        />
      )}

      {hasOpenedModelSheet && (
        <LunaModelSheet
          isOpen={isModelSheetOpen}
          onClose={() => setIsModelSheetOpen(false)}
          selectedModel={selectedModel}
          hasCustomKey={Boolean(getGroqApiKey() || data?.geminiApiKey)}
          onSelectModel={(modelId) => {
            setSelectedModel(modelId);
            try {
              localStorage.setItem('lifeos_active_luna_model', modelId);
            } catch {}
          }}
          onOpenApiKeyModal={() => {
            setHasOpenedApiKeyModal(true);
            setIsApiKeyModalOpen(true);
          }}
          onOpenMemorySheet={() => {
            setHasOpenedMemorySheet(true);
            setIsMemorySheetOpen(true);
          }}
        />
      )}

      {hasOpenedMemorySheet && (
        <Suspense fallback={null}>
          <LunaMemorySheet
            isOpen={isMemorySheetOpen}
            onClose={() => setIsMemorySheetOpen(false)}
          />
        </Suspense>
      )}

      {hasOpenedApiKeyModal && (
        <LunaApiKeyModal
          isOpen={isApiKeyModalOpen}
          onClose={() => setIsApiKeyModalOpen(false)}
          initialKey={getGroqApiKey() || data?.geminiApiKey || ''}
          onSaveKey={handleSaveApiKey}
        />
      )}

      <LunaMessageStream
        chatContainerRef={chatContainerRef}
        userName={userName}
        messages={messages}
        isGenerating={isGenerating}
        errorMessage={errorMessage}
        errorCode={errorCode}
        copiedId={copiedId}
        speakingMsgId={speakingMsgId}
        actionProposals={actionProposals}
        data={data}
        updateData={updateData}
        onCopy={handleCopyMessage}
        onToggleSpeak={handleToggleSpeak}
        onRegenerate={handleRegenerate}
        onSendRetry={(q, h) => handleSendQuery(q, h)}
        onDismissError={() => {
          setErrorMessage(null);
          setErrorCode(null);
        }}
        onSwitchFast={() => {
          const fastId = 'openai/gpt-oss-20b';
          setSelectedModel(fastId);
          try {
            localStorage.setItem('lifeos_active_luna_model', fastId);
          } catch {}
          const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
          if (lastUserIdx !== -1) {
            const realIdx = messages.length - 1 - lastUserIdx;
            void handleSendQuery(messages[realIdx].content, messages.slice(0, realIdx), fastId);
          }
        }}
        onOpenApiKey={() => {
          setHasOpenedApiKeyModal(true);
          setIsApiKeyModalOpen(true);
        }}
      />

      <LunaComposerBar
        inputRef={inputRef}
        fileInputRef={fileInputRef}
        hasMessages={messages.length > 0}
        isGenerating={isGenerating}
        isRecording={isRecording}
        attachedImages={attachedImages}
        isAttachMenuOpen={isAttachMenuOpen}
        onSetAttachMenuOpen={setIsAttachMenuOpen}
        onRemoveImage={(id) => setAttachedImages((prev) => prev.filter((i) => i.id !== id))}
        onCameraCapture={handleCameraCapture}
        onGalleryPick={handleGalleryPick}
        onFileInputChange={handleFileInputChange}
        onToggleVoiceRecord={handleToggleVoiceRecord}
        onSend={(q) => handleSendQuery(q)}
        onStopGenerating={() => {
          abortControllerRef.current?.abort();
          setIsGenerating(false);
        }}
      />
    </div>
  );
}
