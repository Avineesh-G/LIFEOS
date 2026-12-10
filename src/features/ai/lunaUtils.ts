import { isToday, isYesterday, subDays, isAfter, parseISO } from 'date-fns';
import { CHAT_PRIMARY, CHAT_FALLBACKS } from '../../config/aiModels';
import type { AiChatSession } from '../../types';

// ── Section 1: Model Registry Metadata ──────────────────────────────────────
export const LUNA_AUTO_MODEL_ID = 'auto';

export interface LunaModelOption {
  id: string;
  name: string;
  desc: string;
  tag: string;
  kind: 'auto' | 'brain' | 'lightning';
}

export const LUNA_MODELS: LunaModelOption[] = [
  {
    id: LUNA_AUTO_MODEL_ID,
    name: 'Luna Auto',
    desc: 'Fast 20B for instant replies & lookups with automatic Pro 120B failover',
    tag: 'Recommended',
    kind: 'auto',
  },
  {
    id: CHAT_FALLBACKS[0],
    name: 'Luna 2.0 Fast',
    desc: 'GPT-OSS 20B • Instant speed for daily tasks, greetings & summaries',
    tag: 'Fast',
    kind: 'lightning',
  },
  {
    id: CHAT_PRIMARY,
    name: 'Luna 2.0 Pro',
    desc: 'GPT-OSS 120B • Deep reasoning for complex planning & analysis',
    tag: 'Pro',
    kind: 'brain',
  },
];

// ── Section 2: Starter Prompt Definitions ───────────────────────────────────
export interface LunaPromptStarter {
  id: string;
  title: string;
  subtitle: string;
  query: string;
  kind: 'tasks' | 'gym' | 'wallet' | 'study';
}

export const LUNA_PROMPT_STARTERS: LunaPromptStarter[] = [
  {
    id: 'tasks_today',
    title: 'Daily Priorities',
    subtitle: 'What tasks and timetable classes do I have today?',
    kind: 'tasks',
    query: 'What are my top priorities, classes, and pending tasks scheduled for today?',
  },
  {
    id: 'workout_routine',
    title: 'Workout Split',
    subtitle: 'Plan today exercise sets, reps, and target muscles',
    kind: 'gym',
    query:
      'What workout is scheduled for me today? Provide a step-by-step workout routine with exercises and target sets.',
  },
  {
    id: 'budget_overview',
    title: 'Financial Health',
    subtitle: 'Analyze recent spending and budget limits',
    kind: 'wallet',
    query: 'Analyze my spending trends and let me know if I am within my safe daily budget limit.',
  },
  {
    id: 'study_roadmap',
    title: 'Study Roadmap',
    subtitle: 'Create a 4-step focused revision workflow',
    kind: 'study',
    query: 'Create a focused 4-step study workflow for my upcoming exams and revision topics.',
  },
];

