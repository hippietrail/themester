export type UiThemeKind = 'vs-dark' | 'vs' | 'hc-black' | 'hc-light';

export type RollMode =
  | 'triage'
  | 'safe'
  | 'dark'
  | 'light'
  | 'highContrast'
  | 'new'
  | 'old'
  | 'unreviewed';

export interface ThemeContribution {
  id?: string;
  label?: string;
  uiTheme?: string;
}

export interface ExtensionManifest {
  name?: string;
  displayName?: string;
  publisher?: string;
  version?: string;
  contributes?: {
    themes?: ThemeContribution[];
  };
}

export interface ThemeRecord {
  key: string;
  themeId?: string;
  themeLabel: string;
  extensionId: string;
  extensionName: string;
  uiTheme: UiThemeKind;
  status: 'active' | 'hidden';
  pros: string[];
  cons: string[];
  firstSeenAt: number;
  installedIn: string[];
}

export interface ThemesterDB {
  version: number;
  themes: Record<string, ThemeRecord>;
}

export interface EditorTarget {
  name: string;
  extensionsDir: string;
  settingsPath: string;
}
