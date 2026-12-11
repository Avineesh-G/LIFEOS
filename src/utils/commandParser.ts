import { addDays, format } from 'date-fns';
import type { AppData, CurrencyCode } from '../types';
import { formatMoney, resolveCurrency } from './currency.ts';

export type QuickCaptureKind = 'expense' | 'task' | 'focus' | 'note' | 'shopping';

export interface ParsedQuickCapture {
  kind: QuickCaptureKind;
  title: string;
  subtitle: string;
  amount?: number;
  category?: string;
  noteText?: string;
  dueDate?: string;
  reminderTime?: string;
  durationMinutes?: number;
  subject?: string;
  items?: string[];
}

export type CommandResultDomain =
  | 'route'
  | 'task'
  | 'note'
  | 'drive'
  | 'expense'
  | 'shopping'
  | 'timetable'
  | 'project'
  | 'decision'
  | 'gym';

export interface CommandSearchItem {
  id: string;
  domain: CommandResultDomain;
  title: string;
  subtitle: string;
  route: string;
  searchBlob: string;
  completed?: boolean;
  entityId?: string;
}

export interface RouteNavTarget {
  id: string;
  label: string;
  route: string;
  keywords?: string;
}

const FOOD_WORDS = ['coffee', 'tea', 'chai', 'lunch', 'dinner', 'breakfast', 'snack', 'food', 'meal', 'biryani', 'pizza', 'burger', 'juice', 'milk', 'grocery', 'groceries', 'fruit', 'canteen', 'mess'];
const TRANSPORT_WORDS = ['uber', 'ola', 'auto', 'cab', 'bus', 'train', 'metro', 'petrol', 'fuel', 'parking', 'ticket', 'flight', 'taxi'];
const SHOPPING_WORDS = ['shirt', 'shoes', 'amazon', 'flipkart', 'bag', 'clothes', 'bottle', 'charger', 'cable', 'shop', 'shopping', 'order'];
const STUDY_WORDS = ['book', 'books', 'course', 'exam', 'fee', 'print', 'photocopy', 'pen', 'notebook', 'stationery'];
const HEALTH_WORDS = ['medicine', 'pharmacy', 'doctor', 'gym', 'protein', 'whey', 'creatine', 'supplement', 'clinic'];

function inferExpenseCategory(text: string): string {
  const lower = text.toLowerCase();
  if (FOOD_WORDS.some((w) => lower.includes(w))) return 'Food';
  if (TRANSPORT_WORDS.some((w) => lower.includes(w))) return 'Transport';
  if (SHOPPING_WORDS.some((w) => lower.includes(w))) return 'Shopping';
  if (STUDY_WORDS.some((w) => lower.includes(w))) return 'Education';
  if (HEALTH_WORDS.some((w) => lower.includes(w))) return 'Other';
  return 'Other';
}

/**
 * Deterministic 0ms natural-language quick-capture parser.
 * Supports:
 * - "spent 180 coffee" / "₹250 lunch" / "$12 uber" / "paid 450 books"
 * - "task submit OS assignment tomorrow" / "todo call mentor 18:30"
 * - "focus dsa 45m" / "study operating systems 50"
 * - "note project architecture idea"
 * - "buy milk, eggs, oats"
 */
