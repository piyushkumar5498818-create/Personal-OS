'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  FilePlus,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { EmptyState, Sheet } from '@/components/ui';
import type { FolderSelection } from '@/lib/items/folders';
import {
  extractNotePreview,
  formatRelativeNoteDate,
} from '@/lib/items/note-preview';
import type { Folder, Item } from '@/lib/types/item';

const RECENT_STORAGE_KEY = 'knowted:navigator-v2:recent';
const SORT_STORAGE_KEY = 'knowted:navigator-v2:sort';
const SHOW_EMPTY_STORAGE_KEY = 'knowted:navigator-v2:show-empty-folders';
const MAX_RECENT_NOTES = 5;

export type NavigatorSortMode = 'updated' | 'title' | 'created';

interface NotesNavigatorProps {
  notes: Item[];
  folders: Folder[];
  selectedFolder: FolderSelection;
  onSelectFolder: (selection: FolderSelection) => void;
  activeNoteId: string | null;
  onOpenNote: (noteId: string) => void;
  onCreateNote: (folderId: string | null) => void;
  onDeleteNote: (note: Item) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onImportDirectory: (files: FileList, targetParentId: string | null) => void;
  importing?: boolean;
  importStatus?: string | null;
  onDismissImportStatus?: () => void;
  onHideNavigator?: () => void;
  externalSearchQuery?: string;
}

function readStoredRecent(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string').slice(0, MAX_RECENT_NOTES)
      : [];
  } catch {
    return [];
  }
}

function readStoredSort(): NavigatorSortMode {
  if (typeof window === 'undefined') return 'updated';
  const raw = window.localStorage.getItem(SORT_STORAGE_KEY);
  return raw === 'title' || raw === 'created' || raw === 'updated' ? raw : 'updated';
}

function readStoredShowEmpty(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(SHOW_EMPTY_STORAGE_KEY) === 'true';
}

