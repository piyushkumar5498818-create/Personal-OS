'use client';

import { memo, useMemo, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Heading,
  Italic,
  LayoutGrid,
  List,
  Pin,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { formatTimestamp } from '@/lib/items/constants';
import type { Item } from '@/lib/types/item';

interface AppleNotesQuickProps {
  items: Item[];
  searchQuery: string;
  onCreateQuickNote: (title: string, body: string) => string;
  onUpdateItem: (
    id: string,
    patch: Partial<Pick<Item, 'title' | 'body' | 'is_completed'>>
  ) => void;
  onDeleteItem: (item: Item) => void;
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

export const AppleNotesQuick = memo(function AppleNotesQuick({
  items,
  searchQuery,
  onCreateQuickNote,
  onUpdateItem,
  onDeleteItem,
}: AppleNotesQuickProps) {
  const [viewMode, setViewMode] = useState<'split' | 'gallery'>('split');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => items[0]?.id ?? null
  );
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(() =>
    loadPinnedIds()
  );
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const q = searchQuery.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return items;
    return items.filter(
      (it) =>
        it.title.toLowerCase().includes(q) || it.body.toLowerCase().includes(q)
    );
  }, [items, q]);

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
    const newId = onCreateQuickNote('Untitled Note', '');
    setSelectedId(newId);
    if (viewMode === 'gallery') setViewMode('split');
  }

  function insertFormat(prefix: string, suffix = '') {
    if (!activeNote || !textareaRef.current) return;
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

  const checklistLines = useMemo(() => {
    if (!activeNote?.body) return [];
    return activeNote.body
      .split(/\r?\n/)
      .map((line, index) => ({ line, index }))
      .filter((entry) => /^\s*-\s*\[(?: |x|X)\]/.test(entry.line));
  }, [activeNote?.body]);

  function renderNoteCard(item: Item) {
    const isSelected = activeNote?.id === item.id;
    const isPinned = pinnedIds.has(item.id);
    const snippet =
      item.body
        .split(/\r?\n/)
        .find((l) => l.trim().length > 0)
        ?.trim() || 'No additional text';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          setSelectedId(item.id);
          if (viewMode === 'gallery') setViewMode('split');
        }}
        className={`w-full rounded-xl border p-3 text-left transition-colors ${
          viewMode === 'gallery'
            ? 'flex h-36 flex-col justify-between border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 hover:border-[var(--accent-gold)]'
            : isSelected
              ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)]/15'
              : 'border-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)]/60'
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

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-2 md:p-3">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        {/* Apple Notes Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-base font-medium text-[var(--ink-primary)]">
              Quick Notes
            </span>
            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-muted)]">
              {filtered.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors ${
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
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors ${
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
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-sage)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>New Note</span>
            </button>
          </div>
        </div>

        {viewMode === 'gallery' ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {filtered.length === 0 ? (
              <p className="py-12 text-center font-mono text-xs text-[var(--ink-muted)]">
                No quick notes yet. Click New Note to start writing.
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
            {/* Left Apple Notes List */}
            <div className="w-full shrink-0 overflow-y-auto border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/30 p-2 md:w-64 md:border-b-0 md:border-r">
              {filtered.length === 0 ? (
                <p className="px-2 py-8 text-center font-mono text-xs text-[var(--ink-muted)]">
                  No quick notes yet.
                </p>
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
                    {regularNotes.map(renderNoteCard)}
                  </div>
                </div>
              )}
            </div>

            {/* Right Apple Notes Editor */}
            {activeNote ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => insertFormat('## ')}
                      title="Heading"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Heading className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('**', '**')}
                      title="Bold"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Bold className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('*', '*')}
                      title="Italic"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Italic className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('\n- [ ] ')}
                      title="Add checklist item"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-transparent px-2 font-mono text-[11px] text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--accent-sage)]"
                    >
                      <CheckSquare className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Checklist</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => togglePin(activeNote.id)}
                      title={
                        pinnedIds.has(activeNote.id) ? 'Unpin note' : 'Pin note'
                      }
                      className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 font-mono text-[10px] transition-colors ${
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
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-transparent text-[var(--ink-muted)] hover:border-[var(--accent-terracotta)]/50 hover:text-[var(--accent-terracotta)]"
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

                  {checklistLines.length > 0 ? (
                    <div className="mt-3 space-y-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/40 p-2.5">
                      {checklistLines.map(({ line, index }) => {
                        const checked = /^\s*-\s*\[x\]/i.test(line);
                        const label = line
                          .replace(/^\s*-\s*\[(?: |x|X)\]\s*/, '')
                          .trim();
                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => toggleChecklistLine(index)}
                            className="flex w-full items-center gap-2 text-left text-xs"
                          >
                            {checked ? (
                              <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[var(--accent-sage)]" />
                            ) : (
                              <Square className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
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
                      })}
                    </div>
                  ) : null}

                  <textarea
                    ref={textareaRef}
                    value={activeNote.body}
                    onChange={(e) =>
                      onUpdateItem(activeNote.id, { body: e.target.value })
                    }
                    placeholder="Start writing..."
                    className="mt-3 min-h-[220px] flex-1 resize-none bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center p-6 font-mono text-xs text-[var(--ink-muted)]">
                Select a note or click New Note to start writing.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
