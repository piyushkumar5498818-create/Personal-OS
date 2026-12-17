'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FilePlus,
  Folder as FolderIcon,
  FolderInput,
  FolderOpen,
  FolderPlus,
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
  onHideNavigator?: () => void;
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
  onHideNavigator,
  itemNoun,
}: FolderTreeProps) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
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

  const { childrenByParent, directCounts, rootCount, totalCount } =
    useMemo(() => {
      const folderIds = new Set(scopedFolders.map((f) => f.id));
      const children = new Map<string | null, Folder[]>();

      for (const f of scopedFolders) {
        const key = f.parent_id && folderIds.has(f.parent_id) ? f.parent_id : null;
        const list = children.get(key) ?? [];
        list.push(f);
        children.set(key, list);
      }

      for (const list of children.values()) {
        list.sort((a, b) => a.name.localeCompare(b.name));
      }

      const counts = new Map<string, number>();
      let unfiled = 0;

      for (const item of items) {
        if (item.folder_id && folderIds.has(item.folder_id)) {
          counts.set(item.folder_id, (counts.get(item.folder_id) ?? 0) + 1);
        } else {
          unfiled += 1;
        }
      }

      return {
        childrenByParent: children,
        directCounts: counts,
        rootCount: unfiled,
        totalCount: items.length,
      };
    }, [scopedFolders, items]);

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function submitNewFolder() {
    const trimmed = newFolderName.trim();
    if (!trimmed || creatingParentId === undefined) return;
    onCreateFolder(trimmed, creatingParentId);
    if (creatingParentId) {
      setCollapsedIds((prev) => {
        const next = new Set(prev);
        next.delete(creatingParentId);
        return next;
      });
    }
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

  function renderInlineFolderForm(parentId: string | null, depth: number) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitNewFolder();
        }}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        className="flex items-center gap-1 py-1 pr-1.5"
      >
        <FolderPlus className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
        <input
          type="text"
          autoFocus
          value={newFolderName}
          onChange={(e) => setNewFolderName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setCreatingParentId(undefined);
              setNewFolderName('');
            }
          }}
          placeholder={parentId ? 'Subfolder name...' : 'New folder name...'}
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
          aria-label="Cancel new folder"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3 w-3 stroke-[1.5]" />
        </button>
      </form>
    );
  }

  function renderBranch(parentId: string | null, depth: number) {
    const branch = childrenByParent.get(parentId) ?? [];

    return branch.map((folder) => {
      const children = childrenByParent.get(folder.id) ?? [];
      const hasChildren = children.length > 0;
      const isExpanded = !collapsedIds.has(folder.id);
      const isSelected = selectedFolder === folder.id;
      const isRenaming = renamingId === folder.id;
      const count = directCounts.get(folder.id) ?? 0;

      return (
        <div key={folder.id}>
          {isRenaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitRename();
              }}
              style={{ paddingLeft: `${depth * 14 + 8}px` }}
              className="flex items-center gap-1 py-1 pr-1.5"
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
          ) : (
            <div
              style={{ paddingLeft: `${depth * 14 + 4}px` }}
              className={`group flex items-center gap-1 border pr-1.5 transition-colors ${
                isSelected
                  ? 'border-[var(--accent-peach)]/60 bg-[color-mix(in_srgb,var(--accent-peach)_12%,transparent)] text-[var(--accent-peach)]'
                  : 'border-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleCollapse(folder.id)}
                aria-label={isExpanded ? 'Collapse folder' : 'Expand folder'}
                className={`inline-flex h-7 w-5 shrink-0 items-center justify-center text-[var(--ink-muted)] ${
                  hasChildren ? 'opacity-100' : 'opacity-25'
                }`}
              >
                {isExpanded ? (
                  <ChevronDown className="h-3 w-3 stroke-[1.5]" />
                ) : (
                  <ChevronRight className="h-3 w-3 stroke-[1.5]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectFolder(folder.id)}
                className="flex min-h-[30px] min-w-0 flex-1 items-center gap-1.5 py-1 text-left text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
              >
                {isSelected || (hasChildren && isExpanded) ? (
                  <FolderOpen
                    className={`h-3.5 w-3.5 shrink-0 stroke-[1.5] ${
                      isSelected
                        ? 'text-[var(--accent-peach)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  />
                ) : (
                  <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--ink-muted)]" />
                )}
                <span className="truncate">{folder.name}</span>
                <span className="ml-auto shrink-0 font-mono text-[10px] text-[var(--ink-muted)]">
                  {count}
                </span>
              </button>

              <div className="flex shrink-0 items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => onCreateItemInFolder(folder.id)}
                  title={`New ${itemNoun} in ${folder.name}`}
                  aria-label={`New ${itemNoun} in ${folder.name}`}
                  className="inline-flex h-6 w-6 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <FilePlus className="h-3 w-3 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingParentId(folder.id);
                    setNewFolderName('');
                  }}
                  title={`New subfolder in ${folder.name}`}
                  aria-label={`New subfolder in ${folder.name}`}
                  className="inline-flex h-6 w-6 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <FolderPlus className="h-3 w-3 stroke-[1.5]" />
                </button>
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
          )}

          {creatingParentId === folder.id
            ? renderInlineFolderForm(folder.id, depth + 1)
            : null}

          {hasChildren && isExpanded ? renderBranch(folder.id, depth + 1) : null}
        </div>
      );
    });
  }

  const activeTargetFolderId =
    selectedFolder === 'all' || selectedFolder === 'root'
      ? null
      : selectedFolder;

  return (
    <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="flex items-center justify-between gap-1.5 px-2.5 py-2.5">
        <span className="truncate font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
          Navigator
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
                className="inline-flex h-7 items-center gap-1 border border-transparent px-1.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] disabled:opacity-50"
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
            title="New folder"
            aria-label="New folder"
            className="inline-flex h-7 items-center gap-1 border border-transparent px-1.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]"
          >
            <FolderPlus className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
            {!compact ? <span>Folder</span> : null}
          </button>
          <button
            type="button"
            onClick={() => onCreateItemInFolder(activeTargetFolderId)}
            title={`New ${itemNoun}`}
            aria-label={`New ${itemNoun}`}
            className="inline-flex h-7 items-center gap-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2 font-mono text-[11px] text-[var(--on-accent)] hover:opacity-90"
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
              className="hidden h-7 w-7 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)] md:inline-flex"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="max-h-64 space-y-1 overflow-y-auto px-2 pb-2.5">
        <button
          type="button"
          onClick={() => onSelectFolder('all')}
          className={`flex w-full items-center justify-between border px-2 py-1.5 text-xs font-medium transition-colors ${
            selectedFolder === 'all'
              ? 'border-[var(--accent-peach)]/60 bg-[color-mix(in_srgb,var(--accent-peach)_12%,transparent)] text-[var(--accent-peach)]'
              : 'border-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>All {itemNoun}s</span>
          </span>
          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
            {totalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectFolder('root')}
          className={`flex w-full items-center justify-between border px-2 py-1.5 text-xs font-medium transition-colors ${
            selectedFolder === 'root'
              ? 'border-[var(--accent-peach)]/60 bg-[color-mix(in_srgb,var(--accent-peach)_12%,transparent)] text-[var(--accent-peach)]'
              : 'border-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <HardDrive className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Root Directory</span>
          </span>
          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
            {rootCount}
          </span>
        </button>

        {creatingParentId === null ? renderInlineFolderForm(null, 0) : null}

        {renderBranch(null, 0)}
      </div>
    </div>
  );
});
