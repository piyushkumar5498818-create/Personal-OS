'use client';

import { useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  FileText,
  Folder as FolderIcon,
  Pencil,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  ITEM_TYPE_LIST,
  ITEM_TYPE_META,
  formatDueAt,
  formatTimestamp,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from '@/lib/items/constants';
import { buildFolderPath, getFolderOptions } from '@/lib/items/folders';
import type { Folder, Item, ItemType } from '@/lib/types/item';

interface ItemRowProps {
  item: Item;
  nowMs?: number;
  folders?: Folder[];
  onToggleComplete: (item: Item) => void;
  onUpdate: (
    id: string,
    patch: Partial<
      Pick<
        Item,
        'type' | 'title' | 'body' | 'folder_id' | 'due_at' | 'sync_to_gcal'
      >
    >
  ) => void;
  onDelete: (item: Item) => void;
}

export function ItemRow({
  item,
  nowMs,
  folders,
  onToggleComplete,
  onUpdate,
  onDelete,
}: ItemRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);
  const [draftBody, setDraftBody] = useState(item.body);
  const [draftType, setDraftType] = useState<ItemType>(item.type);
  const [draftFolderId, setDraftFolderId] = useState<string>(
    item.folder_id ?? ''
  );
  const [draftDueAt, setDraftDueAt] = useState(
    toDatetimeLocalValue(item.due_at)
  );
  const [draftSyncGcal, setDraftSyncGcal] = useState(item.sync_to_gcal);

  const isCheckable = item.type === 'task' || item.type === 'shopping';
  const dueLabel = formatDueAt(item.due_at);
  const isOverdue = Boolean(
    nowMs &&
      item.due_at &&
      !item.is_completed &&
      Date.parse(item.due_at) < nowMs
  );

  function startEditing() {
    setDraftTitle(item.title);
    setDraftBody(item.body);
    setDraftType(item.type);
    setDraftFolderId(item.folder_id ?? '');
    setDraftDueAt(toDatetimeLocalValue(item.due_at));
    setDraftSyncGcal(item.sync_to_gcal);
    setIsEditing(true);
  }

  function saveEdit() {
    const cleanTitle = draftTitle.trim();
    const cleanBody = draftBody.trim();
    if (!cleanTitle && !cleanBody) {
      setIsEditing(false);
      return;
    }

    const nextDueAt =
      draftType === 'task' ? fromDatetimeLocalValue(draftDueAt) : null;

    onUpdate(item.id, {
      type: draftType,
      title: cleanTitle || cleanBody.split('\n')[0],
      body: cleanBody,
      folder_id:
        folders &&
        (draftType === 'task' ||
          draftType === 'shopping' ||
          draftType === 'note')
          ? draftFolderId || null
          : item.folder_id,
      due_at: nextDueAt,
      sync_to_gcal: Boolean(
        draftType === 'task' && nextDueAt && draftSyncGcal
      ),
    });
    setIsEditing(false);
  }

  if (isEditing) {
    return (
      <div className="bg-[var(--bg-surface)] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {ITEM_TYPE_LIST.map((entry) => (
              <button
                key={entry.type}
                type="button"
                onClick={() => {
                  setDraftType(entry.type);
                  if (entry.type !== 'task') {
                    setDraftSyncGcal(false);
                  }
                }}
                className={`border px-2 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                  draftType === entry.type
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {entry.shortLabel}
              </button>
            ))}
          </div>

          {folders &&
          (draftType === 'task' ||
            draftType === 'shopping' ||
            draftType === 'note') ? (
            <select
              aria-label="Folder"
              value={draftFolderId}
              onChange={(e) => setDraftFolderId(e.target.value)}
              className="h-7 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
            >
              <option value="">Root Directory</option>
              {getFolderOptions(
                folders,
                draftType === 'note' ? 'notes' : 'checklists'
              ).map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.path}
                </option>
              ))}
            </select>
          ) : null}

          {draftType === 'task' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="datetime-local"
                value={draftDueAt}
                onChange={(e) => {
                  const next = e.target.value;
                  setDraftDueAt(next);
                  if (!next) setDraftSyncGcal(false);
                }}
                aria-label="Due date and time"
                className="h-7 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
              />
              {draftDueAt ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftDueAt('');
                    setDraftSyncGcal(false);
                  }}
                  aria-label="Clear due date"
                  className="inline-flex h-7 w-7 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              ) : null}
              <button
                type="button"
                disabled={!draftDueAt}
                onClick={() => setDraftSyncGcal((prev) => !prev)}
                aria-pressed={draftSyncGcal}
                className={`inline-flex h-7 items-center gap-1 border px-2 font-mono text-[11px] disabled:cursor-not-allowed disabled:opacity-40 ${
                  draftSyncGcal
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Calendar className="h-3 w-3 stroke-[1.5]" />
                <span>Sync to Calendar</span>
              </button>
            </div>
          ) : null}
        </div>

        <input
          type="text"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              saveEdit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setIsEditing(false);
            }
          }}
          autoFocus
          placeholder="Title..."
          className="mb-2 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
        />

        <textarea
          rows={3}
          value={draftBody}
          onChange={(e) => setDraftBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              saveEdit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setIsEditing(false);
            }
          }}
          placeholder="Optional details or markdown notes..."
          className="mb-2 w-full resize-y border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
        />

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="inline-flex min-h-[36px] items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            onClick={saveEdit}
            className="inline-flex min-h-[36px] items-center gap-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            <Check className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Save</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        paddingLeft: 'var(--row-px)',
        paddingRight: 'var(--row-px)',
        paddingTop: 'var(--row-py)',
        paddingBottom: 'var(--row-py)',
      }}
      className="group flex items-start gap-3.5 transition-colors hover:bg-[var(--bg-surface)]"
    >
      <div className="pt-0.5">
        {isCheckable ? (
          <button
            type="button"
            onClick={() => onToggleComplete(item)}
            aria-label={item.is_completed ? 'Mark incomplete' : 'Mark complete'}
            className={`flex h-5 w-5 items-center justify-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
              item.is_completed
                ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)] text-[var(--on-accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--ink-muted)]'
            }`}
          >
            {item.is_completed ? <Check className="h-3.5 w-3.5 stroke-[2]" /> : null}
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="flex h-5 w-5 items-center justify-center text-[var(--accent-peach)]"
          >
            {item.type === 'quick' ? (
              <Zap className="h-3.5 w-3.5 stroke-[1.5]" />
            ) : (
              <FileText className="h-3.5 w-3.5 stroke-[1.5]" />
            )}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={startEditing}
          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
        >
          <p
            className={`break-words leading-snug ${
              item.type === 'note' ? 'font-serif text-base' : 'font-sans text-sm'
            } ${
              item.is_completed
                ? 'text-[var(--ink-muted)] line-through decoration-[var(--accent-terracotta)]'
                : 'font-medium text-[var(--ink-primary)]'
            }`}
          >
            {item.title || '(Untitled)'}
          </p>
          {item.body ? (
            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--ink-muted)]">
              {item.body}
            </p>
          ) : null}
        </button>

        <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1 border border-[var(--accent-peach)]/40 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[var(--accent-peach)]">
            {item.type === 'shopping' ? (
              <CheckSquare className="h-2.5 w-2.5 stroke-[1.5]" />
            ) : null}
            {ITEM_TYPE_META[item.type].shortLabel}
          </span>

          {folders && item.folder_id ? (
            <span className="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] text-[var(--accent-peach)]">
              <FolderIcon className="h-2.5 w-2.5 stroke-[1.5]" />
              <span>{buildFolderPath(folders, item.folder_id)}</span>
            </span>
          ) : null}

          {dueLabel ? (
            <span
              className={`border px-1.5 py-0.5 text-[10px] ${
                isOverdue
                  ? 'border-[var(--accent-gold)]/60 text-[var(--accent-gold)]'
                  : 'border-[var(--border-hairline)] text-[var(--ink-muted)]'
              }`}
            >
              {isOverdue ? `Overdue · ${dueLabel}` : `Due ${dueLabel}`}
            </span>
          ) : null}

          {item.type === 'task' && item.due_at ? (
            <button
              type="button"
              onClick={() =>
                onUpdate(item.id, { sync_to_gcal: !item.sync_to_gcal })
              }
              title={
                item.sync_to_gcal
                  ? 'Synced to Google Calendar — click to unlink'
                  : 'Click to sync this task to Google Calendar'
              }
              className={`inline-flex items-center gap-1 border px-1.5 py-0.5 text-[10px] transition-colors ${
                item.sync_to_gcal
                  ? 'border-[var(--accent-sage)]/60 text-[var(--accent-sage)]'
                  : 'border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Calendar className="h-2.5 w-2.5 stroke-[1.5]" />
              <span>
                {item.sync_to_gcal
                  ? item.gcal_event_id
                    ? 'In Calendar'
                    : 'Cal Pending'
                  : 'Sync Cal'}
              </span>
            </button>
          ) : null}

          <span>{formatTimestamp(item.updated_at)}</span>

          {item.sync_status === 'pending' ? (
            <span
              title="Saved locally in IndexedDB (pending cloud sync)"
              className="text-[var(--accent-gold)]"
            >
              Pending
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
        <button
          type="button"
          onClick={startEditing}
          aria-label="Edit item"
          className="inline-flex h-9 w-9 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:h-7 md:w-7"
        >
          <Pencil className="h-3.5 w-3.5 stroke-[1.5]" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          aria-label="Delete item"
          className="inline-flex h-9 w-9 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:h-7 md:w-7"
        >
          <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
        </button>
      </div>
    </div>
  );
}
