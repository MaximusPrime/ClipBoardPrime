ClipBoardPrime 1.0.7 adds **Update and restart** for both Windows editions. Portable users can now see and open their data folder directly from **Settings → About**.

### Download for Windows 10 and 11 · x64

- [Windows installer](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.7/ClipBoardPrime.Setup.Recommended.1.0.7.exe) — recommended for most users.
- [Portable edition](https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.7/ClipBoardPrime.Portable.1.0.7.exe) — run from a writable folder.

**Coming from v1.0.6 or earlier?** Back up important data and exit ClipBoardPrime from the system tray. Download the same edition you already use. Run the installer or replace the portable EXE. This release requires one manual upgrade.

### How future updates work

1. Open **Settings → About** and check for a newer stable release. Daily notifications are optional and off by default.
2. Click **Update and restart**. You can cancel during download. The app checks the package size and SHA-256 against GitHub release metadata before closing.
3. The Windows helper starts the installer or replaces the portable EXE, then reopens ClipBoardPrime. Windows may ask for permission. If the update is blocked, use **View on GitHub** to download manually.

### Keep your Portable data

Your clipboard history, notes, images and settings are in the **data** folder next to the portable EXE. In-app updates preserve the folder and the EXE filename. Check **About** for the current version.

- **Manual update** — exit the app and replace only the EXE. Keep the existing `data` folder in place.
- **Switching to the installer or another Windows account** — export a password-protected `.cpbackup` first, then import it in the new app. Data does not move automatically.
- **Find your files** — select **Settings → About → Open data folder**.

Update controls, progress, error messages and portable storage guidance are available in English, Turkish, Brazilian Portuguese and Simplified Chinese.

### SHA-256

Both executables are unsigned. Windows SmartScreen may show a warning. Run `Get-FileHash .\ClipBoardPrime*.exe -Algorithm SHA256` in the download folder.

```text
76F1CB918F70243AE63A8FD5BC17C55B5D37C9B85647261EE4263B109A3B6CC0  ClipBoardPrime.Portable.1.0.7.exe
DEE8E6F1BA2C70CCC33973324EC58EF421249E4E0725A2A7CFE4F69676CC51B8  ClipBoardPrime.Setup.Recommended.1.0.7.exe
```

[All changes since v1.0.6](https://github.com/MaximusPrime/ClipBoardPrime/compare/v1.0.6...v1.0.7) · [Release checks](https://github.com/MaximusPrime/ClipBoardPrime/blob/v1.0.7/RELEASE_QA.md)
