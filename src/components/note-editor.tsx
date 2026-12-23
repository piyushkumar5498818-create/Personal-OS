'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  Code2,
  Columns2,
  Eye,
  Folder as FolderIcon,
  History,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { AiTargetScope } from '@/components/copilot-panel';
import { Button, Dialog, Toast } from '@/components/ui';
import { extractCodeBlockAtCursor } from '@/lib/ai/line-diff';
import { detectNoteLanguage } from '@/lib/analytics/workspace-stats';

const CopilotPanel = dynamic(
  () => import('@/components/copilot-panel').then((m) => m.CopilotPanel),
  { ssr: false }
);
import {
  NoteBodyPreview,
  detectRawCodeLanguage,
  unwrapSingleFence,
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

type EditorPaneMode = 'edit' | 'split' | 'preview';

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
  const [paneMode, setPaneMode] = useState<EditorPaneMode>('split');
  const [codeLang, setCodeLang] = useState('cpp');
  const [pastingImage, setPastingImage] = useState(false);
  const [editWidthPct, setEditWidthPct] = useState(50);
  const [manualDraft, setManualDraft] = useState<{
    baseBody: string;
    value: string;
  } | null>(null);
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

  const unwrappedFence = useMemo(
    () => unwrapSingleFence(displayedBody),
    [displayedBody]
  );
  const editorText = unwrappedFence.isSingleFence
    ? unwrappedFence.innerCode
    : displayedBody;

  const lineCount = useMemo(
    () => Math.max(1, editorText.split('\n').length),
    [editorText]
  );

  function wrapVisibleText(nextVisible: string): string {
    if (!unwrappedFence.isSingleFence) {
      return nextVisible;
    }
    if (!nextVisible.trim() || /(?:^|\n)```/.test(nextVisible)) {
      return nextVisible;
    }
    const lang = unwrappedFence.lang || codeLang;
    return `\`\`\`${lang}\n${nextVisible}\n\`\`\``;
  }

  function commitBody(nextVisibleBody: string) {
    const wrapped = wrapVisibleText(nextVisibleBody);
    if (autoSave) {
      setManualDraft(null);
      onUpdate(note.id, { body: wrapped });
    } else {
      setManualDraft({ baseBody: note.body, value: wrapped });
    }
  }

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

  const hasSelection = selectionRange.end > selectionRange.start;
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
      return editorText.slice(selectionRange.start, selectionRange.end);
    }
    if (effectiveScope === 'code-block' && codeBlockAtCursor) {
      return codeBlockAtCursor.text;
    }
    return editorText;
  }, [
    effectiveScope,
    hasSelection,
    editorText,
    selectionRange.start,
    selectionRange.end,
    codeBlockAtCursor,
  ]);

  const noteLangLabel = useMemo(() => {
    if (effectiveScope === 'code-block' && codeBlockAtCursor) {
      return codeBlockAtCursor.language;
    }
    if (unwrappedFence.isSingleFence && unwrappedFence.lang) {
      return unwrappedFence.lang;
    }
    return detectNoteLanguage(note).key;
  }, [effectiveScope, codeBlockAtCursor, unwrappedFence, note]);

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

    const nextStored = wrapVisibleText(nextVisible);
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

    if (unwrappedFence.isSingleFence) {
      lang = unwrappedFence.lang || codeLang;
      code = unwrappedFence.innerCode;
      startLineOffset = 1;
    } else {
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
  }, [displayedBody, unwrappedFence, codeLang, note.title]);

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
    setSnippetLang(unwrappedFence.lang || codeLang);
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

    const existingBody = unwrappedFence.isSingleFence
      ? `\`\`\`${unwrappedFence.lang || codeLang}\n${unwrappedFence.innerCode}\n\`\`\``
      : displayedBody;
    const nextBody = `${existingBody.trimEnd()}\n\n${fenced}`;
    onUpdate(note.id, { body: nextBody });
    setManualDraft(null);
    setSnippetOpen(false);
  }

  function handleSplitDrag(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;

    function onMove(ev: PointerEvent) {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setEditWidthPct(Math.min(78, Math.max(22, Math.round(pct))));
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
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
              value={unwrappedFence.lang || codeLang}
              onChange={(nextLang) => {
                setCodeLang(nextLang);
                if (unwrappedFence.isSingleFence && unwrappedFence.innerCode.trim()) {
                  onUpdate(note.id, {
                    body: `\`\`\`${nextLang}\n${unwrappedFence.innerCode}\n\`\`\``,
                  });
                }
              }}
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

          <div className="flex items-center rounded-md bg-[var(--bg-canvas)]/80 p-0.5 border border-[var(--border-hairline)]/60">
            {(
              [
                { mode: 'edit' as EditorPaneMode, label: 'Edit', icon: Pencil },
                {
                  mode: 'split' as EditorPaneMode,
                  label: 'Split',
                  icon: Columns2,
                },
                {
                  mode: 'preview' as EditorPaneMode,
                  label: 'Preview',
                  icon: Eye,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = paneMode === tab.mode;
              return (
                <button
                  key={tab.mode}
                  type="button"
                  onClick={() => setPaneMode(tab.mode)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-mono text-[11px] transition-all duration-200 ${
                    tab.mode === 'split' ? 'hidden lg:inline-flex' : ''
                  } ${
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

      {/* Editor / Split / Preview Body with Resizable Divider */}
      <div ref={splitContainerRef} className="relative flex min-h-0 flex-1">
        {paneMode === 'edit' || paneMode === 'split' ? (
          <div
            style={
              paneMode === 'split'
                ? { width: `${editWidthPct}%` }
                : undefined
            }
            className={`relative flex min-h-0 flex-row ${
              paneMode === 'split'
                ? 'w-full lg:w-auto lg:shrink-0 lg:border-r lg:border-[var(--border-hairline)]'
                : 'flex-1'
            }`}
          >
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
        ) : null}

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

        {paneMode === 'split' ? (
          <div
            role="separator"
            aria-label="Resize edit and preview split"
            onPointerDown={handleSplitDrag}
            className="hidden w-[6px] -mx-[3px] shrink-0 cursor-col-resize items-stretch justify-center lg:flex"
          >
            <span className="w-[2px] bg-transparent transition-colors hover:bg-[var(--accent-sage)]" />
          </div>
        ) : null}

        {paneMode === 'preview' || paneMode === 'split' ? (
          <div
            className={`min-h-0 flex-1 overflow-y-auto p-4 ${
              paneMode === 'split' ? 'hidden lg:block' : ''
            }`}
          >
            <NoteBodyPreview
              body={displayedBody}
              title={note.title}
              fallbackLanguage={
                unwrappedFence.isSingleFence ? unwrappedFence.lang : undefined
              }
              stdinText={stdinText}
              breakpoints={Array.from(breakpoints).map((bp) =>
                unwrappedFence.isSingleFence ? bp + 1 : bp
              )}
              onTerminalStart={onTerminalStart}
              onTerminalResult={(res) => {
                if (unwrappedFence.isSingleFence && onTerminalResult) {
                  const adjusted = {
                    ...res,
                    traceSteps: res.traceSteps?.map((s) => ({
                      ...s,
                      line: Math.max(1, s.line - 1),
                    })),
                    callStack: res.callStack?.map((f) => ({
                      ...f,
                      line:
                        typeof f.line === 'number'
                          ? Math.max(1, f.line - 1)
                          : f.line,
                    })),
                  };
                  onTerminalResult(adjusted);
                } else {
                  onTerminalResult?.(res);
                }
              }}
              onOpenHtmlPreview={onOpenHtmlPreview}
            />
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
