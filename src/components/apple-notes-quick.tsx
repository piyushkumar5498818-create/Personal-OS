'use client';

import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  FileCode2,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  Italic,
  LayoutGrid,
  List,
  Mic,
  Pin,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { UnifiedNoteEditor } from '@/components/unified-note-editor';
import { formatTimestamp } from '@/lib/items/constants';
import { useDictation } from '@/lib/speech/use-dictation';
import { EmptyState } from '@/components/ui';
import type { Folder, Item } from '@/lib/types/item';

interface AppleNotesQuickProps {
  items: Item[];
  notesFolders: Folder[];
  codebaseFolders: Folder[];
  searchQuery: string;
  onCreateQuickNote: (
    title: string,
    body: string,
    folderId: string | null
  ) => string;
  onUpdateItem: (
    id: string,
    patch: Partial<Pick<Item, 'title' | 'body' | 'folder_id' | 'is_completed'>>
  ) => void;
  onDeleteItem: (item: Item) => void;
  onCreateNotesFolder: (name: string, parentId: string | null) => void;
  onDeleteNotesFolder: (folderId: string) => void;
  onInsertToCodebases: (input: {
    mode: 'note' | 'folder';
    note?: Item;
    sourceFolderId?: string | null;
    targetCodebaseFolderId: string | null;
  }) => { foldersCreated: number; notesCreated: number };
  onCaptureToTask?: (input: {
    title: string;
    dueAt: string | null;
    type: 'task' | 'shopping';
  }) => void;
  onConvertNoteToTask?: (item: Item) => void;
  captureInputRef?: React.RefObject<HTMLTextAreaElement | null>;
}

interface ParsedCapturePreview {
  kind: 'note' | 'task' | 'shopping';
  cleanTitle: string;
  dueLabel: string | null;
  dueAtIso: string | null;
}

function parseInlineCapture(raw: string): ParsedCapturePreview {
  let text = raw.trim();
  let kind: 'note' | 'task' | 'shopping' = 'note';

  if (/^t:\s*/i.test(text)) {
    kind = 'task';
    text = text.replace(/^t:\s*/i, '');
  } else if (/^s:\s*/i.test(text)) {
    kind = 'shopping';
    text = text.replace(/^s:\s*/i, '');
  } else if (/^n:\s*/i.test(text)) {
    kind = 'note';
    text = text.replace(/^n:\s*/i, '');
  }

  let dueLabel: string | null = null;
  let dueAtIso: string | null = null;
  const now = new Date();
  const hasTomorrow = /\btomorrow\b/i.test(text);
  const hasToday = /\btoday\b/i.test(text);
  const timeMatch = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);

  if (hasTomorrow || hasToday || (timeMatch && (timeMatch[3] || timeMatch[2]))) {
    const target = new Date(now);
    if (hasTomorrow) {
      target.setDate(target.getDate() + 1);
    }
    let hours = 9;
    let mins = 0;
    if (timeMatch && (timeMatch[3] || timeMatch[2])) {
      hours = Number.parseInt(timeMatch[1], 10);
      mins = timeMatch[2] ? Number.parseInt(timeMatch[2], 10) : 0;
      const meridiem = timeMatch[3]?.toLowerCase();
      if (meridiem === 'pm' && hours < 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
    }
    if (hours >= 0 && hours <= 23 && mins >= 0 && mins <= 59) {
      target.setHours(hours, mins, 0, 0);
      dueAtIso = target.toISOString();
      dueLabel = `${hasTomorrow ? 'Tomorrow' : 'Today'} ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
      if (kind === 'note' && !/^n:\s*/i.test(raw.trim())) {
        kind = 'task';
      }
      text = text
        .replace(/\btomorrow\b/gi, '')
        .replace(/\btoday\b/gi, '')
        .replace(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
  }

  return { kind, cleanTitle: text, dueLabel, dueAtIso };
}

const PINNED_STORAGE_KEY = 'knowted:pinned-quick-v1';

function loadPinnedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(PINNED_STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

function savePinnedIds(ids: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore
  }
}

function detectCodeLanguageFromPaste(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length < 18 || trimmed.startsWith('```')) return null;
  if (/#include\s*<|using\s+namespace\s+std|std::cout|int\s+main\s*\(/.test(trimmed)) {
    return trimmed.includes('iostream') || trimmed.includes('std::') ? 'cpp' : 'c';
  }
  if (/^\s*(def\s+\w+\(|import\s+\w+|from\s+\w+\s+import|print\s*\()/m.test(trimmed)) {
    return 'python';
  }
  if (/<!DOCTYPE\s+html|<html[\s>]|<div[\s>]/i.test(trimmed)) {
    return 'html';
  }
  if (/^\s*(function\s+\w+|const\s+\w+\s*=|console\.log\()/m.test(trimmed)) {
    return 'javascript';
  }
  return null;
}

function looksLikeRawCode(text: string): boolean {
  return detectCodeLanguageFromPaste(text) !== null;
}

function collectDescendantIds(
  rootId: string,
  folders: Folder[]
): Set<string> {
  const set = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      if (f.parent_id && set.has(f.parent_id) && !set.has(f.id)) {
        set.add(f.id);
        added = true;
      }
    }
  }
  return set;
}

function renderInlineFormatted(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--ink-primary)]">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={i} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent-peach)]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={i}>{tok}</Fragment>;
  });
}

