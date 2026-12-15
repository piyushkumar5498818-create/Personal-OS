'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Code2,
  Columns2,
  Eye,
  Folder as FolderIcon,
  Pencil,
  Terminal,
  Trash2,
} from 'lucide-react';
import {
  NoteBodyPreview,
  type HtmlPreviewPayload,
} from '@/components/code-block-renderer';
import { NoteAttachmentsStrip } from '@/components/note-attachments';
import type { TerminalOutputPayload } from '@/components/terminal-panel';
import {
  deleteNoteAttachment,
  savePastedImageLocally,
} from '@/lib/attachments/image-sync';
import { formatTimestamp } from '@/lib/items/constants';
import { getFolderOptions } from '@/lib/items/folders';
import type { Folder, Item } from '@/lib/types/item';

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
}: NoteEditorProps) {
  const [paneMode, setPaneMode] = useState<EditorPaneMode>('split');
  const [codeLang, setCodeLang] = useState('cpp');
  const [pastingImage, setPastingImage] = useState(false);
  const [editWidthPct, setEditWidthPct] = useState(50);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  function insertCodeBlock() {
    const el = textareaRef.current;
    const fenceOpen = `\`\`\`${codeLang}`;
    const snippet = `${fenceOpen}\n\n\`\`\``;

    if (!el) {
      const nextBody = note.body ? `${note.body}\n\n${snippet}` : snippet;
      onUpdate(note.id, { body: nextBody });
      return;
    }

    const start = el.selectionStart ?? note.body.length;
    const end = el.selectionEnd ?? note.body.length;
    const selected = note.body.slice(start, end);

    const prefix = start > 0 && note.body[start - 1] !== '\n' ? '\n\n' : '';
    const suffix =
      end < note.body.length && note.body[end] !== '\n' ? '\n\n' : '';

    const block = selected
      ? `${prefix}${fenceOpen}\n${selected}\n\`\`\`${suffix}`
      : `${prefix}${fenceOpen}\n\n\`\`\`${suffix}`;

    const nextBody =
      note.body.slice(0, start) + block + note.body.slice(end);
    onUpdate(note.id, { body: nextBody });

    const cursorPos = selected
      ? start + block.length
      : start + prefix.length + `${fenceOpen}\n`.length;

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursorPos, cursorPos);
    });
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
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          {onBackMobile ? (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Back to notes list"
              className="inline-flex h-8 items-center gap-1 border border-transparent px-2 font-mono text-xs text-[var(--ink-primary)] hover:border-[var(--border-hairline)] md:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Notes</span>
            </button>
          ) : null}

          <div className="flex items-center gap-1.5 border border-transparent px-2 py-1 hover:border-[var(--border-hairline)]">
            <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
            <select
              aria-label="Note folder"
              value={note.folder_id ?? ''}
              onChange={(e) =>
                onUpdate(note.id, {
                  folder_id: e.target.value ? e.target.value : null,
                })
              }
              className="max-w-[180px] bg-transparent font-mono text-[11px] text-[var(--ink-primary)] focus:outline-none"
            >
              <option value="">Root Directory</option>
              {folderOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.path}
                </option>
              ))}
            </select>
          </div>

          <span className="hidden font-mono text-[11px] text-[var(--ink-muted)] sm:inline">
            {pastingImage
              ? 'Compressing image...'
              : formatTimestamp(note.updated_at)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center border border-transparent transition-colors hover:border-[var(--border-hairline)]">
            <select
              aria-label="Code block language"
              value={codeLang}
              onChange={(e) => setCodeLang(e.target.value)}
              className="h-8 bg-transparent px-1.5 font-mono text-[11px] text-[var(--ink-muted)] focus:outline-none"
            >
              <option value="cpp">C++</option>
              <option value="c">C</option>
              <option value="python">Python</option>
              <option value="html">HTML</option>
              <option value="css">CSS</option>
              <option value="js">JS</option>
            </select>
            <button
              type="button"
              onClick={insertCodeBlock}
              className="inline-flex h-8 items-center gap-1.5 px-2.5 font-mono text-[11px] text-[var(--ink-primary)] hover:text-[var(--accent-sage)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <Code2 className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
              <span>Code</span>
            </button>
          </div>

          {onToggleTerminal ? (
            <button
              type="button"
              onClick={onToggleTerminal}
              title="Toggle Terminal"
              className="inline-flex h-8 items-center gap-1 border border-transparent px-2 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              <Terminal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span className="hidden sm:inline">Terminal</span>
            </button>
          ) : null}

          <div className="flex border border-transparent transition-colors hover:border-[var(--border-hairline)]">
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
                  className={`inline-flex h-8 items-center gap-1 px-2 font-mono text-[11px] transition-colors ${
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

          <button
            type="button"
            onClick={() => onDelete(note)}
            aria-label="Delete note"
            className="inline-flex h-8 w-8 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--accent-terracotta)]"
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
      <div ref={splitContainerRef} className="flex min-h-0 flex-1">
        {paneMode === 'edit' || paneMode === 'split' ? (
          <div
            style={
              paneMode === 'split'
                ? { width: `${editWidthPct}%` }
                : undefined
            }
            className={`flex min-h-0 flex-col ${
              paneMode === 'split'
                ? 'w-full lg:w-auto lg:shrink-0 lg:border-r lg:border-[var(--border-hairline)]'
                : 'flex-1'
            }`}
          >
            <textarea
              ref={textareaRef}
              value={note.body}
              onChange={(e) => onUpdate(note.id, { body: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const start = el.selectionStart;
                  const end = el.selectionEnd;
                  const nextBody =
                    note.body.slice(0, start) + '  ' + note.body.slice(end);
                  onUpdate(note.id, { body: nextBody });
                  requestAnimationFrame(() => {
                    el.setSelectionRange(start + 2, start + 2);
                  });
                }
              }}
              placeholder="Write notes in plain text or Markdown. Use Code for runnable snippets, or Cmd+V to paste screenshots..."
              aria-label="Note body"
              className="min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-[13px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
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
              body={note.body}
              stdinText={stdinText}
              onTerminalStart={onTerminalStart}
              onTerminalResult={onTerminalResult}
              onOpenHtmlPreview={onOpenHtmlPreview}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
