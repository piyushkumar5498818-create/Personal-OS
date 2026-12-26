'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  THEME_MAP,
  THEME_OPTIONS,
} from '@/lib/settings/themes';

export type ThemeMode = (typeof THEME_OPTIONS)[number]['id'] | 'system';

export type DensityMode = 'compact' | 'comfortable' | 'spacious';

export type MainPaneId = 'left' | 'center' | 'right';

export interface ShortcutMap {
  quickCapture: string;
  tasksView: string;
  agendaToggle: string;
  focusSearch: string;
  toggleLeftRail: string;
  toggleRightRail: string;
  openSettings: string;
  openPalette: string;
}

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  quickCapture: 'n',
  tasksView: 't',
  agendaToggle: 'c',
  focusSearch: '/',
  toggleLeftRail: 'b',
  toggleRightRail: 'j',
  openSettings: ',',
  openPalette: 'k',
};

export type CaptureDefaultMode = 'quick' | 'task' | 'shopping';
export type AndroidGestureMode = 'off' | 'volume_down' | 'volume_up';
export type DesktopPttKey = 'control' | 'alt' | 'f9' | 'off';
export type LandingSection = 'quick' | 'agenda' | 'notes';

export interface WorkspaceSettings {
  theme: ThemeMode;
  density: DensityMode;
  defaultLandingView: LandingSection;
  defaultCaptureMode: CaptureDefaultMode;
  voiceLanguage: string;
  silenceAutoSaveMs: number;
  confirmBeforeSave: boolean;
  androidGestureMode: AndroidGestureMode;
  desktopPttKey: DesktopPttKey;
  showTopBar: boolean;
  showLeftRail: boolean;
  showRightRail: boolean;
  showNavigator: boolean;
  paneOrder: MainPaneId[];
  navigatorSide: 'left' | 'right';
  autoHideRails: boolean;
  hoverRevealDelayMs: number;
  leftRailWidth: number;
  rightRailWidth: number;
  explorerWidth: number;
  navigatorSplitHeight: number;
  htmlSplitWidth: number;
  terminalHeight: number;
  reducedMotion: boolean;
  largeText: boolean;
  autoSave: boolean;
  showLineNumbers: boolean;
  wordWrap: boolean;
  tabSize: 2 | 4;
  enableAutocomplete: boolean;
  shortcuts: ShortcutMap;
}

export { THEME_OPTIONS };

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'evening',
  density: 'comfortable',
  defaultLandingView: 'quick',
  defaultCaptureMode: 'quick',
  voiceLanguage: 'en-US',
  silenceAutoSaveMs: 2000,
  confirmBeforeSave: true,
  androidGestureMode: 'off',
  desktopPttKey: 'control',
  showTopBar: true,
  showLeftRail: true,
  showRightRail: false,
  showNavigator: true,
  paneOrder: ['left', 'center', 'right'],
  navigatorSide: 'left',
  autoHideRails: false,
  hoverRevealDelayMs: 280,
  leftRailWidth: 220,
  rightRailWidth: 360,
  explorerWidth: 270,
  navigatorSplitHeight: 240,
  htmlSplitWidth: 380,
  terminalHeight: 200,
  reducedMotion: false,
  largeText: false,
  autoSave: true,
  showLineNumbers: true,
  wordWrap: true,
  tabSize: 2,
  enableAutocomplete: true,
  shortcuts: DEFAULT_SHORTCUTS,
};

const STORAGE_KEY = 'personal-os:workspace-settings-v2';
const SETTINGS_EVENT = 'personal-os-settings-change';

let cachedRaw: string | null = null;
let cachedSnapshot: WorkspaceSettings = DEFAULT_SETTINGS;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

const VALID_THEMES = new Set<ThemeMode>([
  'system',
  ...THEME_OPTIONS.map((t) => t.id),
]);

