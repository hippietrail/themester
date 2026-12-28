import * as vscode from 'vscode';
import { inspectCurrentPack, showOverallScorecard } from './scorecard';
import { getActiveThemeRecord, loadDB, saveDB } from './store';
import type { RollMode } from './types';

export { inspectCurrentPack, showOverallScorecard };

export async function showCurrentThemeBanner(
  onRollAgain: (mode: RollMode) => Promise<void>,
  lastMode: RollMode = 'triage'
): Promise<void> {
  const { record, siblings } = getActiveThemeRecord();
  if (!record) return;

  const extPros = siblings.reduce((sum, s) => sum + s.pros.length, 0);
  const extCons = siblings.reduce((sum, s) => sum + s.cons.length, 0);
  const activeCount = siblings.filter((s) => s.status === 'active').length;

  const notePreview = record.cons[0]
    ? `👎 "${record.cons[0]}"`
    : record.pros[0]
      ? `👍 "${record.pros[0]}"`
      : 'Unreviewed';

  const msg = `Themester: "${record.themeLabel}" (${record.extensionName}) • 👍${record.pros.length} 👎${record.cons.length} (${notePreview}) | Extension: ${activeCount}/${siblings.length} active (👍${extPros} 👎${extCons})`;

    const action = await vscode.window.showInformationMessage(
    msg,
    '🎲 Again',
    '👍 Note',
    '👎 Note',
    'More...'
    );

  if (action === '👍 Note') await logNote('pro');
  else if (action === '👎 Note') await logNote('con');
  else if (action === '🎲 Again') await onRollAgain(lastMode);
  else if (action === 'More...') await vscode.commands.executeCommand('themester.rollPicker');
}

export async function logNote(kind: 'pro' | 'con', onSaved?: () => void): Promise<void> {
  const { record } = getActiveThemeRecord();
  if (!record) return;

  const badge = kind === 'pro' ? '👍' : '👎';
  const text = await vscode.window.showInputBox({
    prompt: `Add a ${badge} note for "${record.themeLabel}" (${record.extensionName})`,
    placeHolder: kind === 'pro' ? 'What do you like about this theme?' : 'What is a downside of this theme?',
  });
  if (!text?.trim()) return;

  const db = loadDB();
  if (db.themes[record.key]) {
    if (kind === 'pro') db.themes[record.key].pros.push(text.trim());
    else db.themes[record.key].cons.push(text.trim());
    saveDB(db);
    onSaved?.();
    vscode.window.showInformationMessage(
      `Saved ${badge} note on "${record.themeLabel}" (${record.extensionName}): ${text.trim()}`
    );
  }
}

export async function hideOrUninstallCurrent(
  onAfterHide: () => Promise<void>
): Promise<void> {
  const { record, siblings } = getActiveThemeRecord();
  if (!record) return;

  const db = loadDB();
  db.themes[record.key].status = 'hidden';
  saveDB(db);

  const remainingActive = siblings.filter(
    (s) => s.key !== record.key && db.themes[s.key]?.status === 'active'
  );

  if (remainingActive.length === 0) {
    const choice = await vscode.window.showWarningMessage(
      `All ${siblings.length} theme(s) in "${record.extensionName}" are now hidden. Uninstall the extension?`,
      'Uninstall Extension',
      'Keep Hidden Only'
    );
    if (choice === 'Uninstall Extension') {
      await vscode.commands.executeCommand(
        'workbench.extensions.uninstallExtension',
        record.extensionId
      );
    }
  } else {
    vscode.window.showInformationMessage(
      `Hid "${record.themeLabel}" (${remainingActive.length} active sibling(s) left in "${record.extensionName}").`
    );
  }

  await onAfterHide();
}
