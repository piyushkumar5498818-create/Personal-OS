'use client';

import { useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Mic,
  Palette,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { Tabs } from '@/components/ui';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import {
  THEME_OPTIONS,
  type AndroidGestureMode,
  type CaptureDefaultMode,
  type DensityMode,
  type DesktopPttKey,
  type LandingSection,
  type WorkspaceSettings,
} from '@/lib/settings/use-workspace-settings';

type SettingsTab = 'appearance' | 'voice' | 'editor' | 'data';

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
  onRequestPermissions?: () => Promise<{
    platform: 'android' | 'macos' | 'windows' | 'web';
    opened: boolean;
    message: string;
  }>;
  onSyncAndroidGesture?: (mode: AndroidGestureMode) => void;
  onClose: () => void;
}

const DENSITY_OPTIONS: ReadonlyArray<{ id: DensityMode; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'spacious', label: 'Spacious' },
];

const VOICE_LANGUAGES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'en-US', label: 'English (US)' },
  { id: 'en-IN', label: 'English (India)' },
  { id: 'en-GB', label: 'English (UK)' },
  { id: 'hi-IN', label: 'Hindi' },
  { id: 'es-ES', label: 'Spanish' },
  { id: 'fr-FR', label: 'French' },
  { id: 'de-DE', label: 'German' },
  { id: 'ja-JP', label: 'Japanese' },
];