function normalizeSettings(raw: Partial<WorkspaceSettings>): WorkspaceSettings {
  const theme: ThemeMode =
    raw.theme && VALID_THEMES.has(raw.theme)
      ? raw.theme
      : DEFAULT_SETTINGS.theme;

  const density: DensityMode =
    raw.density === 'compact' ||
    raw.density === 'comfortable' ||
    raw.density === 'spacious'
      ? raw.density
      : DEFAULT_SETTINGS.density;

  return {
    theme,
    density,
    defaultLandingView:
      raw.defaultLandingView === 'agenda' || raw.defaultLandingView === 'notes'
        ? raw.defaultLandingView
        : DEFAULT_SETTINGS.defaultLandingView,
    defaultCaptureMode:
      raw.defaultCaptureMode === 'task' || raw.defaultCaptureMode === 'shopping'
        ? raw.defaultCaptureMode
        : DEFAULT_SETTINGS.defaultCaptureMode,
    voiceLanguage:
      typeof raw.voiceLanguage === 'string' && raw.voiceLanguage.trim().length > 0
        ? raw.voiceLanguage
        : DEFAULT_SETTINGS.voiceLanguage,
    silenceAutoSaveMs:
      typeof raw.silenceAutoSaveMs === 'number'
        ? clamp(raw.silenceAutoSaveMs, 0, 5000)
        : DEFAULT_SETTINGS.silenceAutoSaveMs,
    confirmBeforeSave:
      typeof raw.confirmBeforeSave === 'boolean'
        ? raw.confirmBeforeSave
        : DEFAULT_SETTINGS.confirmBeforeSave,
    androidGestureMode:
      raw.androidGestureMode === 'volume_down' ||
      raw.androidGestureMode === 'volume_up'
        ? raw.androidGestureMode
        : DEFAULT_SETTINGS.androidGestureMode,
    desktopPttKey:
      raw.desktopPttKey === 'alt' ||
      raw.desktopPttKey === 'f9' ||
      raw.desktopPttKey === 'off'
        ? raw.desktopPttKey
        : DEFAULT_SETTINGS.desktopPttKey,
    showTopBar:
      typeof raw.showTopBar === 'boolean'
        ? raw.showTopBar
        : DEFAULT_SETTINGS.showTopBar,
    showLeftRail:
      typeof raw.showLeftRail === 'boolean'
        ? raw.showLeftRail
        : DEFAULT_SETTINGS.showLeftRail,
    showRightRail:
      typeof raw.showRightRail === 'boolean'
        ? raw.showRightRail
        : DEFAULT_SETTINGS.showRightRail,
    showNavigator:
      typeof raw.showNavigator === 'boolean'
        ? raw.showNavigator
        : DEFAULT_SETTINGS.showNavigator,
    paneOrder:
      Array.isArray(raw.paneOrder) &&
      raw.paneOrder.length === 3 &&
      ['left', 'center', 'right'].every((id) =>
        raw.paneOrder?.includes(id as MainPaneId)
      )
        ? (raw.paneOrder as MainPaneId[])
        : DEFAULT_SETTINGS.paneOrder,
    navigatorSide: raw.navigatorSide === 'right' ? 'right' : 'left',
    autoHideRails:
      typeof raw.autoHideRails === 'boolean'
        ? raw.autoHideRails
        : DEFAULT_SETTINGS.autoHideRails,
    hoverRevealDelayMs:
      typeof raw.hoverRevealDelayMs === 'number'
        ? clamp(raw.hoverRevealDelayMs, 0, 1000)
        : DEFAULT_SETTINGS.hoverRevealDelayMs,
    leftRailWidth:
      typeof raw.leftRailWidth === 'number'
        ? clamp(raw.leftRailWidth, 180, 380)
        : DEFAULT_SETTINGS.leftRailWidth,
    rightRailWidth:
      typeof raw.rightRailWidth === 'number'
        ? clamp(raw.rightRailWidth, 260, 560)
        : DEFAULT_SETTINGS.rightRailWidth,
    explorerWidth:
      typeof raw.explorerWidth === 'number'
        ? clamp(raw.explorerWidth, 160, 440)
        : DEFAULT_SETTINGS.explorerWidth,
    navigatorSplitHeight:
      typeof raw.navigatorSplitHeight === 'number'
        ? clamp(raw.navigatorSplitHeight, 120, 480)
        : DEFAULT_SETTINGS.navigatorSplitHeight,
    htmlSplitWidth:
      typeof raw.htmlSplitWidth === 'number'
        ? clamp(raw.htmlSplitWidth, 240, 680)
        : DEFAULT_SETTINGS.htmlSplitWidth,
    terminalHeight:
      typeof raw.terminalHeight === 'number'
        ? clamp(raw.terminalHeight, 120, 420)
        : DEFAULT_SETTINGS.terminalHeight,
    reducedMotion:
      typeof raw.reducedMotion === 'boolean'
        ? raw.reducedMotion
        : DEFAULT_SETTINGS.reducedMotion,
    largeText:
      typeof raw.largeText === 'boolean'
        ? raw.largeText
        : DEFAULT_SETTINGS.largeText,
    autoSave:
      typeof raw.autoSave === 'boolean'
        ? raw.autoSave
        : DEFAULT_SETTINGS.autoSave,
    showLineNumbers:
      typeof raw.showLineNumbers === 'boolean'
        ? raw.showLineNumbers
        : DEFAULT_SETTINGS.showLineNumbers,
    wordWrap:
      typeof raw.wordWrap === 'boolean'
        ? raw.wordWrap
        : DEFAULT_SETTINGS.wordWrap,
    tabSize: raw.tabSize === 4 ? 4 : 2,
    enableAutocomplete:
      typeof raw.enableAutocomplete === 'boolean'
        ? raw.enableAutocomplete
        : DEFAULT_SETTINGS.enableAutocomplete,
    shortcuts: {
      quickCapture:
        typeof raw.shortcuts?.quickCapture === 'string' && raw.shortcuts.quickCapture.length === 1
          ? raw.shortcuts.quickCapture.toLowerCase()
          : DEFAULT_SHORTCUTS.quickCapture,
      tasksView:
        typeof raw.shortcuts?.tasksView === 'string' && raw.shortcuts.tasksView.length === 1
          ? raw.shortcuts.tasksView.toLowerCase()
          : DEFAULT_SHORTCUTS.tasksView,
      agendaToggle:
        typeof raw.shortcuts?.agendaToggle === 'string' && raw.shortcuts.agendaToggle.length === 1
          ? raw.shortcuts.agendaToggle.toLowerCase()
          : DEFAULT_SHORTCUTS.agendaToggle,
      focusSearch:
        typeof raw.shortcuts?.focusSearch === 'string' && raw.shortcuts.focusSearch.length === 1
          ? raw.shortcuts.focusSearch.toLowerCase()
          : DEFAULT_SHORTCUTS.focusSearch,
      toggleLeftRail:
        typeof raw.shortcuts?.toggleLeftRail === 'string' && raw.shortcuts.toggleLeftRail.length === 1
          ? raw.shortcuts.toggleLeftRail.toLowerCase()
          : DEFAULT_SHORTCUTS.toggleLeftRail,
      toggleRightRail:
        typeof raw.shortcuts?.toggleRightRail === 'string' && raw.shortcuts.toggleRightRail.length === 1
          ? raw.shortcuts.toggleRightRail.toLowerCase()
          : DEFAULT_SHORTCUTS.toggleRightRail,
      openSettings:
        typeof raw.shortcuts?.openSettings === 'string' && raw.shortcuts.openSettings.length === 1
          ? raw.shortcuts.openSettings.toLowerCase()
          : DEFAULT_SHORTCUTS.openSettings,
      openPalette:
        typeof raw.shortcuts?.openPalette === 'string' && raw.shortcuts.openPalette.length === 1
          ? raw.shortcuts.openPalette.toLowerCase()
          : DEFAULT_SHORTCUTS.openPalette,
    },
  };
}

