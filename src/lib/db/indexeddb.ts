import Dexie, { type EntityTable } from 'dexie';
import type {
  CachedAttachmentBlob,
  CalendarEvent,
  CreateFolderInput,
  CreateItemInput,
  Folder,
  FolderSection,
  Item,
  ItemType,
} from '@/lib/types/item';

class PersonalOSDatabase extends Dexie {
  items!: EntityTable<Item, 'id'>;
  folders!: EntityTable<Folder, 'id'>;
  calendar_events!: EntityTable<CalendarEvent, 'id'>;
  attachment_blobs!: EntityTable<CachedAttachmentBlob, 'id'>;

  constructor() {
    super('personal-os');
    this.version(1).stores({
      items: 'id, type, is_completed, due_at, updated_at, deleted_at, sync_status',
    });
    this.version(2).stores({
      items: 'id, type, is_completed, due_at, updated_at, deleted_at, sync_status',
      calendar_events: 'id, start_at, end_at',
    });
    this.version(3).stores({
      items:
        'id, type, folder_id, is_completed, due_at, updated_at, deleted_at, sync_status',
      folders: 'id, parent_id, section, updated_at, deleted_at, sync_status',
      calendar_events: 'id, start_at, end_at',
    });
    this.version(4).stores({
      items:
        'id, type, folder_id, is_completed, due_at, updated_at, deleted_at, sync_status',
      folders: 'id, parent_id, section, updated_at, deleted_at, sync_status',
      calendar_events: 'id, start_at, end_at',
      attachment_blobs: 'id, note_id, storage_path, sync_status',
    });
  }
}

let dbInstance: PersonalOSDatabase | null = null;

function getDb(): PersonalOSDatabase | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!dbInstance) {
    dbInstance = new PersonalOSDatabase();
  }
  return dbInstance;
}

export function nowUtc(): string {
  return new Date().toISOString();
}

const PREFIX_MAP: ReadonlyArray<{ prefix: string; type: ItemType }> = [
  { prefix: 't:', type: 'task' },
  { prefix: '[] ', type: 'task' },
  { prefix: 's:', type: 'shopping' },
  { prefix: 'buy:', type: 'shopping' },
  { prefix: 'n:', type: 'note' },
  { prefix: 'q:', type: 'quick' },
];

/**
 * Parses fast capture prefixes (e.g. "t: Submit lab", "s: Milk", "n: Lecture 4")
 * and splits multiline text into title + body.
 */
export function parseCaptureInput(
  rawText: string,
  fallbackType: ItemType
): { type: ItemType; title: string; body: string } {
  const trimmed = rawText.trim();
  const lower = trimmed.toLowerCase();

  let detectedType: ItemType = fallbackType;
  let content = trimmed;

  for (const entry of PREFIX_MAP) {
    if (lower.startsWith(entry.prefix)) {
      detectedType = entry.type;
      content = trimmed.slice(entry.prefix.length).trim();
      break;
    }
  }

  const newlineIndex = content.indexOf('\n');
  if (newlineIndex === -1) {
    return { type: detectedType, title: content, body: '' };
  }

  const title = content.slice(0, newlineIndex).trim();
  const body = content.slice(newlineIndex + 1).trim();
  return { type: detectedType, title, body };
}

