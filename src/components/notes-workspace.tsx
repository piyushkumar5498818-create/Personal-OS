'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Columns2,
  FilePlus,
  FileText,
  Folder as FolderIcon,
  Globe,
  PanelLeft,
  Plus,
  Terminal,
  X,
} from 'lucide-react';
import type { HtmlPreviewPayload } from '@/components/code-block-renderer';
import { FolderTree } from '@/components/folder-tree';
import { NoteEditor } from '@/components/note-editor';
import { ResizeHandle } from '@/components/resize-handle';
import { EmptyState } from '@/components/ui';
import dynamic from 'next/dynamic';
import type { TerminalOutputPayload } from '@/components/terminal-panel';

const TerminalPanel = dynamic(
  () => import('@/components/terminal-panel').then((m) => m.TerminalPanel),
  { ssr: false }
);
import { formatTimestamp } from '@/lib/items/constants';
import { buildFolderPath, type FolderSelection } from '@/lib/items/folders';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import type { Folder, Item } from '@/lib/types/item';

export interface NotesImportSummary {
  folderCount: number;
  noteCount: number;
  skippedCount: number;
  rootFolderId: string | null;
}

const HTML_TAB_ID = '__html_preview__';
const TERMINAL_TAB_ID = '__terminal__';

interface NotesWorkspaceProps {
  notes: Item[];
  userId: string | null;
  folders: Folder[];
  searchQuery: string;
  showNavigator: boolean;
  onToggleNavigator: () => void;
  navigatorSide?: 'left' | 'right';
  onNavigatorSideChange?: (side: 'left' | 'right') => void;
  explorerWidth: number;
  onExplorerWidthChange: (width: number) => void;
  navigatorSplitHeight?: number;
  onNavigatorSplitHeightChange?: (height: number) => void;
  htmlSplitWidth: number;
  onHtmlSplitWidthChange: (width: number) => void;
  terminalHeight: number;
  onTerminalHeightChange: (height: number) => void;
  onCreateNote: (folderId: string | null) => Item;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<Item, 'title' | 'body' | 'folder_id' | 'attachments'>>
  ) => void;
  onDeleteNote: (note: Item) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (folderId: string, newName: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onImportDirectory: (
    files: FileList,
    targetParentId: string | null
  ) => Promise<NotesImportSummary>;
  onActiveNoteChange?: (noteId: string | null) => void;
  autoSave?: boolean;
  showLineNumbers?: boolean;
  wordWrap?: boolean;
  tabSize?: 2 | 4;
  enableAutocomplete?: boolean;
}

