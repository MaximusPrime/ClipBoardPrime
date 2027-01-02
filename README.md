<div align="center">

  <img src="assets/logo.png" alt="ClipBoardPrime logo" width="112" height="112">

  # ClipBoardPrime

  **A fast, private, and keyboard-friendly clipboard manager for Windows.**

  Store clipboard history locally, find past content instantly, paste it into the active window, and turn frequently used items into organized notes.

  [![Version](https://img.shields.io/badge/version-1.0.12-6366f1?style=flat-square)](package.json)
  [![Electron](https://img.shields.io/badge/Electron-43-47848f?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
  [![Platform](https://img.shields.io/badge/platform-Windows-0078d4?style=flat-square&logo=windows&logoColor=white)](#system-requirements)
  [![Windows CI](https://github.com/MaximusPrime/ClipBoardPrime/actions/workflows/ci.yml/badge.svg)](https://github.com/MaximusPrime/ClipBoardPrime/actions/workflows/ci.yml)
  [![License](https://img.shields.io/badge/license-GPL--3.0-22c55e?style=flat-square)](LICENSE)

  [Download for Windows](https://github.com/MaximusPrime/ClipBoardPrime/releases/latest) · [Release notes](RELEASE_NOTES_v1.0.12.md) · [Features](#features) · [Security](#security-and-privacy) · [Installation](#installation) · [Development](#development) · [Contributing](CONTRIBUTING.md)

</div>

<p align="center">
  <img src="website/public/images/screenshots/history-compact.png" alt="ClipBoardPrime compact clipboard history with date, length and sensitivity filters" width="540">
</p>

## Overview

ClipBoardPrime runs quietly in the Windows system tray and records supported clipboard content in a local SQLite database. Open the window with the customizable global shortcut—`Ctrl + Shift + V` by default—then switch instantly between Clipboard and Notes without resizing your workspace. Search, preview, copy, edit, pin, favorite, or paste an earlier item directly into the previously active application.

The application is designed around three principles:

- **Local-first privacy:** clipboard data stays on the device unless the user explicitly exports a backup.
- **Fast interaction:** hover-to-focus cards, keyboard navigation, configurable Space actions, instant search, native Windows paste automation, and system-tray access.
- **Practical organization:** clipboard history, favorites, pinned items, notes, categories, and portable backups in one application.

## Features

### Clipboard history

- Turn off **Monitor clipboard** in the tray menu or **Settings → Advanced** to pause capture across restarts. Windows copy and paste still work. Resuming skips the current clipboard contents.
- Monitors text, rich HTML, URLs, email addresses, code snippets, and images.
- Detects duplicate entries and moves reused content to the top instead of creating unnecessary copies.
- Provides paginated history, live search, match highlighting, content filters, and date grouping.
- Keeps every card compact and opens full selectable content in a centered preview with one click.
- Choose whether pinned items and favorites survive automatic expiration in **Settings → Clipboard**.
- Stores copied images as local PNG files with preview support.
- Allows text-based entries to be edited and converted into notes.

### Delete clips or notes

1. Search or filter the list to narrow the results.
2. Click the trash button in the top bar. Choose individual cards or **Select All**.
3. **Select All** includes matches across every page. The confirmation shows the selection size and the number that will be deleted. **Keep pinned items** and **Keep favorites** start checked for each batch. Clear both to include an item that belongs to both groups.
4. Confirm deletion or cancel. Press **Esc** to leave selection mode.

> [!IMPORTANT]
> After a batch deletion, choose **Undo** within 10 seconds to restore the deleted clips or notes. Quitting the app or moving the database ends the undo window. Automatic expiration settings are independent of these checkboxes.

### Paste into the active window

- Paste text into the previously active Windows application using the native `SendInput` API.
- Use the primary **Paste** button, press `Enter`, or double-click a compatible clipboard item.
- Copy images back to the system clipboard with one click.
- Verifies that the remembered target still exists and is truly focused before sending `Ctrl + V`.
- Serializes rapid paste requests to prevent clipboard content from crossing between operations.

### Notes and categories

- Create notes manually or from clipboard items. New notes start in **General**, even when another category is open. Choose a different category in the editor before saving.
- Drag notes to reorder them separately in All, Pinned, Favorites and each category. Choose **Restore date order** beside the search field to put the most recently edited notes first in that view.
- Organize notes using color-coded categories and icons.
- Open notes and clipboard items in a resizable preview. Maximize the main window for more room or middle-click to close the preview.
- Converts rich clipboard content to readable plain text before saving it as a note.

### Personalization and system integration

- Dark, light, and system themes.
- Turkish, English, Simplified Chinese, and Brazilian Portuguese interfaces.
- Press **F1** or choose **User Guide** from the tray menu, Settings or below either list to search keyboard shortcuts and mouse actions. The guide reflects your current settings.
- Separate customizable global shortcuts for Clipboard and Notes.
- Optional launch at Windows startup.
- Adjustable clipboard polling interval and history limit.
- Installer and portable distribution modes.
- Configurable data location with integrity checks and rollback protection.
- Switch between **Compact** and **Wide** from the tray menu or **Settings → General**. Each mode remembers its own size and position across Clipboard and Notes.
- Choose **Next to mouse cursor** and a preferred mode to open near the pointer without overwriting your saved position.
- Search settings, customize card actions separately for Clipboard and Notes, and disable or reset shortcuts.
- Optionally request administrator privileges at launch. Windows may prompt for approval.
- Optional **Always on Top** mode plus persistent normal bounds and maximized window state.
- Native Windows edge, corner, maximize, and Snap Layout docking from the application title bar.

## Security and privacy

ClipBoardPrime does not require an account, cloud service, telemetry endpoint, or remote database.

| Protection | Implementation |
|---|---|
| Renderer isolation | Electron sandbox, context isolation, and disabled Node.js integration |
| IPC boundary | Explicitly allowlisted preload API and validated main-process inputs |
| Sensitive content | Optional detection, masking, and AES-256-GCM encryption of detected sensitive text |
| Encryption key | Protected using Electron `safeStorage`, backed by the operating-system account |
| Portable backups | Password-protected `.cpbackup` files using AES-256-GCM and scrypt key derivation |
| Database queries | Parameterized SQLite prepared statements |
| Local images | Restricted `local-file` protocol with normalized path-boundary validation |
| External links | Limited to `https:` and `mailto:` protocols |
| Import safety | Backup structure validation, duplicate detection, and category ID remapping |

Ordinary clipboard entries, notes, and image files are stored locally without application-level encryption. Sensitive-content detection includes common payment-card formats, API tokens, JWTs, password assignments, PEM private keys, and checksum-validated Turkish identity numbers. Detection reduces accidental exposure but should not be treated as a replacement for a dedicated password manager.

> [!IMPORTANT]
> Backup passwords cannot be recovered. Store the password safely; losing it means the encrypted backup cannot be opened.

### Legacy backups

The importer remains compatible with earlier JSON exports. New exports use the encrypted `.cpbackup` format by default.

## Screenshots

ClipBoardPrime 1.0.12 in English, using sample clipboard entries and notes.

<div align="center">
  <table>
    <tr>
      <td width="50%" align="center">
        <strong>Compact clipboard history</strong><br><br>
        <img src="website/public/images/screenshots/history-compact.png" alt="Compact clipboard history with filters and keyboard shortcuts">
      </td>
      <td width="50%" align="center">
        <strong>Organized notes</strong><br><br>
        <img src="website/public/images/screenshots/notes-workspace.png" alt="Notes workspace with categories and compact note cards">
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <strong>Guided first-run setup</strong><br><br>
        <img src="website/public/images/screenshots/welcome-guided.png" alt="ClipBoardPrime welcome screen describing core capabilities">
      </td>
      <td width="50%" align="center">
        <strong>Live personalization</strong><br><br>
        <img src="website/public/images/screenshots/live-preferences.png" alt="Onboarding preferences for language, theme, startup screen, and Windows startup">
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <strong>System tray menu</strong><br><br>
        <img src="website/public/images/screenshots/tray-menu.png" alt="Choose a theme, open the User Guide or pause capture">
      </td>
      <td width="50%" align="center">
        <strong>Compact and Wide modes</strong><br><br>
        <img src="website/public/images/screenshots/window-modes.png" alt="Choose a separate mode for opening beside the pointer">
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <strong>Clipboard monitoring</strong><br><br>
        <img src="website/public/images/screenshots/monitoring.png" alt="Pause history and check the status in the bottom bar">
      </td>
      <td width="50%" align="center">
        <strong>Clipboard retention</strong><br><br>
        <img src="website/public/images/screenshots/retention.png" alt="Protect pinned items and favorites from automatic expiry">
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <strong>Note card actions</strong><br><br>
        <img src="website/public/images/screenshots/note-actions.png" alt="Choose and reorder the actions on each note">
      </td>
      <td width="50%" align="center">
        <strong>Keyboard shortcuts</strong><br><br>
        <img src="website/public/images/screenshots/shortcuts.png" alt="Customize, disable or reset shortcuts">
      </td>
    </tr>
    <tr>
      <td colspan="2" align="center">
        <strong>User Guide</strong><br><br>
        <img src="website/public/images/screenshots/user-guide.png" alt="Keyboard shortcuts in the searchable User Guide" width="640">
      </td>
    </tr>
  </table>
</div>

## Keyboard and mouse controls

| Control | Action |
|---|---|
| `F1` | Open or close the searchable User Guide for the current workspace |
| `Ctrl + Shift + V` | Show or hide ClipBoardPrime; customizable in Settings |
| `Ctrl + Shift + N` | Show or hide Notes |
| `Ctrl + click` / `Shift + click` | Toggle a card or extend a selection |
| `Ctrl + A` in selection mode | Select all results matching the current filters |
| `Ctrl + 1` / `Ctrl + 2` | Switch directly to Clipboard / Notes |
| `Ctrl + Shift + M` | Toggle between Clipboard and Notes |
| `Ctrl + F` | Focus search in the active screen |
| `↑` / `↓` | Navigate clipboard or note cards |
| `Home` / `End` | Jump to the first or last card |
| `Enter` | Paste the selected text item into the active window |
| `Space` | Run the configured card action or close an open preview |
| `C` / `P` / `F` / `Delete` | Copy, pin, favorite, or delete the focused card |
| `N` (Clipboard) | Save the focused clipboard item as a note |
| `E` (Notes) | Edit the focused note |
| Double-click | Paste a compatible clipboard item |
| `Escape` | Close the active dialog or leave selection mode |

## Installation

Download the installer or portable executable from the project’s [GitHub Releases](https://github.com/MaximusPrime/ClipBoardPrime/releases) page.

| Distribution | Behavior |
|---|---|
| `ClipBoardPrime.Setup.Recommended.<version>.exe` | Recommended Windows installation with an optional install directory |
| `ClipBoardPrime.Portable.<version>.exe` | Keeps application data in the adjacent `data` directory |

The Windows executables are unsigned. Compare the downloaded file’s SHA-256 hash with the [release checksums](RELEASE_NOTES_v1.0.12.md#sha-256) before opening it.

### Updates

**Using 1.0.6 or earlier?** Download your edition from [GitHub Releases](https://github.com/MaximusPrime/ClipBoardPrime/releases/latest) and exit ClipBoardPrime from the system tray. Install this update manually once. Back up important data first.

From 1.0.7 onward, open **Settings → About** and check for updates. When a newer stable release is available, click **Update and restart**. The app downloads your current edition, checks its size and SHA-256 against GitHub release metadata, closes, and restarts. Windows may ask for permission. You can cancel during download. If verification fails, the package is discarded. Use the GitHub link if installation is blocked.

Automatic checks are off by default. Enabling them checks immediately, then on launch and daily while the app remains open. When a new version is available, a banner appears below the title bar. Select it to review the update or dismiss it for the current session. After a failed check, the app retries on the first half-hour timer tick at least 30 minutes later. Checking for updates contacts GitHub without sending clips or notes. Checking alone never starts installation. The integrity check relies on GitHub and the release publisher. The Windows executables are unsigned.

### Portable data and migration

- Start the portable EXE in a writable folder. **Settings → About → Open data folder** shows where your history, notes, images, and preferences live.
- In-app updates replace the EXE in place. The filename may still contain an older version. Check **About** for the installed version.
- When updating manually, exit from the tray and replace only the EXE. Keep the adjacent `data` folder intact.
- Installed and portable editions use separate folders. Before switching editions, computers or Windows accounts, export a password-protected `.cpbackup` file and import it in the new app. The local encryption key is tied to the Windows account.

### System requirements

- Windows 10 or Windows 11, 64-bit
- A standard user account; administrator rights are not required for normal operation

## Development

### Prerequisites

- Node.js 24.15 or a newer 24.x release (recommended)
- npm
- Windows x64 with the .NET Framework 4.x compiler for the update helper and release packaging

### Set up the project

```bash
git clone https://github.com/MaximusPrime/ClipBoardPrime.git
cd ClipBoardPrime
npm ci
npm run dev
```

`npm ci` automatically aligns native dependencies with the Electron version. If a native-module mismatch occurs after changing Electron versions, run:

```bash
npm run rebuild
```

### Available commands

| Command | Purpose |
|---|---|
| `npm start` | Start the packaged-style application |
| `npm run dev` | Start in development mode with DevTools |
| `npm run check` | Validate JavaScript syntax |
| `npm test` | Run automated tests using Electron’s Node runtime |
| `npm run test:e2e` | Exercise onboarding, themes, window recovery, and workspace switching in Electron |
| `npm run test:updater` | Verify Windows helper handoff with a local test executable for each edition |
| `npm run build` | Build Windows installer and portable packages |
| `npm run rebuild` | Rebuild native dependencies for Electron |

## Architecture

```text
main.js                 Electron lifecycle, tray, clipboard watcher, IPC
preload.js              Allowlisted renderer-to-main bridge
database/db.js          SQLite schema, migrations, CRUD, import/export
database/db-task-worker.js  Non-blocking backup and maintenance tasks
lib/backup-crypto.js    Password-protected backup encryption
src/
  index.html            Application shell and accessible dialogs
  js/                   Clipboard, notes, settings, i18n, and UI modules
  locales/              Turkish, English, Simplified Chinese, and Brazilian Portuguese resources
  styles/               Themes and application styling
test/                   Database and backup-encryption regression tests
```

The application uses Vanilla JavaScript, HTML, and CSS in the renderer, Electron for desktop integration, `better-sqlite3` for local persistence, and `koffi` for native Windows input APIs.

## Quality assurance

Before submitting changes or producing a release:

```bash
npm run check
npm test
npm run test:e2e
npm run test:updater
npm audit
npm run build
```

See [release verification](RELEASE_QA.md) for tested scenarios, package checks, and manual checks still outstanding.

## Data storage

- Installed builds use Electron’s Windows `userData` directory by default.
- Development mode uses a separate `clipboard-prime-app-dev` directory under `%AppData%`.
- Portable builds store data next to the executable in `data/`.
- Users of installed builds may move the database and image directory from Settings.

The application database, encryption-key wrapper, configuration, and image cache are user data and should not be committed to the repository.

## Contributing

Bug reports, feature proposals, documentation improvements, and code contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

When reporting an issue, include the application version, Windows version, reproduction steps, expected behavior, actual behavior, and relevant screenshots or logs. Never include real passwords, access tokens, private keys, or unredacted clipboard history.

## License

ClipBoardPrime is licensed under the [GNU General Public License v3.0](LICENSE).

## Author and support

| | |
|---|---|
| **Developer** | Maximus Prime |
| **Studio** | Maximus Prime Software |
| **Website** | [maximusprimesoftware.github.io](https://maximusprimesoftware.github.io/) |
| **Product page** | [ClipBoardPrime](https://maximusprimesoftware.github.io/projects/clipboardprime/) |
| **Studio email** | [maximusprimesoftware@gmail.com](mailto:maximusprimesoftware@gmail.com) |
| **GitHub** | [@MaximusPrime](https://github.com/MaximusPrime) |
| **Repository** | [MaximusPrime/ClipBoardPrime](https://github.com/MaximusPrime/ClipBoardPrime) |

---

<div align="center">
  <h3>Maximus Prime Software</h3>
  <a href="https://maximusprimesoftware.github.io/">
    <img src="assets/maximus-prime-software.png" alt="Maximus Prime Software brand logo" width="240">
  </a>
  <p>
    <strong>Designed and developed by Maximus Prime Software.</strong><br>
    <sub>Private by design. Built for productive Windows workflows.</sub><br>
    <a href="https://maximusprimesoftware.github.io/">maximusprimesoftware.github.io</a> ·
    <a href="https://github.com/MaximusPrime">@MaximusPrime</a>
  </p>
</div>
