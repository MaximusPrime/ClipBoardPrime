# ClipBoardPrime 1.0.12 release verification

Windows x64 · 2027-01-02

- 107 tests passed. Syntax checks passed for 25 JavaScript files.
- Verified independent note ordering, legacy migration, backup rollback, duplicate preservation and undo after category deletion. The latest Electron run passed at desktop scale, including the three clipboard filters and date order reset.
- Isolated Electron tests covered tray theme selection, persistence, Settings synchronization and opening the User Guide from a hidden window. The refreshed build also passed checks for opening and dismissing the in-app update banner and disabling notifications. The guide also passed compact and wide checks in four languages.
- Filter tests covered pinned and favorite counts, zero results, clearing a search, 55 matches on a 50-item page and bulk deletion. The full Electron run passed at 100% scale. Earlier runs encountered intermittent focus, preview, timing and window rounding failures at the desktop scale.
- Local SQLite measurements on 20,000 synthetic clips and 1,000 notes with warm caches (51 samples) showed median first-page reads with totals around 0.15 ms for distinct timestamps. The former full statistics query alone took about 4.85 ms. These timings exclude rendering and IPC.
- Both v1.0.11 to v1.0.12 update handoffs passed with test executables. No live installation was upgraded.
- Both unsigned EXE archives passed 7-Zip integrity checks. The changed interface files in app.asar matched their sources. [SHA-256](RELEASE_NOTES_v1.0.12.md#sha-256)
- Astro checks and both production site builds passed.

---

# ClipBoardPrime 1.0.11 release verification

Windows x64 · 2027-01-02

- All 92 tests passed. Syntax checks passed for 25 JavaScript files.
- The final isolated Electron run passed. It covered the User Guide in four languages at compact and wide sizes, search, settings links, configured shortcuts, card previews, Space, Escape and independent middle-click preferences. Double-click paste used a test receiver.
- Earlier runs intermittently reported first-run dialog height or a one-pixel difference in cursor window bounds. The final run passed without relaxing those checks.
- Both v1.0.10 to v1.0.11 update handoffs passed with test executables. The packaged update helper, guide, stylesheet and four locales matched the build inputs.
- Both unsigned Windows EXE archives passed integrity checks. [SHA-256](https://github.com/MaximusPrime/ClipBoardPrime/releases/tag/v1.0.11)
- Astro checks and the production website build passed.

The tests did not install the release over a live Windows installation.

---

# ClipBoardPrime 1.0.10 release verification

Windows x64 · 2027-01-01

- 94 tests passed, including native notifications in four languages, protection checks and timed image recovery. Syntax checks passed for 24 JavaScript files.
- Electron passed at 100% scaling, including both panels, overlapping protections, zero eligible items, undo and selection across pages. At desktop scaling, a cursor positioning assertion intermittently differed by one pixel.
- Update handoff from v1.0.9 passed with portable and installer fixtures. The packaged helper matched the compiled helper.
- Both unsigned EXE archives passed NanaZip integrity checks. [SHA-256](https://github.com/MaximusPrime/ClipBoardPrime/releases/tag/v1.0.10)
- The product website passed Astro checks and the static build.

Live installation, UAC, SmartScreen and actual notification display in Windows were not exercised.

---

# ClipBoardPrime 1.0.9 release verification

Windows x64 · 2027-01-01

| Check | Result |
| --- | --- |
| Application | 91 tests passed. Syntax checks passed for 23 JavaScript files. |
| Electron | Isolated profile passed settings, pause and resume, tray actions, window modes, cursor placement, selection and notes scenarios. |
| Updater | Portable and installer handoff tests passed with fixtures. Packaged helper matched the build output. |
| Packages | 7-Zip integrity checks passed for both unsigned Windows executables. [SHA-256](https://github.com/MaximusPrime/ClipBoardPrime/releases/tag/v1.0.9) |
| Website | Astro check and static build passed. Six English screenshots captured with an isolated profile. |

The automated checks did not exercise a live Windows elevation prompt or a full upgrade of a user installation.

---

# ClipBoardPrime 1.0.8 release verification

Windows x64 · 2026-12-31

| Check | Result |
| --- | --- |
| Application | All 85 tests passed. Syntax checks passed for 21 JavaScript files. |
| Desktop | Isolated Electron scenarios verified Windows clipboard listener registration, structured list conversion, note reordering, deletion and cancellation across filtered results. |
| Clipboard | Simulated sequence changes covered repeated text after deletion, unstable reads and retry after a failed save. 10,000 unchanged checks required no additional content reads. |
| Database | Three local runs deleted 1,000 short text entries in 15–16 ms each. The first subsequent insert took under 0.2 ms. These timings exclude Windows capture and rendering. |
| Update helper | Both v1.0.7 to v1.0.8 handoff tests passed with a test executable, including portable data preservation and installer arguments. |
| Distribution | Both EXE archives passed 7-Zip integrity checks. The packaged helper matched the compiled helper. [Release checksums](https://github.com/MaximusPrime/ClipBoardPrime/releases/tag/v1.0.8) |
| Website | Astro reported no errors or warnings. The production build passed. |

Both downloads are unsigned. The tests did not replace a live installation, exercise UAC or SmartScreen, or measure end-to-end Notepad capture latency.

# ClipBoardPrime 1.0.7 release verification

Windows x64 · 2026-12-28

| Check | Result |
| --- | --- |
| Application | Syntax checks passed for 20 JavaScript files. All 80 automated tests passed. |
| Electron | Isolated desktop scenarios passed, including the update button and refusal to install from development mode. |
| Languages | All 18 update keys and interpolation fields match in English, Turkish, Simplified Chinese and Brazilian Portuguese. |
| Download | The updater downloaded the public v1.0.6 Portable package and verified its length and SHA-256 without executing it. Tests also covered cancellation, incorrect hashes, size mismatches, wrong editions and unexpected redirect hosts. |
| Windows helper | A simulated v1.0.8 release exercised both paths with a harmless executable. The test checked parent exit, portable replacement, restart, preservation of a sample data file and the installer flags. |
| Distribution | Both v1.0.7 package archives passed integrity checks. The bundled helper matched the compiled helper. [Release checksums](https://github.com/MaximusPrime/ClipBoardPrime/releases/tag/v1.0.7) |
| Website | Astro checks and production build passed. Four desktop and mobile widths passed layout, sample search, tabs, dialog and download checks. |
| Dependencies | npm audit reported no known vulnerabilities in either dependency tree at verification time. |

The test executable records launch arguments. It does not perform a real Windows installation. A live upgrade to a future release, UAC prompts, SmartScreen, and removable drives with different file systems remain untested. Both downloads are unsigned.

[Türkçe kalite raporu](QUALITY_REVIEW_TR.md)
