export interface ThemeDefinition {
  id: string;
  label: string;
  subtitle: string;
  isLight?: boolean;
  swatches: [string, string, string];
  vars: {
    bgCanvas: string;
    bgSurface: string;
    inkPrimary: string;
    inkMuted: string;
    borderHairline: string;
    accentSage: string;
    accentPeach: string;
    accentGold: string;
    accentTerracotta: string;
    onAccent: string;
  };
}

function darkTheme(
  id: string,
  label: string,
  subtitle: string,
  bgCanvas: string,
  bgSurface: string,
  inkPrimary: string,
  inkMuted: string,
  borderHairline: string,
  accentSage: string,
  accentPeach: string,
  accentGold = '#E6C27A',
  accentTerracotta = '#D96B52',
  onAccent = '#141312'
): ThemeDefinition {
  return {
    id,
    label,
    subtitle,
    isLight: false,
    swatches: [bgCanvas, accentSage, accentPeach],
    vars: {
      bgCanvas,
      bgSurface,
      inkPrimary,
      inkMuted,
      borderHairline,
      accentSage,
      accentPeach,
      accentGold,
      accentTerracotta,
      onAccent,
    },
  };
}

function lightTheme(
  id: string,
  label: string,
  subtitle: string,
  bgCanvas: string,
  bgSurface: string,
  inkPrimary: string,
  inkMuted: string,
  borderHairline: string,
  accentSage: string,
  accentPeach: string,
  accentGold = '#B68526',
  accentTerracotta = '#C14D36',
  onAccent = '#FBF9F5'
): ThemeDefinition {
  return {
    id,
    label,
    subtitle,
    isLight: true,
    swatches: [bgCanvas, accentSage, accentPeach],
    vars: {
      bgCanvas,
      bgSurface,
      inkPrimary,
      inkMuted,
      borderHairline,
      accentSage,
      accentPeach,
      accentGold,
      accentTerracotta,
      onAccent,
    },
  };
}

