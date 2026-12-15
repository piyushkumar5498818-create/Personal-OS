'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type ThemeMode =
  | 'evening'
  | 'paper'
  | 'aura'
  | 'jellyfish'
  | 'dracula'
  | 'nord'
  | 'tokyo-night'
  | 'gruvbox'
  | 'one-dark'
  | 'catppuccin';

export type DensityMode = 'compact' | 'comfortable' | 'spacious';

export interface WorkspaceSettings {
  theme: ThemeMode;
  density: DensityMode;
  showTopBar: boolean;
  showLeftRail: boolean;
  showRightRail: boolean;
  showNavigator: boolean;
  autoHideRails: boolean;
  hoverRevealDelayMs: number;
  leftRailWidth: number;
  rightRailWidth: number;
  explorerWidth: number;
  htmlSplitWidth: number;
  terminalHeight: number;
  reducedMotion: boolean;
  largeText: boolean;
}

export const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  subtitle: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'evening',
    label: 'Evening',
    subtitle: 'Warm charcoal + sage',
    swatches: ['#1B1815', '#5C6E4E', '#E8A87C'],
  },
  {
    id: 'paper',
    label: 'Paper',
    subtitle: 'Warm notebook light',
    swatches: ['#F6F2E9', '#5C6E4E', '#B36B3F'],
  },
  {
    id: 'aura',
    label: 'Aura',
    subtitle: 'VS Code twilight mint',
    swatches: ['#15141B', '#52D6A4', '#FFCA85'],
  },
  {
    id: 'jellyfish',
    label: 'Jellyfish',
    subtitle: 'VS Code deep seafoam',
    swatches: ['#131820', '#48C9B0', '#F2A679'],
  },
  {
    id: 'dracula',
    label: 'Dracula',
    subtitle: 'Classic high-contrast dark',
    swatches: ['#1E1F29', '#50FA7B', '#FF79C6'],
  },
  {
    id: 'nord',
    label: 'Nord',
    subtitle: 'Arctic slate & frost',
    swatches: ['#242933', '#88C0D0', '#D08770'],
  },
  {
    id: 'tokyo-night',
    label: 'Tokyo Night',
    subtitle: 'Midnight indigo & cyan',
    swatches: ['#16161E', '#7AA2F7', '#FF9E64'],
  },
  {
    id: 'gruvbox',
    label: 'Gruvbox',
    subtitle: 'Retro warm earth',
    swatches: ['#1D2021', '#98971A', '#FE8019'],
  },
  {
    id: 'one-dark',
    label: 'One Dark',
    subtitle: 'Atom/VS Code balanced',
    swatches: ['#1E222A', '#61AFEF', '#D19A66'],
  },
  {
    id: 'catppuccin',
    label: 'Catppuccin',
    subtitle: 'Mocha pastel contrast',
    swatches: ['#181825', '#A6E3A1', '#FAB387'],
  },
];

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'evening',
  density: 'spacious',
  showTopBar: true,
  showLeftRail: false,
  showRightRail: false,
  showNavigator: true,
  autoHideRails: true,
  hoverRevealDelayMs: 280,
  leftRailWidth: 240,
  rightRailWidth: 360,
  explorerWidth: 270,
  htmlSplitWidth: 380,
  terminalHeight: 200,
  reducedMotion: false,
  largeText: false,
};

const STORAGE_KEY = 'personal-os:workspace-settings-v2';
const SETTINGS_EVENT = 'personal-os-settings-change';

let cachedRaw: string | null = null;
let cachedSnapshot: WorkspaceSettings = DEFAULT_SETTINGS;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

const VALID_THEMES = new Set<ThemeMode>(THEME_OPTIONS.map((t) => t.id));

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
    if (settings.theme === 'evening') {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = settings.theme;
    }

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
  }, [
    settings.theme,
    settings.density,
    settings.reducedMotion,
    settings.largeText,
  ]);

  const updateSettings = useCallback(
    (patch: Partial<WorkspaceSettings>) => {
      const current = getSettingsSnapshot();
      const next = normalizeSettings({ ...current, ...patch });
      persistSettings(next);
    },
    []
  );

  const cycleTheme = useCallback(() => {
    const current = getSettingsSnapshot();
    const idx = THEME_OPTIONS.findIndex((t) => t.id === current.theme);
    const nextTheme = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length].id;
    persistSettings({ ...current, theme: nextTheme });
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
