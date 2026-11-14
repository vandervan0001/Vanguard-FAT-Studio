# Using Vanguard FAT Studio

[Français](USER_GUIDE.md) · English

Vanguard FAT Studio is a local test bench. The PLC program supplies its commands; the process model calculates simulated measurements, feedback and faults, then sends them to the PLC through OPC UA. **Demonstration** mode uses a separate Python controller to try the bench without Siemens.

This guide describes the interface workflow. To control the same bench with your own assistant, read the [AI quickstart](AI_QUICKSTART.en.md). The [control contract](AI_CONTROL.md) documents the CLI and local API. [DEMO_PLC.md](DEMO_PLC.md) explains the PLC demo's limits. Projects and scenarios use the [versioned JSON format](FORMAT.md).

## 1. Install and open the bench

On Windows, extract the entire **portable** distribution, then double-click `Start-FAT.cmd`. Python and dependencies are included. From a **source** copy, install Python 3.12 x64; its launcher creates `.venv` and installs the locked dependencies. The browser opens [http://127.0.0.1:8765](http://127.0.0.1:8765). Keep the server window open; `Ctrl+C` in that window stops the service.

The portable distribution contains `portable-manifest.json`, `runtime/` and `app/`. The source kit containing `offline-manifest.json` and `wheelhouse/` verifies its files and uses its local dependencies. Keep these files together. For development, create a source copy as described in [README-CODEX](../README-CODEX.md). For PowerShell policies, a nonstandard Python installation or offline installation, follow [English installation guide](INSTALLATION.en.md).

On Linux/macOS, run `bash scripts/start.sh` from a source copy with Python 3.12. Demonstration works without TIA. TIA Portal and PLCSIM Advanced require Windows and their own installations/licenses.

After installation, run a local check from the folder root:

```powershell
.\.venv\Scripts\python.exe -m fat_studio doctor --json
```

In the portable distribution, replace `.venv\Scripts\python.exe` with `runtime\python.exe`. `doctor` checks dependencies and the compiled interface. It does not contact Siemens or qualify a CPU.

The usual storage location is `%LOCALAPPDATA%\FATStudio` on Windows and `~/.fat-studio` elsewhere. `FAT_STUDIO_DATA` or the CLI option `--data-dir` selects another folder. Only one server process can use a data folder at a time.

Use the **FR / EN** language control to change the interface language. The browser remembers the choice. Switching languages preserves the current project, drafts and run. Project names, imported source documents, observations and recorded evidence retain their original text. The interface language also selects the labels in a downloaded FAT HTML report; it does not translate the recorded evidence.

## 2. Find the controls

| Area | Purpose |
| --- | --- |
| Top bar | Control mode, simulated time, start/resume, pause, stop, reset and FR/EN language |
| Project bar | Name, equipment/variable counts, saved state, new/open/import/export/save |
| **P&ID** | Drawing, input console, output observation, FAT selection and tracking |
| **Variables & mapping** | Types, directions, values, quality, bindings and PLC/OPC UA identifiers |
| **Scenarios** | Preparation of step-by-step FATs and automatic sequences |
| **Trends & report** | Charts, log, markers, observations, conclusion and exports |
| **Connection** | Command source, TIA version, calculation step, OPC UA target and diagnostics |
| Footer | Active controller, target, time step, speed and write counter |

The mode must match the intended test. In **DEMONSTRATION**, the footer identifies a demonstration controller and no connected PLC. Selecting V20/V21 in Connection does not convert a Siemens project.

The structure is locked during a running test. **Pause** suspends exchanges and makes the builder accessible. Without saved changes, **Resume** continues the same run. **Apply while paused** saves the changes, closes the old run without a human verdict and retains its evidence; the project returns to idle. A new **Start** then opens a new run. Pausing does not put an external CPU into STOP.

In **Open**, search saved projects and local FAT folders by name or ID. Each list shows its matching count. Filtering does not load anything; explicitly choose the project or folder afterward. In **Scenarios**, local search narrows the list while preserving the selected scenario and its draft, even when the filter hides it. Clear the search to show the whole list again. These fields are keyboard accessible.

## 3. Run a first test without Siemens

1. In **Open**, click **Load laboratory**. The project becomes **FAT LAB · Banc de transfert**: three tanks, four pumps, eight valves, instruments and a console, totaling 36 objects and 75 variables. Save any useful draft first. Demo project and scenario names remain in their original language.
2. In **P&ID**, select **01 · Alimentation de la cuve source**, then **Prepare view**.
3. Click **Start**. The bench validates the project and opens a new run.
4. Observe TK-101, the P-101 command, its run feedback and the trends. The displayed time is model time.
5. At seven simulated seconds, the scenario ends paused; its checks retain expectations, read values, quality and results.
6. In **Trends & report**, read the data, then enter a human conclusion only after your review. **Not evaluated** remains the result until then.
7. Download CSV, the HTML report and JSON evidence. To back up the project and its history, use **Open → Export FAT archive**.
8. For another sequence, stop/reset the model, check the external PLC's initial conditions if it is used, then start a new scenario.

The eight automatic sequences demonstrate filling, two transfers, draining, a stop contact, pump fault, stuck valve and analog conversion. The ninth scenario is guided. The demo program copies manual requests; the test sequences are in Vanguard FAT Studio. A motor fault can therefore remove physical feedback while the PLC command stays TRUE: this is expected in this passive demo, with no added process interlock.

## 4. Use the I/O console

### Prepare the view

The P&ID opens in test mode. Use **Build** to edit the drawing, then **Test I/O** to return to the console and observation. Test mode shows digital inputs on the left, the laboratory's process objects in the center and analog inputs on the right. Displayed PLC outputs are read from the controller.

Choose a FAT and click **Prepare view** to frame the relevant equipment. FAT metadata can also select useful chart traces. The laboratory retains its 36 objects in the project; framing helps focus on the process under test.

**Presentation mode** hides the consoles to enlarge the drawing. **Show test panels** reopens them and **Hide test panels** hides them again; **Exit presentation** restores the usual test layout. This display change does not pause the run or change any command.

### Digital inputs on the left

Beside the scenario selector, the bar shows the test mode and state. The consoles indicate whether their controls are available. Clicking a disabled control displays the reason there, without sending a write. At idle, start the run. When paused, resume it to operate digital contacts. An analog force is still possible while paused; exchanges resume with the run.

The laboratory provides 40 BOOL inputs; the console lists every BOOL `input` variable in the project, including those without a pushbutton symbol in the drawing. Writing must be authorized for the control to be active.

| Gesture | Effect |
| --- | --- |
| Single click | Inverts the contact value for **300 simulated ms**, then restores the previous state |
| Double-click | Holds the inverted value; another double-click releases the hold |
| **Release hold** | Returns the signal to the model |

A mouse click waits about **550 ms** before being sent so that a double-click can be recognized. The 300 simulated ms pulse then starts on the server. This recognition delay and contact duration are separate time intervals.

The server handles the pulse's return. Closing the browser does not prolong the pulse while the server and run continue. Its duration follows model time and the calculation step; it is not a guaranteed hardware timer. Pausing or stopping closes the bench's exchanges.

A normally closed contact, initially TRUE, therefore becomes FALSE on a click and then returns to its previous state. A click does not always mean “set TRUE.” The `0/1` value, indicator and forcing state show the result. After release, the model may produce a value different from the initial value if the process has changed.

These controls are available during a running test. They write only authorized simulated inputs. A pump or valve command declared as `output` remains a PLC read.

### Analog inputs on the right

1. Start a free run or a FAT.
2. Identify the variable by its name, type and documentary address/symbol.
3. Enter the test value. Without a declared conversion, entry uses the tag's native unit.
4. If a signal is declared, choose **Raw**, **Engineering**, **Percentage**, **Current · mA** or **Voltage · V** as appropriate. Check the conversion preview before applying.
5. Click **Force**. The measurement remains forced until changed, released or reset.
6. Click **Modify** to change the held value; use **Release** to return the measurement to the model.

The **Nominal range** slider and **0%, 25%, 50%, 100%** presets prepare the entry; click **Force** or **Modify** to apply it. Moving the slider alone does not change a PLC input. The entry retains the selected unit and shows the prepared raw value.

The prepared text, unit and diagnostic choice survive view changes and filtering within this tab. Returning to a variable sends no write. A change of run, type, mapping, bounds or conversion invalidates the preparation and displays a notice: check the measurement and prepare the stimulus again. Loading a project or folder, or reloading the page, clears these preparations. Losing the connection alone does not clear them.

The laboratory's 16 analog inputs declare their ranges and provide the slider: raw 4-20 mA levels, volumes in liters, speed/position requests and feedback in percent. Available units depend on each declaration; voltage is offered only for a `0-10V` signal.

With a `4-20mA` signal declared as 0 to 27,648 counts, **12 mA produces 13,824 counts**. The engineering range is declared separately: a scale of 10 to 30 °C then gives 20 °C. The PLC logic under test must use the expected scale; changing the console's scale does not change its program. A `0-10V` signal also uses its declared raw range. No conversion is inferred from the tag's name, address or type.

Normal forcing respects the tag's type and limits. **Out-of-range diagnostic stimulus** opens an explicit test mode beyond nominal limits. For a 4-20 mA signal, **Inject 0 mA** and **Inject 24 mA** apply the diagnostic stimulus immediately. Read the displayed raw code and profile before injection; these buttons act immediately, while percentage presets only prepare a value. PLC type limits are always checked. Release returns the measurement to the model.

## 5. Prepare and execute a step-by-step FAT

A step-by-step FAT is an operator-triggered test sequence. Its progression provides a stepwise reading; the function does not claim compliance with GRAFCET/IEC 60848.

### Build the sequence

1. Stop or pause the run, then open **Scenarios**. Applying while paused closes the old run while retaining its evidence.
2. Click **New scenario** and choose **Execution mode → Step-by-step FAT**.
3. Enter the name, objective, requirement and initial conditions. Describe the process and PLC states required before the first STEP.
4. Click **Add step**. Give it a name and instructions the tester can use.
5. In **Prepared writes**, click **Add write**, select a simulated input and choose **Force** or **Release**. Enter a boolean or a value in a unit compatible with the tag's conversion: raw, engineering, percentage, mA or V. Diagnostic mode must be explicitly checked for an out-of-range stimulus. The builder's **Prepare 0/24 mA** buttons populate a future STEP write; they do not execute it.
6. Enter the **Expected result** as text. Describe the expected reaction, its delay if part of the protocol, and the values the tester must read.
7. Add **Measurable checks (optional)**: variable, operator, expectation and tolerance. Numeric expectations remain in the checked variable's native unit.
8. Repeat the steps, reorder them if necessary, and provide a final step to release the stimuli.
9. Save the project, then use **Connection → Validate project**.

A STEP's prepared actions are validated before changing the forcing image. Nonfinite numbers or numbers not representable in double precision are rejected at import, before saving. While the STEP waits for its first exchange, forces, releases, pulses and fault injections are temporarily suspended. The bench then confirms the transmitted batch's values and retains their raw value in the evidence (`actual_wire_value`). For a release, it also checks the absence of forcing. A mismatch interrupts the run without declaring the STEP applied. A step can contain several writes; a partially accepted OPC UA batch remains partial and cannot be undone by the model.

### Execute and observe

1. Return to P&ID, select the FAT, then **Prepare view**.
2. Check initial conditions and click **Start**. This opens the run; STEP writes wait for their trigger.
3. Click **Execute STEP 1**. Wait for the indication that writes were applied on a completed cycle.
4. Allow the program and process the reaction time specified by the protocol. The model continues advancing during this observation.
5. Read the reaction, charts and quality. Enter **Tester observation**, then choose **Pass** or **Fail**.
6. Measurable checks are evaluated at that choice. **Pass** is refused if a measured check fails. Correct the state before reevaluating, or record the observed deviation.
7. The next step becomes available after saving the observation. Each STEP triggers once, in the prepared order.
8. After the final observation, the bench finishes the scenario paused and closes its exchanges.
9. Open the report and enter the overall FAT conclusion separately. STEP observations do not populate it automatically.

A guided FAT does not expire at the automatic scenario's duration. The operator decides when to trigger and observe. Simulated time and samples continue to be recorded. Pause suspends exchanges; it does not put an external CPU into STOP.

### Laboratory example

Select **09 · FAT manuelle pas à pas**. Its five STEP entries prepare:

1. `guided-initial`: 12 mA on `lt101_raw`, giving 13,824 counts and `lt101_percent` at 50%, with no pump command.
2. `guided-run`: P-101 request at 50% and XV-101 opening, then reading commands and run feedback.
3. `guided-stop`: opening `stop_healthy`, then reading inhibited commands and the simulated physical stop.
4. `guided-requests-off`: removing requests before restoring the contact.
5. `guided-release`: releasing stimuli and returning to model inputs.

Read each STEP's instructions and checks. This demo stop contact is not a safety function. In OPC UA, restore the program's specified initial conditions; the bench's reset acts on its local model.

## 6. Use an automatic scenario

Choose **Execution mode → Timed automatic** to program a sequence in simulated time. Actions use `at_s`, are sorted in ascending time, and fall within the duration. In the JSON editor, apply the steps before saving the project.

| Action | Target and effect |
| --- | --- |
| `force` | Holds an authorized simulated input at the given value |
| `release` | Returns that input to the model |
| `fault` | Injects a compatible fault into equipment |
| `clear_fault` | Clears the equipment's fault |
| `marker` | Writes a marker event |
| `expect` | Compares a measurement with an expectation and retains the result |

Laboratory example, to incorporate into an existing scenario:

```json
[
  {"at_s": 1, "action": "force", "target": "p101_request", "value": true},
  {"at_s": 1.4, "action": "release", "target": "p101_request"},
  {"at_s": 4, "action": "expect", "target": "p101_command", "operator": "eq", "value": true,
   "message": "Pump command active after starting"}
]
```

Actions execute at the first cycle start that reaches their time; assertions execute at the first cycle end that reaches their time. Allow at least one model step, plus the actual reaction delay, between a mutation and checking its effect. Validation rejects a mutation too late to be followed by an exchange before the scenario ends.

Numeric operators are `eq`, `ne`, `gt`, `ge`, `lt`, `le`. BOOL accepts `eq`/`ne`. Numeric `eq`/`ne` uses an absolute tolerance; ordered comparisons do not use that tolerance. Exchanged REAL values are Float32: choose a suitable tolerance rather than changing an expectation to obtain a pass.

Tracking shows planned actions, progress and checks with expectation, read value, quality and result. At the end, the bench stops writes and awaits the human conclusion. The laboratory's eight timed scenarios contain 31 checks; their results are specific to this demo's passive program.

### Exchange scenarios

In **Scenarios**, **Export all scenarios** creates a JSON 1.0 envelope with the contracts for the variables and equipment used. **Export this scenario** limits the file to the selection. **Import scenarios** offers **Add without replacing** or **Replace scenarios**. The first mode rejects existing identifiers; the second explicitly replaces the list. Neither mode changes tags to make a scenario compatible. Read **Import format and rules** and [FORMAT.md](FORMAT.md) before exchanging between projects.

## 7. Create the P&ID and its variables

### Draw and configure

1. Click **New**, enter a name, then **Create project**. The project starts empty in demonstration mode.
2. In **P&ID**, select **Build** and drag equipment from the palette.
3. Move symbols, join their connection points, and use zoom/pan to arrange the view. Select equipment to show its properties.
4. Enter its physical parameters and bind ports to compatible variables. **Create missing tags**, when offered in properties, prepares the required variables; then check their types, limits and permissions.
5. For pumps/valves, explicitly define the associated tank, direction and flow group. For a transfer, also specify the source tank; a line in the drawing does not create this balance.
6. Save using the button or `Ctrl+S` (`Cmd+S` on macOS), then validate in **Connection**.

The library contains eleven model types: tank, pump, variable-speed pump, on/off valve, control valve, three-way valve, heat exchanger, analog sensor, digital sensor, pushbutton/contact and PLC indicator. It also provides 61 documentary families. Available parameters and ports depend on the type. The active catalogue is also available through the API for an assistant. The [three-way and thermal models](PID_SIMULATION.md) declare their sources, units and limits; these are not inferred from imported lines or symbols.

Lines are visual connections. Explicitly declared flow groups determine the calculation: minimum capacity of equipment in series, sum of independent branches. Read [MODEL.md](MODEL.md) for the tank balance and model limits. The P&ID does not solve a general hydraulic network.

An incomplete draft can be saved; semantic errors remain visible and prevent starting it. The format limit is 50 equipment items and 200 variables per project.

### Animate a symbol from a variable

1. Pause the run or work at idle, then select equipment in **Build**.
2. Open **Variable animation** and check **Bind appearance to a tag**.
3. Choose **Animation variable**, **Active condition**, **Active value**, then **Visual effect**: color, pulse, rotation, level or position.
4. For level/position, define values corresponding to 0 and 100%. A numeric variable is required. BOOL compares TRUE/FALSE using equality or inequality.
5. Choose active/inactive colors and save, or **Apply while paused** to prepare a new run.

This binding is read-only: it changes neither the PLC command, physical bindings nor forcing. Preview text distinguishes an acquired value, initial value and unavailable quality. An output can animate several symbols without being written. The drawn percentage is graphically bounded to 0-100%; the measurement and quality remain visible. This animation does not replace a measured FAT check.

### Declare a variable

In **Variables & mapping**, click **New variable**, then open its row. Enter name, direction, type, initial value, unit, limits and bindings.

| Direction, from the PLC's perspective | Use |
| --- | --- |
| `input` | Simulated input written to the PLC: measurement, contact, limit switch, feedback or fault. Write permission must be checked. |
| `output` | Output read from the program: pump/valve command, setpoint or state. The bench does not write it. |

BOOL expects `true`/`false`, INT a 16-bit integer, DINT a 32-bit integer, and REAL a finite Float32 number. Internal physical calculation remains double precision. An input can have only one model producer; several equipment items can read the same PLC output.

### Distinguish address, symbol and transport

| Field | Content |
| --- | --- |
| **Siemens address** (`plc_address`) | Absolute address recorded from the program, such as `%I1.0`, `%IW264` or `%DB43.DBX1.2` |
| **PLC symbol** (`plc_symbol`) | Actual declared name, such as a DB member |
| **OPC UA NodeId** (`node_id`) | Identifier actually exposed by the CPU's OPC UA server |

Absolute addresses are documentary. They are not converted into NodeIds and do not drive direct access to Siemens memory. For an optimized DB without an absolute offset, retain the symbol and leave the address empty. A demonstration symbol does not prove a Siemens project exposes it. Fill NodeIds only after discovering the actual target; namespace 0 is forbidden.

The laboratory uses symbols from the public `DB_FAT_Demo` contract. A native copy's addresses and NodeIds must come from its actual export and discovery as described in [DEMO_PLC.md](DEMO_PLC.md). Do not transpose an offset from another DB or an optimized DB.

### Prepare write permissions

In **Variables & mapping**, **Write permissions** opens a review of all simulated inputs. Use **Allow all**, **Deny all** or check each input. With a filter, the buttons change only displayed results; other choices are retained. **Apply selection** updates the draft, then **Save** saves the project using the usual context checks. **Cancel** or Escape retains the previous permissions. PLC outputs remain read-only. A denied input blocks project validation and starting, under the current contract.

### Declare an electrical conversion

In **Variables & mapping**, open a numeric variable and choose **Analog conversion**: **Raw ↔ engineering unit**, **4-20 mA** or **0-10 V**. Enter:

1. **Raw minimum** and **Raw maximum**, the native values at the nominal signal's endpoints.
2. **Engineering minimum**, **Engineering maximum** and **Engineering unit**, such as 10, 30 and °C.
3. If the protocol includes 0/24 mA injection, the diagnostic codes verified for the tested profile. Leave unknown codes empty.
4. Save and validate the project before starting.

The tag's unit describes exchanged native values, such as counts. The engineering unit describes the quantity shown to the tester. The schema accepts the following declaration in a numeric tag; the codes below are an **example test profile**:

```json
{
  "signal": {
    "kind": "4-20mA",
    "raw_min": 0.0,
    "raw_max": 27648.0,
    "engineering_min": 10.0,
    "engineering_max": 30.0,
    "engineering_unit": "°C",
    "underflow_raw": -32768.0,
    "overflow_raw": 32767.0
  }
}
```

`kind:"linear"` declares the raw/engineering relationship without assigning current or voltage. Raw bounds must suit the tag's type and limits; both declared ranges must be increasing. The diagnostic code must remain representable in the PLC type even when it exceeds nominal limits.

The nominal conversion is:

```text
raw = raw_min + (stimulus - signal_low) / (signal_high - signal_low) × (raw_max - raw_min)
```

`signal_low`/`signal_high` are 4/20 for mA, 0/10 for V, 0/100 for percentage, or the engineering bounds for entry in that unit. With the example nominal profile:

| Nominal range | Current | Raw | Engineering |
| --- | --- | --- | --- |
| 0% | 4 mA | 0 | 10 °C |
| 25% | 8 mA | 6,912 | 15 °C |
| 50% | 12 mA | 13,824 | 20 °C |
| 100% | 20 mA | 27,648 | 30 °C |

For INT/DINT, the result is rounded to an integer using Python `round` (halfway values round to the even integer). For REAL, the value is represented as Float32. JSON and commands use a decimal point and JSON booleans in both languages.

### Choose a diagnostic profile

The profile's nominal 0-27,648 counts and a signed INT's range (**−32,768 to 32,767**) are different limits. Linear extrapolation at 24 mA would produce 34,560 counts, which do not fit in an INT. The software rejects a type overflow; it does not silently clamp that value to 32,767.

In diagnostic mode, at **exactly 0 mA** or **exactly 24 mA**, an explicitly declared `underflow_raw`/`overflow_raw` code replaces the linear calculation. In the example profile, these proposed codes are −32,768 and 32,767 respectively. The log retains the requested stimulus and applied raw value. The 24 mA code is therefore a profile fault stimulus, with no claim to represent 24 mA linearly.

For these out-of-range codes, the console displays **Low/high diagnostic** with the profile's raw value. It does not present extrapolated °C, %, mA or V as a physical measurement. The requested 0 or 24 mA stimulus remains visible in the entry and prepared code preview.

Without a declared code, the calculation remains linear: 0 mA gives −6,912 counts and 24 mA gives 34,560, with refusal if the type cannot represent that result. Other stimuli are not automatically replaced by these endpoint codes.

Wire-break/overflow codes depend on the module, settings and PLC simulation interface. The profile's values must be qualified for the tested target. Declaring a code in Vanguard FAT Studio does not simulate a Siemens module's complete hardware diagnostics.

### Import and export

**Export** in the project bar produces the project's versioned JSON envelope. **Import** accepts that envelope and compatible legacy JSON projects; unknown fields are rejected. Save before replacing the active project.

**P&ID exchange** opens a separate workflow starting from a PDF, scan, CAD file or graph. Inspect the document, choose equipment and connections, confirm types, then prepare a new draft. **Apply to draft** shows it in the editor; **Save** retains it as a new project. Physical parameters and PLC mappings still need to be entered. The interpreted source document remains available after reloading, with warnings and excluded objects.

In **Export P&ID**, the saved diagram exports as SVG, PDF, PNG, DXF, experimental DWG R2000, P&ID/graph JSON, GraphML, CSV ZIP or draw.io. Formats are free and processed locally; DWG requires a separate LibreDWG installation on the computer. The catalogue attributed to Scott Duncan provides public links for finding process drawings and data. The [P&ID exchange guide](PID_EXCHANGE.md) details the workflow, OCR/CAD limits, credits and DWG installation.

In Variables, **Export CSV** produces the mapping; **Import CSV** replaces the entire variable list. Check bindings and scenarios after replacement. CSV uses commas as separators and `true`/`false` for `writable`. The ten historical columns remain accepted; current exports add addresses, symbols, conversion and an encoding marker. Details are in [AI_CONTROL.md](AI_CONTROL.md#mapping-et-format-projet).

## 8. Inject a fault

During a run, select equipment and use its available fault controls. Compatible faults are shown for that equipment:

| Fault | Parameter and observation |
| --- | --- |
| Motor trip | The motor simulates a fault; check feedback and the program's reaction |
| Stuck valve | Enter a position from 0 to 100%, or retain the position at injection |
| Frozen sensor | The published measurement stays frozen while the process can change |
| Signal out of range | Enter a value outside process limits but representable in the PLC type |

Clear the fault to restore normal model behavior. The PLC may retain a latched fault and require its own reset. Releasing a force and clearing a fault are separate commands.

In the laboratory's analog scenario, the raw LT fault at 30,000 counts exceeds the nominal 27,648 while remaining representable as INT. It remains separate from diagnostic mode's 0/24 mA stimuli and their profile codes.

## 9. Understand states and recovery

| Command/state | Effect on the bench |
| --- | --- |
| **Start** | Validates, then creates a new run with initialized model and results |
| **Pause** | Suspends model and exchanges; the external CPU may continue its sequence |
| **Resume** | Explicitly reconnects and revalidates identity/mapping for the same unfinished run |
| **Stop** | Ends the run and unlocks configuration |
| **Reset** | Restores the local model, values and forces; retains history |
| Scenario completed | The bench is paused, exchanges are closed; reset before replay |
| Error | Writes stopped, bad quality and visible cause; no automatic reconnection |

After an error, record the message and export the run's evidence if storage remains accessible. Correct the cause, check the PLC's actual state and decide its recovery conditions before starting another run.

A partial OPC UA write cannot be undone by the model. Previously written values may remain in the DB. Stopping, pausing or resetting the bench neither sends RUN/STOP to a CPU nor resets its memory.

Closing a tab leaves the server running. Closing the server stops the bench; a run left open after an unexpected interruption is classified as interrupted at restart. The software does not resume its writes automatically.

## 10. Read and retain evidence

In **Trends & report**, select up to eight variables. Charts show a recent window, with BOOL displayed as `0/1`. Every cycle's samples remain in SQLite independently of this window and the screen refresh (500 ms).

Your trace selection survives section changes within the loaded project. Compact scenario charts keep their own selection. Deleted variables leave the selection without altering recorded traces. Loading a project or folder, or reloading the page, resets this tab preference.

Add a marker to timestamp an observation in simulated time. Then enter the human conclusion and click **Save conclusion** before downloading the final report. Changed but unsaved fields remain a draft.

| Export | Content and use |
| --- | --- |
| **CSV data** | Timestamped measurements, variables, values and quality for analysis |
| **FAT report** | Printable HTML: context, project/target, scenario, log, checks and user result |
| **JSON evidence** | Structured snapshot: configuration and recorded data for technical review |

Export captures a finite snapshot; a still-active run continues after capture. For a closing record, stop or complete the run, then export again. In **History**, every displayed run offers its own CSV, report and JSON, even after a reset or restart.

Search by project, scenario, run ID or UTC date, then filter the technical status and human verdict separately. A stopped or completed run does not imply a pass: the tester's conclusion remains distinct. Search covers all runs in the local folder, with a total and pages of 50. Case and accents are ignored; every search word must match. Clear the filters to restore the complete search.

Use the page controls to browse results and **Refresh** to include new runs. New records do not shift the pages being consulted; statuses and verdicts may still change between reads and affect the filtered total. Card dates and date search use UTC. After a context change, explicitly review the situation before consulting the history again. A FAT archive includes all runs belonging to the exported project. Filtering changes neither evidence nor the conclusion draft.

To retain **the whole project with its runs**, open **Open → Export FAT archive** and save the `.fat.zip` in your project folder. The archive contains configuration, animations, scenarios, mapping and exports only for that project's runs. **Restore FAT archive** verifies the container, then opens a new local folder at idle; the old workspace remains available in **Local FAT folders**. No target or machine key is imported. Details are in [PROJECT_ARCHIVES.md](PROJECT_ARCHIVES.md).

A raw backup of the data folder requires stopping the server to copy SQLite cleanly. It remains separate from the selected archive, which excludes other projects and the machine policy.

## 11. Connect a virtual CPU through OPC UA

Follow [PLCSIM_SETUP.md](PLCSIM_SETUP.md) for native preparation and [ACCEPTANCE.md](ACCEPTANCE.md) for qualification. Prepare the PLC program in an authorized test copy, with its simulation interfaces and OPC UA server.

1. Record Siemens versions, firmware, virtual CPU and its isolated adapter.
2. Discover the endpoint, ApplicationUri, namespace, certificate, NodeIds, types and permissions actually exposed.
3. Have the exact target authorized using the human CLI `authorize-target`, in the same data folder as the FAT server.
4. In **Connection**, choose **PLCSIM Advanced · OPC UA**, then enter the same information. User credentials are referenced by environment variable names; secret values do not go in the project.
5. In Variables, bind the discovered NodeIds. Validate the project. Online node, type and permission validation occurs at startup before writes.
6. Start; copy the requested target name and endpoint exactly. Verify a read command and written measurement before the campaign.

To prepare several runs on the same target, check **Allow multiple runs in this tab** in the confirmation. **Select all** covers the free run and project scenarios; uncheck those to exclude, or choose **Keep this run only**. **Deny** cancels startup and removes the previous approval. Every run is started manually; observations and verdicts remain separate.

The **Target authorized in this tab** banner shows the target and lets you **Revoke approval** for future starts. Revoking does not stop a run already in progress; use **Stop run** for that. Approval remains in this tab's memory: reloading the page, changing or replacing the project, encountering an error or losing the connection removes it. An excluded scenario requires another confirmation. The server always receives the exact confirmation and rechecks local policy, identity, certificate and mapping at every connection. This approval creates no machine authorization and is not transferred to archives or the AI client.

An imported project cannot authorize a target on the computer. OPC UA mode retains 1× speed; the chosen calculation step does not imply synchronization with the PLC scan.

The generic OPC UA server `scripts/opcua-fixture.py` lets you try the protocol without Siemens. Its behavior and Python demonstrations do not constitute PLCSIM qualification or functional validation of the Siemens program.

## 12. Work with your AI

Vanguard FAT Studio requires no model API key and does not include an AI conversation. Your assistant can read the folder, prepare JSON and control your local server's CLI/API. Your AI client retains its own access conditions; data sent to a hosted model can leave the computer.

Use the [ready-to-copy prompt and isolated tutorial](AI_QUICKSTART.en.md). [AGENTS.md](../AGENTS.md), [CODEX.md](../CODEX.md) and [CLAUDE.md](../CLAUDE.md) give the client its contract and working boundaries. For optional TIA engineering, follow [TIA_MCP.md](TIA_MCP.md): pinned Czarnak server 4.3.0, read-only AI access, imports/compilation through the human CLI with existing confirmations.

## 13. Troubleshoot common cases

| Observation | Action |
| --- | --- |
| Page inaccessible | Check the server window, URL/port and `doctor` result. Do not start a second server on the same port. |
| Old values, service unavailable | Check the server; controls are blocked until the local connection returns. |
| Project changed in another tab | Download the offered draft, then deliberately reload the active project. Another tab and an AI share the same server. |
| Startup refused | Read diagnostics in Connection; check bindings, types, bounds, permissions and local policy. |
| Inactive pushbutton | Check that a run is active and the tag is `input`, BOOL and authorized for writing. |
| Output cannot be forced | Check the direction: a PLC output is read from the controller. Correct a mistaken declaration only after reviewing the mapping. |
| mA/V unit missing | Check the variable's `signal` conversion. The software does not infer it from an analog address. |
| Next STEP unavailable | Wait for the active STEP to apply, then save the tester's observation. |
| STEP **Pass** refused | Read the actual value, expectation and quality of measurable checks. Record the deviation or correct the state before another observation. |
| Completed scenario cannot resume | Stop/reset, check the external PLC's initial conditions, then open a new run. |
| OPC UA refused | Compare the target, machine policy, identity/certificate, namespace and actually discovered NodeIds. |
| SQLite/file error | Check disk space and permissions, retain the files; the bench interrupts the run to protect traceability. |
