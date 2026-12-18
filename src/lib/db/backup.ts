import type { Folder, Item } from '@/lib/types/item';

export interface WorkspaceBackupFile {
  version: 1;
  exportedAt: string;
  folders: Folder[];
  items: Item[];
}

export function createWorkspaceBackupJson(
  items: Item[],
  folders: Folder[]
): string {
  const payload: WorkspaceBackupFile = {
    version: 1,
    exportedAt: new Date().toISOString(),
    folders,
    items,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWorkspaceBackupJson(rawText: string): {
  folders: Folder[];
  items: Item[];
} {
  const parsed = JSON.parse(rawText) as Partial<WorkspaceBackupFile>;
  if (
    !parsed ||
    !Array.isArray(parsed.folders) ||
    !Array.isArray(parsed.items)
  ) {
    throw new Error('Invalid backup file: expected folders and items arrays.');
  }
  return {
    folders: parsed.folders,
    items: parsed.items,
  };
}
