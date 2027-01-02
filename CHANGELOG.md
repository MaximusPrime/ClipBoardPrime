# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.12](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.11...v1.0.12) - 2027-01-02

### Changed

- Restore date order independently in All Notes, Pinned, Favorites and each category. Editing a note preserves its pin.
- Fit date, length and sensitivity filters on one row and remove the source application filter.
- Preserve duplicate notes and distinct images with identical size labels during restore. Failed exports keep the previous backup. Undo respects category changes and date order.

- Refreshed the Windows downloads without changing the version. Automatic update checks now start on launch and show a dismissible in-app banner instead of a Windows notification.

- Removed duplicate item counts from the Clipboard and Notes tabs. The status bar shows the workspace total and the number of matches for a filter, search or category. List refreshes no longer request full database statistics.
- Reordered Notes actions to New Note, Categories and Delete. The User Guide now sits between Data and About in Settings.
- Moved theme selection and the User Guide from the title bar to the tray menu. Select Dark, Light or System directly.
- Enlarged the New Note plus icon and reduced the User Guide label size on both shortcut bars.

## [1.0.11](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.10...v1.0.11) - 2027-01-02

### Added

- **Find a shortcut or mouse action.** Press **F1**, click **?**, or choose **User Guide** below the list or in Settings. Search across Keyboard, Mouse, Clipboard and Notes. The guide shows your current shortcuts and disabled actions. Use the gear beside an action to change its setting.

### Changed

- **Read without losing your place.** Clipboard and Notes cards show up to two lines. Single-click a card to open the full preview without expanding the list. You can still double-click clipboard text to paste it. Both actions follow your preferences.
- **Control previews with the keyboard or mouse.** When Space is set to preview, press it to open a card and again to return to it. Holding the key no longer toggles the preview repeatedly. You can also press Esc, use the larger close target or middle-click. Turn middle-click off separately in Clipboard and Notes settings.
- **Read at your preferred size.** Clipboard previews follow the interface text size, including code. Maximize the main window for a larger preview or drag the bottom-right corner to resize it.

## [1.0.10](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.9...v1.0.10) - 2027-01-01

### Changed

- **Review bulk deletions** in Clipboard and Notes. Select All covers every page matching the current filters. The dialog shows how many items are selected and updates the delete button as you change the protection options.
- **Keep pinned items and favorites** by default. Each bulk deletion starts with both options checked. An item in both groups stays protected until you clear both boxes. Automatic expiration settings are unchanged.
- **Undo for 10 seconds** after a bulk deletion, including images. Use the countdown button before it expires. Quitting the app or moving the database ends the undo window.
- **Windows messages** now use the same English, Turkish, Brazilian Portuguese and Simplified Chinese translations as the app. Startup errors can use the Windows language before settings are available.

## [1.0.9](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.8...v1.0.9) - 2027-01-01

### Changed

- **Pause clipboard monitoring** from the tray menu or Advanced settings. The pause survives restarts. An orange indicator shows when capture is off. Resume starts with the next copy.
- **Compact and Wide** remember separate sizes and positions. Choose either mode in General settings or the tray menu. Opening next to the pointer keeps your saved position.
- **Search settings** and configure Clipboard and Notes separately. Choose how to return from the tray, reorder note actions, protect pinned items and favorites from automatic expiry, and disable or reset shortcuts.
- **Large previews** open at a consistent size even for short items. Expand to full screen, edit clipboard text or write in a roomier note editor. Pressing **E** to edit a note leaves its title intact.
- **Administrator mode** can be requested on every launch with Windows consent. The restart action disappears when already elevated.

## [1.0.8](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.7...v1.0.8) - 2026-12-31

### Changed

- **Delete All** works in Clipboard and Notes without first selecting every item. The confirmation shows the number of matching items across all pages. Pinned items in the current view are included.
- **Save as Note** preserves list numbering, bullets, paragraph breaks, table columns and code indentation when the source provides structured HTML.
- **Drag notes in All** to set an order independent of category order. The order is saved and included in backups.
- **Windows clipboard monitoring** responds to change notifications and skips repeated reads of unchanged content. Copying the same text again after deleting it can now add it back to history.
- The selection controls use softer theme colors, and the update card is centered in **Settings → About**.

