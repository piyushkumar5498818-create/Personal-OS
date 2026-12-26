# Knowted — Complete Frontend Architecture & UI/UX Reference

**Total Frontend Codebase:** ~24,859 lines across `src/styles/`, `src/app/`, `src/components/`, `src/components/ui/`, and `src/lib/`.

---

## 1. Stack & Core Conventions
- **Framework:** Next.js 16.5 (App Router, Turbopack), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS v4 + CSS custom properties in [`src/styles/tokens.css`](file:///Users/piyushkumar/Task_manager/src/styles/tokens.css) and [`src/app/globals.css`](file:///Users/piyushkumar/Task_manager/src/app/globals.css)
- **Typography:** `Fraunces` (screen & note titles), `Manrope` (UI & body), `IBM Plex Mono` (timestamps, counts, shortcuts, code) loaded in [`src/app/layout.tsx`](file:///Users/piyushkumar/Task_manager/src/app/layout.tsx)
- **Icons:** `lucide-react`
- **Local-First State:** IndexedDB (`Dexie` / `src/lib/db/indexeddb.ts`) + `localStorage` for workspace settings and capture drafts (`knowted:capture-draft-v1`), synced via Supabase (`src/lib/db/use-local-first-sync.ts`)
- **Voice Dictation:** Reusable Web Speech API hook (`src/lib/speech/use-dictation.ts`) across Capture bar, mobile `(+)` sheet, Capture notes, Note Editor, and Today task creation
- **Testing & A11y:** Playwright + `@axe-core/playwright` (`tests/e2e/knowted.spec.ts`), WCAG 2.2 AA contrast verifier (`scripts/check-contrast.mjs`)

---

## 2. Design System & Tokens

| File | Lines | Purpose |
| :--- | ---: | :--- |
| [`src/styles/tokens.css`](file:///Users/piyushkumar/Task_manager/src/styles/tokens.css) | 228 | Single source of truth for **Evening** (dark default) and **Paper** (light) palettes, type scale (`12, 14, 16, 20, 28, 40px`), 4px spacing grid (`compact`, `comfortable`, `spacious`), radius (`--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 14px`), `--shadow-floating`, z-index layers (`--z-base` → `--z-tooltip`), motion tokens (`150ms`, `220ms`, `320ms`), and `prefers-reduced-motion` / `[data-reduced-motion="true"]` overrides. |
| [`src/app/globals.css`](file:///Users/piyushkumar/Task_manager/src/app/globals.css) | 333 | Tailwind v4 import, imports `tokens.css`, defines `:focus-visible` ring (`2px solid var(--focus)`), view-transition radial theme animation, and legacy theme overrides. |
| [`src/lib/settings/themes.ts`](file:///Users/piyushkumar/Task_manager/src/lib/settings/themes.ts) | 152 | 52 theme definitions (`Evening` & `Paper` synced to `tokens.css`, plus 50 VS Code/editorial themes for the Advanced disclosure). |
| [`src/lib/settings/use-workspace-settings.ts`](file:///Users/piyushkumar/Task_manager/src/lib/settings/use-workspace-settings.ts) | 471 | `useSyncExternalStore` hook persisting `WorkspaceSettings` (`theme` incl. `'system'`, `density`, `showLeftRail`, `leftRailWidth`, `shortcuts`, editor flags) and running radial theme transitions. |

---

## 3. App Routes & Shell Architecture

| File | Lines | Role |
| :--- | ---: | :--- |
| [`src/app/layout.tsx`](file:///Users/piyushkumar/Task_manager/src/app/layout.tsx) | 49 | Root HTML shell, Google Fonts (`Fraunces`, `Manrope`, `IBM Plex Mono`), viewport `cover` safe-area setup. |
| [`src/app/page.tsx`](file:///Users/piyushkumar/Task_manager/src/app/page.tsx) | 2221 | De-duplicated 2-pane desktop shell (Left Sidebar + Main Workspace), clean mobile header (title, count, sync icon, search icon), mobile 5-slot thumb bar (`Today \| Notes \| (+) \| Capture \| More`), mobile `Sheet` drawers with voice dictation & account/theme controls, keyboard shortcuts (`Cmd+K`, `N`, `T`, `C`, `/`, `Cmd+B` outside inputs, `Cmd+,`), and IndexedDB/Supabase sync orchestration. |
| [`src/app/login/page.tsx`](file:///Users/piyushkumar/Task_manager/src/app/login/page.tsx) | 247 | Standalone `/login` route with Email + Password (Sign in / Create account), Magic Link, Google OAuth, loading spinner, and success checkmark before routing to `/`. |

### Navigation Sections (`src/lib/items/constants.ts`, 200 lines)
- **Primary (`PRIMARY_NAV_SECTIONS`):**
  - `quick` → **Capture** (default landing screen)
  - `agenda` → **Today** (`Today | Upcoming` tabs)
  - `notes` → **Notes** (folder tree + unified live Markdown/code editor)
- **Secondary (`SECONDARY_NAV_SECTIONS`, under collapsible `Tools`):**
  - `git` → **Git Sandbox**
  - `git-inspector` → **Git Inspector**

---

## 4. Standardized UI Library (`src/components/ui/`)

| Component | File | Lines | Purpose |
| :--- | :--- | ---: | :--- |
| `Button`, `IconButton` | [`button.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/button.tsx) | 77 | `primary`, `secondary`, `ghost`, `danger` variants; `sm`, `md`, `lg` sizes; `IconButton` enforces `aria-label` + `title`. |
| `Kbd`, `useIsMac` | [`kbd.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/kbd.tsx) | 45 | Platform-aware shortcut chip (`⌘K` on macOS, `Ctrl K` elsewhere). |
| `StatusChip` | [`status-chip.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/status-chip.tsx) | 57 | Polite live-region sync indicator (`Local only`, `Synced`, `Syncing`, `Sync error`) + pending count. |
| `Skeleton`, `CaptureListSkeleton` | [`skeleton.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/skeleton.tsx) | 48 | Shimmer loading placeholders matching Capture layout (`role="status"`). |
| `EmptyState` | [`empty-state.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/empty-state.tsx) | 33 | Title, one sentence, and one primary CTA button. |
| `Avatar` | [`avatar.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/avatar.tsx) | 52 | Deterministic initials + color from a seed (zero network requests). |
| `Tabs` | [`tabs.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/tabs.tsx) | 78 | Accessible segmented control with `ArrowLeft` / `ArrowRight` / `Home` / `End` navigation. |
| `Dialog`, `Sheet` | [`dialog.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/dialog.tsx) | 173 | Focus trap, `Escape` to close, body scroll lock, returns focus to trigger on close. |
| `Popover` | [`menu.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/menu.tsx) | 74 | Trigger-anchored floating container with `Escape` + outside-click dismissal. |
| `Toast` | [`toast.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/toast.tsx) | 68 | Polite/assertive live-region toast with 5s auto-dismiss (paused on hover/focus) and Undo button. |
| `ListRow` | [`list-row.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/list-row.tsx) | 56 | Keyboard-navigable row (`Enter`/`Space` activate, `Delete`/`Backspace` delete) with focus-within + hover actions. |

---

## 5. Feature Components & Editor Engine (`src/components/`, `src/lib/`)

| Domain | File | Lines | Role |
| :--- | :--- | ---: | :--- |
| **Sidebar** | [`left-nav-rail.tsx`](file:///Users/piyushkumar/Task_manager/src/components/left-nav-rail.tsx) | 352 | Desktop sidebar: `Search ⌘K`, Primary nav, collapsible `Tools` (`Git Sandbox`, `Git Inspector`, `Export backup`), `Settings`, `Keyboard shortcuts`, and unified `Profile` / `Sync` card. |
| **Capture** | [`apple-notes-quick.tsx`](file:///Users/piyushkumar/Task_manager/src/components/apple-notes-quick.tsx) | 1411 | Default **Capture** screen: single-pane mobile list → pushed editor, persistent draft input (`knowted:capture-draft-v1`), mic dictation, inline prefix/time chips (`t:`, `s:`, `n:`, `tomorrow 5pm`), collapsible mobile Folders, and single-window `UnifiedNoteEditor`. |
| **Unified Editor** | [`unified-note-editor.tsx`](file:///Users/piyushkumar/Task_manager/src/components/unified-note-editor.tsx) | 532 | Single-window live Markdown + syntax-highlighted editable code block editor with visible ` ```lang ` fences, Run/Debug buttons, breakpoints, and double-click `"Add another code snippet here?"` popover. |
| **Live Prose** | [`live-prose-block.tsx`](file:///Users/piyushkumar/Task_manager/src/components/live-prose-block.tsx) | 130 | Real-time `contentEditable` prose block supporting `Cmd+B` (**bold**), `Cmd+I` (*italic*), headings, and double-click snippet insertion. |
| **Block Parser** | [`markdown-blocks.ts`](file:///Users/piyushkumar/Task_manager/src/lib/editor/markdown-blocks.ts) | 246 | Round-trip parser/serializer between Markdown (`**bold**`, `*italic*`, headings, ` ```lang ` fences) and structured `DocBlock[]` + live HTML. |
| **Voice Dictation** | [`use-dictation.ts`](file:///Users/piyushkumar/Task_manager/src/lib/speech/use-dictation.ts) | 191 | Shared Web Speech API hook with secure-context guard, live interim transcript, and error mapping. |
| **Today & Upcoming** | [`agenda-view.tsx`](file:///Users/piyushkumar/Task_manager/src/components/agenda-view.tsx) | 1955 | `Today \| Upcoming` tabs with mic dictation in task composer, collapsed Overdue, Due today, Google Calendar events, and Month/Week/Day/List draggable timeline. |
| **Notes Workspace** | [`notes-workspace.tsx`](file:///Users/piyushkumar/Task_manager/src/components/notes-workspace.tsx) | 1052 | 3-column Notes workspace (Folder tree, Note list, Editor) + lazy-loaded `TerminalPanel` drawer. |
| **Note Editor** | [`note-editor.tsx`](file:///Users/piyushkumar/Task_manager/src/components/note-editor.tsx) | 1154 | Unified `Live \| Raw` note editor with `Cmd+B`/`Cmd+I` toolbar, mic dictation, visible code fences, mobile `Ask AI` bottom sheet, Version History, and image paste. |
| **AI Panel** | [`copilot-panel.tsx`](file:///Users/piyushkumar/Task_manager/src/components/copilot-panel.tsx) | 425 | Scoped **Ask AI** (`Selection`, `Code block`, `Whole note`), privacy disclosure, LCS diff preview (`Apply` / `Discard`), and snapshot Undo. |
| **Code Blocks** | [`code-block-renderer.tsx`](file:///Users/piyushkumar/Task_manager/src/components/code-block-renderer.tsx) | 503 | Syntax-highlighted code block renderer with Run/Debug/Copy and HTML/CSS live preview. |
| **Terminal & GDB** | [`terminal-panel.tsx`](file:///Users/piyushkumar/Task_manager/src/components/terminal-panel.tsx) | 991 | Bottom terminal drawer with Output, GDB-style Debug call stack/locals, zsh, and Git Status tabs. |
| **Git Tools** | [`git-workspace.tsx`](file:///Users/piyushkumar/Task_manager/src/components/git-workspace.tsx) | 1298 | Lazy-loaded Git Sandbox (interactive practice repo + visual commit graph) and Git Inspector. |

---

## 6. Key UI/UX Mending Opportunities (Next Refactor Targets)

1. **Decompose Large Monolith Files:**
   - `src/app/page.tsx` (2221 lines) mixes shell layout, IndexedDB/Supabase CRUD, GCal sync, theme popover, and mobile sheets. Extracting `TopBar`, `ThemePopover`, and `useWorkspaceController` will make UI iteration faster.
2. **Finish Token Migration:**
   - Older components still reference legacy variable names (`--ink-primary`, `--ink-muted`, `--accent-sage`, `--border-hairline`) alongside the unified `--text`, `--text-muted`, `--accent`, `--border`, and `--radius-sm/md/lg` tokens.
3. **Checklist Live Toggle in Prose Blocks:**
   - Render `- [ ]` lines inside `LiveProseBlock` as clickable inline checkboxes while preserving Markdown round-tripping.

---

## 7. Verbatim Frontend & Gemini Source Code

### `src/lib/editor/markdown-blocks.ts`

```ts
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
```

### `src/components/live-prose-block.tsx`

```tsx
'use client';

import { useEffect, useRef } from 'react';
import {
  htmlElementToProseMarkdown,
  proseMarkdownToHtml,
} from '@/lib/editor/markdown-blocks';

interface LiveProseBlockProps {
  value: string;
  placeholder?: string;
  onChange: (nextMarkdown: string) => void;
  onDoubleClickInsert?: (coords: { x: number; y: number }) => void;
  onFocusBlock?: () => void;
  onSelectionText?: (text: string) => void;
  className?: string;
}

export function LiveProseBlock({
  value,
  placeholder = 'Write documentation, notes, or double-click to insert a code snippet…',
  onChange,
  onDoubleClickInsert,
  onFocusBlock,
  onSelectionText,
  className = '',
}: LiveProseBlockProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastSyncedRef = useRef<string>(value);
  const isComposingRef = useRef(false);

  // Sync external value changes (note switch, AI apply, dictation) without clobbering active typing
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastSyncedRef.current) return;
    lastSyncedRef.current = value;
    el.innerHTML = proseMarkdownToHtml(value);
  }, [value]);

  // Initial mount hydration
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = proseMarkdownToHtml(value);
    lastSyncedRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncFromDom() {
    const el = editorRef.current;
    if (!el) return;
    const md = htmlElementToProseMarkdown(el);
    lastSyncedRef.current = md;
    onChange(md);
  }

  function reportSelection() {
    if (!onSelectionText) return;
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || !el || sel.rangeCount === 0) {
      onSelectionText('');
      return;
    }
    if (el.contains(sel.anchorNode)) {
      onSelectionText(sel.toString());
    }
  }

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Note documentation editor"
      data-placeholder={placeholder}
      onFocus={() => onFocusBlock?.()}
      onInput={() => {
        if (!isComposingRef.current) {
          syncFromDom();
        }
      }}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onCompositionEnd={() => {
        isComposingRef.current = false;
        syncFromDom();
      }}
      onMouseUp={reportSelection}
      onKeyUp={reportSelection}
      onDoubleClick={(e) => {
        if (!onDoubleClickInsert) return;
        // Let word-selection happen on text if Shift is held; otherwise offer quick snippet insertion
        const sel = window.getSelection();
        const selected = sel?.toString().trim() ?? '';
        // If user double-clicked on empty area or whitespace (no word selected), show popup immediately;
        // if they double-clicked at the end of a line / empty line, also show popup.
        if (!selected || e.target === editorRef.current) {
          onDoubleClickInsert({ x: e.clientX, y: e.clientY });
        }
      }}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
          e.preventDefault();
          e.stopPropagation();
          document.execCommand('bold');
          syncFromDom();
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
          e.preventDefault();
          e.stopPropagation();
          document.execCommand('italic');
          syncFromDom();
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          document.execCommand('insertText', false, '  ');
          syncFromDom();
        }
      }}
      className={`min-h-[36px] w-full whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[var(--ink-primary)] focus:outline-none empty:before:pointer-events-none empty:before:text-[var(--ink-muted)] empty:before:content-[attr(data-placeholder)] [&_strong]:font-semibold [&_strong]:text-[var(--ink-primary)] [&_em]:italic ${className}`}
    />
  );
}
```

### `src/components/unified-note-editor.tsx`

```tsx
'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  Check,
  Code2,
  Copy,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { LiveProseBlock } from '@/components/live-prose-block';
import type { TerminalOutputPayload } from '@/components/terminal-panel';
import type { HtmlPreviewPayload } from '@/components/code-block-renderer';
import { apiUrl } from '@/lib/api/base-url';
import { safeRandomUUID } from '@/lib/db/indexeddb';
import { tokenizeCodeVerbatim, type TokenKind } from '@/lib/code/highlight';
import {
  parseMarkdownBlocks,
  serializeMarkdownBlocks,
  SNIPPET_LANGUAGES,
  type DocBlock,
} from '@/lib/editor/markdown-blocks';

const TOKEN_COLOR_CLASS: Record<TokenKind, string> = {
  plain: 'text-[var(--ink-primary)]',
  keyword: 'text-[var(--syn-keyword)]',
  type: 'text-[var(--syn-type)]',
  string: 'text-[var(--syn-string)]',
  number: 'text-[var(--syn-number)]',
  comment: 'text-[var(--syn-comment)] italic',
  func: 'text-[var(--syn-func)]',
};

interface EditableCodeCardProps {
  block: Extract<DocBlock, { kind: 'code' }>;
  showLineNumbers?: boolean;
  breakpoints?: Set<number>;
  onToggleBreakpoint?: (globalLine: number) => void;
  stdinText?: string;
  onChangeCode: (nextCode: string) => void;
  onChangeLanguage: (nextLang: string) => void;
  onDeleteBlock: () => void;
  onTerminalResult?: (payload: TerminalOutputPayload) => void;
  onOpenHtmlPreview?: (payload: HtmlPreviewPayload) => void;
  onSelectCode?: (text: string) => void;
}

function EditableCodeCard({
  block,
  showLineNumbers = true,
  breakpoints,
  onToggleBreakpoint,
  stdinText = '',
  onChangeCode,
  onChangeLanguage,
  onDeleteBlock,
  onTerminalResult,
  onOpenHtmlPreview,
  onSelectCode,
}: EditableCodeCardProps) {
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const langLower = block.language.toLowerCase();
  const isHtmlOrCss = langLower === 'html' || langLower === 'css';
  const isJs =
    langLower === 'js' || langLower === 'javascript' || langLower === 'ts';
  const isCompiledOrPython = ['c', 'cpp', 'c++', 'py', 'python'].includes(
    langLower
  );
  const isRunnable = isHtmlOrCss || isJs || isCompiledOrPython;
  const isDebuggable = ['c', 'cpp', 'c++', 'py', 'python'].includes(langLower);

  const lines = useMemo(() => block.code.split('\n'), [block.code]);
  const tokens = useMemo(
    () => tokenizeCodeVerbatim(block.code, block.language),
    [block.code, block.language]
  );

  async function handleRun(debug = false) {
    if (isHtmlOrCss) {
      const id = safeRandomUUID();
      const kind = langLower === 'html' ? 'html' : 'css';
      const srcDoc =
        kind === 'html'
          ? block.code
          : `<!doctype html><html><head><style>${block.code}</style></head><body><div class="preview">CSS Preview</div></body></html>`;
      onOpenHtmlPreview?.({
        title: `${kind.toUpperCase()} Preview`,
        srcDoc,
        kind,
      });
      void id;
      return;
    }

    if (isJs) {
      try {
        const logs: string[] = [];
        const origLog = console.log;
        console.log = (...args: unknown[]) => {
          logs.push(args.map((a) => String(a)).join(' '));
        };
        try {
          new Function(block.code)();
        } finally {
          console.log = origLog;
        }
        onTerminalResult?.({
          ok: true,
          exitCode: 0,
          stdout: logs.join('\n') || '(Executed with no console output)',
          stderr: '',
          language: 'js',
        });
      } catch (err) {
        onTerminalResult?.({
          ok: false,
          exitCode: 1,
          stdout: '',
          stderr: err instanceof Error ? err.message : 'Execution error',
          language: 'js',
        });
      }
      return;
    }

    if (!isCompiledOrPython) return;

    setRunning(true);
    try {
      const blockBreakpoints = breakpoints
        ? Array.from(breakpoints)
            .map((b) => b - block.startLine + 1)
            .filter((b) => b >= 1 && b <= lines.length)
        : [];

      const res = await fetch(apiUrl('/api/code/run'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: langLower,
          code: block.code,
          stdin: stdinText,
          debug,
          breakpoints: blockBreakpoints,
        }),
      });
      const data = (await res.json()) as TerminalOutputPayload;
      onTerminalResult?.(data);
    } catch {
      onTerminalResult?.({
        ok: false,
        exitCode: 1,
        stdout: '',
        stderr: 'Could not reach code runner.',
        language: langLower,
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="my-2 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      {/* Visible Fence Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3 py-1.5">
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink-muted)]">
          <span className="text-[var(--accent-peach)]">```</span>
          <select
            aria-label="Code block language"
            value={block.language}
            onChange={(e) => onChangeLanguage(e.target.value)}
            className="rounded border border-transparent bg-transparent py-0.5 font-mono text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-hairline)] focus:border-[var(--accent)] focus:outline-none"
          >
            {SNIPPET_LANGUAGES.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
              >
                {opt.value}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          {isRunnable ? (
            <button
              type="button"
              disabled={running}
              onClick={() => void handleRun(false)}
              className="inline-flex h-6 items-center gap-1 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-2 font-mono text-[10px] font-medium text-[var(--accent)] hover:bg-[var(--accent)]/25 disabled:opacity-50"
            >
              {running ? (
                <RefreshCw className="h-3 w-3 animate-spin" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              <span>{isHtmlOrCss ? 'Preview' : 'Run'}</span>
            </button>
          ) : null}
          {isDebuggable && onTerminalResult ? (
            <button
              type="button"
              disabled={running}
              onClick={() => void handleRun(true)}
              className="inline-flex h-6 items-center gap-1 rounded border border-[var(--accent-peach)]/40 bg-[var(--accent-peach)]/15 px-2 font-mono text-[10px] font-medium text-[var(--accent-peach)] hover:bg-[var(--accent-peach)]/25 disabled:opacity-50"
            >
              <Bug className="h-3 w-3" />
              <span>Debug</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(block.code);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              } catch {
                // ignore
              }
            }}
            title="Copy snippet"
            aria-label="Copy snippet"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
          >
            {copied ? (
              <Check className="h-3 w-3 text-[var(--accent)]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            onClick={onDeleteBlock}
            title="Remove code block"
            aria-label="Remove code block"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent-terracotta)]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Editable Syntax-Highlighted Code Surface */}
      <div className="relative flex overflow-x-auto bg-[var(--bg-surface)]/40">
        {showLineNumbers ? (
          <div className="w-10 shrink-0 select-none border-r border-[var(--border-hairline)] bg-[var(--bg-canvas)]/30 py-3 pr-2 text-right font-mono text-[12px] leading-[1.6] text-[var(--ink-muted)]">
            {lines.map((_, idx) => {
              const globalLine = block.startLine + idx;
              const hasBp = breakpoints?.has(globalLine) ?? false;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onToggleBreakpoint?.(globalLine)}
                  title={
                    hasBp
                      ? `Remove breakpoint (line ${idx + 1})`
                      : `Add breakpoint (line ${idx + 1})`
                  }
                  className="flex w-full items-center justify-end gap-1 hover:text-[var(--ink-primary)]"
                >
                  {hasBp ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-terracotta)]" />
                  ) : null}
                  <span>{idx + 1}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="relative min-w-0 flex-1">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none m-0 overflow-hidden whitespace-pre-wrap break-words p-3 font-mono text-[13px] leading-[1.6]"
          >
            {tokens.length === 0
              ? ' '
              : tokens.map((seg, segIdx) => (
                  <span key={segIdx} className={TOKEN_COLOR_CLASS[seg.kind]}>
                    {seg.text}
                  </span>
                ))}
          </pre>

          <textarea
            ref={textareaRef}
            value={block.code}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            rows={Math.max(3, lines.length)}
            onChange={(e) => onChangeCode(e.target.value)}
            onSelect={(e) => {
              if (!onSelectCode) return;
              const { selectionStart, selectionEnd, value } = e.currentTarget;
              onSelectCode(
                selectionEnd > selectionStart
                  ? value.slice(selectionStart, selectionEnd)
                  : ''
              );
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                const next =
                  block.code.slice(0, start) + '  ' + block.code.slice(end);
                onChangeCode(next);
                requestAnimationFrame(() => {
                  el.setSelectionRange(start + 2, start + 2);
                });
              }
            }}
            className="absolute inset-0 h-full w-full resize-none overflow-hidden bg-transparent p-3 font-mono text-[13px] leading-[1.6] text-transparent caret-[var(--ink-primary)] selection:bg-[var(--accent)]/25 focus:outline-none"
          />
        </div>
      </div>

      {/* Closing Fence Indicator */}
      <div className="border-t border-[var(--border-hairline)]/60 bg-[var(--bg-canvas)]/40 px-3 py-0.5 font-mono text-[10px] text-[var(--ink-muted)]">
        <span className="text-[var(--accent-peach)]">```</span>
      </div>
    </div>
  );
}

interface UnifiedNoteEditorProps {
  body: string;
  onChangeBody: (nextBody: string) => void;
  showLineNumbers?: boolean;
  breakpoints?: Set<number>;
  onToggleBreakpoint?: (globalLine: number) => void;
  stdinText?: string;
  onTerminalResult?: (payload: TerminalOutputPayload) => void;
  onOpenHtmlPreview?: (payload: HtmlPreviewPayload) => void;
  onSelectionChange?: (selectedText: string) => void;
  placeholder?: string;
}

export function UnifiedNoteEditor({
  body,
  onChangeBody,
  showLineNumbers = true,
  breakpoints,
  onToggleBreakpoint,
  stdinText = '',
  onTerminalResult,
  onOpenHtmlPreview,
  onSelectionChange,
  placeholder,
}: UnifiedNoteEditorProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(body), [body]);
  const [insertPopup, setInsertPopup] = useState<{
    x: number;
    y: number;
    afterIndex: number;
  } | null>(null);

  useEffect(() => {
    if (!insertPopup) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setInsertPopup(null);
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [insertPopup]);

  function updateBlock(index: number, nextBlock: DocBlock) {
    const next = blocks.map((b, idx) => (idx === index ? nextBlock : b));
    onChangeBody(serializeMarkdownBlocks(next));
  }

  function removeBlock(index: number) {
    const next = blocks.filter((_, idx) => idx !== index);
    onChangeBody(serializeMarkdownBlocks(next));
  }

  function insertCodeSnippetAt(afterIndex: number, language: string) {
    const nextBlocks = [...blocks];
    nextBlocks.splice(afterIndex + 1, 0, {
      id: `code-new-${afterIndex + 1}`,
      kind: 'code',
      language,
      code: '',
      startLine: 1,
    });
    onChangeBody(serializeMarkdownBlocks(nextBlocks));
    setInsertPopup(null);
  }

  return (
    <div
      className="relative min-h-full flex-1 px-4 py-4 md:px-6"
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget) {
          setInsertPopup({
            x: e.clientX,
            y: e.clientY,
            afterIndex: blocks.length - 1,
          });
        }
      }}
    >
      <div className="mx-auto max-w-3xl space-y-2">
        {blocks.map((block, index) => (
          <Fragment key={`${block.kind}-${index}`}>
            {block.kind === 'prose' ? (
              <LiveProseBlock
                value={block.content}
                placeholder={
                  index === 0
                    ? placeholder ??
                      'Write documentation or notes (Cmd+B bold, Cmd+I italic)… double-click to add a code snippet'
                    : 'Continue writing or double-click to add another code snippet…'
                }
                onChange={(nextMarkdown) =>
                  updateBlock(index, { ...block, content: nextMarkdown })
                }
                onDoubleClickInsert={(coords) =>
                  setInsertPopup({
                    x: coords.x,
                    y: coords.y,
                    afterIndex: index,
                  })
                }
                onSelectionText={onSelectionChange}
              />
            ) : (
              <EditableCodeCard
                block={block}
                showLineNumbers={showLineNumbers}
                breakpoints={breakpoints}
                onToggleBreakpoint={onToggleBreakpoint}
                stdinText={stdinText}
                onChangeCode={(nextCode) =>
                  updateBlock(index, { ...block, code: nextCode })
                }
                onChangeLanguage={(nextLang) =>
                  updateBlock(index, { ...block, language: nextLang })
                }
                onDeleteBlock={() => removeBlock(index)}
                onTerminalResult={onTerminalResult}
                onOpenHtmlPreview={onOpenHtmlPreview}
                onSelectCode={onSelectionChange}
              />
            )}
          </Fragment>
        ))}

        <button
          type="button"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setInsertPopup({
              x: rect.left,
              y: rect.top,
              afterIndex: blocks.length - 1,
            });
          }}
          className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-dashed border-[var(--border-hairline)] px-2.5 py-1 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink-primary)]"
        >
          <Plus className="h-3 w-3" />
          <span>Add code snippet</span>
        </button>
      </div>

      {/* Double-click "Insert another code snippet here?" Popover */}
      {insertPopup ? (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setInsertPopup(null)}
        >
          <div
            role="dialog"
            aria-label="Insert code snippet"
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${Math.min(Math.max(12, insertPopup.x - 20), typeof window !== 'undefined' ? window.innerWidth - 290 : insertPopup.x)}px`,
              top: `${Math.min(Math.max(12, insertPopup.y + 8), typeof window !== 'undefined' ? window.innerHeight - 170 : insertPopup.y)}px`,
              boxShadow: 'var(--shadow-floating)',
            }}
            className="kt-menu-enter fixed w-72 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-canvas)] p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--ink-primary)]">
                <Code2 className="h-3.5 w-3.5 text-[var(--accent-peach)]" />
                <span>Add another code snippet here?</span>
              </div>
              <button
                type="button"
                onClick={() => setInsertPopup(null)}
                aria-label="Close snippet prompt"
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
              {SNIPPET_LANGUAGES.map((lang) => (
                <button
                  key={lang.value}
                  type="button"
                  onClick={() =>
                    insertCodeSnippetAt(insertPopup.afterIndex, lang.value)
                  }
                  className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1.5 text-center text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)]/15"
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
```

### `src/lib/speech/use-dictation.ts`

```ts
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseDictationOptions {
  onFinalText: (text: string) => void;
  lang?: string;
}

export function useDictation({ onFinalText, lang }: UseDictationOptions) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onFinalRef = useRef(onFinalText);

  useEffect(() => {
    onFinalRef.current = onFinalText;
  }, [onFinalText]);

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      recognitionRef.current = null;
      try {
        rec.stop();
      } catch {
        // ignore if already stopped
      }
    }
    setListening(false);
    setInterimText('');
  }, []);

  const start = useCallback(() => {
    setError(null);

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError('Dictation requires HTTPS or localhost.');
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Dictation is not supported in this browser.');
      return;
    }

    if (recognitionRef.current) {
      stop();
      return;
    }

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang =
      lang ??
      (typeof navigator !== 'undefined' ? navigator.language : 'en-US') ??
      'en-US';

    rec.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += transcript;
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim.trim());
      const cleaned = finalChunk.trim();
      if (cleaned) {
        onFinalRef.current(cleaned);
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'aborted') return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone permission denied.');
      } else if (event.error === 'no-speech') {
        setError('No speech detected.');
      } else if (event.error === 'network') {
        setError('Speech service unavailable.');
      } else {
        setError(`Dictation error: ${event.error}`);
      }
      setListening(false);
      setInterimText('');
      recognitionRef.current = null;
    };

    rec.onend = () => {
      setListening(false);
      setInterimText('');
      recognitionRef.current = null;
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setError('Could not start microphone.');
    }
  }, [lang, stop]);

  const toggle = useCallback(() => {
    if (listening) {
      stop();
    } else {
      start();
    }
  }, [listening, start, stop]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    supported,
    listening,
    interimText,
    error,
    start,
    stop,
    toggle,
  };
}
```

### `src/components/left-nav-rail.tsx`

```tsx
'use client';

import { memo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  FolderGit2,
  GitBranch,
  GripVertical,
  PanelLeftClose,
  Pin,
  Search,
  SlidersHorizontal,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  PRIMARY_NAV_SECTIONS,
  SECONDARY_NAV_SECTIONS,
  type NavSection,
} from '@/lib/items/constants';
import { Kbd, Avatar } from '@/components/ui';
import type { UserProfile } from '@/components/profile-dialog';

interface LeftNavRailProps {
  activeSection: NavSection;
  counts: Record<NavSection, number>;
  pinned: boolean;
  hovered: boolean;
  width: number;
  dragging: boolean;
  onSelectSection: (section: NavSection) => void;
  onTogglePin: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onDragStartPane?: () => void;
  paletteKey?: string;
  onOpenPalette?: () => void;
  onOpenSettings?: () => void;
  onExportBackup?: () => void;
  profile?: UserProfile | null;
  onOpenProfile?: () => void;
  syncLabel?: string;
  syncState?: 'local' | 'syncing' | 'synced' | 'error';
  onOpenSync?: () => void;
}

function SectionIcon({ section }: { section: NavSection }) {
  const cls = 'h-4 w-4 shrink-0 stroke-[1.5]';
  switch (section) {
    case 'quick':
      return <Zap className={cls} />;
    case 'notes':
      return <FileText className={cls} />;
    case 'git':
      return <GitBranch className={cls} />;
    case 'git-inspector':
      return <FolderGit2 className={cls} />;
    case 'agenda':
      return <Calendar className={cls} />;
  }
}

export const LeftNavRail = memo(function LeftNavRail({
  activeSection,
  counts,
  pinned,
  hovered,
  width,
  dragging,
  onSelectSection,
  onTogglePin,
  onMouseEnter,
  onMouseLeave,
  onDragStartPane,
  paletteKey = 'k',
  onOpenPalette,
  onOpenSettings,
  onExportBackup,
  profile,
  onOpenProfile,
  syncLabel = 'Local only',
  syncState = 'local',
  onOpenSync,
}: LeftNavRailProps) {
  const isFloating = !pinned;
  const isVisible = pinned || hovered;
  const [toolsOpen, setToolsOpen] = useState(
    activeSection === 'git' || activeSection === 'git-inspector'
  );

  return (
    <aside
      aria-label="Primary navigation"
      aria-hidden={!isVisible}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ width: isVisible ? `${width}px` : '0px' }}
      className={`${
        isFloating
          ? 'fixed top-0 bottom-0 left-0 z-40 will-change-[transform,opacity]'
          : 'relative shrink-0'
      } hidden overflow-hidden bg-[var(--bg-surface)] md:flex md:flex-col ${
        isVisible
          ? 'border-r border-[var(--border-hairline)] opacity-100 translate-x-0'
          : 'pointer-events-none border-r-0 opacity-0 -translate-x-4'
      } ${
        dragging
          ? 'transition-none'
          : 'transition-[width,transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      }`}
    >
      <div
        style={{ width: `${width}px` }}
        className="flex min-h-0 flex-1 flex-col justify-between"
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div
            draggable={Boolean(onDragStartPane)}
            onDragStart={() => onDragStartPane?.()}
            title="Drag to rearrange sidebar position"
            className="mb-3 flex cursor-grab items-center justify-between gap-2 px-1 active:cursor-grabbing"
          >
            <div className="flex items-center gap-2">
              <GripVertical className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--ink-muted)] opacity-50" />
              <img
                src="/icon-192.png"
                alt="Knowted logo"
                className="h-5 w-5 shrink-0 rounded-md border border-[var(--border-hairline)] object-cover"
              />
              <span className="font-serif text-base font-medium tracking-tight text-[var(--ink-primary)]">
                Knowted
              </span>
            </div>
            <button
              type="button"
              onClick={onTogglePin}
              title={pinned ? 'Collapse sidebar (Cmd+B)' : 'Pin sidebar open'}
              aria-label={pinned ? 'Collapse sidebar' : 'Pin sidebar open'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              {pinned ? (
                <PanelLeftClose className="h-3.5 w-3.5 stroke-[1.5]" />
              ) : (
                <Pin className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
              )}
            </button>
          </div>

          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onOpenPalette?.()}
            className="mb-3 flex h-8 w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Search</span>
            </span>
            <Kbd shortcut={paletteKey} mod />
          </button>

          <nav aria-label="Primary sections" className="space-y-1">
            {PRIMARY_NAV_SECTIONS.map((entry) => {
              const isActive = activeSection === entry.section;
              const count = counts[entry.section];

              return (
                <button
                  key={entry.section}
                  type="button"
                  tabIndex={isVisible ? 0 : -1}
                  onClick={() => onSelectSection(entry.section)}
                  className={`flex min-h-[34px] w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                    isActive
                      ? 'border-[var(--border-hairline)] border-l-2 border-l-[var(--accent)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={isActive ? 'text-[var(--accent)]' : ''}>
                      <SectionIcon section={entry.section} />
                    </span>
                    <span>{entry.label}</span>
                  </span>
                  {count > 0 ? (
                    <span
                      className={`font-mono text-[11px] ${
                        isActive
                          ? 'text-[var(--ink-primary)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--border-hairline)] p-3">
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => setToolsOpen((prev) => !prev)}
            aria-expanded={toolsOpen}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Tools</span>
            </span>
            {toolsOpen ? (
              <ChevronDown className="h-3.5 w-3.5 stroke-[1.5]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 stroke-[1.5]" />
            )}
          </button>

          {toolsOpen ? (
            <div className="mt-1 space-y-0.5 pl-1">
              {SECONDARY_NAV_SECTIONS.map((entry) => {
                const isActive = activeSection === entry.section;
                return (
                  <button
                    key={entry.section}
                    type="button"
                    tabIndex={isVisible ? 0 : -1}
                    onClick={() => onSelectSection(entry.section)}
                    className={`flex min-h-[32px] w-full items-center justify-between rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <SectionIcon section={entry.section} />
                      <span>{entry.label}</span>
                    </span>
                    {counts[entry.section] > 0 ? (
                      <span className="font-mono text-[10px]">
                        {counts[entry.section]}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              {onExportBackup ? (
                <button
                  type="button"
                  tabIndex={isVisible ? 0 : -1}
                  onClick={onExportBackup}
                  className="flex min-h-[32px] w-full items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
                >
                  <Download className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Export backup</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {onOpenSettings ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenSettings}
              className="mt-0.5 flex min-h-[32px] w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Settings</span>
              </span>
              <kbd className="font-mono text-[10px]">⌘,</kbd>
            </button>
          ) : null}

          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onOpenPalette?.()}
            className="mt-1 flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1 text-left font-mono text-[11px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text)]"
          >
            <span>Keyboard shortcuts</span>
            <Kbd shortcut={paletteKey} mod />
          </button>

          {profile && onOpenProfile ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenProfile}
              className="mt-2 flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] p-2 text-left transition-colors hover:border-[var(--accent)]"
            >
              <Avatar
                seed={profile.avatar_seed}
                label={profile.display_name || profile.handle}
                size={28}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-[var(--text)]">
                  {profile.display_name || profile.handle}
                </p>
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                  <span className="truncate">@{profile.handle}</span>
                  <span
                    className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                      syncState === 'synced'
                        ? 'bg-[var(--accent)]'
                        : syncState === 'syncing'
                          ? 'bg-[var(--warning)]'
                          : syncState === 'error'
                            ? 'bg-[var(--danger)]'
                            : 'bg-[var(--ink-muted)]'
                    }`}
                  />
                </div>
              </div>
            </button>
          ) : onOpenSync ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenSync}
              className="mt-2 flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 py-2 font-mono text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
            >
              <span className="flex items-center gap-2">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    syncState === 'synced'
                      ? 'bg-[var(--accent)]'
                      : syncState === 'syncing'
                        ? 'bg-[var(--warning)]'
                        : syncState === 'error'
                          ? 'bg-[var(--danger)]'
                          : 'bg-[var(--ink-muted)]'
                  }`}
                />
                <span>{syncLabel}</span>
              </span>
              <span className="text-[10px] text-[var(--accent)]">Sync</span>
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
});
```

### `src/components/note-editor.tsx`

```tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  Bold,
  Code2,
  FileCode2,
  Folder as FolderIcon,
  History,
  Italic,
  Mic,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { AiTargetScope } from '@/components/copilot-panel';
import { Button, Dialog, Toast } from '@/components/ui';
import { UnifiedNoteEditor } from '@/components/unified-note-editor';
import { extractCodeBlockAtCursor } from '@/lib/ai/line-diff';
import { detectNoteLanguage } from '@/lib/analytics/workspace-stats';
import { useDictation } from '@/lib/speech/use-dictation';

const CopilotPanel = dynamic(
  () => import('@/components/copilot-panel').then((m) => m.CopilotPanel),
  { ssr: false }
);
import {
  detectRawCodeLanguage,
  type HtmlPreviewPayload,
} from '@/components/code-block-renderer';
import { CustomSelect } from '@/components/custom-select';
import { NoteAttachmentsStrip } from '@/components/note-attachments';
import type { TerminalOutputPayload } from '@/components/terminal-panel';
import { apiUrl } from '@/lib/api/base-url';
import {
  deleteNoteAttachment,
  savePastedImageLocally,
} from '@/lib/attachments/image-sync';
import type { CodeDiagnostic } from '@/lib/code/diagnostics';
import {
  listNoteSnapshots,
  saveNoteSnapshot,
  type NoteSnapshot,
} from '@/lib/db/note-history';
import { formatTimestamp } from '@/lib/items/constants';
import { getFolderOptions } from '@/lib/items/folders';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import type { Folder, Item } from '@/lib/types/item';

const AUTOCOMPLETE_WORDS = [
  '#include <iostream>',
  '#include <vector>',
  '#include <algorithm>',
  'using namespace std;',
  'int main()',
  'std::vector',
  'std::cout',
  'std::cin',
  'return 0;',
  'def ',
  'print(',
  'import ',
  'for ',
  'while ',
  'if ',
  'else ',
  'function ',
  'const ',
  'console.log(',
];

type EditorPaneMode = 'live' | 'raw';

interface NoteEditorProps {
  note: Item;
  userId: string | null;
  folders: Folder[];
  stdinText: string;
  onUpdate: (
    id: string,
    patch: Partial<Pick<Item, 'title' | 'body' | 'folder_id' | 'attachments'>>
  ) => void;
  onDelete: (note: Item) => void;
  onBackMobile?: () => void;
  onTerminalStart?: () => void;
  onTerminalResult?: (res: TerminalOutputPayload) => void;
  onToggleTerminal?: () => void;
  onOpenHtmlPreview?: (preview: HtmlPreviewPayload) => void;
  autoSave?: boolean;
  showLineNumbers?: boolean;
  wordWrap?: boolean;
  tabSize?: 2 | 4;
  enableAutocomplete?: boolean;
}

export function NoteEditor({
  note,
  userId,
  folders,
  stdinText,
  onUpdate,
  onDelete,
  onBackMobile,
  onTerminalStart,
  onTerminalResult,
  onToggleTerminal,
  onOpenHtmlPreview,
  autoSave = true,
  showLineNumbers = true,
  wordWrap = true,
  tabSize = 2,
  enableAutocomplete = true,
}: NoteEditorProps) {
  const [paneMode, setPaneMode] = useState<EditorPaneMode>('live');
  const [codeLang, setCodeLang] = useState('cpp');
  const [pastingImage, setPastingImage] = useState(false);
  const [manualDraft, setManualDraft] = useState<{
    baseBody: string;
    value: string;
  } | null>(null);
  const [liveSelectedText, setLiveSelectedText] = useState('');
  const [activeLine, setActiveLine] = useState(1);
  const [breakpoints, setBreakpoints] = useState<Set<number>>(new Set());
  const [diagnostics, setDiagnostics] = useState<CodeDiagnostic[]>([]);
  const [acSuggestions, setAcSuggestions] = useState<string[]>([]);
  const [acPrefixLen, setAcPrefixLen] = useState(0);
  const [acIndex, setAcIndex] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<NoteSnapshot[]>(() =>
    listNoteSnapshots(note.id)
  );
  const historyPresence = useAnimatedPresence(historyOpen, 260);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiWidth, setAiWidth] = useState(360);
  const [aiScope, setAiScope] = useState<AiTargetScope>('whole-note');
  const [selectionRange, setSelectionRange] = useState<{
    start: number;
    end: number;
  }>({ start: 0, end: 0 });
  const [aiUndoBody, setAiUndoBody] = useState<string | null>(null);
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [snippetLang, setSnippetLang] = useState('cpp');
  const [snippetCode, setSnippetCode] = useState('');
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const squiggleRef = useRef<HTMLDivElement>(null);

  const hasPendingManualEdit =
    !autoSave &&
    manualDraft !== null &&
    manualDraft.baseBody === note.body &&
    manualDraft.value !== note.body;
  const displayedBody = hasPendingManualEdit ? manualDraft.value : note.body;
  const isDirty = hasPendingManualEdit;

  const editorText = displayedBody;
  const displayedBodyRef = useRef(displayedBody);
  useEffect(() => {
    displayedBodyRef.current = displayedBody;
  }, [displayedBody]);

  const lineCount = useMemo(
    () => Math.max(1, editorText.split('\n').length),
    [editorText]
  );

  function commitBody(nextVisibleBody: string) {
    if (autoSave) {
      setManualDraft(null);
      onUpdate(note.id, { body: nextVisibleBody });
    } else {
      setManualDraft({ baseBody: note.body, value: nextVisibleBody });
    }
  }

  const noteDictation = useDictation({
    onFinalText: (spoken) => {
      const current = displayedBodyRef.current;
      const next = current.trim() ? `${current.trimEnd()} ${spoken}` : spoken;
      commitBody(next);
    },
  });

  function saveManualDraft() {
    if (hasPendingManualEdit && manualDraft) {
      onUpdate(note.id, { body: manualDraft.value });
      setSnapshots(saveNoteSnapshot(note.id, note.title, manualDraft.value));
      setManualDraft(null);
    }
  }

  useEffect(() => {
    function handleOpenAskAi() {
      setAiOpen(true);
    }
    window.addEventListener('knowted:open-ask-ai', handleOpenAskAi);
    return () =>
      window.removeEventListener('knowted:open-ask-ai', handleOpenAskAi);
  }, []);

  const hasSelection =
    paneMode === 'live'
      ? liveSelectedText.trim().length > 0
      : selectionRange.end > selectionRange.start;
  const codeBlockAtCursor = useMemo(
    () => extractCodeBlockAtCursor(editorText, selectionRange.start),
    [editorText, selectionRange.start]
  );

  const effectiveScope: AiTargetScope =
    aiScope === 'selection' && hasSelection
      ? 'selection'
      : aiScope === 'code-block' && codeBlockAtCursor
        ? 'code-block'
        : hasSelection && aiScope === 'whole-note'
          ? 'whole-note'
          : aiScope === 'selection' && !hasSelection
            ? codeBlockAtCursor
              ? 'code-block'
              : 'whole-note'
            : aiScope === 'code-block' && !codeBlockAtCursor
              ? 'whole-note'
              : 'whole-note';

  const aiTargetText = useMemo(() => {
    if (effectiveScope === 'selection' && hasSelection) {
      return paneMode === 'live'
        ? liveSelectedText
        : editorText.slice(selectionRange.start, selectionRange.end);
    }
    if (effectiveScope === 'code-block' && codeBlockAtCursor) {
      return codeBlockAtCursor.text;
    }
    return editorText;
  }, [
    effectiveScope,
    hasSelection,
    paneMode,
    liveSelectedText,
    editorText,
    selectionRange.start,
    selectionRange.end,
    codeBlockAtCursor,
  ]);

  const noteLangLabel = useMemo(() => {
    if (effectiveScope === 'code-block' && codeBlockAtCursor) {
      return codeBlockAtCursor.language;
    }
    return detectNoteLanguage(note).key;
  }, [effectiveScope, codeBlockAtCursor, note]);

  function openAskAiPanel() {
    const ta = textareaRef.current;
    const start = ta?.selectionStart ?? selectionRange.start;
    const end = ta?.selectionEnd ?? selectionRange.end;
    setSelectionRange({ start, end });
    if (end > start) {
      setAiScope('selection');
    } else if (extractCodeBlockAtCursor(editorText, start)) {
      setAiScope('code-block');
    } else {
      setAiScope('whole-note');
    }
    setAiOpen((prev) => !prev);
  }

  function handleApplyAiProposed(proposed: string) {
    const prevStoredBody = displayedBody;
    const prevVisible = editorText;
    setSnapshots(saveNoteSnapshot(note.id, note.title, prevStoredBody));

    let nextVisible = proposed;
    if (effectiveScope === 'selection' && hasSelection) {
      nextVisible =
        prevVisible.slice(0, selectionRange.start) +
        proposed +
        prevVisible.slice(selectionRange.end);
    } else if (effectiveScope === 'code-block' && codeBlockAtCursor) {
      nextVisible =
        prevVisible.slice(0, codeBlockAtCursor.start) +
        proposed +
        prevVisible.slice(codeBlockAtCursor.end);
    }

    const nextStored = nextVisible;
    setManualDraft(null);
    onUpdate(note.id, { body: nextStored });
    setAiUndoBody(prevStoredBody);
  }

  function handleAiResizeDrag(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = aiWidth;
    function onMove(ev: PointerEvent) {
      const next = Math.max(260, Math.min(520, startWidth + (startX - ev.clientX)));
      setAiWidth(next);
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  // Debounced syntax diagnostics for red squiggly underlines
  useEffect(() => {
    let lang = '';
    let code = '';
    let startLineOffset = 1;

    const match = displayedBody.match(/^```([^\n]*)\r?\n([\s\S]*?)^```/m);
    if (match && match[2]?.trim()) {
      lang = (match[1] ?? '').trim();
      code = match[2];
      startLineOffset =
        displayedBody.slice(0, match.index ?? 0).split('\n').length + 1;
    } else {
      const rawDetected = detectRawCodeLanguage(displayedBody, note.title);
      if (rawDetected && displayedBody.trim()) {
        lang = rawDetected;
        code = displayedBody;
        startLineOffset = 1;
      }
    }

    if (!code.trim() || !lang) {
      const clearTimer = window.setTimeout(() => setDiagnostics([]), 0);
      return () => window.clearTimeout(clearTimer);
    }

    const timer = window.setTimeout(() => {
      void fetch(apiUrl('/api/code/check'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang, code }),
      })
        .then((r) => r.json())
        .then((data: { diagnostics?: CodeDiagnostic[] }) => {
          const mapped = (data.diagnostics ?? []).map((d) => ({
            ...d,
            line: d.line ? d.line + startLineOffset - 1 : undefined,
          }));
          setDiagnostics(mapped);
        })
        .catch(() => {
          // ignore background check errors
        });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [displayedBody, note.title]);

  const diagByLine = useMemo(() => {
    const map = new Map<number, CodeDiagnostic>();
    for (const d of diagnostics) {
      if (d.line && !map.has(d.line)) {
        map.set(d.line, d);
      }
    }
    return map;
  }, [diagnostics]);

  function refreshAutocomplete(el: HTMLTextAreaElement, text: string) {
    if (!enableAutocomplete) {
      setAcSuggestions([]);
      return;
    }
    const pos = el.selectionStart ?? 0;
    const before = text.slice(0, pos);
    const wordMatch = before.match(/([#a-zA-Z_][a-zA-Z0-9_:<>.]{1,})$/);
    if (!wordMatch) {
      setAcSuggestions([]);
      return;
    }
    const prefix = wordMatch[1];
    const lower = prefix.toLowerCase();
    const docTokens = Array.from(
      new Set(text.match(/\b[a-zA-Z_][a-zA-Z0-9_]{2,}\b/g) ?? [])
    );
    const pool = Array.from(new Set([...AUTOCOMPLETE_WORDS, ...docTokens]));
    const matches = pool
      .filter(
        (cand) =>
          cand.toLowerCase().startsWith(lower) &&
          cand.toLowerCase() !== lower
      )
      .slice(0, 6);

    setAcPrefixLen(prefix.length);
    setAcIndex(0);
    setAcSuggestions(matches);
  }

  function applyAutocomplete(suggestion: string) {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart ?? 0;
    const start = Math.max(0, pos - acPrefixLen);
    const nextVisible =
      editorText.slice(0, start) + suggestion + editorText.slice(pos);
    commitBody(nextVisible);
    setAcSuggestions([]);
    const nextPos = start + suggestion.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
      updateCursorLine(el);
    });
  }

  function updateCursorLine(el: HTMLTextAreaElement) {
    const pos = el.selectionStart ?? 0;
    const lineNum = el.value.slice(0, pos).split('\n').length;
    setActiveLine(lineNum);
  }

  const folderOptions = useMemo(
    () => getFolderOptions(folders, 'notes'),
    [folders]
  );

  async function handlePaste(e: React.ClipboardEvent<HTMLElement>) {
    const clipItems = Array.from(e.clipboardData?.items ?? []);
    const imageItem = clipItems.find((ci) => ci.type.startsWith('image/'));
    if (!imageItem) return;

    const file = imageItem.getAsFile();
    if (!file) return;

    e.preventDefault();
    setPastingImage(true);
    try {
      const attachment = await savePastedImageLocally(note.id, file, userId);
      const nextAttachments = [...(note.attachments ?? []), attachment];
      onUpdate(note.id, { attachments: nextAttachments });
    } finally {
      setPastingImage(false);
    }
  }

  async function handleRemoveAttachment(attachmentId: string) {
    const remaining = await deleteNoteAttachment(note, attachmentId);
    onUpdate(note.id, { attachments: remaining });
  }

  function openCodeSnippetModal() {
    const el = textareaRef.current;
    const selected = el
      ? editorText.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0)
      : '';
    setSnippetLang(codeLang);
    setSnippetCode(selected);
    setSnippetOpen(true);
  }

  function handleInsertSnippet(e: React.FormEvent) {
    e.preventDefault();
    const cleanCode = snippetCode.replace(/\r?\n$/, '');
    if (!cleanCode.trim()) return;
    const fenced = `\`\`\`${snippetLang}\n${cleanCode}\n\`\`\``;

    if (!displayedBody.trim()) {
      onUpdate(note.id, { body: fenced });
      setManualDraft(null);
      setSnippetOpen(false);
      return;
    }

    const nextBody = `${displayedBody.trimEnd()}\n\n${fenced}`;
    onUpdate(note.id, { body: nextBody });
    setManualDraft(null);
    setSnippetOpen(false);
  }

  return (
    <div
      onPaste={(e) => void handlePaste(e)}
      className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)]"
    >
      {/* Toolbar Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          {onBackMobile ? (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Back to notes list"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-xs text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-canvas)] md:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Notes</span>
            </button>
          ) : null}

          <div
            className={`${
              onBackMobile ? 'hidden md:flex' : 'flex'
            } items-center gap-1.5 rounded-md bg-[var(--bg-canvas)]/75 px-2.5 py-1 transition-colors hover:bg-[var(--bg-canvas)]`}
          >
            <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
            <CustomSelect
              ariaLabel="Note folder"
              value={note.folder_id ?? ''}
              onChange={(val) =>
                onUpdate(note.id, {
                  folder_id: val ? val : null,
                })
              }
              options={[
                { value: '', label: 'Root Directory' },
                ...folderOptions.map((opt) => ({
                  value: opt.id,
                  label: opt.path,
                })),
              ]}
              className="max-w-[180px]"
              menuMinWidth={200}
            />
          </div>

          <span className="hidden font-mono text-[10px] text-[var(--ink-muted)] sm:inline">
            {pastingImage
              ? 'Compressing image...'
              : formatTimestamp(note.updated_at)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md bg-[var(--bg-canvas)]/75 px-1 py-0.5 transition-colors hover:bg-[var(--bg-canvas)]">
            <CustomSelect
              ariaLabel="Code block language"
              value={codeLang}
              onChange={(nextLang) => setCodeLang(nextLang)}
              options={[
                { value: 'cpp', label: 'C++' },
                { value: 'c', label: 'C' },
                { value: 'python', label: 'Python' },
                { value: 'html', label: 'HTML' },
                { value: 'css', label: 'CSS' },
                { value: 'js', label: 'JS' },
              ]}
              className="h-7 pl-2 pr-1 text-[var(--ink-muted)]"
              menuMinWidth={110}
            />
            <button
              type="button"
              onClick={openCodeSnippetModal}
              title="Open window to paste or add a code snippet"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-sage)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] sm:px-2.5"
            >
              <Code2 className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
              <span className="hidden sm:inline">Add Code</span>
            </button>
          </div>

          {onToggleTerminal ? (
            <button
              type="button"
              onClick={onToggleTerminal}
              title="Toggle Terminal"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--bg-canvas)]/75 px-3 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <Terminal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span className="hidden sm:inline">Terminal</span>
            </button>
          ) : null}

          <div className="hidden items-center gap-0.5 rounded-md border border-[var(--border-hairline)]/60 bg-[var(--bg-canvas)]/80 p-0.5 sm:flex">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                if (paneMode === 'live') {
                  document.execCommand('bold');
                }
              }}
              title="Bold (Cmd+B)"
              aria-label="Bold"
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
            >
              <Bold className="h-3.5 w-3.5 stroke-[2]" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                if (paneMode === 'live') {
                  document.execCommand('italic');
                }
              }}
              title="Italic (Cmd+I)"
              aria-label="Italic"
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
            >
              <Italic className="h-3.5 w-3.5 stroke-[2]" />
            </button>
          </div>

          <button
            type="button"
            onClick={noteDictation.toggle}
            aria-label={
              noteDictation.listening
                ? 'Stop voice dictation'
                : 'Start voice dictation'
            }
            aria-pressed={noteDictation.listening}
            title={noteDictation.listening ? 'Stop dictation' : 'Dictate note'}
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 font-mono text-[11px] transition-colors ${
              noteDictation.listening
                ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)]/15 text-[var(--accent-terracotta)]'
                : 'border-transparent bg-[var(--bg-canvas)]/75 text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {noteDictation.listening ? (
              <Square className="h-3 w-3 fill-current stroke-[1.5]" />
            ) : (
              <Mic className="h-3.5 w-3.5 stroke-[1.5]" />
            )}
            <span className="hidden sm:inline">
              {noteDictation.listening ? 'Stop' : 'Dictate'}
            </span>
          </button>

          <div className="flex items-center rounded-md border border-[var(--border-hairline)]/60 bg-[var(--bg-canvas)]/80 p-0.5">
            {(
              [
                { mode: 'live' as EditorPaneMode, label: 'Live', icon: Sparkles },
                { mode: 'raw' as EditorPaneMode, label: 'Raw', icon: FileCode2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = paneMode === tab.mode;
              return (
                <button
                  key={tab.mode}
                  type="button"
                  onClick={() => setPaneMode(tab.mode)}
                  className={`inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[11px] transition-all duration-200 ${
                    active
                      ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-3 w-3 stroke-[1.5]" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {!autoSave ? (
            <button
              type="button"
              onClick={saveManualDraft}
              disabled={!isDirty}
              title="Save note (Cmd+S)"
              className={`inline-flex h-8 items-center gap-1 rounded-md border px-3 font-mono text-[11px] transition-colors ${
                isDirty
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                  : 'border-transparent text-[var(--ink-muted)] opacity-60'
              }`}
            >
              <Save className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{isDirty ? 'Save' : 'Saved'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={openAskAiPanel}
            title="Ask AI about this note"
            aria-label="Ask AI"
            aria-expanded={aiOpen}
            className={`inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2.5 font-mono text-[11px] transition-colors ${
              aiOpen
                ? 'bg-[var(--accent-strong)] text-[var(--on-accent)]'
                : 'bg-[var(--bg-canvas)]/75 text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
            <span className="hidden sm:inline">Ask AI</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const updated = saveNoteSnapshot(note.id, note.title, displayedBody);
              setSnapshots(updated);
              setHistoryOpen((prev) => !prev);
            }}
            title="Note Version History"
            aria-label="Note Version History"
            className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 font-mono text-[11px] transition-colors ${
              historyOpen
                ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                : 'bg-[var(--bg-canvas)]/75 text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <History className="h-3.5 w-3.5 stroke-[1.5]" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(note)}
            aria-label="Delete note"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--accent-terracotta)]"
          >
            <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>
      </div>

      {/* Note Title */}
      <div className="border-b border-[var(--border-hairline)] px-4 py-3">
        <input
          type="text"
          value={note.title}
          onChange={(e) => onUpdate(note.id, { title: e.target.value })}
          placeholder="Untitled note..."
          aria-label="Note title"
          className="w-full bg-transparent font-serif text-2xl font-medium tracking-tight text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
        />
      </div>

      {/* Cmd+V Offline-Cached Image Attachments */}
      <NoteAttachmentsStrip
        attachments={note.attachments ?? []}
        onRemove={(id) => void handleRemoveAttachment(id)}
      />

      {noteDictation.listening || noteDictation.error ? (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-4 py-1.5 font-mono text-[11px]">
          <span
            className={
              noteDictation.error
                ? 'text-[var(--accent-terracotta)]'
                : 'text-[var(--accent-sage)]'
            }
          >
            {noteDictation.error
              ? noteDictation.error
              : noteDictation.interimText
                ? `Listening: "${noteDictation.interimText}"`
                : 'Listening… speak to insert into note'}
          </span>
        </div>
      ) : null}

      {/* Unified Live Editor / Raw Mode Body */}
      <div ref={splitContainerRef} className="relative flex min-h-0 flex-1">
        {paneMode === 'live' ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <UnifiedNoteEditor
              body={displayedBody}
              onChangeBody={commitBody}
              showLineNumbers={showLineNumbers}
              breakpoints={breakpoints}
              onToggleBreakpoint={(globalLine) => {
                setBreakpoints((prev) => {
                  const next = new Set(prev);
                  if (next.has(globalLine)) next.delete(globalLine);
                  else next.add(globalLine);
                  return next;
                });
              }}
              stdinText={stdinText}
              onTerminalResult={(res) => {
                onTerminalStart?.();
                onTerminalResult?.(res);
              }}
              onOpenHtmlPreview={onOpenHtmlPreview}
              onSelectionChange={setLiveSelectedText}
            />
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-row">
            {showLineNumbers ? (
              <div
                ref={gutterRef}
                className="w-12 shrink-0 select-none overflow-hidden border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 py-4 pr-1.5 text-right font-mono text-[13px] leading-relaxed text-[var(--ink-muted)]"
              >
                {Array.from({ length: lineCount }, (_, idx) => {
                  const num = idx + 1;
                  const isCurrent = num === activeLine;
                  const hasBp = breakpoints.has(num);
                  const diag = diagByLine.get(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setBreakpoints((prev) => {
                          const next = new Set(prev);
                          if (next.has(num)) next.delete(num);
                          else next.add(num);
                          return next;
                        });
                      }}
                      title={
                        diag?.message ??
                        (hasBp
                          ? `Remove breakpoint on line ${num}`
                          : `Add breakpoint on line ${num}`)
                      }
                      className={`flex w-full items-center justify-end gap-1 ${
                        diag
                          ? 'font-medium text-[var(--accent-terracotta)] underline decoration-wavy'
                          : isCurrent
                            ? 'font-medium text-[var(--accent-sage)]'
                            : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      {hasBp ? (
                        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent-terracotta)]" />
                      ) : null}
                      <span>{num}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              {/* Scroll-synced transparent backdrop for red squiggly error lines */}
              <div
                ref={squiggleRef}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 overflow-hidden p-4 font-mono text-[13px] leading-relaxed text-transparent ${
                  wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre'
                }`}
              >
                {editorText.split('\n').map((lineText, idx) => {
                  const diag = diagByLine.get(idx + 1);
                  return (
                    <div
                      key={idx}
                      className={
                        diag
                          ? 'underline decoration-[#C1633C] decoration-wavy decoration-1 underline-offset-2'
                          : ''
                      }
                    >
                      {lineText || ' '}
                    </div>
                  );
                })}
              </div>

              <textarea
                ref={textareaRef}
                value={editorText}
                wrap={wordWrap ? 'soft' : 'off'}
                onScroll={(e) => {
                  if (gutterRef.current) {
                    gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                  }
                  if (squiggleRef.current) {
                    squiggleRef.current.scrollTop = e.currentTarget.scrollTop;
                    squiggleRef.current.scrollLeft = e.currentTarget.scrollLeft;
                  }
                }}
                onClick={(e) => {
                  updateCursorLine(e.currentTarget);
                  setAcSuggestions([]);
                }}
                onKeyUp={(e) => updateCursorLine(e.currentTarget)}
                onSelect={(e) => {
                  updateCursorLine(e.currentTarget);
                  setSelectionRange({
                    start: e.currentTarget.selectionStart,
                    end: e.currentTarget.selectionEnd,
                  });
                }}
                onChange={(e) => {
                  commitBody(e.target.value);
                  updateCursorLine(e.currentTarget);
                  refreshAutocomplete(e.currentTarget, e.target.value);
                }}
                onKeyDown={(e) => {
                  if (acSuggestions.length > 0) {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setAcIndex((prev) => (prev + 1) % acSuggestions.length);
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setAcIndex(
                        (prev) =>
                          (prev - 1 + acSuggestions.length) %
                          acSuggestions.length
                      );
                      return;
                    }
                    if (e.key === 'Enter' || e.key === 'Tab') {
                      e.preventDefault();
                      applyAutocomplete(
                        acSuggestions[acIndex] ?? acSuggestions[0]
                      );
                      return;
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setAcSuggestions([]);
                      return;
                    }
                  }
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === ' ') {
                    e.preventDefault();
                    refreshAutocomplete(e.currentTarget, editorText);
                    return;
                  }
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                    e.preventDefault();
                    saveManualDraft();
                    return;
                  }
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const indent = ' '.repeat(tabSize);
                    const nextVisible =
                      editorText.slice(0, start) +
                      indent +
                      editorText.slice(end);
                    commitBody(nextVisible);
                    requestAnimationFrame(() => {
                      el.setSelectionRange(start + tabSize, start + tabSize);
                      updateCursorLine(el);
                    });
                  }
                }}
                placeholder="Write notes in plain text or Markdown. Use Code for runnable snippets, or Cmd+V to paste screenshots..."
                aria-label="Note body"
                className={`relative z-10 min-h-0 min-w-0 flex-1 resize-none bg-transparent p-4 font-mono text-[13px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none ${
                  wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
                }`}
              />

              {/* Toggleable Autocomplete Popup */}
              {acSuggestions.length > 0 ? (
                <div className="pos-pop-in absolute bottom-8 left-3 z-30 w-64 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 font-mono text-[11px]">
                  {acSuggestions.map((s, idx) => (
                    <button
                      key={s}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyAutocomplete(s);
                      }}
                      className={`block w-full truncate rounded-lg px-2.5 py-1 text-left transition-colors ${
                        idx === acIndex
                          ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                          : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Inline Diagnostic & Status Strip */}
              {diagnostics.length > 0 ? (
                <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-3 py-1 font-mono text-[10px]">
                  <span className="truncate text-[var(--accent-terracotta)]">
                    {(diagByLine.get(activeLine) ?? diagnostics[0]).line
                      ? `L${(diagByLine.get(activeLine) ?? diagnostics[0]).line}: `
                      : ''}
                    {(diagByLine.get(activeLine) ?? diagnostics[0]).message}
                  </span>
                  <span className="shrink-0 text-[var(--ink-muted)]">
                    {diagnostics.length} issue{diagnostics.length === 1 ? '' : 's'}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* Animated Note Version History Drawer */}
        {historyPresence.mounted ? (
          <div
            className={`absolute top-2 right-2 z-30 w-72 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
              historyPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px]">
              <span className="text-[var(--ink-primary)]">Version History</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            </div>
            <div className="max-h-64 divide-y divide-[var(--border-hairline)] overflow-y-auto p-1.5 font-mono text-[11px]">
              {snapshots.length === 0 ? (
                <p className="p-2 text-[var(--ink-muted)]">No snapshots yet.</p>
              ) : (
                snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between gap-2 rounded-lg p-2 hover:bg-[var(--bg-surface)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[var(--ink-primary)]">
                        {snap.title || 'Untitled'}
                      </p>
                      <p className="text-[10px] text-[var(--ink-muted)]">
                        {formatTimestamp(snap.savedAt)} · {snap.body.split('\n').length}L
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdate(note.id, {
                          title: snap.title,
                          body: snap.body,
                        });
                        setManualDraft(null);
                        setHistoryOpen(false);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--accent-sage)] px-2 py-0.5 text-[10px] text-[var(--accent-sage)] hover:bg-[var(--accent-sage)] hover:text-[var(--on-accent)]"
                    >
                      <RotateCcw className="h-2.5 w-2.5 stroke-[1.5]" />
                      <span>Restore</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {aiOpen ? (
          <>
            <div
              role="separator"
              aria-label="Resize Ask AI panel"
              onPointerDown={handleAiResizeDrag}
              className="hidden w-[6px] -mx-[3px] shrink-0 cursor-col-resize items-stretch justify-center md:flex"
            >
              <span className="w-[2px] bg-transparent transition-colors hover:bg-[var(--accent)]" />
            </div>
            <div
              style={{ ['--ai-panel-w' as string]: `${aiWidth}px` }}
              className="fixed inset-x-0 bottom-0 top-14 z-50 flex flex-col overflow-hidden rounded-t-[var(--radius-lg)] border-t border-[var(--border)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] md:static md:inset-auto md:z-auto md:w-[var(--ai-panel-w)] md:shrink-0 md:rounded-none md:border-t-0 md:pb-0"
            >
              <CopilotPanel
                noteId={note.id}
                noteTitle={note.title}
                languageLabel={noteLangLabel}
                targetScope={effectiveScope}
                hasSelection={hasSelection}
                hasCodeBlock={Boolean(codeBlockAtCursor)}
                targetText={aiTargetText}
                onChangeScope={setAiScope}
                onApplyProposed={handleApplyAiProposed}
                onClose={() => {
                  setAiOpen(false);
                  textareaRef.current?.focus();
                }}
              />
            </div>
          </>
        ) : null}
      </div>

      <Dialog
        open={snippetOpen}
        onClose={() => setSnippetOpen(false)}
        title="Add Code Snippet"
        className="max-w-xl"
      >
        <form onSubmit={handleInsertSnippet} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[12px] text-[var(--text-muted)]">
              Paste or write raw code — no markdown wrapper needed
            </span>
            <select
              value={snippetLang}
              onChange={(e) => setSnippetLang(e.target.value)}
              aria-label="Snippet language"
              className="h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 font-mono text-[12px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="cpp">C++</option>
              <option value="c">C</option>
              <option value="python">Python</option>
              <option value="html">HTML</option>
              <option value="css">CSS</option>
              <option value="js">JavaScript</option>
            </select>
          </div>
          <textarea
            rows={10}
            autoFocus
            value={snippetCode}
            onChange={(e) => setSnippetCode(e.target.value)}
            placeholder="Paste or type your code here..."
            aria-label="Code snippet"
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] p-3 font-mono text-[13px] leading-relaxed text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="md"
              onClick={() => setSnippetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!snippetCode.trim()}
            >
              Add to Note
            </Button>
          </div>
        </form>
      </Dialog>

      <Toast
        open={aiUndoBody !== null}
        message="Applied to note"
        actionLabel="Undo"
        onAction={() => {
          if (aiUndoBody !== null) {
            onUpdate(note.id, { body: aiUndoBody });
            setAiUndoBody(null);
          }
        }}
        onDismiss={() => setAiUndoBody(null)}
      />
    </div>
  );
}
```

### `src/components/copilot-panel.tsx`

```tsx
'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Copy, Loader2, Send, Sparkles, X } from 'lucide-react';
import { Button, IconButton, Tabs } from '@/components/ui';
import { apiUrl } from '@/lib/api/base-url';
import { computeLineDiff } from '@/lib/ai/line-diff';

export type AiTargetScope = 'selection' | 'code-block' | 'whole-note';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposedBody?: string;
  errorType?: 'auth' | 'busy' | 'quota' | 'generic';
  retryPrompt?: string;
}

interface CopilotPanelProps {
  noteId: string;
  noteTitle: string;
  languageLabel: string;
  targetScope: AiTargetScope;
  hasSelection: boolean;
  hasCodeBlock: boolean;
  targetText: string;
  onChangeScope: (scope: AiTargetScope) => void;
  onApplyProposed: (proposedBody: string) => void;
  onClose: () => void;
}

export const CopilotPanel = memo(function CopilotPanel({
  noteId,
  noteTitle,
  languageLabel,
  targetScope,
  hasSelection,
  hasCodeBlock,
  targetText,
  onChangeScope,
  onApplyProposed,
  onClose,
}: CopilotPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingProposed, setPendingProposed] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const lineCount = useMemo(
    () => (targetText ? targetText.split(/\r?\n/).length : 0),
    [targetText]
  );

  const diffResult = useMemo(() => {
    if (pendingProposed === null) return null;
    return computeLineDiff(targetText, pendingProposed);
  }, [pendingProposed, targetText]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, pendingProposed]);

  async function sendPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setPendingProposed(null);
    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/ai/copilot'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          targetScope,
          activeNote: {
            id: noteId,
            title: noteTitle || 'Untitled',
            body: targetText,
            language: languageLabel,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        proposedBody?: string;
        error?: string;
      };

      if (!res.ok) {
        const errorType: ChatMessage['errorType'] =
          res.status === 401
            ? 'auth'
            : res.status === 429 &&
                (data.error ?? '').toLowerCase().includes('quota')
              ? 'quota'
              : res.status === 429
                ? 'busy'
                : 'generic';

        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'AI request failed.',
            errorType,
            retryPrompt: trimmed,
          },
        ]);
        return;
      }

      const replyText = data.reply?.trim() || 'Done.';
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          proposedBody: data.proposedBody,
        },
      ]);

      if (data.proposedBody) {
        setPendingProposed(data.proposedBody);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Network error reaching AI.',
          errorType: 'busy',
          retryPrompt: trimmed,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const scopeLabel =
    targetScope === 'selection'
      ? 'selection'
      : targetScope === 'code-block'
        ? 'code block'
        : 'whole note';

  return (
    <aside
      aria-label="Ask AI panel"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      className="flex h-full min-h-0 flex-col border-l border-[var(--border)] bg-[var(--bg-surface)]"
    >
      {/* One-line header + scope selector */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2">
        <div className="flex items-center gap-1.5 font-mono text-[12px] text-[var(--text)]">
          <Sparkles className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent)]" />
          <span>Ask AI</span>
        </div>
        <IconButton
          aria-label="Close Ask AI panel"
          title="Close (Esc)"
          onClick={onClose}
        >
          <X className="h-3.5 w-3.5 stroke-[1.5]" />
        </IconButton>
      </div>

      {/* Scope segmented control + 1-line context disclosure */}
      <div className="space-y-1.5 border-b border-[var(--border)] px-3 py-2">
        <Tabs
          aria-label="AI target scope"
          value={targetScope}
          onChange={(next) => {
            if (next === 'selection' && !hasSelection) return;
            if (next === 'code-block' && !hasCodeBlock) return;
            onChangeScope(next);
          }}
          options={[
            { id: 'selection', label: hasSelection ? 'Selection' : 'Selection (none)' },
            { id: 'code-block', label: hasCodeBlock ? 'Code block' : 'Block (none)' },
            { id: 'whole-note', label: 'Whole note' },
          ]}
          className="w-full"
        />
        <p className="font-mono text-[11px] leading-relaxed text-[var(--text-muted)]">
          Sending: {scopeLabel}, {lineCount} lines · {languageLabel}. Your note text is sent to Google Gemini.
        </p>
      </div>

      {/* 3 Quick Action Buttons */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] px-3 py-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => void sendPrompt('Explain this clearly and concisely.')}
        >
          Explain
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() =>
            void sendPrompt('Fix any bugs or errors and return the corrected code.')
          }
        >
          Fix errors
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() =>
            void sendPrompt('Add concise, helpful comments to this code.')
          }
        >
          Add comments
        </Button>
      </div>

      {/* Message List (Polite Live Region) */}
      <div
        ref={scrollRef}
        aria-live="polite"
        className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3"
      >
        {messages.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">
            Ask a question or pick an action above. Edits always show a diff before applying.
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-[var(--radius-sm)] border p-2.5 text-[13px] leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-4 border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text)]'
                  : msg.errorType
                    ? 'mr-2 border-[var(--danger)]/50 bg-[var(--bg-canvas)] text-[var(--danger)]'
                    : 'mr-2 border-[var(--border)] bg-[var(--bg-raised)] text-[var(--text)]'
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              {msg.errorType === 'auth' ? (
                <div className="mt-2">
                  <Link
                    href="/login"
                    className="inline-flex min-h-[28px] items-center rounded-[var(--radius-sm)] border border-[var(--accent)] px-2.5 font-mono text-[11px] text-[var(--accent)] hover:bg-[var(--bg-surface)]"
                  >
                    Sign in
                  </Link>
                </div>
              ) : null}
              {msg.errorType === 'busy' && msg.retryPrompt ? (
                <div className="mt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void sendPrompt(msg.retryPrompt!)}
                  >
                    Retry
                  </Button>
                </div>
              ) : null}
            </div>
          ))
        )}

        {loading ? (
          <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
            <span>Thinking...</span>
          </div>
        ) : null}

        {/* Safe Diff Preview */}
        {pendingProposed !== null && diffResult ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/60 bg-[var(--bg-canvas)] p-2.5">
            <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-[var(--text)]">
                Proposed changes (+{diffResult.addedCount} / -
                {diffResult.removedCount})
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPendingProposed(null)}
                >
                  Discard
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onApplyProposed(pendingProposed);
                    setPendingProposed(null);
                  }}
                >
                  Apply
                </Button>
              </div>
            </div>

            {diffResult.tooLarge ? (
              <div className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] p-2.5 text-[12px] text-[var(--text-muted)]">
                <p>Large change: apply the full body or copy the text.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void navigator.clipboard.writeText(pendingProposed)
                  }
                >
                  <Copy className="h-3 w-3 stroke-[1.5]" />
                  <span>Copy proposed text</span>
                </Button>
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] font-mono text-[11px]">
                {diffResult.lines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-2 px-2 py-0.5 ${
                      line.type === 'add'
                        ? 'bg-[var(--success)]/10 text-[var(--success)]'
                        : line.type === 'remove'
                          ? 'bg-[var(--danger)]/10 text-[var(--danger)]'
                          : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="sr-only">
                      {line.type === 'add'
                        ? 'Added'
                        : line.type === 'remove'
                          ? 'Removed'
                          : 'Context'}
                    </span>
                    <span aria-hidden="true" className="w-3 shrink-0 select-none">
                      {line.type === 'add'
                        ? '+'
                        : line.type === 'remove'
                          ? '-'
                          : ' '}
                    </span>
                    <span className="whitespace-pre-wrap break-all">
                      {line.text || ' '}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Single Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="border-t border-[var(--border)] p-2.5"
      >
        <div className="flex items-end gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] p-1.5 focus-within:border-[var(--accent)]">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder="Ask AI... (⌘/Ctrl+Enter)"
            aria-label="Ask AI prompt"
            className="min-h-[36px] flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <IconButton
            type="submit"
            variant="primary"
            size="sm"
            disabled={loading || !input.trim()}
            aria-label="Send AI prompt"
            title="Send (Cmd/Ctrl+Enter)"
          >
            <Send className="h-3.5 w-3.5 stroke-[1.5]" />
          </IconButton>
        </div>
      </form>
    </aside>
  );
});
```

### `src/app/page.tsx (Shell, Header, Mobile Nav & Sheets: L1145-end)`

```tsx
          <h2 className="font-serif text-lg font-medium text-[var(--ink-primary)]">
            Sign-in complete
          </h2>
          <p className="mt-1.5 font-mono text-xs text-[var(--ink-muted)]">
            Returning to Knowted on your phone…
          </p>
          <a
            href={mobileReturnUrl}
            className="mt-5 inline-flex h-10 items-center justify-center border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-5 text-sm font-medium text-[var(--on-accent)]"
          >
            Open Knowted App
          </a>
        </div>
      ) : null}
      {/* Smoothly collapsible top utility bar */}
      <header
        aria-hidden={!settings.showTopBar}
        className={`relative z-30 flex shrink-0 items-center justify-between gap-2 bg-[var(--bg-canvas)] px-3 pt-[env(safe-area-inset-top)] transition-[min-height,height,opacity] duration-200 ease-out sm:gap-3 sm:px-4 md:px-5 ${
          settings.showTopBar
            ? 'min-h-13 overflow-visible border-b border-[var(--border-hairline)] opacity-100'
            : 'pointer-events-none h-0 overflow-hidden border-b-0 pt-0 opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {!settings.showLeftRail ? (
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() =>
                updateSettings({ showLeftRail: !settings.showLeftRail })
              }
              aria-label="Show left navigation rail"
              title="Show left sidebar (Cmd+B)"
              className="hidden h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-sage)] transition-colors hover:text-[var(--ink-primary)] md:inline-flex"
            >
              <PanelLeft className="h-4 w-4 stroke-[1.5]" />
            </button>
          ) : null}

          <div className="flex items-center gap-2 md:hidden">
            <h1 className="font-serif text-[22px] font-semibold tracking-tight text-[var(--ink-primary)]">
              {activeSection === 'quick'
                ? 'Capture'
                : activeSection === 'agenda'
                  ? 'Today'
                  : activeSection === 'notes'
                    ? 'Notes'
                    : activeSection === 'git'
                      ? 'Git Sandbox'
                      : 'Git Inspector'}
            </h1>
            {sectionCounts[activeSection] > 0 ? (
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                {sectionCounts[activeSection]}
              </span>
            ) : null}
          </div>

          <div
            className={`relative ${
              settings.showLeftRail ? 'md:hidden' : ''
            }`}
          >
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                if (user) {
                  setSyncPanelOpen((prev) => !prev);
                } else {
                  router.push('/login');
                }
              }}
              title={
                user
                  ? `Signed in as ${user.email ?? 'user'}. Click for sync details.`
                  : 'Sign in to enable Supabase cloud sync'
              }
              aria-label={syncLabel}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-transparent px-2 font-mono text-[11px] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:h-8 md:px-2.5"
            >
              {syncState === 'synced' ? (
                <Cloud className="h-4 w-4 stroke-[1.5] text-[var(--accent-sage)]" />
              ) : syncState === 'syncing' ? (
                <RefreshCw className="h-4 w-4 animate-spin stroke-[1.5] text-[var(--accent-gold)]" />
              ) : syncState === 'error' ? (
                <AlertTriangle className="h-4 w-4 stroke-[1.5] text-[var(--accent-terracotta)]" />
              ) : (
                <CloudOff className="h-4 w-4 stroke-[1.5] text-[var(--ink-muted)]" />
              )}
              <span
                className={`hidden md:inline ${
                  syncState === 'synced'
                    ? 'text-[var(--accent-sage)]'
                    : syncState === 'syncing'
                      ? 'text-[var(--accent-gold)]'
                      : syncState === 'error'
                        ? 'text-[var(--accent-terracotta)]'
                        : 'text-[var(--ink-muted)]'
                }`}
              >
                {syncLabel}
              </span>
            </button>

            {syncPanelPresence.mounted && user ? (
              <div
                className={`fixed top-14 left-3 right-3 z-50 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] sm:right-auto sm:w-80 md:absolute md:top-10 md:left-0 ${
                  syncPanelPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                  <span className="truncate font-semibold text-[var(--ink-primary)]">
                    {user.email ?? user.id.slice(0, 8)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSyncPanelOpen(false)}
                    aria-label="Close sync details"
                    className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>

                <div className="mt-2 space-y-1.5 text-[var(--ink-muted)]">
                  <p>Account ID: {user.id.slice(0, 8)}...</p>
                  <p>Pending local writes: {pendingLocalCount}</p>
                  {syncError ? (
                    <div className="border border-[var(--accent-terracotta)]/60 bg-[var(--bg-surface)] p-2 text-[10px] leading-relaxed text-[var(--accent-terracotta)]">
                      {syncError}
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      syncNow(false);
                    }}
                    className="flex-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2 py-1.5 text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
                  >
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      syncNow(true);
                    }}
                    className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                  >
                    Full Resync
                  </button>
                </div>

                <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Linked Profiles
                  </p>
                  <div className="mt-1.5 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-primary)]">Email</span>
                      <span
                        className={
                          linkedProviders.email
                            ? 'text-[var(--accent-sage)]'
                            : 'text-[var(--ink-muted)]'
                        }
                      >
                        {linkedProviders.email ? 'Linked' : 'Not linked'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-primary)]">Google</span>
                      <span
                        className={
                          linkedProviders.google
                            ? 'text-[var(--accent-sage)]'
                            : 'text-[var(--ink-muted)]'
                        }
                      >
                        {linkedProviders.google ? 'Linked' : 'Not linked'}
                      </span>
                    </div>
                  </div>

                  {!linkedProviders.google ? (
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={linkingProfile}
                        onClick={() => void handleLinkGoogle(false)}
                        className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                      >
                        {linkingProfile ? 'Linking...' : 'Link Google'}
                      </button>
                      <button
                        type="button"
                        disabled={linkingProfile}
                        onClick={() => void handleLinkGoogle(true)}
                        className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                      >
                        Link + Calendar
                      </button>
                    </div>
                  ) : !gcalConnected ? (
                    <button
                      type="button"
                      disabled={linkingProfile}
                      onClick={() => void handleLinkGoogle(true)}
                      className="mt-2 w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                    >
                      {linkingProfile ? 'Connecting...' : 'Connect Google Calendar'}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() => setPaletteOpen(true)}
            aria-label="Search or run command"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] md:hidden"
          >
            <Search className="h-4 w-4 stroke-[1.5]" />
          </button>

          {!settings.showLeftRail ? (
            <div className="relative hidden min-w-0 max-w-sm flex-1 items-center md:flex">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 stroke-[1.5] text-[var(--ink-muted)]" />
              <input
                ref={searchInputRef}
                tabIndex={settings.showTopBar ? 0 : -1}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search (/)"
                aria-label="Search items"
                className="h-8 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-8 pr-7 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="relative hidden md:block">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                setMoreMenuOpen(false);
                setThemeMenuOpen((prev) => !prev);
              }}
              aria-label="Choose color theme"
              aria-expanded={themeMenuOpen}
              title="Choose color theme"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-2.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <Palette className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
              <span className="hidden sm:inline">{currentThemeLabel}</span>
            </button>

            {themeMenuPresence.mounted ? (
              <div
                className={`fixed top-14 right-3 left-3 z-50 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] sm:left-auto sm:w-80 md:absolute md:top-10 md:right-0 ${
                  themeMenuPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-1.5">
                  {(
                    [
                      { id: 'evening', label: 'Evening', dot: '#1B1815' },
                      { id: 'paper', label: 'Paper', dot: '#F6F2E9' },
                      { id: 'system', label: 'System', dot: '#5C6E4E' },
                    ] as const
                  ).map((preset) => {
                    const active = settings.theme === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={(e) => {
                          updateSettings(
                            { theme: preset.id },
                            { clientX: e.clientX, clientY: e.clientY }
                          );
                          setThemeMenuOpen(false);
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--accent-sage)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: preset.dot }}
                          className="h-2.5 w-2.5 rounded-sm border border-[var(--border-hairline)]"
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setAllThemesOpen((prev) => !prev)}
                  className="mb-2 flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <span>Advanced: All themes ({THEME_OPTIONS.length})</span>
                  <span>{allThemesOpen ? 'Hide' : 'Show'}</span>
                </button>

                {allThemesOpen ? (
                <>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <input
                    type="search"
                    value={themeFilter}
                    onChange={(e) => setThemeFilter(e.target.value)}
                    placeholder={`Filter ${THEME_OPTIONS.length} themes...`}
                    aria-label="Filter themes"
                    className="h-7 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setThemeMenuOpen(false)}
                    aria-label="Close theme picker"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>

                <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                  {(['Dark', 'Light'] as const).map((group) => {
                    const q = themeFilter.trim().toLowerCase();
                    const entries = THEME_OPTIONS.filter((t) => {
                      const matchesGroup = group === 'Light' ? Boolean(t.isLight) : !t.isLight;
                      if (!matchesGroup) return false;
                      if (!q) return true;
                      return (
                        t.label.toLowerCase().includes(q) ||
                        t.subtitle.toLowerCase().includes(q)
                      );
                    });
                    if (entries.length === 0) return null;
                    return (
                      <div key={group}>
                        <p className="mb-1.5 px-1 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                          {group} ({entries.length})
                        </p>
                        <div className="grid grid-cols-2 gap-1">
                          {entries.map((opt) => {
                            const active = settings.theme === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={(e) => {
                                  updateSettings(
                                    { theme: opt.id },
                                    { clientX: e.clientX, clientY: e.clientY }
                                  );
                                  setThemeMenuOpen(false);
                                }}
                                className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
                                  active
                                    ? 'border-[var(--accent-sage)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                                    : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]'
                                }`}
                              >
                                <span className="flex shrink-0 items-center gap-0.5">
                                  {opt.swatches.map((hex, i) => (
                                    <span
                                      key={i}
                                      style={{ backgroundColor: hex }}
                                      className="h-2.5 w-2.5 rounded-sm border border-[var(--border-hairline)]"
                                    />
                                  ))}
                                </span>
                                <span className="truncate text-[11px]">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                </>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="relative hidden md:block">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                setThemeMenuOpen(false);
                setMoreMenuOpen((prev) => !prev);
              }}
              aria-label="More workspace options"
              aria-expanded={moreMenuOpen}
              title="Feedback, Layout & Shortcuts"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <MoreHorizontal className="h-4 w-4 stroke-[1.5]" />
            </button>

            {moreMenuPresence.mounted ? (
              <div
                className={`absolute top-10 right-0 z-50 w-56 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5 font-mono text-[11px] ${
                  moreMenuPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setFeedbackOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--accent-peach)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Send Feedback</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setAccessibilityOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Layout &amp; Settings</span>
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)]">Cmd+,</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setPaletteOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <span className="flex items-center gap-2">
                    <Command className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Command Palette</span>
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)]">Cmd+K</span>
                </button>
              </div>
            ) : null}
          </div>

          {authReady ? (
            user ? (
              <button
                type="button"
                tabIndex={settings.showTopBar ? 0 : -1}
                onClick={() => void signOut()}
                title={`Signed in as ${user.email ?? 'account'} — click to sign out`}
                aria-label="Sign out"
                className="hidden h-8 items-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:inline-flex"
              >
                <LogOut className="h-4 w-4 stroke-[1.5]" />
                <span>Sign out</span>
              </button>
            ) : (
              <Link
                href="/login"
                tabIndex={settings.showTopBar ? 0 : -1}
                className="hidden h-8 items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-sm)] border border-[var(--accent-strong)] bg-[var(--accent-strong)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90 md:inline-flex"
              >
                <LogIn className="h-4 w-4 stroke-[1.5]" />
                <span>Sign in</span>
              </Link>
            )
          ) : null}
        </div>
      </header>

      {/* Edge-to-edge 2-pane body */}
      <div className="relative flex min-h-0 flex-1">
        {/* Half-disc left hover trigger (>0.3s hover reveals left rail) */}
        {settings.autoHideRails && !settings.showLeftRail && !hoverLeftOpen ? (
          <div
            aria-label="Hover to open Knowted sidebar"
            title="Hover for 0.3s to open Knowted sidebar"
            onMouseEnter={() => scheduleHoverLeft(true)}
            onMouseLeave={() => scheduleHoverLeft(false)}
            className="fixed top-1/2 left-0 z-30 hidden h-16 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-r-full border border-l-0 border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 text-[var(--accent-sage)] transition-all duration-300 hover:w-6 hover:border-[var(--accent-sage)] md:flex"
          >
            <ChevronRight className="h-3.5 w-3.5 stroke-[1.75]" />
          </div>
        ) : null}

        {/* Pane 1 (Tablet & Desktop >=768px): Resizable, Hover-Bubble & Pinnable Left Nav Rail */}
        <div
          style={{ order: settings.paneOrder.indexOf('left') * 2 }}
          onDragOver={(e) => {
            if (draggedPane && draggedPane !== 'left') e.preventDefault();
          }}
          onDrop={() => handleSwapMainPane('left')}
          className="flex shrink-0"
        >
          <LeftNavRail
            activeSection={activeSection}
            counts={sectionCounts}
            pinned={settings.showLeftRail}
            hovered={hoverLeftOpen}
            width={settings.leftRailWidth}
            dragging={draggingLeft}
            onSelectSection={handleLeftSelectSection}
            onTogglePin={handleLeftTogglePin}
            onMouseEnter={handleLeftMouseEnter}
            onMouseLeave={handleLeftMouseLeave}
            onDragStartPane={() => setDraggedPane('left')}
            paletteKey={settings.shortcuts.openPalette}
            onOpenPalette={() => setPaletteOpen(true)}
            onOpenSettings={() => setAccessibilityOpen(true)}
            onExportBackup={handleExportBackup}
            profile={user ? profile : null}
            onOpenProfile={() => {
              setProfileIsSetup(false);
              setProfileDialogOpen(true);
            }}
            syncLabel={syncLabel}
            syncState={
              !user
                ? 'local'
                : syncState === 'synced'
                  ? 'synced'
                  : syncState === 'syncing'
                    ? 'syncing'
                    : syncState === 'error'
                      ? 'error'
                      : 'local'
            }
            onOpenSync={() => {
              if (user) {
                setSyncPanelOpen((prev) => !prev);
              } else {
                router.push('/login');
              }
            }}
          />
        </div>

        {settings.showLeftRail ? (
          <div
            style={{ order: settings.paneOrder.indexOf('left') * 2 + 1 }}
            className="hidden md:flex"
          >
            <ResizeHandle
              label="Resize left navigation rail"
              value={settings.leftRailWidth}
              min={180}
              max={380}
              direction="grow-right"
              onChange={(next) => updateSettings({ leftRailWidth: next })}
              onDraggingChange={setDraggingLeft}
            />
          </div>
        ) : null}

        {/* Pane 2: Center Workspace (flex-1) */}
        <main
          style={{ order: settings.paneOrder.indexOf('center') * 2 }}
          onDragOver={(e) => {
            if (draggedPane && draggedPane !== 'center') e.preventDefault();
          }}
          onDrop={() => handleSwapMainPane('center')}
          className="flex min-w-0 flex-1 flex-col [contain:layout_style]"
        >
          {/* Mobile (<768px) Bottom Thumb-Zone Navigation: Today | Notes | (+) | Capture | More */}
          <section className="order-2 shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden">
            <nav
              aria-label="Mobile sections"
              className="grid grid-cols-5 items-center gap-1"
            >
              {(
                [
                  { id: 'agenda', label: 'Today', section: 'agenda' as NavSection },
                  { id: 'notes', label: 'Notes', section: 'notes' as NavSection },
                ] as const
              ).map((nav) => {
                const isActive = activeSection === nav.section;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => handleSelectSection(nav.section)}
                    className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[var(--accent)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <MobileNavIcon section={nav.section} />
                    <span className="truncate">{nav.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMobileAddOpen(true)}
                aria-label="Quick capture"
                className="mx-auto inline-flex h-11 w-12 items-center justify-center rounded-lg border border-[var(--accent-strong)] bg-[var(--accent-strong)] text-[var(--on-accent)] shadow-none hover:opacity-90"
              >
                <Plus className="h-5 w-5 stroke-[2]" />
              </button>

              <button
                type="button"
                onClick={() => handleSelectSection('quick')}
                className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                  activeSection === 'quick'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <MobileNavIcon section="quick" />
                <span className="truncate">Capture</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMoreOpen(true)}
                className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                  activeSection === 'git' || activeSection === 'git-inspector'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <MoreHorizontal className="h-4 w-4 stroke-[1.5]" />
                <span className="truncate">More</span>
              </button>
            </nav>
          </section>

          {/* Center workspace content */}
          <section
            aria-label="Workspace content"
            className="order-1 min-h-0 flex-1 overflow-hidden md:order-2"
          >
            <Toast
              open={Boolean(undoState)}
              message={
                undoState
                  ? `Deleted "${undoState.item.title || 'item'}"`
                  : ''
              }
              actionLabel="Undo"
              onAction={handleUndoDelete}
              onDismiss={() => {
                if (undoState) window.clearTimeout(undoState.timerId);
                setUndoState(null);
              }}
            />

            <ErrorBoundary
              key={activeSection}
              paneName={
                activeSection === 'notes'
                  ? 'Notes'
                  : activeSection === 'quick'
                    ? 'Capture'
                    : activeSection === 'git'
                      ? 'Git Sandbox'
                      : activeSection === 'git-inspector'
                        ? 'Git Inspector'
                        : 'Today'
              }
            >
            <div key={activeSection} className="pos-flow-in h-full min-h-0">
            {activeSection === 'notes' ? (
              <NotesWorkspace
                notes={notesList}
                userId={user?.id ?? null}
                folders={folders}
                searchQuery={searchQuery}
                showNavigator={settings.showNavigator}
                onToggleNavigator={() =>
                  updateSettings({ showNavigator: !settings.showNavigator })
                }
                navigatorSide={settings.navigatorSide}
                onNavigatorSideChange={(side) =>
                  updateSettings({ navigatorSide: side })
                }
                explorerWidth={settings.explorerWidth}
                onExplorerWidthChange={(width) =>
                  updateSettings({ explorerWidth: width })
                }
                navigatorSplitHeight={settings.navigatorSplitHeight}
                onNavigatorSplitHeightChange={(height) =>
                  updateSettings({ navigatorSplitHeight: height })
                }
                htmlSplitWidth={settings.htmlSplitWidth}
                onHtmlSplitWidthChange={(width) =>
                  updateSettings({ htmlSplitWidth: width })
                }
                terminalHeight={settings.terminalHeight}
                onTerminalHeightChange={(height) =>
                  updateSettings({ terminalHeight: height })
                }
                onCreateNote={handleCreateNote}
                onUpdateNote={handleUpdateItem}
                onDeleteNote={handleSoftDelete}
                onCreateFolder={(name, parentId) =>
                  handleCreateFolder('notes', name, parentId)
                }
                onRenameFolder={handleRenameFolder}
                onDeleteFolder={handleDeleteFolder}
                onImportDirectory={handleImportNotesDirectory}
                onActiveNoteChange={setActiveNoteId}
                autoSave={settings.autoSave}
                showLineNumbers={settings.showLineNumbers}
                wordWrap={settings.wordWrap}
                tabSize={settings.tabSize}
                enableAutocomplete={settings.enableAutocomplete}
              />
            ) : activeSection === 'quick' ? (
              !hydrated ? (
                <CaptureListSkeleton />
              ) : (
                <AppleNotesQuick
                  items={quickList}
                  notesFolders={folders.filter((f) => f.section === 'checklists')}
                  codebaseFolders={folders.filter((f) => f.section === 'notes')}
                  searchQuery={searchQuery}
                  onCreateQuickNote={handleCreateQuickNoteDirect}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleSoftDelete}
                  onCreateNotesFolder={(name, parentId) =>
                    handleCreateFolder('checklists', name, parentId)
                  }
                  onDeleteNotesFolder={handleDeleteFolder}
                  onInsertToCodebases={handleInsertNotesToCodebases}
                  onCaptureToTask={handleCaptureToTask}
                  onConvertNoteToTask={handleConvertNoteToTask}
                  captureInputRef={captureInputRef}
                />
              )
            ) : activeSection === 'git' ? (
              <GitWorkspace mode="sandbox" />
            ) : activeSection === 'git-inspector' ? (
              <GitWorkspace mode="inspector" />
            ) : (
              <div
                style={{ padding: 'var(--space-panel)' }}
                className="h-full overflow-y-auto"
              >
                <AgendaView
                  items={items}
                  nowMs={nowMs}
                  calendarEvents={calendarEvents}
                  gcalConnected={gcalConnected}
                  gcalLoading={gcalLoading}
                  isSignedIn={Boolean(user)}
                  searchQuery={searchQuery}
                  onRefreshCalendar={() => void refreshCalendar()}
                  onOpenAuth={() => router.push('/login')}
                  onCreateDeadline={handleCreateTask}
                  onToggleComplete={handleToggleComplete}
                  onUpdate={handleUpdateItem}
                  onDelete={handleSoftDelete}
                />
              </div>
            )}
            </div>
            </ErrorBoundary>
          </section>
        </main>
      </div>

      {/* Mobile (+) Quick Capture Bottom Sheet */}
      <Sheet
        open={mobileAddOpen}
        onClose={() => {
          mobileDictation.stop();
          setMobileAddOpen(false);
        }}
        title="New Capture"
      >
        <form onSubmit={handleMobileAddSubmit}>
          <div className="mb-3 flex gap-1.5 font-mono text-xs">
            {(
              [
                { id: 'quick', label: 'Quick note' },
                { id: 'task', label: 'Task' },
                { id: 'shopping', label: 'Checklist' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMobileAddType(t.id)}
                className={`min-h-[36px] flex-1 rounded-[var(--radius-sm)] border py-1.5 ${
                  mobileAddType === t.id
                    ? 'border-[var(--accent-strong)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                    : 'border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="mb-2.5 flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={mobileAddTitle}
              onChange={(e) => setMobileAddTitle(e.target.value)}
              placeholder={
                mobileAddType === 'quick'
                  ? 'Jot a thought...'
                  : mobileAddType === 'task'
                    ? 'Task title...'
                    : 'Checklist item...'
              }
              className="h-11 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={mobileDictation.toggle}
              aria-label={
                mobileDictation.listening
                  ? 'Stop voice dictation'
                  : 'Start voice dictation'
              }
              aria-pressed={mobileDictation.listening}
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border transition-colors ${
                mobileDictation.listening
                  ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)]/15 text-[var(--accent-terracotta)]'
                  : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {mobileDictation.listening ? (
                <Square className="h-4 w-4 fill-current stroke-[1.5]" />
              ) : (
                <Mic className="h-4 w-4 stroke-[1.5]" />
              )}
            </button>
          </div>
          {mobileDictation.listening || mobileDictation.error ? (
            <p
              className={`mb-2.5 font-mono text-[11px] ${
                mobileDictation.error
                  ? 'text-[var(--accent-terracotta)]'
                  : 'text-[var(--accent)]'
              }`}
            >
              {mobileDictation.error
                ? mobileDictation.error
                : mobileDictation.interimText
                  ? `Listening: "${mobileDictation.interimText}"`
                  : 'Listening… speak now'}
            </p>
          ) : null}
          {mobileAddType === 'task' ? (
            <input
              type="datetime-local"
              value={mobileAddDue}
              onChange={(e) => setMobileAddDue(e.target.value)}
              className="mb-3 h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--text)]"
            />
          ) : null}
          <button
            type="submit"
            className="h-11 w-full rounded-[var(--radius-sm)] bg-[var(--accent-strong)] font-mono text-xs font-medium text-[var(--on-accent)]"
          >
            Save
          </button>
        </form>
      </Sheet>

      {/* Mobile More Bottom Sheet */}
      <Sheet
        open={mobileMoreOpen}
        onClose={() => setMobileMoreOpen(false)}
        title="Tools & Settings"
      >
        <div className="space-y-3 font-mono text-xs">
          {/* Account & Sync card */}
          <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
            <div className="min-w-0">
              <p className="truncate font-serif text-sm font-medium text-[var(--text)]">
                {user
                  ? profile?.display_name || (profile ? `@${profile.handle}` : user.email)
                  : 'Local only'}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {user ? syncLabel : 'Sign in to sync across devices'}
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setProfileIsSetup(false);
                  setProfileDialogOpen(true);
                }}
                className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px] text-[var(--text)]"
              >
                Profile
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMoreOpen(false)}
                className="shrink-0 rounded-[var(--radius-sm)] bg-[var(--accent-strong)] px-3 py-1.5 text-[11px] font-medium text-[var(--on-accent)]"
              >
                Sign in
              </Link>
            )}
          </div>

          {/* Quick Theme Switcher */}
          <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-2">
            <span className="px-1.5 text-[11px] text-[var(--text-muted)]">Theme</span>
            <div className="flex gap-1">
              {(
                [
                  { id: 'evening', label: 'Evening' },
                  { id: 'paper', label: 'Paper' },
                  { id: 'system', label: 'System' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={(e) =>
                    updateSettings(
                      { theme: preset.id },
                      { clientX: e.clientX, clientY: e.clientY }
                    )
                  }
                  className={`rounded-[var(--radius-sm)] px-2.5 py-1 text-[11px] transition-colors ${
                    settings.theme === preset.id
                      ? 'bg-[var(--accent-strong)] text-[var(--on-accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                handleSelectSection('git');
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
            >
              <GitBranch className="h-4 w-4 stroke-[1.5]" />
              <span>Git Sandbox</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                handleSelectSection('git-inspector');
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
            >
              <FolderGit2 className="h-4 w-4 stroke-[1.5]" />
              <span>Git Inspector</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setAccessibilityOpen(true);
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
            >
              <SlidersHorizontal className="h-4 w-4 stroke-[1.5]" />
              <span>Settings &amp; All Themes</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setFeedbackOpen(true);
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--accent-peach)] hover:bg-[var(--bg-surface)]"
            >
              <MessageSquarePlus className="h-4 w-4 stroke-[1.5]" />
              <span>Send Feedback</span>
            </button>
          </div>
        </div>
      </Sheet>

      <CommandPalette
        open={paletteOpen}
        items={items}
        onClose={() => setPaletteOpen(false)}
        onStartCapture={focusCapture}
        onSelectSection={handleSelectSection}
        onToggleComplete={handleToggleComplete}
        onSetSearch={setSearchQuery}
        onToggleTheme={cycleTheme}
        onToggleLeftRail={() =>
          updateSettings({ showLeftRail: !settings.showLeftRail })
        }
        onToggleRightRail={() =>
          updateSettings({ showRightRail: !settings.showRightRail })
        }
        onOpenAccessibility={() => setAccessibilityOpen(true)}
        shortcuts={settings.shortcuts}
        onUpdateShortcuts={(next) => updateSettings({ shortcuts: next })}
      />

      <AccessibilityModal
        open={accessibilityOpen}
        settings={settings}
        onUpdate={updateSettings}
        onResetLayout={resetLayout}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onClose={() => setAccessibilityOpen(false)}
      />

      <FeedbackModal
        open={feedbackOpen}
        userEmail={user?.email ?? null}
        onClose={() => setFeedbackOpen(false)}
      />

      {user ? (
        <ProfileDialog
          open={profileDialogOpen}
          isSetup={profileIsSetup}
          userId={user.id}
          profile={profile}
          onSaved={(next) => setProfile(next)}
          onExportData={handleExportBackup}
          onDeletedAccount={() => {
            setProfile(null);
            router.push('/login');
          }}
          onClose={() => setProfileDialogOpen(false)}
        />
      ) : null}

      <ErrorToast />
    </div>
  );
}
```

### `src/app/api/ai/copilot/route.ts`

```ts
import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';
import {
  DAILY_AI_LIMIT,
  MAX_BODY_CHARS,
  MAX_NOTE_BODY_CHARS,
  MAX_PROMPT_CHARS,
  validateCopilotPayload,
} from '@/lib/ai/copilot-validation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface CopilotJsonResponse {
  reply: string;
  proposedBody?: string;
}

// Fallback in-memory counter if ai_usage table is not yet created in Supabase
const memoryUsage = new Map<string, number>();

async function checkAndIncrementDailyLimit(userId: string): Promise<{
  allowed: boolean;
  remaining: number;
}> {
  const dayUtc = new Date().toISOString().slice(0, 10);

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('ai_usage')
      .select('count')
      .eq('user_id', userId)
      .eq('day', dayUtc)
      .maybeSingle();

    if (!error) {
      const current = typeof data?.count === 'number' ? data.count : 0;
      if (current >= DAILY_AI_LIMIT) {
        return { allowed: false, remaining: 0 };
      }
      const nextCount = current + 1;
      await supabase
        .from('ai_usage')
        .upsert({ user_id: userId, day: dayUtc, count: nextCount });
      return {
        allowed: true,
        remaining: Math.max(0, DAILY_AI_LIMIT - nextCount),
      };
    }
  } catch {
    // Fall back to per-instance memory counter below
  }

  const key = `${userId}:${dayUtc}`;
  const current = memoryUsage.get(key) ?? 0;
  if (current >= DAILY_AI_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  const nextCount = current + 1;
  memoryUsage.set(key, nextCount);
  return {
    allowed: true,
    remaining: Math.max(0, DAILY_AI_LIMIT - nextCount),
  };
}

export async function POST(request: Request) {
  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: 'Unable to read request body.' },
      { status: 400 }
    );
  }

  if (rawText.length > MAX_BODY_CHARS) {
    return NextResponse.json(
      { error: `Request too large (max ${MAX_BODY_CHARS} characters).` },
      { status: 413 }
    );
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Sign in to use AI.' },
      { status: 401 }
    );
  }

  const validation = validateCopilotPayload(parsedRaw);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { prompt, history, activeNote, targetScope, workspaceSummary } =
    validation.data;

  const quota = await checkAndIncrementDailyLimit(user.id);
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `Quota reached for today (${DAILY_AI_LIMIT} requests). Resets at 00:00 UTC.`,
      },
      { status: 429 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error('[api/ai/copilot] GEMINI_API_KEY is not configured.');
    return NextResponse.json(
      { error: 'AI is not configured on this server.' },
      { status: 503 }
    );
  }

  let wasTruncated = false;
  let scopedBody = '';
  if (activeNote) {
    if (activeNote.body.length > MAX_NOTE_BODY_CHARS) {
      scopedBody = activeNote.body.slice(0, MAX_NOTE_BODY_CHARS);
      wasTruncated = true;
    } else {
      scopedBody = activeNote.body;
    }
  }

  const systemContext = [
    'You are the built-in AI assistant inside Knowted (a single-user local-first notes & code workspace).',
    'Be concise, practical, and accurate.',
    'If the user asks you to fix, edit, refactor, comment, or rewrite the provided target text, return the updated target text in `proposedBody` AND explain the change in `reply`.',
    'If the user is only asking a question or summary without wanting edits, omit `proposedBody` (or leave it empty).',
    workspaceSummary ? `Workspace summary: ${workspaceSummary}` : '',
    activeNote
      ? `Active Note Title: ${activeNote.title}\nTarget Scope: ${targetScope}\nDetected Language: ${activeNote.language}\nTarget Text:\n${scopedBody}`
      : 'No note is currently open.',
    history.length > 0
      ? `Recent conversation:\n${history
          .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text}`)
          .join('\n')}`
      : '',
    `User request: ${prompt}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const primaryModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  const fallbackModel =
    process.env.GEMINI_MODEL_FALLBACK?.trim() || 'gemini-3.5-flash-lite';
  const modelsToTry =
    fallbackModel && fallbackModel !== primaryModel
      ? [primaryModel, fallbackModel]
      : [primaryModel];

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
      null;
    let lastError: unknown = null;

    for (let i = 0; i < modelsToTry.length; i += 1) {
      const model = modelsToTry[i];
      try {
        response = await ai.models.generateContent({
          model,
          contents: systemContext,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    'Clear, concise explanation, answer, or summary for the user.',
                },
                proposedBody: {
                  type: Type.STRING,
                  description:
                    'Optional updated target text when the user requested an edit or fix.',
                },
              },
              required: ['reply'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        if (i === modelsToTry.length - 1) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastError ?? new Error('No Gemini response received.');
    }

    const modelText = response.text ?? '';
    try {
      const parsed = JSON.parse(modelText) as Partial<CopilotJsonResponse>;
      const baseReply = (parsed.reply ?? '').trim() || 'Done.';
      const reply = wasTruncated
        ? `Note was truncated to ${MAX_NOTE_BODY_CHARS.toLocaleString()} characters.\n\n${baseReply}`
        : baseReply;

      return NextResponse.json({
        reply,
        proposedBody:
          typeof parsed.proposedBody === 'string' &&
          parsed.proposedBody.trim().length > 0
            ? parsed.proposedBody
            : undefined,
      });
    } catch (parseErr) {
      console.error(
        '[api/ai/copilot] Failed to parse structured JSON response:',
        parseErr instanceof Error ? parseErr.message : 'parse error'
      );
      return NextResponse.json({
        reply: modelText.trim().slice(0, MAX_PROMPT_CHARS) || 'Done.',
        proposedBody: undefined,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'unknown error';
    const lowerMsg = msg.toLowerCase();
    const status =
      msg.includes('429') ||
      msg.includes('503') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('UNAVAILABLE') ||
      lowerMsg.includes('quota') ||
      lowerMsg.includes('high demand')
        ? 429
        : 502;
    console.error(`[api/ai/copilot] Provider error (status ${status}):`, msg);

    if (status === 429) {
      return NextResponse.json(
        { error: 'AI is busy. Try again in a minute.' },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: 'AI request failed.' },
      { status: 502 }
    );
  }
}
```
