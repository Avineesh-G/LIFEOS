import { classifyDomain, type LunaDomain } from '../../ai/prompts/domains.ts';

export type QueryIntent =
  | 'greeting_or_chitchat'
  | 'quick_data_lookup'
  | 'action_command'
  | 'deep_analysis'
  | 'multimodal';

export interface QueryRoutePlan {
  intent: QueryIntent;
  domain: LunaDomain;
  needsUserData: boolean;
  needsActionProtocol: boolean;
  needsUiGuide: boolean;
  needsRag: boolean;
  preferFastModel: boolean;
  maxTokens: number;
  historyTokenBudget: number;
  minRecentTurns: number;
}

const GREETING_RE =
  /^(?:hi+|hello+|hey+|hii+|yo+|hola|namaste|sup|what'?s\s+up|good\s+(?:morning|afternoon|evening|night)|how\s+are\s+you(?:\s+doing)?|how'?s\s+it\s+going|thanks?(?:\s+a\s+lot)?|thank\s+you(?:\s+so\s+much)?|ok(?:ay)?|cool|nice|great|awesome|got\s+it|bye|goodbye|see\s+ya|who\s+are\s+you|what\s+can\s+you\s+do|help)[!?.~\s]*$/i;

const ACTION_INTENT_RE =
  /\b(add|create|log|schedule|remind|mark|complete|finish|update|save|record|plan\s+(?:a|an|my)|make\s+(?:a|an)\s+(?:list|checklist|task|note|trip|outing|project)|set\s+(?:a\s+)?reminder)\b/i;

const UI_HELP_RE =
  /\b(how\s+(?:do|to|can)\s+i|where\s+(?:is|are|can)|which\s+(?:tab|page|screen)|open\s+settings|navigate|how\s+does\s+lifeos|feature|button)\b/i;

const DEEP_ANALYSIS_RE =
  /\b(analyze|analysis|roadmap|step[-\s]by[-\s]step|compare|comparison|matrix|trade[-\s]?offs?|architecture|diagnose|audit|detailed|in[-\s]depth|explain\s+in\s+detail|comprehensive|strategy|weekly\s+plan|study\s+plan|revision\s+plan|breakdown)\b/i;

const DATA_KEYWORD_RE =
  /\b(task|todo|to-do|gym|workout|calorie|protein|macro|meal|mess|food|nutrition|spend|spent|expense|budget|lent|money|outing|trip|pack|note|drive|pdf|journal|circle|project|decision|focus|pomodoro|timetable|class|calendar|laundry|shopping)\b/i;

export function isConversationalGreeting(query: string): boolean {
  const clean = (query || '').trim();
  if (!clean) return true;
  if (DATA_KEYWORD_RE.test(clean) || ACTION_INTENT_RE.test(clean) || DEEP_ANALYSIS_RE.test(clean)) {
    return false;
  }
  return GREETING_RE.test(clean);
}

/**
 * Classifies incoming queries in <1ms so casual greetings, quick lookups, and standard
 * Q&A skip unnecessary RAG, bloat schemas, and slow 120B reasoning stalls.
 */
export function routeQuery(
  query: string,
  pathname: string,
  hasImages: boolean,
  userSelectionMode?: string
): QueryRoutePlan {
  const clean = (query || '').trim();
  const domain = classifyDomain(clean, pathname);
  const pinnedPro = userSelectionMode === 'openai/gpt-oss-120b';
  const pinnedFast = userSelectionMode === 'openai/gpt-oss-20b';

  if (hasImages) {
    return {
      intent: 'multimodal',
      domain,
      needsUserData: true,
      needsActionProtocol: true,
      needsUiGuide: false,
      needsRag: false,
      preferFastModel: false,
      maxTokens: 1536,
      historyTokenBudget: 2400,
      minRecentTurns: 4,
    };
  }

  if (isConversationalGreeting(clean)) {
    return {
      intent: 'greeting_or_chitchat',
      domain: 'general',
      needsUserData: false,
      needsActionProtocol: false,
      needsUiGuide: false,
      needsRag: false,
      preferFastModel: !pinnedPro,
      maxTokens: 256,
      historyTokenBudget: 800,
      minRecentTurns: 2,
    };
  }

  const wantsAction = ACTION_INTENT_RE.test(clean);
  const wantsUiHelp = UI_HELP_RE.test(clean);
  const wantsDeep = DEEP_ANALYSIS_RE.test(clean) || clean.length > 220;
  const shouldUseRag =
    (domain === 'study' || (domain === 'general' && /\b(note|notes|pdf|document|drive|journal|syllabus|lecture)\b/i.test(clean))) &&
    clean.length > 6;

  if (wantsAction) {
    return {
      intent: 'action_command',
      domain,
      needsUserData: true,
      needsActionProtocol: true,
      needsUiGuide: wantsUiHelp,
      needsRag: shouldUseRag,
      preferFastModel: !pinnedPro && (!wantsDeep || pinnedFast),
      maxTokens: 960,
      historyTokenBudget: 2000,
      minRecentTurns: 4,
    };
  }

  if (wantsDeep) {
    return {
      intent: 'deep_analysis',
      domain,
      needsUserData: true,
      needsActionProtocol: false,
      needsUiGuide: wantsUiHelp,
      needsRag: shouldUseRag,
      // In Auto mode default fast-first for speed unless explicitly pinned to Pro 120B
      preferFastModel: pinnedFast || !pinnedPro,
      maxTokens: 1280,
      historyTokenBudget: 2600,
      minRecentTurns: 4,
    };
  }

  return {
    intent: 'quick_data_lookup',
    domain,
    needsUserData: DATA_KEYWORD_RE.test(clean) || /\b(today|week|month|status|overview|summary)\b/i.test(clean),
    needsActionProtocol: false,
    needsUiGuide: wantsUiHelp,
    needsRag: shouldUseRag,
    preferFastModel: !pinnedPro,
    maxTokens: 768,
    historyTokenBudget: 1800,
    minRecentTurns: 4,
  };
}

