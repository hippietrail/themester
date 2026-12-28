![Themester — Random Theme Switcher & Rater](images/banner.jpg)

**Random theme switcher, 👍/👎 rater, and multi-theme extension auditor** for **VS Code** and compatible editors (**Cursor**, **Devin**, **Antigravity**, and **RSCode**).

---

## Features

### 🎲 8 Random Roll Modes
Click the `🎲` status bar item (and press `Enter` for an immediate **🎲 Any** triage roll) or run any mode directly from the Command Palette:

| Mode | Command | Description |
| :--- | :--- | :--- |
| **🎲 Any** | `Themester: Random Triage` | Picks any active (non-hidden) theme—ideal for auditing and weeding out bad themes. |
| **👍 Safe** | `Themester: Random Safe` | Picks only from vetted themes with **≥ 1 👍** and **0 👎**. |
| **☾ Dark** | `Themester: Random Dark Theme` | Picks from active dark (`vs-dark`) themes. |
| **☼ Light** | `Themester: Random Light Theme` | Picks from active light (`vs`) themes. |
| **◐ High Contrast** | `Themester: Random High Contrast Theme` | Picks from active high-contrast (`hc-black` / `hc-light`) themes. |
| **New** | `Themester: Random New Theme` | Picks from the newest 25% of installed themes. |
| **Old** | `Themester: Random Old Theme` | Picks from the oldest 25% of installed themes. |
| **Unreviewed** | `Themester: Random Unreviewed Theme` | Picks from themes with **0 👍** and **0 👎** notes logged yet. |

### 👍 / 👎 Theme Rating & Extension Auditing
* **Automatic Switch Banner:** Whenever you switch themes (randomly or manually), Themester shows your existing 👍/👎 notes for that theme alongside a rollup of all sibling themes in its parent extension—with one-click **`🎲 Again`**, **`👍 Note`**, **`👎 Note`**, and **`More...`** actions.
* **Per-Theme Hiding & Auto-Uninstall:** Hide individual themes you dislike inside multi-theme extensions without losing the rest of the pack. Once every theme in an extension is hidden, Themester offers to uninstall the parent extension automatically.
* **Filterable Extension & Overall Scorecards:** View notes across the current extension or your entire theme library, combine top-right filter toggles (**☾** Dark, **☼** Light, **◐** High Contrast, **👍** Upvoted, **👎** Downvoted, and **Slashed Eye** Hidden), jump from the Extension Scorecard to the Overall Scorecard, and click any theme row to switch to or unhide it.

### 🔄 Cross-Editor Sync
* **Shared Review Database:** All ratings, notes, timestamps, and hidden states are stored in `~/.themester/reviews.json`, so your reviews follow you across **VS Code**, **Cursor**, **Devin**, **Antigravity**, **RSCode**, and **Windsurf**.
* **Sibling Editor Installation:** Run **`Themester: Install Themester into Sibling Editors`** to automatically install the packaged `.vsix` into editors with standard CLI support (**VS Code**, **Cursor**, **Devin**, **Windsurf**). For **Antigravity** and **RSCode**, install the packaged `.vsix` directly via **`Extensions: Install from VSIX...`** in each editor.

---

## Configuration

| Setting | Default | Description |
| :--- | :--- | :--- |
| `themester.showPopupOnSwitch` | `true` | Show the review summary and quick-action banner whenever `workbench.colorTheme` changes. |
| `themester.syncThemeAcrossEditors` | `false` | Automatically write the chosen `workbench.colorTheme` to sibling editors' `settings.json`. |

---

## Building & Packaging

```bash
npm install
npm run compile
npx @vscode/vsce package
```
