# FR/EN verification, 12 November 2026

Windows x64, Python 3.12.10, working tree based on `cfcb0d2` on `codex/vanguard-fat-studio-brand`. Existing locked dependencies reused. No PLC, production target or user evidence store used. Browser fixtures and installed smoke use their own loopback server and temporary data.

## Verified behavior

One repository and one bundle, no new dependency. The FR/EN preference follows the browser language on first use and is remembered locally. Switching language retains project, scenario JSON, report and drawing drafts and preserves the active run; it sends no mutation. Static UI, catalogue, help and known diagnostics are translated at display. User/project text, original source documents, identifiers, mapping, observations and stored evidence retain their original values.

Reports and drawing previews/exports accept an explicit request language. French remains the API default. English changes static report/titleblock/status/legend/service labels, with original native project attachments and user text preserved. The public assistant supports `export --kind report --language en`; English is rejected for machine evidence JSON/CSV before context or network access.

## Executed checks

| Check | Observed result |
| --- | --- |
| Complete Python suite | 1,176 passed, seven skipped, 271.14 s |
| Pinned-source checks after loading the existing development environment | Nine passed, 37.77 s; covers the two configuration skips above |
| Complete browser suite on final delivered bundle | 86 passed, zero skipped/retries/flaky cases, 280.976 s |
| TypeScript, Vite build, build-web copy, global Ruff | Passed |
| Installed wheel smoke | 82 checks passed, 40 HTTP responses, 37 imports from the installed package, clean server and temporary-store shutdown |
| Public selection / wheel | 662 selected public source files; 72 wheel entries, 65 payload entries verified against current sources |
| English documentation | README, installation, user guide and AI tutorial; 178 checked local links present and selected, writing checks passed |

Five remaining Python skips concern Windows symlink privileges. The first complete Python invocation lacked the optional pinned-source environment variable; the subsequent nine-test source run exercised those checks. These source tests do not qualify a Siemens installation.

The installed smoke compared wheel/source/installed payload bytes and exact web asset names, served index/JavaScript/CSS/brand over real HTTP, generated English HTML and PDF, inspected the native PDF attachment, preserved JSON/CSV/project/evidence bytes, and checked reset history with no invented STEP observation.

Wheel `vanguard_fat_studio-0.2.1-py3-none-any.whl`: 730,268 bytes, SHA-256 `7c8083de51df339bea56da3913800a4214229f62a3656948912fb1ba0ba0fd16`.

Final assets: `index-CqYfJDDy.js` (1,191,044 bytes) and `index-BXUgPBKj.css` (112,699 bytes). JavaScript compressed with the same Python gzip method increased from 303,231 to 356,405 bytes, a 53,174-byte increase. No dependency lock changed. Current product hashes and complete machine receipts are retained privately in the workspace.

## Corrections and limits

The sandbox blocked Windows `socket._fallback_socketpair` before application startup. Network tests were run outside it with isolated local data. Initial new-test issues concerned JSON import attributes, precise UI selectors and HTML escaping; an explicit accessible name was added to the report observation field. The first complete browser run had 85 passes and one French page-title punctuation regression. The original title was restored and the complete final suite passed. Initial receipts remain available privately.

The first installed harness passed 81 product checks, then its own cwd prevented Windows temporary-directory cleanup. An independent final harness restored cwd before cleanup and passed all 82 checks. No product change resulted from that harness correction.

Commands executed from the source checkout included:

```powershell
.venv/Scripts/python.exe -X utf8 -m pytest -q --junitxml=.local/i18n-2026-11-12/pytest-final.xml
. ./.local/dev-env.ps1
.venv/Scripts/python.exe -X utf8 -m pytest tests/test_tia_server_source.py -q
npm --prefix frontend run build
.venv/Scripts/python.exe -X utf8 scripts/build-web.py
npm --prefix frontend test
.venv/Scripts/python.exe -B -m build --wheel --no-isolation --outdir .local/i18n-2026-11-12/wheel-final
.venv/Scripts/python.exe -B public_distribution.py check-wheel .local/i18n-2026-11-12/wheel-final/vanguard_fat_studio-0.2.1-py3-none-any.whl
.venv/Scripts/python.exe -X utf8 .local/i18n-2026-11-12/verify-installed-package-root.py
```

Existing environment dependencies were reused; this is not a clean Windows or newly assembled portable-kit qualification. Earlier sealed kits and historical evidence remain intact. Original OCR/CAD/physical-printer and Siemens qualification limits remain. No human FAT acceptance, commit, push or release publication was performed by this change.
