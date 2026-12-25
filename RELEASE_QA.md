# ClipBoardPrime 1.0.5 release checks

Windows x64 · 2026-12-25

| Check | Result |
| --- | --- |
| Clean install | npm ci passed with Electron 43.10.1 |
| JavaScript syntax | 18 files passed |
| Automated tests | 67 passed, including translation checks for all four languages |
| Electron E2E | Passed in an isolated profile |
| npm audit | Zero reported vulnerabilities in both application and website dependency trees |
| Website | Astro check and static build passed |
| Windows builds | NSIS installer and portable executable built |
| Packaged native modules | SQLite in-memory query and Koffi load passed |
| Authenticode | Both executables are unsigned |

The E2E suite covers range selection, cancellation, batch deletion, filtered selections and opening the intended note for editing. The packaged native module check used the unpacked Windows executable in Node mode. A clean-machine installation, upgrade, and uninstall were not tested. See [release notes](RELEASE_NOTES_v1.0.5.md) for file hashes.
