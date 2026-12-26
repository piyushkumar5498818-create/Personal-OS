import type { ItemType } from '@/lib/types/item';

export type CaptureMode = 'quick' | 'task' | 'shopping';

export interface ParsedVoiceCapture {
  type: CaptureMode;
  cleanText: string;
  dueAt: string | null;
  dueLabel: string | null;
}

export const MODE_LABEL: Record<CaptureMode, string> = {
  quick: 'Thought',
  task: 'Task',
  shopping: 'Checklist',
};

export function itemTypeToCaptureMode(type: ItemType): CaptureMode {
  if (type === 'task') return 'task';
  if (type === 'shopping') return 'shopping';
  return 'quick';
}

function parseDuePhrase(text: string): {
  stripped: string;
  dueAt: string | null;
  dueLabel: string | null;
} {
  const now = new Date();
  const hasTomorrow = /\btomorrow\b/i.test(text);
  const hasToday = /\btoday\b/i.test(text);
  const timeMatch = text.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);

  const hasExplicitTime = Boolean(timeMatch && (timeMatch[3] || timeMatch[2]));
  if (!hasTomorrow && !hasToday && !hasExplicitTime) {
    return { stripped: text.trim(), dueAt: null, dueLabel: null };
  }

  const target = new Date(now);
  if (hasTomorrow) {
    target.setDate(target.getDate() + 1);
  }

  let hours = 18;
  let mins = 0;
  if (timeMatch && (timeMatch[3] || timeMatch[2] || hasTomorrow || hasToday)) {
    if (timeMatch && (timeMatch[3] || timeMatch[2])) {
      hours = Number.parseInt(timeMatch[1], 10);
      mins = timeMatch[2] ? Number.parseInt(timeMatch[2], 10) : 0;
      const meridiem = timeMatch[3]?.toLowerCase();
      if (meridiem === 'pm' && hours < 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
    }
  }

  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) {
    return { stripped: text.trim(), dueAt: null, dueLabel: null };
  }

  target.setHours(hours, mins, 0, 0);
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const dayWord = hasTomorrow ? 'tomorrow' : 'today';

  const stripped = text
    .replace(/\btomorrow\b/gi, '')
    .replace(/\btoday\b/gi, '')
    .replace(/\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    stripped,
    dueAt: target.toISOString(),
    dueLabel: `due ${dayWord} ${hh}:${mm}`,
  };
}

/**
 * Parse natural spoken or typed capture phrases into a capture mode, cleaned text,
 * and optional due date:
 * - "remind me to …" or "t: …" -> Task
 * - "buy …" with commas or "s: …" -> Checklist
 * - "note: …" or "n: …" -> Thought
 */
export function parseVoiceCapture(
  raw: string,
  explicitMode?: CaptureMode
): ParsedVoiceCapture {
  let text = raw.trim();
  let detected: CaptureMode = explicitMode ?? 'quick';

  if (/^remind\s+me\s+to\s+/i.test(text)) {
    detected = 'task';
    text = text.replace(/^remind\s+me\s+to\s+/i, '');
  } else if (/^t:\s*/i.test(text)) {
    detected = 'task';
    text = text.replace(/^t:\s*/i, '');
  } else if (/^s:\s*/i.test(text)) {
    detected = 'shopping';
    text = text.replace(/^s:\s*/i, '');
  } else if (/^note:\s*/i.test(text) || /^n:\s*/i.test(text)) {
    detected = 'quick';
    text = text.replace(/^(?:note|n):\s*/i, '');
  } else if (/^buy\b/i.test(text) && text.includes(',')) {
    detected = 'shopping';
  }

  const { stripped, dueAt, dueLabel } = parseDuePhrase(text);
  if (dueAt && detected === 'quick' && !/^note:\s*/i.test(raw.trim())) {
    detected = 'task';
  }

  return {
    type: detected,
    cleanText: stripped || text || raw.trim(),
    dueAt,
    dueLabel,
  };
}

export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
