'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type ThemeMode = 'evening' | 'paper' | 'aura' | 'jellyfish';
export type DensityMode = 'compact' | 'comfortable' | 'spacious';

export interface WorkspaceSettings {
  theme: ThemeMode;
  density: DensityMode;
  showTopBar: boolean;
  showLeftRail: boolean;
  showRightRail: boolean;
  leftRailWidth: number;
  rightRailWidth: number;
  explorerWidth: number;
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
];

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'evening',
  density: 'spacious',
  showTopBar: true,
  showLeftRail: true,
  showRightRail: true,
  leftRailWidth: 240,
  rightRailWidth: 360,
  explorerWidth: 280,
  reducedMotion: false,
  largeText: false,
};

const STORAGE_KEY = 'personal-os:workspace-settings';
const SETTINGS_EVENT = 'personal-os-settings-change';

let cachedRaw: string | null = null;
let cachedSnapshot: WorkspaceSettings = DEFAULT_SETTINGS;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function normalizeSettings(raw: Partial<WorkspaceSettings>): WorkspaceSettings {
  const theme: ThemeMode =
    raw.theme === 'paper' ||
    raw.theme === 'aura' ||
    raw.theme === 'jellyfish' ||
    raw.theme === 'evening'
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
    leftRailWidth:
      typeof raw.leftRailWidth === 'number'
        ? clamp(raw.leftRailWidth, 180, 360)
        : DEFAULT_SETTINGS.leftRailWidth,
    rightRailWidth:
      typeof raw.rightRailWidth === 'number'
        ? clamp(raw.rightRailWidth, 280, 520)
        : DEFAULT_SETTINGS.rightRailWidth,
    explorerWidth:
      typeof raw.explorerWidth === 'number'
        ? clamp(raw.explorerWidth, 220, 420)
        : DEFAULT_SETTINGS.explorerWidth,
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
    // Migrate legacy theme preference if present
    const legacyTheme = window.localStorage.getItem('personal-os:theme');
    cachedSnapshot =
      legacyTheme === 'paper'
        ? { ...DEFAULT_SETTINGS, theme: 'paper' }
        : DEFAULT_SETTINGS;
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
    const order: ThemeMode[] = ['evening', 'paper', 'aura', 'jellyfish'];
    const idx = order.indexOf(current.theme);
    const nextTheme = order[(idx + 1) % order.length];
    persistSettings({ ...current, theme: nextTheme });
  }, []);

  const resetLayout = useCallback(() => {
    const current = getSettingsSnapshot();
    persistSettings({
      ...current,
      showTopBar: DEFAULT_SETTINGS.showTopBar,
      showLeftRail: DEFAULT_SETTINGS.showLeftRail,
      showRightRail: DEFAULT_SETTINGS.showRightRail,
      leftRailWidth: DEFAULT_SETTINGS.leftRailWidth,
      rightRailWidth: DEFAULT_SETTINGS.rightRailWidth,
      explorerWidth: DEFAULT_SETTINGS.explorerWidth,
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
