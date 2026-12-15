import type { Folder, FolderSection } from '@/lib/types/item';

export type FolderSelection = 'all' | 'root' | string;

export interface FolderOption {
  id: string;
  name: string;
  path: string;
  depth: number;
}

export function buildFolderPath(
  folders: ReadonlyArray<Folder>,
  folderId: string | null
): string {
  if (!folderId) return 'Root Directory';
  const byId = new Map(folders.map((f) => [f.id, f]));
  const parts: string[] = [];
  const visited = new Set<string>();

  let currentId: string | null = folderId;
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const folder = byId.get(currentId);
    if (!folder) break;
    parts.unshift(folder.name);
    currentId = folder.parent_id;
  }

  return parts.length > 0 ? parts.join(' / ') : 'Root Directory';
}

export function getFolderOptions(
  folders: ReadonlyArray<Folder>,
  section: FolderSection
): FolderOption[] {
  const scoped = folders.filter((f) => f.section === section);
  const childrenMap = new Map<string | null, Folder[]>();

  for (const folder of scoped) {
    const parentKey =
      folder.parent_id && scoped.some((f) => f.id === folder.parent_id)
        ? folder.parent_id
        : null;
    const list = childrenMap.get(parentKey) ?? [];
    list.push(folder);
    childrenMap.set(parentKey, list);
  }

  for (const list of childrenMap.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const result: FolderOption[] = [];
  function walk(parentId: string | null, depth: number, prefix: string[]) {
    const children = childrenMap.get(parentId) ?? [];
    for (const child of children) {
      const pathParts = [...prefix, child.name];
      result.push({
        id: child.id,
        name: child.name,
        path: pathParts.join(' / '),
        depth,
      });
      walk(child.id, depth + 1, pathParts);
    }
  }

  walk(null, 0, []);
  return result;
}