## [1.0.7](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.6...v1.0.7) - 2026-12-28

### Added

- **Update and restart** for installed and portable Windows editions, with progress, cancellation, and package size and SHA-256 checks.
- Portable data path and an **Open data folder** action in Settings → About.
- Update instructions in all four interface languages, including what to keep during a manual portable upgrade.

### Upgrade note

Users on 1.0.6 or earlier need one manual upgrade. In-app installation becomes available for subsequent releases.

## [1.0.6](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.5...v1.0.6) - 2026-12-28

### Added

- Manual update checks in Settings → About and optional daily notifications for stable GitHub releases.
- An interactive website preview with searchable sample clips and notes, plus keyboard-accessible screenshot dialogs.

### Changed

- Clipboard and Notes now use one trash button to open selection mode. Select All covers every filtered page. The confirmation warns that pinned selections are included.
- New notes start in General regardless of the active filter or category order.

### Fixed

- Restored window size after hiding and reopening, including repeated placement near the cursor on Windows.
- Kept newer image files intact when the history limit removes older text entries.
- Prevented background statistics and backup tasks from rebuilding the search index during active searches.
- Applied current filters to incoming clipboard entries and ignored outdated note search responses.
- Recognized Turkish password labels and assigned a fallback category to imported notes without a matching category.

## [1.0.5] - 2026-12-25

### Added

- Multi-selection and confirmed batch deletion across clipboard history and notes, with Ctrl-click, Shift-click and keyboard shortcuts.
- A seven-action note context menu and localized selection controls in all four supported languages.

### Fixed

- Removed hidden cards from selections and prevented duplicate clipboard cards when loading additional pages.
- Deferred clipboard image cleanup until the database transaction commits.

### Maintenance

- Updated Electron to 43.10.1, better-sqlite3 to 13.2.0, Koffi to 3.5.1, and electron-builder to 26.18.0.
- Updated the website and added automated coverage for selection, deletion, and translations.

## [1.0.4] - 2026-07-28

### Highlights

- **Verified-target native paste:** ClipBoardPrime now confirms that the remembered Windows target still exists and truly owns focus before sending any keyboard input. Rapid paste requests are serialized to prevent clipboard contents from crossing between operations.
- **Fail-safe paste behavior:** Removed the shell-based `mshta/SendKeys` fallback. If native input or target focus cannot be verified, paste is safely cancelled, the application is restored when needed, and the user receives a visible error.
- **Always on Top:** Added a persistent toggle under General settings to keep ClipBoardPrime above other windows when desired.
- **Complete window memory:** Normal bounds, monitor-safe position, and maximized state are now restored reliably. Final bounds are flushed on exit, while cursor-adjacent opening no longer overwrites the user's remembered position.
- **Native Windows Snap:** The title bar now exposes a reliable drag surface while the native resize frame explicitly preserves edge, corner, maximize, and Snap Layout docking.
- **Clearer settings organization:** Everyday interaction preferences now live under General > Interaction, while advanced controls are grouped into Security and Privileges, History and Retention, and Clipboard Engine.

### Quality assurance

- Expanded the automated regression suite from 60 to **65 passing tests**.
- Extended the real Electron E2E workflow to verify bounds persistence, cursor-position isolation, maximized-state persistence, off-screen recovery, workspace switching, and renderer reload.
- Verified JavaScript syntax, all localization contracts, Win32/Koffi window-handle behavior, and clean patch integrity.
- Updated application, documentation, website copy, download links, and release metadata for `v1.0.4`.

## [1.0.3] - 2026-07-26

### Highlights

- **Brazilian Portuguese completed:** Integrated the community `pt-BR` translation across settings, onboarding, clipboard actions, system tray menus, documentation, and localization contract tests.
- **Reliable language persistence:** The interface now changes language only after the preference is saved successfully; failed saves restore the previous selection instead of creating a temporary inconsistent state.
- **Predictable localization fallback:** Missing translations now fall back exclusively to English, preventing mixed-language interfaces.
- **Security maintenance:** Updated Electron to 43.2.0 and Koffi to 3.1.2, patched the complete desktop and website dependency trees, and verified both with zero known npm vulnerabilities.
- **Website platform upgrade:** Migrated the project website from Astro 5/Tailwind 3 to Astro 7/Tailwind 4, replaced inline lightbox handlers with safe event listeners, and made CI installs reproducible with `npm ci`.

