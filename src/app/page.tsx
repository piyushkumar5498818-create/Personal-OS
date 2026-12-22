'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Cloud,
  CloudOff,
  Command,
  FileText,
  FolderGit2,
  GitBranch,
  GripVertical,
  ListChecks,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Palette,
  PanelLeft,
  PanelRight,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { AccessibilityModal } from '@/components/accessibility-modal';
import { AgendaView } from '@/components/agenda-view';
import { AuthModal } from '@/components/auth-modal';
import { CommandPalette } from '@/components/command-palette';
import { ErrorBoundary } from '@/components/error-boundary';
import { ErrorToast } from '@/components/error-toast';
import { AppleNotesQuick } from '@/components/apple-notes-quick';
import { FeedbackModal } from '@/components/feedback-modal';
import { FloatingGemini } from '@/components/floating-gemini';
import { GitWorkspace } from '@/components/git-workspace';
import { LeftNavRail } from '@/components/left-nav-rail';
import {
  NotesWorkspace,
  type NotesImportSummary,
} from '@/components/notes-workspace';
import { QuickCaptureBar } from '@/components/quick-capture-bar';
import { ResizeHandle } from '@/components/resize-handle';
import {
  buildOptimisticFolder,
  buildOptimisticItem,
  listActiveFolders,
  listActiveItems,
  listCachedCalendarEvents,
  parseCaptureInput,
  persistFolder,
  persistFoldersAndItemsBulk,
  persistItem,
  restoreLocalItem,
  softDeleteLocalFolderTree,
  softDeleteLocalItem,
  updateLocalFolder,
  updateLocalItem,
} from '@/lib/db/indexeddb';
import { useLocalFirstSync } from '@/lib/db/use-local-first-sync';
import {
  createWorkspaceBackupJson,
  parseWorkspaceBackupJson,
} from '@/lib/db/backup';
import { reportError } from '@/lib/errors/error-bus';
import {
  getLinkedProviders,
  linkGoogleIdentity,
  startGoogleCalendarOAuth,
} from '@/lib/gcal/oauth';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import {
  fetchRemoteCalendarEvents,
  syncTaskWithGoogleCalendar,
} from '@/lib/gcal/client';
import {
  NAV_SECTIONS,
  defaultCaptureModeForSection,
  fromDatetimeLocalValue,
  getLocalDayBounds,
  type NavSection,
} from '@/lib/items/constants';
import { buildNotesImportFromFiles } from '@/lib/items/import-folder';
import {
  THEME_OPTIONS,
  type MainPaneId,
  useWorkspaceSettings,
} from '@/lib/settings/use-workspace-settings';
import type {
  CalendarEvent,
  Folder,
  FolderSection,
  Item,
  ItemType,
} from '@/lib/types/item';

interface UndoState {
  item: Item;
  timerId: number;
}

function MobileNavIcon({ section }: { section: NavSection }) {
  const cls = 'h-4 w-4 stroke-[1.5]';
  switch (section) {
    case 'quick':
      return <Zap className={cls} />;
    case 'notes':
      return <FileText className={cls} />;
    case 'git':
      return <GitBranch className={cls} />;
    case 'git-inspector':
      return <FolderGit2 className={cls} />;
    case 'agenda':
      return <Calendar className={cls} />;
  }
}