function CleanAppleNoteBody({
  body,
  onToggleChecklist,
}: {
  body: string;
  onToggleChecklist: (lineIndex: number) => void;
}) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  if (!body.trim()) {
    return (
      <p className="text-sm text-[var(--ink-muted)]">
        Empty note. Switch to Edit or paste code from any compiler.
      </p>
    );
  }

  // If entire pasted note is raw code without fences, show as clean Apple Notes code block
  const effectiveBody =
    !body.includes('```') && looksLikeRawCode(body)
      ? `\`\`\`${detectCodeLanguageFromPaste(body) ?? 'code'}\n${body.trim()}\n\`\`\``
      : body;

  const segments = effectiveBody.split(/(```[\s\S]*?```)/g);
  const segStartLines = segments.reduce<number[]>((acc, _, idx) => {
    if (idx === 0) return [0];
    const prevLines = segments[idx - 1].split(/\r?\n/).length - 1;
    return [...acc, acc[idx - 1] + prevLines];
  }, []);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--ink-primary)]">
      {segments.map((seg, segIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const nl = inner.indexOf('\n');
          const lang = nl >= 0 ? inner.slice(0, nl).trim() : 'code';
          const code = nl >= 0 ? inner.slice(nl + 1).trimEnd() : inner.trim();
          return (
            <div
              key={segIdx}
              className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                <span>{lang || 'code'}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(code);
                    setCopiedIdx(segIdx);
                    window.setTimeout(() => setCopiedIdx(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                >
                  {copiedIdx === segIdx ? (
                    <>
                      <Check className="h-3 w-3 text-[var(--accent-sage)]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[var(--ink-primary)]">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split(/\r?\n/);
        const baseLineIdx = segStartLines[segIdx] ?? 0;
        return (
          <div key={segIdx} className="space-y-1.5">
            {lines.map((rawLine, i) => {
              const lineIdx = baseLineIdx + i;
              const line = rawLine.trim();
              if (!line) return <div key={i} className="h-1.5" />;

              const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
              if (hMatch) {
                return (
                  <p
                    key={i}
                    className="pt-1 font-serif text-base font-semibold text-[var(--ink-primary)]"
                  >
                    {renderInlineFormatted(hMatch[2])}
                  </p>
                );
              }

              if (/^\s*-\s*\[(?: |x|X)\]/.test(rawLine)) {
                const checked = /^\s*-\s*\[x\]/i.test(rawLine);
                const label = rawLine
                  .replace(/^\s*-\s*\[(?: |x|X)\]\s*/, '')
                  .trim();
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onToggleChecklist(lineIdx)}
                    className="flex w-full items-center gap-2 text-left text-sm"
                  >
                    {checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-[var(--accent-sage)]" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                    )}
                    <span
                      className={
                        checked
                          ? 'text-[var(--ink-muted)] line-through'
                          : 'text-[var(--ink-primary)]'
                      }
                    >
                      {label || 'Empty item'}
                    </span>
                  </button>
                );
              }

              const bMatch = line.match(/^[-*]\s+(.+)$/);
              if (bMatch) {
                return (
                  <div key={i} className="flex items-start gap-2 pl-1">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-peach)]" />
                    <span>{renderInlineFormatted(bMatch[1])}</span>
                  </div>
                );
              }

              return <p key={i}>{renderInlineFormatted(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export const AppleNotesQuick = memo(function AppleNotesQuick({
  items,
  notesFolders,
  codebaseFolders,
  searchQuery,
  onCreateQuickNote,
  onUpdateItem,
  onDeleteItem,
  onCreateNotesFolder,
  onDeleteNotesFolder,
  onInsertToCodebases,
  onCaptureToTask,
  onConvertNoteToTask,
  captureInputRef,
}: AppleNotesQuickProps) {
  const [captureDraft, setCaptureDraft] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem('knowted:capture-draft-v1') ?? '';
    } catch {
      return '';
    }
  });

  const captureDraftRef = useRef(captureDraft);

  function updateCaptureDraft(next: string) {
    captureDraftRef.current = next;
    setCaptureDraft(next);
    if (typeof window !== 'undefined') {
      try {
        if (next) {
          window.localStorage.setItem('knowted:capture-draft-v1', next);
        } else {
          window.localStorage.removeItem('knowted:capture-draft-v1');
        }
      } catch {
        // ignore
      }
    }
  }

  const dictation = useDictation({
    onFinalText: (spoken) => {
      const current = captureDraftRef.current;
      const next = current.trim() ? `${current.trimEnd()} ${spoken}` : spoken;
      updateCaptureDraft(next);
    },
  });
  const [viewMode, setViewMode] = useState<'split' | 'gallery'>('split');
  const [visibleLimit, setVisibleLimit] = useState(80);
  const [editorMode, setEditorMode] = useState<'live' | 'raw'>('live');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    () => new Set()
  );
  const [newFolderParentId, setNewFolderParentId] = useState<
    string | null | undefined
  >(undefined);
  const [newFolderName, setNewFolderName] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(
    () => items[0]?.id ?? null
  );
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [mobileFoldersOpen, setMobileFoldersOpen] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(() =>
    loadPinnedIds()
  );

  // Insert to Codebases modal/bar state
  const [insertOpen, setInsertOpen] = useState(false);
  const [insertSourceMode, setInsertSourceMode] = useState<'note' | 'folder'>(
    'note'
  );
  const [targetCodebaseFolderId, setTargetCodebaseFolderId] = useState<
    string | null
  >(null);
  const [insertNotice, setInsertNotice] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const q = searchQuery.trim().toLowerCase();

  const filtered = useMemo(() => {
    const allowedFolderIds = selectedFolderId
      ? collectDescendantIds(selectedFolderId, notesFolders)
      : null;

    return items.filter((it) => {
      if (allowedFolderIds && (!it.folder_id || !allowedFolderIds.has(it.folder_id))) {
        return false;
      }
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) || it.body.toLowerCase().includes(q)
      );
    });
  }, [items, selectedFolderId, notesFolders, q]);

  const pinnedNotes = useMemo(
    () => filtered.filter((it) => pinnedIds.has(it.id)),
    [filtered, pinnedIds]
  );
  const regularNotes = useMemo(
    () => filtered.filter((it) => !pinnedIds.has(it.id)),
    [filtered, pinnedIds]
  );

  const activeNote =
    filtered.find((it) => it.id === selectedId) ?? filtered[0] ?? null;

  function togglePin(id: string) {
    setPinnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      savePinnedIds(next);
      return next;
    });
  }

  function handleCreateNew() {
    const newId = onCreateQuickNote('Untitled Note', '', selectedFolderId);
    setSelectedId(newId);
    setMobileEditorOpen(true);
    setEditorMode('live');
    if (viewMode === 'gallery') setViewMode('split');
  }

  function handleCreateFolderSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed || newFolderParentId === undefined) return;
    onCreateNotesFolder(trimmed, newFolderParentId);
    if (newFolderParentId) {
      setExpandedFolders((prev) => new Set([...prev, newFolderParentId]));
    }
    setNewFolderName('');
    setNewFolderParentId(undefined);
  }

  function insertFormat(prefix: string, suffix = '') {
    if (!activeNote || !textareaRef.current) return;
    setEditorMode('raw');
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const body = activeNote.body || '';
    const selected = body.slice(start, end);
    const nextBody =
      body.slice(0, start) + prefix + selected + suffix + body.slice(end);
    onUpdateItem(activeNote.id, { body: nextBody });
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + prefix.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  }

  function handlePasteCodeAware(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    if (!activeNote) return;
    const pasted = e.clipboardData.getData('text/plain');
    if (!pasted) return;
    const detectedLang = detectCodeLanguageFromPaste(pasted);
    if (!detectedLang) return;

    // Wrap pasted online-compiler code cleanly in a fenced code block
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const body = activeNote.body || '';
    const prefix = start > 0 && body[start - 1] !== '\n' ? '\n' : '';
    const wrapped = `${prefix}\`\`\`${detectedLang}\n${pasted.trimEnd()}\n\`\`\`\n`;
    const nextBody = body.slice(0, start) + wrapped + body.slice(end);
    onUpdateItem(activeNote.id, { body: nextBody });
    setEditorMode('live');
  }

  const activeNoteRef = useRef(activeNote);
  useEffect(() => {
    activeNoteRef.current = activeNote;
  }, [activeNote]);

  const noteBodyDictation = useDictation({
    onFinalText: (spoken) => {
      const target = activeNoteRef.current;
      if (!target) return;
      const next = target.body.trim()
        ? `${target.body.trimEnd()} ${spoken}`
        : spoken;
      onUpdateItem(target.id, { body: next });
    },
  });

  function toggleChecklistLine(lineIndex: number) {
    if (!activeNote) return;
    const lines = (activeNote.body || '').split(/\r?\n/);
    const line = lines[lineIndex];
    if (!line) return;
    if (/^\s*-\s*\[\s*\]/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s*)\[\s*\]/, '$1[x]');
    } else if (/^\s*-\s*\[x\]/i.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s*)\[x\]/i, '$1[ ]');
    }
    onUpdateItem(activeNote.id, { body: lines.join('\n') });
  }

  function handleRunInsertToCodebases() {
    if (insertSourceMode === 'note' && !activeNote) return;
    const result = onInsertToCodebases({
      mode: insertSourceMode,
      note: activeNote ?? undefined,
      sourceFolderId: selectedFolderId,
      targetCodebaseFolderId,
    });
    setInsertOpen(false);
    setInsertNotice(
      `Inserted ${result.notesCreated} note${result.notesCreated === 1 ? '' : 's'}${
        result.foldersCreated > 0 ? ` & ${result.foldersCreated} folder(s)` : ''
      } into Codebases`
    );
    window.setTimeout(() => setInsertNotice(null), 3500);
  }

  function renderFolderBranch(parentId: string | null, depth = 0) {
    const children = notesFolders
      .filter((f) => f.parent_id === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (children.length === 0) return null;

    return children.map((folder) => {
      const hasKids = notesFolders.some((f) => f.parent_id === folder.id);
      const isExpanded = expandedFolders.has(folder.id);
      const isSelected = selectedFolderId === folder.id;
      const count = items.filter((i) => i.folder_id === folder.id).length;

      return (
        <div key={folder.id}>
          <div
            style={{ paddingLeft: `${depth * 12 + 6}px` }}
            className={`group flex items-center gap-1 rounded-lg pr-1.5 py-1 text-xs transition-colors ${
              isSelected
                ? 'bg-[var(--accent-sage)]/15 text-[var(--accent-sage)]'
                : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]'
            }`}
          >
            <button
              type="button"
              onClick={() =>
                setExpandedFolders((prev) => {
                  const next = new Set(prev);
                  if (next.has(folder.id)) next.delete(folder.id);
                  else next.add(folder.id);
                  return next;
                })
              }
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[var(--ink-muted)]"
            >
              {hasKids ? (
                isExpanded ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setSelectedFolderId(folder.id)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            >
              <FolderIcon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />
              <span className="truncate">{folder.name}</span>
            </button>
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">
              {count}
            </span>
            <button
              type="button"
              onClick={() => setNewFolderParentId(folder.id)}
              title="Add subfolder"
              aria-label={`Add subfolder inside ${folder.name}`}
              className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] opacity-100 transition-opacity hover:text-[var(--accent)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
            >
              <FolderPlus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedFolderId === folder.id) setSelectedFolderId(null);
                onDeleteNotesFolder(folder.id);
              }}
              title="Delete folder"
              aria-label={`Delete folder ${folder.name}`}
              className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] opacity-100 transition-opacity hover:text-[var(--danger)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
          {isExpanded ? renderFolderBranch(folder.id, depth + 1) : null}
        </div>
      );
    });
  }

  function renderNoteCard(item: Item) {
    const isSelected = activeNote?.id === item.id;
    const isPinned = pinnedIds.has(item.id);
    const snippet =
      item.body
        .split(/\r?\n/)
        .find((l) => l.trim().length > 0 && !l.trim().startsWith('```'))
        ?.trim() || 'Code / Empty note';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          setSelectedId(item.id);
          setMobileEditorOpen(true);
          if (viewMode === 'gallery') setViewMode('split');
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus();
          } else if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            onDeleteItem(item);
          }
        }}
        className={`kt-row-enter w-full rounded-[var(--radius-sm)] border p-3 text-left transition-colors ${
          viewMode === 'gallery'
            ? 'flex h-36 flex-col justify-between border-[var(--border)] bg-[var(--bg-surface)]/70 hover:border-[var(--accent)]'
            : isSelected
              ? 'border-[var(--accent)] bg-[var(--bg-raised)]'
              : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--bg-surface)]/60'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate font-serif text-sm font-medium text-[var(--ink-primary)]">
              {item.title || 'Untitled Note'}
            </span>
            {isPinned ? (
              <Pin className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />
            ) : null}
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-[var(--ink-muted)]">
            {snippet}
          </p>
        </div>
        <p className="mt-2 font-mono text-[10px] text-[var(--ink-muted)]">
          {formatTimestamp(item.updated_at || item.created_at)}
        </p>
      </button>
    );
  }

  const parsedCapture = useMemo(
    () => parseInlineCapture(captureDraft),
    [captureDraft]
  );

  function handleSubmitCapture() {
    dictation.stop();
    const trimmed = captureDraft.trim();
    if (!trimmed) return;
    if (
      (parsedCapture.kind === 'task' || parsedCapture.kind === 'shopping') &&
      onCaptureToTask
    ) {
      onCaptureToTask({
        title: parsedCapture.cleanTitle || trimmed,
        dueAt: parsedCapture.dueAtIso,
        type: parsedCapture.kind,
      });
      setInsertNotice(
        parsedCapture.kind === 'shopping'
          ? 'Added to Checklist'
          : parsedCapture.dueLabel
            ? `Task scheduled (${parsedCapture.dueLabel})`
            : 'Added to Today'
      );
      window.setTimeout(() => setInsertNotice(null), 2400);
    } else {
      const lines = (parsedCapture.cleanTitle || trimmed).split('\n');
      const id = onCreateQuickNote(
        lines[0] || 'Quick note',
        lines.slice(1).join('\n'),
        selectedFolderId
      );
      setSelectedId(id);
    }
    updateCaptureDraft('');
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)]">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Capture Top Bar */}
        <div
          className={`${
            mobileEditorOpen && activeNote ? 'hidden md:flex' : 'flex'
          } flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5`}
        >
          <div className="flex items-center gap-2.5">
            <span className="hidden font-serif text-lg font-medium text-[var(--ink-primary)] md:inline">
              Capture
            </span>
            <span className="hidden rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-muted)] md:inline-block">
              {filtered.length}
            </span>
            <button
              type="button"
              onClick={() => setMobileFoldersOpen((prev) => !prev)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[11px] transition-colors md:hidden ${
                mobileFoldersOpen || selectedFolderId !== null
                  ? 'border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
              }`}
            >
              <FolderIcon className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>
                {selectedFolderId
                  ? notesFolders.find((f) => f.id === selectedFolderId)?.name || 'Folder'
                  : 'Folders'}
              </span>
            </button>
            {insertNotice ? (
              <span className="pos-flow-in rounded-md bg-[var(--accent-sage)]/15 px-2.5 py-0.5 font-mono text-[10px] text-[var(--accent-sage)]">
                {insertNotice}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeNote && onConvertNoteToTask ? (
              <button
                type="button"
                onClick={() => onConvertNoteToTask(activeNote)}
                className="hidden items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] hover:text-[var(--accent-sage)] md:inline-flex"
                title="Turn active capture into a Today task"
              >
                <CheckSquare className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
                <span>Turn into Task</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                setInsertSourceMode(
                  selectedFolderId ? 'folder' : 'note'
                );
                setInsertOpen((prev) => !prev);
              }}
              className="hidden items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-peach)] hover:text-[var(--accent-peach)] md:inline-flex"
              title="Move active capture or folder into Notes"
            >
              <FolderInput className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
              <span>Move to Notes</span>
            </button>

            <div className="hidden items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 font-mono text-[10px] md:flex">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
                  viewMode === 'split'
                    ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <List className="h-3 w-3 stroke-[1.5]" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
                  viewMode === 'gallery'
                    ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <LayoutGrid className="h-3 w-3 stroke-[1.5]" />
                <span>Gallery</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCreateNew}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent-strong)] px-3 font-mono text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>New Note</span>
            </button>
          </div>
        </div>

        {/* Inline Capture Bar with Live Prefix & Time Chips */}
        <div
          className={`${
            mobileEditorOpen && activeNote ? 'hidden md:block' : 'block'
          } border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3`}
        >
          <div className="mx-auto max-w-3xl rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 focus-within:border-[var(--accent)]">
            <div className="flex items-start gap-2">
              <textarea
                ref={captureInputRef}
                rows={1}
                value={captureDraft}
                onChange={(e) => updateCaptureDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmitCapture();
                  } else if (e.key === 'Escape') {
                    updateCaptureDraft('');
                  }
                }}
                placeholder="Capture a thought… (t:, s:, n:)"
                className="min-h-[26px] flex-1 resize-none bg-transparent text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none md:text-sm"
              />
              <button
                type="button"
                onClick={dictation.toggle}
                aria-label={
                  dictation.listening ? 'Stop voice dictation' : 'Start voice dictation'
                }
                aria-pressed={dictation.listening}
                title={
                  dictation.listening ? 'Stop dictation' : 'Dictate capture'
                }
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  dictation.listening
                    ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)]/15 text-[var(--accent-terracotta)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {dictation.listening ? (
                  <Square className="h-3.5 w-3.5 fill-current stroke-[1.5]" />
                ) : (
                  <Mic className="h-4 w-4 stroke-[1.5]" />
                )}
              </button>
            </div>
            {dictation.listening || dictation.error ? (
              <p
                className={`mt-1.5 font-mono text-[11px] ${
                  dictation.error
                    ? 'text-[var(--accent-terracotta)]'
                    : 'text-[var(--accent-sage)]'
                }`}
              >
                {dictation.error
                  ? dictation.error
                  : dictation.interimText || 'Listening…'}
              </p>
            ) : null}
            {captureDraft.trim() ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/15 px-2 py-0.5 font-mono text-[10px] text-[var(--accent-sage)]">
                    {parsedCapture.kind === 'task'
                      ? 'Task'
                      : parsedCapture.kind === 'shopping'
                        ? 'Checklist'
                        : 'Note'}
                  </span>
                  {parsedCapture.dueLabel ? (
                    <span className="rounded-md border border-[var(--accent-peach)]/40 bg-[var(--accent-peach)]/15 px-2 py-0.5 font-mono text-[10px] text-[var(--accent-peach)]">
                      {parsedCapture.dueLabel}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={handleSubmitCapture}
                  className="rounded-md bg-[var(--accent-strong)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
                >
                  Save
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Insert to Codebases Picker Drawer */}
        {insertOpen ? (
          <div className="pos-flow-in flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-4 py-2.5 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-[var(--ink-muted)]">Source:</span>
              <button
                type="button"
                onClick={() => setInsertSourceMode('note')}
                className={`rounded-md border px-2.5 py-0.5 text-[11px] ${
                  insertSourceMode === 'note'
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                }`}
              >
                Active Note
              </button>
              <button
                type="button"
                onClick={() => setInsertSourceMode('folder')}
                className={`rounded-md border px-2.5 py-0.5 text-[11px] ${
                  insertSourceMode === 'folder'
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                }`}
              >
                {selectedFolderId ? 'Selected Folder Tree' : 'All Notes & Folders'}
              </button>

              <span className="ml-2 text-[11px] text-[var(--ink-muted)]">
                Target Directory in Codebases:
              </span>
              <select
                value={targetCodebaseFolderId ?? ''}
                onChange={(e) =>
                  setTargetCodebaseFolderId(e.target.value || null)
                }
                className="h-7 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[11px] text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
              >
                <option value="">Root Directory (Codebases)</option>
                {codebaseFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunInsertToCodebases}
                className="rounded-md bg-[var(--accent-peach)] px-3 py-1 text-[11px] font-medium text-[#1B1815]"
              >
                Insert Now
              </button>
              <button
                type="button"
                onClick={() => setInsertOpen(false)}
                className="rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {viewMode === 'gallery' ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {filtered.length === 0 ? (
              <p className="py-12 text-center font-mono text-xs text-[var(--ink-muted)]">
                No notes yet. Click New Note to start writing or pasting code.
              </p>
            ) : (
              <div className="space-y-4">
                {pinnedNotes.length > 0 ? (
                  <div>
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-gold)]">
                      Pinned
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {pinnedNotes.map(renderNoteCard)}
                    </div>
                  </div>
                ) : null}
                <div>
                  {pinnedNotes.length > 0 ? (
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      Notes
                    </p>
                  ) : null}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {regularNotes.map(renderNoteCard)}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Left Apple Notes Folders + Notes List */}
            <div
              className={`${
                mobileEditorOpen && activeNote ? 'hidden md:flex' : 'flex'
              } min-h-0 w-full flex-1 flex-col border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/20 md:flex-none md:border-b-0 ${
                filtered.length === 0 && !activeNote
                  ? 'md:w-full'
                  : 'md:w-80 md:border-r'
              }`}
            >
              {/* Folders & Subfolders Tree (collapsible on mobile, always accessible on desktop) */}
              <div
                className={`${
                  mobileFoldersOpen ? 'block' : 'hidden md:block'
                } border-b border-[var(--border-hairline)] p-2`}
              >
                <div className="mb-1 flex items-center justify-between px-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Folders
                  </span>
                  <button
                    type="button"
                    onClick={() => setNewFolderParentId(null)}
                    title="New Folder"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                  >
                    <FolderPlus className="h-3 w-3" />
                    <span>Folder</span>
                  </button>
                </div>

                {newFolderParentId !== undefined ? (
                  <form
                    onSubmit={handleCreateFolderSubmit}
                    className="mb-1.5 flex items-center gap-1 px-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder={
                        newFolderParentId ? 'Subfolder name...' : 'Folder name...'
                      }
                      className="h-7 min-w-0 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-[var(--accent-sage)] px-2 py-1 font-mono text-[10px] text-[var(--on-accent)]"
                    >
                      Add
                    </button>
                  </form>
                ) : null}

                <button
                  type="button"
                  onClick={() => setSelectedFolderId(null)}
                  className={`flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1 text-left text-xs ${
                    selectedFolderId === null
                      ? 'bg-[var(--accent-strong)] text-[var(--on-accent)]'
                      : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <span>All Notes</span>
                  <span
                    className={`font-mono text-[10px] ${
                      selectedFolderId === null
                        ? 'text-[var(--on-accent)] opacity-90'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {items.length}
                  </span>
                </button>
                <div className="mt-0.5 max-h-36 space-y-0.5 overflow-y-auto">
                  {renderFolderBranch(null)}
                </div>
              </div>

              {/* Notes List */}
              <div className="min-h-0 flex-1 overflow-y-auto p-3 md:p-2">
                {filtered.length === 0 ? (
                  <div className="mx-auto max-w-md py-8 md:py-16">
                    <EmptyState
                      title="Nothing captured yet"
                      description="Type above or tap + to capture a quick note, task, or checklist."
                      actionLabel="New Capture"
                      onAction={handleCreateNew}
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pinnedNotes.length > 0 ? (
                      <div className="space-y-1">
                        <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-gold)]">
                          Pinned
                        </p>
                        {pinnedNotes.map(renderNoteCard)}
                      </div>
                    ) : null}
                    <div className="space-y-1">
                      {pinnedNotes.length > 0 ? (
                        <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                          Notes
                        </p>
                      ) : null}
                      {regularNotes.slice(0, visibleLimit).map(renderNoteCard)}
                      {regularNotes.length > visibleLimit ? (
                        <button
                          type="button"
                          onClick={() => setVisibleLimit((prev) => prev + 80)}
                          className="w-full py-2 text-center font-mono text-[11px] text-[var(--accent)] hover:underline"
                        >
                          Show 80 more ({regularNotes.length - visibleLimit} remaining)
                        </button>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Apple Notes Editor + Clean Code View */}
            {activeNote ? (
              <div
                className={`${
                  mobileEditorOpen ? 'flex' : 'hidden md:flex'
                } min-h-0 flex-1 flex-col`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setMobileEditorOpen(false)}
                      className="mr-1 inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-[11px] text-[var(--ink-primary)] md:hidden"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (editorMode === 'live') {
                          document.execCommand('bold');
                        } else {
                          insertFormat('**', '**');
                        }
                      }}
                      title="Bold (Cmd+B)"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Bold className="h-3.5 w-3.5 stroke-[2]" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (editorMode === 'live') {
                          document.execCommand('italic');
                        } else {
                          insertFormat('*', '*');
                        }
                      }}
                      title="Italic (Cmd+I)"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Italic className="h-3.5 w-3.5 stroke-[2]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeNote) return;
                        const next = `${activeNote.body.trimEnd()}${activeNote.body.trim() ? '\n\n' : ''}\`\`\`cpp\n\n\`\`\``;
                        onUpdateItem(activeNote.id, { body: next });
                      }}
                      title="Insert code snippet"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Code2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeNote) return;
                        const next = `${activeNote.body.trimEnd()}${activeNote.body.trim() ? '\n' : ''}- [ ] `;
                        onUpdateItem(activeNote.id, { body: next });
                      }}
                      title="Add checklist item"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-transparent px-2 font-mono text-[11px] text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--accent-sage)]"
                    >
                      <CheckSquare className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span className="hidden sm:inline">Checklist</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={noteBodyDictation.toggle}
                      aria-label={
                        noteBodyDictation.listening
                          ? 'Stop voice dictation'
                          : 'Start voice dictation'
                      }
                      aria-pressed={noteBodyDictation.listening}
                      title={
                        noteBodyDictation.listening
                          ? 'Stop dictation'
                          : 'Dictate into note'
                      }
                      className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-[10px] transition-colors ${
                        noteBodyDictation.listening
                          ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)]/15 text-[var(--accent-terracotta)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {noteBodyDictation.listening ? (
                        <Square className="h-2.5 w-2.5 fill-current" />
                      ) : (
                        <Mic className="h-3 w-3" />
                      )}
                      <span className="hidden sm:inline">
                        {noteBodyDictation.listening ? 'Stop' : 'Dictate'}
                      </span>
                    </button>

                    <div className="flex items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() => setEditorMode('live')}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                          editorMode === 'live'
                            ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        <span>Live</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorMode('raw')}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                          editorMode === 'raw'
                            ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        <FileCode2 className="h-2.5 w-2.5" />
                        <span>Raw</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePin(activeNote.id)}
                      title={
                        pinnedIds.has(activeNote.id) ? 'Unpin note' : 'Pin note'
                      }
                      className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 font-mono text-[10px] transition-colors ${
                        pinnedIds.has(activeNote.id)
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                          : 'border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Pin className="h-3 w-3 stroke-[1.5]" />
                      <span>
                        {pinnedIds.has(activeNote.id) ? 'Pinned' : 'Pin'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(activeNote)}
                      title="Delete note"
                      aria-label="Delete note"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] hover:border-[var(--accent-terracotta)]/50 hover:text-[var(--accent-terracotta)]"
                    >
                      <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                  </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4">
                  <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                    {formatTimestamp(
                      activeNote.updated_at || activeNote.created_at
                    )}
                  </p>
                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) =>
                      onUpdateItem(activeNote.id, { title: e.target.value })
                    }
                    placeholder="Title"
                    className="mt-1 bg-transparent font-serif text-xl font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  />

                  {noteBodyDictation.listening || noteBodyDictation.error ? (
                    <p
                      className={`mt-1.5 font-mono text-[11px] ${
                        noteBodyDictation.error
                          ? 'text-[var(--accent-terracotta)]'
                          : 'text-[var(--accent-sage)]'
                      }`}
                    >
                      {noteBodyDictation.error
                        ? noteBodyDictation.error
                        : noteBodyDictation.interimText || 'Listening…'}
                    </p>
                  ) : null}

                  {editorMode === 'live' ? (
                    <div className="-mx-4 mt-2 flex-1">
                      <UnifiedNoteEditor
                        body={activeNote.body}
                        onChangeBody={(nextBody) =>
                          onUpdateItem(activeNote.id, { body: nextBody })
                        }
                        showLineNumbers={false}
                      />
                    </div>
                  ) : (
                    <textarea
                      ref={textareaRef}
                      value={activeNote.body}
                      onChange={(e) =>
                        onUpdateItem(activeNote.id, { body: e.target.value })
                      }
                      onPaste={handlePasteCodeAware}
                      placeholder="Write notes or paste code directly from any online compiler..."
                      className="mt-3 min-h-[240px] flex-1 resize-none bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                    />
                  )}
                </div>
              </div>
            ) : filtered.length > 0 ? (
              <div className="hidden flex-1 items-center justify-center p-6 font-mono text-xs text-[var(--ink-muted)] md:flex">
                Select a capture to view or edit.
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
});
