"""Standalone, escaped reports and streamed CSV evidence."""

from __future__ import annotations

import csv
import hashlib
import html
import io
import json

from . import __version__
from .branding import APP_NAME, report_identity
from .storage import Store, encode


def cell(value):
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "\t", "\r")):
        return "'" + value
    return value


def csv_stream(store: Store, run_id: str, *, run: dict | None = None):
    # Capture eagerly, before StreamingResponse sends headers or changes thread.
    run = store.run(run_id) if run is None else run
    tags = {tag["id"]: tag for tag in run["project"]["tags"]}

    def stream():
        output = io.StringIO(newline="")
        writer = csv.writer(output)
        writer.writerow(["run_id", "timestamp_utc", "sim_time_s", "tag_id", "tag_name", "direction", "data_type", "value", "unit", "quality"])
        yield "\ufeff" + output.getvalue()
        samples = store.samples(run_id, through_id=run["snapshot"]["last_sample_id"])
        try:
            for sample in samples:
                output.seek(0)
                output.truncate(0)
                for tag_id, value in sample["values"].items():
                    tag = tags[tag_id]
                    writer.writerow([run_id, sample["timestamp"], round(sample["sim_time_s"], 6), tag_id,
                                     cell(tag["name"]), tag["direction"], tag["data_type"], value,
                                     cell(tag["unit"]), sample["qualities"].get(tag_id, "unknown")])
                yield output.getvalue()
        finally:
            samples.close()
    return stream()


def json_stream(store: Store, run_id: str, *, run: dict | None = None):
    run = dict(store.run(run_id) if run is None else run)
    run["software_version"] = __version__
    run["project_sha256"] = hashlib.sha256(encode(run["project"]).encode()).hexdigest()

    def stream():
        yield encode(run)[:-1] + ',"samples":['
        samples = store.samples(run_id, through_id=run["snapshot"]["last_sample_id"])
        try:
            for index, sample in enumerate(samples):
                yield ("," if index else "") + encode(sample)
            yield "]}"
        finally:
            samples.close()
    return stream()


