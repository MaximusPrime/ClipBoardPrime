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
d694207b0cc6ba69ee61fb8797fe8bfc77c543a604a515a3bfde62bb6783a384  ClipBoardPrime.Portable.1.0.5.exe
a61a1aa6ed8aa9b7672339e2f4455fd7ddeea6d6dbd90b39064c36cfe8bcb3b8  ClipBoardPrime.Setup.Recommended.1.0.5.exe
```