function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--accent)]"
    >
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-[var(--text)]">{label}</p>
        {description ? (
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
            {description}
          </p>
        ) : null}
      </div>
      <span
        className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
          checked
            ? 'border-[var(--accent)] bg-[var(--accent-strong)] justify-end'
            : 'border-[var(--border)] bg-[var(--bg-canvas)] justify-start'
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full ${
            checked ? 'bg-[var(--on-accent)]' : 'bg-[var(--text-muted)]'
          }`}
        />
      </span>
    </button>
  );
}

export function AccessibilityModal({
  open = true,
  settings,
  onUpdate,
  onResetLayout,
  onExportBackup,
  onImportBackup,
  onRequestPermissions,
  onSyncAndroidGesture,
  onClose,
}: AccessibilityModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [themeQuery, setThemeQuery] = useState('');
  const [advancedThemesOpen, setAdvancedThemesOpen] = useState(false);
  const [permStatus, setPermStatus] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const { mounted, closing } = useAnimatedPresence(open, 300);

  if (!mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 ${
        closing ? 'pos-backdrop-out' : 'pos-backdrop-in'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--bg-canvas)] ${
          closing ? 'pos-pop-out' : 'pos-pop-in'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 stroke-[1.5] text-[var(--accent)]" />
            <h2 className="font-serif text-[20px] font-medium text-[var(--text)]">
              Settings
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--border)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="border-b border-[var(--border)] bg-[var(--bg-surface)]/50 px-5 py-2.5">
          <Tabs
            aria-label="Settings categories"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { id: 'appearance', label: 'Appearance' },
              { id: 'voice', label: 'Voice & Gestures' },
              { id: 'editor', label: 'Editor & Layout' },
              { id: 'data', label: 'Data & Reset' },
            ]}
            className="w-full"
          />
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {activeTab === 'appearance' ? (
            <>
              {/* Theme */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <Palette className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Color Theme</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdvancedThemesOpen((prev) => !prev)}
                    className="rounded-[6px] border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    {advancedThemesOpen
                      ? 'Hide Advanced'
                      : `All Themes (${THEME_OPTIONS.length})`}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'evening', label: 'Evening', desc: 'Dark default' },
                      { id: 'paper', label: 'Paper', desc: 'Warm light' },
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
                        className={`rounded-[10px] border p-3 text-left transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--bg-surface)]'
                            : 'border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <p className="text-[14px] font-semibold text-[var(--text)]">
                          {preset.label}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          {preset.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {advancedThemesOpen ? (
                  <div className="space-y-2.5 pt-1">
                    <input
                      type="search"
                      value={themeQuery}
                      onChange={(e) => setThemeQuery(e.target.value)}
                      placeholder={`Filter ${THEME_OPTIONS.length} themes...`}
                      aria-label="Filter color themes"
                      className="h-9 w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                      {THEME_OPTIONS.filter((opt) => {
                        const q = themeQuery.trim().toLowerCase();
                        return (
                          !q ||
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
                            className={`flex items-center justify-between gap-2 rounded-[6px] border p-2 text-left transition-colors ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--bg-surface)]'
                                : 'border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-medium text-[var(--text)]">
                                {opt.label}
                              </p>
                              <div className="mt-1 flex items-center gap-1">
                                <span
                                  style={{ backgroundColor: opt.swatches[0] }}
                                  className="h-2.5 w-2.5 rounded-full border border-[var(--border)]"
                                />
                                <span
                                  style={{ backgroundColor: opt.swatches[2] }}
                                  className="h-2.5 w-2.5 rounded-full border border-[var(--border)]"
                                />
                              </div>
                            </div>
                            {active ? (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </section>

              {/* Spacing Density */}
              <section className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Spacing Density
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DENSITY_OPTIONS.map((opt) => {
                    const active = settings.density === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdate({ density: opt.id })}
                        className={`min-h-[38px] rounded-[6px] border px-3 font-mono text-[12px] font-medium transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Accessibility */}
              <section className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Accessibility
                </p>
                <SettingToggle
                  label="Large Text"
                  description="Increase base font size for easier reading"
                  checked={settings.largeText}
                  onChange={(next) => onUpdate({ largeText: next })}
                />
                <SettingToggle
                  label="Reduced Motion"
                  description="Minimize transitions and panel animations"
                  checked={settings.reducedMotion}
                  onChange={(next) => onUpdate({ reducedMotion: next })}
                />
              </section>
            </>
          ) : activeTab === 'voice' ? (
            <>
              {/* Voice Defaults */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <Mic className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Voice &amp; Capture Behavior</span>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-[var(--text)]">
                    Default Capture Type
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'quick', label: 'Thought' },
                        { id: 'task', label: 'Task' },
                        { id: 'shopping', label: 'Checklist' },
                      ] as Array<{ id: CaptureDefaultMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdate({ defaultCaptureMode: m.id })}
                        className={`min-h-[36px] rounded-[6px] border font-mono text-[12px] font-medium ${
                          settings.defaultCaptureMode === m.id
                            ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2.5">
                  <label
                    htmlFor="voice-lang-select"
                    className="text-[14px] font-medium text-[var(--text)]"
                  >
                    Dictation Language
                  </label>
                  <select
                    id="voice-lang-select"
                    value={settings.voiceLanguage}
                    onChange={(e) => onUpdate({ voiceLanguage: e.target.value })}
                    className="h-9 rounded-[6px] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[12px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {VOICE_LANGUAGES.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-[var(--text)]">
                    Silence Auto-Stop Delay
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      { ms: 0, label: 'Manual' },
                      { ms: 1500, label: '1.5s' },
                      { ms: 2000, label: '2s' },
                      { ms: 3000, label: '3s' },
                      { ms: 5000, label: '5s' },
                    ].map((opt) => (
                      <button
                        key={opt.ms}
                        type="button"
                        onClick={() => onUpdate({ silenceAutoSaveMs: opt.ms })}
                        className={`min-h-[34px] rounded-[6px] border font-mono text-[11px] font-medium ${
                          settings.silenceAutoSaveMs === opt.ms
                            ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <SettingToggle
                  label="Confirm Before Saving Voice Capture"
                  description="Review detected type, due date, and transcript before saving"
                  checked={settings.confirmBeforeSave}
                  onChange={(next) => onUpdate({ confirmBeforeSave: next })}
                />
              </section>

              {/* Hardware Gestures & OS Permissions */}
              <section className="space-y-3 border-t border-[var(--border)] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <ShieldCheck className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Hardware Gestures &amp; Permissions</span>
                  </div>
                  {onRequestPermissions ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onRequestPermissions();
                        setPermStatus(res.message);
                      }}
                      className="rounded-[6px] bg-[var(--accent-strong)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
                    >
                      Turn on permissions
                    </button>
                  ) : null}
                </div>

                {permStatus ? (
                  <p className="rounded-[6px] border border-[var(--accent)]/40 bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px] text-[var(--accent)]">
                    {permStatus}
                  </p>
                ) : null}

                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-[var(--text)]">
                    Desktop Hold-to-Talk Key (macOS &amp; Windows)
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'control', label: 'Control' },
                        { id: 'alt', label: 'Alt / Opt' },
                        { id: 'f9', label: 'F9' },
                        { id: 'off', label: 'Off' },
                      ] as Array<{ id: DesktopPttKey; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdate({ desktopPttKey: opt.id })}
                        className={`min-h-[34px] rounded-[6px] border font-mono text-[11px] font-medium ${
                          settings.desktopPttKey === opt.id
                            ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-[var(--text)]">
                    Android Hardware Button (0.3s Hold)
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'off', label: 'Off (Quick Tile)' },
                        { id: 'volume_down', label: 'Volume Down' },
                        { id: 'volume_up', label: 'Volume Up' },
                      ] as Array<{ id: AndroidGestureMode; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdate({ androidGestureMode: opt.id });
                          onSyncAndroidGesture?.(opt.id);
                        }}
                        className={`min-h-[34px] rounded-[6px] border font-mono text-[11px] font-medium ${
                          settings.androidGestureMode === opt.id
                            ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </>
          ) : activeTab === 'editor' ? (
            <>
              <section className="space-y-2.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Startup &amp; Layout
                </p>
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-[var(--text)]">
                    Default Landing Screen
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'quick', label: 'Capture' },
                        { id: 'agenda', label: 'Today' },
                        { id: 'notes', label: 'Notes' },
                      ] as Array<{ id: LandingSection; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdate({ defaultLandingView: s.id })}
                        className={`min-h-[36px] rounded-[6px] border font-mono text-[12px] font-medium ${
                          settings.defaultLandingView === s.id
                            ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <SettingToggle
                  label="Show Top Bar"
                  description="Display top theme and account header on desktop"
                  checked={settings.showTopBar}
                  onChange={(next) => onUpdate({ showTopBar: next })}
                />
                <SettingToggle
                  label="Show Left Sidebar"
                  description="Keep navigation sidebar pinned open on desktop"
                  checked={settings.showLeftRail}
                  onChange={(next) => onUpdate({ showLeftRail: next })}
                />
                <SettingToggle
                  label="Auto-Hide Sidebar on Hover"
                  description="Reveal collapsed sidebar when hovering the left edge"
                  checked={settings.autoHideRails}
                  onChange={(next) => onUpdate({ autoHideRails: next })}
                />

                <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2.5">
                  <div className="flex items-center justify-between font-mono text-[12px]">
                    <span className="text-[var(--text)]">Sidebar Width</span>
                    <span className="text-[var(--text-muted)]">
                      {settings.leftRailWidth}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={180}
                    max={380}
                    step={10}
                    value={settings.leftRailWidth}
                    onChange={(e) =>
                      onUpdate({ leftRailWidth: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-[var(--accent)]"
                  />
                </div>
              </section>

              <section className="space-y-2 border-t border-[var(--border)] pt-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Notes &amp; Code Editor
                </p>
                <SettingToggle
                  label="Auto-Save Notes"
                  description="Save note edits immediately to local storage"
                  checked={settings.autoSave}
                  onChange={(next) => onUpdate({ autoSave: next })}
                />
                <SettingToggle
                  label="Show Line Numbers"
                  description="Display line numbers and breakpoint gutter in code blocks"
                  checked={settings.showLineNumbers}
                  onChange={(next) => onUpdate({ showLineNumbers: next })}
                />
                <SettingToggle
                  label="Word Wrap"
                  description="Wrap long lines inside raw and code editors"
                  checked={settings.wordWrap}
                  onChange={(next) => onUpdate({ wordWrap: next })}
                />
                <SettingToggle
                  label="Code Autocomplete"
                  description="Suggest keywords and snippets in Raw mode"
                  checked={settings.enableAutocomplete}
                  onChange={(next) => onUpdate({ enableAutocomplete: next })}
                />
                <div className="flex items-center justify-between rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2.5">
                  <span className="text-[14px] font-medium text-[var(--text)]">
                    Indent Size
                  </span>
                  <div className="flex gap-1.5">
                    {([2, 4] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => onUpdate({ tabSize: size })}
                        className={`rounded-[6px] border px-3 py-1 font-mono text-[12px] ${
                          settings.tabSize === size
                            ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                        }`}
                      >
                        {size} spaces
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </>
          ) : (
            <section className="space-y-4">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <Database className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Backup &amp; Portability</span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {onExportBackup ? (
                  <button
                    type="button"
                    onClick={onExportBackup}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-4 text-[14px] font-medium text-[var(--text)] hover:border-[var(--accent)]"
                  >
                    <Download className="h-4 w-4 stroke-[1.5]" />
                    <span>Export Backup (JSON)</span>
                  </button>
                ) : null}

                {onImportBackup ? (
                  <>
                    <input
                      ref={backupInputRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          await onImportBackup(file);
                          setBackupMessage('Backup imported successfully.');
                        } catch {
                          setBackupMessage('Invalid backup JSON file.');
                        }
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-4 text-[14px] font-medium text-[var(--text)] hover:border-[var(--accent)]"
                    >
                      <Upload className="h-4 w-4 stroke-[1.5]" />
                      <span>Import Backup (JSON)</span>
                    </button>
                  </>
                ) : null}
              </div>

              {backupMessage ? (
                <p className="font-mono text-[12px] text-[var(--accent)]">
                  {backupMessage}
                </p>
              ) : null}

              <div className="border-t border-[var(--border)] pt-4">
                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Reset
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onResetLayout();
                    setBackupMessage('All settings restored to defaults.');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[var(--danger)]/50 bg-[var(--bg-surface)] px-4 text-[14px] font-medium text-[var(--danger)] hover:bg-[var(--danger)]/10"
                >
                  <RotateCcw className="h-4 w-4 stroke-[1.5]" />
                  <span>Reset All Settings</span>
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