### Quality and release engineering

- Expanded the automated suite from 58 to 60 tests with regressions for localization fallback and failed language persistence.
- Verified JavaScript syntax, all 60 automated tests, the isolated Electron E2E workflow, Astro diagnostics, desktop packaging, and website production builds.
- Standardized Windows artifacts as `ClipBoardPrime.Setup.Recommended.1.0.3.exe` and `ClipBoardPrime.Portable.1.0.3.exe`.
- Removed obsolete development patch files and generated Astro cache files from source control.

## [1.0.2] - 2026-07-24

### Highlights

- **Tray Balloon Notification Localization (Issue #1)**: Fixed hardcoded notification text when minimizing to tray for the first time. Added dynamic i18n support across Turkish, English, and Chinese locale files.
- **Note Editor Maximize Mode**: Added full-screen expand button to the note editor modal for large text editing with flexible vertical layout.
- **Batch Item Selection & Deletion**: Added multi-select mode with checkboxes, range selection (Shift+Click), select all (Ctrl+A), and atomic batch deletion from SQLite database and disk storage.
- **Date Grouping Fixes**: Resolved SQLite local datetime string parsing and prevented duplicate group headers during infinite scroll loading.

---

## [1.0.1] - 2026-07-17

### Highlights

- **New Compact Workspace:** Removed dual/wide panel mode. Clipboard and Notes now share a unified, user-resizable window size and switch instantly via top navigation controls.
- **Faster Content Preview:** Clipboard and note cards are displayed as concise, readable summaries. Press `Space` or click **View More** to open a centered, full selectable text/image preview.
- **Keyboard-Driven Focus:** Hovering over cards automatically focuses them; `Space`, arrow keys, `Home`, `End`, and quick card action hotkeys function immediately without extra clicks.
- **Redesigned First-Run Setup:** Added a 3-step onboarding flow with live preview for selecting language, dark/light/system theme, launch screen preference, window position, and Windows startup behavior.

### Added

- Keyboard hotkeys `Ctrl+1`, `Ctrl+2`, and `Ctrl+Shift+M` for direct switching between Clipboard and Notes workspaces.
- Hotkey `Ctrl+F` to focus search in active screen; `Home` and `End` support for navigating card lists.
- Card action hotkeys: `C`, `P`, `F`, `N`, `Delete` on clipboard cards; `C`, `E`, `P`, `F`, `Delete` on note cards.
- Shared, persistent window size and position memory for Clipboard and Notes; added a reset option in Settings to restore default compact dimensions.
- Monitor boundary safety recovery logic that pulls the window back into the active viewport if moved off-screen.
- Startup filter preferences for Clipboard, Notes category groups, and initial workspace selection.
- Customization toggles to show/hide and reorder clipboard card action buttons.
- Retention rules by content type, automatic deletion protection for favorites, and advanced content filters.
- Password-protected encrypted `.cpbackup` exports, legacy JSON import detection, and secure onboarding data import.
- Comprehensive English, Turkish, and Simplified Chinese localized descriptions in Settings and Setup.

### Changed

- Compacted Clipboard and Note card heights for higher information density and improved readability.
- Replaced lengthy note accordions with centered detail preview modals; updated toggle arrows with subtle smooth animations.
- Shifted dark theme to a deeper obsidian tone; enhanced light theme contrast for panels, cards, inputs, hover states, borders, and content type badges.
- Streamlined Settings workspace to fit compact layout; clarified explanations for data storage location, window behavior, quick preview, and hotkeys.
- Updated backup documentation to match true application behavior: new exports create encrypted `.cpbackup` files, and imports merge missing records without overwriting local data.
- Removed outdated "zero footprint" claim from portable data description to reflect actual local storage behavior.
- Upgraded runtime to Electron `43.1.1`, `better-sqlite3 12.11.1`, and compatible packaging toolchain.

### Fixed

- Resolved window size creep issue where toggling between Clipboard and Notes caused incremental height growth.
- Fixed window boundary snapping flickering during dragging when interacting with Windows Snap boundaries.
- Corrected centered alignment for clipboard quick preview modal inside compact viewport.
- Prevented premature window closure when selecting or highlighting text inside quick preview modal.
- Fixed focus ring rendering delay when switching back to Clipboard view.
- Resolved text overflow for long database path strings on Settings > Data panel.
- Fixed inconsistent focus state on hidden panels when toggling views via keyboard hotkeys.
- Prevented loss of customized global shortcut on invalid save; added validation, rollback, and reserved Windows shortcut protection.
- Fixed race condition causing window blur to hide the application into system tray while modal dialogs were open.
- Fixed missing application state initialization during renderer reload.

### Security and Data Integrity

- Encrypted sensitive clipboard contents with AES-256-GCM; duplicate detection uses HMAC hashes without exposing raw content.
- Reinforced Electron sandbox isolation, context isolation, strict IPC input validation, external URL restrictions, and default permission denials.
- Offloaded backup file creation and maintenance tasks to non-blocking database background workers.
- Enforced strict path boundary validation and content-type verification for local image protocols.
- Audited production and development dependencies: **0 vulnerabilities** via `npm audit`.

### Quality Assurance

- Expanded automated test coverage to **54 regression tests**.
- Integrated real Electron E2E test suite verifying onboarding, live theme switching, modal shielding, workspace switching, shared window bounds, off-screen recovery, and renderer reloads.
- Verified Windows Setup installer and Portable executable using native SQLite smoke tests inside final production builds.
- Stripped unnecessary native build artifacts from release packages to minimize distribution size and attack surface.

---

## [1.0.0] - 2026-06-13

### Added — Clipboard History

- **Real-Time Clipboard Monitoring:** `setInterval` polling system (default 500ms, adjustable from 200ms to 5000ms). Evaluates `availableFormats`, text, HTML, and image hashes to capture genuine content changes.
- **Automatic Content Type Classification:**
  - `text` — Plain text
  - `url` — Links starting with http/https/www
  - `email` — RFC-valid email address format
  - `code` — Advanced regex engine detecting JSON, HTML, CSS, SQL, JS/TS, Python, Go, Rust, PHP, and 15+ language patterns
  - `html` — Rich text; saved with both HTML and plain text representations
  - `image` — Screenshots and copied images saved as local PNGs (`clip_<timestamp>_<hex>.png`); duplicate images prevented via MD5 hash check
- **Smart Duplicate Management:** Re-copied content moves existing entry to the top of the history list instead of creating duplicate records.
- **Infinite Scrolling:** Paginated history list loading 50 items per page; triggers automatic fetch when within 50px of bottom threshold.
- **Flicker-Free Skeleton Loading:** Smooth skeleton placeholders during initial load with DOM updates via `replaceChildren()`.
- **Date Grouping:** Chronological grouping under Today, Yesterday, This Week, Last Week, and Month headers.
- **Content Filter System:** Tabs for All, Text, URL, Email, Code, Image, Pinned, and Favorites.
- **Live Search:** Instant fuzzy search while typing; matching query text highlighted with amber `<mark>` tags.
- **Pin & Favorite Items:** Mark entries with `is_pinned` or `is_favorite`. Pinned items are preserved when clearing general history.
- **Active Window Paste Automation:** `Enter` key or Paste button hides application window and injects `Ctrl+V` into target window using native Win32 `SendInput` API.
- **Convert to Note:** One-click conversion from clipboard card to permanent Note workspace item.
- **Image Preview Modal:** Compact image thumbnail previews on cards; click to expand full-sized preview dialog.

### Added — Sensitive Data Shielding

- **Automatic Masking (`is_sensitive = 1`):**
  - Credit and debit card numbers (Visa, MasterCard, Amex, Troy, 13–19 digits)
  - API keys for GitHub (`ghp_`, `github_pat_`), Google (`AIzaSy`), Slack (`xox*`), SendGrid (`SG.`)
  - JWT Tokens (`eyJ...` format)
  - Turkish Identity Numbers (TCKN) with checksum validation
