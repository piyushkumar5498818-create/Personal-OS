import type { RealtimeChannel } from '@supabase/supabase-js';
import { pushPendingAttachments } from '@/lib/attachments/image-sync';
import {
  listPendingFolders,
  listPendingItems,
  markFoldersError,
  markFoldersSynced,
  markItemsError,
  markItemsSynced,
  mergeRemoteFoldersLWW,
  mergeRemoteItemsLWW,
  removeLocalFolderHard,
  removeLocalItemHard,
} from '@/lib/db/indexeddb';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  Folder,
  FolderSection,
  Item,
  ItemType,
  NoteAttachment,
} from '@/lib/types/item';

export type SyncConnectionState = 'synced' | 'syncing' | 'offline' | 'error';

export interface SyncOutcome {
  ok: boolean;
  changed?: boolean;
  errorMessage?: string | null;
}

export interface RemoteItemRow {
  id: string;
  user_id: string;
  type: ItemType;
  title: string;
  body: string;
  is_completed: boolean;
  priority: 0 | 1 | 2 | 3;
  folder: string | null;
  folder_id: string | null;
  tags: string[];
  attachments: NoteAttachment[];
  due_at: string | null;
  sync_to_gcal: boolean;
  gcal_event_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface RemoteFolderRow {
  id: string;
  user_id: string;
  parent_id: string | null;
  section: FolderSection;
  name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

const PUSH_BATCH_SIZE = 40;
const PULL_PAGE_SIZE = 250;

function getLastSyncKey(userId: string, table: 'items' | 'folders'): string {
  return `personal-os:last-sync:${table}:${userId}`;
}

function readLastSyncedAt(
  userId: string,
  table: 'items' | 'folders'
): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(getLastSyncKey(userId, table));
}

function writeLastSyncedAt(
  userId: string,
  table: 'items' | 'folders',
  isoTimestamp: string
): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(getLastSyncKey(userId, table), isoTimestamp);
}

export function clearSyncCursors(userId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(getLastSyncKey(userId, 'items'));
  window.localStorage.removeItem(getLastSyncKey(userId, 'folders'));
}

export function fromRemoteRow(row: RemoteItemRow): Item {
  return {
    id: row.id,
    user_id: row.user_id,
    type: row.type,
    title: row.title ?? '',
    body: row.body ?? '',
    is_completed: Boolean(row.is_completed),
    priority: row.priority ?? 0,
    folder: row.folder ?? null,
    folder_id: row.folder_id ?? null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    due_at: row.due_at ?? null,
    sync_to_gcal: Boolean(row.sync_to_gcal),
    gcal_event_id: row.gcal_event_id ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at ?? null,
    sync_status: 'synced',
  };
}

export function toRemoteRow(item: Item, userId: string): RemoteItemRow {
  return {
    id: item.id,
    user_id: userId,
    type: item.type,
    title: item.title,
    body: item.body,
    is_completed: item.is_completed,
    priority: item.priority,
    folder: item.folder,
    folder_id: item.folder_id ?? null,
    tags: item.tags,
    attachments: item.attachments ?? [],
    due_at: item.due_at,
    sync_to_gcal: item.sync_to_gcal,
    gcal_event_id: item.gcal_event_id,
    created_at: item.created_at,
    updated_at: item.updated_at,
    deleted_at: item.deleted_at,
  };
}

export function fromRemoteFolderRow(row: RemoteFolderRow): Folder {
  return {
    id: row.id,
    user_id: row.user_id,
    parent_id: row.parent_id ?? null,
    section: row.section ?? 'notes',
    name: row.name,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at ?? null,
    sync_status: 'synced',
  };
}

export function toRemoteFolderRow(
  folder: Folder,
  userId: string
): RemoteFolderRow {
  return {
    id: folder.id,
    user_id: userId,
    parent_id: folder.parent_id ?? null,
    section: folder.section,
    name: folder.name,
    created_at: folder.created_at,
    updated_at: folder.updated_at,
    deleted_at: folder.deleted_at,
  };
}