export function NotesWorkspace({
  notes,
  userId,
  folders,
  searchQuery,
  showNavigator,
  onToggleNavigator,
  navigatorSide = 'left',
  onNavigatorSideChange,
  explorerWidth,
  onExplorerWidthChange,
  navigatorSplitHeight = 240,
  onNavigatorSplitHeightChange,
  htmlSplitWidth,
  onHtmlSplitWidthChange,
  terminalHeight,
  onTerminalHeightChange,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onImportDirectory,
  onActiveNoteChange,
  autoSave = true,
  showLineNumbers = true,
  wordWrap = true,
  tabSize = 2,
  enableAutocomplete = true,
}: NotesWorkspaceProps) {
  const [selectedFolder, setSelectedFolder] = useState<FolderSelection>('all');
  const [openNoteIds, setOpenNoteIds] = useState<string[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'folders' | 'list'>('folders');
  const [mobileEditorTab, setMobileEditorTab] = useState<
    'note' | 'terminal' | 'preview'
  >('note');
  const [draggingNavPane, setDraggingNavPane] = useState(false);
  const navigatorPresence = useAnimatedPresence(showNavigator, 320);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(60);

  // VS Code HTML/CSS Preview tab & split state
  const [htmlPreview, setHtmlPreview] = useState<HtmlPreviewPayload | null>(
    null
  );
  const [htmlSplitOpen, setHtmlSplitOpen] = useState(false);

  // VS Code Terminal state (docked below or open as tab)
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [terminalAsTab, setTerminalAsTab] = useState(false);
  const [terminalRunning, setTerminalRunning] = useState(false);
  const [terminalOutput, setTerminalOutput] =
    useState<TerminalOutputPayload | null>(null);
  const [stdinText, setStdinText] = useState('');

  const noteFolders = useMemo(
    () => folders.filter((f) => f.section === 'notes'),
    [folders]
  );

  const folderPathMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of noteFolders) {
      map.set(f.id, buildFolderPath(noteFolders, f.id));
    }
    return map;
  }, [noteFolders]);

  const notesById = useMemo(
    () => new Map(notes.map((n) => [n.id, n])),
    [notes]
  );

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const folderIds = new Set(noteFolders.map((f) => f.id));

    return notes
      .filter((note) => {
        if (selectedFolder === 'root') {
          if (note.folder_id && folderIds.has(note.folder_id)) return false;
        } else if (selectedFolder !== 'all') {
          if (note.folder_id !== selectedFolder) return false;
        }

        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.body.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  }, [notes, noteFolders, selectedFolder, searchQuery]);

  const validOpenNoteTabs = useMemo(
    () => openNoteIds.filter((id) => notesById.has(id)),
    [openNoteIds, notesById]
  );

  const resolvedActiveTabId = useMemo(() => {
    if (activeTabId === HTML_TAB_ID && htmlPreview && !htmlSplitOpen) {
      return HTML_TAB_ID;
    }
    if (activeTabId === TERMINAL_TAB_ID && terminalAsTab) {
      return TERMINAL_TAB_ID;
    }
    if (activeTabId && notesById.has(activeTabId)) {
      return activeTabId;
    }
    if (validOpenNoteTabs.length > 0) {
      return validOpenNoteTabs[0];
    }
    return visibleNotes[0]?.id ?? null;
  }, [
    activeTabId,
    htmlPreview,
    htmlSplitOpen,
    terminalAsTab,
    notesById,
    validOpenNoteTabs,
    visibleNotes,
  ]);

  const activeNote = useMemo(() => {
    if (
      resolvedActiveTabId &&
      resolvedActiveTabId !== HTML_TAB_ID &&
      resolvedActiveTabId !== TERMINAL_TAB_ID
    ) {
      return notesById.get(resolvedActiveTabId) ?? null;
    }
    const lastNoteId = validOpenNoteTabs[0] ?? visibleNotes[0]?.id ?? null;
    return lastNoteId ? notesById.get(lastNoteId) ?? null : null;
  }, [resolvedActiveTabId, notesById, validOpenNoteTabs, visibleNotes]);

  const targetCreateFolderId =
    selectedFolder === 'all' || selectedFolder === 'root'
      ? null
      : selectedFolder;

  function openNoteTab(noteId: string) {
    setOpenNoteIds((prev) =>
      prev.includes(noteId) ? prev : [...prev, noteId]
    );
    setActiveTabId(noteId);
    setMobileSheetOpen(true);
  }

  function closeNoteTab(noteId: string) {
    setOpenNoteIds((prev) => {
      const next = prev.filter((id) => id !== noteId);
      if (activeTabId === noteId) {
        setActiveTabId(next[next.length - 1] ?? null);
      }
      return next;
    });
  }

  function handleCreateNoteInFolder(folderId: string | null) {
    const created = onCreateNote(folderId);
    setSelectedFolder(folderId ?? 'root');
    openNoteTab(created.id);
  }

  useEffect(() => {
    onActiveNoteChange?.(activeNote?.id ?? null);
  }, [activeNote?.id, onActiveNoteChange]);

  async function handleImport(files: FileList, targetParentId: string | null) {
    setImporting(true);
    setImportStatus(null);
    try {
      const summary = await onImportDirectory(files, targetParentId);
      if (summary.rootFolderId) {
        setSelectedFolder(summary.rootFolderId);
      }
      const skippedPart =
        summary.skippedCount > 0 ? ` (${summary.skippedCount} skipped)` : '';
      setImportStatus(
        `Imported ${summary.noteCount} notes across ${summary.folderCount} folders${skippedPart}.`
      );
    } catch {
      setImportStatus('Import failed. Please try selecting a smaller folder.');
    } finally {
      setImporting(false);
    }
  }

  function handleTerminalDrag(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = terminalHeight;

    function onMove(ev: PointerEvent) {
      const delta = startY - ev.clientY;
      onTerminalHeightChange(Math.min(420, Math.max(120, Math.round(startH + delta))));
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function handleNavigatorSplitDrag(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = navigatorSplitHeight;

    function onMove(ev: PointerEvent) {
      const delta = ev.clientY - startY;
      onNavigatorSplitHeightChange?.(
        Math.min(480, Math.max(120, Math.round(startH + delta)))
      );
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
      className={`flex h-full min-h-0 flex-col gap-2 p-1.5 md:p-2.5 ${
        navigatorSide === 'right' ? 'md:flex-row-reverse' : 'md:flex-row'
      }`}
    >
      {/* Hideable & Resizable Navigator + Notes List */}
      {navigatorPresence.mounted ? (
        <>
          <div
            onDragOver={(e) => {
              if (draggingNavPane) e.preventDefault();
            }}
            onDrop={() => {
              if (draggingNavPane) {
                setDraggingNavPane(false);
              }
            }}
            style={
              {
                '--explorer-w': navigatorPresence.closing
                  ? '0px'
                  : `${explorerWidth}px`,
              } as React.CSSProperties
            }
            className={`flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border bg-[var(--bg-surface)]/45 transition-[width,transform,opacity,border-color] duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:w-[var(--explorer-w)] md:flex-none md:shrink-0 ${
              navigatorPresence.closing
                ? 'pointer-events-none border-transparent opacity-0 ' +
                  (navigatorSide === 'right' ? 'translate-x-5' : '-translate-x-5')
                : 'border-[var(--border-hairline)] opacity-100 translate-x-0'
            }`}
          >
            {/* Mobile-only 2-tab switcher: Folders vs Notes list (no stacked clutter) */}
            <div className="flex shrink-0 items-center border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] md:hidden">
              <button
                type="button"
                onClick={() => setMobileView('folders')}
                className={`flex-1 py-2.5 font-mono text-xs font-medium transition-colors ${
                  mobileView === 'folders'
                    ? 'border-b-2 border-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Folders
              </button>
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className={`flex-1 py-2.5 font-mono text-xs font-medium transition-colors ${
                  mobileView === 'list'
                    ? 'border-b-2 border-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Notes ({visibleNotes.length})
              </button>
            </div>

            <div
              className={
                mobileView === 'folders'
                  ? 'flex min-h-0 flex-1 flex-col md:block md:flex-none'
                  : 'hidden md:block'
              }
            >
              <FolderTree
                section="notes"
                folders={noteFolders}
                items={notes}
                selectedFolder={selectedFolder}
                onSelectFolder={(sel) => {
                  setSelectedFolder(sel);
                  setVisibleLimit(60);
                  setMobileView('list');
                }}
                onCreateFolder={onCreateFolder}
                onRenameFolder={onRenameFolder}
                onDeleteFolder={(folderId) => {
                  if (selectedFolder === folderId) {
                    setSelectedFolder('all');
                  }
                  onDeleteFolder(folderId);
                }}
                onCreateItemInFolder={handleCreateNoteInFolder}
                onImportDirectory={(files, targetParentId) =>
                  void handleImport(files, targetParentId)
                }
                importing={importing}
                compact={explorerWidth < 255}
                fullHeightMobile
                desktopHeight={navigatorSplitHeight}
                onHideNavigator={onToggleNavigator}
                onDragStartNavigator={() => setDraggingNavPane(true)}
                itemNoun="Note"
              />
            </div>

            {onNavigatorSplitHeightChange ? (
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize Navigator folders and notes list"
                onPointerDown={handleNavigatorSplitDrag}
                className="hidden h-[6px] shrink-0 cursor-row-resize items-center justify-center md:flex"
              >
                <span className="h-[2px] w-10 rounded-full bg-[var(--border-hairline)] transition-colors hover:bg-[var(--accent-sage)]" />
              </div>
            ) : null}

            {importStatus ? (
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px] text-[var(--accent-sage)]">
                <span className="truncate">{importStatus}</span>
                <button
                  type="button"
                  onClick={() => setImportStatus(null)}
                  aria-label="Dismiss import message"
                  className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              </div>
            ) : null}

            <div
              className={`${
                mobileView === 'list' ? 'flex' : 'hidden md:flex'
              } items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-1.5`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileView('folders')}
                  className="inline-flex h-7 shrink-0 items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-[11px] text-[var(--ink-primary)] md:hidden"
                >
                  <ArrowLeft className="h-3 w-3 stroke-[1.5]" />
                  <span>Folders</span>
                </button>
                <span className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                  {selectedFolder === 'all'
                    ? 'All Notes'
                    : selectedFolder === 'root'
                      ? 'Root Directory'
                      : folderPathMap.get(selectedFolder) ?? 'Folder'}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  {visibleNotes.length}
                </span>
                <button
                  type="button"
                  onClick={() => handleCreateNoteInFolder(targetCreateFolderId)}
                  className="inline-flex h-7 items-center gap-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2 font-mono text-[11px] text-[var(--on-accent)] md:hidden"
                >
                  <FilePlus className="h-3 w-3 stroke-[1.5]" />
                  <span>New</span>
                </button>
              </div>
            </div>

            <div
              className={`${
                mobileView === 'list' ? 'block' : 'hidden md:block'
              } min-h-0 flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]`}
            >
              {visibleNotes.length === 0 ? (
                <div className="p-3">
                  <EmptyState
                    title="No notes here"
                    description="Create a note in this folder or import files from your computer."
                    actionLabel="New Note"
                    onAction={() => handleCreateNoteInFolder(targetCreateFolderId)}
                  />
                </div>
              ) : (
                <>
                  {visibleNotes.slice(0, visibleLimit).map((note) => {
                    const isSelected = activeNote?.id === note.id;
                    const folderLabel = note.folder_id
                      ? folderPathMap.get(note.folder_id) ?? null
                      : null;
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => openNoteTab(note.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus();
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus();
                          } else if (e.key === 'Delete' || e.key === 'Backspace') {
                            e.preventDefault();
                            onDeleteNote(note);
                          }
                        }}
                        className={`kt-row-enter block w-full px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] ${
                          isSelected
                            ? 'bg-[var(--bg-surface)] border-l-2 border-l-[var(--accent-strong)]'
                            : 'hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <p className="truncate font-serif text-sm font-medium text-[var(--ink-primary)]">
                          {note.title || 'Untitled note'}
                        </p>
                        <p className="mt-0.5 line-clamp-1 font-sans text-xs text-[var(--ink-muted)]">
                          {note.body || 'Empty note'}
                        </p>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-[var(--ink-muted)]">
                          <span>{formatTimestamp(note.updated_at)}</span>
                          {folderLabel ? (
                            <span className="inline-flex items-center gap-1 truncate text-[var(--accent-peach)]">
                              <FolderIcon className="h-2.5 w-2.5 shrink-0 stroke-[1.5]" />
                              <span className="truncate">{folderLabel}</span>
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                  {visibleNotes.length > visibleLimit ? (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + 60)}
                      className="block w-full py-2.5 text-center font-mono text-[11px] text-[var(--accent-sage)] hover:bg-[var(--bg-surface)]"
                    >
                      Show 60 more ({visibleNotes.length - visibleLimit}{' '}
                      remaining)
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {showNavigator ? (
            <ResizeHandle
              label="Resize Notes navigator"
              value={explorerWidth}
              min={160}
              max={440}
              direction={navigatorSide === 'right' ? 'grow-left' : 'grow-right'}
              onChange={onExplorerWidthChange}
            />
          ) : null}
        </>
      ) : null}

      {/* Desktop VS Code Tabs + Editor + Split HTML Preview + Terminal */}
      <div
        onDragOver={(e) => {
          if (draggingNavPane) e.preventDefault();
        }}
        onDrop={() => {
          if (draggingNavPane) {
            setDraggingNavPane(false);
            onNavigatorSideChange?.(
              navigatorSide === 'left' ? 'right' : 'left'
            );
          }
        }}
        className="hidden min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/30 md:flex"
      >
        {/* VS Code Tab Bar */}
        <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="flex min-w-0 flex-1 items-center overflow-x-auto">
            {!showNavigator ? (
              <button
                type="button"
                onClick={onToggleNavigator}
                title="Show Navigator"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 border-r border-[var(--border-hairline)] px-2.5 font-mono text-[11px] text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                <PanelLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Navigator</span>
              </button>
            ) : null}

            {validOpenNoteTabs.map((noteId) => {
              const tabNote = notesById.get(noteId);
              if (!tabNote) return null;
              const isActive = resolvedActiveTabId === noteId;
              return (
                <div
                  key={noteId}
                  className={`group flex h-9 max-w-[180px] shrink-0 items-center border-r border-[var(--border-hairline)] ${
                    isActive
                      ? 'border-t-2 border-t-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTabId(noteId)}
                    className="flex h-full min-w-0 flex-1 items-center gap-1.5 px-3 text-left font-mono text-[11px]"
                  >
                    <FileText className="h-3 w-3 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
                    <span className="truncate">
                      {tabNote.title || 'Untitled'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => closeNoteTab(noteId)}
                    aria-label="Close tab"
                    className="mr-1 inline-flex h-5 w-5 shrink-0 items-center justify-center text-[var(--ink-muted)] opacity-0 hover:text-[var(--ink-primary)] group-hover:opacity-100"
                  >
                    <X className="h-3 w-3 stroke-[1.5]" />
                  </button>
                </div>
              );
            })}

            {htmlPreview && !htmlSplitOpen ? (
              <div
                className={`group flex h-9 shrink-0 items-center border-r border-[var(--border-hairline)] ${
                  resolvedActiveTabId === HTML_TAB_ID
                    ? 'border-t-2 border-t-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTabId(HTML_TAB_ID)}
                  className="flex h-full items-center gap-1.5 px-3 font-mono text-[11px]"
                >
                  <Globe className="h-3 w-3 stroke-[1.5] text-[var(--accent-sage)]" />
                  <span>{htmlPreview.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHtmlSplitOpen(true);
                    if (activeTabId === HTML_TAB_ID) {
                      setActiveTabId(validOpenNoteTabs[0] ?? null);
                    }
                  }}
                  title="Split Preview Right"
                  aria-label="Split Preview Right"
                  className="inline-flex h-5 w-5 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <Columns2 className="h-3 w-3 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHtmlPreview(null);
                    setHtmlSplitOpen(false);
                    if (activeTabId === HTML_TAB_ID) {
                      setActiveTabId(validOpenNoteTabs[0] ?? null);
                    }
                  }}
                  aria-label="Close HTML preview tab"
                  className="mr-1 inline-flex h-5 w-5 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              </div>
            ) : null}

            {terminalAsTab ? (
              <div
                className={`group flex h-9 shrink-0 items-center border-r border-[var(--border-hairline)] ${
                  resolvedActiveTabId === TERMINAL_TAB_ID
                    ? 'border-t-2 border-t-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTabId(TERMINAL_TAB_ID)}
                  className="flex h-full items-center gap-1.5 px-3 font-mono text-[11px]"
                >
                  <Terminal className="h-3 w-3 stroke-[1.5] text-[var(--accent-sage)]" />
                  <span>Terminal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTerminalAsTab(false);
                    setTerminalVisible(false);
                    if (activeTabId === TERMINAL_TAB_ID) {
                      setActiveTabId(validOpenNoteTabs[0] ?? null);
                    }
                  }}
                  aria-label="Close Terminal tab"
                  className="mr-1 inline-flex h-5 w-5 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => handleCreateNoteInFolder(targetCreateFolderId)}
              title="New Note tab"
              aria-label="New Note tab"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Main Editor Area (+ Optional Split HTML Preview) */}
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1">
              {resolvedActiveTabId === TERMINAL_TAB_ID && terminalAsTab ? (
                <TerminalPanel
                  output={terminalOutput}
                  running={terminalRunning}
                  stdinText={stdinText}
                  onStdinChange={setStdinText}
                  onClear={() => setTerminalOutput(null)}
                  mode="tab"
                  onToggleMode={() => {
                    setTerminalAsTab(false);
                    setTerminalVisible(true);
                    setActiveTabId(validOpenNoteTabs[0] ?? null);
                  }}
                />
              ) : resolvedActiveTabId === HTML_TAB_ID &&
                htmlPreview &&
                !htmlSplitOpen ? (
                <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px]">
                    <span className="text-[var(--ink-primary)]">
                      {htmlPreview.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setHtmlSplitOpen(true);
                        setActiveTabId(validOpenNoteTabs[0] ?? null);
                      }}
                      className="inline-flex h-7 items-center gap-1 border border-transparent px-2 text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Columns2 className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Split Right</span>
                    </button>
                  </div>
                  <iframe
                    sandbox="allow-scripts"
                    srcDoc={htmlPreview.srcDoc}
                    title={htmlPreview.title}
                    className="min-h-0 w-full flex-1 border-0 bg-[#F6F2E9]"
                  />
                </div>
              ) : activeNote ? (
                <NoteEditor
                  key={activeNote.id}
                  note={activeNote}
                  userId={userId}
                  folders={noteFolders}
                  stdinText={stdinText}
                  autoSave={autoSave}
                  showLineNumbers={showLineNumbers}
                  wordWrap={wordWrap}
                  tabSize={tabSize}
                  enableAutocomplete={enableAutocomplete}
                  onUpdate={onUpdateNote}
                  onDelete={(target) => {
                    onDeleteNote(target);
                    closeNoteTab(target.id);
                  }}
                  onTerminalStart={() => {
                    setTerminalRunning(true);
                    if (!terminalAsTab) setTerminalVisible(true);
                  }}
                  onTerminalResult={(res) => {
                    setTerminalRunning(false);
                    setTerminalOutput(res);
                    if (!terminalAsTab) setTerminalVisible(true);
                  }}
                  onToggleTerminal={() => {
                    if (terminalAsTab) {
                      setActiveTabId(TERMINAL_TAB_ID);
                    } else {
                      setTerminalVisible((prev) => !prev);
                    }
                  }}
                  onOpenHtmlPreview={(preview) => {
                    setHtmlPreview(preview);
                    if (!htmlSplitOpen) {
                      setActiveTabId(HTML_TAB_ID);
                    }
                  }}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                  <FileText className="h-8 w-8 stroke-[1.25] text-[var(--ink-muted)]" />
                  <p className="mt-3 font-serif text-lg text-[var(--ink-primary)]">
                    Select a note or create a new one
                  </p>
                  <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
                    Open multiple tabs, run C/C++/Python in Terminal, or preview HTML/CSS side-by-side.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCreateNoteInFolder(targetCreateFolderId)
                    }
                    className="mt-4 inline-flex h-9 items-center gap-1.5 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3.5 text-xs font-medium text-[var(--on-accent)] hover:opacity-90"
                  >
                    <FilePlus className="h-4 w-4 stroke-[1.5]" />
                    <span>Start Writing a Note</span>
                  </button>
                </div>
              )}
            </div>

            {/* Docked Terminal Below Code */}
            {terminalVisible && !terminalAsTab ? (
              <>
                <div
                  role="separator"
                  aria-label="Resize terminal height"
                  onPointerDown={handleTerminalDrag}
                  className="h-[6px] -my-[3px] shrink-0 cursor-row-resize border-t border-[var(--border-hairline)] hover:bg-[var(--accent-sage)]/40"
                />
                <div
                  style={{ height: `${terminalHeight}px` }}
                  className="shrink-0 border-t border-[var(--border-hairline)]"
                >
                  <TerminalPanel
                    output={terminalOutput}
                    running={terminalRunning}
                    stdinText={stdinText}
                    onStdinChange={setStdinText}
                    onClear={() => setTerminalOutput(null)}
                    mode="docked"
                    onToggleMode={() => {
                      setTerminalAsTab(true);
                      setTerminalVisible(false);
                      setActiveTabId(TERMINAL_TAB_ID);
                    }}
                    onClose={() => setTerminalVisible(false)}
                  />
                </div>
              </>
            ) : null}
          </div>

          {/* Split HTML/CSS Preview Pane (VS Code Open to the Side) */}
          {htmlPreview && htmlSplitOpen ? (
            <>
              <ResizeHandle
                label="Resize HTML preview pane"
                value={htmlSplitWidth}
                min={240}
                max={680}
                direction="grow-left"
                onChange={onHtmlSplitWidthChange}
              />
              <div
                style={{ width: `${htmlSplitWidth}px` }}
                className="flex shrink-0 flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
              >
                <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-primary)]">
                    <Globe className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
                    <span>{htmlPreview.title}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setHtmlSplitOpen(false);
                        setActiveTabId(HTML_TAB_ID);
                      }}
                      className="border border-transparent px-2 py-0.5 text-[10px] text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      As Tab
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHtmlPreview(null);
                        setHtmlSplitOpen(false);
                      }}
                      aria-label="Close split preview"
                      className="inline-flex h-6 w-6 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                  </div>
                </div>
                <iframe
                  sandbox="allow-scripts"
                  srcDoc={htmlPreview.srcDoc}
                  title={htmlPreview.title}
                  className="min-h-0 w-full flex-1 border-0 bg-[#F6F2E9]"
                />
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Mobile Full-Height Windowed Note Editor / Terminal / Preview */}
      {mobileSheetOpen && activeNote ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-[var(--bg-canvas)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] md:hidden">
          {terminalVisible || htmlPreview ? (
            <div className="flex shrink-0 items-center border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2">
              <button
                type="button"
                onClick={() => setMobileEditorTab('note')}
                className={`px-3 py-2 font-mono text-xs transition-colors ${
                  mobileEditorTab === 'note'
                    ? 'border-b-2 border-[var(--accent-sage)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Note
              </button>
              {terminalVisible ? (
                <button
                  type="button"
                  onClick={() => setMobileEditorTab('terminal')}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs transition-colors ${
                    mobileEditorTab === 'terminal'
                      ? 'border-b-2 border-[var(--accent-sage)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  <Terminal className="h-3 w-3 stroke-[1.5]" />
                  <span>{terminalRunning ? 'Running...' : 'Terminal'}</span>
                </button>
              ) : null}
              {htmlPreview ? (
                <button
                  type="button"
                  onClick={() => setMobileEditorTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs transition-colors ${
                    mobileEditorTab === 'preview'
                      ? 'border-b-2 border-[var(--accent-sage)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  <Globe className="h-3 w-3 stroke-[1.5]" />
                  <span>Preview</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {mobileEditorTab === 'terminal' && terminalVisible ? (
            <div className="min-h-0 flex-1">
              <TerminalPanel
                output={terminalOutput}
                running={terminalRunning}
                stdinText={stdinText}
                onStdinChange={setStdinText}
                onClear={() => setTerminalOutput(null)}
                mode="tab"
                onToggleMode={() => setMobileEditorTab('note')}
                onClose={() => {
                  setTerminalVisible(false);
                  setMobileEditorTab('note');
                }}
              />
            </div>
          ) : mobileEditorTab === 'preview' && htmlPreview ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs">
                <span className="truncate text-[var(--ink-primary)]">
                  {htmlPreview.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setHtmlPreview(null);
                    setMobileEditorTab('note');
                  }}
                  className="inline-flex h-7 items-center gap-1 border border-[var(--border-hairline)] px-2 text-[11px] text-[var(--ink-muted)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                  <span>Close</span>
                </button>
              </div>
              <iframe
                title={htmlPreview.title}
                sandbox="allow-scripts"
                srcDoc={htmlPreview.srcDoc}
                className="min-h-0 flex-1 w-full bg-white"
              />
            </div>
          ) : (
            <div className="min-h-0 flex-1">
              <NoteEditor
                key={activeNote.id}
                note={activeNote}
                userId={userId}
                folders={noteFolders}
                stdinText={stdinText}
                autoSave={autoSave}
                showLineNumbers={showLineNumbers}
                wordWrap={wordWrap}
                tabSize={tabSize}
                enableAutocomplete={enableAutocomplete}
                onUpdate={onUpdateNote}
                onDelete={(target) => {
                  onDeleteNote(target);
                  setMobileSheetOpen(false);
                  closeNoteTab(target.id);
                }}
                onBackMobile={() => {
                  setMobileSheetOpen(false);
                  setMobileEditorTab('note');
                }}
                onOpenHtmlPreview={(payload) => {
                  setHtmlPreview(payload);
                  setMobileEditorTab('preview');
                }}
                onTerminalStart={() => {
                  setTerminalRunning(true);
                  setTerminalVisible(true);
                  setMobileEditorTab('terminal');
                }}
                onTerminalResult={(res) => {
                  setTerminalRunning(false);
                  setTerminalOutput(res);
                  setTerminalVisible(true);
                  setMobileEditorTab('terminal');
                }}
                onToggleTerminal={() => {
                  setTerminalVisible((prev) => {
                    const next = !prev;
                    setMobileEditorTab(next ? 'terminal' : 'note');
                    return next;
                  });
                }}
              />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
