### Refreshed Windows downloads · v1.0.12

- **Keep the window on screen** automatically. Drag freely across monitors, and when you release, any part past the screen edge or behind the taskbar settles back inside the work area. Resizing respects screen edges, and display or scale changes refit the window while keeping Compact and Wide positions separate.
- **Restore date order** after dragging notes. All Notes, Pinned, Favorites and each category remember separate orders. Resetting one puts the most recently edited note first and leaves other views alone. Editing a pinned note keeps it pinned.
- **Filter the clipboard** by date, length and sensitivity on one row. The source app filter has been removed.
- **Back up and restore** distinct images with the same size label and identical copies of notes. If an image is missing, backup or restore stops with an error so you can check the data. A failed export preserves the previous backup.
- **Undo a bulk deletion** without losing images to background cleanup. If a category has since been deleted, restored notes go to the default category.

With automatic checks enabled, ClipBoardPrime checks for updates as soon as it starts. A banner below the title bar replaces the Windows update notification. Select the banner to review the update or dismiss it for this session.

The Clipboard and Notes tabs now show just their icons and names. The status bar shows the total and, when you filter or search, the number of matching items across all pages. Refreshing a list no longer runs a full statistics scan. Notes actions run from New Note to Categories to Delete. In Settings, the User Guide is now between Data and About.

**Already running v1.0.12?** The version number is unchanged, so the updater will not offer this refresh. To get these changes, exit ClipBoardPrime from the tray and download your edition below. For Portable, replace only the EXE and keep the data folder.

[Source for the refreshed Windows builds](https://github.com/MaximusPrime/ClipBoardPrime/tree/0832a541f150cfa6c6cd352f735ad5c60649b9a9) · The original tag and automatic source archives still refer to the first build.

### New in v1.0.12

- **Choose a theme from the tray.** Right-click the ClipBoardPrime icon and select Dark, Light or System. Your choice takes effect immediately and is saved in Settings.
- **Open the User Guide from the same menu.** You can also press F1, use the shortcut bar below either list or open the guide in Settings.
- **A simpler title bar.** The theme and help buttons have moved to the tray. The New Note plus icon is larger, and the User Guide label on the shortcut bar is slightly smaller. The bar stays on by default for new users.

![Tray menu with theme choices and User Guide](https://raw.githubusercontent.com/MaximusPrime/ClipBoardPrime/v1.0.12/website/public/images/screenshots/tray-menu.png)

### Also included from v1.0.11

- **Find a shortcut or mouse action.** Press **F1** to search across Keyboard, Mouse, Clipboard and Notes. The guide shows your current shortcuts and disabled actions. Use the gear beside an action to change its setting.
- **Read without losing your place.** Clipboard and Notes cards show up to two lines. Single-click a card to open the full preview without expanding the list. You can still double-click clipboard text to paste it. Both actions follow your preferences.
- **Control previews with the keyboard or mouse.** When Space is set to preview, press it to open a card and again to return to it. Holding the key no longer toggles the preview repeatedly. You can also press Esc, use the larger close target or middle-click. Turn middle-click off separately in Clipboard and Notes settings.
- **Read at your preferred size.** Clipboard previews follow the interface text size, including code. Maximize the main window for a larger preview or drag the bottom-right corner to resize it.

<img src="https://raw.githubusercontent.com/MaximusPrime/ClipBoardPrime/v1.0.12/website/public/images/screenshots/user-guide.png" alt="User Guide in Settings" width="540" />

### Also included from v1.0.10

- **Review bulk deletions** in Clipboard and Notes. Select All covers every page matching the current filters. The dialog shows how many items are selected and updates the delete button as you change the protection options.
- **Keep pinned items and favorites** by default. Each bulk deletion starts with both options checked. An item in both groups stays protected until you clear both boxes. Automatic expiration settings are unchanged.
- **Undo for 10 seconds** after a bulk deletion, including images. Use the countdown button before it expires. Quitting the app or moving the database ends the undo window.
- **Windows messages** now use the same English, Turkish, Brazilian Portuguese and Simplified Chinese translations as the app. Startup errors can use the Windows language before settings are available.

### Also included from v1.0.9

- **Pause clipboard monitoring** from the tray menu or Advanced settings. The pause survives restarts. An orange indicator shows when capture is off. Resume starts with the next copy.
- **Compact and Wide** remember separate sizes and positions. Choose either mode in General settings or the tray menu. Opening next to the pointer keeps your saved position.
- **Search settings** and configure Clipboard and Notes separately. Choose how to return from the tray, reorder note actions, protect pinned items and favorites from automatic expiry, and disable or reset shortcuts.
- **Large previews** open at a consistent size even for short items. Edit clipboard text or write in a roomier note editor. Pressing **E** to edit a note leaves its title intact.
- **Administrator mode** can be requested on every launch with Windows consent. The restart action disappears when already elevated.

<details>
<summary>View five settings screenshots</summary>

<img src="https://raw.githubusercontent.com/MaximusPrime/ClipBoardPrime/v1.0.12/website/public/images/screenshots/window-modes.png" alt="Compact and Wide modes" width="540" />

<img src="https://raw.githubusercontent.com/MaximusPrime/ClipBoardPrime/v1.0.12/website/public/images/screenshots/monitoring.png" alt="Clipboard monitoring" width="540" />

<img src="https://raw.githubusercontent.com/MaximusPrime/ClipBoardPrime/v1.0.12/website/public/images/screenshots/retention.png" alt="Clipboard retention" width="540" />

<img src="https://raw.githubusercontent.com/MaximusPrime/ClipBoardPrime/v1.0.12/website/public/images/screenshots/note-actions.png" alt="Note card actions" width="540" />

<img src="https://raw.githubusercontent.com/MaximusPrime/ClipBoardPrime/v1.0.12/website/public/images/screenshots/shortcuts.png" alt="Keyboard shortcuts" width="540" />

</details>

### Update or download for Windows 10 and 11 · x64

**Using v1.0.7 through v1.0.11?** Open **Settings → About**, check for updates and choose **Update and restart**. The app selects your edition automatically.

- [Windows installer](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.12/ClipBoardPrime.Setup.Recommended.1.0.12.exe)
- [Portable edition](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.12/ClipBoardPrime.Portable.1.0.12.exe)

For v1.0.6 or earlier, back up your data and exit from the system tray before updating manually. Use the same edition. For Portable, replace only the executable and keep the existing `data` folder beside it.

### SHA-256

Both Windows packages are unsigned. Windows SmartScreen may display a warning.

```text
89C496A26A97D4F65BEEF6CF449FB8614C0D39E0A3F0B4A377F5F641B0FBAECD  ClipBoardPrime.Portable.1.0.12.exe
22E72FABB6D50278414698552F01EEB0EBF36AA1501D22B83016AFB3CBACE535  ClipBoardPrime.Setup.Recommended.1.0.12.exe
```

[All changes since v1.0.9](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.9...0832a541f150cfa6c6cd352f735ad5c60649b9a9)
