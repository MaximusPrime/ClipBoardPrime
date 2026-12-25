ClipBoardPrime 1.0.5 brings the same selection tools to clipboard history and notes. You can now clean up several entries at once or right-click a note to act on it directly.

### Select and delete together

- Choose **Select** or **Ctrl + click** a card to start. Use **Shift + click** to extend the selection across a range.
- In selection mode, **Ctrl + A** selects the currently loaded cards. Use **Delete** to review the count and confirm, or **Esc** to leave selection mode.
- Filtering removes hidden cards from the selection. Scrolling through clipboard history no longer repeats the previous page.
- Selected notes are deleted in a single database transaction. Clipboard image files are removed only after the database commits the deletion.

### Right-click a note

Open details, copy, edit, pin, add to favorites, select, or delete a note. Use the arrow keys to move through the menu and **Esc** to dismiss it.

### Reliability and languages

- Updated the Windows runtime to Electron 43.10.1, better-sqlite3 to 13.2.0, and Koffi to 3.5.1.
- Updated selection and confirmation text in English, Turkish, Brazilian Portuguese, and Simplified Chinese.
- Verified 67 automated tests and the Electron end-to-end scenarios, including cancellation, filtered selections, and editing the intended note.

### Windows x64 downloads

- [Installer](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.5/ClipBoardPrime.Setup.Recommended.1.0.5.exe) — recommended for most users.
- [Portable](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.5/ClipBoardPrime.Portable.1.0.5.exe) — run without installing.

Both executables are unsigned. Windows SmartScreen may prompt you before opening them. You can compare the SHA-256 values below with the output of `Get-FileHash` in PowerShell.

[Full changelog](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.4...v1.0.5)

### SHA-256

```text
8640de4e3be0ca9c0e58378d3b0f67fd65b026ea4472e8ea4a8f564f4bdad86b  ClipBoardPrime.Portable.1.0.5.exe
6d7cf71e5fb683547c51ec85ccb4c41cc14b0f317bb9e4365e191eed948ba734  ClipBoardPrime.Setup.Recommended.1.0.5.exe
```
