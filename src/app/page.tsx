'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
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
  LogIn,
  LogOut,
  MessageSquarePlus,
  Mic,
  MoreHorizontal,
  Palette,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Square,
  X,
  Zap,
} from 'lucide-react';
import { AccessibilityModal } from '@/components/accessibility-modal';
import { AgendaView } from '@/components/agenda-view';
import { CommandPalette } from '@/components/command-palette';
import { ErrorBoundary } from '@/components/error-boundary';
import { ErrorToast } from '@/components/error-toast';
import { CaptureHome } from '@/components/capture/capture-home';
import { MacCaptureWindow } from '@/components/capture/mac-capture-window';
import type { CaptureMode } from '@/lib/speech/parse-voice-capture';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FeedbackModal } from '@/components/feedback-modal';
import { LeftNavRail } from '@/components/left-nav-rail';
import {
  ProfileDialog,
  type UserProfile,
} from '@/components/profile-dialog';
import {
  NotesWorkspace,
  type NotesImportSummary,
} from '@/components/notes-workspace';
import { ResizeHandle } from '@/components/resize-handle';
import {
  CaptureListSkeleton,
  Sheet,
  Toast,
} from '@/components/ui';

const GitWorkspace = dynamic(
  () => import('@/components/git-workspace').then((m) => m.GitWorkspace),
  { ssr: false }
);
import {
  buildOptimisticFolder,
  buildOptimisticItem,
  listActiveFolders,
  listActiveItems,
  listCachedCalendarEvents,
  persistFolder,
  persistFoldersAndItemsBulk,
  persistItem,
  restoreLocalItem,
  softDeleteLocalFolderTree,
  softDeleteLocalItem,
  updateLocalFolder,
  updateLocalItem,
} from '@/lib/db/indexeddb';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { useLocalFirstSync } from '@/lib/db/use-local-first-sync';
import {
  createWorkspaceBackupJson,
  parseWorkspaceBackupJson,
} from '@/lib/db/backup';
import { reportError } from '@/lib/errors/error-bus';
import { useDictation } from '@/lib/speech/use-dictation';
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
  const router = useRouter();
  const { settings, updateSettings, cycleTheme, resetLayout } =
    useWorkspaceSettings();

  const [items, setItems] = useState<Item[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [gcalConnected, setGcalConnected] = useState(false);
  const [gcalLoading, setGcalLoading] = useState(false);

  const [hydrated, setHydrated] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeSection, setActiveSection] = useState<NavSection>('quick');
  const appliedLandingRef = useRef(false);
  useEffect(() => {
    if (!hydrated || appliedLandingRef.current) return;
    appliedLandingRef.current = true;
    setActiveSection(settings.defaultLandingView);
  }, [hydrated, settings.defaultLandingView]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profileIsSetup, setProfileIsSetup] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const [draggedPane, setDraggedPane] = useState<MainPaneId | null>(null);
  const [, setActiveNoteId] = useState<string | null>(null);
  const [syncPanelOpen, setSyncPanelOpen] = useState(false);
  const syncPanelPresence = useAnimatedPresence(syncPanelOpen, 300);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuPresence = useAnimatedPresence(themeMenuOpen, 260);
  const [themeFilter, setThemeFilter] = useState('');
  const [allThemesOpen, setAllThemesOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuPresence = useAnimatedPresence(moreMenuOpen, 260);
  const [mobileAddOpen, setMobileAddOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [macFloatOpen, setMacFloatOpen] = useState(false);
  const [androidGestureMode, setAndroidGestureMode] = useState<
    'off' | 'volume_down' | 'volume_up'
  >(() => {
    if (typeof window === 'undefined') return 'off';
    const saved = window.localStorage.getItem('knowted:android-gesture');
    return saved === 'volume_down' || saved === 'volume_up' ? saved : 'off';
  });
  const [gesturePermNote, setGesturePermNote] = useState<string | null>(null);
  const [captureUndoState, setCaptureUndoState] = useState<{
    item: Item;
    timerId: number;
  } | null>(null);
  const [mobileAddType, setMobileAddType] = useState<'quick' | 'task' | 'shopping'>('quick');
  const [mobileAddTitle, setMobileAddTitle] = useState('');
  const [mobileAddDue, setMobileAddDue] = useState('');
  const [gitSandboxCount, setGitSandboxCount] = useState(0);
  const [draggingLeft, setDraggingLeft] = useState(false);
  const [hoverLeftOpen, setHoverLeftOpen] = useState(false);
  const [undoState, setUndoState] = useState<UndoState | null>(null);

  const captureInputRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notePushTimerRef = useRef<number | null>(null);
  const leftHoverTimerRef = useRef<number | null>(null);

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
    if (!authReady) return;
    if (user) return;
    try {
      const localMode = window.localStorage.getItem('knowted:local-mode') === '1';
      if (!localMode) {
        router.replace('/login');
      }
    } catch {
      router.replace('/login');
    }
  }, [authReady, user, router]);

  useEffect(() => {
    if (!user?.id) return;
    const timer = window.setTimeout(() => {
      void refreshCalendar();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user?.id, refreshCalendar]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const supabase = getSupabaseBrowserClient();
    supabase
      .from('profiles')
      .select('id, handle, display_name, title, avatar_seed, is_public')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && data) {
          setProfile(data as UserProfile);
          return;
        }
        try {
          const cached = window.localStorage.getItem(`knowted:profile:${user.id}`);
          if (cached) {
            setProfile(JSON.parse(cached) as UserProfile);
          } else if (!error && !data) {
            setProfileIsSetup(true);
            setProfileDialogOpen(true);
          }
        } catch {
          // ignore
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleSelectSection = useCallback((section: NavSection) => {
    setActiveSection(section);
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
    requestAnimationFrame(() => {
      captureInputRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (accessibilityOpen) {
          e.preventDefault();
          setAccessibilityOpen(false);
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
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paletteOpen, accessibilityOpen]);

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

  const handleCaptureToTask = useCallback(
    (input: { title: string; dueAt: string | null; type: 'task' | 'shopping' }) => {
      const nextItem = buildOptimisticItem({
        type: input.type,
        title: input.title,
        body: '',
        due_at: input.dueAt,
        sync_to_gcal: false,
        user_id: user?.id ?? null,
      });
      setItems((prev) => [nextItem, ...prev]);
      void persistItem(nextItem).then(() => {
        triggerPush();
      });
    },
    [triggerPush, user?.id]
  );

  const handleConvertNoteToTask = useCallback(
    (item: Item) => {
      handleUpdateItem(item.id, { type: 'task' });
      setActiveSection('agenda');
    },
    [handleUpdateItem]
  );

  const mobileDictation = useDictation({
    onFinalText: (spoken) =>
      setMobileAddTitle((prev) =>
        prev.trim() ? `${prev.trimEnd()} ${spoken}` : spoken
      ),
  });

  function handleMobileAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    mobileDictation.stop();
    const title = mobileAddTitle.trim();
    if (!title) return;
    if (mobileAddType === 'quick') {
      handleCreateQuickNoteDirect(title, '', null);
      setActiveSection('quick');
    } else {
      handleCaptureToTask({
        title,
        dueAt: mobileAddType === 'task' ? fromDatetimeLocalValue(mobileAddDue) : null,
        type: mobileAddType,
      });
      setActiveSection('agenda');
    }
    setMobileAddTitle('');
    setMobileAddDue('');
    setMobileAddOpen(false);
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

  function handleSaveVoiceCapture(input: {
    text: string;
    type: CaptureMode;
    dueAt: string | null;
  }) {
    const nextItem = buildOptimisticItem({
      type: input.type,
      title: input.text,
      body: '',
      due_at: input.dueAt,
      user_id: user?.id ?? null,
    });
    setItems((prev) => [nextItem, ...prev]);
    void persistItem(nextItem).then(() => triggerPush());

    if (captureUndoState) window.clearTimeout(captureUndoState.timerId);
    const timerId = window.setTimeout(() => setCaptureUndoState(null), 5000);
    setCaptureUndoState({ item: nextItem, timerId });
  }

  function handleUndoVoiceCapture() {
    if (!captureUndoState) return;
    window.clearTimeout(captureUndoState.timerId);
    const target = captureUndoState.item;
    setCaptureUndoState(null);
    setItems((prev) => prev.filter((it) => it.id !== target.id));
    void softDeleteLocalItem(target.id).then(() => triggerPush());
  }

  function handleSetAndroidGestureMode(
    nextMode: 'off' | 'volume_down' | 'volume_up'
  ) {
    setAndroidGestureMode(nextMode);
    updateSettings({ androidGestureMode: nextMode });
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('knowted:android-gesture', nextMode);
      const bridge = (
        window as unknown as {
          KnowtedPermissions?: { setVolumeGestureMode?: (m: string) => void };
        }
      ).KnowtedPermissions;
      bridge?.setVolumeGestureMode?.(nextMode);
    }
  }

  async function handleRequestCapturePermissions(): Promise<{
    platform: 'android' | 'macos' | 'windows' | 'web';
    opened: boolean;
    message: string;
  }> {
    // 1. Request microphone permission via browser/WebView first
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        return {
          platform: 'web',
          opened: false,
          message:
            'Microphone permission denied. Enable Microphone in system/browser settings.',
        };
      }
    }

    // 2. Native Capacitor Android Accessibility + Overlay permission prompt
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      const bridge = (
        window as unknown as {
          KnowtedPermissions?: { openAccessibilitySettings?: () => void };
        }
      ).KnowtedPermissions;
      bridge?.openAccessibilitySettings?.();
      return {
        platform: 'android',
        opened: Boolean(bridge?.openAccessibilitySettings),
        message:
          'Microphone enabled. Turn on Knowted Volume Gesture in Android Accessibility Settings.',
      };
    }

    // 3. Native Tauri (macOS Fn / Windows Ctrl) Accessibility prompt
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const msg = await invoke<string>('open_gesture_permissions');
        return { platform: 'macos', opened: true, message: msg };
      } catch {
        // fallback below
      }
    }

    return {
      platform: 'web',
      opened: false,
      message:
        'Microphone enabled. Hold Right Ctrl or F9 here to test push-to-talk.',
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

  useEffect(() => {
    const readSandboxCount = () => {
      try {
        const raw = window.localStorage.getItem('personal-os:practice-git-v1');
        if (!raw) {
          setGitSandboxCount(0);
          return;
        }
        const parsed = JSON.parse(raw) as { commits?: unknown[] };
        setGitSandboxCount(Array.isArray(parsed.commits) ? parsed.commits.length : 0);
      } catch {
        setGitSandboxCount(0);
      }
    };
    readSandboxCount();
    window.addEventListener('storage', readSandboxCount);
    return () => window.removeEventListener('storage', readSandboxCount);
  }, [activeSection]);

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

    let quickCount = 0;
    let noteCount = 0;

    for (const item of items) {
      if (item.type === 'task' || item.type === 'shopping') {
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
      git: gitSandboxCount,
      'git-inspector': 0,
      agenda: agendaCount,
    } satisfies Record<NavSection, number>;
  }, [items, calendarEvents, gitSandboxCount]);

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

  const syncLabel = !user
    ? 'Local only'
    : syncState === 'synced'
      ? 'Synced'
      : syncState === 'syncing'
        ? 'Syncing'
        : syncState === 'error'
          ? 'Sync Error'
          : 'Offline';

  const currentThemeLabel =
    settings.theme === 'system'
      ? 'System'
      : (THEME_OPTIONS.find((t) => t.id === settings.theme)?.label ?? 'Evening');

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

  const isFloatWindow =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('float') === '1';

  if (isFloatWindow) {
    return (
      <div className="h-dvh w-full bg-[var(--bg-canvas)] text-[var(--text)]">
        <MacCaptureWindow
          items={items}
          nowMs={nowMs}
          onSaveCapture={handleSaveVoiceCapture}
          onClose={() => {
            if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
              void import('@tauri-apps/api/window').then(({ getCurrentWindow }) =>
                getCurrentWindow().hide()
              );
            }
          }}
        />
      </div>
    );
  }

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
          {!settings.showLeftRail ? (
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() =>
                updateSettings({ showLeftRail: !settings.showLeftRail })
              }
              aria-label="Show left navigation rail"
              title="Show left sidebar"
              className="hidden h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-sage)] transition-colors hover:text-[var(--ink-primary)] md:inline-flex"
            >
              <PanelLeft className="h-4 w-4 stroke-[1.5]" />
            </button>
          ) : null}

          <div className="flex items-center gap-2 md:hidden">
            <h1 className="font-serif text-[22px] font-semibold tracking-tight text-[var(--ink-primary)]">
              {activeSection === 'quick'
                ? 'Capture'
                : activeSection === 'agenda'
                  ? 'Today'
                  : activeSection === 'notes'
                    ? 'Notes'
                    : activeSection === 'git'
                      ? 'Git Sandbox'
                      : 'Git Inspector'}
            </h1>
            {sectionCounts[activeSection] > 0 ? (
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                {sectionCounts[activeSection]}
              </span>
            ) : null}
          </div>

          <div
            className={`relative ${
              settings.showLeftRail ? 'md:hidden' : ''
            }`}
          >
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                if (user) {
                  setSyncPanelOpen((prev) => !prev);
                } else {
                  router.push('/login');
                }
              }}
              title={
                user
                  ? `Signed in as ${user.email ?? 'user'}. Click for sync details.`
                  : 'Sign in to enable Supabase cloud sync'
              }
              aria-label={syncLabel}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-transparent px-2 font-mono text-[11px] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:h-8 md:px-2.5"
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
                className={`hidden md:inline ${
                  syncState === 'synced'
                    ? 'text-[var(--accent-sage)]'
                    : syncState === 'syncing'
                      ? 'text-[var(--accent-gold)]'
                      : syncState === 'error'
                        ? 'text-[var(--accent-terracotta)]'
                        : 'text-[var(--ink-muted)]'
                }`}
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] md:hidden"
          >
            <Search className="h-4 w-4 stroke-[1.5]" />
          </button>

          {!settings.showLeftRail ? (
            <div className="relative hidden min-w-0 max-w-sm flex-1 items-center md:flex">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 stroke-[1.5] text-[var(--ink-muted)]" />
              <input
                ref={searchInputRef}
                tabIndex={settings.showTopBar ? 0 : -1}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                aria-label="Search items"
                className="h-8 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-8 pr-7 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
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
          ) : null}

          <div className="relative hidden md:block">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                setMoreMenuOpen(false);
                setThemeMenuOpen((prev) => !prev);
              }}
              aria-label="Choose color theme"
              aria-expanded={themeMenuOpen}
              title="Choose color theme"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-2.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <Palette className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
              <span className="hidden sm:inline">{currentThemeLabel}</span>
            </button>

            {themeMenuPresence.mounted ? (
              <div
                className={`fixed top-14 right-3 left-3 z-50 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] sm:left-auto sm:w-80 md:absolute md:top-10 md:right-0 ${
                  themeMenuPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-1.5">
                  {(
                    [
                      { id: 'evening', label: 'Evening', dot: '#1B1815' },
                      { id: 'paper', label: 'Paper', dot: '#F6F2E9' },
                      { id: 'system', label: 'System', dot: '#5C6E4E' },
                    ] as const
                  ).map((preset) => {
                    const active = settings.theme === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={(e) => {
                          updateSettings(
                            { theme: preset.id },
                            { clientX: e.clientX, clientY: e.clientY }
                          );
                          setThemeMenuOpen(false);
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--accent-sage)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: preset.dot }}
                          className="h-2.5 w-2.5 rounded-sm border border-[var(--border-hairline)]"
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setAllThemesOpen((prev) => !prev)}
                  className="mb-2 flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <span>Advanced: All themes ({THEME_OPTIONS.length})</span>
                  <span>{allThemesOpen ? 'Hide' : 'Show'}</span>
                </button>

                {allThemesOpen ? (
                <>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <input
                    type="search"
                    value={themeFilter}
                    onChange={(e) => setThemeFilter(e.target.value)}
                    placeholder={`Filter ${THEME_OPTIONS.length} themes...`}
                    aria-label="Filter themes"
                    className="h-7 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setThemeMenuOpen(false)}
                    aria-label="Close theme picker"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>

                <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                  {(['Dark', 'Light'] as const).map((group) => {
                    const q = themeFilter.trim().toLowerCase();
                    const entries = THEME_OPTIONS.filter((t) => {
                      const matchesGroup = group === 'Light' ? Boolean(t.isLight) : !t.isLight;
                      if (!matchesGroup) return false;
                      if (!q) return true;
                      return (
                        t.label.toLowerCase().includes(q) ||
                        t.subtitle.toLowerCase().includes(q)
                      );
                    });
                    if (entries.length === 0) return null;
                    return (
                      <div key={group}>
                        <p className="mb-1.5 px-1 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                          {group} ({entries.length})
                        </p>
                        <div className="grid grid-cols-2 gap-1">
                          {entries.map((opt) => {
                            const active = settings.theme === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={(e) => {
                                  updateSettings(
                                    { theme: opt.id },
                                    { clientX: e.clientX, clientY: e.clientY }
                                  );
                                  setThemeMenuOpen(false);
                                }}
                                className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
                                  active
                                    ? 'border-[var(--accent-sage)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                                    : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]'
                                }`}
                              >
                                <span className="flex shrink-0 items-center gap-0.5">
                                  {opt.swatches.map((hex, i) => (
                                    <span
                                      key={i}
                                      style={{ backgroundColor: hex }}
                                      className="h-2.5 w-2.5 rounded-sm border border-[var(--border-hairline)]"
                                    />
                                  ))}
                                </span>
                                <span className="truncate text-[11px]">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                </>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="relative hidden md:block">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                setThemeMenuOpen(false);
                setMoreMenuOpen((prev) => !prev);
              }}
              aria-label="More workspace options"
              aria-expanded={moreMenuOpen}
              title="Feedback, Layout & Shortcuts"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <MoreHorizontal className="h-4 w-4 stroke-[1.5]" />
            </button>

            {moreMenuPresence.mounted ? (
              <div
                className={`absolute top-10 right-0 z-50 w-56 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5 font-mono text-[11px] ${
                  moreMenuPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setFeedbackOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--accent-peach)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Send Feedback</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setAccessibilityOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Layout &amp; Settings</span>
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)]">Cmd+,</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setPaletteOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <span className="flex items-center gap-2">
                    <Command className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Command Palette</span>
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)]">Cmd+K</span>
                </button>
              </div>
            ) : null}
          </div>

          {authReady ? (
            user ? (
              <button
                type="button"
                tabIndex={settings.showTopBar ? 0 : -1}
                onClick={() => void signOut()}
                title={`Signed in as ${user.email ?? 'account'} — click to sign out`}
                aria-label="Sign out"
                className="hidden h-8 items-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:inline-flex"
              >
                <LogOut className="h-4 w-4 stroke-[1.5]" />
                <span>Sign out</span>
              </button>
            ) : (
              <Link
                href="/login"
                tabIndex={settings.showTopBar ? 0 : -1}
                className="hidden h-8 items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-sm)] border border-[var(--accent-strong)] bg-[var(--accent-strong)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90 md:inline-flex"
              >
                <LogIn className="h-4 w-4 stroke-[1.5]" />
                <span>Sign in</span>
              </Link>
            )
          ) : null}
        </div>
      </header>

      {/* Edge-to-edge 2-pane body */}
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
            onOpenSettings={() => setAccessibilityOpen(true)}
            onExportBackup={handleExportBackup}
            profile={user ? profile : null}
            onOpenProfile={() => {
              setProfileIsSetup(false);
              setProfileDialogOpen(true);
            }}
            syncLabel={syncLabel}
            syncState={
              !user
                ? 'local'
                : syncState === 'synced'
                  ? 'synced'
                  : syncState === 'syncing'
                    ? 'syncing'
                    : syncState === 'error'
                      ? 'error'
                      : 'local'
            }
            onOpenSync={() => {
              if (user) {
                setSyncPanelOpen((prev) => !prev);
              } else {
                router.push('/login');
              }
            }}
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
          {/* Mobile (<768px) Bottom Thumb-Zone Navigation: Today | Notes | (+) | Capture | More */}
          <section className="order-2 shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden">
            <nav
              aria-label="Mobile sections"
              className="grid grid-cols-5 items-center gap-1"
            >
              {(
                [
                  { id: 'agenda', label: 'Today', section: 'agenda' as NavSection },
                  { id: 'notes', label: 'Notes', section: 'notes' as NavSection },
                ] as const
              ).map((nav) => {
                const isActive = activeSection === nav.section;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => handleSelectSection(nav.section)}
                    className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[var(--accent)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <MobileNavIcon section={nav.section} />
                    <span className="truncate">{nav.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMobileAddOpen(true)}
                aria-label="Quick capture"
                className="mx-auto inline-flex h-11 w-12 items-center justify-center rounded-lg border border-[var(--accent-strong)] bg-[var(--accent-strong)] text-[var(--on-accent)] shadow-none hover:opacity-90"
              >
                <Plus className="h-5 w-5 stroke-[2]" />
              </button>

              <button
                type="button"
                onClick={() => handleSelectSection('quick')}
                className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                  activeSection === 'quick'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <MobileNavIcon section="quick" />
                <span className="truncate">Capture</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMoreOpen(true)}
                className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                  activeSection === 'git' || activeSection === 'git-inspector'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <MoreHorizontal className="h-4 w-4 stroke-[1.5]" />
                <span className="truncate">More</span>
              </button>
            </nav>
          </section>

          {/* Center workspace content */}
          <section
            aria-label="Workspace content"
            className="order-1 min-h-0 flex-1 overflow-hidden md:order-2"
          >
            <Toast
              open={Boolean(undoState)}
              message={
                undoState
                  ? `Deleted "${undoState.item.title || 'item'}"`
                  : ''
              }
              actionLabel="Undo"
              onAction={handleUndoDelete}
              onDismiss={() => {
                if (undoState) window.clearTimeout(undoState.timerId);
                setUndoState(null);
              }}
            />

            <Toast
              open={Boolean(captureUndoState)}
              message={
                captureUndoState
                  ? `Saved "${captureUndoState.item.title || 'capture'}"`
                  : ''
              }
              actionLabel="Undo"
              onAction={handleUndoVoiceCapture}
              onDismiss={() => {
                if (captureUndoState) window.clearTimeout(captureUndoState.timerId);
                setCaptureUndoState(null);
              }}
            />

            <ErrorBoundary
              key={activeSection}
              paneName={
                activeSection === 'notes'
                  ? 'Notes'
                  : activeSection === 'quick'
                    ? 'Capture'
                    : activeSection === 'git'
                      ? 'Git Sandbox'
                      : activeSection === 'git-inspector'
                        ? 'Git Inspector'
                        : 'Today'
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
                <CaptureListSkeleton />
              ) : (
                <CaptureHome
                  items={items}
                  nowMs={nowMs}
                  onSaveCapture={handleSaveVoiceCapture}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleSoftDelete}
                  onOpenMacWindow={() => setMacFloatOpen(true)}
                  defaultMode={settings.defaultCaptureMode}
                  voiceLanguage={settings.voiceLanguage}
                  silenceAutoSaveMs={settings.silenceAutoSaveMs}
                  confirmBeforeSave={settings.confirmBeforeSave}
                  desktopPttKey={settings.desktopPttKey}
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
                  onOpenAuth={() => router.push('/login')}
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
      </div>

      {/* Mobile (+) Quick Capture Bottom Sheet */}
      <Sheet
        open={mobileAddOpen}
        onClose={() => {
          mobileDictation.stop();
          setMobileAddOpen(false);
        }}
        title="New Capture"
      >
        <form onSubmit={handleMobileAddSubmit}>
          <div className="mb-3 flex gap-1.5 font-mono text-xs">
            {(
              [
                { id: 'quick', label: 'Quick note' },
                { id: 'task', label: 'Task' },
                { id: 'shopping', label: 'Checklist' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMobileAddType(t.id)}
                className={`min-h-[36px] flex-1 rounded-[var(--radius-sm)] border py-1.5 ${
                  mobileAddType === t.id
                    ? 'border-[var(--accent-strong)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                    : 'border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="mb-2.5 flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={mobileAddTitle}
              onChange={(e) => setMobileAddTitle(e.target.value)}
              placeholder={
                mobileAddType === 'quick'
                  ? 'Jot a thought...'
                  : mobileAddType === 'task'
                    ? 'Task title...'
                    : 'Checklist item...'
              }
              className="h-11 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={mobileDictation.toggle}
              aria-label={
                mobileDictation.listening
                  ? 'Stop voice dictation'
                  : 'Start voice dictation'
              }
              aria-pressed={mobileDictation.listening}
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border transition-colors ${
                mobileDictation.listening
                  ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)]/15 text-[var(--accent-terracotta)]'
                  : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {mobileDictation.listening ? (
                <Square className="h-4 w-4 fill-current stroke-[1.5]" />
              ) : (
                <Mic className="h-4 w-4 stroke-[1.5]" />
              )}
            </button>
          </div>
          {mobileDictation.listening || mobileDictation.error ? (
            <p
              className={`mb-2.5 font-mono text-[11px] ${
                mobileDictation.error
                  ? 'text-[var(--accent-terracotta)]'
                  : 'text-[var(--accent)]'
              }`}
            >
              {mobileDictation.error
                ? mobileDictation.error
                : mobileDictation.interimText
                  ? `Listening: "${mobileDictation.interimText}"`
                  : 'Listening… speak now'}
            </p>
          ) : null}
          {mobileAddType === 'task' ? (
            <input
              type="datetime-local"
              value={mobileAddDue}
              onChange={(e) => setMobileAddDue(e.target.value)}
              className="mb-3 h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--text)]"
            />
          ) : null}
          <button
            type="submit"
            className="h-11 w-full rounded-[var(--radius-sm)] bg-[var(--accent-strong)] font-mono text-xs font-medium text-[var(--on-accent)]"
          >
            Save
          </button>
        </form>
      </Sheet>

      {/* Mobile More Bottom Sheet */}
      <Sheet
        open={mobileMoreOpen}
        onClose={() => setMobileMoreOpen(false)}
        title="Tools & Settings"
      >
        <div className="space-y-3 font-mono text-xs">
          {/* Account & Sync card */}
          <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
            <div className="min-w-0">
              <p className="truncate font-serif text-sm font-medium text-[var(--text)]">
                {user
                  ? profile?.display_name || (profile ? `@${profile.handle}` : user.email)
                  : 'Local only'}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {user ? syncLabel : 'Sign in to sync across devices'}
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setProfileIsSetup(false);
                  setProfileDialogOpen(true);
                }}
                className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px] text-[var(--text)]"
              >
                Profile
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMoreOpen(false)}
                className="shrink-0 rounded-[var(--radius-sm)] bg-[var(--accent-strong)] px-3 py-1.5 text-[11px] font-medium text-[var(--on-accent)]"
              >
                Sign in
              </Link>
            )}
          </div>

          {/* Quick Theme Switcher */}
          <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-2">
            <span className="px-1.5 text-[11px] text-[var(--text-muted)]">Theme</span>
            <div className="flex gap-1">
              {(
                [
                  { id: 'evening', label: 'Evening' },
                  { id: 'paper', label: 'Paper' },
                  { id: 'system', label: 'System' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={(e) =>
                    updateSettings(
                      { theme: preset.id },
                      { clientX: e.clientX, clientY: e.clientY }
                    )
                  }
                  className={`rounded-[var(--radius-sm)] px-2.5 py-1 text-[11px] transition-colors ${
                    settings.theme === preset.id
                      ? 'bg-[var(--accent-strong)] text-[var(--on-accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Hardware Gesture & Permissions */}
          <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--text)]">
                Capture Gesture
              </span>
              <button
                type="button"
                onClick={async () => {
                  const res = await handleRequestCapturePermissions();
                  setGesturePermNote(res.message);
                }}
                className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] text-[var(--accent)]"
              >
                Permissions
              </button>
            </div>
            <div className="flex gap-1">
              {(
                [
                  { id: 'off', label: 'Off (Tile)' },
                  { id: 'volume_down', label: 'Vol Down' },
                  { id: 'volume_up', label: 'Vol Up' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSetAndroidGestureMode(opt.id)}
                  className={`flex-1 rounded-[var(--radius-sm)] py-1 text-[10px] transition-colors ${
                    androidGestureMode === opt.id
                      ? 'bg-[var(--accent-strong)] text-[var(--on-accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {gesturePermNote ? (
              <p className="text-[10px] leading-snug text-[var(--text-muted)]">
                {gesturePermNote}
              </p>
            ) : null}
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                handleSelectSection('git');
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
            >
              <GitBranch className="h-4 w-4 stroke-[1.5]" />
              <span>Git Sandbox</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                handleSelectSection('git-inspector');
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
            >
              <FolderGit2 className="h-4 w-4 stroke-[1.5]" />
              <span>Git Inspector</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setAccessibilityOpen(true);
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
            >
              <SlidersHorizontal className="h-4 w-4 stroke-[1.5]" />
              <span>Settings &amp; All Themes</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setFeedbackOpen(true);
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--accent-peach)] hover:bg-[var(--bg-surface)]"
            >
              <MessageSquarePlus className="h-4 w-4 stroke-[1.5]" />
              <span>Send Feedback</span>
            </button>
          </div>
        </div>
      </Sheet>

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
        onRequestPermissions={handleRequestCapturePermissions}
        onSyncAndroidGesture={handleSetAndroidGestureMode}
        onClose={() => setAccessibilityOpen(false)}
      />

      {macFloatOpen ? (
        <MacCaptureWindow
          items={items}
          nowMs={nowMs}
          onSaveCapture={handleSaveVoiceCapture}
          onClose={() => setMacFloatOpen(false)}
          defaultMode={settings.defaultCaptureMode}
          voiceLanguage={settings.voiceLanguage}
        />
      ) : null}

      <FeedbackModal
        open={feedbackOpen}
        userEmail={user?.email ?? null}
        onClose={() => setFeedbackOpen(false)}
      />

      {user ? (
        <ProfileDialog
          open={profileDialogOpen}
          isSetup={profileIsSetup}
          userId={user.id}
          profile={profile}
          onSaved={(next) => setProfile(next)}
          onExportData={handleExportBackup}
          onDeletedAccount={() => {
            setProfile(null);
            router.push('/login');
          }}
          onClose={() => setProfileDialogOpen(false)}
        />
      ) : null}

      <ErrorToast />
    </div>
  );
}
