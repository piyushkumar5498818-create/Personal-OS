export interface NoteSnapshot {
  id: string;
  noteId: string;
  title: string;
  body: string;
  savedAt: string;
}

const HISTORY_PREFIX = 'personal-os:note-history:';
const MAX_SNAPSHOTS = 15;

export function listNoteSnapshots(noteId: string): NoteSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${HISTORY_PREFIX}${noteId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as NoteSnapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNoteSnapshot(
  noteId: string,
  title: string,
  body: string
): NoteSnapshot[] {
  if (typeof window === 'undefined') return [];
  const existing = listNoteSnapshots(noteId);
  const latest = existing[0];
  if (latest && latest.title === title && latest.body === body) {
    return existing;
  }

  const next: NoteSnapshot = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    noteId,
    title,
    body,
    savedAt: new Date().toISOString(),
  };

  const updated = [next, ...existing].slice(0, MAX_SNAPSHOTS);
  try {
    window.localStorage.setItem(
      `${HISTORY_PREFIX}${noteId}`,
      JSON.stringify(updated)
    );
  } catch {
    // ignore quota errors
  }
  return updated;
}