export function parseQuickCaptureInput(
  rawInput: string,
  currency: CurrencyCode = 'INR',
  referenceDate: Date = new Date()
): ParsedQuickCapture | null {
  const trimmed = rawInput.trim();
  if (trimmed.length < 3) return null;

  const todayStr = format(referenceDate, 'yyyy-MM-dd');
  const tomorrowStr = format(addDays(referenceDate, 1), 'yyyy-MM-dd');

  // 1. Focus / Study launch: "focus dsa 45m" | "study os 50"
  const focusMatch = /^(?:focus|study|timer|pomodoro)\s+(.+)$/i.exec(trimmed);
  if (focusMatch) {
    const rest = focusMatch[1].trim();
    const durMatch = /(?:^|\s)(\d{1,3})\s*(?:m|min|mins|minutes?)?\s*$/i.exec(rest);
    const parsedMinutes = durMatch ? Math.max(5, Math.min(180, Number(durMatch[1]))) : 25;
    const subjectRaw = durMatch ? rest.slice(0, durMatch.index).trim() : rest;
    const subject = subjectRaw || 'Deep Focus';
    return {
      kind: 'focus',
      title: `Start ${parsedMinutes}m Focus: ${subject}`,
      subtitle: 'Launches Focus Studio pre-loaded with this target',
      subject,
      durationMinutes: parsedMinutes,
    };
  }

  // 2. Expense: "spent 180 coffee" | "paid 450 books" | "₹180 coffee" | "$14.50 lunch" | "180 coffee"
  const expenseMatch =
    /^(?:(?:spent|spend|paid|pay|expense)\s+)?(?:₹|\$|rs\.?|inr|usd)?\s*(\d+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|usd)?\s+(.+)$/i.exec(trimmed) ||
    /^(?:spent|spend|paid|pay|expense)\s+(?:₹|\$|rs\.?|inr|usd)?\s*(\d+(?:\.\d{1,2})?)$/i.exec(trimmed);

  const explicitExpensePrefix = /^(?:spent|spend|paid|pay|expense|₹|\$|rs\.?)/i.test(trimmed);
  if (expenseMatch) {
    const amount = Number(expenseMatch[1]);
    const notePart = (expenseMatch[2] || '').trim();
    const looksLikeTimeOrDuration = /^\s*(?:m|min|mins|hr|hrs|am|pm)\b/i.test(notePart);
    if (Number.isFinite(amount) && amount > 0 && !looksLikeTimeOrDuration && (explicitExpensePrefix || notePart.length >= 2)) {
      const cleanNote = notePart.replace(/\b(?:on|for)\s+/i, '').trim() || 'Quick Expense';
      const category = inferExpenseCategory(cleanNote);
      return {
        kind: 'expense',
        title: `Log ${formatMoney(amount, currency)} — ${cleanNote}`,
        subtitle: `Category: ${category} · Today (${todayStr})`,
        amount: Math.round(amount * 100) / 100,
        category,
        noteText: cleanNote,
        dueDate: todayStr,
      };
    }
  }

  // 3. Task: "task submit lab tomorrow 18:00" | "todo call mom"
  const taskMatch = /^(?:task|todo|remind)\s+(.+)$/i.exec(trimmed);
  if (taskMatch) {
    let body = taskMatch[1].trim();
    let dueDate = todayStr;
    if (/\btomorrow\b/i.test(body)) {
      dueDate = tomorrowStr;
      body = body.replace(/\btomorrow\b/gi, '').trim();
    } else if (/\btoday\b/i.test(body)) {
      body = body.replace(/\btoday\b/gi, '').trim();
    }

    let reminderTime: string | undefined;
    const timeMatch = /\b(\d{1,2}):(\d{2})\b/.exec(body);
    if (timeMatch) {
      const h = Number(timeMatch[1]);
      const m = Number(timeMatch[2]);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        reminderTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        body = body.replace(timeMatch[0], '').trim();
      }
    }

    const cleanTitle = body || 'New Task';
    return {
      kind: 'task',
      title: `Add Task: ${cleanTitle}`,
      subtitle: `${dueDate === tomorrowStr ? 'Tomorrow' : 'Today'}${reminderTime ? ` · ${reminderTime}` : ''}`,
      noteText: cleanTitle,
      dueDate,
      reminderTime,
    };
  }

  // 4. Quick Note: "note remember exam formula"
  const noteMatch = /^(?:note|memo|idea)\s+(.+)$/i.exec(trimmed);
  if (noteMatch) {
    const content = noteMatch[1].trim();
    return {
      kind: 'note',
      title: `Save Quick Note: ${content.slice(0, 48)}${content.length > 48 ? '...' : ''}`,
      subtitle: 'Creates a new entry in Notes & Ideas',
      noteText: content,
    };
  }

  // 5. Shopping items: "buy milk, eggs, bread"
  const buyMatch = /^(?:buy|shop|grocery|groceries)\s+(.+)$/i.exec(trimmed);
  if (buyMatch) {
    const items = buyMatch[1]
      .split(/[,+]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
    if (items.length > 0) {
      return {
        kind: 'shopping',
        title: `Add to Shopping: ${items.join(', ')}`,
        subtitle: `${items.length} item${items.length === 1 ? '' : 's'} added cleanly`,
        items,
      };
    }
  }

  return null;
}

