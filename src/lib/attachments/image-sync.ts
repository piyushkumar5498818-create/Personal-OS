import {
  deleteAttachmentBlob,
  getAttachmentBlob,
  getLocalItemById,
  listPendingAttachmentBlobs,
  markAttachmentBlobSynced,
  nowUtc,
  putAttachmentBlob,
  safeRandomUUID,
  updateLocalItem,
} from '@/lib/db/indexeddb';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import type { Item, NoteAttachment } from '@/lib/types/item';

const ATTACHMENT_BUCKET = 'note-attachments';
const MAX_IMAGE_WIDTH = 1600;

export interface CompressedImageResult {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Compresses an image client-side to max 1600px width using WebP (or JPEG fallback).
 */
export async function compressImageBlob(
  file: Blob,
  maxWidth = MAX_IMAGE_WIDTH
): Promise<CompressedImageResult> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        blob: file,
        mimeType: file.type || 'image/png',
        width: bitmap.width,
        height: bitmap.height,
      };
    }

    ctx.drawImage(bitmap, 0, 0, width, height);

    const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.84);
    if (webpBlob) {
      return { blob: webpBlob, mimeType: 'image/webp', width, height };
    }

    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    if (jpegBlob) {
      return { blob: jpegBlob, mimeType: 'image/jpeg', width, height };
    }

    return {
      blob: file,
      mimeType: file.type || 'image/png',
      width: bitmap.width,
      height: bitmap.height,
    };
  } finally {
    bitmap.close();
  }
}

export async function savePastedImageLocally(
  noteId: string,
  file: Blob,
  userId: string | null
): Promise<NoteAttachment> {
  const compressed = await compressImageBlob(file);
  const id = safeRandomUUID();
  const ext = compressed.mimeType === 'image/jpeg' ? 'jpg' : 'webp';
  const ownerPrefix = userId ?? 'local';
  const storagePath = `${ownerPrefix}/${noteId}/${id}.${ext}`;
  const createdAt = nowUtc();

  await putAttachmentBlob({
    id,
    note_id: noteId,
    storage_path: storagePath,
    blob: compressed.blob,
    mime_type: compressed.mimeType,
    sync_status: 'pending',
    updated_at: createdAt,
  });

  return {
    id,
    storage_path: storagePath,
    mime_type: compressed.mimeType,
    width: compressed.width,
    height: compressed.height,
    size_bytes: compressed.blob.size,
    created_at: createdAt,
  };
}

export async function pushPendingAttachments(userId: string): Promise<void> {
  if (!hasSupabaseEnv()) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const pending = await listPendingAttachmentBlobs();
  if (pending.length === 0) return;

  const supabase = getSupabaseBrowserClient();

  for (const record of pending) {
    const ext = record.mime_type === 'image/jpeg' ? 'jpg' : 'webp';
    const finalPath = `${userId}/${record.note_id}/${record.id}.${ext}`;

    const { error } = await supabase.storage
      .from(ATTACHMENT_BUCKET)
      .upload(finalPath, record.blob, {
        contentType: record.mime_type,
        upsert: true,
      });

    if (error) {
      continue;
    }

    if (record.storage_path !== finalPath) {
      const parentItem = await getLocalItemById(record.note_id);
      if (parentItem && Array.isArray(parentItem.attachments)) {
        const updatedAttachments = parentItem.attachments.map((att) =>
          att.id === record.id ? { ...att, storage_path: finalPath } : att
        );
        await updateLocalItem(parentItem.id, {
          attachments: updatedAttachments,
        });
      }
    }

    await markAttachmentBlobSynced(record.id, finalPath);
  }
}

export async function loadAttachmentObjectUrl(
  attachment: NoteAttachment
): Promise<string | null> {
  const cached = await getAttachmentBlob(attachment.id);
  if (cached) {
    return URL.createObjectURL(cached.blob);
  }

  if (!hasSupabaseEnv()) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  if (attachment.storage_path.startsWith('local/')) return null;

  try {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.storage
      .from(ATTACHMENT_BUCKET)
      .download(attachment.storage_path);

    if (error || !data) {
      return null;
    }

    await putAttachmentBlob({
      id: attachment.id,
      note_id: '',
      storage_path: attachment.storage_path,
      blob: data,
      mime_type: attachment.mime_type || data.type || 'image/webp',
      sync_status: 'synced',
      updated_at: nowUtc(),
    });

    return URL.createObjectURL(data);
  } catch {
    return null;
  }
}

export async function deleteNoteAttachment(
  note: Item,
  attachmentId: string
): Promise<NoteAttachment[]> {
  const target = (note.attachments ?? []).find((a) => a.id === attachmentId);
  const remaining = (note.attachments ?? []).filter(
    (a) => a.id !== attachmentId
  );

  await deleteAttachmentBlob(attachmentId);

  if (
    target &&
    hasSupabaseEnv() &&
    typeof navigator !== 'undefined' &&
    navigator.onLine &&
    !target.storage_path.startsWith('local/')
  ) {
    const supabase = getSupabaseBrowserClient();
    await supabase.storage
      .from(ATTACHMENT_BUCKET)
      .remove([target.storage_path])
      .catch(() => undefined);
  }

  return remaining;
}