function sortFoldersParentsFirst(folders: Folder[]): Folder[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const depthCache = new Map<string, number>();

  function getDepth(id: string, visited = new Set<string>()): number {
    if (depthCache.has(id)) return depthCache.get(id)!;
    if (visited.has(id)) return 0;
    visited.add(id);
    const folder = byId.get(id);
    if (!folder || !folder.parent_id || !byId.has(folder.parent_id)) {
      depthCache.set(id, 0);
      return 0;
    }
    const d = 1 + getDepth(folder.parent_id, visited);
    depthCache.set(id, d);
    return d;
  }

  return [...folders].sort((a, b) => getDepth(a.id) - getDepth(b.id));
}

export async function pushPendingFolders(userId: string): Promise<SyncOutcome> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, errorMessage: null };
  }

  const pending = await listPendingFolders(userId);
  if (pending.length === 0) {
    return { ok: true, errorMessage: null };
  }

  const supabase = getSupabaseBrowserClient();
  const ordered = sortFoldersParentsFirst(pending);

  for (const folder of ordered) {
    const { error } = await supabase
      .from('folders')
      .upsert(toRemoteFolderRow(folder, userId), { onConflict: 'id' });

    if (error) {
      await markFoldersError(ordered.map((f) => f.id));
      return { ok: false, errorMessage: error.message };
    }
  }

  await markFoldersSynced(
    ordered.map((f) => ({ id: f.id, updated_at: f.updated_at })),
    userId
  );
  return { ok: true, errorMessage: null };
}

export async function pushPendingItems(userId: string): Promise<SyncOutcome> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, errorMessage: null };
  }

  const folderRes = await pushPendingFolders(userId);
  if (!folderRes.ok) {
    return folderRes;
  }

  await pushPendingAttachments(userId);

  const pending = await listPendingItems(userId);
  if (pending.length === 0) {
    return { ok: true, errorMessage: null };
  }

  const supabase = getSupabaseBrowserClient();

  // Batch upserts so large Finder folder imports never exceed request payload limits
  for (let i = 0; i < pending.length; i += PUSH_BATCH_SIZE) {
    const batch = pending.slice(i, i + PUSH_BATCH_SIZE);
    const payload = batch.map((item) => toRemoteRow(item, userId));

    const { error } = await supabase
      .from('items')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      await markItemsError(pending.slice(i).map((item) => item.id));
      return { ok: false, errorMessage: error.message };
    }

    await markItemsSynced(
      batch.map((item) => ({ id: item.id, updated_at: item.updated_at })),
      userId
    );
  }

  return { ok: true, errorMessage: null };
}

export async function pullRemoteFolderDeltas(
  userId: string
): Promise<SyncOutcome> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, changed: false, errorMessage: null };
  }

  const supabase = getSupabaseBrowserClient();
  const lastSyncedAt = readLastSyncedAt(userId, 'folders');

  let query = supabase
    .from('folders')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: true });

  if (lastSyncedAt) {
    const overlapIso = new Date(Date.parse(lastSyncedAt) - 2000).toISOString();
    query = query.gte('updated_at', overlapIso);
  }

  const { data, error } = await query;
  if (error || !data) {
    return {
      ok: false,
      changed: false,
      errorMessage: error?.message ?? 'Failed to fetch folders.',
    };
  }

  const remoteFolders = (data as RemoteFolderRow[]).map(fromRemoteFolderRow);
  const changed = await mergeRemoteFoldersLWW(remoteFolders);

  if (remoteFolders.length > 0) {
    const newest = remoteFolders[remoteFolders.length - 1].updated_at;
    writeLastSyncedAt(userId, 'folders', newest);
  } else if (!lastSyncedAt) {
    writeLastSyncedAt(userId, 'folders', new Date().toISOString());
  }

  return { ok: true, changed, errorMessage: null };
}

