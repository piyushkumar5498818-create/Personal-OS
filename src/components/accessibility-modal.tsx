'use client';

import {
  Check,
  Eye,
  Monitor,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  THEME_OPTIONS,
  type DensityMode,
  type WorkspaceSettings,
} from '@/lib/settings/use-workspace-settings';

interface AccessibilityModalProps {
  settings: WorkspaceSettings;
  onUpdate: (patch: Partial<WorkspaceSettings>) => void;
  onResetLayout: () => void;
  onClose: () => void;
}

const DENSITY_OPTIONS: ReadonlyArray<{ id: DensityMode; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'spacious', label: 'Spacious' },
];

export function AccessibilityModal({
  settings,
  onUpdate,
  onResetLayout,
  onClose,
}: AccessibilityModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Accessibility and Appearance Settings"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1815]/70 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-xl overflow-y-auto border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 stroke-[1.5] text-[var(--accent-sage)]" />
            <div>
              <h2 className="font-serif text-base font-medium text-[var(--ink-primary)]">
                Accessibility &amp; Appearance
              </h2>
              <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                10 themes, hover-reveal delay, auto-hide rails &amp; panel widths
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-8 w-8 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="space-y-6 p-5">
          {/* 10 VS Code-Inspired Themes */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              <Palette className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Color Theme (with Syntax Highlighting)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THEME_OPTIONS.map((opt) => {
                const active = settings.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdate({ theme: opt.id })}
                    className={`flex items-center justify-between gap-2 border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                      active
                        ? 'border-[var(--accent-sage)] bg-[var(--bg-surface)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                        <span>{opt.label}</span>
                        {active ? (
                          <Check className="h-3 w-3 stroke-[2] text-[var(--accent-sage)]" />
                        ) : null}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--ink-muted)]">
                        {opt.subtitle}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {opt.swatches.map((hex, i) => (
                        <span
                          key={`${opt.id}-${i}`}
                          style={{ backgroundColor: hex }}
                          className="h-3.5 w-3.5 border border-[var(--border-hairline)]"
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Spacing / Density */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              <Monitor className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Box Spacing &amp; Density</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DENSITY_OPTIONS.map((opt) => {
                const active = settings.density === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdate({ density: opt.id })}
                    className={`h-9 border font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                      active
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--ink-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Auto-Hide, Hover Delay & Accessibility */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Navigation Auto-Hide &amp; Accessibility</span>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              {(
                [
                  {
                    key: 'autoHideRails' as const,
                    label: 'Auto-Hide Sidebars (Hover Edges to Reveal)',
                    hint: 'Start focused on Notes',
                  },
                  {
                    key: 'showLeftRail' as const,
                    label: 'Pin Left Navigation Rail Open',
                    hint: 'Cmd+B',
                  },
                  {
                    key: 'showRightRail' as const,
                    label: 'Pin Right Agenda Rail Open',
                    hint: 'Cmd+J',
                  },
                  {
                    key: 'showNavigator' as const,
                    label: 'Show Navigator Folder Column',
                    hint: 'Notes & Tasks tree',
                  },
                  {
                    key: 'showTopBar' as const,
                    label: 'Show Top Utility Bar',
                    hint: 'Zen toggle',
                  },
                  {
                    key: 'largeText' as const,
                    label: 'Larger Readable Text',
                    hint: '17px base',
                  },
                  {
                    key: 'reducedMotion' as const,
                    label: 'Reduce Motion & Animations',
                    hint: '0ms',
                  },
                ] as const
              ).map((toggle) => {
                const enabled = settings[toggle.key];
                return (
                  <button
                    key={toggle.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() =>
                      onUpdate({
                        [toggle.key]: !enabled,
                      } as Partial<WorkspaceSettings>)
                    }
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-canvas)]"
                  >
                    <div>
                      <p className="text-xs font-medium text-[var(--ink-primary)]">
                        {toggle.label}
                      </p>
                      <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                        {toggle.hint}
                      </p>
                    </div>
                    <span
                      className={`inline-flex h-6 min-w-[44px] items-center justify-center border px-2 font-mono text-[10px] uppercase ${
                        enabled
                          ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {enabled ? 'On' : 'Off'}
                    </span>
                  </button>
                );
              })}

              <div className="px-3.5 py-3">
                <div className="mb-1 flex justify-between font-mono text-[11px]">
                  <span className="text-[var(--ink-primary)]">
                    Hover Reveal Delay (Nav &amp; Agenda)
                  </span>
                  <span className="text-[var(--accent-sage)]">
                    {settings.hoverRevealDelayMs}ms
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={50}
                  value={settings.hoverRevealDelayMs}
                  onChange={(e) =>
                    onUpdate({ hoverRevealDelayMs: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-sage)]"
                />
              </div>
            </div>
          </section>

          {/* Panel Width Sliders */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Panel Widths (or drag dividers)
              </span>
              <button
                type="button"
                onClick={onResetLayout}
                className="inline-flex h-7 items-center gap-1 border border-transparent px-2 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="h-3 w-3 stroke-[1.5]" />
                <span>Reset Layout</span>
              </button>
            </div>

            <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <label className="block space-y-1">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-[var(--ink-primary)]">Left Navigation</span>
                  <span className="text-[var(--ink-muted)]">
                    {settings.leftRailWidth}px
                  </span>
                </div>
                <input
                  type="range"
                  min={180}
                  max={380}
                  value={settings.leftRailWidth}
                  onChange={(e) =>
                    onUpdate({ leftRailWidth: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-sage)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-[var(--ink-primary)]">
                    Navigator Column
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {settings.explorerWidth}px
                  </span>
                </div>
                <input
                  type="range"
                  min={160}
                  max={440}
                  value={settings.explorerWidth}
                  onChange={(e) =>
                    onUpdate({ explorerWidth: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-sage)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-[var(--ink-primary)]">
                    HTML Split Preview
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {settings.htmlSplitWidth}px
                  </span>
                </div>
                <input
                  type="range"
                  min={240}
                  max={680}
                  value={settings.htmlSplitWidth}
                  onChange={(e) =>
                    onUpdate({ htmlSplitWidth: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-sage)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-[var(--ink-primary)]">
                    Right Agenda Rail
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {settings.rightRailWidth}px
                  </span>
                </div>
                <input
                  type="range"
                  min={260}
                  max={560}
                  value={settings.rightRailWidth}
                  onChange={(e) =>
                    onUpdate({ rightRailWidth: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-sage)]"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