export function NotesNavigator({
  notes,
  folders,
  selectedFolder,
  onSelectFolder,
  activeNoteId,
  onOpenNote,
  onCreateNote,
  onDeleteNote,
  onCreateFolder,
  onImportDirectory,
  importing = false,
  importStatus = null,
  onDismissImportStatus,
  onHideNavigator,
  externalSearchQuery = '',
}: NotesNavigatorProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [sortMode, setSortMode] = useState<NavigatorSortMode>(readStoredSort);
  const [showEmptyFolders, setShowEmptyFolders] = useState<boolean>(
    readStoredShowEmpty
  );
  const [recentIds, setRecentIds] = useState<string[]>(readStoredRecent);
  const [visibleLimit, setVisibleLimit] = useState(60);

  // Header "+ New" menu
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const newButtonRef = useRef<HTMLButtonElement>(null);
  const newMenuRef = useRef<HTMLDivElement>(null);

  // Inline "New folder" prompt
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const newFolderInputRef = useRef<HTMLInputElement>(null);

  // Folder picker popover (desktop) / sheet (mobile)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const breadcrumbButtonRef = useRef<HTMLButtonElement>(null);
  const pickerSearchRef = useRef<HTMLInputElement>(null);
  const pickerListRef = useRef<HTMLDivElement>(null);

  const listContainerRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (importInputRef.current) {
      importInputRef.current.webkitdirectory = true;
    }
  }, []);

  const effectiveSearch = (localSearch || externalSearchQuery).trim().toLowerCase();
  const isSearching = effectiveSearch.length > 0;

  const noteFolders = useMemo(
    () => folders.filter((f) => f.section === 'notes'),
    [folders]
  );

  const {
    folderById,
    childrenByParent,
    recursiveCounts,
    rootCount,
    totalCount,
    folderPathMap,
  } = useMemo(() => {
    const byId = new Map<string, Folder>();
    const children = new Map<string | null, Folder[]>();

    for (const f of noteFolders) {
      byId.set(f.id, f);
    }

    for (const f of noteFolders) {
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

    for (const item of notes) {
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

    const paths = new Map<string, string>();
    function buildPath(id: string): string {
      const cached = paths.get(id);
      if (cached !== undefined) return cached;
      const f = byId.get(id);
      if (!f) return '';
      const parentPath =
        f.parent_id && byId.has(f.parent_id) ? buildPath(f.parent_id) : '';
      const full = parentPath ? `${parentPath} / ${f.name}` : f.name;
      paths.set(id, full);
      return full;
    }

    for (const f of noteFolders) {
      countRecursive(f.id);
      buildPath(f.id);
    }

    return {
      folderById: byId,
      childrenByParent: children,
      recursiveCounts: recCounts,
      rootCount: unfiled,
      totalCount: notes.length,
      folderPathMap: paths,
    };
  }, [noteFolders, notes]);

  const targetFolderId =
    selectedFolder === 'all' || selectedFolder === 'root'
      ? null
      : selectedFolder;

  // Breadcrumb segments
  const breadcrumbs = useMemo(() => {
    const trail: Array<{ id: FolderSelection; label: string }> = [
      { id: 'all', label: 'All' },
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
  }, [folderById, selectedFolder]);

  // Subfolders shown as rows above notes in the current folder
  const visibleSubfolders = useMemo(() => {
    if (isSearching || selectedFolder === 'root') return [];
    const parentKey = selectedFolder === 'all' ? null : targetFolderId;
    const raw = childrenByParent.get(parentKey) ?? [];
    if (showEmptyFolders) return raw;
    return raw.filter((f) => (recursiveCounts.get(f.id) ?? 0) > 0);
  }, [
    isSearching,
    selectedFolder,
    targetFolderId,
    childrenByParent,
    showEmptyFolders,
    recursiveCounts,
  ]);

  // Notes in current scope (or across all folders when searching)
  const visibleNotes = useMemo(() => {
    const folderIds = new Set(noteFolders.map((f) => f.id));

    const filtered = notes.filter((note) => {
      if (isSearching) {
        return (
          note.title.toLowerCase().includes(effectiveSearch) ||
          note.body.toLowerCase().includes(effectiveSearch)
        );
      }
      if (selectedFolder === 'root') {
        return !note.folder_id || !folderIds.has(note.folder_id);
      }
      if (selectedFolder !== 'all') {
        return note.folder_id === selectedFolder;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortMode === 'title') {
        const ta = (a.title || 'Untitled').toLowerCase();
        const tb = (b.title || 'Untitled').toLowerCase();
        return ta.localeCompare(tb);
      }
      if (sortMode === 'created') {
        return Date.parse(b.created_at) - Date.parse(a.created_at);
      }
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });
  }, [
    notes,
    noteFolders,
    isSearching,
    effectiveSearch,
    selectedFolder,
    sortMode,
  ]);

  // Flat hierarchical options for the Folder Picker
  const pickerFolderOptions = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const result: Array<{
      id: FolderSelection;
      label: string;
      depth: number;
      count: number;
    }> = [];

    if (!q || 'all'.includes(q) || 'all notes'.includes(q)) {
      result.push({
        id: 'all',
        label: 'All Notes',
        depth: 0,
        count: totalCount,
      });
    }

    if (
      (showEmptyFolders || rootCount > 0) &&
      (!q || 'root'.includes(q) || 'unfiled'.includes(q))
    ) {
      result.push({
        id: 'root',
        label: 'Root (Unfiled)',
        depth: 0,
        count: rootCount,
      });
    }

    function walk(parentId: string | null, depth: number) {
      const children = childrenByParent.get(parentId) ?? [];
      for (const child of children) {
        const count = recursiveCounts.get(child.id) ?? 0;
        const matchesQuery =
          !q ||
          child.name.toLowerCase().includes(q) ||
          (folderPathMap.get(child.id)?.toLowerCase().includes(q) ?? false);

        if ((showEmptyFolders || count > 0) && matchesQuery) {
          result.push({
            id: child.id,
            label: child.name,
            depth,
            count,
          });
        }
        walk(child.id, depth + 1);
      }
    }

    walk(null, 0);
    return result;
  }, [
    pickerSearch,
    totalCount,
    showEmptyFolders,
    rootCount,
    childrenByParent,
    recursiveCounts,
    folderPathMap,
  ]);

  // Recent notes strip (3–5 most recently opened, hidden during search or when empty)
  const recentNotes = useMemo(() => {
    if (isSearching || recentIds.length === 0) return [];
    const byId = new Map(notes.map((n) => [n.id, n]));
    return recentIds
      .map((id) => byId.get(id))
      .filter((n): n is Item => Boolean(n))
      .slice(0, 4);
  }, [isSearching, recentIds, notes]);

  const handleOpenNote = useCallback(
    (noteId: string) => {
      setRecentIds((prev) => {
        const next = [noteId, ...prev.filter((id) => id !== noteId)].slice(
          0,
          MAX_RECENT_NOTES
        );
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
        }
        return next;
      });
      onOpenNote(noteId);
    },
    [onOpenNote]
  );

  const handleSelectFolder = useCallback(
    (selection: FolderSelection) => {
      setVisibleLimit(60);
      onSelectFolder(selection);
    },
    [onSelectFolder]
  );

  const handleStepUp = useCallback(() => {
    if (selectedFolder === 'all') return;
    if (selectedFolder === 'root') {
      handleSelectFolder('all');
      return;
    }
    const current = folderById.get(selectedFolder);
    if (!current || !current.parent_id || !folderById.has(current.parent_id)) {
      handleSelectFolder('all');
    } else {
      handleSelectFolder(current.parent_id);
    }
  }, [selectedFolder, folderById, handleSelectFolder]);

  const handleSortChange = (next: NavigatorSortMode) => {
    setSortMode(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SORT_STORAGE_KEY, next);
    }
  };

  const handleToggleShowEmpty = () => {
    setShowEmptyFolders((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SHOW_EMPTY_STORAGE_KEY, String(next));
      }
      return next;
    });
  };

  // Focus "+ New" menu first item when opened
  useEffect(() => {
    if (!newMenuOpen) return;
    const frame = window.requestAnimationFrame(() => {
      const first = newMenuRef.current?.querySelector<HTMLElement>(
        '[role="menuitem"]'
      );
      first?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [newMenuOpen]);

  // Close "+ New" menu on outside click
  useEffect(() => {
    if (!newMenuOpen) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (
        !newMenuRef.current?.contains(target) &&
        !newButtonRef.current?.contains(target)
      ) {
        setNewMenuOpen(false);
      }
    }
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [newMenuOpen]);

  // Focus folder picker search when opened
  useEffect(() => {
    if (!pickerOpen) return;
    const frame = window.requestAnimationFrame(() => {
      pickerSearchRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pickerOpen]);

  // Focus new folder input when opened
  useEffect(() => {
    if (!creatingFolder) return;
    const frame = window.requestAnimationFrame(() => {
      newFolderInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [creatingFolder]);

  function closeNewMenu(restoreFocus = false) {
    setNewMenuOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => newButtonRef.current?.focus());
    }
  }

  function closePicker(restoreFocus = false) {
    setPickerOpen(false);
    setPickerSearch('');
    if (restoreFocus) {
      window.requestAnimationFrame(() => breadcrumbButtonRef.current?.focus());
    }
  }

  function handleNewMenuKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      newMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      closeNewMenu(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    }
  }

  function handlePickerKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const rows = Array.from(
      pickerListRef.current?.querySelectorAll<HTMLElement>('[data-picker-row="true"]') ??
        []
    );
    const activeEl = document.activeElement as HTMLElement | null;
    const index = rows.indexOf(activeEl as HTMLElement);

    if (e.key === 'Escape') {
      e.preventDefault();
      closePicker(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (activeEl === pickerSearchRef.current) {
        rows[0]?.focus();
      } else if (rows.length > 0) {
        rows[(index + 1) % rows.length]?.focus();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (index <= 0) {
        pickerSearchRef.current?.focus();
      } else {
        rows[index - 1]?.focus();
      }
    }
  }

  function handleRowKeyDown(
    e: ReactKeyboardEvent<HTMLButtonElement>,
    kind: 'folder' | 'note',
    note?: Item
  ) {
    const rows = Array.from(
      listContainerRef.current?.querySelectorAll<HTMLElement>('[data-nav-row="true"]') ??
        []
    );
    const idx = rows.indexOf(e.currentTarget);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      rows[Math.min(rows.length - 1, idx + 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      rows[Math.max(0, idx - 1)]?.focus();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      if (kind === 'note' && note) {
        onDeleteNote(note);
      } else if (kind === 'folder') {
        handleStepUp();
      }
    }
  }

  function submitNewFolder() {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed, targetFolderId);
    setNewFolderName('');
    setCreatingFolder(false);
  }

  const currentScopeLabel =
    selectedFolder === 'all'
      ? 'All'
      : selectedFolder === 'root'
        ? 'Root'
        : folderById.get(selectedFolder)?.name ?? 'Folder';

  const pickerBody = (
    <div onKeyDown={handlePickerKeyDown} className="flex flex-col">
      <div className="border-b border-[var(--border)] p-2.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 stroke-[1.5] text-[var(--text-muted)]" />
          <input
            ref={pickerSearchRef}
            type="search"
            value={pickerSearch}
            onChange={(e) => setPickerSearch(e.target.value)}
            placeholder="Filter folders…"
            aria-label="Filter folders"
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] pl-8 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] md:h-8 md:text-xs"
          />
        </div>
      </div>

      <div
        ref={pickerListRef}
        role="listbox"
        aria-label="Folders"
        className="max-h-64 overflow-y-auto p-1.5"
      >
        {pickerFolderOptions.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
            No matching folders
          </p>
        ) : (
          pickerFolderOptions.map((opt) => {
            const isSelected = selectedFolder === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-picker-row="true"
                onClick={() => {
                  handleSelectFolder(opt.id);
                  closePicker(true);
                }}
                style={{ paddingLeft: `${10 + opt.depth * 14}px` }}
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] pr-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)] md:min-h-[32px] md:text-xs ${
                  isSelected
                    ? 'bg-[var(--bg-raised)] font-medium text-[var(--text)]'
                    : 'text-[var(--text)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
                  <span className="truncate">{opt.label}</span>
                </span>
                <span className="shrink-0 font-mono text-[12px] text-[var(--text-muted)]">
                  {opt.count}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border)] px-3 py-2">
        <label className="flex min-h-[32px] cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
          <input
            type="checkbox"
            checked={showEmptyFolders}
            onChange={handleToggleShowEmpty}
            className="h-3.5 w-3.5 rounded-[var(--radius-sm)] accent-[var(--accent)]"
          />
          <span>Show empty folders</span>
        </label>
      </div>
    </div>
  );

  return (
    <div
      data-testid="notes-navigator"
      className="flex min-h-0 flex-1 flex-col bg-[var(--bg-canvas)]"
      onKeyDown={(e) => {
        if (
          e.key === 'Backspace' &&
          e.target === e.currentTarget &&
          selectedFolder !== 'all'
        ) {
          e.preventDefault();
          handleStepUp();
        }
      }}
    >
      {/* Step 1: Single Header Row with Breadcrumb + "+ New" menu */}
      <header className="relative flex min-h-[48px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5">
        <nav
          aria-label="Folder breadcrumb"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
        >
          {breadcrumbs.map((crumb, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={crumb.id} className="flex shrink-0 items-center gap-1">
                {idx > 0 ? (
                  <ChevronRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--text-muted)]"
                  />
                ) : null}
                <button
                  ref={isFirst ? breadcrumbButtonRef : undefined}
                  type="button"
                  aria-haspopup={isFirst ? 'dialog' : undefined}
                  aria-expanded={isFirst ? pickerOpen : undefined}
                  onClick={() => {
                    if (isFirst) {
                      setPickerOpen((prev) => !prev);
                    } else {
                      handleSelectFolder(crumb.id);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !isFirst) {
                      e.preventDefault();
                      handleStepUp();
                    }
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] md:min-h-[32px] ${
                    isLast
                      ? 'text-[var(--accent-peach)]'
                      : 'text-[var(--text)] hover:bg-[var(--bg-raised)]'
                  }`}
                >
                  <span className="max-w-[120px] truncate">{crumb.label}</span>
                  {isFirst ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
                  ) : null}
                </button>
              </div>
            );
          })}

          {breadcrumbs.length > 1 ? (
            <button
              type="button"
              aria-label="Open folder picker"
              aria-expanded={pickerOpen}
              onClick={() => setPickerOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] min-w-[32px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] md:min-h-[32px]"
            >
              <ChevronDown className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          ) : null}
        </nav>

        <div className="relative flex shrink-0 items-center gap-1">
          <button
            ref={newButtonRef}
            type="button"
            aria-haspopup="menu"
            aria-expanded={newMenuOpen}
            onClick={() => setNewMenuOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--bg-canvas)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] md:min-h-[32px]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>New</span>
          </button>

          {onHideNavigator ? (
            <button
              type="button"
              onClick={onHideNavigator}
              aria-label="Close Navigator"
              title="Close Navigator"
              className="hidden min-h-[32px] min-w-[32px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] md:inline-flex"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          ) : null}

          {newMenuOpen ? (
            <div
              ref={newMenuRef}
              role="menu"
              aria-label="Create or import"
              onKeyDown={handleNewMenuKeyDown}
              style={{ boxShadow: 'var(--shadow-floating)' }}
              className="absolute right-0 top-full z-[var(--z-menu)] mt-1 w-44 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-raised)] p-1"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeNewMenu(false);
                  onCreateNote(targetFolderId);
                }}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 text-left text-xs text-[var(--text)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)] md:min-h-[32px]"
              >
                <FilePlus className="h-3.5 w-3.5 stroke-[1.5] text-[var(--text-muted)]" />
                <span>New note</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeNewMenu(false);
                  setCreatingFolder(true);
                }}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 text-left text-xs text-[var(--text)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)] md:min-h-[32px]"
              >
                <FolderPlus className="h-3.5 w-3.5 stroke-[1.5] text-[var(--text-muted)]" />
                <span>New folder</span>
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={importing}
                onClick={() => {
                  closeNewMenu(false);
                  importInputRef.current?.click();
                }}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 text-left text-xs text-[var(--text)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)] disabled:opacity-50 md:min-h-[32px]"
              >
                <FolderInput className="h-3.5 w-3.5 stroke-[1.5] text-[var(--text-muted)]" />
                <span>{importing ? 'Importing…' : 'Import'}</span>
              </button>
            </div>
          ) : null}
        </div>

        <input
          ref={importInputRef}
          type="file"
          multiple
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportDirectory(e.target.files, targetFolderId);
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        {/* Desktop Folder Picker Popover */}
        {pickerOpen ? (
          <>
            <div
              className="fixed inset-0 z-[var(--z-menu)] hidden md:block"
              onClick={() => closePicker(false)}
            />
            <div
              role="dialog"
              aria-label="Choose folder"
              style={{ boxShadow: 'var(--shadow-floating)' }}
              className="absolute left-3 top-full z-[calc(var(--z-menu)+1)] mt-1 hidden w-72 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-raised)] md:block"
            >
              {pickerBody}
            </div>
          </>
        ) : null}
      </header>

      {/* Mobile Folder Picker Sheet */}
      <div className="md:hidden">
        <Sheet
          open={pickerOpen}
          onClose={() => closePicker(true)}
          title="Folders"
        >
          {pickerBody}
        </Sheet>
      </div>

      {/* Inline New Folder Row */}
      {creatingFolder ? (
        <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
          <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
          <input
            ref={newFolderInputRef}
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitNewFolder();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setCreatingFolder(false);
                setNewFolderName('');
              }
            }}
            placeholder="New folder name…"
            aria-label="New folder name"
            className="h-8 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
          />
          <button
            type="button"
            onClick={submitNewFolder}
            className="min-h-[32px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-canvas)]"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => {
              setCreatingFolder(false);
              setNewFolderName('');
            }}
            aria-label="Cancel new folder"
            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>
      ) : null}

      {/* Step 5: Navigator Search Field */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)]/50 px-3 py-2">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 stroke-[1.5] text-[var(--text-muted)]" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              setVisibleLimit(60);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && localSearch) {
                e.preventDefault();
                setLocalSearch('');
              }
            }}
            placeholder="Search notes…"
            aria-label="Search notes"
            className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] pl-8 pr-8 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] md:h-8 md:text-xs"
          />
          {localSearch ? (
            <button
              type="button"
              onClick={() => setLocalSearch('')}
              aria-label="Clear search"
              className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          ) : null}
        </div>
      </div>

      {importStatus ? (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[12px] text-[var(--text)]">
          <span className="truncate">{importStatus}</span>
          {onDismissImportStatus ? (
            <button
              type="button"
              onClick={onDismissImportStatus}
              aria-label="Dismiss import message"
              className="text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Single Scrollable Column: Recent + Folders + Notes */}
      <div
        key={selectedFolder}
        ref={listContainerRef}
        className="min-h-0 flex-1 overflow-y-auto animate-[kt-fade-in_var(--motion-fast)_var(--ease-enter)]"
      >
        {/* Step 4: Recent Strip */}
        {recentNotes.length > 0 ? (
          <section aria-label="Recent notes" className="border-b border-[var(--border)] py-2">
            <h2 className="px-3 pb-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Recent
            </h2>
            <div className="space-y-0.5">
              {recentNotes.map((note) => {
                const { language } = extractNotePreview(note.body);
                const relDate = formatRelativeNoteDate(note.updated_at);
                const meta = [language, relDate].filter(Boolean).join(' · ');
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => handleOpenNote(note.id)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-1 text-left transition-colors hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)] md:min-h-[32px]"
                  >
                    <span className="truncate font-serif text-[13px] text-[var(--text)]">
                      {note.title || 'Untitled'}
                    </span>
                    <span className="shrink-0 font-mono text-[12px] text-[var(--text-muted)]">
                      {meta}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Step 3: Direct Subfolder Rows */}
        {visibleSubfolders.length > 0 ? (
          <section aria-label="Folders" className="border-b border-[var(--border)] py-2">
            <h2 className="px-3 pb-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Folders
            </h2>
            <div className="divide-y divide-[var(--border)]/60">
              {visibleSubfolders.map((folder) => {
                const count = recursiveCounts.get(folder.id) ?? 0;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    data-nav-row="true"
                    onClick={() => handleSelectFolder(folder.id)}
                    onKeyDown={(e) => handleRowKeyDown(e, 'folder')}
                    className="kt-row-enter flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-1.5 text-left transition-colors hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)] md:min-h-[36px]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
                      <span className="truncate text-sm text-[var(--text)]">
                        {folder.name}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="font-mono text-[12px] text-[var(--text-muted)]">
                        {count}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 stroke-[1.5] text-[var(--text-muted)]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Notes Section Header + Sort Dropdown */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-surface)]/40 px-3 py-1.5">
          <h2 className="truncate font-mono text-[12px] text-[var(--text-muted)]">
            {isSearching
              ? `Search (${visibleNotes.length})`
              : `Notes in ${currentScopeLabel} (${visibleNotes.length})`}
          </h2>
          <label className="inline-flex shrink-0 items-center gap-1 font-mono text-[12px] text-[var(--text-muted)]">
            <ArrowUpDown className="h-3 w-3 stroke-[1.5]" aria-hidden="true" />
            <select
              aria-label="Sort notes"
              value={sortMode}
              onChange={(e) => handleSortChange(e.target.value as NavigatorSortMode)}
              className="min-h-[32px] cursor-pointer rounded-[var(--radius-sm)] bg-transparent pr-1 font-mono text-[12px] text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
            >
              <option value="updated">Last edited</option>
              <option value="title">Title A–Z</option>
              <option value="created">Created</option>
            </select>
          </label>
        </div>

        {/* Note Rows */}
        {visibleNotes.length === 0 ? (
          <div className="p-3">
            <EmptyState
              title={isSearching ? 'No matching notes' : 'No notes here'}
              description={
                isSearching
                  ? 'Try a different search term or clear the filter.'
                  : 'Create a note in this folder or press Backspace to go up.'
              }
              actionLabel={isSearching ? 'Clear search' : 'New note'}
              onAction={() => {
                if (isSearching) {
                  setLocalSearch('');
                } else {
                  onCreateNote(targetFolderId);
                }
              }}
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {visibleNotes.slice(0, visibleLimit).map((note) => {
              const isSelected = activeNoteId === note.id;
              const { language, preview, isEmpty } = extractNotePreview(note.body);
              const relDate = formatRelativeNoteDate(note.updated_at);
              const showFolderMeta = selectedFolder === 'all' || isSearching;
              const folderName =
                showFolderMeta && note.folder_id
                  ? folderById.get(note.folder_id)?.name ?? null
                  : null;

              return (
                <button
                  key={note.id}
                  type="button"
                  data-nav-row="true"
                  onClick={() => handleOpenNote(note.id)}
                  onKeyDown={(e) => handleRowKeyDown(e, 'note', note)}
                  className={`kt-row-enter flex min-h-[72px] w-full flex-col justify-center px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)] ${
                    isSelected
                      ? 'border-l-2 border-l-[var(--accent)] bg-[var(--bg-surface)]'
                      : 'hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <p className="truncate font-serif text-[14px] font-medium leading-snug text-[var(--text)]">
                    {note.title || 'Untitled'}
                  </p>

                  <div className="mt-0.5 flex items-center gap-1.5">
                    {language ? (
                      <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text)]">
                        {language}
                      </span>
                    ) : null}
                    <p
                      className={`truncate font-sans text-[12px] leading-snug ${
                        isEmpty ? 'text-[var(--text-muted)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {preview}
                    </p>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5 font-mono text-[12px] leading-none text-[var(--text-muted)]">
                    <span>{relDate}</span>
                    {folderName ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{folderName}</span>
                      </>
                    ) : null}
                  </div>
                </button>
              );
            })}

            {visibleNotes.length > visibleLimit ? (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 60)}
                className="block min-h-[44px] w-full py-2.5 text-center font-mono text-[12px] text-[var(--text)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)]"
              >
                Show 60 more ({visibleNotes.length - visibleLimit} remaining)
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