export function safeRandomUUID(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function buildOptimisticItem(
  input: CreateItemInput & { user_id?: string | null }
): Item {
  const timestamp = nowUtc();
  return {
    id: safeRandomUUID(),
    user_id: input.user_id ?? null,
    type: input.type,
    title: input.title,
    body: input.body ?? '',
    is_completed: false,
    priority: input.priority ?? 0,
    folder: null,
    folder_id: input.folder_id ?? null,
    tags: [],
    attachments: [],
    due_at: input.due_at ?? null,
    sync_to_gcal: input.sync_to_gcal ?? false,
    gcal_event_id: null,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
    sync_status: 'pending',
  };
}

export function buildOptimisticFolder(input: CreateFolderInput): Folder {
  const timestamp = nowUtc();
  return {
    id: safeRandomUUID(),
    user_id: input.user_id ?? null,
    parent_id: input.parent_id ?? null,
    section: input.section,
    name: input.name.trim(),
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
    sync_status: 'pending',
  };
}

export async function listActiveItems(userId?: string | null): Promise<Item[]> {
  const db = getDb();
  if (!db) return [];
  const all = await db.items.toArray();
  return all
    .filter((item) => {
      if (item.deleted_at !== null) return false;
      if (userId && item.user_id !== null && item.user_id !== userId) {
        return false;
      }
      return true;
    })
    .map((item) => ({
      ...item,
      folder_id: item.folder_id ?? null,
      attachments: Array.isArray(item.attachments) ? item.attachments : [],
    }))
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
}

export async function listActiveFolders(
  userId?: string | null,
  section?: FolderSection
): Promise<Folder[]> {
  const db = getDb();
  if (!db) return [];
  const all = await db.folders.toArray();
  return all
    .filter((folder) => {
      if (folder.deleted_at !== null) return false;
      if (section && folder.section !== section) return false;
      if (userId && folder.user_id !== null && folder.user_id !== userId) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function persistItem(item: Item): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.items.put(item);
}

export async function persistFolder(folder: Folder): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.folders.put(folder);
}

export async function persistFoldersAndItemsBulk(
  folders: ReadonlyArray<Folder>,
  items: ReadonlyArray<Item>
): Promise<void> {
  const db = getDb();
  if (!db || (folders.length === 0 && items.length === 0)) return;
  await db.transaction('rw', db.folders, db.items, async () => {
    if (folders.length > 0) {
      await db.folders.bulkPut([...folders]);
    }
    if (items.length > 0) {
      await db.items.bulkPut([...items]);
    }
  });
}

export async function updateLocalItem(
  id: string,
  patch: Partial<
    Pick<
      Item,
      | 'type'
      | 'title'
      | 'body'
      | 'folder_id'
      | 'attachments'
      | 'is_completed'
      | 'priority'
      | 'due_at'
      | 'sync_to_gcal'
      | 'gcal_event_id'
    >
  >
): Promise<Item | null> {
  const db = getDb();
  if (!db) return null;
  const existing = await db.items.get(id);
  if (!existing) return null;

  const updated: Item = {
    ...existing,
    ...patch,
    updated_at: nowUtc(),
    sync_status: 'pending',
  };
  await db.items.put(updated);
  return updated;
}

export async function updateLocalFolder(
  id: string,
  patch: Partial<Pick<Folder, 'name' | 'parent_id'>>
): Promise<Folder | null> {
  const db = getDb();
  if (!db) return null;
  const existing = await db.folders.get(id);
  if (!existing) return null;

  const updated: Folder = {
    ...existing,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    updated_at: nowUtc(),
    sync_status: 'pending',
  };
  await db.folders.put(updated);
  return updated;
}

export async function softDeleteLocalItem(id: string): Promise<Item | null> {
  const db = getDb();
  if (!db) return null;
  const existing = await db.items.get(id);
  if (!existing) return null;

  const timestamp = nowUtc();
  const deleted: Item = {
    ...existing,
    deleted_at: timestamp,
    updated_at: timestamp,
    sync_status: 'pending',
  };
  await db.items.put(deleted);
  return deleted;
}

/**
 * Soft-deletes a folder and its descendant subfolders, moving any contained
 * items cleanly back to root (folder_id = null) so no notes or checklists are lost.
 */
export async function softDeleteLocalFolderTree(
  rootFolderId: string
): Promise<string[]> {
  const db = getDb();
  if (!db) return [];

  const deletedIds: string[] = [];
  const timestamp = nowUtc();

  await db.transaction('rw', db.folders, db.items, async () => {
    const allFolders = await db.folders.toArray();
    const toDelete = new Set<string>([rootFolderId]);

    let added = true;
    while (added) {
      added = false;
      for (const f of allFolders) {
        if (f.deleted_at === null && f.parent_id && toDelete.has(f.parent_id) && !toDelete.has(f.id)) {
          toDelete.add(f.id);
          added = true;
        }
      }
    }

    for (const id of toDelete) {
      const existing = allFolders.find((f) => f.id === id);
      if (existing && existing.deleted_at === null) {
        await db.folders.put({
          ...existing,
          deleted_at: timestamp,
          updated_at: timestamp,
          sync_status: 'pending',
        });
        deletedIds.push(id);
      }
    }

    const allItems = await db.items.toArray();
    for (const item of allItems) {
      if (item.deleted_at === null && item.folder_id && toDelete.has(item.folder_id)) {
        await db.items.put({
          ...item,
          folder_id: null,
          updated_at: timestamp,
          sync_status: 'pending',
        });
      }
    }
  });

  return deletedIds;
}

export async function restoreLocalItem(id: string): Promise<Item | null> {
  const db = getDb();
  if (!db) return null;
  const existing = await db.items.get(id);
  if (!existing) return null;

  const restored: Item = {
    ...existing,
    deleted_at: null,
    updated_at: nowUtc(),
    sync_status: 'pending',
  };
  await db.items.put(restored);
  return restored;
}

export async function listPendingItems(userId: string): Promise<Item[]> {
  const db = getDb();
  if (!db) return [];
  const all = await db.items.toArray();
  return all
    .filter(
      (item) =>
        item.sync_status !== 'synced' &&
        (item.user_id === null || item.user_id === userId)
    )
    .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
}

export async function listPendingFolders(userId: string): Promise<Folder[]> {
  const db = getDb();
  if (!db) return [];
  const all = await db.folders.toArray();
  return all
    .filter(
      (folder) =>
        folder.sync_status !== 'synced' &&
        (folder.user_id === null || folder.user_id === userId)
    )
    .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
}

export async function markItemsSynced(
  pushedItems: ReadonlyArray<{ id: string; updated_at: string }>,
  userId: string
): Promise<void> {
  const db = getDb();
  if (!db || pushedItems.length === 0) return;

  await db.transaction('rw', db.items, async () => {
    for (const pushed of pushedItems) {
      const current = await db.items.get(pushed.id);
      if (!current) continue;
      if (Date.parse(current.updated_at) === Date.parse(pushed.updated_at)) {
        await db.items.put({
          ...current,
          user_id: userId,
          sync_status: 'synced',
        });
      }
    }
  });
}

export async function markFoldersSynced(
  pushedFolders: ReadonlyArray<{ id: string; updated_at: string }>,
  userId: string
): Promise<void> {
  const db = getDb();
  if (!db || pushedFolders.length === 0) return;

  await db.transaction('rw', db.folders, async () => {
    for (const pushed of pushedFolders) {
      const current = await db.folders.get(pushed.id);
      if (!current) continue;
      if (Date.parse(current.updated_at) === Date.parse(pushed.updated_at)) {
        await db.folders.put({
          ...current,
          user_id: userId,
          sync_status: 'synced',
        });
      }
    }
  });
}

export async function markItemsError(
  failedIds: ReadonlyArray<string>
): Promise<void> {
  const db = getDb();
  if (!db || failedIds.length === 0) return;

  await db.transaction('rw', db.items, async () => {
    for (const id of failedIds) {
      const current = await db.items.get(id);
      if (!current || current.sync_status === 'synced') continue;
      await db.items.put({ ...current, sync_status: 'error' });
    }
  });
}

export async function markFoldersError(
  failedIds: ReadonlyArray<string>
): Promise<void> {
  const db = getDb();
  if (!db || failedIds.length === 0) return;

  await db.transaction('rw', db.folders, async () => {
    for (const id of failedIds) {
      const current = await db.folders.get(id);
      if (!current || current.sync_status === 'synced') continue;
      await db.folders.put({ ...current, sync_status: 'error' });
    }
  });
}

/**
 * Merges remote items into IndexedDB using UTC updated_at last-write-wins.
 * Returns true if any local item was inserted or updated.
 */
export async function mergeRemoteItemsLWW(
  remoteItems: ReadonlyArray<Item>
): Promise<boolean> {
  const db = getDb();
  if (!db || remoteItems.length === 0) return false;

  let changed = false;

  await db.transaction('rw', db.items, async () => {
    const existingList = await db.items.bulkGet(remoteItems.map((r) => r.id));
    const toWrite: Item[] = [];

    for (let i = 0; i < remoteItems.length; i += 1) {
      const remote = remoteItems[i];
      const local = existingList[i];
      if (!local) {
        toWrite.push({ ...remote, sync_status: 'synced' });
        changed = true;
        continue;
      }

      const remoteMs = Date.parse(remote.updated_at);
      const localMs = Date.parse(local.updated_at);

      if (local.sync_status === 'pending' && localMs > remoteMs) {
        continue;
      }

      if (
        remoteMs > localMs ||
        (remoteMs === localMs && local.sync_status !== 'synced')
      ) {
        toWrite.push({ ...remote, sync_status: 'synced' });
        changed = true;
      }
    }

    if (toWrite.length > 0) {
      await db.items.bulkPut(toWrite);
    }
  });

  return changed;
}

/**
 * Merges remote folders into IndexedDB using UTC updated_at last-write-wins.
 * Returns true if any local folder was inserted or updated.
 */
export async function mergeRemoteFoldersLWW(
  remoteFolders: ReadonlyArray<Folder>
): Promise<boolean> {
  const db = getDb();
  if (!db || remoteFolders.length === 0) return false;

  let changed = false;

  await db.transaction('rw', db.folders, async () => {
    const existingList = await db.folders.bulkGet(
      remoteFolders.map((r) => r.id)
    );
    const toWrite: Folder[] = [];

    for (let i = 0; i < remoteFolders.length; i += 1) {
      const remote = remoteFolders[i];
      const local = existingList[i];
      if (!local) {
        toWrite.push({ ...remote, sync_status: 'synced' });
        changed = true;
        continue;
      }

      const remoteMs = Date.parse(remote.updated_at);
      const localMs = Date.parse(local.updated_at);

      if (local.sync_status === 'pending' && localMs > remoteMs) {
        continue;
      }

      if (
        remoteMs > localMs ||
        (remoteMs === localMs && local.sync_status !== 'synced')
      ) {
        toWrite.push({ ...remote, sync_status: 'synced' });
        changed = true;
      }
    }

    if (toWrite.length > 0) {
      await db.folders.bulkPut(toWrite);
    }
  });

  return changed;
}

export async function removeLocalItemHard(id: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.items.delete(id);
}

export async function removeLocalFolderHard(id: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.folders.delete(id);
}

export async function listCachedCalendarEvents(): Promise<CalendarEvent[]> {
  const db = getDb();
  if (!db) return [];
  const all = await db.calendar_events.toArray();
  return all.sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
}

export async function replaceCachedCalendarEvents(
  events: ReadonlyArray<CalendarEvent>
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.transaction('rw', db.calendar_events, async () => {
    await db.calendar_events.clear();
    if (events.length > 0) {
      await db.calendar_events.bulkPut([...events]);
    }
  });
}

export async function upsertCachedCalendarEvent(
  event: CalendarEvent
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.calendar_events.put(event);
}

export async function removeCachedCalendarEvent(eventId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.calendar_events.delete(eventId);
}

export async function clearCachedCalendarEvents(): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.calendar_events.clear();
}

export async function putAttachmentBlob(
  record: CachedAttachmentBlob
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.attachment_blobs.put(record);
}

export async function getAttachmentBlob(
  id: string
): Promise<CachedAttachmentBlob | undefined> {
  const db = getDb();
  if (!db) return undefined;
  return db.attachment_blobs.get(id);
}

export async function listPendingAttachmentBlobs(): Promise<
  CachedAttachmentBlob[]
> {
  const db = getDb();
  if (!db) return [];
  const all = await db.attachment_blobs.toArray();
  return all.filter((entry) => entry.sync_status !== 'synced');
}

export async function markAttachmentBlobSynced(
  id: string,
  storagePath: string
): Promise<void> {
  const db = getDb();
  if (!db) return;
  const existing = await db.attachment_blobs.get(id);
  if (!existing) return;
  await db.attachment_blobs.put({
    ...existing,
    storage_path: storagePath,
    sync_status: 'synced',
    updated_at: nowUtc(),
  });
}

export async function deleteAttachmentBlob(id: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.attachment_blobs.delete(id);
}

export async function getLocalItemById(id: string): Promise<Item | undefined> {
  const db = getDb();
  if (!db) return undefined;
  return db.items.get(id);
}
