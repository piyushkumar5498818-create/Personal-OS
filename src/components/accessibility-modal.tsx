'use client';

import { useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  Monitor,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import {
  THEME_OPTIONS,
  type DensityMode,
  type WorkspaceSettings,
} from '@/lib/settings/use-workspace-settings';

interface AccessibilityModalProps {
  open?: boolean;
  settings: WorkspaceSettings;
  onUpdate: (
    patch: Partial<WorkspaceSettings>,
    origin?: { clientX?: number; clientY?: number }
  ) => void;
  onResetLayout: () => void;
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => Promise<void>;
  onClose: () => void;
}

const DENSITY_OPTIONS: ReadonlyArray<{ id: DensityMode; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'spacious', label: 'Spacious' },
];

export function AccessibilityModal({
  open = true,
  settings,
  onUpdate,
  onResetLayout,
  onExportBackup,
  onImportBackup,
  onClose,
}: AccessibilityModalProps) {
  const [themeQuery, setThemeQuery] = useState('');
  const [advancedThemesOpen, setAdvancedThemesOpen] = useState(false);
  const { mounted, closing } = useAnimatedPresence(open, 300);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  if (!mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Accessibility and Appearance Settings"
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#1B1815]/70 px-4 ${
        closing ? 'pos-backdrop-out' : 'pos-backdrop-in'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
          closing ? 'pos-pop-out' : 'pos-pop-in'
        }`}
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
          {/* Curated Themes (Evening, Paper, System) + Advanced 52-theme disclosure */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                <Palette className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Color Theme</span>
              </div>
              <button
                type="button"
                onClick={() => setAdvancedThemesOpen((prev) => !prev)}
                className="rounded-[var(--radius-sm)] border border-[var(--border)] px-2 py-1 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {advancedThemesOpen ? 'Hide Advanced' : `Advanced (${THEME_OPTIONS.length})`}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'evening', label: 'Evening', desc: 'Dark default' },
                  { id: 'paper', label: 'Paper', desc: 'Light paper' },
                  { id: 'system', label: 'System', desc: 'Match OS' },
                ] as const
              ).map((preset) => {
                const active = settings.theme === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={(e) =>
                      onUpdate(
                        { theme: preset.id },
                        { clientX: e.clientX, clientY: e.clientY }
                      )
                    }
                    className={`rounded-[var(--radius-sm)] border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--bg-surface)]'
                        : 'border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--text)]">
                      {preset.label}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                      {preset.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {advancedThemesOpen ? (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={themeQuery}
                onChange={(e) => setThemeQuery(e.target.value)}
                placeholder="Filter themes..."
                className="h-7 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[11px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1">
              {THEME_OPTIONS.filter((opt) => {
                const q = themeQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  opt.label.toLowerCase().includes(q) ||
                  opt.subtitle.toLowerCase().includes(q)
                );
              }).map((opt) => {
                const active = settings.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={(e) =>
                      onUpdate(
                        { theme: opt.id },
                        { clientX: e.clientX, clientY: e.clientY }
                      )
                    }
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
                          className="h-3.5 w-3.5 rounded-[2px] border border-[var(--border)]"
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
            </div>
            ) : null}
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

          {/* VS Code Editor Fundamentals */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Editor (VS Code)</span>
            </div>
            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              {(
                [
                  {
                    key: 'autoSave',
                    label: 'Auto Save',
                    desc: 'Save changes on every keystroke (Off = manual Cmd+S)',
                  },
                  {
                    key: 'showLineNumbers',
                    label: 'Line Numbers',
                    desc: 'Show synced line number gutter with active-line highlight',
                  },
                  {
                    key: 'wordWrap',
                    label: 'Word Wrap',
                    desc: 'Wrap long lines inside the code/note editor',
                  },
                  {
                    key: 'enableAutocomplete',
                    label: 'Autocomplete',
                    desc: 'Suggest keywords & identifiers while typing (Ctrl+Space)',
                  },
                ] as const
              ).map((item) => {
                const enabled = settings[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onUpdate({ [item.key]: !enabled })}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-canvas)]"
                  >
                    <div>
                      <p className="text-xs font-medium text-[var(--ink-primary)]">
                        {item.label}
                      </p>
                      <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                        {item.desc}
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

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-medium text-[var(--ink-primary)]">
                    Tab Size
                  </p>
                  <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                    Spaces inserted when pressing Tab
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {([2, 4] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => onUpdate({ tabSize: size })}
                      className={`h-6 px-2.5 font-mono text-[10px] border ${
                        settings.tabSize === size
                          ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {size} spaces
                    </button>
                  ))}
                </div>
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

          {onExportBackup || onImportBackup ? (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                <Download className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Data Backup &amp; Restore</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                {onExportBackup ? (
                  <button
                    type="button"
                    onClick={() => {
                      onExportBackup();
                      setBackupMessage('Downloaded workspace backup JSON.');
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3.5 font-mono text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Export Backup (.json)</span>
                  </button>
                ) : null}
                {onImportBackup ? (
                  <>
                    <input
                      ref={backupInputRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void onImportBackup(file)
                            .then(() =>
                              setBackupMessage('Backup restored to workspace.')
                            )
                            .catch((err) =>
                              setBackupMessage(
                                err instanceof Error
                                  ? err.message
                                  : 'Invalid backup file.'
                              )
                            );
                        }
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                    >
                      <Upload className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Restore Backup</span>
                    </button>
                  </>
                ) : null}
                {backupMessage ? (
                  <span className="w-full font-mono text-[10px] text-[var(--accent-sage)]">
                    {backupMessage}
                  </span>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
