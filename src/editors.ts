import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { EditorTarget, ExtensionManifest } from './types';

const homeApps = path.join(os.homedir(), 'Applications');

const CLI_CANDIDATES: Record<string, string[]> = {
  'VS Code': [
    'code',
    '/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code',
    path.join(homeApps, 'Visual Studio Code.app/Contents/Resources/app/bin/code'),
  ],
  Devin: [
    'devin-desktop',
    'devin',
    '/Applications/Devin.app/Contents/Resources/app/bin/devin-desktop',
    path.join(homeApps, 'Devin.app/Contents/Resources/app/bin/devin-desktop'),
  ],
  RSCode: [
    '/Applications/RSCode.app/Contents/Resources/app/bin/code',
    path.join(homeApps, 'RSCode.app/Contents/Resources/app/bin/code'),
    'rscode',
  ],
  Antigravity: [
    'antigravity-ide',
    'antigravity',
    '/Applications/Antigravity IDE.app/Contents/Resources/app/bin/antigravity-ide',
    path.join(homeApps, 'Antigravity IDE.app/Contents/Resources/app/bin/antigravity-ide'),
    '/Applications/Antigravity.app/Contents/Resources/app/bin/antigravity',
    path.join(homeApps, 'Antigravity.app/Contents/Resources/app/bin/antigravity'),
  ],
  Cursor: [
    'cursor',
    '/Applications/Cursor.app/Contents/Resources/app/bin/cursor',
    path.join(homeApps, 'Cursor.app/Contents/Resources/app/bin/cursor'),
  ],
  Windsurf: [
    'windsurf',
    '/Applications/Windsurf.app/Contents/Resources/app/bin/windsurf',
    path.join(homeApps, 'Windsurf.app/Contents/Resources/app/bin/windsurf'),
  ],
};

export function getKnownEditors(): EditorTarget[] {
  const home = os.homedir();
  const isMac = process.platform === 'darwin';
  const isWin = process.platform === 'win32';

  const configBase = isMac
    ? path.join(home, 'Library', 'Application Support')
    : isWin
      ? process.env.APPDATA || path.join(home, 'AppData', 'Roaming')
      : path.join(home, '.config');

  const candidates: EditorTarget[] = [
    {
      name: 'VS Code',
      extensionsDir: path.join(home, '.vscode', 'extensions'),
      settingsPath: path.join(configBase, 'Code', 'User', 'settings.json'),
    },
    {
      name: 'Devin',
      extensionsDir: path.join(home, '.devin', 'extensions'),
      settingsPath: path.join(configBase, 'Devin', 'User', 'settings.json'),
    },
    {
      name: 'Windsurf',
      extensionsDir: path.join(home, '.windsurf', 'extensions'),
      settingsPath: path.join(configBase, 'Windsurf', 'User', 'settings.json'),
    },
    {
      name: 'Antigravity',
      extensionsDir: path.join(home, '.antigravity', 'extensions'),
      settingsPath: path.join(configBase, 'Antigravity', 'User', 'settings.json'),
    },
    {
      name: 'Cursor',
      extensionsDir: path.join(home, '.cursor', 'extensions'),
      settingsPath: path.join(configBase, 'Cursor', 'User', 'settings.json'),
    },
    {
      name: 'RSCode',
      extensionsDir: path.join(home, '.rscode', 'extensions'),
      settingsPath: path.join(home, '.rscode', 'User', 'settings.json'),
    },
  ];

  return candidates.filter(
    (c) =>
      fs.existsSync(c.extensionsDir) ||
      fs.existsSync(path.dirname(c.extensionsDir)) ||
      fs.existsSync(path.dirname(c.settingsPath))
  );
}

export function syncColorThemeAcrossEditors(themeSettingValue: string): void {
  for (const editor of getKnownEditors()) {
    if (!fs.existsSync(editor.settingsPath)) continue;
    try {
      const raw = fs.readFileSync(editor.settingsPath, 'utf8');
      const json = JSON.parse(raw || '{}') as Record<string, unknown>;
      json['workbench.colorTheme'] = themeSettingValue;
      fs.writeFileSync(editor.settingsPath, JSON.stringify(json, null, 2), 'utf8');
    } catch {
      // Skip JSONC files that fail strict JSON.parse
    }
  }
}

function findLatestVsix(currentExtPath: string): string | undefined {
  const searchDirs = [currentExtPath, path.join(os.homedir(), 'themester')];
  for (const dir of searchDirs) {
    if (!fs.existsSync(dir)) continue;
    const matches = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.vsix'))
      .map((f) => path.join(dir, f))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    if (matches[0]) return matches[0];
  }
  return undefined;
}

export function copyThemesterToSiblingEditors(currentExtPath: string): string[] {
  const vsixPath = findLatestVsix(currentExtPath);
  const pkgPath = path.join(currentExtPath, 'package.json');
  let folderName = path.basename(currentExtPath);
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as ExtensionManifest;
    if (pkg.publisher && pkg.name && pkg.version) {
      folderName = `${pkg.publisher}.${pkg.name}-${pkg.version}`;
    }
  } catch {}

  const installedTo: string[] = [];
  for (const editor of getKnownEditors()) {
    let installedViaCli = false;
    if (vsixPath) {
      for (const bin of CLI_CANDIDATES[editor.name] || []) {
        try {
          execFileSync(bin, ['--install-extension', vsixPath, '--force'], { stdio: 'ignore' });
          installedTo.push(editor.name);
          installedViaCli = true;
          break;
        } catch {}
      }
    }
    if (!installedViaCli) {
      if (!fs.existsSync(editor.extensionsDir)) {
        fs.mkdirSync(editor.extensionsDir, { recursive: true });
      }
      const dest = path.join(editor.extensionsDir, folderName);
      if (path.resolve(dest) !== path.resolve(currentExtPath)) {
        fs.cpSync(currentExtPath, dest, {
          recursive: true,
          force: true,
          filter: (src) => !src.includes(`${path.sep}.git`) && !src.endsWith('.vsix'),
        });
        installedTo.push(editor.name);
      }
    }
  }
  return installedTo;
}
