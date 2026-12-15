'use client';

import { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CornerDownLeft,
  Folder as FolderIcon,
  PanelLeft,
  Trash2,
  X,
} from 'lucide-react';
import { FolderTree } from '@/components/folder-tree';
import { ItemRow } from '@/components/item-row';
import { ResizeHandle } from '@/components/resize-handle';
import { fromDatetimeLocalValue } from '@/lib/items/constants';
import {
  buildFolderPath,
  getFolderOptions,
  type FolderSelection,
} from '@/lib/items/folders';
import type { Folder, Item } from '@/lib/types/item';

interface TasksWorkspaceProps {
  tasks: Item[];
  folders: Folder[];
  nowMs: number;
  searchQuery: string;
  showNavigator: boolean;
  onToggleNavigator: () => void;
  explorerWidth: number;
  onExplorerWidthChange: (width: number) => void;
  onCreateTask: (input: {
    title: string;
    folderId: string | null;
    dueAt: string | null;
    syncToGcal: boolean;
  }) => void;
  onToggleComplete: (item: Item) => void;
  onUpdateItem: (
    id: string,
    patch: Partial<
      Pick<
        Item,
        'type' | 'title' | 'body' | 'folder_id' | 'due_at' | 'sync_to_gcal'
      >
    >
  ) => void;
  onDeleteItem: (item: Item) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (folderId: string, newName: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onClearCompleted: (completedIds: string[]) => void;
}

export function TasksWorkspace({
  tasks,
  folders,
  nowMs,
  searchQuery,
  showNavigator,
  onToggleNavigator,
  explorerWidth,
  onExplorerWidthChange,
  onCreateTask,
  onToggleComplete,
  onUpdateItem,
  onDeleteItem,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onClearCompleted,
}: TasksWorkspaceProps) {
  const [selectedFolder, setSelectedFolder] = useState<FolderSelection>('all');
  const [explicitFolderOverride, setExplicitFolderOverride] = useState<
    string | null | undefined
  >(undefined);
  const [draftTitle, setDraftTitle] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [syncToGcal, setSyncToGcal] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const taskFolders = useMemo(
    () => folders.filter((f) => f.section === 'checklists'),
    [folders]
  );

  const folderOptions = useMemo(
    () => getFolderOptions(taskFolders, 'checklists'),
    [taskFolders]
  );

  const effectiveTargetFolderId =
    explicitFolderOverride !== undefined
      ? explicitFolderOverride
      : selectedFolder === 'all' || selectedFolder === 'root'
        ? null
        : selectedFolder;

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const folderIds = new Set(taskFolders.map((f) => f.id));

    return tasks
      .filter((item) => {
        if (selectedFolder === 'root') {
          if (item.folder_id && folderIds.has(item.folder_id)) return false;
        } else if (selectedFolder !== 'all') {
          if (item.folder_id !== selectedFolder) return false;
        }

        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.is_completed !== b.is_completed) {
          return a.is_completed ? 1 : -1;
        }
        return Date.parse(b.updated_at) - Date.parse(a.updated_at);
      });
  }, [tasks, taskFolders, selectedFolder, searchQuery]);

  const completedVisible = useMemo(
    () => visibleTasks.filter((t) => t.is_completed),
    [visibleTasks]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) return;
    const dueIso = fromDatetimeLocalValue(dueAt);
    onCreateTask({
      title: trimmed,
      folderId: effectiveTargetFolderId,
      dueAt: dueIso,
      syncToGcal: Boolean(dueIso && syncToGcal),
    });
    setDraftTitle('');
    setDueAt('');
    setSyncToGcal(false);
  }

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      {/* Left Navigator Tree for Tasks & Checklists */}
      {showNavigator ? (
        <>
          <div
            style={{ '--explorer-w': `${explorerWidth}px` } as React.CSSProperties}
            className="flex max-h-[34dvh] min-h-0 w-full shrink-0 flex-col border-b border-[var(--border-hairline)] md:max-h-none md:w-[var(--explorer-w)] md:border-b-0 md:border-r"
          >
            <FolderTree
              section="checklists"
              folders={taskFolders}
              items={tasks}
              selectedFolder={selectedFolder}
              onSelectFolder={(sel) => {
                setSelectedFolder(sel);
                setExplicitFolderOverride(undefined);
              }}
              onCreateFolder={onCreateFolder}
              onRenameFolder={onRenameFolder}
              onDeleteFolder={(folderId) => {
                if (selectedFolder === folderId) {
                  setSelectedFolder('all');
                }
                onDeleteFolder(folderId);
              }}
              onCreateItemInFolder={(folderId) => {
                setSelectedFolder(folderId ?? 'root');
                setExplicitFolderOverride(folderId);
                requestAnimationFrame(() => inputRef.current?.focus());
              }}
              compact={explorerWidth < 255}
              onHideNavigator={onToggleNavigator}
              itemNoun="Task"
            />

            <div className="hidden p-3 font-mono text-[11px] leading-relaxed text-[var(--ink-muted)] md:block">
              Organize tasks &amp; checklists in nested folders or Root Directory, with optional due time and Google Calendar sync.
            </div>
          </div>

          <ResizeHandle
            label="Resize Tasks navigator"
            value={explorerWidth}
            min={160}
            max={440}
            direction="grow-right"
            onChange={onExplorerWidthChange}
          />
        </>
      ) : null}

      {/* Right Tasks Stream + Folder & Schedule Capture */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <form
          onSubmit={handleSubmit}
          style={{ padding: 'var(--space-panel)' }}
          className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {!showNavigator ? (
                <button
                  type="button"
                  onClick={onToggleNavigator}
                  title="Show Navigator"
                  className="hidden h-7 items-center gap-1 border border-transparent px-2 font-mono text-[11px] text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)] md:inline-flex"
                >
                  <PanelLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Navigator</span>
                </button>
              ) : null}
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                Viewing:{' '}
                <span className="text-[var(--ink-primary)]">
                  {selectedFolder === 'all'
                    ? 'All Tasks'
                    : selectedFolder === 'root'
                      ? 'Root Directory'
                      : buildFolderPath(taskFolders, selectedFolder)}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1">
              <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
              <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Save to
              </span>
              <select
                aria-label="Task destination folder"
                value={effectiveTargetFolderId ?? ''}
                onChange={(e) =>
                  setExplicitFolderOverride(
                    e.target.value ? e.target.value : null
                  )
                }
                className="max-w-[160px] bg-transparent font-mono text-[11px] text-[var(--ink-primary)] focus:outline-none"
              >
                <option value="">Root Directory</option>
                {folderOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.path}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Add task or checklist item..."
              aria-label="New task"
              className="h-10 min-w-0 flex-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draftTitle.trim()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>Add</span>
              <CornerDownLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="task-due-at"
                className="font-mono text-[11px] text-[var(--ink-muted)]"
              >
                Due
              </label>
              <input
                id="task-due-at"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => {
                  const next = e.target.value;
                  setDueAt(next);
                  if (!next && syncToGcal) {
                    setSyncToGcal(false);
                  }
                }}
                className="h-7 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px] text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
              />
              {dueAt ? (
                <button
                  type="button"
                  onClick={() => {
                    setDueAt('');
                    setSyncToGcal(false);
                  }}
                  aria-label="Clear due date"
                  className="inline-flex h-7 w-7 items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {completedVisible.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    onClearCompleted(completedVisible.map((item) => item.id))
                  }
                  className="inline-flex h-7 items-center gap-1 border border-transparent px-2 font-mono text-[11px] text-[var(--accent-terracotta)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]"
                >
                  <Trash2 className="h-3 w-3 stroke-[1.5]" />
                  <span>Clear {completedVisible.length} done</span>
                </button>
              ) : null}

              <button
                type="button"
                disabled={!dueAt}
                onClick={() => setSyncToGcal((prev) => !prev)}
                aria-pressed={syncToGcal}
                className={`inline-flex h-7 items-center gap-1.5 border px-2 font-mono text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                  syncToGcal
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Calendar className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Sync to Calendar</span>
              </button>
            </div>
          </div>
        </form>

        <div
          style={{ padding: 'var(--space-panel)' }}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {visibleTasks.length === 0 ? (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-10 text-center">
              <p className="font-serif text-base text-[var(--ink-primary)]">
                No tasks here yet.
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
                Add a task above or pick a folder from the Explorer tree.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              {visibleTasks.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  nowMs={nowMs}
                  folders={taskFolders}
                  onToggleComplete={onToggleComplete}
                  onUpdate={onUpdateItem}
                  onDelete={onDeleteItem}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
