# Install and start Vanguard FAT Studio

[Français](INSTALLATION.md) · English

For the application workflow, read the [English user guide](USER_GUIDE.en.md). The [English overview](../README.en.md) describes the project, and the [AI quickstart](AI_QUICKSTART.en.md) explains how to use your own assistant.

## Windows x64 portable: start without installation

The portable distribution contains official **Python 3.12.10 x64**, locked dependencies, the application and its compiled interface. Starting it requires no global Python or Node.js, administrator rights or Internet connection. Siemens is a separate installation, required only for tests that use it.

`Vanguard-FAT-Studio.cmd` is a second name for `Start-FAT.cmd`. Both launchers use the same options and data.

1. Extract the **entire** portable archive into a local directory, for example `C:\FAT\Vanguard-FAT-Studio`.
2. Keep `Start-FAT.cmd`, `runtime/`, `app/`, `scripts/` and `portable-manifest.json` together.
3. Double-click **Start-FAT.cmd**. The launcher verifies the files before loading the application.
4. Open [http://127.0.0.1:8765](http://127.0.0.1:8765) if the browser does not open automatically. Choose **EN** in the application header for the English interface. The browser remembers the choice; project contents keep their original language.
5. Keep the console open. `Ctrl+C` stops the service. Closing only the tab does not end a running test.

By default, data is stored in `%LOCALAPPDATA%\FATStudio`, **outside the runtime**. You can replace the portable directory during an update without replacing your projects. Still, save a [project archive](PROJECT_ARCHIVES.md) (French technical reference) before every update.

In PowerShell, from the portable directory:

```powershell
.\Start-FAT.cmd --check
.\Start-FAT.cmd --port 8767 --no-browser
.\Start-FAT.cmd --data-dir 'D:\FAT\Mon projet' --port 8767
.\runtime\python.exe -B -X utf8 -m fat_studio doctor --json
```

The portable launcher rejects a `--data-dir` inside its runtime. Choose a separate project directory. For the AI client, use `runtime\python.exe` and place the context and exports in another directory; read the [AI quickstart](AI_QUICKSTART.en.md).

The runtime uses an isolated Python `._pth` file: it does not depend on global Python, `PYTHONPATH` or another user's packages. Do not modify this file or install packages into the portable distribution. The manifest detects modified or added files; it does not replace trust in the ZIP's provenance. If an integrity check fails, preserve the data and extract a complete delivery into a new directory.

Python 3.12.10 is pinned to reproduce this delivery; this is not a claim that it is the latest available security release. Replacing it requires a new build and its checks. The archive SHA-256, official provenance and PSF license are recorded in `portable-python.lock.json` and `runtime/LICENSE.txt`.

## From source: Python 3.12

The source distribution and offline source kit use an **already installed Python 3.12 x64**. The compiled interface is included; Node.js is needed only for development.

The package name is `vanguard-fat-studio`. After installation, `vanguard-fat-studio --help` and `fat-studio --help` open the same CLI; `python -m fat_studio` remains available. The brand name does not change `%LOCALAPPDATA%\FATStudio`, `~/.fat-studio`, `FAT_STUDIO_DATA` or the contents of existing archives.

1. Install Python 3.12 x64 according to your workstation policy.
2. Extract the complete source copy into a writable directory.
3. Double-click **Start-FAT.cmd**. The first launch creates `.venv`, installs the locked versions and opens the bench on port 8765.

```powershell
.\scripts\setup.ps1
.\scripts\setup.ps1 -Python 'C:\Python312\python.exe'
.\scripts\start.ps1 -Port 8767 -NoBrowser
.\scripts\start.ps1 -DataDir 'D:\FAT\Mon projet'
.\scripts\start.ps1 -Repair
.\.venv\Scripts\python.exe -m fat_studio doctor --json
```

The source launcher uses PowerShell with process-scoped `RemoteSigned` and respects policies enforced by your organization. If Windows blocks a downloaded file, check its provenance and follow the workstation's approved unblocking procedure. This launcher makes no global policy, UAC or firewall changes.

The source kit contains `wheelhouse/` and `offline-manifest.json`. `scripts/check-kit.py` checks the interpreter, platform, paths, duplicates and hashes before pip. Installation uses `--no-index` and does not fall back to the Internet if a wheel is missing. A source copy without a wheelhouse requires PyPI for its first installation.

On Linux/macOS, use a source copy without the Windows wheels, with Python 3.12:

```bash
bash scripts/start.sh --no-browser --port 8767
.venv/bin/python -m fat_studio doctor --json
```

## Project directories and backups

| Location | Contents |
| --- | --- |
| Active data directory | Project JSON files, test SQLite database and local references |
| `%LOCALAPPDATA%\FATStudio` | Default root on Windows |
| `~/.fat-studio` | Default root on Linux/macOS |
| `--data-dir` or `FAT_STUDIO_DATA` | Explicit data directory choice |
| `.fat.zip` archive | Configuration and evidence for the selected project only |

A server holds a lock on the data directory; two servers cannot use it simultaneously. The application can open local FAT directories and restore an archive into a **new** directory while idle. Target authorizations remain independent of imported projects. Read [PROJECT_ARCHIVES.md](PROJECT_ARCHIVES.md) and [FORMAT.md](FORMAT.md), both French technical references.

A raw backup of the data directory requires stopping the server to copy SQLite cleanly. It may contain several projects and workstation-specific references. To send a project, prefer a selected archive reviewed before sharing. Keep SQLite history, secrets and private keys out of the software's public repository.

## Build a portable distribution

This step is for developers on **Windows x64 with Python 3.12**. Start from a public wheel built after freezing the code, interface and documentation. The builder rejects an existing destination or one inside the source tree.

```powershell
.\.venv\Scripts\python.exe public_distribution.py check
.\.venv\Scripts\python.exe -m build --wheel --no-isolation
.\.venv\Scripts\python.exe public_distribution.py check-wheel dist\vanguard_fat_studio-0.2.1-py3-none-any.whl
.\.venv\Scripts\python.exe -m pip download --disable-pip-version-check --only-binary=:all: --no-deps --dest D:\FAT-Build\wheels -r requirements.lock
.\.venv\Scripts\python.exe scripts/build-portable.py --wheel dist\vanguard_fat_studio-0.2.1-py3-none-any.whl --wheelhouse D:\FAT-Build\wheels --output D:\Livraison\Vanguard-FAT-Studio-Portable
```

`build-portable.py` downloads only the pinned official Python archive if it has not already been supplied with `--python-archive PATH`. It verifies the size and SHA-256 before extraction. The wheel directory must contain exactly the packages and versions from `requirements.lock`. Installation uses these files with `--no-index --no-deps`; packages are not fetched from an index during assembly. The Python archive can also be transferred beforehand for an offline build.

The public selection is explicit in `public-distribution.json`. The builder checks the application wheel, copies only authorized documents, retains licenses and original wheels, then writes `portable-manifest.json`. It then checks the delivery using its own interpreter. A failure leaves an incomplete build in its new destination; do not distribute it.

After building, test from **another directory**, with a minimal `PATH`, a temporary data directory and no dependency on the source repository. Checks must cover the service, a demo sequence, exports and archive restoration. Report only checks that were actually executed.

To produce an offline **source** kit:

```powershell
.\scripts\prepare-offline.ps1 -Destination 'D:\Livraison\Vanguard-FAT-Studio-Source' -Python '.\.venv\Scripts\python.exe'
```

The `-Engineering` option adds the locked TIA engineering Python dependencies without bundling Siemens, .NET or an installed MCP server. Read [TIA_VERSIONS.md](TIA_VERSIONS.md), [TIA_MCP.md](TIA_MCP.md) and [COMPATIBILITY.md](COMPATIBILITY.md), French technical references. TIA AI access remains read-only; installing an option grants no CPU download or control rights.

## Troubleshooting

| Observation | Action |
| --- | --- |
| Portable distribution incomplete or modified | Extract the entire delivery into a new directory; keep the data separate. |
| Python not found in the source copy | Specify Python 3.12 x64 with `setup.ps1 -Python`, or use the portable distribution. |
| Page inaccessible | Read the URL and console message; check that the console is open. |
| Port occupied | Identify the existing service, then choose another port; do not stop an unknown process. |
| Data directory locked | Identify the server using it and use another directory or deliberately stop that server. |
| Wrong wheel platform | Prepare a new kit for the required platform; do not remove the manifest. |
| OPC UA error | Check the authorized target, identity and NodeIds using [PLCSIM_SETUP.md](PLCSIM_SETUP.md), a French technical reference. |

References: [official Python 3.12.10 distribution](https://www.python.org/downloads/release/python-31210/), [embeddable Python package](https://docs.python.org/3.12/using/windows.html#the-embeddable-package), [pip installation from local packages](https://pip.pypa.io/en/stable/user_guide/#installing-from-local-packages).

## Update an existing portable distribution

The delivery dated 7 November 2026 retains application version 0.2.1 and adds grouped authorization review. The dated ZIP name, source commit and SHA-256 published in the release identify this build. The version returned by `/api/health` alone does not distinguish these two portable distributions.

1. In the previous bench, save drafts and export a FAT archive of each project to preserve, including its history.
2. Stop the test, then close the server before opening the new portable distribution on the same data directory.
3. Extract the new ZIP completely into a **new directory**. Do not merge its files with the old portable distribution: each manifest describes its own delivery.
4. Launch `Vanguard-FAT-Studio.cmd`. The usual data directory is retained (`%LOCALAPPDATA%\FATStudio`). If the previous launch used `--data-dir` or `FAT_STUDIO_DATA`, retain that same path. Exported archives can also be restored from **Open**.
5. Check the active project and mode before starting. Local target authorizations are not included in the ZIP. Grouped authorization in the interface must be granted in the new tab.

To return to the previous portable distribution, stop the new server, then launch the intact old directory with the required data directory. This update does not change the storage schema; exported archives remain the backup copy of the project and its tests. Do not copy data into `runtime/`, `app/` or inside the manifest.

Release notes identify the current ZIP, its SHA-256, exact sources and verification receipt. GitHub's automatic “Source code” archives follow the release's historical tag; use the specified source reference to rebuild this portable distribution.
