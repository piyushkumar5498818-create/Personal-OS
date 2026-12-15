export type ItemType = 'quick' | 'note' | 'task' | 'shopping';

export type SyncStatus = 'pending' | 'synced' | 'error';

export type FolderSection = 'notes' | 'checklists';

export interface Folder {
  id: string;
  user_id: string | null;
  parent_id: string | null;
  section: FolderSection;
  name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
}

export interface CreateFolderInput {
  name: string;
  section: FolderSection;
  parent_id?: string | null;
  user_id?: string | null;
}

export interface NoteAttachment {
  id: string;
  storage_path: string;
  mime_type: string;
  width: number;
  height: number;
  size_bytes: number;
  created_at: string;
}

export interface CachedAttachmentBlob {
  id: string;
  note_id: string;
  storage_path: string;
  blob: Blob;
  mime_type: string;
  sync_status: SyncStatus;
  updated_at: string;
}

export interface Item {
  id: string;
  user_id: string | null;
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
  sync_status: SyncStatus;
}

export interface CreateItemInput {
  type: ItemType;
  title: string;
  body?: string;
  folder_id?: string | null;
  due_at?: string | null;
  priority?: 0 | 1 | 2 | 3;
  sync_to_gcal?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  start_at: string;
  end_at: string;
  is_all_day: boolean;
  location: string | null;
  html_link: string | null;
  status: string;
  updated_at: string;
}

export type FilterMode = 'all' | 'agenda' | ItemType;
