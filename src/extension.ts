import * as vscode from 'vscode';
import {
  hideOrUninstallCurrent,
  inspectCurrentPack,
  logNote,
  showCurrentThemeBanner,
  showOverallScorecard,
} from './actions';
import { copyThemesterToSiblingEditors } from './editors';
import { rollTheme, showRollPicker } from './roller';
import { getActiveThemeRecord, scanAndSyncThemes } from './store';

let statusBarItem: vscode.StatusBarItem;
let suppressNextSwitchBanner = false;

function updateStatusBar(): void {
  const { record, siblings } = getActiveThemeRecord();
  if (!record) {
    statusBarItem.text = '🎲 Themester';
    return;
  }
  const activeSiblings = siblings.filter((s) => s.status === 'active').length;
  statusBarItem.text = `🎲 ${record.themeLabel} (👍${record.pros.length} 👎${record.cons.length})`;
  statusBarItem.tooltip = `Extension: ${record.extensionName} (${activeSiblings}/${siblings.length} active) • Click to open Themester palette`;
}

export function activate(context: vscode.ExtensionContext): void {
  scanAndSyncThemes();

  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 1000);
  statusBarItem.command = 'themester.rollPicker';
  context.subscriptions.push(statusBarItem);
  updateStatusBar();
  statusBarItem.show();

  const suppressBanner = () => {
    suppressNextSwitchBanner = true;
  };

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e: vscode.ConfigurationChangeEvent) => {
      if (e.affectsConfiguration('workbench.colorTheme')) {
        updateStatusBar();
        if (suppressNextSwitchBanner) {
          suppressNextSwitchBanner = false;
          return;
        }
        const showPopup = vscode.workspace
          .getConfiguration('themester')
          .get<boolean>('showPopupOnSwitch', true);
        if (showPopup) {
          void showCurrentThemeBanner((m) => rollTheme(m, suppressBanner));
        }
      }
    }),

    vscode.commands.registerCommand('themester.rollPicker', () => showRollPicker(suppressBanner)),
    vscode.commands.registerCommand('themester.rollTriage', () => rollTheme('triage', suppressBanner)),
    vscode.commands.registerCommand('themester.rollSafe', () => rollTheme('safe', suppressBanner)),
    vscode.commands.registerCommand('themester.rollDark', () => rollTheme('dark', suppressBanner)),
    vscode.commands.registerCommand('themester.rollLight', () => rollTheme('light', suppressBanner)),
    vscode.commands.registerCommand('themester.rollHighContrast', () => rollTheme('highContrast', suppressBanner)),
    vscode.commands.registerCommand('themester.rollNew', () => rollTheme('new', suppressBanner)),
    vscode.commands.registerCommand('themester.rollOld', () => rollTheme('old', suppressBanner)),
    vscode.commands.registerCommand('themester.rollUnreviewed', () => rollTheme('unreviewed', suppressBanner)),
    vscode.commands.registerCommand('themester.addPro', () => logNote('pro', updateStatusBar)),
    vscode.commands.registerCommand('themester.addCon', () => logNote('con', updateStatusBar)),
    vscode.commands.registerCommand('themester.hideOrUninstall', () =>
      hideOrUninstallCurrent(() => rollTheme('triage', suppressBanner))
    ),
    vscode.commands.registerCommand('themester.inspectPack', () => inspectCurrentPack(context.extensionPath)),
    vscode.commands.registerCommand('themester.overallScorecard', () => showOverallScorecard(context.extensionPath)),
    vscode.commands.registerCommand('themester.syncToOtherEditors', () => {
      const copied = copyThemesterToSiblingEditors(context.extensionPath);
      vscode.window.showInformationMessage(
        copied.length
          ? `Themester synced to: ${copied.join(', ')} (reload those windows to activate).`
          : 'No sibling editors found or Themester is already synced.'
      );
    })
  );
}

export function deactivate(): void {}