function getSettingsSnapshot(): WorkspaceSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) {
    return cachedSnapshot;
  }
  cachedRaw = raw;
  if (!raw) {
    cachedSnapshot = DEFAULT_SETTINGS;
    return cachedSnapshot;
  }
  try {
    cachedSnapshot = normalizeSettings(
      JSON.parse(raw) as Partial<WorkspaceSettings>
    );
  } catch {
    cachedSnapshot = DEFAULT_SETTINGS;
  }
  return cachedSnapshot;
}

function getServerSnapshot(): WorkspaceSettings {
  return DEFAULT_SETTINGS;
}

function subscribeSettings(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  function onStorage(e: StorageEvent) {
    if (e.key === STORAGE_KEY) callback();
  }
  window.addEventListener('storage', onStorage);
  window.addEventListener(SETTINGS_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(SETTINGS_EVENT, callback);
  };
}

interface ThemeTransitionOrigin {
  clientX?: number;
  clientY?: number;
}

function resolveEffectiveTheme(theme: ThemeMode): string {
  if (theme !== 'system') return theme;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'evening'
      : 'paper';
  }
  return 'evening';
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const effective = resolveEffectiveTheme(theme);
  if (effective === 'evening') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = effective;
  }
  const def = THEME_MAP[effective] ?? THEME_MAP.evening;
  if (def) {
    root.style.setProperty('--bg-canvas', def.vars.bgCanvas);
    root.style.setProperty('--bg-surface', def.vars.bgSurface);
    root.style.setProperty('--ink-primary', def.vars.inkPrimary);
    root.style.setProperty('--ink-muted', def.vars.inkMuted);
    root.style.setProperty('--border-hairline', def.vars.borderHairline);
    root.style.setProperty('--accent-sage', def.vars.accentSage);
    root.style.setProperty('--accent-peach', def.vars.accentPeach);
    root.style.setProperty('--accent-gold', def.vars.accentGold);
    root.style.setProperty('--accent-terracotta', def.vars.accentTerracotta);
    root.style.setProperty('--on-accent', def.vars.onAccent);
    root.style.colorScheme = def.isLight ? 'light' : 'dark';
  }
}

