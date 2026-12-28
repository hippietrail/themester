import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { getKnownEditors } from './editors';
import type { ExtensionManifest, ThemesterDB, ThemeRecord, UiThemeKind } from './types';

const DATA_DIR = path.join(os.homedir(), '.themester');
const DB_PATH = path.join(DATA_DIR, 'reviews.json');

export function loadDB(): ThemesterDB {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as ThemesterDB;
    }
  } catch {}
  return { version: 1, themes: {} };
}

export function saveDB(db: ThemesterDB): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function registerManifest(
  db: ThemesterDB,
  seenKeys: Map<string, Set<string>>,
  pkg: ExtensionManifest,
  fallbackId: string,
  editorName: string,
  installedTimeMs: number
): void {
  const themes = pkg.contributes?.themes;
  if (!Array.isArray(themes)) return;

  const extId = pkg.publisher && pkg.name ? `${pkg.publisher}.${pkg.name}` : fallbackId;
  const extName = pkg.displayName || pkg.name || extId;

  for (const t of themes) {
    if (!t.label) continue;
    const key = `${extId}::${t.label}`;
    let editors = seenKeys.get(key);
    if (!editors) {
      editors = new Set();
      seenKeys.set(key, editors);
    }
    editors.add(editorName);

    const uiTheme: UiThemeKind =
      t.uiTheme === 'vs-dark' || t.uiTheme === 'vs' || t.uiTheme === 'hc-black' || t.uiTheme === 'hc-light'
        ? t.uiTheme
        : 'vs-dark';

    const existing = db.themes[key];
    if (!existing) {
      db.themes[key] = {
        key,
        themeId: t.id,
        themeLabel: t.label,
        extensionId: extId,
        extensionName: extName,
        uiTheme,
        status: 'active',
        pros: [],
        cons: [],
        firstSeenAt: installedTimeMs,
        installedIn: [editorName],
      };
    } else {
      existing.themeId = t.id;
      existing.uiTheme = uiTheme;
      existing.extensionName = extName;
      if (installedTimeMs < existing.firstSeenAt) {
        existing.firstSeenAt = installedTimeMs;
      }
    }
  }
}

export function scanAndSyncThemes(): ThemesterDB {
  const db = loadDB();
  const seenKeys = new Map<string, Set<string>>();

  for (const ext of vscode.extensions.all) {
    let mtime = Date.now();
    try {
      mtime = fs.statSync(ext.extensionPath).mtimeMs;
    } catch {}
    registerManifest(db, seenKeys, ext.packageJSON as ExtensionManifest, ext.id, vscode.env.appName, mtime);
  }

  for (const editor of getKnownEditors()) {
    if (!fs.existsSync(editor.extensionsDir)) continue;
    for (const entry of fs.readdirSync(editor.extensionsDir)) {
      const extDir = path.join(editor.extensionsDir, entry);
      const pkgPath = path.join(extDir, 'package.json');
      if (!fs.existsSync(pkgPath)) continue;
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as ExtensionManifest;
        const mtime = fs.statSync(extDir).mtimeMs;
        registerManifest(db, seenKeys, pkg, entry, editor.name, mtime);
      } catch {}
    }
  }

  for (const [key, editors] of seenKeys.entries()) {
    if (db.themes[key]) {
      db.themes[key].installedIn = Array.from(editors);
    }
  }

  saveDB(db);
  return db;
}

export function getInstalledThemesInCurrentEditor(): ThemeRecord[] {
  const db = scanAndSyncThemes();
  const activeLabels = new Set<string>();
  for (const ext of vscode.extensions.all) {
    const manifest = ext.packageJSON as ExtensionManifest;
    const themes = manifest.contributes?.themes;
    if (Array.isArray(themes)) {
      for (const t of themes) {
        if (t.label) activeLabels.add(t.label);
      }
    }
  }
  return Object.values(db.themes).filter((t) => activeLabels.has(t.themeLabel));
}

export function getActiveThemeRecord(): { record?: ThemeRecord; siblings: ThemeRecord[] } {
  const activeSetting = vscode.workspace.getConfiguration('workbench').get<string>('colorTheme');
  const db = loadDB();
  const all = Object.values(db.themes);
  const record = all.find(
    (t) => t.themeLabel === activeSetting || (t.themeId && t.themeId === activeSetting)
  );
  const siblings = record ? all.filter((t) => t.extensionId === record.extensionId) : [];
  return { record, siblings };
}
