'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, CornerDownLeft, Keyboard, RotateCcw, Search, X } from 'lucide-react';
import {
  ITEM_TYPE_META,
  NAV_SECTIONS,
  type NavSection,
} from '@/lib/items/constants';
import {
  DEFAULT_SHORTCUTS,
  type ShortcutMap,
} from '@/lib/settings/use-workspace-settings';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import type { Item, ItemType } from '@/lib/types/item';

interface CommandPaletteProps {
  open?: boolean;
  items: Item[];
  onClose: () => void;
  onStartCapture: (type: ItemType) => void;
  onSelectSection: (section: NavSection) => void;
  onToggleComplete: (item: Item) => void;
  onSetSearch: (query: string) => void;
  onToggleTheme: () => void;
  onToggleLeftRail: () => void;
  onToggleRightRail: () => void;
  onOpenAccessibility: () => void;
  shortcuts?: ShortcutMap;
  onUpdateShortcuts?: (next: ShortcutMap) => void;
}

interface PaletteEntry {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

export function CommandPalette({
  open = true,
  items,
  onClose,
  onStartCapture,
  onSelectSection,
  onToggleComplete,
  onSetSearch,
  onToggleTheme,
  onToggleLeftRail,
  onToggleRightRail,
  onOpenAccessibility,
  shortcuts = DEFAULT_SHORTCUTS,
  onUpdateShortcuts,
}: CommandPaletteProps) {
  const [paletteTab, setPaletteTab] = useState<'commands' | 'shortcuts'>('commands');
  const [listeningKey, setListeningKey] = useState<keyof ShortcutMap | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const presence = useAnimatedPresence(open, 300);

  useEffect(() => {
    if (!listeningKey || !open) return;
    const activeKey: keyof ShortcutMap = listeningKey;

    function handleCaptureKey(e: KeyboardEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setListeningKey(null);
        return;
      }
      if (e.key.length !== 1) return;
      const nextChar = e.key.toLowerCase();
      if (!onUpdateShortcuts) {
        setListeningKey(null);
        return;
      }
      onUpdateShortcuts({
        ...shortcuts,
        [activeKey]: nextChar,
      });
      setListeningKey(null);
    }

    window.addEventListener('keydown', handleCaptureKey, true);
    return () => window.removeEventListener('keydown', handleCaptureKey, true);
  }, [listeningKey, open, shortcuts, onUpdateShortcuts]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const baseActions: PaletteEntry[] = [
      {
        id: 'capture-task',
        label: 'New Task',
        hint: shortcuts.tasksView.toUpperCase(),
        run: () => {
          onStartCapture('task');
          onClose();
        },
      },
      {
        id: 'capture-quick',
        label: 'New Quick Note',
        hint: shortcuts.quickCapture.toUpperCase(),
        run: () => {
          onStartCapture('quick');
          onClose();
        },
      },
      {
        id: 'capture-note',
        label: 'New Structured Note',
        hint: 'n:',
        run: () => {
          onStartCapture('note');
          onClose();
        },
      },
      {
        id: 'capture-shopping',
        label: 'New Checklist Item',
        hint: 's:',
        run: () => {
          onStartCapture('shopping');
          onClose();
        },
      },
      {
        id: 'toggle-theme',
        label: 'Cycle Theme (Evening / Paper / Aura / Jellyfish)',
        hint: 'theme',
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'open-accessibility',
        label: 'Accessibility & Appearance Settings',
        hint: `Cmd+${shortcuts.openSettings.toUpperCase()}`,
        run: () => {
          onOpenAccessibility();
          onClose();
        },
      },
      {
        id: 'toggle-left-rail',
        label: 'Toggle Left Navigation Rail',
        hint: `Cmd+${shortcuts.toggleLeftRail.toUpperCase()}`,
        run: () => {
          onToggleLeftRail();
          onClose();
        },
      },
      {
        id: 'toggle-right-rail',
        label: 'Toggle Right Deadlines Rail',
        hint: `Cmd+${shortcuts.toggleRightRail.toUpperCase()}`,
        run: () => {
          onToggleRightRail();
          onClose();
        },
      },
      {
        id: 'ask-ai-note',
        label: 'Ask AI about this note',
        hint: 'AI',
        run: () => {
          onSelectSection('notes');
          onClose();
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent('knowted:open-ask-ai'));
          }, 40);
        },
      },
      ...NAV_SECTIONS.map((nav) => ({
        id: `nav-${nav.section}`,
        label: `Go to ${nav.label}`,
        hint: nav.shortcut ?? 'view',
        run: () => {
          onSelectSection(nav.section);
          onClose();
        },
      })),
    ];

    const matchingActions = q
      ? baseActions.filter((entry) => entry.label.toLowerCase().includes(q))
      : baseActions;

    const matchingItems: PaletteEntry[] = items
      .filter((item) => {
        if (!q) return false;
        return (
          item.title.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q)
        );
      })
      .slice(0, 8)
      .map((item) => ({
        id: `item-${item.id}`,
        label: item.title || '(Untitled)',
        hint:
          item.type === 'task' || item.type === 'shopping'
            ? item.is_completed
              ? 'reopen'
              : 'complete'
            : ITEM_TYPE_META[item.type].shortLabel,
        run: () => {
          if (item.type === 'task' || item.type === 'shopping') {
            onToggleComplete(item);
          } else {
            onSetSearch(item.title);
          }
          onClose();
        },
      }));

    return [...matchingActions, ...matchingItems];
  }, [
    query,
    items,
    onClose,
    onStartCapture,
    onSelectSection,
    onToggleComplete,
    onSetSearch,
    onToggleTheme,
    onToggleLeftRail,
    onToggleRightRail,
    onOpenAccessibility,
    shortcuts,
  ]);

  const clampedIndex = Math.min(activeIndex, Math.max(0, entries.length - 1));

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (entries.length ? (prev + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        entries.length ? (prev - 1 + entries.length) % entries.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = entries[clampedIndex];
      if (target) {
        target.run();
      } else if (query.trim()) {
        onSetSearch(query.trim());
        onClose();
      }
    }
  }

  if (!presence.mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-start justify-center bg-[#1B1815]/75 px-4 pt-[12vh] ${
        presence.closing ? 'pos-backdrop-out' : 'pos-backdrop-in'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
          presence.closing ? 'pos-pop-out' : 'pos-pop-in'
        }`}
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] px-3 py-2.5">
          <Search className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--ink-muted)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
              if (paletteTab === 'shortcuts') setPaletteTab('commands');
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search items..."
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <div className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => {
                setPaletteTab('commands');
                setListeningKey(null);
              }}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                paletteTab === 'commands'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Commands
            </button>
            <button
              type="button"
              onClick={() => setPaletteTab('shortcuts')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors ${
                paletteTab === 'shortcuts'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Keyboard className="h-3 w-3 stroke-[1.5]" />
              <span>Shortcuts</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>

        {paletteTab === 'shortcuts' ? (
          <div className="pos-flow-in max-h-80 overflow-y-auto p-3">
            <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] text-[var(--ink-muted)]">
              <span>Click any shortcut pill and press a key to rebind</span>
              <button
                type="button"
                onClick={() => {
                  setListeningKey(null);
                  onUpdateShortcuts?.(DEFAULT_SHORTCUTS);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 py-0.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-peach)] hover:text-[var(--accent-peach)]"
              >
                <RotateCcw className="h-3 w-3 stroke-[1.5]" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/40">
              {(
                [
                  { id: 'quickCapture', label: 'New Quick Note', mod: '' },
                  { id: 'tasksView', label: 'Open Deadlines View', mod: '' },
                  { id: 'agendaToggle', label: 'Toggle Deadlines / Notes', mod: '' },
                  { id: 'focusSearch', label: 'Focus Top Search', mod: '' },
                  { id: 'toggleLeftRail', label: 'Toggle Left Nav Rail', mod: 'Cmd+' },
                  { id: 'toggleRightRail', label: 'Toggle Right Deadlines Rail', mod: 'Cmd+' },
                  { id: 'openSettings', label: 'Open Accessibility & Prefs', mod: 'Cmd+' },
                  { id: 'openPalette', label: 'Open Shortcut Utility Centre', mod: 'Cmd+' },
                ] as const
              ).map((row) => {
                const isListening = listeningKey === row.id;
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-[var(--ink-primary)]">{row.label}</span>
                    <button
                      type="button"
                      onClick={() => setListeningKey(isListening ? null : row.id)}
                      className={`rounded-md border px-3 py-1 font-mono text-[11px] transition-colors ${
                        isListening
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[#1B1815]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--accent-sage)] hover:border-[var(--accent-sage)]'
                      }`}
                    >
                      {isListening
                        ? 'Press any key...'
                        : `${row.mod}${shortcuts[row.id].toUpperCase()}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
        <ul className="max-h-72 divide-y divide-[var(--border-hairline)] overflow-y-auto">
          {entries.length === 0 ? (
            <li className="px-3 py-6 text-center font-mono text-xs text-[var(--ink-muted)]">
              No matching commands or items.
            </li>
          ) : (
            entries.map((entry, idx) => {
              const selected = idx === clampedIndex;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={entry.run}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors ${
                      selected
                        ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      {entry.hint === 'complete' || entry.hint === 'reopen' ? (
                        <Check className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                      ) : null}
                      <span className="truncate">{entry.label}</span>
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 font-mono text-[11px] ${
                        selected
                          ? 'text-[var(--on-accent)] opacity-85'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      <span>{entry.hint}</span>
                      {selected ? <CornerDownLeft className="h-3 w-3 stroke-[1.5]" /> : null}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
        )}
      </div>
    </div>
  );
}
