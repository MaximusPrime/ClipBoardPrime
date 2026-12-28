# ClipBoardPrime 1.0.7 release verification

Windows x64 · 2026-12-28

| Check | Result |
| --- | --- |
| Application | Syntax checks passed for 20 JavaScript files. All 80 automated tests passed. |
| Electron | Isolated desktop scenarios passed, including the update button and refusal to install from development mode. |
| Languages | All 18 update keys and interpolation fields match in English, Turkish, Simplified Chinese and Brazilian Portuguese. |
| Download | The updater downloaded the public v1.0.6 Portable package and verified its length and SHA-256 without executing it. Tests also covered cancellation, incorrect hashes, size mismatches, wrong editions and unexpected redirect hosts. |
| Windows helper | A simulated v1.0.8 release exercised both paths with a harmless executable. The test checked parent exit, portable replacement, restart, preservation of a sample data file and the installer flags. |
| Distribution | Both v1.0.7 package archives passed integrity checks. The bundled helper matched the compiled helper. [Release checksums](RELEASE_NOTES_v1.0.7.md#sha-256) |
| Website | Astro checks and production build passed. Four desktop and mobile widths passed layout, sample search, tabs, dialog and download checks. |
| Dependencies | npm audit reported no known vulnerabilities in either dependency tree at verification time. |

The test executable records launch arguments. It does not perform a real Windows installation. A live upgrade to a future release, UAC prompts, SmartScreen, and removable drives with different file systems remain untested. Both downloads are unsigned.

[Türkçe kalite raporu](QUALITY_REVIEW_TR.md)
