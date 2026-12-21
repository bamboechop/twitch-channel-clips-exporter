# Channel clips exporter · Proof of concept results

**Decision — proceed to v1.** The broadcaster’s live trial demonstrated an export larger than the dashboard’s 20-clip selection limit. The browser retrieved and verified all 35 available videos for 23 clips using the official API. No backend, ZIP generation or dashboard automation was needed.

## Live evidence from the broadcaster

| Test | Result | Evidence and limits |
|---|---|---|
| 1. Dashboard comparison | Passed for the sample | The broadcaster reported an identical file. The folder test also shows a matching landscape comparison. No separate portrait dashboard comparison was reported. |
| 2. Format availability | Passed | 23 landscape and 12 portrait videos available. The 11 clips without portraits account for all unavailable versions. |
| 3. Full export in Firefox | Passed | 35 of 35 available files verified by size and SHA-256 against the bytes fetched from Twitch. This check is distinct from comparing against a separate dashboard download. |
| 4. Recovery | Passed | Moving three files produced 32 verified and three missing. After retry, 35 verified and none missing. |
| 5. Native destination picker | Passed for one file | The browser rejected Desktop itself. A dedicated folder accepted one landscape video. A multi-file native write remains a v1 regression test. |
| 6. Larger library | Deferred until hosted v1 | Compare the second channel’s inventory against the dashboard. Record whether its actual size exercises pagination and dense date windows. Cover larger cases with synthetic inventories regardless. |

## What the v1 screens should communicate

- **Review** — “35 videos from 23 clips” with a breakdown of 23 landscape and 12 portrait. Explain once that 11 clips have no portrait version. Use one row per clip with separate format columns.
- **Results** — “All 35 files verified” after a successful folder check. Remove obsolete instructions and zero counters. Keep transfer diagnostics and full filenames behind details.
- **Recovery** — “32 of 35 verified · 3 missing” with the three affected files first and a **Retry 3 missing files** action. Distinguish files handed to the browser, files written directly and files verified on disk.
- **Destination** — Suggest a dedicated subfolder before opening the picker. Chromium protects Desktop, Downloads and Documents themselves and generally allows subfolders. [Chromium directory rules](https://chromium.googlesource.com/chromium/src.git/%2B/7917bc533702fc1e437398610f63563630955292/chrome/browser/file_system_access/chrome_file_system_access_permission_context.cc)
- **Retry filenames** — The recovered files show `(1)` suffixes. The prototype reserves filenames across attempts in the same session. Preserve the suggested name on retry when safe and continue protecting existing files from overwrite.
