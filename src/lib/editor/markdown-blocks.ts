/**
 * Utilities for splitting a Markdown note into prose blocks and fenced code blocks,
 * and converting between inline Markdown (**bold**, *italic*, `code`, ## headings, - [ ] checklists)
 * and clean HTML for single-window live editing.
 */

export type DocBlock =
  | {
      id: string;
      kind: 'prose';
      content: string;
    }
  | {
      id: string;
      kind: 'code';
      language: string;
      code: string;
      startLine: number;
    };

export const SNIPPET_LANGUAGES = [
  { value: 'cpp', label: 'C++' },
  { value: 'c', label: 'C' },
  { value: 'python', label: 'Python' },
  { value: 'js', label: 'JavaScript' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
] as const;

/** Parse a full Markdown body into alternating prose and fenced code blocks. */
export function parseMarkdownBlocks(body: string): DocBlock[] {
  const lines = body.split(/\r?\n/);
  const blocks: DocBlock[] = [];
  let proseBuffer: string[] = [];
  let i = 0;

  const flushProse = (force = false) => {
    if (proseBuffer.length > 0 || force) {
      blocks.push({
        id: `prose-${blocks.length}`,
        kind: 'prose',
        content: proseBuffer.join('\n'),
      });
      proseBuffer = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const fenceMatch = line.match(/^```([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      flushProse(blocks.length === 0);
      const language = (fenceMatch[1] || 'cpp').toLowerCase();
      const startLine = i + 2; // 1-indexed first line of code inside fence
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && /^```\s*$/.test(lines[i])) {
        i += 1;
      }
      blocks.push({
        id: `code-${blocks.length}`,
        kind: 'code',
        language,
        code: codeLines.join('\n'),
        startLine,
      });
      continue;
    }

    proseBuffer.push(line);
    i += 1;
  }

  flushProse(blocks.length === 0);

  // Ensure there is always a trailing prose block after a code block so users can type below it
  const last = blocks[blocks.length - 1];
  if (last && last.kind === 'code') {
    blocks.push({
      id: `prose-${blocks.length}`,
      kind: 'prose',
      content: '',
    });
  }

  return blocks;
}

/** Serialize DocBlock[] back into a canonical Markdown string. */
export function serializeMarkdownBlocks(blocks: DocBlock[]): string {
  const parts: string[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (block.kind === 'prose') {
      // Skip trailing empty prose block if it's the very last block after a code block and empty
      if (
        i === blocks.length - 1 &&
        blocks.length > 1 &&
        blocks[i - 1]?.kind === 'code' &&
        block.content === ''
      ) {
        continue;
      }
      parts.push(block.content);
    } else {
      parts.push(`\`\`\`${block.language || 'cpp'}\n${block.code}\n\`\`\``);
    }
  }
  return parts.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Convert inline Markdown (**bold**, *italic*, `code`) into safe HTML. */
function inlineMarkdownToHtml(line: string): string {
  let html = escapeHtml(line);
  // Inline code
  html = html.replace(
    /`([^`]+)`/g,
    '<code class="rounded bg-[var(--bg-surface)] px-1 py-0.5 font-mono text-[0.9em] text-[var(--accent-peach)]">$1</code>'
  );
  // Bold (**text**)
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic (*text*)
  html = html.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  return html;
}

/** Convert a Markdown prose block into clean HTML for live contentEditable rendering. */
export function proseMarkdownToHtml(markdown: string): string {
  if (!markdown) return '';
  const lines = markdown.split('\n');
  return lines
    .map((line) => {
      if (!line.trim()) return '<div><br></div>';
      const h1 = line.match(/^#\s+(.+)$/);
      if (h1) {
        return `<div data-md-heading="1" class="font-serif text-xl font-semibold text-[var(--ink-primary)]">${inlineMarkdownToHtml(h1[1])}</div>`;
      }
      const h2 = line.match(/^##\s+(.+)$/);
      if (h2) {
        return `<div data-md-heading="2" class="font-serif text-lg font-medium text-[var(--ink-primary)]">${inlineMarkdownToHtml(h2[1])}</div>`;
      }
      const h3 = line.match(/^###\s+(.+)$/);
      if (h3) {
        return `<div data-md-heading="3" class="font-serif text-base font-medium text-[var(--ink-primary)]">${inlineMarkdownToHtml(h3[1])}</div>`;
      }
      return `<div>${inlineMarkdownToHtml(line)}</div>`;
    })
    .join('');
}

function serializeInlineNodes(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return '';

  let inner = '';
  el.childNodes.forEach((child) => {
    inner += serializeInlineNodes(child);
  });

  if (tag === 'strong' || tag === 'b') {
    return inner ? `**${inner}**` : '';
  }
  if (tag === 'em' || tag === 'i') {
    return inner ? `*${inner}*` : '';
  }
  if (tag === 'code') {
    return inner ? `\`${inner}\`` : '';
  }
  if (tag === 'span') {
    const fw = el.style.fontWeight;
    const fs = el.style.fontStyle;
    let out = inner;
    if (fw === 'bold' || Number(fw) >= 600) out = out ? `**${out}**` : '';
    if (fs === 'italic') out = out ? `*${out}*` : '';
    return out;
  }
  return inner;
}

/** Convert contentEditable DOM inside a prose block back into clean Markdown. */
export function htmlElementToProseMarkdown(root: HTMLElement): string {
  const lines: string[] = [];

  const pushBlock = (el: HTMLElement) => {
    const heading = el.getAttribute('data-md-heading');
    const text = serializeInlineNodes(el);
    if (heading === '1') {
      lines.push(`# ${text}`);
    } else if (heading === '2') {
      lines.push(`## ${text}`);
    } else if (heading === '3') {
      lines.push(`### ${text}`);
    } else {
      lines.push(text);
    }
  };

  if (root.childNodes.length === 0) return '';

  let inlineAcc = '';
  const flushInline = () => {
    if (inlineAcc !== '') {
      lines.push(inlineAcc);
      inlineAcc = '';
    }
  };

  root.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      inlineAcc += (child.textContent ?? '').replace(/\u00a0/g, ' ');
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'div' || tag === 'p') {
        flushInline();
        pushBlock(el);
      } else if (tag === 'br') {
        flushInline();
        if (lines.length === 0) lines.push('');
      } else {
        inlineAcc += serializeInlineNodes(el);
      }
    }
  });
  flushInline();

  return lines.join('\n');
}
