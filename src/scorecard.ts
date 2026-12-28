import * as path from 'node:path';
import * as vscode from 'vscode';
import {
  getActiveThemeRecord,
  getInstalledThemesInCurrentEditor,
  loadDB,
  saveDB,
} from './store';
import type { ThemeRecord } from './types';

type FilterKey = 'dark' | 'light' | 'hc' | 'upvoted' | 'downvoted' | 'hidden';

const FILTER_DEFS: Array<{ key: FilterKey; label: string; svgBase: string }> = [
  { key: 'dark', label: 'Dark (☾)', svgBase: 'moon' },
  { key: 'light', label: 'Light (☼)', svgBase: 'sun' },
  { key: 'hc', label: 'High Contrast (◐)', svgBase: 'hc' },
  { key: 'upvoted', label: 'Upvoted (👍)', svgBase: 'up' },
  { key: 'downvoted', label: 'Downvoted (👎)', svgBase: 'down' },
  { key: 'hidden', label: 'Hidden Only', svgBase: 'eye' },
];

export function formatUiThemeBadge(uiTheme: string): string {
  if (uiTheme === 'hc-black' || uiTheme === 'hc-light') return '◐';
  if (uiTheme === 'vs') return '☼';
  return '☾';
}

export async function activatePickedTheme(theme: ThemeRecord): Promise<void> {
  if (theme.status === 'hidden') {
    const choice = await vscode.window.showInformationMessage(
      `"${theme.themeLabel}" (${theme.extensionName}) is currently hidden.`,
      'Unhide & Switch',
      'Unhide Only'
    );
    if (!choice) return;

    const db = loadDB();
    if (db.themes[theme.key]) {
      db.themes[theme.key].status = 'active';
      saveDB(db);
    }
    if (choice === 'Unhide Only') return;
  }

  const settingValue = theme.themeId || theme.themeLabel;
  await vscode.workspace
    .getConfiguration('workbench')
    .update('colorTheme', settingValue, vscode.ConfigurationTarget.Global);
}

function passesFilters(t: ThemeRecord, active: Set<FilterKey>): boolean {
  const modeFilters: FilterKey[] = ['dark', 'light', 'hc'];
  const activeModes = modeFilters.filter((m) => active.has(m));
  if (activeModes.length > 0) {
    const isDark = t.uiTheme === 'vs-dark';
    const isLight = t.uiTheme === 'vs';
    const isHc = t.uiTheme === 'hc-black' || t.uiTheme === 'hc-light';
    const modeMatch =
      (active.has('dark') && isDark) ||
      (active.has('light') && isLight) ||
      (active.has('hc') && isHc);
    if (!modeMatch) return false;
  }

  if (active.has('upvoted') && t.pros.length === 0) return false;
  if (active.has('downvoted') && t.cons.length === 0) return false;
  if (active.has('hidden') && t.status !== 'hidden') return false;
  return true;
}

function openFilterableScorecard(
  extensionPath: string,
  baseTitle: string,
  sourceThemes: ThemeRecord[],
  groupByExt: boolean
): void {
  type Row = vscode.QuickPickItem & { theme?: ThemeRecord };
  const qp = vscode.window.createQuickPick<Row>();
  const activeFilters = new Set<FilterKey>();

  const render = () => {
    const filtered = sourceThemes.filter((t) => passesFilters(t, activeFilters));
    qp.title = baseTitle;
    qp.placeholder = `Showing ${filtered.length}/${sourceThemes.length} themes`;

    const filterButtons: vscode.QuickInputButton[] = FILTER_DEFS.map((f) => {
      const isOn = activeFilters.has(f.key);
      return {
        iconPath: vscode.Uri.file(
          path.join(extensionPath, 'images', 'filters', `${f.svgBase}-${isOn ? 'on' : 'off'}.svg`)
        ),
        tooltip: `${isOn ? '[ON]' : '[OFF]'} ${f.label}`,
      };
    });

    qp.buttons = groupByExt
      ? filterButtons
      : [
          ...filterButtons,
          { iconPath: new vscode.ThemeIcon('list-tree'), tooltip: 'Switch to Overall Scorecard' },
        ];

    const rows: Row[] = [];
    if (!groupByExt) {
      for (const t of filtered) {
        const notes = [...t.pros.map((p) => `$(thumbsup) ${p}`), ...t.cons.map((c) => `$(thumbsdown) ${c}`)].join('  |  ');
        rows.push({
          label: `${t.status === 'hidden' ? '$(eye-closed) ' : ''}${formatUiThemeBadge(t.uiTheme)} ${t.themeLabel}`,
          description: `${t.status === 'hidden' ? '(hidden) • ' : ''}👍${t.pros.length} 👎${t.cons.length}`,
          detail: notes || undefined,
          theme: t,
        });
      }
    } else {
      const byExt = new Map<string, ThemeRecord[]>();
      for (const t of filtered) {
        const list = byExt.get(t.extensionName) || [];
        list.push(t);
        byExt.set(t.extensionName, list);
      }
      for (const [extName, themes] of Array.from(byExt.entries()).sort(([a], [b]) => a.localeCompare(b))) {
        const activeCount = themes.filter((t) => t.status === 'active').length;
        const pros = themes.reduce((s, t) => s + t.pros.length, 0);
        const cons = themes.reduce((s, t) => s + t.cons.length, 0);
        rows.push({
          label: `${extName} (${activeCount}/${themes.length} active • 👍${pros} 👎${cons})`,
          kind: vscode.QuickPickItemKind.Separator,
        });
        for (const t of themes) {
          const notes = [...t.pros.map((p) => `$(thumbsup) ${p}`), ...t.cons.map((c) => `$(thumbsdown) ${c}`)].join('  |  ');
          rows.push({
            label: `    ${t.status === 'hidden' ? '$(eye-closed) ' : ''}${formatUiThemeBadge(t.uiTheme)} ${t.themeLabel}`,
            description: `${t.status === 'hidden' ? '(hidden) • ' : ''}👍${t.pros.length} 👎${t.cons.length}`,
            detail: notes ? `    ${notes}` : undefined,
            theme: t,
          });
        }
      }
    }
    qp.items = rows;
  };

  qp.onDidTriggerButton((btn) => {
    const idx = qp.buttons.indexOf(btn);
    if (!groupByExt && idx === FILTER_DEFS.length) {
      qp.hide();
      showOverallScorecard(extensionPath);
      return;
    }
    const def = FILTER_DEFS[idx];
    if (!def) return;
    if (activeFilters.has(def.key)) activeFilters.delete(def.key);
    else activeFilters.add(def.key);
    render();
  });

  qp.onDidAccept(async () => {
    const picked = qp.selectedItems[0];
    qp.hide();
    if (picked?.theme) await activatePickedTheme(picked.theme);
  });

  qp.onDidHide(() => qp.dispose());
  render();
  qp.show();
}

export function inspectCurrentPack(extensionPath: string): void {
  const { record, siblings } = getActiveThemeRecord();
  if (!record) return;
  openFilterableScorecard(extensionPath, `Extension Scorecard: ${record.extensionName}`, siblings, false);
}

export function showOverallScorecard(extensionPath: string): void {
  const all = getInstalledThemesInCurrentEditor();
  openFilterableScorecard(extensionPath, 'Overall Scorecard', all, true);
}
