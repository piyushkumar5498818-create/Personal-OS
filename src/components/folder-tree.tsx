'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  FilePlus,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  GripVertical,
  HardDrive,
  Layers,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { FolderSelection } from '@/lib/items/folders';
import type { Folder, FolderSection, Item } from '@/lib/types/item';

interface FolderTreeProps {
  section: FolderSection;
  folders: Folder[];
  items: Item[];
  selectedFolder: FolderSelection;
  onSelectFolder: (selection: FolderSelection) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (folderId: string, newName: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onCreateItemInFolder: (folderId: string | null) => void;
  onImportDirectory?: (files: FileList, targetParentId: string | null) => void;
  importing?: boolean;
  compact?: boolean;
  fullHeightMobile?: boolean;
  desktopHeight?: number;
  onHideNavigator?: () => void;
  onDragStartNavigator?: () => void;
  itemNoun: string;
}

export const FolderTree = memo(function FolderTree({
  section,
  folders,
  items,
  selectedFolder,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateItemInFolder,
  onImportDirectory,
  importing = false,
  compact = false,
  fullHeightMobile = false,
  desktopHeight,
  onHideNavigator,
  onDragStartNavigator,
  itemNoun,
}: FolderTreeProps) {
  const [creatingParentId, setCreatingParentId] = useState<
    string | null | undefined
  >(undefined);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (importInputRef.current) {
      importInputRef.current.webkitdirectory = true;
    }
  }, [onImportDirectory]);

  const scopedFolders = useMemo(
    () => folders.filter((f) => f.section === section),
    [folders, section]
  );

  const {
    folderById,
    childrenByParent,
    recursiveCounts,
    rootCount,
    totalCount,
  } = useMemo(() => {
    const byId = new Map<string, Folder>();
    const children = new Map<string | null, Folder[]>();

    for (const f of scopedFolders) {
      byId.set(f.id, f);
    }

    for (const f of scopedFolders) {
      const key = f.parent_id && byId.has(f.parent_id) ? f.parent_id : null;
      const list = children.get(key) ?? [];
      list.push(f);
      children.set(key, list);
    }

    for (const list of children.values()) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    const directCounts = new Map<string, number>();
    let unfiled = 0;

    for (const item of items) {
      if (item.folder_id && byId.has(item.folder_id)) {
        directCounts.set(
          item.folder_id,
          (directCounts.get(item.folder_id) ?? 0) + 1
        );
      } else {
        unfiled += 1;
      }
    }

    const recCounts = new Map<string, number>();
    function countRecursive(id: string): number {
      const cached = recCounts.get(id);
      if (cached !== undefined) return cached;
      let sum = directCounts.get(id) ?? 0;
      for (const child of children.get(id) ?? []) {
        sum += countRecursive(child.id);
      }
      recCounts.set(id, sum);
      return sum;
    }

    for (const f of scopedFolders) {
      countRecursive(f.id);
    }

    return {
      folderById: byId,
      childrenByParent: children,
      recursiveCounts: recCounts,
      rootCount: unfiled,
      totalCount: items.length,
    };
  }, [scopedFolders, items]);

  const activeTargetFolderId =
    selectedFolder === 'all' || selectedFolder === 'root'
      ? null
      : selectedFolder;

  // Build clickable breadcrumb trail for current folder
  const breadcrumbs = useMemo(() => {
    const trail: Array<{ id: FolderSelection; label: string }> = [
      { id: 'all', label: `All ${itemNoun}s` },
    ];
    if (selectedFolder === 'root') {
      trail.push({ id: 'root', label: 'Root' });
      return trail;
    }
    if (selectedFolder !== 'all') {
      const chain: Folder[] = [];
      let cursor: string | null = selectedFolder;
      const visited = new Set<string>();
      while (cursor && !visited.has(cursor)) {
        visited.add(cursor);
        const f = folderById.get(cursor);
        if (!f) break;
        chain.push(f);
        cursor = f.parent_id;
      }
      for (const f of chain.reverse()) {
        trail.push({ id: f.id, label: f.name });
      }
    }
    return trail;
  }, [folderById, itemNoun, selectedFolder]);