/**
 * Build a searchable index lazily from the current AppData snapshot.
 * Never exposes Vault records or locked note bodies.
 */
export function buildCommandSearchIndex(
  data: AppData,
  routes: readonly RouteNavTarget[]
): CommandSearchItem[] {
  const currency = resolveCurrency(data.settings);
  const out: CommandSearchItem[] = [];

  for (const r of routes) {
    out.push({
      id: `route:${r.id}`,
      domain: 'route',
      title: r.label,
      subtitle: `Open ${r.label}`,
      route: r.route,
      searchBlob: `${r.label} ${r.route} ${r.keywords || ''}`.toLowerCase(),
    });
  }

  for (const t of data.tasks || []) {
    out.push({
      id: `task:${t.id}`,
      domain: 'task',
      entityId: t.id,
      title: t.text,
      subtitle: `Task · ${t.completed ? 'Completed' : 'Pending'}${t.dueDate ? ` · ${t.dueDate}` : ''}`,
      route: '/tasks',
      completed: t.completed,
      searchBlob: `${t.text} ${t.subtask || ''} task`.toLowerCase(),
    });
  }

  for (const n of data.notes || []) {
    if (n.isArchived) continue;
    const bodySnippet = n.isLocked ? 'Locked note' : (n.content || '').slice(0, 140);
    out.push({
      id: `note:${n.id}`,
      domain: 'note',
      entityId: n.id,
      title: n.title || 'Untitled Note',
      subtitle: n.isLocked ? 'Locked Note' : bodySnippet.replace(/\s+/g, ' ').trim() || 'Empty note',
      route: `/notes/${n.id}`,
      searchBlob: `${n.title} ${n.isLocked ? '' : bodySnippet} note`.toLowerCase(),
    });
  }

  for (const f of data.driveFiles || []) {
    out.push({
      id: `drive:${f.id}`,
      domain: 'drive',
      entityId: f.id,
      title: f.name,
      subtitle: `Drive File · ${f.mimeType || 'Document'}`,
      route: '/drive',
      searchBlob: `${f.name} drive document file`.toLowerCase(),
    });
  }

  for (const exp of (data.expenses || []).slice(0, 120)) {
    out.push({
      id: `exp:${exp.id}`,
      domain: 'expense',
      entityId: exp.id,
      title: `${formatMoney(exp.amount, currency)} · ${exp.note || exp.category}`,
      subtitle: `${exp.category} · ${exp.date}`,
      route: '/spending',
      searchBlob: `${exp.note || ''} ${exp.category} ${exp.amount} ${exp.date} expense spend`.toLowerCase(),
    });
  }

  for (const list of data.shoppingLists || []) {
    const itemsPreview = (list.items || []).map((it) => it.name).join(' ');
    out.push({
      id: `shop:${list.id}`,
      domain: 'shopping',
      entityId: list.id,
      title: list.name,
      subtitle: `Shopping · ${(list.items || []).length} items`,
      route: `/shopping/${list.id}`,
      searchBlob: `${list.name} ${itemsPreview} shopping`.toLowerCase(),
    });
  }

  for (const b of data.timetable || []) {
    out.push({
      id: `tt:${b.id}`,
      domain: 'timetable',
      entityId: b.id,
      title: b.subject,
      subtitle: `${b.day} · ${b.startTime}–${b.endTime}${b.room ? ` · Room ${b.room}` : ''}`,
      route: '/timetable',
      searchBlob: `${b.subject} ${b.day} ${b.room || ''} timetable class`.toLowerCase(),
    });
  }

  for (const p of data.projects || []) {
    out.push({
      id: `proj:${p.id}`,
      domain: 'project',
      entityId: p.id,
      title: p.title,
      subtitle: `Project · ${p.status}`,
      route: '/projects',
      searchBlob: `${p.title} ${p.description || ''} project`.toLowerCase(),
    });
  }

  for (const d of data.decisions || []) {
    out.push({
      id: `dec:${d.id}`,
      domain: 'decision',
      entityId: d.id,
      title: d.question,
      subtitle: `Decision · ${d.status}`,
      route: '/decisions',
      searchBlob: `${d.question} ${d.category} decision`.toLowerCase(),
    });
  }

  return out;
}

