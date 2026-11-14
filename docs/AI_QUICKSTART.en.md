# Control Vanguard FAT Studio with your own AI

[Français](AI_QUICKSTART.md) · English

Your assistant can prepare a project, read values, run a demo sequence and export its evidence through the local client. **Vanguard FAT Studio requires no model API key.** Use your own client and your usual model access. The application contains neither a model nor a natural-language conversation interface; commands go through its local API.

The client must be able to read the directory and execute Python or HTTP requests on the workstation. Without this access, it can prepare files and commands but cannot observe their execution. Data sent to a hosted model may leave the workstation, depending on your client and its configuration.

Read the [English user guide](USER_GUIDE.en.md) for the interface and the [English overview](../README.en.md) for the project. The complete protocol is in [AI_CONTROL.md](AI_CONTROL.md), a French technical reference. File formats are documented in [FORMAT.md](FORMAT.md) and [PROJECT_ARCHIVES.md](PROJECT_ARCHIVES.md), also in French.

## 1. Open an isolated demonstration

Follow the [installation guide](INSTALLATION.en.md). This tutorial uses port **8767** and separate data. Port 8766 is reserved by default for repository browser tests. From the Vanguard FAT Studio directory, in PowerShell:

```powershell
# Portable: its interpreter and integrity check.
$FatPython = (Resolve-Path '.\runtime\python.exe').Path
.\Start-FAT.cmd --check

# From source, replace the two preceding lines with:
# $FatPython = (Resolve-Path '.\.venv\Scripts\python.exe').Path

$FatDemo = Join-Path $env:LOCALAPPDATA 'FATStudio\AI-Demo'
& $FatPython -B -X utf8 -m fat_studio serve --host 127.0.0.1 --port 8767 --data-dir (Join-Path $FatDemo 'data')
```

