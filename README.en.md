# Vanguard FAT Studio

[Français](README.md) · [Installation](docs/INSTALLATION.md) · [P&ID review and source formats](docs/PID_REVIEW.md)

Vanguard FAT Studio is an open-source, local workbench for testing PLC sequences against a simulated process. You can try the filling circuit without Siemens software, an account, or an AI API key. A real virtual-PLC test is a separate workflow.

## Run a first simulation

1. Get a [source checkout](https://github.com/vandervan0001/Vanguard-FAT-Studio) and install Python 3.12. Start with `bash scripts/start.sh` on Linux/macOS or `Start-FAT.cmd` on Windows. The compiled interface is included; Node.js is only needed when editing it. The [Windows portable 0.4.0](https://github.com/vandervan0001/Vanguard-FAT-Studio/releases/tag/v0.4.0) can still run the original demo, but it does not contain the new P&ID review.
2. Open [the local workbench](http://127.0.0.1:8765). In the French UI, choose **Essayer la démo** (try the demo). This creates a separate training project. Select **Démarrer** (start).
3. Request the pump with the valve closed: flow stays at zero. Open the valve and watch the inlet flow and tank level rise. Trigger and clear a motor fault to observe the circuit stopping and recovering.
4. Select **Arrêter l’essai** (stop), then **Tendances & rapport** (trends and report) to read the trace and save your observations. A run does not certify a FAT by itself.

## Prepare a real test

- **Relire un P&ID** (review a P&ID) reads a PID-to-Knowledge-Graph `graph.json` or an AI-PID-Generator `model.json`. Try the built-in example first. The panel shows candidate matches, ambiguities, unlisted items, open assumptions and inferred flow directions. Export the review in JSON or the filtered tag list in CSV. A PDF requires upstream conversion; review does not turn a drawing into a validated simulation.
- In **P&ID → Construire** (build), insert a reusable circuit or draw your own. In **Variables & mapping**, confirm tag type, direction, scaling and identity. In **Scénarios**, define the stimulus, expected feedback, and what the tester must observe.
- Exercise your circuit locally before configuring OPC UA. For TIA Portal and PLCSIM Advanced, use [the Siemens setup guide](docs/PLCSIM_SETUP.md) and an explicitly authorised virtual target. A drawing or tag match never authorises a connection. The workbench is not a hydraulic solver or a field commissioning system.

The browser review does not send your drawings to a cloud service or change the project. The runtime and evidence are kept on this workstation. Contributions and minimal, non-confidential bug examples are welcome. [MIT licence](LICENSE).
