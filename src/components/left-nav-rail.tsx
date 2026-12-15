'use client';

import { Calendar, FileText, ListChecks, Zap } from 'lucide-react';
import { NAV_SECTIONS, type NavSection } from '@/lib/items/constants';

interface LeftNavRailProps {
  activeSection: NavSection;
  counts: Record<NavSection, number>;
  visible: boolean;
  width: number;
  dragging: boolean;
  onSelectSection: (section: NavSection) => void;
}

function SectionIcon({ section }: { section: NavSection }) {
  const cls = 'h-4 w-4 shrink-0 stroke-[1.5]';
  switch (section) {
    case 'tasks':
      return <ListChecks className={cls} />;
    case 'quick':
      return <Zap className={cls} />;
    case 'notes':
      return <FileText className={cls} />;
    case 'agenda':
      return <Calendar className={cls} />;
  }
}

export function LeftNavRail({
  activeSection,
  counts,
  visible,
  width,
  dragging,
  onSelectSection,
}: LeftNavRailProps) {
  return (
    <aside
      aria-label="Primary navigation"
      aria-hidden={!visible}
      style={{ width: visible ? `${width}px` : '0px' }}
      className={`hidden shrink-0 overflow-hidden bg-[var(--bg-surface)] md:flex md:flex-col ${
        visible
          ? 'border-r border-[var(--border-hairline)] opacity-100'
          : 'pointer-events-none border-r-0 opacity-0'
      } ${
        dragging
          ? 'transition-none'
          : 'transition-[width,opacity] duration-200 ease-out'
      }`}
    >
      <div
        style={{ width: `${width}px` }}
        className="flex min-h-0 flex-1 flex-col justify-between"
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mb-5 px-1.5">
            <p className="font-serif text-lg font-medium tracking-tight text-[var(--ink-primary)]">
              Personal OS
            </p>
            <p className="mt-1 font-mono text-[11px] text-[var(--ink-muted)]">
              Single-user workspace
            </p>
          </div>

          <nav className="space-y-1.5">
            {NAV_SECTIONS.map((entry) => {
              const isActive = activeSection === entry.section;
              const isAgendaOnWide = entry.section === 'agenda';

              return (
                <button
                  key={entry.section}
                  type="button"
                  tabIndex={visible ? 0 : -1}
                  onClick={() => onSelectSection(entry.section)}
                  className={`flex min-h-[38px] w-full items-center justify-between border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                    isActive
                      ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                      : 'border-transparent text-[var(--ink-primary)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]'
                  } ${isAgendaOnWide ? 'min-[1200px]:hidden' : ''}`}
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
          <div className="grid grid-cols-2 gap-y-1.5">
            <span>N · Quick</span>
            <span>T · Task</span>
            <span>Cmd+B · Nav</span>
            <span>Cmd+J · Cal</span>
            <span>Cmd+K · Go</span>
            <span>Cmd+, · Prefs</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