Keep this terminal open. Check the displayed URL and directory, then open [http://127.0.0.1:8767](http://127.0.0.1:8767). Choose **EN** in the application header for English controls. If the port is occupied, identify the existing service and choose another port without stopping an unknown process. No Siemens installation is required here. On Linux/macOS, use `.venv/bin/python` and a separate personal data directory.

## 2. Give this prompt to your assistant

Open the Vanguard FAT Studio directory in the client, or grant it explicit access to this directory. Adapt the data path if needed:

```text
You are working with Vanguard FAT Studio in this directory. Read AGENTS.md,
README-CODEX.md, docs/AI_QUICKSTART.en.md and docs/AI_CONTROL.md. Inspect Git
before modifying sources; do not change files in a verified delivery.

I authorize you to control only the demonstration at http://127.0.0.1:8767,
data %LOCALAPPDATA%/FATStudio/AI-Demo/data. Use the runtime Python for a
portable distribution, or .venv Python for a source copy, with the module
fat_studio.assistant. Store the context in AI-Demo/context.json, outside the
runtime. Read health, project, state, catalog and schema. Check demo mode
and the absence of an active user test, then explicitly capture context.

Load the public laboratory with pilot, validate, and start demo-fill-source.
Read checks until completion. Export JSON, CSV and HTML for its exact run_id
into AI-Demo/exports, using new names. Report the expectations, values,
qualities, errors and files actually obtained.

Do not create a programming standard or application-specific PLC program.
Do not invent NodeIds, addresses, Siemens tests or human verdicts. Do not
control any CPU or target policy; no TIA engineering or publication. After
a context conflict or error, observe the state without recapturing or
retrying automatically. STEP observations and the overall conclusion
require my explicit decision.
```

The command name `pilot` is retained for compatibility; it now loads the public laboratory without a programming library. This prompt authorizes a specific demo. An imported project never authorizes an OPC UA target. [CODEX.md](../CODEX.md) and [CLAUDE.md](../CLAUDE.md) point to the same contract (French).

## 3. Check the commands manually

In a second terminal, from the same directory, execute these lines one at a time. Choose the Python interpreter for your distribution:

```powershell
$FatPython = (Resolve-Path '.\runtime\python.exe').Path
# Source: $FatPython = (Resolve-Path '.\.venv\Scripts\python.exe').Path
$FatDemo = Join-Path $env:LOCALAPPDATA 'FATStudio\AI-Demo'
$FatApi = @('-B', '-X', 'utf8', '-m', 'fat_studio.assistant', '--url', 'http://127.0.0.1:8767', '--context', (Join-Path $FatDemo 'context.json'))

& $FatPython @FatApi health
& $FatPython @FatApi project
& $FatPython @FatApi state
& $FatPython @FatApi catalog
& $FatPython @FatApi schema
& $FatPython @FatApi context
& $FatPython @FatApi pilot
& $FatPython @FatApi validate
$FatStarted = & $FatPython @FatApi start --scenario demo-fill-source | ConvertFrom-Json
if (-not $FatStarted.run_id) { throw 'No test confirmed; read the diagnostic before continuing.' }
$FatRun = $FatStarted.run_id
& $FatPython @FatApi state
```

`context` captures the expected project, revision and test without storing a token on disk. A successful mutation advances this context; a read never moves it. If another window changes the project or opens a test, the next command is rejected. Read the situation again before deciding on a new capture; do not recapture to replay automatically.

`demo-fill-source` lasts **seven simulated seconds**. Read `state` until `status:"paused"` and `scenario.state:"completed"`. An error is not successful completion. `scenario.assertions` contains expectations, measurements, qualities and results; the human result remains `not_evaluated`.

```powershell
& $FatPython @FatApi export --run $FatRun --kind json --output (Join-Path $FatDemo 'exports\fill.json')
& $FatPython @FatApi export --run $FatRun --kind csv --output (Join-Path $FatDemo 'exports\fill.csv')
& $FatPython @FatApi export --run $FatRun --kind report --language en --output (Join-Path $FatDemo 'exports\fill.html')
```

`--language en` selects an English HTML report. Without this option, the report defaults to French. JSON and CSV retain the original evidence and do not accept `--language en`.

The client refuses to overwrite an existing export. Choose new names for a rerun. An export from an active test represents a finite snapshot; export again after completion for the final record. To back up the whole project with its history, follow [PROJECT_ARCHIVES.md](PROJECT_ARCHIVES.md), a French technical reference.

## 4. Prepare a step-by-step FAT

```powershell
& $FatPython @FatApi stop
& $FatPython @FatApi reset
& $FatPython @FatApi start --scenario demo-guided-io
& $FatPython @FatApi step-execute guided-initial
& $FatPython @FatApi state
```

The first STEP moves from `queued` to `applied` after a successful exchange. It presents **12 mA → 13,824 counts** on `lt101_raw` and expects `lt101_percent = 50`, `p101_command = false`. Read `guided_steps`, wait for the prescribed response time and observe. Checks are evaluated when recording the observation, not when clicking Execute.

Then ask the assistant:

```text
Read the STEP measurements and qualities. Present deviations from the
expected result, then wait for my observation and my Pass/Fail choice
before step-observe. The overall result must remain Not evaluated.
```

The client transmits an explicit human decision with `step-observe ID --verdict pass|fail --observation TEXT`. A failing check prevents `pass`. The next step remains locked until the previous one is reviewed. The five identifiers are `guided-initial`, `guided-run`, `guided-stop`, `guided-requests-off`, `guided-release`; read their actions before executing them.

## 5. Have a project and its scenarios prepared

Provide the process requirement, equipment, ranges, known interfaces, preconditions and expectations. Request a candidate file for review:

```text
Discover the active catalog and schema. Prepare a fat-studio/project
version 1.0 envelope with P&ID, tags, bindings and a step-by-step FAT.
For each STEP, describe simulated input writes, the expected result and
checks. Plan stimulus release and useful trend curves. Keep demo mode.
Leave unknown addresses and NodeIds empty. Declare conversions without
inferring them from a name. Present assumptions and diagnostics. Load
nothing into an active test and do not alter expectations to obtain a pass.
```

After review, `load-project PATH` loads an envelope or a compatible legacy project if the bench is editable. `validate` exposes diagnostics. Versioned scenarios include their tag contracts; importing a scenario does not change a tag's direction, type or unit to make it compatible. Read [FORMAT.md](FORMAT.md), a French technical reference.

## 6. From a real TIA project to the local client

This section requires an authorized virtual copy already prepared with its simulation interfaces and OPC UA server. It does not instruct an installation, a CPU download or CPU RUN/STOP. Follow [DEMO_PLC.md](DEMO_PLC.md), [PLCSIM_SETUP.md](PLCSIM_SETUP.md) and [TIA_MCP.md](TIA_MCP.md), French technical references.

1. Record the endpoint, ApplicationUri, server certificate and SHA-256, namespace, NodeIds, scalar types and permissions on the authorized target. Check its isolated virtual adapter. A `%DB…` address is not a NodeId.
2. Prepare the candidate project with `plc.mode:"opcua"`, speed 1 and the mapping actually discovered. Retain the approved expectations for this program.
3. Provide the FAT server with the approved client certificate and key paths. Any credentials remain in its environment; the project contains only the names `username_env`/`password_env`, never their values.
4. Have the target authorized through the human terminal using `python -m fat_studio authorize-target --help`, in the data root used by the server. This machine authorization remains independent of JSON and workspaces.
5. Start the server in the chosen directory. Read `health/project/state`, then deliberately capture the context. Load the candidate with `load-project`, validate and check diagnostics.
6. Use `start --scenario ID --target-confirmation 'NAME @ ENDPOINT'` with the name and endpoint actually authorized. Keep the `run_id`; observe commands read, inputs written and qualities before continuing the campaign.

An already prepared session does not require repeating these engineering steps. Check its URL, directory and state before intervening. Stopping/resetting/restarting the bench does not replace checking retained inputs and the reset procedure required by your program. Do not force outputs to zero or modify expectations after a deviation.

The `fat_studio.assistant` client does not discover Siemens tags automatically, download to a CPU or control RUN/STOP. A connected OPC UA transport does not prove that the CPU is in RUN. Evidence from another target does not qualify your program, V20, a physical CPU or a safety function.

## 7. Finish

Use `stop` if the test is still open, preserve exports, then press `Ctrl+C` in the server terminal. A communication or storage error interrupts the bench without automatic resume; the model cannot roll back a partial OPC UA batch.

TIA engineering remains separate: pinned Czarnak `TiaMcpServer` 4.3.0, a verified profile and read-only AI access. Authorized imports/compilations follow the human CLI and its confirmations. Share only reviewed files, without private keys, secrets, confidential programs or libraries.