export async function pullRemoteDeltas(userId: string): Promise<SyncOutcome> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, changed: false, errorMessage: null };
  }

  const supabase = getSupabaseBrowserClient();
  const lastSyncedAt = readLastSyncedAt(userId, 'items');
  const overlapIso = lastSyncedAt
    ? new Date(Date.parse(lastSyncedAt) - 2000).toISOString()
    : null;

  let offset = 0;
  let anyChanged = false;
  let newestTimestamp: string | null = null;

  while (true) {
    let query = supabase
      .from('items')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: true })
      .range(offset, offset + PULL_PAGE_SIZE - 1);

    if (overlapIso) {
      query = query.gte('updated_at', overlapIso);
    } else {
      // On initial boot on a fresh device, skip soft-deleted rows
      query = query.is('deleted_at', null);
    }

    const { data, error } = await query;
    if (error || !data) {
      return {
        ok: false,
        changed: anyChanged,
        errorMessage: error?.message ?? 'Failed to fetch items.',
      };
    }

    const remoteItems = (data as RemoteItemRow[]).map(fromRemoteRow);
    if (remoteItems.length > 0) {
      const merged = await mergeRemoteItemsLWW(remoteItems);
      if (merged) anyChanged = true;
      newestTimestamp = remoteItems[remoteItems.length - 1].updated_at;
    }

    if (remoteItems.length < PULL_PAGE_SIZE) {
      break;
    }
    offset += PULL_PAGE_SIZE;
  }

  if (newestTimestamp) {
    writeLastSyncedAt(userId, 'items', newestTimestamp);
  } else if (!lastSyncedAt) {
    writeLastSyncedAt(userId, 'items', new Date().toISOString());
  }

  return { ok: true, changed: anyChanged, errorMessage: null };
}

export async function syncWithSupabase(userId: string): Promise<{
  state: SyncConnectionState;
  changed: boolean;
  errorMessage: string | null;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { state: 'offline', changed: false, errorMessage: null };
  }

  const pushedItemsRes = await pushPendingItems(userId);
  const pulledFolders = await pullRemoteFolderDeltas(userId);
  const pulledItems = await pullRemoteDeltas(userId);

  const firstError =
    pushedItemsRes.errorMessage ??
    pulledFolders.errorMessage ??
    pulledItems.errorMessage ??
    null;

  const changed = Boolean(pulledFolders.changed || pulledItems.changed);

  if (!pushedItemsRes.ok || !pulledFolders.ok || !pulledItems.ok) {
    return {
      state: firstError ? 'error' : 'offline',
      changed,
      errorMessage: firstError,
    };
  }

  const [remainingFolders, remainingItems] = await Promise.all([
    listPendingFolders(userId),
    listPendingItems(userId),
  ]);

  if (remainingFolders.length > 0 || remainingItems.length > 0) {
    const flushedAgain = await pushPendingItems(userId);
    if (!flushedAgain.ok) {
      return {
        state: flushedAgain.errorMessage ? 'error' : 'offline',
        changed,
        errorMessage: flushedAgain.errorMessage ?? null,
      };
    }
  }

  return {
    state: 'synced',
    changed,
    errorMessage: null,
  };
}

export function subscribeToRemoteItems(
  userId: string,
  callbacks: {
    onMergedChange: () => void;
    onStatusChange?: (state: SyncConnectionState) => void;
  }
): () => void {
  const supabase = getSupabaseBrowserClient();

  const channel: RealtimeChannel = supabase
    .channel(`workspace-sync:${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'items',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldRow = payload.old as Partial<RemoteItemRow>;
          if (oldRow?.id) {
            await removeLocalItemHard(oldRow.id);
            callbacks.onMergedChange();
          }
          return;
        }

        const newRow = payload.new as RemoteItemRow;
        if (!newRow?.id) return;

        const changed = await mergeRemoteItemsLWW([fromRemoteRow(newRow)]);
        if (changed) {
          callbacks.onMergedChange();
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'folders',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldRow = payload.old as Partial<RemoteFolderRow>;
          if (oldRow?.id) {
            await removeLocalFolderHard(oldRow.id);
            callbacks.onMergedChange();
          }
          return;
        }

        const newRow = payload.new as RemoteFolderRow;
        if (!newRow?.id) return;

        const changed = await mergeRemoteFoldersLWW([
          fromRemoteFolderRow(newRow),
        ]);
        if (changed) {
          callbacks.onMergedChange();
        }
      }
    )
    .subscribe((status) => {
      if (!callbacks.onStatusChange) return;
      if (status === 'SUBSCRIBED') {
        callbacks.onStatusChange(
          typeof navigator !== 'undefined' && !navigator.onLine
            ? 'offline'
            : 'synced'
        );
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        callbacks.onStatusChange('offline');
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
