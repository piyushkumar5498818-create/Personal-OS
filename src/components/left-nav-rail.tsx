'use client';

import { memo } from 'react';
import {
  Calendar,
  FileText,
  FolderGit2,
  GitBranch,
  GripVertical,
  Pin,
  PinOff,
  Zap,
} from 'lucide-react';
import { NAV_SECTIONS, type NavSection } from '@/lib/items/constants';

interface LeftNavRailProps {
  activeSection: NavSection;
  counts: Record<NavSection, number>;
  pinned: boolean;
  hovered: boolean;
  width: number;
  dragging: boolean;
  onSelectSection: (section: NavSection) => void;
  onTogglePin: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onDragStartPane?: () => void;
  paletteKey?: string;
  onOpenPalette?: () => void;
}

function SectionIcon({ section }: { section: NavSection }) {
  const cls = 'h-4 w-4 shrink-0 stroke-[1.5]';
  switch (section) {
    case 'quick':
      return <Zap className={cls} />;
    case 'notes':
      return <FileText className={cls} />;
    case 'git':
      return <GitBranch className={cls} />;
    case 'git-inspector':
      return <FolderGit2 className={cls} />;
    case 'agenda':
      return <Calendar className={cls} />;
  }
}

export const LeftNavRail = memo(function LeftNavRail({
  activeSection,
  counts,
  pinned,
  hovered,
  width,
  dragging,
  onSelectSection,
  onTogglePin,
  onMouseEnter,
  onMouseLeave,
  onDragStartPane,
  paletteKey = 'k',
  onOpenPalette,
}: LeftNavRailProps) {
  const isFloating = !pinned;
  const isVisible = pinned || hovered;

  return (
    <aside
      aria-label="Primary navigation"
      aria-hidden={!isVisible}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ width: isVisible ? `${width}px` : '0px' }}
      className={`${
        isFloating
          ? 'fixed top-13 bottom-0 left-0 z-40 will-change-[transform,opacity]'
          : 'relative shrink-0'
      } hidden overflow-hidden bg-[var(--bg-surface)] md:flex md:flex-col ${
        isVisible
          ? 'border-r border-[var(--border-hairline)] opacity-100 translate-x-0'
          : 'pointer-events-none border-r-0 opacity-0 -translate-x-4'
      } ${
        dragging
          ? 'transition-none'
          : 'transition-[width,transform,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      }`}
    >
      <div
        style={{ width: `${width}px` }}
        className="flex min-h-0 flex-1 flex-col justify-between"
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div
            draggable={Boolean(onDragStartPane)}
            onDragStart={() => onDragStartPane?.()}
            title="Drag to rearrange sidebar position"
            className="mb-5 flex cursor-grab items-start justify-between gap-2 px-1.5 active:cursor-grabbing"
          >
            <div className="flex items-start gap-2">
              <GripVertical className="mt-1.5 h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--ink-muted)] opacity-60" />
              <img
                src="/icon-192.png"
                alt="Knowted logo"
                className="mt-0.5 h-6 w-6 shrink-0 rounded-md border border-[var(--border-hairline)] object-cover"
              />
              <div>
                <p className="font-serif text-lg font-medium tracking-tight text-[var(--ink-primary)]">
                  Knowted
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                  {pinned ? 'Pinned' : 'Hover preview'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onTogglePin}
              title={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
              aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
              className="inline-flex h-7 w-7 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              {pinned ? (
                <PinOff className="h-3.5 w-3.5 stroke-[1.5]" />
              ) : (
                <Pin className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
              )}
            </button>
          </div>

          <nav className="space-y-1.5">
            {NAV_SECTIONS.map((entry) => {
              const isActive = activeSection === entry.section;

              return (
                <button
                  key={entry.section}
                  type="button"
                  tabIndex={isVisible ? 0 : -1}
                  onClick={() => onSelectSection(entry.section)}
                  className={`flex min-h-[38px] w-full items-center justify-between rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                    isActive
                      ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                      : 'border-transparent text-[var(--ink-primary)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <SectionIcon section={entry.section} />
                    <span>{entry.label}</span>
                  </span>
                  <span
                    className={`font-mono text-[11px] ${
                      isActive
                        ? 'text-[var(--on-accent)] opacity-90'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {counts[entry.section]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--border-hairline)] p-4 font-mono text-[11px] text-[var(--ink-muted)]">
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onOpenPalette?.()}
            className="w-full rounded-lg border border-transparent px-2 py-1.5 text-left leading-relaxed transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
          >
            Press{' '}
            <kbd className="rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--accent-sage)]">
              Cmd+{paletteKey.toUpperCase()}
            </kbd>{' '}
            to open shortcut utility centre
          </button>
        </div>
      </div>
    </aside>
  );
});