function runRadialThemeChange(
  nextTheme: ThemeMode,
  applyPersist: () => void,
  origin?: ThemeTransitionOrigin
) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    applyPersist();
    return;
  }
  const current = getSettingsSnapshot();
  if (current.reducedMotion || !('startViewTransition' in document)) {
    applyThemeToDom(nextTheme);
    applyPersist();
    return;
  }

  const x = origin?.clientX ?? window.innerWidth / 2;
  const y = origin?.clientY ?? window.innerHeight / 2;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (!doc.startViewTransition) {
    applyThemeToDom(nextTheme);
    applyPersist();
    return;
  }

  const transition = doc.startViewTransition(() => {
    applyThemeToDom(nextTheme);
    applyPersist();
  });

  void transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${maxRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 650,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        pseudoElement: '::view-transition-new(root)',
      }
    );
  });
}

function persistSettings(next: WorkspaceSettings) {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedSnapshot = next;
  window.localStorage.setItem(STORAGE_KEY, serialized);
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}

export function useWorkspaceSettings() {
  const settings = useSyncExternalStore(
    subscribeSettings,
    getSettingsSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    const root = document.documentElement;
    applyThemeToDom(settings.theme);

    root.dataset.density = settings.density;

    if (settings.reducedMotion) {
      root.dataset.reducedMotion = 'true';
    } else {
      delete root.dataset.reducedMotion;
    }

    if (settings.largeText) {
      root.dataset.textScale = 'large';
    } else {
      delete root.dataset.textScale;
    }

    if (settings.theme === 'system' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => applyThemeToDom('system');
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
  }, [
    settings.theme,
    settings.density,
    settings.reducedMotion,
    settings.largeText,
  ]);

  const updateSettings = useCallback(
    (patch: Partial<WorkspaceSettings>, origin?: ThemeTransitionOrigin) => {
      const current = getSettingsSnapshot();
      const next = normalizeSettings({ ...current, ...patch });
      if (patch.theme && patch.theme !== current.theme) {
        runRadialThemeChange(patch.theme, () => persistSettings(next), origin);
      } else {
        persistSettings(next);
      }
    },
    []
  );

  const cycleTheme = useCallback((origin?: ThemeTransitionOrigin) => {
    const current = getSettingsSnapshot();
    const idx = THEME_OPTIONS.findIndex((t) => t.id === current.theme);
    const nextTheme = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length].id;
    runRadialThemeChange(
      nextTheme,
      () => persistSettings({ ...current, theme: nextTheme }),
      origin
    );
  }, []);

  const resetLayout = useCallback(() => {
    const current = getSettingsSnapshot();
    persistSettings({
      ...current,
      showTopBar: DEFAULT_SETTINGS.showTopBar,
      showLeftRail: DEFAULT_SETTINGS.showLeftRail,
      showRightRail: DEFAULT_SETTINGS.showRightRail,
      showNavigator: DEFAULT_SETTINGS.showNavigator,
      autoHideRails: DEFAULT_SETTINGS.autoHideRails,
      hoverRevealDelayMs: DEFAULT_SETTINGS.hoverRevealDelayMs,
      leftRailWidth: DEFAULT_SETTINGS.leftRailWidth,
      rightRailWidth: DEFAULT_SETTINGS.rightRailWidth,
      explorerWidth: DEFAULT_SETTINGS.explorerWidth,
      htmlSplitWidth: DEFAULT_SETTINGS.htmlSplitWidth,
      terminalHeight: DEFAULT_SETTINGS.terminalHeight,
      density: DEFAULT_SETTINGS.density,
    });
  }, []);

  return {
    settings,
    updateSettings,
    cycleTheme,
    resetLayout,
  };
}