function isFuzzyTokenMatch(queryTok: string, targetWords: string[]): boolean {
  if (queryTok.length < 4) return false;
  for (const w of targetWords) {
    if (w.length < 4 || Math.abs(w.length - queryTok.length) > 1) continue;
    if (w.length === queryTok.length) {
      let diffs = 0;
      for (let i = 0; i < w.length; i++) {
        if (w[i] !== queryTok[i] && ++diffs > 1) break;
      }
      if (diffs === 1) return true;
    } else {
      const shorter = w.length < queryTok.length ? w : queryTok;
      const longer = w.length < queryTok.length ? queryTok : w;
      let i = 0;
      let j = 0;
      let skipped = false;
      while (i < shorter.length && j < longer.length) {
        if (shorter[i] === longer[j]) {
          i += 1;
          j += 1;
        } else if (skipped) {
          return false;
        } else {
          skipped = true;
          j += 1;
        }
      }
      if (i === shorter.length) return true;
    }
  }
  return false;
}

/**
 * Filter indexed items fast without allocating large intermediate arrays.
 * Uses strict substring match first and bounded 1-edit fuzzy fallback for typo tolerance.
 * Caps output strictly at `limit` (default 24) so mobile WebViews render smoothly.
 */
export function queryCommandSearchIndex(
  index: readonly CommandSearchItem[],
  query: string,
  limit = 24
): CommandSearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    const defaults: CommandSearchItem[] = [];
    for (const item of index) {
      if (item.domain === 'task' && !item.completed) {
        defaults.push(item);
        if (defaults.length >= 6) break;
      }
    }
    for (const item of index) {
      if (item.domain === 'route') {
        defaults.push(item);
        if (defaults.length >= Math.min(limit, 14)) break;
      }
    }
    return defaults;
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: CommandSearchItem; score: number }> = [];

  for (const item of index) {
    let exactCount = 0;
    for (const tok of tokens) {
      if (item.searchBlob.includes(tok)) {
        exactCount += 1;
      }
    }

    if (exactCount === tokens.length) {
      const titleLower = item.title.toLowerCase();
      let score = 20;
      if (titleLower === q) score += 100;
      else if (titleLower.startsWith(q)) score += 60;
      else if (titleLower.includes(q)) score += 30;
      if (item.domain === 'route') score += 8;
      if (item.domain === 'task' && !item.completed) score += 5;
      scored.push({ item, score });
      continue;
    }

    // Bounded fuzzy fallback when fewer than full token matches occurred
    if (tokens.some((t) => t.length >= 4)) {
      const blobWords = item.searchBlob.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
      let fuzzyHits = 0;
      for (const tok of tokens) {
        if (item.searchBlob.includes(tok) || isFuzzyTokenMatch(tok, blobWords)) {
          fuzzyHits += 1;
        }
      }
      if (fuzzyHits === tokens.length) {
        scored.push({ item, score: item.domain === 'route' ? 12 : 8 });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

