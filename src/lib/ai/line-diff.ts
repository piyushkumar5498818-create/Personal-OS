export const MAX_DIFF_LINES = 2000;

export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  text: string;
  oldLine?: number;
  newLine?: number;
}

export interface LineDiffResult {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
  tooLarge: boolean;
}

/**
 * Computes a line-level LCS diff between oldText and newText.
 * Caps diffing at MAX_DIFF_LINES (2,000) to avoid UI stalls on huge notes.
 */
export function computeLineDiff(
  oldText: string,
  newText: string
): LineDiffResult {
  if (oldText === newText) {
    return {
      lines: [],
      addedCount: 0,
      removedCount: 0,
      tooLarge: false,
    };
  }

  const a = oldText.length === 0 ? [] : oldText.split(/\r?\n/);
  const b = newText.length === 0 ? [] : newText.split(/\r?\n/);

  if (a.length > MAX_DIFF_LINES || b.length > MAX_DIFF_LINES) {
    return {
      lines: [],
      addedCount: b.length,
      removedCount: a.length,
      tooLarge: true,
    };
  }

  const m = a.length;
  const n = b.length;

  // Flat Int32Array DP table for memory efficiency
  const dp = new Int32Array((m + 1) * (n + 1));
  const stride = n + 1;

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i * stride + j] = 1 + dp[(i + 1) * stride + (j + 1)];
      } else {
        const down = dp[(i + 1) * stride + j];
        const right = dp[i * stride + (j + 1)];
        dp[i * stride + j] = down >= right ? down : right;
      }
    }
  }

  const lines: DiffLine[] = [];
  let addedCount = 0;
  let removedCount = 0;
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({
        type: 'context',
        text: a[i],
        oldLine: i + 1,
        newLine: j + 1,
      });
      i += 1;
      j += 1;
    } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
      lines.push({ type: 'remove', text: a[i], oldLine: i + 1 });
      removedCount += 1;
      i += 1;
    } else {
      lines.push({ type: 'add', text: b[j], newLine: j + 1 });
      addedCount += 1;
      j += 1;
    }
  }

  while (i < m) {
    lines.push({ type: 'remove', text: a[i], oldLine: i + 1 });
    removedCount += 1;
    i += 1;
  }

  while (j < n) {
    lines.push({ type: 'add', text: b[j], newLine: j + 1 });
    addedCount += 1;
    j += 1;
  }

  return { lines, addedCount, removedCount, tooLarge: false };
}

export interface CodeBlockRange {
  text: string;
  start: number;
  end: number;
  language: string;
}

/**
 * Finds the fenced markdown code block (```...```) enclosing cursorOffset, if any.
 */
export function extractCodeBlockAtCursor(
  body: string,
  cursorOffset: number
): CodeBlockRange | null {
  const regex = /```([^\n]*)\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(body)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (cursorOffset >= start && cursorOffset <= end) {
      return {
        text: match[0],
        start,
        end,
        language: (match[1] ?? '').trim() || 'code',
      };
    }
  }
  return null;
}
