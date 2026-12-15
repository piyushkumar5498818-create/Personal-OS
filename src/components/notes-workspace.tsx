'use client';

import { useMemo, useState } from 'react';
import { FilePlus, FileText, Folder as FolderIcon, X } from 'lucide-react';
import { FolderTree } from '@/components/folder-tree';
import { NoteEditor } from '@/components/note-editor';
import { ResizeHandle } from '@/components/resize-handle';
import { formatTimestamp } from '@/lib/items/constants';
import { buildFolderPath, type FolderSelection } from '@/lib/items/folders';
import type { Folder, Item } from '@/lib/types/item';

export interface NotesImportSummary {
  folderCount: number;
  noteCount: number;
  skippedCount: number;
  rootFolderId: string | null;
}

interface NotesWorkspaceProps {
  notes: Item[];
  userId: string | null;
  folders: Folder[];
  searchQuery: string;
  explorerWidth: number;
  onExplorerWidthChange: (width: number) => void;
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
}

export function NotesWorkspace({
  notes,
  userId,
  folders,
  searchQuery,
  explorerWidth,
  onExplorerWidthChange,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onImportDirectory,
}: NotesWorkspaceProps) {
  const [selectedFolder, setSelectedFolder] = useState<FolderSelection>('all');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(60);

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

  const activeNote = useMemo(() => {
    if (selectedNoteId) {
      const exact = visibleNotes.find((n) => n.id === selectedNoteId);
      if (exact) return exact;
    }
    return visibleNotes[0] ?? null;
  }, [visibleNotes, selectedNoteId]);

  const targetCreateFolderId =
    selectedFolder === 'all' || selectedFolder === 'root'
      ? null
      : selectedFolder;

  function handleCreateNoteInFolder(folderId: string | null) {
    const created = onCreateNote(folderId);
    setSelectedFolder(folderId ?? 'root');
    setSelectedNoteId(created.id);
    setMobileSheetOpen(true);
  }

  async function handleImport(files: FileList, targetParentId: string | null) {
    setImporting(true);
    setImportStatus(null);
    try {
      const summary = await onImportDirectory(files, targetParentId);
      if (summary.rootFolderId) {
        setSelectedFolder(summary.rootFolderId);
        setSelectedNoteId(null);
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

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      {/* Explorer + Notes List */}
      <div
        style={{ '--explorer-w': `${explorerWidth}px` } as React.CSSProperties}
        className="flex min-h-0 flex-1 w-full flex-col border-[var(--border-hairline)] md:flex-none md:w-[var(--explorer-w)] md:shrink-0 md:border-r"
      >
        <FolderTree
          section="notes"
          folders={noteFolders}
          items={notes}
          selectedFolder={selectedFolder}
          onSelectFolder={(sel) => {
            setSelectedFolder(sel);
            setSelectedNoteId(null);
            setVisibleLimit(60);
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
          itemNoun="Note"
        />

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

        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-1.5">
          <span className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
            {selectedFolder === 'all'
              ? 'All Notes'
              : selectedFolder === 'root'
                ? 'Root Directory'
                : buildFolderPath(noteFolders, selectedFolder)}
          </span>
          <span className="shrink-0 font-mono text-[11px] text-[var(--ink-muted)]">
            {visibleNotes.length}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {visibleNotes.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="font-serif text-sm text-[var(--ink-primary)]">
                No notes in this folder.
              </p>
              <button
                type="button"
                onClick={() => handleCreateNoteInFolder(targetCreateFolderId)}
                className="mt-3 inline-flex h-8 items-center gap-1.5 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 font-mono text-xs text-[var(--on-accent)] hover:opacity-90"
              >
                <FilePlus className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>New Note Here</span>
              </button>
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
                    onClick={() => {
                      setSelectedNoteId(note.id);
                      setMobileSheetOpen(true);
                    }}
                    className={`block w-full px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-sage)] ${
                      isSelected
                        ? 'bg-[var(--bg-surface)] border-l-2 border-l-[var(--accent-sage)]'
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
                  Show 60 more ({visibleNotes.length - visibleLimit} remaining)
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>

      <ResizeHandle
        label="Resize Notes explorer"
        value={explorerWidth}
        min={220}
        max={420}
        direction="grow-right"
        onChange={onExplorerWidthChange}
      />

      {/* Desktop Split-Pane Note Editor */}
      <div className="hidden min-w-0 flex-1 md:block">
        {activeNote ? (
          <NoteEditor
            key={activeNote.id}
            note={activeNote}
            userId={userId}
            folders={noteFolders}
            onUpdate={onUpdateNote}
            onDelete={(target) => {
              onDeleteNote(target);
              setSelectedNoteId(null);
            }}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <FileText className="h-8 w-8 stroke-[1.25] text-[var(--ink-muted)]" />
            <p className="mt-3 font-serif text-lg text-[var(--ink-primary)]">
              Select a note or create a new one
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
              Organize notes in Apple-style nested folders and paste verbatim code blocks.
            </p>
            <button
              type="button"
              onClick={() => handleCreateNoteInFolder(targetCreateFolderId)}
              className="mt-4 inline-flex h-9 items-center gap-1.5 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3.5 text-xs font-medium text-[var(--on-accent)] hover:opacity-90"
            >
              <FilePlus className="h-4 w-4 stroke-[1.5]" />
              <span>Start Writing a Note</span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Full-Height Sheet Note Editor */}
      {mobileSheetOpen && activeNote ? (
        <div className="fixed inset-0 z-40 bg-[var(--bg-canvas)] md:hidden">
          <NoteEditor
            key={activeNote.id}
            note={activeNote}
            userId={userId}
            folders={noteFolders}
            onUpdate={onUpdateNote}
            onDelete={(target) => {
              onDeleteNote(target);
              setMobileSheetOpen(false);
              setSelectedNoteId(null);
            }}
            onBackMobile={() => setMobileSheetOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
