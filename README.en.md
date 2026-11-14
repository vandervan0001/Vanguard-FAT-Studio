<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/public/brand/logo_vanguard_wordmark_horizontal_white.png">
  <img alt="Vanguard" src="frontend/public/brand/logo_vanguard_wordmark_horizontal.png" width="300">
</picture>

# Vanguard FAT Studio

[Français](README.md) · **English**

**A local workbench for testing a PLC program before the physical installation is available.**

Connect a virtual CPU to a simulated process. Apply inputs, follow commands and feedback on the P&ID, then replay a scenario or run the FAT step by step. The workbench code is free and released under the [MIT license](LICENSE).

[Try the demo](#try-it-without-siemens) · [Connect PLCSIM](#connect-tia-portal-and-plcsim) · [Use Codex or Claude](#use-codex-or-claude) · [Watch the video](https://github.com/vandervan0001/Vanguard-FAT-Studio/releases/tag/public-preview-2026-11-04) · [Contribute](#contribute)

![Liquid-transfer demo with three tanks, digital inputs on the left and analog inputs on the right](evidence/reprises/2026-11-03-vanguard-brand/ui/final/desktop/01-console.png)

## Try it without Siemens

1. Install **Python 3.12 x64**, then [download the sources](https://github.com/vandervan0001/Vanguard-FAT-Studio/archive/refs/heads/main.zip) and extract the ZIP.
2. On Windows, double-click **Vanguard-FAT-Studio.cmd**. On first launch, the script creates a local environment and installs locked dependencies from PyPI. The compiled interface is included.
3. In the [local workbench](http://127.0.0.1:8765), choose **EN** in the top bar, open the **lab demo** and select **Alimentation de la cuve source** (source tank feed). Select **Prepare view**, then **Start**. Demo scenario names are project content and keep their original names.

The demo includes three tanks, four pumps, eight valves and 75 tags. The demo program supplies commands and the workbench simulates levels and feedback. Try a 12 mA analog stimulus and follow the result in the trends.

The **FR / EN** switch changes the interface language immediately and remembers your choice in the browser. The same application serves both languages. Project names, tags, scenario instructions, observations and saved evidence retain the text entered by their authors.

On Linux or macOS, run `bash scripts/start.sh` from the source folder with Python 3.12. The [installation guide](docs/INSTALLATION.en.md) also covers building the Windows portable application and offline kits. The [English user guide](docs/USER_GUIDE.en.md) covers everyday operation.

## Import and export a P&ID

**P&ID exchange** inspects PDFs, scans/images, SVG, DXF, DWG through LibreDWG, JSON/GraphML graphs and a subset of DEXPI XML. Review objects and connections, then prepare a new project. Physical parameters and PLC mapping still need to be entered. Processing is local and free, with no API key.

Export the saved drawing as SVG, PDF, PNG, experimental DWG R2000, DXF, JSON, GraphML, CSV ZIP or draw.io. Install LibreDWG separately on the computer. The public catalog provides links to drawings and process time series for your tests. [Formats, limits and DWG installation](docs/PID_EXCHANGE.md).

Print layout supports A4 to A0 sheets with a compact or detailed title block, document number, revision, dates, sheet numbering, notes and revision history. Cold/hot services and utilities are assigned explicitly to connections, with colors, codes and a legend; monochrome mode keeps them identifiable. A preview prepares the rendering before saving; PDF and CAD keep a vector presentation and the “Sans échelle” (not to scale) marking. Check and approval fields must be completed by the responsible people. [Prepare an engineering drawing sheet](docs/PID_PRINTING.md).

Credits to **Scott Duncan** for [PID-to-Knowledge-Graph](https://github.com/ScottDuncanAI/PID-to-Knowledge-Graph) (MIT, ontology and graph-format reference) and [Public Chemical Manufacturing Datasets](https://github.com/ScottDuncanAI/public-chemical-manufacturing-datasets) (catalog adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Thanks also to the GNU LibreDWG team and the local parsing, rendering and OCR libraries. See the [third-party notices](THIRD_PARTY_NOTICES.md) for versions, licenses and reuse. External documents retain their own rights.

The library also provides **61 documentary symbol families**, including four-port heat exchangers, three/four-way valves and FT, PT, LT, TT or FIC/TIC instrumentation functions. Four general representations are adapted from **[pyflowsheet](https://github.com/nukleon84/pyflowsheet)** by **Jochen Steimel**, under MIT, revision `8a68f2569a9a977079ece242aa7771b9d53448a8`. See the [provenance and adaptations](fat_studio/pid_symbols_PROVENANCE.md) and [retained license](fat_studio/pid_symbols_pyflowsheet_LICENSE.txt). The guide references ISA/ISO/EN without certifying the drawings or renaming imported equipment tags. Symbols, rotations and connections remain documentary, with no implied physics or PLC signal. [Library and actual test scope](docs/PID_COVERAGE.md).

For simulation, a three-way valve distributes volumes between three declared tanks, and a heat exchanger calculates two circuit temperatures with energy storage and configurable fouling. A branch flow can explicitly feed the thermal model. These two models extend the nine historical types and are enabled by explicit choice. [Contracts and thermal example](docs/PID_SIMULATION.md).

## Connect TIA Portal and PLCSIM

The workbench communicates over OPC UA with an approved virtual target. The PLC program controls the process. The workbench reads its outputs and writes the simulated inputs declared in the mapping. On the P&ID, you can bind an animation to a tag's state and find the measurement, PLC address and NodeId in the tag table.

| What to test | In the workbench |
| --- | --- |
| Button, sensor or fault | BOOL pulse or hold. Analog stimuli in PLC raw values, engineering units, percent or electrical signal, according to the profile. |
| Repeatable sequence | Timed scenario with writes and expected checks, or step-by-step FAT with prepared stimuli and tester observations. |
| Run review | Trends, HTML report, CSV traces and JSON evidence. A `.fat.zip` archive restores a project and its history into a new folder. |

The demo passed **31 expectations out of 31** in the TIA Portal V21 and S7-PLCSIM Advanced V8 campaign. The tester enters the FAT verdict. The P&ID simulates process interactions within the model limits described in the documentation. [Configure PLCSIM](docs/PLCSIM_SETUP.md) · [Demo TIA project](docs/DEMO_PLC.md) · [Process model](docs/MODEL.md) · [Campaign evidence](evidence/reprises/2026-11-03-public-demo/final-live/VERIFICATION.md)

## Use Codex or Claude

Give your assistant the project folder, your programming rules and the [getting-started prompt](docs/AI_QUICKSTART.en.md). It can prepare PLC code for review, create scenarios using the JSON formats and operate the workbench through the CLI or local API. TIA engineering access exposed to the assistant is read-only. The workbench requires no model API key. [CLI and API contract](docs/AI_CONTROL.md) · [JSON formats](docs/FORMAT.md)

## Guides

- [English user guide](docs/USER_GUIDE.en.md) for input consoles, the P&ID, scenarios and reports.
- [French user guide](docs/USER_GUIDE.md), with the same operating procedures in French.
- [Project archives](docs/PROJECT_ARCHIVES.md) for saving, transferring and restoring a FAT.
- [TIA compatibility](docs/TIA_VERSIONS.md) for V20/V21 profiles and their verification status.
- [Working with the sources](README-CODEX.md) for building and testing the workbench.

The technical reference guides linked above retain their original French text. The interface and the English user guide provide the English operating path; historical evidence, source documents and license texts retain their original wording.

## Contribute

When reporting a problem, include your TIA version or demo mode, the steps to reproduce it and the behavior you expected. A minimal scenario without client programs or secrets helps reproduce the issue. Pull requests are welcome. [Open an issue](https://github.com/vandervan0001/Vanguard-FAT-Studio/issues) · [Contribution instructions](AGENTS.md)

Original Vanguard FAT Studio code is under MIT. Third-party components retain their own licenses. Install TIA Portal and PLCSIM separately. [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
