ClipBoardPrime 1.0.6 brings update checks to Windows, remembers your window size more reliably, and lets you select matching clips across every page.

### Download for Windows 10 and 11 · x64

- [Windows installer](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.6/ClipBoardPrime.Setup.Recommended.1.0.6.exe) — recommended for most users.
- [Portable edition](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.6/ClipBoardPrime.Portable.1.0.6.exe) — run from a writable folder without installing.

**Upgrading from 1.0.5 or earlier?** Download this release manually. Back up important data and exit ClipBoardPrime from the system tray before upgrading. For the portable edition, keep the existing `data` folder beside the new executable.

### Check for updates

Open **Settings → About → Check for updates**. You can also enable daily checks while the app is running. They are off by default. Checks contact GitHub without sending clipboard or note contents. When a new version is available, follow the GitHub link to review and install it yourself.

### Manage clips and notes

- Click the trash button to select individual items or choose **Select All**. In clipboard history this includes every page matching your filters. **Pinned items are deleted if selected.** Review the count before confirming.
- New notes default to **General** even when another category is open.
- Switching panels and opening near the cursor preserve your saved window size and position more reliably.

### Reliability fixes

- Reaching the history limit no longer removes a newer image file when an older text entry expires.
- Background statistics and backup tasks no longer rebuild the search index during active searches.
- Incoming clips respect active filters. Older note search responses cannot overwrite newer results.
- Improved Turkish password-label detection and category assignment for imported notes.

### SHA-256

Both executables are unsigned. Windows SmartScreen may show a warning. Run `Get-FileHash .\ClipBoardPrime*.exe -Algorithm SHA256` in the download folder and compare the results.

```text
E4F52B4EF5A51A6992236A624286235AA15B33F20C100EDB52F8465FF968D362  ClipBoardPrime.Portable.1.0.6.exe
AD402D59B205FA269E6966B482797AE244F8279C0D2A1446CED8BE8043A7F60A  ClipBoardPrime.Setup.Recommended.1.0.6.exe
```

[All changes since v1.0.5](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.5...v1.0.6) · [Release checks](https://github.com/MaximusPrime/ClipBoardPrime/blob/v1.0.6/RELEASE_QA.md)