def html_report(store: Store, run_id: str, *, run: dict | None = None, language: str = "fr") -> str:
    if language not in ("fr", "en"):
        raise ValueError("Unsupported report language.")

    def label(fr: str, en: str) -> str:
        return en if language == "en" else fr

    run = store.run(run_id) if run is None else run
    def esc(value):
        return html.escape(str(value))
    project = run["project"]
    scenario = run["scenario"]
    assertions = [event for event in run["events"] if event["kind"].startswith("assertion_")]
    passed = sum(event["kind"] == "assertion_pass" for event in assertions)
    result = run["result"]
    verdict = {"pass": label("ACCEPTÉ PAR L'UTILISATEUR", "ACCEPTED BY THE USER"),
               "fail": label("REFUSÉ PAR L'UTILISATEUR", "REJECTED BY THE USER"),
               "not_evaluated": label("NON ÉVALUÉ", "NOT EVALUATED")}[result["verdict"]]
    checksum = hashlib.sha256(encode(project).encode()).hexdigest()
    font_faces, brand_mark = report_identity()
    tag_rows = "".join(
        f"<tr><td>{esc(tag['name'])}</td><td>{esc(tag['id'])}</td><td>{esc(tag['direction'])}</td>"
        f"<td>{esc(tag['data_type'])}</td><td>{esc(tag['unit'])}</td><td>{esc(tag.get('plc_address', ''))}</td>"
        f"<td>{esc(tag.get('plc_symbol', ''))}</td><td>{esc(tag['node_id'])}</td></tr>"
        for tag in project["tags"]
    )
    event_rows = "".join(
        f"<tr><td>{esc(event['timestamp'])}</td><td>{event['sim_time_s']:.3f}</td>"
        f"<td>{esc(event['kind'])}</td><td>{esc(event['message'])}<details><summary>{label('Détails', 'Details')}</summary>"
        f"<pre>{esc(json.dumps(event['details'], ensure_ascii=False, indent=2))}</pre></details></td></tr>"
        for event in run["events"]
    )
    assertion_rows = "".join(
        f"<tr><td>{esc(event['details'].get('target', ''))}</td>"
        f"<td>{esc(event['details'].get('operator', ''))} {esc(event['details'].get('expected', ''))}</td>"
        f"<td>{esc(event['details'].get('actual', ''))}</td><td>{event['sim_time_s']:.3f}</td>"
        f"<td>{'OK' if event['kind'] == 'assertion_pass' else label('ÉCHEC', 'FAIL')}</td></tr>"
        for event in assertions
    )
    guided_section = ""
    if scenario and scenario.get("execution_mode") == "guided":
        latest = {}
        for event in run["events"]:
            if event["kind"] in ("fat_step_requested", "fat_step_applied", "fat_step_observed"):
                latest[event["details"]["id"]] = event["details"]
        rows = []
        for index, step in enumerate(scenario.get("fat_steps", [])):
            record = latest.get(step["id"], {})
            status = {"queued": label("Écritures demandées, application non confirmée", "Writes requested, application unconfirmed"),
                      "applied": label("Écritures appliquées, observation attendue", "Writes applied, awaiting observation"),
                      "reviewed": label("Conforme saisi par le testeur", "Pass entered by the tester") if record.get("verdict") == "pass"
                      else label("Écart saisi par le testeur", "Fail entered by the tester")}.get(record.get("state"), label("NON EXÉCUTÉ", "NOT EXECUTED"))
            rows.append(f"<tr><td>STEP {index + 1}<br>{esc(step['name'])}</td><td>{esc(step.get('expected_result', ''))}</td>"
                        f"<td>{esc(status)}<br>{esc(record.get('observation', ''))}</td><td><pre>"
                        f"{esc(json.dumps(record.get('actions', step.get('actions', [])), ensure_ascii=False, indent=2))}</pre></td>"
                        f"<td><pre>{esc(json.dumps(record.get('checks', []), ensure_ascii=False, indent=2))}</pre></td></tr>")
        guided_section = (f"<h2>{label('FAT pas à pas', 'Step-by-step FAT')}</h2><p>"
                          f"{label('Les observations ci-dessous sont les saisies explicites du testeur. Elles ne remplacent pas la conclusion globale de cet essai.', 'The observations below were explicitly entered by the tester. They do not replace the overall conclusion for this run.')}"
                          f"</p><table><thead><tr><th>{label('Étape', 'Step')}</th>"
                          f"<th>{label('Résultat attendu', 'Expected result')}</th><th>{label('Observation et état', 'Observation and status')}</th>"
                          f"<th>{label('Écritures préparées / valeurs PLC', 'Prepared writes / PLC values')}</th>"
                          f"<th>{label('Contrôles mesurés', 'Measured checks')}</th></tr></thead><tbody>" + "".join(rows) + "</tbody></table>")
    return f"""<!doctype html>
<html lang="{language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{APP_NAME} · {label('Rapport FAT', 'FAT report')} · {esc(project['name'])}</title><style>
{font_faces}
:root{{font-family:Geist,system-ui,sans-serif;color:#111723;background:#f8f9fc}}
body{{max-width:1150px;margin:40px auto;padding:36px;background:white;border:1px solid #e5e8ee;border-radius:12px;line-height:1.55}}
.brand-lockup{{display:flex;align-items:center;gap:14px;padding-bottom:24px;border-bottom:2px solid #0055dd}}
.brand-mark{{object-fit:contain;flex:none}}.brand-name{{font-size:19px;font-weight:700;letter-spacing:-.4px;color:#0055dd}}
h1{{font-size:30px;letter-spacing:-.6px}}h2{{margin-top:36px;border-bottom:2px solid #e5e8ee;padding-bottom:8px;letter-spacing:-.3px}}
.eyebrow{{font-family:'Geist Mono',monospace;font-size:10px;letter-spacing:1.6px;color:#59657a}}
.status{{padding:15px;background:#eff4fb;border-left:4px solid #0055dd;font-weight:bold;border-radius:0 6px 6px 0}}
dl{{display:grid;grid-template-columns:180px 1fr;gap:9px}}dt{{font-weight:700}}dd{{margin:0;overflow-wrap:anywhere}}
table{{border-collapse:collapse;width:100%;font-size:12px}}th,td{{border:1px solid #e5e8ee;padding:8px;vertical-align:top;text-align:left;overflow-wrap:anywhere}}
th{{background:#eff4fb;color:#233451}}pre{{font-family:'Geist Mono',monospace;font-size:11px;white-space:pre-wrap;overflow-wrap:anywhere}}
.note{{padding:14px;background:#fff8e9;border:1px solid #efe0ba;border-radius:8px;line-height:1.5}}
@media(max-width:700px){{body{{margin:0;padding:18px;border:0}}dl{{grid-template-columns:1fr}}dd{{margin-bottom:8px}}table{{display:block;overflow-x:auto}}}}
@media print{{body{{margin:0;padding:10px;border:0}}details{{display:block}}h2{{break-after:avoid}}tr{{break-inside:avoid}}}}
</style></head><body><header class="brand-lockup">{brand_mark}<div><div class="brand-name">{APP_NAME}</div><div class="eyebrow">{label('ESSAI FONCTIONNEL LOCAL', 'LOCAL FUNCTIONAL TEST')}</div></div></header>
<h1>{esc(project['name'])}</h1><div class="status">{verdict}</div>
<dl><dt>{label('Identifiant', 'Run ID')}</dt><dd>{esc(run_id)}</dd><dt>{label('Version logiciel', 'Software version')}</dt><dd>{__version__}</dd>
<dt>{label('Début UTC', 'Started UTC')}</dt><dd>{esc(run['started_at'])}</dd><dt>{label('Fin UTC', 'Ended UTC')}</dt><dd>{esc(run['ended_at'] or label('Essai encore ouvert', 'Run still open'))}</dd>
<dt>{label("Instant de l'export UTC", 'Export snapshot UTC')}</dt><dd>{esc(run['snapshot']['captured_at'])}</dd>
<dt>{label('Statut technique', 'Technical status')}</dt><dd>{esc(run['status'])}</dd><dt>{label('Mode / cible', 'Mode / target')}</dt><dd>{esc(project['plc']['mode'])} — {esc(run['connection']['target'])}</dd>
<dt>{label('Scénario', 'Scenario')}</dt><dd>{esc(scenario['name'] if scenario else label('Essai manuel', 'Manual run'))}</dd><dt>{label('Pas / vitesse', 'Step / speed')}</dt><dd>{project['simulation']['step_ms']} ms / {project['simulation']['speed']}×</dd>
<dt>{label('Échantillons', 'Samples')}</dt><dd>{run['sample_count']} {label('cycles enregistrés', 'recorded cycles')}</dd><dt>Assertions</dt><dd>{passed} {label('réussies sur', 'passed out of')} {len(assertions)} {label('évaluées', 'evaluated')}</dd>
<dt>{label('Projet SHA-256', 'Project SHA-256')}</dt><dd>{checksum}</dd></dl>
<p class="note">{label('Modèle simplifié de volume et de débits ; aucune validation de sécurité ni autorisation de mise en service. Les assertions automatiques sont distinctes du verdict utilisateur. En OPC UA, les conditions initiales du PLC sont à rétablir manuellement avant chaque répétition ; le banc ne commande jamais RUN/STOP.', 'Simplified volume and flow model; no safety validation or permission to commission equipment. Automatic assertions are separate from the user verdict. In OPC UA mode, restore the PLC initial conditions manually before each repetition; the workbench never controls RUN/STOP.')}</p>
<h2>{label("Conclusion de l'utilisateur", 'User conclusion')}</h2><p>{esc(result['comment'] or label('Aucun commentaire renseigné.', 'No comment entered.'))}</p>
<h2>{label('Assertions du scénario', 'Scenario assertions')}</h2><table><thead><tr><th>{label('Variable', 'Tag')}</th><th>{label('Attendu', 'Expected')}</th><th>{label('Observé', 'Observed')}</th><th>{label('Temps simulé s', 'Simulated time s')}</th><th>{label('Résultat', 'Result')}</th></tr></thead><tbody>{assertion_rows}</tbody></table>
{guided_section}
<h2>{label('Variables suivies', 'Tracked tags')}</h2><table><thead><tr><th>{label('Nom', 'Name')}</th><th>ID</th><th>{label('Sens', 'Direction')}</th><th>Type</th><th>{label('Unité', 'Unit')}</th><th>{label('Adresse PLC', 'PLC address')}</th><th>{label('Symbole PLC', 'PLC symbol')}</th><th>{label('NodeId configuré', 'Configured NodeId')}</th></tr></thead><tbody>{tag_rows}</tbody></table>
<h2>{label('Journal et défauts injectés', 'Log and injected faults')}</h2><table><thead><tr><th>UTC</th><th>Simulation s</th><th>{label('Événement', 'Event')}</th><th>Description</th></tr></thead><tbody>{event_rows}</tbody></table>
<h2>{label('Configuration de référence', 'Reference configuration')}</h2><details><summary>{label("Projet et paramètres enregistrés au début de l'essai", 'Project and parameters saved at the start of the run')}</summary><pre>{esc(json.dumps(project, ensure_ascii=False, indent=2))}</pre></details>
<h2>{label('Scénario enregistré', 'Recorded scenario')}</h2><pre>{esc(json.dumps(scenario, ensure_ascii=False, indent=2))}</pre>
<p>{label("Les valeurs détaillées et leur qualité sont disponibles dans l'export CSV ; l'export JSON contient l'ensemble des preuves. Ce rapport est généré localement, sans service externe.", 'Detailed values and their quality are available in the CSV export; the JSON export contains all evidence. This report is generated locally, without an external service.')}</p>
</body></html>"""
