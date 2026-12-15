import { buildOptimisticFolder, buildOptimisticItem } from '@/lib/db/indexeddb';
import type { Folder, Item } from '@/lib/types/item';

const MAX_IMPORT_FILE_BYTES = 512 * 1024;

const IGNORED_SEGMENTS = new Set([
  '.git',
  '.svn',
  '.hg',
  '.next',
  '.vscode',
  '.idea',
  'node_modules',
  '__pycache__',
  '.venv',
  'venv',
  'dist',
  'build',
  'out',
]);

const TEXT_NOTE_EXTENSIONS = new Set(['md', 'markdown', 'txt', 'rst', 'org']);

const CODE_EXTENSION_TO_LANG: Record<string, string> = {
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  hh: 'cpp',
  py: 'python',
  js: 'js',
  mjs: 'js',
  cjs: 'js',
  jsx: 'js',
  ts: 'ts',
  tsx: 'ts',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  sql: 'sql',
  json: 'json',
  yaml: 'yaml',
  yml: 'yaml',
  css: 'css',
  html: 'html',
  xml: 'xml',
};

export interface ImportDirectoryResult {
  newFolders: Folder[];
  newNotes: Item[];
  skippedCount: number;
  rootFolderName: string | null;
}

function getExtension(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === filename.length - 1) return '';
  return filename.slice(dotIdx + 1).toLowerCase();
}

function stripTextExtension(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  return dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
}

function folderLookupKey(parentId: string | null, name: string): string {
  return `${parentId ?? 'root'}::${name.trim().toLowerCase()}`;
}

/**
 * Replicates a Finder / Explorer directory tree (folders, subfolders, and text/code files)
 * into hierarchical Notes folders and structured Note items.
 */
export async function buildNotesImportFromFiles(
  fileList: FileList,
  options: {
    targetParentId: string | null;
    existingFolders: ReadonlyArray<Folder>;
    userId: string | null;
  }
): Promise<ImportDirectoryResult> {
  const folderMap = new Map<string, Folder>();
  for (const folder of options.existingFolders) {
    if (folder.section === 'notes' && folder.deleted_at === null) {
      folderMap.set(folderLookupKey(folder.parent_id, folder.name), folder);
    }
  }

  const newFolders: Folder[] = [];
  const newNotes: Item[] = [];
  let skippedCount = 0;
  let rootFolderName: string | null = null;

  const files = Array.from(fileList).sort((a, b) =>
    (a.webkitRelativePath || a.name).localeCompare(
      b.webkitRelativePath || b.name
    )
  );

  for (const file of files) {
    const relPath = file.webkitRelativePath || file.name;
    const segments = relPath.split('/').filter(Boolean);
    if (segments.length === 0) continue;

    if (!rootFolderName && segments.length > 1) {
      rootFolderName = segments[0];
    }

    const fileName = segments[segments.length - 1];
    const dirSegments = segments.slice(0, -1);

    if (
      fileName === '.DS_Store' ||
      fileName.startsWith('.') ||
      dirSegments.some((seg) => IGNORED_SEGMENTS.has(seg) || seg.startsWith('.'))
    ) {
      skippedCount += 1;
      continue;
    }

    const ext = getExtension(fileName);
    const isTextNote = TEXT_NOTE_EXTENSIONS.has(ext);
    const codeLang = CODE_EXTENSION_TO_LANG[ext];

    if ((!isTextNote && !codeLang) || file.size > MAX_IMPORT_FILE_BYTES) {
      skippedCount += 1;
      continue;
    }

    let currentParentId = options.targetParentId;
    for (const dirName of dirSegments) {
      const key = folderLookupKey(currentParentId, dirName);
      let folder = folderMap.get(key);
      if (!folder) {
        folder = buildOptimisticFolder({
          name: dirName,
          section: 'notes',
          parent_id: currentParentId,
          user_id: options.userId,
        });
        folderMap.set(key, folder);
        newFolders.push(folder);
      }
      currentParentId = folder.id;
    }

    let rawContent = '';
    try {
      rawContent = await file.text();
    } catch {
      skippedCount += 1;
      continue;
    }

    const title = isTextNote ? stripTextExtension(fileName) : fileName;
    const body = codeLang
      ? `\`\`\`${codeLang}\n${rawContent.replace(/\r?\n$/, '')}\n\`\`\``
      : rawContent;

    const note = buildOptimisticItem({
      type: 'note',
      title,
      body,
      folder_id: currentParentId,
      user_id: options.userId,
    });

    newNotes.push(note);
  }

  return {
    newFolders,
    newNotes,
    skippedCount,
    rootFolderName,
  };
}