// ── Section 3: Executive Topic Heading Extractor ────────────────────────────
export function extractMainTopicHeading(userPrompt: string, assistantResponse?: string): string {
  if (assistantResponse) {
    const headingMatch = assistantResponse.match(/^#{1,3}\s+([^\n\r]+)/m);
    if (headingMatch && headingMatch[1]) {
      const cleanHeading = headingMatch[1]
        .replace(/[*_`#]/g, '')
        .replace(/[:\-–—]\s*$/, '')
        .trim();
      if (cleanHeading.length >= 4 && cleanHeading.length <= 44) {
        return cleanHeading;
      }
    }
  }

  const raw = (userPrompt || '').trim();
  if (!raw) return 'New Discussion';

  const lower = raw.toLowerCase();
  if (
    lower.includes('priority') ||
    lower.includes('priorities') ||
    (lower.includes('task') && lower.includes('today')) ||
    lower.includes('timetable') ||
    lower.includes('classes')
  ) {
    return 'Daily Priorities & Schedule';
  }
  if (
    lower.includes('workout') ||
    lower.includes('routine') ||
    lower.includes('exercise') ||
    lower.includes('gym split') ||
    lower.includes('chest') ||
    lower.includes('legs') ||
    lower.includes('pull day')
  ) {
    return 'Workout Routine & Fitness';
  }
  if (
    lower.includes('spend') ||
    lower.includes('budget') ||
    lower.includes('financ') ||
    lower.includes('money') ||
    lower.includes('expense')
  ) {
    return 'Financial Health & Budget';
  }
  if (
    lower.includes('study') ||
    lower.includes('revision') ||
    lower.includes('exam') ||
    lower.includes('syllabus') ||
    lower.includes('roadmap')
  ) {
    return 'Study Roadmap & Revision';
  }
  if (lower.includes('habit') || lower.includes('sleep') || lower.includes('water')) {
    return 'Daily Habits & Routine';
  }
  if (
    lower.includes('diet') ||
    lower.includes('meal') ||
    lower.includes('calorie') ||
    lower.includes('protein') ||
    lower.includes('nutrition')
  ) {
    return 'Nutrition & Meal Strategy';
  }

  let cleaned = raw
    .replace(
      /^(please\s+)?(can|could|would)\s+you\s+(please\s+)?(tell|explain|show|give|help|describe|list|provide|write|create|generate|plan)\s+(me\s+)?(about\s+|a\s+|an\s+|the\s+)?/i,
      ''
    )
    .replace(
      /^(please\s+)?(tell|explain|show|give|help|describe|list|provide|write|create|generate|plan)\s+(me\s+)?(about\s+|a\s+|an\s+|the\s+)?/i,
      ''
    )
    .replace(
      /^(what\s+is|what\s+are|what's|who\s+is|who\s+are|how\s+to|how\s+do\s+i|how\s+can\s+i|why\s+is|why\s+are)\s+(a\s+|an\s+|the\s+)?/i,
      ''
    )
    .replace(/^(i\s+want\s+to|i\s+need\s+to|i'd\s+like\s+to|i\s+would\s+like\s+to)\s+/i, '')
    .replace(/^(do\s+you\s+know|is\s+there\s+any)\s+/i, '')
    .replace(/^(hey|hello|hi|luna)\s*[,!:]*\s*/i, '')
    .trim();

  if (!cleaned) cleaned = raw;

  const punctuationIndex = cleaned.search(/[?.!\n;]/);
  if (punctuationIndex > 0) {
    cleaned = cleaned.slice(0, punctuationIndex).trim();
  }

  if (cleaned.length > 36) {
    const spaceIndex = cleaned.lastIndexOf(' ', 36);
    cleaned = (spaceIndex > 16 ? cleaned.slice(0, spaceIndex) : cleaned.slice(0, 36)).trim();
  }

  cleaned = cleaned
    .split(/\s+/)
    .map((word) => {
      const wLower = word.toLowerCase();
      if (['and', 'or', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by'].includes(wLower)) {
        return wLower;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');

  cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return cleaned || 'Chat Discussion';
}

// ── Section 4: Session Date Grouping Helper ─────────────────────────────────
export function groupAiSessionsByDate(sessions: AiChatSession[], query: string) {
  const filtered = query.trim()
    ? sessions.filter((s) => s.title.toLowerCase().includes(query.trim().toLowerCase()))
    : sessions;

  const groups: { label: string; sessions: AiChatSession[] }[] = [
    { label: 'Today', sessions: [] },
    { label: 'Yesterday', sessions: [] },
    { label: 'Previous 7 Days', sessions: [] },
    { label: 'Older', sessions: [] },
  ];

  const sevenDaysAgo = subDays(new Date(), 7);
  filtered.forEach((session) => {
    try {
      const date = session.updatedAt ? parseISO(session.updatedAt) : parseISO(session.createdAt);
      if (isToday(date)) groups[0].sessions.push(session);
      else if (isYesterday(date)) groups[1].sessions.push(session);
      else if (isAfter(date, sevenDaysAgo)) groups[2].sessions.push(session);
      else groups[3].sessions.push(session);
    } catch {
      groups[3].sessions.push(session);
    }
  });

  return groups.filter((g) => g.sessions.length > 0);
}