export const THEME_OPTIONS: ReadonlyArray<ThemeDefinition> = [
  darkTheme('evening', 'Evening', 'Warm charcoal + sage', '#1B1815', '#24201C', '#F2EFE9', '#ABA399', '#38322C', '#566947', '#E8A87C', '#E0B45C', '#E07A5F', '#F6F2E9'),
  lightTheme('paper', 'Paper', 'Warm notebook light', '#F6F2E9', '#EFEAE0', '#1B1815', '#5F584F', '#D6CFC0', '#465839', '#9E522B', '#94620E', '#B84227', '#F6F2E9'),
  darkTheme('aura', 'Aura', 'VS Code twilight mint', '#15141B', '#1D1B26', '#EDECEE', '#9B95B0', '#2D2A3A', '#52D6A4', '#FFCA85'),
  darkTheme('jellyfish', 'Jellyfish', 'VS Code deep seafoam', '#131820', '#1A212C', '#E6EEF5', '#8DA0B5', '#293342', '#48C9B0', '#F2A679'),
  darkTheme('dracula', 'Dracula', 'Classic high-contrast dark', '#1E1F29', '#282A36', '#F8F8F2', '#9EA4C0', '#383B4D', '#50FA7B', '#FF79C6'),
  darkTheme('nord', 'Nord', 'Arctic slate & frost', '#242933', '#2E3440', '#ECEFF4', '#9AA5B8', '#3B4252', '#88C0D0', '#D08770'),
  darkTheme('tokyo-night', 'Tokyo Night', 'Neon indigo & cyan', '#1A1B26', '#222436', '#C0CAF5', '#7B84A8', '#31354D', '#7AA2F7', '#FF9E64'),
  darkTheme('gruvbox', 'Gruvbox', 'Retro warm earth', '#1D2021', '#282828', '#EBDBB2', '#A89984', '#3C3836', '#B8BB26', '#FE8019'),
  darkTheme('one-dark', 'One Dark', 'Atom iconic balanced dark', '#21252B', '#282C34', '#ABB2BF', '#7F848E', '#363B46', '#61AFEF', '#E5C07B'),
  darkTheme('catppuccin', 'Catppuccin', 'Mocha pastel espresso', '#1E1E2E', '#252538', '#CDD6F4', '#9399B2', '#36364F', '#A6E3A1', '#FAB387'),
  darkTheme('solarized-dark', 'Solarized Dark', 'Precision teal & amber', '#002B36', '#073642', '#EEE8D5', '#839496', '#164652', '#2AA198', '#CB4B16', '#B58900', '#DC322F', '#FDF6E3'),
  lightTheme('solarized-light', 'Solarized Light', 'Warm cream & cyan', '#FDF6E3', '#EEE8D5', '#073642', '#657B83', '#DDD6C1', '#2AA198', '#CB4B16'),
  darkTheme('monokai', 'Monokai', 'Sublime classic lime', '#272822', '#32332C', '#F8F8F2', '#A6A495', '#44453B', '#A6E22E', '#FD971F'),
  darkTheme('monokai-pro', 'Monokai Pro', 'Matte charcoal & gold', '#2D2A2E', '#383539', '#FCFCFA', '#939293', '#4A464C', '#A9DC76', '#FFD866'),
  darkTheme('synthwave', 'SynthWave 84', 'Retro sunset magenta', '#241B2F', '#2E223D', '#F4EEE4', '#A695BD', '#433359', '#36F9F6', '#FF7EDB'),
  darkTheme('cyberpunk', 'Cyberpunk', 'Electric yellow & cyan', '#0F111A', '#171A26', '#F5F7FF', '#8D95B5', '#282E42', '#00F0FF', '#FFE600'),
  darkTheme('night-owl', 'Night Owl', 'Deep ocean blue', '#011627', '#0B253A', '#D6DEEB', '#7E97AC', '#1D3B53', '#7FDBCA', '#F78C6C'),
  lightTheme('light-owl', 'Light Owl', 'Crisp coastal daylight', '#FBFBFB', '#F0F0F0', '#403F53', '#7A8181', '#D9D9D9', '#2AA298', '#D97706'),
  darkTheme('rose-pine', 'Rosé Pine', 'Muted rose & pine', '#191724', '#1F1D2E', '#E0DEF4', '#908CAA', '#2E2B40', '#9CCFD8', '#EBBCBA'),
  darkTheme('rose-pine-moon', 'Rosé Pine Moon', 'Twilight indigo & gold', '#232136', '#2A273F', '#E0DEF4', '#908CAA', '#393552', '#9CCFD8', '#F6C177'),
  lightTheme('rose-pine-dawn', 'Rosé Pine Dawn', 'Soft linen & blush', '#FAF4ED', '#F2E9E1', '#575279', '#797593', '#DFDAD9', '#56949F', '#D7827E'),
  darkTheme('everforest-dark', 'Everforest Dark', 'Soft mossy forest', '#272E33', '#2E383C', '#D3C6AA', '#859289', '#3F4A4F', '#A7C080', '#E69875'),
  lightTheme('everforest-light', 'Everforest Light', 'Warm sage parchment', '#FDF6E3', '#F4F0D9', '#5C6A72', '#829181', '#DDD7BE', '#8DA101', '#F57D26'),
  darkTheme('kanagawa', 'Kanagawa', 'Ink wave & autumn', '#1F1F28', '#2A2A37', '#DCD7BA', '#8A8980', '#3A3A4A', '#98BB6C', '#FFA066'),
  darkTheme('ayu-dark', 'Ayu Dark', 'Pitch slate & tangerine', '#0B0E14', '#11151C', '#BFBDB6', '#6C7380', '#202632', '#7FD962', '#FF8F40'),
  darkTheme('ayu-mirage', 'Ayu Mirage', 'Soft navy & honey', '#1F2430', '#242936', '#CBCCC6', '#707A8C', '#323949', '#BAE67E', '#FFCC66'),
  lightTheme('ayu-light', 'Ayu Light', 'Clean alabaster & citrus', '#FAFAFA', '#F0F0F0', '#5C6166', '#8A9199', '#DCDFE4', '#86B300', '#FA8D3E'),
  darkTheme('palenight', 'Palenight', 'Velvet purple slate', '#292D3E', '#32374D', '#A6ACCD', '#676E95', '#414763', '#C3E88D', '#F78C6C'),
  darkTheme('material-ocean', 'Material Ocean', 'Deep abyssal teal', '#0F111A', '#181B28', '#A6ACCD', '#717CB4', '#262B3D', '#80CBC4', '#F78C6C'),
  darkTheme('horizon', 'Horizon', 'Warm dusk coral', '#1C1E26', '#232530', '#D5D8DA', '#8B8D98', '#343746', '#27D796', '#E95678'),
  darkTheme('cobalt2', 'Cobalt2', 'Wes Bos royal blue', '#193549', '#1F4662', '#FFFFFF', '#8CA6BA', '#2D5878', '#3AD900', '#FFC600'),
  darkTheme('shades-of-purple', 'Shades of Purple', 'Royal plum & gold', '#2D2B55', '#363366', '#FFFFFF', '#A599E9', '#494582', '#A5FF90', '#FAD000'),
  darkTheme('winter-coming', 'Winter is Coming', 'Midnight frost blue', '#011627', '#082034', '#D6DEEB', '#7C93A6', '#1B3A54', '#7FDBCA', '#F78C6C'),
  darkTheme('vesper', 'Vesper', 'Minimal obsidian & peach', '#101010', '#181818', '#FFFFFF', '#A0A0A0', '#2A2A2A', '#99FFE4', '#FFC799'),
  darkTheme('poimandres', 'Poimandres', 'Mint mist & storm', '#1B1E28', '#222633', '#E4F0FB', '#767C9D', '#303647', '#5DE4C7', '#FAE4FC'),
  darkTheme('moonlight', 'Moonlight', 'Soft dusk indigo', '#1E2030', '#26293D', '#C8D3F5', '#828BB8', '#363A54', '#C3E88D', '#FF966C'),
  darkTheme('andromeda', 'Andromeda', 'Space charcoal & neon', '#23262E', '#2B2F3A', '#D5CED9', '#7E8494', '#3B404E', '#00E8C6', '#FFE66D'),
  darkTheme('github-dark', 'GitHub Dark', 'Primer dark default', '#0D1117', '#161B22', '#E6EDF3', '#8B949E', '#30363D', '#3FB950', '#F0883E', '#D29922', '#F85149', '#0D1117'),
  darkTheme('github-dimmed', 'GitHub Dimmed', 'Primer soft charcoal', '#22272E', '#2D333B', '#ADBAC7', '#768390', '#444C56', '#57AB5A', '#F69D50'),
  lightTheme('github-light', 'GitHub Light', 'Primer crisp white', '#FFFFFF', '#F6F8FA', '#1F2328', '#656D76', '#D0D7DE', '#1A7F37', '#BC4C00'),
  darkTheme('obsidian', 'Obsidian Void', 'Pure OLED black + mint', '#0A0A0C', '#131317', '#EDEDEF', '#888894', '#23232B', '#6EE7B7', '#FDBA74'),
  darkTheme('amber-crt', 'Amber CRT', 'Vintage phosphor terminal', '#14110B', '#1E1910', '#FFB000', '#A87820', '#362B18', '#FFD166', '#FF8C42'),
  darkTheme('green-crt', 'Matrix Phosphor', 'Classic green terminal', '#0B120C', '#111D13', '#B8F2C2', '#64966D', '#1F3523', '#4ADE80', '#A3E635'),
  darkTheme('espresso', 'Espresso', 'Dark roast & caramel', '#1A1412', '#241C19', '#F2E8DF', '#9E8C82', '#382C27', '#8FB378', '#E09F67'),
  darkTheme('forest-moss', 'Forest Moss', 'Deep pine & lichen', '#131A16', '#1B241F', '#E6EFE9', '#82968A', '#2B3830', '#74C69D', '#E9C46A'),
  darkTheme('midnight-teal', 'Midnight Teal', 'Deep sea & coral', '#0D1B1E', '#14272B', '#E5F2F4', '#7FA3AA', '#223D43', '#4ECDC4', '#FF6B6B'),
  darkTheme('slate-minimal', 'Slate Minimal', 'Cool neutral zinc', '#18181B', '#222226', '#F4F4F5', '#A1A1AA', '#323238', '#71717A', '#E4E4E7', '#D4D4D8', '#EF4444', '#18181B'),
  lightTheme('parchment', 'Parchment', 'Aged manuscript vellum', '#F4ECD8', '#E9DEC4', '#2D2418', '#746652', '#D4C5A3', '#4E6B48', '#B55D35'),
  lightTheme('matcha-paper', 'Matcha Paper', 'Soft green tea light', '#F2F5EE', '#E4EAD9', '#1F291E', '#62705E', '#CBD6BE', '#4F774B', '#C97B4B'),
  lightTheme('nord-light', 'Nord Snow', 'Polar bright frost', '#ECEFF4', '#E5E9F0', '#2E3440', '#616E88', '#D8DEE9', '#5E81AC', '#D08770'),
  lightTheme('tokyo-day', 'Tokyo Day', 'Bright Japanese ink', '#E1E2E7', '#D5D6DB', '#3760BF', '#6172B0', '#C4C8DA', '#387068', '#B15C00'),
  lightTheme('catppuccin-latte', 'Catppuccin Latte', 'Warm pastel daylight', '#EFF1F5', '#E6E9EF', '#4C4F69', '#7C7F93', '#CCD0DA', '#40A02B', '#FE640B'),
];

export type ThemeMode = (typeof THEME_OPTIONS)[number]['id'];

export const THEME_MAP: Record<string, ThemeDefinition> = Object.fromEntries(
  THEME_OPTIONS.map((t) => [t.id, t])
);
