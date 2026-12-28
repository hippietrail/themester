import * as vscode from 'vscode';
import { showCurrentThemeBanner } from './actions';
import { syncColorThemeAcrossEditors } from './editors';
import { getInstalledThemesInCurrentEditor } from './store';
import type { RollMode, ThemeRecord } from './types';

function matchesMode(t: ThemeRecord, mode: RollMode): boolean {
  if (mode === 'safe') return t.pros.length >= 1 && t.cons.length === 0;
  if (mode === 'dark') return t.uiTheme === 'vs-dark';
  if (mode === 'light') return t.uiTheme === 'vs';
  if (mode === 'highContrast') return t.uiTheme === 'hc-black' || t.uiTheme === 'hc-light';
  if (mode === 'unreviewed') return t.pros.length === 0 && t.cons.length === 0;
  return true;
}

export async function showRollPicker(onBeforeSwitch?: () => void): Promise<void> {
  type PaletteItem = vscode.QuickPickItem & { run?: () => Promise<void> };
  const roll = (m: RollMode) => () => rollTheme(m, onBeforeSwitch);
  const cmd = (id: string) => async () => {
    await vscode.commands.executeCommand(id);
  };

  const items: PaletteItem[] = [
    { label: '🎲 Any', run: roll('triage') },
    { label: '👍 Safe', run: roll('safe') },
    { label: '☾ Dark', run: roll('dark') },
    { label: '☼ Light', run: roll('light') },
    { label: '◐ High Contrast', run: roll('highContrast') },
    { label: 'New', run: roll('new') },
    { label: 'Old', run: roll('old') },
    { label: 'Unreviewed', run: roll('unreviewed') },
    { label: '', kind: vscode.QuickPickItemKind.Separator },
    { label: '👍 Add Note', run: cmd('themester.addPro') },
    { label: '👎 Add Note', run: cmd('themester.addCon') },
    { label: 'Extension Scorecard', run: cmd('themester.inspectPack') },
    { label: 'Overall Scorecard', run: cmd('themester.overallScorecard') },
    { label: 'Hide / Uninstall', run: cmd('themester.hideOrUninstall') },
    { label: 'Sync to Sibling Editors', run: cmd('themester.syncToOtherEditors') },
  ];

  const picked = await vscode.window.showQuickPick(items, {
    placeHolder: 'Themester — Press Enter for 🎲 Any, or pick a mode / action',
  });
  if (picked?.run) await picked.run();
}

export async function rollTheme(
  mode: RollMode,
  onBeforeSwitch?: () => void
): Promise<void> {
  const activeSetting = vscode.workspace.getConfiguration('workbench').get<string>('colorTheme');
  const allActive = getInstalledThemesInCurrentEditor().filter((t) => t.status === 'active');

  let matching = allActive.filter((t) => matchesMode(t, mode));
  if (mode === 'new') {
    matching.sort((a, b) => b.firstSeenAt - a.firstSeenAt);
    matching = matching.slice(0, Math.max(1, Math.ceil(matching.length * 0.25)));
  } else if (mode === 'old') {
    matching.sort((a, b) => a.firstSeenAt - b.firstSeenAt);
    matching = matching.slice(0, Math.max(1, Math.ceil(matching.length * 0.25)));
  }

  const isCurrent = (t: ThemeRecord) =>
    t.themeLabel === activeSetting || (t.themeId && t.themeId === activeSetting);

  const candidates = matching.filter((t) => !isCurrent(t));

  if (candidates.length === 0) {
    if (matching.length === 1 && isCurrent(matching[0])) {
      vscode.window.showInformationMessage(
        `Themester: "${matching[0].themeLabel}" (${matching[0].extensionName}) is your only matching theme for "${mode}" mode.`
      );
    } else {
      vscode.window.showWarningMessage(`Themester: No active themes match "${mode}" mode yet.`);
    }
    return;
  }

  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const settingValue = chosen.themeId || chosen.themeLabel;
  onBeforeSwitch?.();

  await vscode.workspace
    .getConfiguration('workbench')
    .update('colorTheme', settingValue, vscode.ConfigurationTarget.Global);

  if (vscode.workspace.getConfiguration('themester').get<boolean>('syncThemeAcrossEditors', false)) {
    syncColorThemeAcrossEditors(settingValue);
  }

  await showCurrentThemeBanner((m) => rollTheme(m, onBeforeSwitch), mode);
}
