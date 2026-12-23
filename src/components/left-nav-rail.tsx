'use client';

import { memo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  FolderGit2,
  GitBranch,
  GripVertical,
  PanelLeftClose,
  Pin,
  Search,
  SlidersHorizontal,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  PRIMARY_NAV_SECTIONS,
  SECONDARY_NAV_SECTIONS,
  type NavSection,
} from '@/lib/items/constants';
import { Kbd, Avatar } from '@/components/ui';
import type { UserProfile } from '@/components/profile-dialog';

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
  onOpenSettings?: () => void;
  onExportBackup?: () => void;
  profile?: UserProfile | null;
  onOpenProfile?: () => void;
  syncLabel?: string;
  syncState?: 'local' | 'syncing' | 'synced' | 'error';
  onOpenSync?: () => void;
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
  onOpenSettings,
  onExportBackup,
  profile,
  onOpenProfile,
  syncLabel = 'Local only',
  syncState = 'local',
  onOpenSync,
}: LeftNavRailProps) {
  const isFloating = !pinned;
  const isVisible = pinned || hovered;
  const [toolsOpen, setToolsOpen] = useState(
    activeSection === 'git' || activeSection === 'git-inspector'
  );

  return (
    <aside
      aria-label="Primary navigation"
      aria-hidden={!isVisible}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ width: isVisible ? `${width}px` : '0px' }}
      className={`${
        isFloating
          ? 'fixed top-0 bottom-0 left-0 z-40 will-change-[transform,opacity]'
          : 'relative shrink-0'
      } hidden overflow-hidden bg-[var(--bg-surface)] md:flex md:flex-col ${
        isVisible
          ? 'border-r border-[var(--border-hairline)] opacity-100 translate-x-0'
          : 'pointer-events-none border-r-0 opacity-0 -translate-x-4'
      } ${
        dragging
          ? 'transition-none'
          : 'transition-[width,transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      }`}
    >
      <div
        style={{ width: `${width}px` }}
        className="flex min-h-0 flex-1 flex-col justify-between"
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div
            draggable={Boolean(onDragStartPane)}
            onDragStart={() => onDragStartPane?.()}
            title="Drag to rearrange sidebar position"
            className="mb-3 flex cursor-grab items-center justify-between gap-2 px-1 active:cursor-grabbing"
          >
            <div className="flex items-center gap-2">
              <GripVertical className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--ink-muted)] opacity-50" />
              <img
                src="/icon-192.png"
                alt="Knowted logo"
                className="h-5 w-5 shrink-0 rounded-md border border-[var(--border-hairline)] object-cover"
              />
              <span className="font-serif text-base font-medium tracking-tight text-[var(--ink-primary)]">
                Knowted
              </span>
            </div>
            <button
              type="button"
              onClick={onTogglePin}
              title={pinned ? 'Collapse sidebar (Cmd+B)' : 'Pin sidebar open'}
              aria-label={pinned ? 'Collapse sidebar' : 'Pin sidebar open'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              {pinned ? (
                <PanelLeftClose className="h-3.5 w-3.5 stroke-[1.5]" />
              ) : (
                <Pin className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
              )}
            </button>
          </div>

          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onOpenPalette?.()}
            className="mb-3 flex h-8 w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Search</span>
            </span>
            <Kbd shortcut={paletteKey} mod />
          </button>

          <nav aria-label="Primary sections" className="space-y-1">
            {PRIMARY_NAV_SECTIONS.map((entry) => {
              const isActive = activeSection === entry.section;
              const count = counts[entry.section];

              return (
                <button
                  key={entry.section}
                  type="button"
                  tabIndex={isVisible ? 0 : -1}
                  onClick={() => onSelectSection(entry.section)}
                  className={`flex min-h-[34px] w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                    isActive
                      ? 'border-[var(--border-hairline)] border-l-2 border-l-[var(--accent)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={isActive ? 'text-[var(--accent)]' : ''}>
                      <SectionIcon section={entry.section} />
                    </span>
                    <span>{entry.label}</span>
                  </span>
                  {count > 0 ? (
                    <span
                      className={`font-mono text-[11px] ${
                        isActive
                          ? 'text-[var(--ink-primary)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--border-hairline)] p-3">
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => setToolsOpen((prev) => !prev)}
            aria-expanded={toolsOpen}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Tools</span>
            </span>
            {toolsOpen ? (
              <ChevronDown className="h-3.5 w-3.5 stroke-[1.5]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 stroke-[1.5]" />
            )}
          </button>

          {toolsOpen ? (
            <div className="mt-1 space-y-0.5 pl-1">
              {SECONDARY_NAV_SECTIONS.map((entry) => {
                const isActive = activeSection === entry.section;
                return (
                  <button
                    key={entry.section}
                    type="button"
                    tabIndex={isVisible ? 0 : -1}
                    onClick={() => onSelectSection(entry.section)}
                    className={`flex min-h-[32px] w-full items-center justify-between rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <SectionIcon section={entry.section} />
                      <span>{entry.label}</span>
                    </span>
                    {counts[entry.section] > 0 ? (
                      <span className="font-mono text-[10px]">
                        {counts[entry.section]}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              {onExportBackup ? (
                <button
                  type="button"
                  tabIndex={isVisible ? 0 : -1}
                  onClick={onExportBackup}
                  className="flex min-h-[32px] w-full items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
                >
                  <Download className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Export backup</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {onOpenSettings ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenSettings}
              className="mt-0.5 flex min-h-[32px] w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Settings</span>
              </span>
              <kbd className="font-mono text-[10px]">⌘,</kbd>
            </button>
          ) : null}

          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onOpenPalette?.()}
            className="mt-1 flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1 text-left font-mono text-[11px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text)]"
          >
            <span>Keyboard shortcuts</span>
            <Kbd shortcut={paletteKey} mod />
          </button>

          {profile && onOpenProfile ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenProfile}
              className="mt-2 flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] p-2 text-left transition-colors hover:border-[var(--accent)]"
            >
              <Avatar
                seed={profile.avatar_seed}
                label={profile.display_name || profile.handle}
                size={28}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-[var(--text)]">
                  {profile.display_name || profile.handle}
                </p>
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                  <span className="truncate">@{profile.handle}</span>
                  <span
                    className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                      syncState === 'synced'
                        ? 'bg-[var(--accent)]'
                        : syncState === 'syncing'
                          ? 'bg-[var(--warning)]'
                          : syncState === 'error'
                            ? 'bg-[var(--danger)]'
                            : 'bg-[var(--ink-muted)]'
                    }`}
                  />
                </div>
              </div>
            </button>
          ) : onOpenSync ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenSync}
              className="mt-2 flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 py-2 font-mono text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
            >
              <span className="flex items-center gap-2">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    syncState === 'synced'
                      ? 'bg-[var(--accent)]'
                      : syncState === 'syncing'
                        ? 'bg-[var(--warning)]'
                        : syncState === 'error'
                          ? 'bg-[var(--danger)]'
                          : 'bg-[var(--ink-muted)]'
                  }`}
                />
                <span>{syncLabel}</span>
              </span>
              <span className="text-[10px] text-[var(--accent)]">Sync</span>
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
});
