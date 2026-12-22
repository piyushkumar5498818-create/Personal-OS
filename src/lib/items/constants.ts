import type { ItemType } from '@/lib/types/item';

export type NavSection = 'quick' | 'agenda' | 'notes' | 'git' | 'git-inspector';

export interface TypeMeta {
  type: ItemType;
  label: string;
  shortLabel: string;
  placeholder: string;
  shortcut?: string;
}

export const ITEM_TYPE_LIST: ReadonlyArray<TypeMeta> = [
  {
    type: 'task',
    label: 'Task',
    shortLabel: 'Task',
    placeholder: 'Add a task (Enter to save, or prefix n: note, s: checklist)...',
    shortcut: 'T',
  },
  {
    type: 'quick',
    label: 'Quick Note',
    shortLabel: 'Quick',
    placeholder: 'Jot a quick thought (Enter to save, Shift+Enter for lines)...',
    shortcut: 'N',
  },
  {
    type: 'note',
    label: 'Note',
    shortLabel: 'Note',
    placeholder: 'Note title (Shift+Enter for body)...',
  },
  {
    type: 'shopping',
    label: 'Checklist',
    shortLabel: 'Check',
    placeholder: 'Add a checklist item...',
  },
];

export const ITEM_TYPE_META: Record<ItemType, TypeMeta> = {
  task: ITEM_TYPE_LIST[0],
  quick: ITEM_TYPE_LIST[1],
  note: ITEM_TYPE_LIST[2],
  shopping: ITEM_TYPE_LIST[3],
};

export const PRIMARY_NAV_SECTIONS: ReadonlyArray<{
  section: NavSection;
  label: string;
  shortcut?: string;
}> = [
  { section: 'quick', label: 'Capture', shortcut: '1' },
  { section: 'agenda', label: 'Today', shortcut: '2' },
  { section: 'notes', label: 'Notes', shortcut: '3' },
];

export const SECONDARY_NAV_SECTIONS: ReadonlyArray<{
  section: NavSection;
  label: string;
  shortcut?: string;
}> = [
  { section: 'git', label: 'Git Sandbox', shortcut: 'G' },
  { section: 'git-inspector', label: 'Git Inspector', shortcut: 'I' },
];

export const NAV_SECTIONS: ReadonlyArray<{
  section: NavSection;
  label: string;
  shortcut?: string;
}> = [...PRIMARY_NAV_SECTIONS, ...SECONDARY_NAV_SECTIONS];

export function defaultCaptureModeForSection(section: NavSection): ItemType {
  switch (section) {
    case 'quick':
      return 'quick';
    case 'notes':
      return 'note';
    case 'agenda':
      return 'task';
    case 'git':
    case 'git-inspector':
      return 'note';
  }
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatDueAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

const WEEKDAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const MONTHS_SHORT = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export function formatAgendaDayLabel(date: Date): string {
  const weekday = WEEKDAYS_SHORT[date.getDay()];
  const month = MONTHS_SHORT[date.getMonth()];
  const day = date.getDate();
  return `${weekday}, ${month} ${day}`;
}

export function getLocalDayBounds(referenceDate = new Date()): {
  startMs: number;
  endMs: number;
  dayKey: string;
} {
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    23,
    59,
    59,
    999
  );
  const yyyy = start.getFullYear();
  const mm = String(start.getMonth() + 1).padStart(2, '0');
  const dd = String(start.getDate()).padStart(2, '0');
  return {
    startMs: start.getTime(),
    endMs: end.getTime(),
    dayKey: `${yyyy}-${mm}-${dd}`,
  };
}

export function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function fromDatetimeLocalValue(value: string): string | null {
  if (!value.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