  const visibleSubfolders =
    childrenByParent.get(
      selectedFolder === 'root' ? null : activeTargetFolderId
    ) ?? [];

  function submitNewFolder() {
    const trimmed = newFolderName.trim();
    if (!trimmed || creatingParentId === undefined) return;
    onCreateFolder(trimmed, creatingParentId);
    setNewFolderName('');
    setCreatingParentId(undefined);
  }

  function submitRename() {
    if (!renamingId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameFolder(renamingId, trimmed);
    }
    setRenamingId(null);
    setRenameDraft('');
  }

  function handleStepUp() {
    if (selectedFolder === 'all') return;
    if (selectedFolder === 'root') {
      onSelectFolder('all');
      return;
    }
    const current = folderById.get(selectedFolder);
    onSelectFolder(current?.parent_id ?? 'all');
  }

  return (
    <div
      style={
        desktopHeight
          ? ({ '--nav-h': `${desktopHeight}px` } as React.CSSProperties)
          : undefined
      }
      className={`border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] ${
        fullHeightMobile || desktopHeight
          ? 'flex min-h-0 flex-1 flex-col md:flex-none'
          : ''
      } ${desktopHeight ? 'md:h-[var(--nav-h)]' : ''}`}
    >
      {/* Top toolbar */}
      <div
        draggable={Boolean(onDragStartNavigator)}
        onDragStart={() => onDragStartNavigator?.()}
        title={
          onDragStartNavigator ? 'Drag Navigator to left or right side' : undefined
        }
        className={`flex items-center justify-between gap-1.5 px-2.5 py-2 ${
          onDragStartNavigator ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <span className="inline-flex items-center gap-1 truncate font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
          {onDragStartNavigator ? (
            <GripVertical className="h-3 w-3 shrink-0 stroke-[1.5] opacity-60" />
          ) : null}
          <span>Navigator</span>
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {onImportDirectory ? (
            <>
              <input
                ref={importInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onImportDirectory(e.target.files, activeTargetFolderId);
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={importing}
                onClick={() => importInputRef.current?.click()}
                title="Import folder hierarchy and files from Finder / Explorer"
                aria-label="Import folder"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-transparent px-2.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] disabled:opacity-50"
              >
                <FolderInput className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
                {!compact ? (
                  <span>{importing ? 'Importing' : 'Import'}</span>
                ) : null}
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setCreatingParentId(activeTargetFolderId);
              setNewFolderName('');
            }}
            title="New folder here"
            aria-label="New folder"
            className="inline-flex h-7 items-center gap-1 rounded-full border border-transparent px-2.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]"
          >
            <FolderPlus className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
            {!compact ? <span>Folder</span> : null}
          </button>
          <button
            type="button"
            onClick={() => onCreateItemInFolder(activeTargetFolderId)}
            title={`New ${itemNoun} here`}
            aria-label={`New ${itemNoun}`}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2.5 font-mono text-[11px] text-[var(--on-accent)] transition-opacity hover:opacity-90"
          >
            <FilePlus className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
            {!compact ? <span>{itemNoun}</span> : null}
          </button>
          {onHideNavigator ? (
            <button
              type="button"
              onClick={onHideNavigator}
              title="Hide Navigator"
              aria-label="Hide Navigator"
              className="hidden h-7 w-7 items-center justify-center rounded-full border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)] md:inline-flex"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Superficial Clickable Breadcrumbs */}
      <div className="flex items-center gap-1 overflow-x-auto border-y border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px]">
        {selectedFolder !== 'all' ? (
          <button
            type="button"
            onClick={handleStepUp}
            title="Go up one folder"
            aria-label="Go up one folder"
            className="mr-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-3 w-3 stroke-[1.5]" />
          </button>
        ) : null}
        {breadcrumbs.map((crumb, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <span key={crumb.id} className="flex shrink-0 items-center gap-1">
              {idx > 0 ? (
                <ChevronRight className="h-3 w-3 text-[var(--ink-muted)]" />
              ) : null}
              <button
                type="button"
                onClick={() => onSelectFolder(crumb.id)}
                className={`truncate max-w-[140px] transition-colors ${
                  isLast
                    ? 'font-medium text-[var(--accent-peach)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {crumb.label}
              </button>
            </span>
          );
        })}
      </div>

      {/* 1-Level Direct Subfolders */}
      <div
        className={`space-y-1 overflow-y-auto px-2 py-2 ${
          desktopHeight
            ? 'min-h-0 flex-1'
            : fullHeightMobile
              ? 'min-h-0 flex-1 md:flex-none md:max-h-56'
              : 'max-h-56'
        }`}
      >
        {selectedFolder === 'all' ? (
          <div className="grid grid-cols-2 gap-1 pb-1">
            <button
              type="button"
              onClick={() => onSelectFolder('all')}
              className="flex items-center justify-between rounded-full border border-[var(--accent-peach)]/60 bg-[color-mix(in_srgb,var(--accent-peach)_12%,transparent)] px-3 py-1.5 font-mono text-[11px] text-[var(--accent-peach)]"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Layers className="h-3 w-3 shrink-0 stroke-[1.5]" />
                <span className="truncate">All</span>
              </span>
              <span>{totalCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectFolder('root')}
              className="flex items-center justify-between rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-peach)]/60"
            >
              <span className="flex items-center gap-1.5 truncate">
                <HardDrive className="h-3 w-3 shrink-0 stroke-[1.5]" />
                <span className="truncate">Root</span>
              </span>
              <span className="text-[var(--ink-muted)]">{rootCount}</span>
            </button>
          </div>
        ) : null}

        {creatingParentId !== undefined ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitNewFolder();
            }}
            className="flex items-center gap-1 pb-1"
          >
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name..."
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setCreatingParentId(undefined);
                  setNewFolderName('');
                }
              }}
              className="h-7 min-w-0 flex-1 border border-[var(--accent-sage)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Create folder"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]"
            >
              <Check className="h-3 w-3 stroke-[1.5]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingParentId(undefined);
                setNewFolderName('');
              }}
              aria-label="Cancel folder"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-muted)]"
            >
              <X className="h-3 w-3 stroke-[1.5]" />
            </button>
          </form>
        ) : null}

        {visibleSubfolders.length === 0 ? (
          <p className="px-2 py-1.5 font-mono text-[10px] text-[var(--ink-muted)]">
            No subfolders here.
          </p>
        ) : (
          visibleSubfolders.map((folder) => {
            const count = recursiveCounts.get(folder.id) ?? 0;
            const hasChildren = (childrenByParent.get(folder.id)?.length ?? 0) > 0;
            const isRenaming = renamingId === folder.id;

            if (isRenaming) {
              return (
                <form
                  key={folder.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitRename();
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setRenamingId(null);
                        setRenameDraft('');
                      }
                    }}
                    className="h-7 min-w-0 flex-1 border border-[var(--accent-sage)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--ink-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Save folder name"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]"
                  >
                    <Check className="h-3 w-3 stroke-[1.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(null);
                      setRenameDraft('');
                    }}
                    aria-label="Cancel rename"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-muted)]"
                  >
                    <X className="h-3 w-3 stroke-[1.5]" />
                  </button>
                </form>
              );
            }

            return (
              <div
                key={folder.id}
                className="group flex items-center gap-1 rounded-lg border border-transparent px-2.5 transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]"
              >
                <button
                  type="button"
                  onClick={() => onSelectFolder(folder.id)}
                  className="flex min-h-[32px] min-w-0 flex-1 items-center gap-2 py-1 text-left text-xs font-medium text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
                >
                  <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
                  <span className="truncate">{folder.name}</span>
                  <span className="ml-auto shrink-0 font-mono text-[10px] text-[var(--ink-muted)]">
                    {count}
                  </span>
                  {hasChildren ? (
                    <ChevronRight className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                  ) : null}
                </button>

                <div className="flex shrink-0 items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(folder.id);
                      setRenameDraft(folder.name);
                    }}
                    title="Rename folder"
                    aria-label="Rename folder"
                    className="inline-flex h-6 w-6 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-3 w-3 stroke-[1.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFolder(folder.id)}
                    title="Delete folder (items move to Root)"
                    aria-label="Delete folder"
                    className="inline-flex h-6 w-6 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent-terracotta)]"
                  >
                    <Trash2 className="h-3 w-3 stroke-[1.5]" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});