export default function HomePage() {
  const { settings, updateSettings, cycleTheme, resetLayout } =
    useWorkspaceSettings();

  const [items, setItems] = useState<Item[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [gcalConnected, setGcalConnected] = useState(false);
  const [gcalLoading, setGcalLoading] = useState(false);

  const [hydrated, setHydrated] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeSection, setActiveSection] = useState<NavSection>('notes');

  const [captureText, setCaptureText] = useState('');
  const [captureMode, setCaptureMode] = useState<ItemType>('quick');
  const [captureDueAt, setCaptureDueAt] = useState('');
  const [captureSyncGcal, setCaptureSyncGcal] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const [geminiOrbHidden, setGeminiOrbHidden] = useState(false);
  const [draggedPane, setDraggedPane] = useState<MainPaneId | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [syncPanelOpen, setSyncPanelOpen] = useState(false);
  const syncPanelPresence = useAnimatedPresence(syncPanelOpen, 300);
  const [draggingLeft, setDraggingLeft] = useState(false);
  const [draggingRight, setDraggingRight] = useState(false);
  const [hoverLeftOpen, setHoverLeftOpen] = useState(false);
  const [hoverRightOpen, setHoverRightOpen] = useState(false);
  const [undoState, setUndoState] = useState<UndoState | null>(null);

  const captureInputRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notePushTimerRef = useRef<number | null>(null);
  const leftHoverTimerRef = useRef<number | null>(null);
  const rightHoverTimerRef = useRef<number | null>(null);

  const scheduleHoverLeft = useCallback(
    (open: boolean) => {
      if (leftHoverTimerRef.current) {
        window.clearTimeout(leftHoverTimerRef.current);
        leftHoverTimerRef.current = null;
      }
      if (!settings.autoHideRails || settings.showLeftRail) return;
      const delay = open ? Math.max(300, settings.hoverRevealDelayMs) : 180;
      leftHoverTimerRef.current = window.setTimeout(() => {
        setHoverLeftOpen(open);
      }, delay);
    },
    [settings.autoHideRails, settings.showLeftRail, settings.hoverRevealDelayMs]
  );

  const scheduleHoverRight = useCallback(
    (open: boolean) => {
      if (rightHoverTimerRef.current) {
        window.clearTimeout(rightHoverTimerRef.current);
        rightHoverTimerRef.current = null;
      }
      if (!settings.autoHideRails || settings.showRightRail) return;
      const delay = open ? settings.hoverRevealDelayMs : 180;
      rightHoverTimerRef.current = window.setTimeout(() => {
        setHoverRightOpen(open);
      }, delay);
    },
    [settings.autoHideRails, settings.showRightRail, settings.hoverRevealDelayMs]
  );

  const handleLeftMouseEnter = useCallback(
    () => scheduleHoverLeft(true),
    [scheduleHoverLeft]
  );
  const handleLeftMouseLeave = useCallback(
    () => scheduleHoverLeft(false),
    [scheduleHoverLeft]
  );

  const handleDataHydrated = useCallback(
    (loadedItems: Item[], loadedFolders: Folder[]) => {
      setItems(loadedItems);
      setFolders(loadedFolders);
      setHydrated(true);
    },
    []
  );

  const {
    user,
    authReady,
    syncState,
    syncError,
    triggerPush,
    syncNow,
    signOut,
  } = useLocalFirstSync(handleDataHydrated);

  useEffect(() => {
    if (syncError) {
      reportError('Supabase Sync', syncError);
    }
  }, [syncError]);

  const [mobileReturnUrl, setMobileReturnUrl] = useState<string | null>(null);
  const [linkingProfile, setLinkingProfile] = useState(false);

  const linkedProviders = useMemo(() => getLinkedProviders(user), [user]);

  async function handleLinkGoogle(includeCalendar: boolean) {
    setLinkingProfile(true);
    try {
      if (linkedProviders.google && includeCalendar) {
        await startGoogleCalendarOAuth();
      } else {
        await linkGoogleIdentity({ includeCalendar });
      }
    } catch (err) {
      reportError('Profile Linking', err);
      setLinkingProfile(false);
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('code') || !/Android/i.test(navigator.userAgent)) return;
    const intentUrl = `intent://auth/callback${window.location.search}#Intent;scheme=com.personalos.app;package=com.personalos.app;end`;
    const timer = window.setTimeout(() => {
      setMobileReturnUrl(intentUrl);
      window.location.href = intentUrl;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const refreshCalendar = useCallback(async () => {
    if (!user?.id) {
      setGcalConnected(false);
      setCalendarEvents([]);
      return;
    }

    setGcalLoading(true);
    try {
      const result = await fetchRemoteCalendarEvents();
      if (result.events !== null) {
        setCalendarEvents(result.events);
        setGcalConnected(result.connected);
      } else {
        setGcalConnected(false);
      }
    } finally {
      setGcalLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      listActiveItems(),
      listActiveFolders(),
      listCachedCalendarEvents(),
    ]).then(([loadedItems, loadedFolders, cachedEvents]) => {
      if (!active) return;
      setItems(loadedItems);
      setFolders(loadedFolders);
      setCalendarEvents(cachedEvents);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const timer = window.setTimeout(() => {
      void refreshCalendar();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user?.id, refreshCalendar]);

  const handleSelectSection = useCallback((section: NavSection) => {
    setActiveSection(section);
    setCaptureMode(defaultCaptureModeForSection(section));
  }, []);

  const focusCapture = useCallback((mode: ItemType) => {
    if (mode === 'note') {
      setActiveSection('notes');
      return;
    }
    if (mode === 'shopping' || mode === 'task') {
      setActiveSection('agenda');
      return;
    }
    setActiveSection('quick');
    setCaptureMode('quick');
    requestAnimationFrame(() => {
      captureInputRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    }

    function handleKeyDown(e: KeyboardEvent) {
      const sc = settings.shortcuts;
      const keyLower = e.key.toLowerCase();

      if ((e.metaKey || e.ctrlKey) && keyLower === sc.openPalette) {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && keyLower === sc.toggleLeftRail) {
        e.preventDefault();
        updateSettings({ showLeftRail: !settings.showLeftRail });
        return;
      }

      if ((e.metaKey || e.ctrlKey) && keyLower === sc.toggleRightRail) {
        e.preventDefault();
        updateSettings({ showRightRail: !settings.showRightRail });
        return;
      }

      if ((e.metaKey || e.ctrlKey) && keyLower === sc.openSettings) {
        e.preventDefault();
        setAccessibilityOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (accessibilityOpen) {
          e.preventDefault();
          setAccessibilityOpen(false);
          return;
        }
        if (authModalOpen) {
          e.preventDefault();
          setAuthModalOpen(false);
          return;
        }
        if (paletteOpen) {
          e.preventDefault();
          setPaletteOpen(false);
          return;
        }
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
          return;
        }
      }

      if (
        paletteOpen ||
        authModalOpen ||
        accessibilityOpen ||
        isTypingTarget(e.target) ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === sc.quickCapture) {
        e.preventDefault();
        focusCapture('quick');
      } else if (key === sc.tasksView) {
        e.preventDefault();
        setActiveSection('agenda');
      } else if (key === sc.agendaToggle) {
        e.preventDefault();
        setActiveSection((prev) => (prev === 'agenda' ? 'notes' : 'agenda'));
      } else if (key === sc.focusSearch) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    paletteOpen,
    authModalOpen,
    accessibilityOpen,
    focusCapture,
    settings.showLeftRail,
    settings.showRightRail,
    settings.shortcuts,
    updateSettings,
  ]);

  function syncTaskInBackground(item: Item) {
    if (!user?.id) return;
    void syncTaskWithGoogleCalendar(item).then(async (res) => {
      if (!res.connected) return;
      const [latestItems, latestEvents] = await Promise.all([
        listActiveItems(user.id),
        listCachedCalendarEvents(),
      ]);
      setItems(latestItems);
      setCalendarEvents(latestEvents);
      if (res.gcalEventId !== item.gcal_event_id) {
        triggerPush();
      }
    });
  }

  function handleCreateQuickItem() {
    const parsed = parseCaptureInput(captureText, captureMode);
    if (!parsed.title && !parsed.body) return;

    const dueIso =
      parsed.type === 'task' ? fromDatetimeLocalValue(captureDueAt) : null;
    const shouldSyncCal = Boolean(
      parsed.type === 'task' && dueIso && captureSyncGcal
    );

    const nextItem = buildOptimisticItem({
      type: parsed.type,
      title: parsed.title || parsed.body,
      body: parsed.title ? parsed.body : '',
      due_at: dueIso,
      sync_to_gcal: shouldSyncCal,
      user_id: user?.id ?? null,
    });

    setItems((prev) => [nextItem, ...prev]);
    setCaptureText('');
    setCaptureDueAt('');
    setCaptureSyncGcal(false);

    void persistItem(nextItem).then(() => {
      triggerPush();
      if (nextItem.sync_to_gcal && nextItem.due_at) {
        syncTaskInBackground(nextItem);
      }
    });
  }

  function handleCreateTask(input: {
    title: string;
    folderId: string | null;
    dueAt: string | null;
    syncToGcal: boolean;
  }): string {
    const nextTask = buildOptimisticItem({
      type: 'task',
      title: input.title,
      body: '',
      folder_id: input.folderId,
      due_at: input.dueAt,
      sync_to_gcal: input.syncToGcal,
      user_id: user?.id ?? null,
    });

    setItems((prev) => [nextTask, ...prev]);
    void persistItem(nextTask).then(() => {
      triggerPush();
      if (nextTask.sync_to_gcal && nextTask.due_at) {
        syncTaskInBackground(nextTask);
      }
    });
    return nextTask.id;
  }

  function handleCreateQuickNoteDirect(
    title: string,
    body: string,
    folderId: string | null
  ): string {
    const nextQuick = buildOptimisticItem({
      type: 'quick',
      title,
      body,
      folder_id: folderId,
      user_id: user?.id ?? null,
    });
    setItems((prev) => [nextQuick, ...prev]);
    void persistItem(nextQuick).then(() => triggerPush());
    return nextQuick.id;
  }

  function handleInsertNotesToCodebases(input: {
    mode: 'note' | 'folder';
    note?: Item;
    sourceFolderId?: string | null;
    targetCodebaseFolderId: string | null;
  }): { foldersCreated: number; notesCreated: number } {
    const newFolders: Folder[] = [];
    const newNotes: Item[] = [];

    if (input.mode === 'note' && input.note) {
      const copied = buildOptimisticItem({
        type: 'note',
        title: input.note.title || 'Untitled Note',
        body: input.note.body || '',
        folder_id: input.targetCodebaseFolderId,
        user_id: user?.id ?? null,
      });
      newNotes.push(copied);
    } else {
      const notesFolders = folders.filter((f) => f.section === 'checklists');
      const folderIdMap = new Map<string, string>();

      const queue: Array<{ srcParentId: string | null; dstParentId: string | null }> = [
        {
          srcParentId: input.sourceFolderId ?? null,
          dstParentId: input.targetCodebaseFolderId,
        },
      ];

      // If a specific folder was selected, recreate that root folder first
      if (input.sourceFolderId) {
        const rootSrc = notesFolders.find((f) => f.id === input.sourceFolderId);
        if (rootSrc) {
          const clonedRoot = buildOptimisticFolder({
            section: 'notes',
            name: rootSrc.name,
            parent_id: input.targetCodebaseFolderId,
            user_id: user?.id ?? null,
          });
          newFolders.push(clonedRoot);
          folderIdMap.set(rootSrc.id, clonedRoot.id);
          queue[0] = { srcParentId: rootSrc.id, dstParentId: clonedRoot.id };
        }
      }

      while (queue.length > 0) {
        const current = queue.shift();
        if (!current) break;
        const children = notesFolders.filter(
          (f) => f.parent_id === current.srcParentId
        );
        for (const child of children) {
          const cloned = buildOptimisticFolder({
            section: 'notes',
            name: child.name,
            parent_id: current.dstParentId,
            user_id: user?.id ?? null,
          });
          newFolders.push(cloned);
          folderIdMap.set(child.id, cloned.id);
          queue.push({ srcParentId: child.id, dstParentId: cloned.id });
        }
      }

      const relevantNotes = items.filter((it) => {
        if (it.type !== 'quick') return false;
        if (!input.sourceFolderId) return true;
        return (
          it.folder_id === input.sourceFolderId ||
          (it.folder_id ? folderIdMap.has(it.folder_id) : false)
        );
      });

      for (const n of relevantNotes) {
        const mappedFolder = n.folder_id
          ? folderIdMap.get(n.folder_id) ?? input.targetCodebaseFolderId
          : input.targetCodebaseFolderId;
        newNotes.push(
          buildOptimisticItem({
            type: 'note',
            title: n.title || 'Untitled Note',
            body: n.body || '',
            folder_id: mappedFolder,
            user_id: user?.id ?? null,
          })
        );
      }
    }

    if (newFolders.length > 0) {
      setFolders((prev) => [...prev, ...newFolders]);
    }
    if (newNotes.length > 0) {
      setItems((prev) => [...newNotes, ...prev]);
    }
    void persistFoldersAndItemsBulk(newFolders, newNotes).then(() =>
      triggerPush()
    );
    return { foldersCreated: newFolders.length, notesCreated: newNotes.length };
  }

  function handleCreateNote(folderId: string | null): Item {
    const nextNote = buildOptimisticItem({
      type: 'note',
      title: '',
      body: '',
      folder_id: folderId,
      user_id: user?.id ?? null,
    });

    setItems((prev) => [nextNote, ...prev]);
    void persistItem(nextNote).then(() => {
      triggerPush();
    });
    return nextNote;
  }

  function handleCreateFolder(
    section: FolderSection,
    name: string,
    parentId: string | null
  ) {
    const nextFolder = buildOptimisticFolder({
      name,
      section,
      parent_id: parentId,
      user_id: user?.id ?? null,
    });

    setFolders((prev) =>
      [...prev, nextFolder].sort((a, b) => a.name.localeCompare(b.name))
    );
    void persistFolder(nextFolder).then(() => {
      triggerPush();
    });
  }

  function handleRenameFolder(folderId: string, newName: string) {
    const now = new Date().toISOString();
    setFolders((prev) =>
      prev
        .map((f) =>
          f.id === folderId
            ? {
                ...f,
                name: newName.trim(),
                updated_at: now,
                sync_status: 'pending' as const,
              }
            : f
        )
        .sort((a, b) => a.name.localeCompare(b.name))
    );

    void updateLocalFolder(folderId, { name: newName }).then(() => {
      triggerPush();
    });
  }

  function handleDeleteFolder(folderId: string) {
    void softDeleteLocalFolderTree(folderId).then(async () => {
      const [latestItems, latestFolders] = await Promise.all([
        listActiveItems(user?.id ?? null),
        listActiveFolders(user?.id ?? null),
      ]);
      setItems(latestItems);
      setFolders(latestFolders);
      triggerPush();
    });
  }

  async function handleImportNotesDirectory(
    files: FileList,
    targetParentId: string | null
  ): Promise<NotesImportSummary> {
    const result = await buildNotesImportFromFiles(files, {
      targetParentId,
      existingFolders: folders,
      userId: user?.id ?? null,
    });

    await persistFoldersAndItemsBulk(result.newFolders, result.newNotes);

    if (result.newFolders.length > 0) {
      setFolders((prev) =>
        [...prev, ...result.newFolders].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
    }
    if (result.newNotes.length > 0) {
      setItems((prev) => [...result.newNotes, ...prev]);
    }
    if (result.newFolders.length > 0 || result.newNotes.length > 0) {
      triggerPush();
    }

    const importedRoot = result.rootFolderName
      ? result.newFolders.find(
          (f) =>
            f.parent_id === targetParentId &&
            f.name === result.rootFolderName
        ) ??
        folders.find(
          (f) =>
            f.section === 'notes' &&
            f.parent_id === targetParentId &&
            f.name === result.rootFolderName
        ) ??
        null
      : result.newFolders[0] ?? null;

    return {
      folderCount: result.newFolders.length,
      noteCount: result.newNotes.length,
      skippedCount: result.skippedCount,
      rootFolderId: importedRoot?.id ?? null,
    };
  }

  function handleToggleComplete(target: Item) {
    const nextCompleted = !target.is_completed;
    const now = new Date().toISOString();

    setItems((prev) =>
      prev.map((item) =>
        item.id === target.id
          ? {
              ...item,
              is_completed: nextCompleted,
              updated_at: now,
              sync_status: 'pending',
            }
          : item
      )
    );

    void updateLocalItem(target.id, { is_completed: nextCompleted }).then(() => {
      triggerPush();
    });
  }

  function handleUpdateItem(
    id: string,
    patch: Partial<
      Pick<
        Item,
        | 'type'
        | 'title'
        | 'body'
        | 'folder_id'
        | 'attachments'
        | 'due_at'
        | 'sync_to_gcal'
      >
    >
  ) {
    const existing = items.find((entry) => entry.id === id);
    const now = new Date().toISOString();

    const normalizedPatch = { ...patch };
    if (
      normalizedPatch.due_at === null ||
      (normalizedPatch.type && normalizedPatch.type !== 'task')
    ) {
      normalizedPatch.sync_to_gcal = false;
    }

    let optimisticUpdated: Item | null = null;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        optimisticUpdated = {
          ...item,
          ...normalizedPatch,
          updated_at: now,
          sync_status: 'pending',
        };
        return optimisticUpdated;
      })
    );

    const isLiveNoteTyping =
      existing?.type === 'note' &&
      (patch.title !== undefined || patch.body !== undefined) &&
      patch.folder_id === undefined &&
      patch.attachments === undefined;

    void updateLocalItem(id, normalizedPatch).then((saved) => {
      if (isLiveNoteTyping) {
        if (notePushTimerRef.current) {
          window.clearTimeout(notePushTimerRef.current);
        }
        notePushTimerRef.current = window.setTimeout(() => {
          triggerPush();
        }, 500);
      } else {
        triggerPush();
      }

      const target = saved ?? optimisticUpdated ?? existing;
      if (
        target &&
        (target.sync_to_gcal || Boolean(existing?.gcal_event_id))
      ) {
        syncTaskInBackground(target);
      }
    });
  }

  function handleClearCompleted(completedIds: string[]) {
    if (completedIds.length === 0) return;
    const idSet = new Set(completedIds);
    const targets = items.filter((item) => idSet.has(item.id));
    setItems((prev) => prev.filter((item) => !idSet.has(item.id)));

    void Promise.all(
      targets.map(async (target) => {
        const deleted = await softDeleteLocalItem(target.id);
        if (deleted?.gcal_event_id) {
          syncTaskInBackground(deleted);
        }
      })
    ).then(() => {
      triggerPush();
    });
  }

  function handleSoftDelete(target: Item) {
    if (undoState) {
      window.clearTimeout(undoState.timerId);
    }

    setItems((prev) => prev.filter((item) => item.id !== target.id));
    void softDeleteLocalItem(target.id).then((deleted) => {
      triggerPush();
      if (deleted?.gcal_event_id) {
        syncTaskInBackground(deleted);
      }
    });

    const timerId = window.setTimeout(() => {
      setUndoState(null);
    }, 5000);

    setUndoState({ item: target, timerId });
  }

  function handleUndoDelete() {
    if (!undoState) return;
    window.clearTimeout(undoState.timerId);
    const target = undoState.item;
    setUndoState(null);

    const restored: Item = {
      ...target,
      deleted_at: null,
      gcal_event_id: null,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    };

    setItems((prev) => [restored, ...prev]);
    void restoreLocalItem(target.id).then(async () => {
      if (target.gcal_event_id) {
        await updateLocalItem(target.id, { gcal_event_id: null });
      }
      triggerPush();
      if (restored.type === 'task' && restored.sync_to_gcal && restored.due_at) {
        syncTaskInBackground(restored);
      }
    });
  }

  const sectionCounts = useMemo(() => {
    const { startMs, endMs, dayKey } = getLocalDayBounds();
    const linkedIds = new Set(
      items
        .map((item) => item.gcal_event_id)
        .filter((id): id is string => Boolean(id))
    );

    let agendaCount = 0;
    for (const event of calendarEvents) {
      if (linkedIds.has(event.id)) continue;
      if (event.is_all_day) {
        if (event.start_at <= dayKey && dayKey < event.end_at) {
          agendaCount += 1;
        }
      } else {
        const s = Date.parse(event.start_at);
        const e = Date.parse(event.end_at);
        if (
          !Number.isNaN(s) &&
          s <= endMs &&
          (Number.isNaN(e) ? s : e) >= startMs
        ) {
          agendaCount += 1;
        }
      }
    }

    let taskCount = 0;
    let quickCount = 0;
    let noteCount = 0;

    for (const item of items) {
      if (item.type === 'task' || item.type === 'shopping') {
        taskCount += 1;
        if (item.type === 'task' && item.due_at) {
          const dueMs = Date.parse(item.due_at);
          if (!Number.isNaN(dueMs) && dueMs >= startMs && dueMs <= endMs) {
            agendaCount += 1;
          }
        }
      } else if (item.type === 'quick') {
        quickCount += 1;
      } else if (item.type === 'note') {
        noteCount += 1;
      }
    }

    return {
      quick: quickCount,
      notes: noteCount,
      git: 0,
      'git-inspector': 0,
      agenda: agendaCount,
    } satisfies Record<NavSection, number>;
  }, [items, calendarEvents]);

  const tasksList = useMemo(
    () =>
      items.filter(
        (item) => item.type === 'task' || item.type === 'shopping'
      ),
    [items]
  );
  const notesList = useMemo(
    () => items.filter((item) => item.type === 'note'),
    [items]
  );
  const quickList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => {
        if (item.type !== 'quick') return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  }, [items, searchQuery]);

  const pendingLocalCount = useMemo(
    () =>
      items.filter((i) => i.sync_status !== 'synced').length +
      folders.filter((f) => f.sync_status !== 'synced').length,
    [items, folders]
  );

  const syncLabel =
    syncState === 'synced'
      ? 'Synced'
      : syncState === 'syncing'
        ? 'Syncing'
        : syncState === 'error'
          ? 'Sync Error'
          : 'Offline';

  const currentThemeLabel =
    THEME_OPTIONS.find((t) => t.id === settings.theme)?.label ?? 'Evening';

  const handleLeftSelectSection = useCallback(
    (section: NavSection) => {
      handleSelectSection(section);
      if (!settings.showLeftRail) {
        updateSettings({ showLeftRail: true });
        setHoverLeftOpen(false);
      }
    },
    [handleSelectSection, settings.showLeftRail, updateSettings]
  );

  const handleLeftTogglePin = useCallback(() => {
    updateSettings({ showLeftRail: !settings.showLeftRail });
    setHoverLeftOpen(false);
  }, [settings.showLeftRail, updateSettings]);

  const handleRefreshCalendar = useCallback(() => {
    void refreshCalendar();
  }, [refreshCalendar]);

  const activeNote = useMemo(
    () =>
      activeNoteId
        ? items.find((i) => i.id === activeNoteId && i.type === 'note') ?? null
        : null,
    [activeNoteId, items]
  );

  const handleApplyCopilotBody = useCallback(
    (noteId: string, nextBody: string) => {
      handleUpdateItem(noteId, { body: nextBody });
    },
    [handleUpdateItem]
  );

  const handleOpenAuth = useCallback(() => {
    setAuthModalOpen(true);
  }, []);

  const handleSwapMainPane = useCallback(
    (target: MainPaneId) => {
      if (!draggedPane || draggedPane === target) {
        setDraggedPane(null);
        return;
      }
      const nextOrder = [...settings.paneOrder];
      const fromIdx = nextOrder.indexOf(draggedPane);
      const toIdx = nextOrder.indexOf(target);
      if (fromIdx !== -1 && toIdx !== -1) {
        nextOrder[fromIdx] = target;
        nextOrder[toIdx] = draggedPane;
        updateSettings({ paneOrder: nextOrder });
      }
      setDraggedPane(null);
    },
    [draggedPane, settings.paneOrder, updateSettings]
  );

  const handleExportBackup = useCallback(() => {
    const json = createWorkspaceBackupJson(items, folders);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personal-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [folders, items]);

  const handleImportBackup = useCallback(
    async (file: File) => {
      const text = await file.text();
      const { folders: restoredFolders, items: restoredItems } =
        parseWorkspaceBackupJson(text);
      const uid = user?.id ?? null;
      const now = new Date().toISOString();

      const preppedFolders = restoredFolders.map((f) => ({
        ...f,
        user_id: uid,
        updated_at: now,
        sync_status: 'pending' as const,
      }));
      const preppedItems = restoredItems.map((it) => ({
        ...it,
        user_id: uid,
        updated_at: now,
        sync_status: 'pending' as const,
      }));

      await persistFoldersAndItemsBulk(preppedFolders, preppedItems);
      setFolders((prev) => {
        const map = new Map(prev.map((f) => [f.id, f]));
        for (const f of preppedFolders) map.set(f.id, f);
        return Array.from(map.values());
      });
      setItems((prev) => {
        const map = new Map(prev.map((i) => [i.id, i]));
        for (const i of preppedItems) map.set(i.id, i);
        return Array.from(map.values());
      });
      triggerPush();
    },
    [triggerPush, user?.id]
  );

  return (
    <div className="flex h-dvh w-full flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {mobileReturnUrl ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-center">
          <h2 className="font-serif text-lg font-medium text-[var(--ink-primary)]">
            Sign-in complete
          </h2>
          <p className="mt-1.5 font-mono text-xs text-[var(--ink-muted)]">
            Returning to Knowted on your phone…
          </p>
          <a
            href={mobileReturnUrl}
            className="mt-5 inline-flex h-10 items-center justify-center border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-5 text-sm font-medium text-[var(--on-accent)]"
          >
            Open Knowted App
          </a>
        </div>
      ) : null}
      {/* Smoothly collapsible top utility bar */}
      <header
        aria-hidden={!settings.showTopBar}
        className={`relative z-30 flex shrink-0 items-center justify-between gap-2 bg-[var(--bg-canvas)] px-3 pt-[env(safe-area-inset-top)] transition-[min-height,height,opacity] duration-200 ease-out sm:gap-3 sm:px-4 md:px-5 ${
          settings.showTopBar
            ? 'min-h-13 overflow-visible border-b border-[var(--border-hairline)] opacity-100'
            : 'pointer-events-none h-0 overflow-hidden border-b-0 pt-0 opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() =>
              updateSettings({ showLeftRail: !settings.showLeftRail })
            }
            aria-label={
              settings.showLeftRail
                ? 'Hide left navigation rail'
                : 'Show left navigation rail'
            }
            title="Toggle left sidebar (Cmd+B)"
            className={`hidden h-8 w-8 items-center justify-center border transition-colors md:inline-flex ${
              settings.showLeftRail
                ? 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-sage)]'
            }`}
          >
            <PanelLeft className="h-4 w-4 stroke-[1.5]" />
          </button>

          <span className="inline-flex items-center gap-1.5 font-serif text-base font-medium tracking-tight text-[var(--ink-primary)] md:hidden">
            <img
              src="/icon-192.png"
              alt="Knowted logo"
              className="h-5 w-5 rounded border border-[var(--border-hairline)] object-cover"
            />
            <span>Knowted</span>
          </span>

          <div className="relative">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                if (user) {
                  setSyncPanelOpen((prev) => !prev);
                } else {
                  setAuthModalOpen(true);
                }
              }}
              title={
                user
                  ? `Signed in as ${user.email ?? 'user'}. Click for sync details.`
                  : 'Sign in to enable Supabase cloud sync'
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent px-3 font-mono text-[11px] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              {syncState === 'synced' ? (
                <Cloud className="h-4 w-4 stroke-[1.5] text-[var(--accent-sage)]" />
              ) : syncState === 'syncing' ? (
                <RefreshCw className="h-4 w-4 animate-spin stroke-[1.5] text-[var(--accent-gold)]" />
              ) : syncState === 'error' ? (
                <AlertTriangle className="h-4 w-4 stroke-[1.5] text-[var(--accent-terracotta)]" />
              ) : (
                <CloudOff className="h-4 w-4 stroke-[1.5] text-[var(--ink-muted)]" />
              )}
              <span
                className={
                  syncState === 'synced'
                    ? 'text-[var(--accent-sage)]'
                    : syncState === 'syncing'
                      ? 'text-[var(--accent-gold)]'
                      : syncState === 'error'
                        ? 'text-[var(--accent-terracotta)]'
                        : 'text-[var(--ink-muted)]'
                }
              >
                {syncLabel}
              </span>
            </button>

            {syncPanelPresence.mounted && user ? (
              <div
                className={`fixed top-14 left-3 right-3 z-50 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] sm:right-auto sm:w-80 md:absolute md:top-10 md:left-0 ${
                  syncPanelPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                  <span className="truncate font-semibold text-[var(--ink-primary)]">
                    {user.email ?? user.id.slice(0, 8)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSyncPanelOpen(false)}
                    aria-label="Close sync details"
                    className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>

                <div className="mt-2 space-y-1.5 text-[var(--ink-muted)]">
                  <p>Account ID: {user.id.slice(0, 8)}...</p>
                  <p>Pending local writes: {pendingLocalCount}</p>
                  {syncError ? (
                    <div className="border border-[var(--accent-terracotta)]/60 bg-[var(--bg-surface)] p-2 text-[10px] leading-relaxed text-[var(--accent-terracotta)]">
                      {syncError}
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      syncNow(false);
                    }}
                    className="flex-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2 py-1.5 text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
                  >
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      syncNow(true);
                    }}
                    className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                  >
                    Full Resync
                  </button>
                </div>

                <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Linked Profiles
                  </p>
                  <div className="mt-1.5 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-primary)]">Email</span>
                      <span
                        className={
                          linkedProviders.email
                            ? 'text-[var(--accent-sage)]'
                            : 'text-[var(--ink-muted)]'
                        }
                      >
                        {linkedProviders.email ? 'Linked' : 'Not linked'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-primary)]">Google</span>
                      <span
                        className={
                          linkedProviders.google
                            ? 'text-[var(--accent-sage)]'
                            : 'text-[var(--ink-muted)]'
                        }
                      >
                        {linkedProviders.google ? 'Linked' : 'Not linked'}
                      </span>
                    </div>
                  </div>

                  {!linkedProviders.google ? (
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={linkingProfile}
                        onClick={() => void handleLinkGoogle(false)}
                        className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                      >
                        {linkingProfile ? 'Linking...' : 'Link Google'}
                      </button>
                      <button
                        type="button"
                        disabled={linkingProfile}
                        onClick={() => void handleLinkGoogle(true)}
                        className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                      >
                        Link + Calendar
                      </button>
                    </div>
                  ) : !gcalConnected ? (
                    <button
                      type="button"
                      disabled={linkingProfile}
                      onClick={() => void handleLinkGoogle(true)}
                      className="mt-2 w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                    >
                      {linkingProfile ? 'Connecting...' : 'Connect Google Calendar'}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() => setPaletteOpen(true)}
            aria-label="Search or run command"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] sm:hidden"
          >
            <Search className="h-4 w-4 stroke-[1.5]" />
          </button>

          <div className="relative hidden min-w-0 flex-1 items-center sm:flex">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 stroke-[1.5] text-[var(--ink-muted)]" />
            <input
              ref={searchInputRef}
              tabIndex={settings.showTopBar ? 0 : -1}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search (/)"
              aria-label="Search items"
              className="h-8 w-full rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-8 pr-7 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={(e) => cycleTheme({ clientX: e.clientX, clientY: e.clientY })}
            aria-label="Cycle color theme"
            title="Cycle theme (radial transition)"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent px-3 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            <Palette className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
            <span className="hidden sm:inline">{currentThemeLabel}</span>
          </button>

          {geminiOrbHidden ? (
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => setGeminiOrbHidden(false)}
              aria-label="Restore floating Gemini AI button"
              title="Show floating Gemini AI"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--accent-gold)]/50 bg-[var(--bg-surface)] px-2.5 font-mono text-[11px] text-[var(--accent-gold)] transition-colors hover:border-[var(--accent-gold)]"
            >
              <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
              <span className="hidden sm:inline">Gemini AI</span>
            </button>
          ) : null}

          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() => setFeedbackOpen(true)}
            aria-label="Send tester feedback"
            title="Send tester feedback"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent px-2.5 font-mono text-[11px] text-[var(--accent-peach)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 stroke-[1.5]" />
            <span className="hidden lg:inline">Feedback</span>
          </button>

          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() => setAccessibilityOpen(true)}
            aria-label="Open accessibility and appearance settings"
            title="Accessibility & Layout (Cmd+,)"
            className="inline-flex h-8 items-center gap-1.5 border border-transparent px-2.5 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
            <span className="hidden lg:inline">Layout</span>
          </button>

          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() =>
              updateSettings({ showRightRail: !settings.showRightRail })
            }
            aria-label={
              settings.showRightRail
                ? 'Hide right agenda rail'
                : 'Show right agenda rail'
            }
            title="Toggle right Agenda rail (Cmd+J)"
            className={`hidden h-8 w-8 items-center justify-center border transition-colors min-[1200px]:inline-flex ${
              settings.showRightRail
                ? 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-sage)]'
            }`}
          >
            <PanelRight className="h-4 w-4 stroke-[1.5]" />
          </button>

          {authReady ? (
            user ? (
              <button
                type="button"
                tabIndex={settings.showTopBar ? 0 : -1}
                onClick={() => void signOut()}
                title={`Signed in as ${user.email ?? 'account'} — click to sign out`}
                aria-label="Sign out"
                className="inline-flex h-8 items-center gap-1.5 border border-transparent px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
              >
                <LogOut className="h-4 w-4 stroke-[1.5]" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            ) : (
              <button
                type="button"
                tabIndex={settings.showTopBar ? 0 : -1}
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
              >
                <LogIn className="h-4 w-4 stroke-[1.5]" />
                <span>Sign in</span>
              </button>
            )
          ) : null}

          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
            className="hidden h-8 items-center gap-1.5 border border-transparent px-2.5 font-mono text-xs text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:inline-flex"
          >
            <Command className="h-3 w-3 stroke-[1.5]" />
            <span>K</span>
          </button>
        </div>
      </header>

      {/* Subtle corner restore button when Top Bar is hidden */}
      {!settings.showTopBar ? (
        <div className="fixed top-2 right-3 z-30 flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateSettings({ showTopBar: true })}
            className="border border-transparent bg-[var(--bg-surface)]/90 px-2.5 py-1 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            Show Bar
          </button>
          <button
            type="button"
            onClick={() => setAccessibilityOpen(true)}
            aria-label="Open settings"
            className="border border-transparent bg-[var(--bg-surface)]/90 p-1.5 text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>
      ) : null}

      {/* Edge-to-edge 1 / 2 / 3-pane body */}
      <div className="relative flex min-h-0 flex-1">
        {/* Half-disc left hover trigger (>0.3s hover reveals left rail) */}
        {settings.autoHideRails && !settings.showLeftRail && !hoverLeftOpen ? (
          <div
            aria-label="Hover to open Knowted sidebar"
            title="Hover for 0.3s to open Knowted sidebar"
            onMouseEnter={() => scheduleHoverLeft(true)}
            onMouseLeave={() => scheduleHoverLeft(false)}
            className="fixed top-1/2 left-0 z-30 hidden h-16 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-r-full border border-l-0 border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 text-[var(--accent-sage)] transition-all duration-300 hover:w-6 hover:border-[var(--accent-sage)] md:flex"
          >
            <ChevronRight className="h-3.5 w-3.5 stroke-[1.75]" />
          </div>
        ) : null}

        {/* Pane 1 (Tablet & Desktop >=768px): Resizable, Hover-Bubble & Pinnable Left Nav Rail */}
        <div
          style={{ order: settings.paneOrder.indexOf('left') * 2 }}
          onDragOver={(e) => {
            if (draggedPane && draggedPane !== 'left') e.preventDefault();
          }}
          onDrop={() => handleSwapMainPane('left')}
          className="flex shrink-0"
        >
          <LeftNavRail
            activeSection={activeSection}
            counts={sectionCounts}
            pinned={settings.showLeftRail}
            hovered={hoverLeftOpen}
            width={settings.leftRailWidth}
            dragging={draggingLeft}
            onSelectSection={handleLeftSelectSection}
            onTogglePin={handleLeftTogglePin}
            onMouseEnter={handleLeftMouseEnter}
            onMouseLeave={handleLeftMouseLeave}
            onDragStartPane={() => setDraggedPane('left')}
            paletteKey={settings.shortcuts.openPalette}
            onOpenPalette={() => setPaletteOpen(true)}
          />
        </div>

        {settings.showLeftRail ? (
          <div
            style={{ order: settings.paneOrder.indexOf('left') * 2 + 1 }}
            className="hidden md:flex"
          >
            <ResizeHandle
              label="Resize left navigation rail"
              value={settings.leftRailWidth}
              min={180}
              max={380}
              direction="grow-right"
              onChange={(next) => updateSettings({ leftRailWidth: next })}
              onDraggingChange={setDraggingLeft}
            />
          </div>
        ) : null}

        {/* Pane 2: Center Workspace (flex-1) */}
        <main
          style={{ order: settings.paneOrder.indexOf('center') * 2 }}
          onDragOver={(e) => {
            if (draggedPane && draggedPane !== 'center') e.preventDefault();
          }}
          onDrop={() => handleSwapMainPane('center')}
          className="flex min-w-0 flex-1 flex-col [contain:layout_style]"
        >
          {/* Mobile (<768px) Bottom Thumb-Zone 5-Section Navigation */}
          <section className="order-2 shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden">
            <nav
              aria-label="Mobile sections"
              className="grid grid-cols-5 gap-1"
            >
              {NAV_SECTIONS.map((nav) => {
                const isActive = activeSection === nav.section;
                return (
                  <button
                    key={nav.section}
                    type="button"
                    onClick={() => handleSelectSection(nav.section)}
                    className={`inline-flex min-h-[44px] flex-col items-center justify-center gap-0.5 border px-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                      isActive
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'border-transparent bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:border-[var(--border-hairline)]'
                    }`}
                  >
                    <MobileNavIcon section={nav.section} />
                    <span>{nav.label}</span>
                  </button>
                );
              })}
            </nav>
          </section>

          {/* Center workspace content */}
          <section
            aria-label="Workspace content"
            className="order-1 min-h-0 flex-1 overflow-hidden md:order-2"
          >
            {undoState ? (
              <div className="mx-4 mt-4 flex items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs md:mx-5">
                <span className="truncate text-[var(--ink-primary)]">
                  Deleted &ldquo;{undoState.item.title || 'item'}&rdquo;
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndoDelete}
                    className="inline-flex items-center gap-1 border border-[var(--accent-sage)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--accent-sage)] hover:bg-[var(--accent-sage)] hover:text-[var(--on-accent)]"
                  >
                    <RotateCcw className="h-3 w-3 stroke-[1.5]" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      window.clearTimeout(undoState.timerId);
                      setUndoState(null);
                    }}
                    aria-label="Dismiss undo"
                    className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>
              </div>
            ) : null}

            <ErrorBoundary
              key={activeSection}
              paneName={
                activeSection === 'notes'
                  ? 'Codebases Workspace'
                  : activeSection === 'quick'
                    ? 'Notes'
                    : activeSection === 'git'
                      ? 'Git Sandbox'
                      : activeSection === 'git-inspector'
                        ? 'Git Inspector'
                        : 'Deadlines'
              }
            >
            <div key={activeSection} className="pos-flow-in h-full min-h-0">
            {activeSection === 'notes' ? (
              <NotesWorkspace
                notes={notesList}
                userId={user?.id ?? null}
                folders={folders}
                searchQuery={searchQuery}
                showNavigator={settings.showNavigator}
                onToggleNavigator={() =>
                  updateSettings({ showNavigator: !settings.showNavigator })
                }
                navigatorSide={settings.navigatorSide}
                onNavigatorSideChange={(side) =>
                  updateSettings({ navigatorSide: side })
                }
                explorerWidth={settings.explorerWidth}
                onExplorerWidthChange={(width) =>
                  updateSettings({ explorerWidth: width })
                }
                navigatorSplitHeight={settings.navigatorSplitHeight}
                onNavigatorSplitHeightChange={(height) =>
                  updateSettings({ navigatorSplitHeight: height })
                }
                htmlSplitWidth={settings.htmlSplitWidth}
                onHtmlSplitWidthChange={(width) =>
                  updateSettings({ htmlSplitWidth: width })
                }
                terminalHeight={settings.terminalHeight}
                onTerminalHeightChange={(height) =>
                  updateSettings({ terminalHeight: height })
                }
                onCreateNote={handleCreateNote}
                onUpdateNote={handleUpdateItem}
                onDeleteNote={handleSoftDelete}
                onCreateFolder={(name, parentId) =>
                  handleCreateFolder('notes', name, parentId)
                }
                onRenameFolder={handleRenameFolder}
                onDeleteFolder={handleDeleteFolder}
                onImportDirectory={handleImportNotesDirectory}
                onActiveNoteChange={setActiveNoteId}
                autoSave={settings.autoSave}
                showLineNumbers={settings.showLineNumbers}
                wordWrap={settings.wordWrap}
                tabSize={settings.tabSize}
                enableAutocomplete={settings.enableAutocomplete}
              />
            ) : activeSection === 'quick' ? (
              !hydrated ? (
                <div className="p-4">
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-8 text-center font-mono text-xs text-[var(--ink-muted)]">
                    Loading local IndexedDB cache...
                  </div>
                </div>
              ) : (
                <AppleNotesQuick
                  items={quickList}
                  notesFolders={folders.filter((f) => f.section === 'checklists')}
                  codebaseFolders={folders.filter((f) => f.section === 'notes')}
                  searchQuery={searchQuery}
                  onCreateQuickNote={handleCreateQuickNoteDirect}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleSoftDelete}
                  onCreateNotesFolder={(name, parentId) =>
                    handleCreateFolder('checklists', name, parentId)
                  }
                  onDeleteNotesFolder={handleDeleteFolder}
                  onInsertToCodebases={handleInsertNotesToCodebases}
                />
              )
            ) : activeSection === 'git' ? (
              <GitWorkspace mode="sandbox" />
            ) : activeSection === 'git-inspector' ? (
              <GitWorkspace mode="inspector" />
            ) : (
              <div
                style={{ padding: 'var(--space-panel)' }}
                className="h-full overflow-y-auto"
              >
                <AgendaView
                  items={items}
                  nowMs={nowMs}
                  calendarEvents={calendarEvents}
                  gcalConnected={gcalConnected}
                  gcalLoading={gcalLoading}
                  isSignedIn={Boolean(user)}
                  searchQuery={searchQuery}
                  onRefreshCalendar={() => void refreshCalendar()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onCreateDeadline={handleCreateTask}
                  onToggleComplete={handleToggleComplete}
                  onUpdate={handleUpdateItem}
                  onDelete={handleSoftDelete}
                />
              </div>
            )}
            </div>
            </ErrorBoundary>
          </section>
        </main>

        {settings.showRightRail ? (
          <div
            style={{ order: settings.paneOrder.indexOf('right') * 2 - 1 }}
            className="hidden min-[1200px]:flex"
          >
            <ResizeHandle
              label="Resize right agenda rail"
              value={settings.rightRailWidth}
              min={260}
              max={560}
              direction="grow-left"
              onChange={(next) => updateSettings({ rightRailWidth: next })}
              onDraggingChange={setDraggingRight}
              className="hidden min-[1200px]:flex"
            />
          </div>
        ) : null}

        {/* Right hover hot-zone when auto-hidden */}
        {settings.autoHideRails && !settings.showRightRail ? (
          <div
            aria-hidden="true"
            onMouseEnter={() => scheduleHoverRight(true)}
            onMouseLeave={() => scheduleHoverRight(false)}
            className="fixed top-13 right-0 bottom-0 z-30 hidden w-3 hover:bg-[var(--accent-sage)]/15 min-[1200px]:block"
          />
        ) : null}

        {/* Pane 3 (Desktop >=1200px): Resizable, Draggable & Pinnable Right Agenda Rail */}
        <aside
          aria-label="Google Calendar agenda"
          aria-hidden={!settings.showRightRail && !hoverRightOpen}
          onDragOver={(e) => {
            if (draggedPane && draggedPane !== 'right') e.preventDefault();
          }}
          onDrop={() => handleSwapMainPane('right')}
          onMouseEnter={() => scheduleHoverRight(true)}
          onMouseLeave={() => scheduleHoverRight(false)}
          onClick={() => {
            if (!settings.showRightRail && hoverRightOpen) {
              updateSettings({ showRightRail: true });
              setHoverRightOpen(false);
            }
          }}
          style={{
            order: settings.paneOrder.indexOf('right') * 2,
            width:
              settings.showRightRail || hoverRightOpen
                ? `${settings.rightRailWidth}px`
                : '0px',
          }}
          className={`${
            !settings.showRightRail
              ? 'fixed top-13 right-0 bottom-0 z-40 will-change-[transform,opacity]'
              : 'relative shrink-0'
          } hidden flex-col overflow-hidden bg-[var(--bg-canvas)] min-[1200px]:flex ${
            settings.showRightRail || hoverRightOpen
              ? 'border-l border-[var(--border-hairline)] opacity-100 translate-x-0'
              : 'pointer-events-none border-l-0 opacity-0 translate-x-4'
          } ${
            draggingRight
              ? 'transition-none'
              : 'transition-[width,transform,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
        >
          <div
            style={{ width: `${settings.rightRailWidth}px` }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div
              draggable
              onDragStart={() => setDraggedPane('right')}
              title="Drag Deadlines rail to rearrange"
              className="flex shrink-0 cursor-grab items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 active:cursor-grabbing"
            >
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                <GripVertical className="h-3 w-3 stroke-[1.5] opacity-60" />
                <Calendar className="h-3 w-3 stroke-[1.5] text-[var(--accent-sage)]" />
                <span>Deadlines</span>
              </span>
            </div>

            <div
              style={{ padding: 'var(--space-panel)' }}
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <ErrorBoundary paneName="Deadlines Rail">
                <AgendaView
                  items={items}
                  nowMs={nowMs}
                  calendarEvents={calendarEvents}
                  gcalConnected={gcalConnected}
                  gcalLoading={gcalLoading}
                  isSignedIn={Boolean(user)}
                  searchQuery={searchQuery}
                  compact
                  onRefreshCalendar={handleRefreshCalendar}
                  onOpenAuth={handleOpenAuth}
                  onCreateDeadline={handleCreateTask}
                  onToggleComplete={handleToggleComplete}
                  onUpdate={handleUpdateItem}
                  onDelete={handleSoftDelete}
                />
              </ErrorBoundary>
            </div>
          </div>
        </aside>
      </div>

      <CommandPalette
        open={paletteOpen}
        items={items}
        onClose={() => setPaletteOpen(false)}
        onStartCapture={focusCapture}
        onSelectSection={handleSelectSection}
        onToggleComplete={handleToggleComplete}
        onSetSearch={setSearchQuery}
        onToggleTheme={cycleTheme}
        onToggleLeftRail={() =>
          updateSettings({ showLeftRail: !settings.showLeftRail })
        }
        onToggleRightRail={() =>
          updateSettings({ showRightRail: !settings.showRightRail })
        }
        onOpenAccessibility={() => setAccessibilityOpen(true)}
        shortcuts={settings.shortcuts}
        onUpdateShortcuts={(next) => updateSettings({ shortcuts: next })}
      />

      <AccessibilityModal
        open={accessibilityOpen}
        settings={settings}
        onUpdate={updateSettings}
        onResetLayout={resetLayout}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onClose={() => setAccessibilityOpen(false)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      <FeedbackModal
        open={feedbackOpen}
        userEmail={user?.email ?? null}
        onClose={() => setFeedbackOpen(false)}
      />

      <FloatingGemini
        items={items}
        folders={folders}
        activeNote={activeNote}
        onApplyNoteBody={handleApplyCopilotBody}
        hidden={geminiOrbHidden}
        onHideChange={setGeminiOrbHidden}
      />

      <ErrorToast />
    </div>
  );
}
