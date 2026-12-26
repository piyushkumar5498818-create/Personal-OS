export interface NotePreviewResult {
  language: string | null;
  preview: string;
  isEmpty: boolean;
}

const LANG_LABELS: Record<string, string> = {
  html: 'HTML',
  htm: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  js: 'JS',
  javascript: 'JS',
  jsx: 'JSX',
  ts: 'TS',
  typescript: 'TS',
  tsx: 'TSX',
  py: 'Python',
  python: 'Python',
  cpp: 'C++',
  'c++': 'C++',
  cc: 'C++',
  cxx: 'C++',
  c: 'C',
  java: 'Java',
  rs: 'Rust',
  rust: 'Rust',
  go: 'Go',
  golang: 'Go',
  sh: 'Shell',
  bash: 'Shell',
  zsh: 'Shell',
  sql: 'SQL',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  md: 'MD',
  markdown: 'MD',
  txt: 'Text',
};

function formatLanguageLabel(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return 'Code';
  if (LANG_LABELS[normalized]) return LANG_LABELS[normalized];
  if (normalized.length <= 4) return normalized.toUpperCase();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

/**
 * Extracts a clean single-line preview and optional code language badge
 * without ever exposing raw ``` or ~~~ markdown fence lines.
 */
export function extractNotePreview(body: string): NotePreviewResult {
  const trimmed = body.trim();
  if (!trimmed) {
    return { language: null, preview: 'Empty note', isEmpty: true };
  }

  const lines = trimmed.split(/\r?\n/);
  const firstLine = lines[0]?.trim() ?? '';
  const fenceMatch = firstLine.match(/^(`{3,}|~{3,})\s*([a-zA-Z0-9_+#.-]*)\s*$/);

  if (fenceMatch) {
    const fenceChar = fenceMatch[1][0];
    const fenceLen = fenceMatch[1].length;
    const langTag = fenceMatch[2] ?? '';
    const closeRegex = new RegExp(`^${fenceChar}{${fenceLen},}\\s*$`);

    let firstCodeLine = '';
    for (let i = 1; i < lines.length; i += 1) {
      const candidate = lines[i].trim();
      if (!candidate) continue;
      if (closeRegex.test(candidate)) break;
      firstCodeLine = candidate;
      break;
    }

    return {
      language: formatLanguageLabel(langTag),
      preview: firstCodeLine || 'Empty code block',
      isEmpty: !firstCodeLine,
    };
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^(`{3,}|~{3,})/.test(line)) continue;
    const cleaned = line
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s+/, '')
      .replace(/^[-*+]\s+\[[ xX]\]\s+/, '')
      .replace(/^[-*+]\s+/, '')
      .trim();
    if (cleaned) {
      return { language: null, preview: cleaned, isEmpty: false };
    }
  }

  return { language: null, preview: 'Empty note', isEmpty: true };
}

/**
 * Formats a note timestamp as Today, Yesterday, N days ago (< 7 days),
 * or a short date like "22 Dec" for anything older than a week.
 */
export function formatRelativeNoteDate(
  isoString: string,
  nowMs: number = Date.now()
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date(nowMs);
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();

  const diffDays = Math.round((startOfToday - startOfTarget) / 86_400_000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  if (diffDays >= 2 && diffDays < 7) {
    try {
      if (typeof Intl !== 'undefined' && typeof Intl.RelativeTimeFormat === 'function') {
        const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
        return rtf.format(-diffDays, 'day');
      }
    } catch {
      // Fallback below
    }
    return `${diffDays} days ago`;
  }

  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}
