import { buildFolderPath } from '@/lib/items/folders';
import type { Folder, Item } from '@/lib/types/item';

export interface LanguageStat {
  key: string;
  label: string;
  count: number;
  lines: number;
  colorVar: string;
}

export interface FolderStat {
  id: string | null;
  name: string;
  count: number;
}

export interface WorkspaceStats {
  totalNotes: number;
  totalFolders: number;
  totalTasks: number;
  completedTasks: number;
  totalQuick: number;
  totalLinesOfCode: number;
  languages: LanguageStat[];
  topFolders: FolderStat[];
}

export interface OrganizeMove {
  item: Item;
  fromFolderName: string;
  targetFolderName: string;
}

export interface OrganizePlan {
  foldersToCreate: string[];
  moves: OrganizeMove[];
}

const LANGUAGE_META: Record<
  string,
  { label: string; folderName: string; colorVar: string }
> = {
  cpp: { label: 'C++', folderName: 'C++', colorVar: 'var(--accent-sage)' },
  c: { label: 'C', folderName: 'C', colorVar: 'var(--accent-peach)' },
  python: {
    label: 'Python',
    folderName: 'Python',
    colorVar: 'var(--accent-gold)',
  },
  html: {
    label: 'HTML / CSS',
    folderName: 'Web (HTML & CSS)',
    colorVar: 'var(--accent-terracotta)',
  },
  js: {
    label: 'JavaScript / TS',
    folderName: 'JavaScript',
    colorVar: 'var(--accent-gold)',
  },
  markdown: {
    label: 'Notes / Markdown',
    folderName: 'General Notes',
    colorVar: 'var(--ink-muted)',
  },
};

export function detectNoteLanguage(note: Item): {
  key: keyof typeof LANGUAGE_META;
  codeLines: number;
} {
  const title = note.title.toLowerCase();
  const body = note.body;

  // Count fenced code lines if present
  const fenceMatches = [...body.matchAll(/```([^\n]*)\r?\n([\s\S]*?)```/g)];
  let codeLines = 0;
  let fenceLang = '';
  for (const m of fenceMatches) {
    if (!fenceLang && m[1]) {
      fenceLang = m[1].trim().toLowerCase();
    }
    codeLines += m[2].split(/\r?\n/).length;
  }

  const check = (lang: string): keyof typeof LANGUAGE_META | null => {
    if (lang === 'cpp' || lang === 'c++' || lang === 'cc' || lang === 'cxx') {
      return 'cpp';
    }
    if (lang === 'c') return 'c';
    if (lang === 'py' || lang === 'python' || lang === 'python3') {
      return 'python';
    }
    if (lang === 'html' || lang === 'htm' || lang === 'css') return 'html';
    if (
      lang === 'js' ||
      lang === 'javascript' ||
      lang === 'ts' ||
      lang === 'typescript'
    ) {
      return 'js';
    }
    return null;
  };

  const fromFence = check(fenceLang);
  if (fromFence) return { key: fromFence, codeLines };

  if (/\.(cpp|cc|cxx|hpp)$/.test(title)) {
    return { key: 'cpp', codeLines: codeLines || body.split(/\r?\n/).length };
  }
  if (/\.(c|h)$/.test(title)) {
    return { key: 'c', codeLines: codeLines || body.split(/\r?\n/).length };
  }
  if (/\.py$/.test(title)) {
    return { key: 'python', codeLines: codeLines || body.split(/\r?\n/).length };
  }
  if (/\.(html|htm|css)$/.test(title)) {
    return { key: 'html', codeLines: codeLines || body.split(/\r?\n/).length };
  }
  if (/\.(js|mjs|cjs|ts|tsx|jsx)$/.test(title)) {
    return { key: 'js', codeLines: codeLines || body.split(/\r?\n/).length };
  }

  return { key: 'markdown', codeLines };
}

export function computeWorkspaceStats(
  items: Item[],
  folders: Folder[]
): WorkspaceStats {
  const notes = items.filter((i) => i.type === 'note');
  const tasks = items.filter((i) => i.type === 'task' || i.type === 'shopping');
  const quick = items.filter((i) => i.type === 'quick');

  const langCounts = new Map<string, { count: number; lines: number }>();
  const folderCounts = new Map<string | null, number>();
  let totalLinesOfCode = 0;

  for (const note of notes) {
    const { key, codeLines } = detectNoteLanguage(note);
    totalLinesOfCode += codeLines;
    const prev = langCounts.get(key) ?? { count: 0, lines: 0 };
    langCounts.set(key, {
      count: prev.count + 1,
      lines: prev.lines + codeLines,
    });

    const fKey = note.folder_id ?? null;
    folderCounts.set(fKey, (folderCounts.get(fKey) ?? 0) + 1);
  }

  const languages: LanguageStat[] = Array.from(langCounts.entries())
    .map(([key, stat]) => {
      const meta = LANGUAGE_META[key] ?? LANGUAGE_META.markdown;
      return {
        key,
        label: meta.label,
        count: stat.count,
        lines: stat.lines,
        colorVar: meta.colorVar,
      };
    })
    .sort((a, b) => b.count - a.count);

  const noteFolders = folders.filter((f) => f.section === 'notes');
  const topFolders: FolderStat[] = Array.from(folderCounts.entries())
    .map(([id, count]) => ({
      id,
      name: id ? buildFolderPath(noteFolders, id) : 'Root Directory',
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    totalNotes: notes.length,
    totalFolders: folders.length,
    totalTasks: tasks.length,
    completedTasks: tasks.filter((t) => t.is_completed).length,
    totalQuick: quick.length,
    totalLinesOfCode,
    languages,
    topFolders,
  };
}

export function buildLanguageOrganizePlan(
  notes: Item[],
  folders: Folder[]
): OrganizePlan {
  const noteFolders = folders.filter((f) => f.section === 'notes');
  const rootFoldersByName = new Map<string, Folder>();
  for (const folder of noteFolders) {
    if (!folder.parent_id) {
      rootFoldersByName.set(folder.name.toLowerCase(), folder);
    }
  }

  const foldersToCreateSet = new Set<string>();
  const moves: OrganizeMove[] = [];

  for (const note of notes) {
    const { key } = detectNoteLanguage(note);
    const targetFolderName = LANGUAGE_META[key].folderName;
    const existingTarget = rootFoldersByName.get(targetFolderName.toLowerCase());

    if (existingTarget && note.folder_id === existingTarget.id) {
      continue;
    }

    if (!existingTarget) {
      foldersToCreateSet.add(targetFolderName);
    }

    const fromFolderName = note.folder_id
      ? buildFolderPath(noteFolders, note.folder_id)
      : 'Root Directory';

    moves.push({
      item: note,
      fromFolderName,
      targetFolderName,
    });
  }

  return {
    foldersToCreate: Array.from(foldersToCreateSet).sort(),
    moves,
  };
}
