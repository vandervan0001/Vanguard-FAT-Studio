"""Read-only bridge from Scott Duncan's P&ID JSON exports to FAT preparation."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import stat

from .exchange import read_project

MAX_BYTES = 16 * 1024 * 1024
KINDS = {"Equipment": "equipment", "Component": "equipment", "Instrument": "instrument"}
CONTROL_EDGES = {"SIGNAL_TO", "MEASURES", "ACTUATES", "CASCADES_TO", "TRIPS"}


def _object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Clé JSON dupliquée : {key!r}.")
        result[key] = value
    return result


def _not_finite(value):
    raise ValueError(f"Constante JSON non finie : {value}.")


def _read(path: Path):
    if not stat.S_ISREG(path.stat().st_mode):
        raise ValueError("Un fichier JSON ordinaire est attendu.")
    with path.open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    return _parse(raw)


def _parse(raw: bytes):
    if len(raw) > MAX_BYTES:
        raise ValueError("Fichier JSON trop volumineux (maximum 16 Mio).")
    try:
        value = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=_object, parse_constant=_not_finite)
        # Reject values such as 1e9999 as well as explicit NaN / Infinity.
        json.dumps(value, allow_nan=False)
    except RecursionError as exc:
        raise ValueError("Fichier JSON trop imbriqué.") from exc
    if not isinstance(value, dict):
        raise ValueError("Un objet JSON est attendu.")
    return value, sha256(raw).hexdigest()


def _rows(obj, key, *, required=False):
    value = obj.get(key, None if required else [])
    if not isinstance(value, list) or any(not isinstance(item, dict) for item in value):
        raise ValueError(f"{key} doit être une liste d’objets.")
    return value


def _label(value, field):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field} doit être un texte non vide.")
    return value.strip()


def _normalize(tag):
    # Case is immaterial; punctuation and spaces inside a tag are not guessed.
    return tag.strip().casefold()


def _graph(data):
    plant = data.get("plant")
    if data.get("schema_version") != "1.0" or not isinstance(plant, dict):
        raise ValueError("Graphe PID-to-Knowledge-Graph 1.0 attendu.")
    nodes = {}
    entries = []
    for item in _rows(data, "nodes", required=True):
        ident = _label(item.get("id"), "node.id")
        kind = _label(item.get("type"), "node.type")
        _label(item.get("label"), "node.label")
        if ident in nodes:
            raise ValueError(f"Nœud dupliqué : {ident!r}.")
        nodes[ident] = item
        if kind in KINDS and item.get("tag") is not None:
            entries.append({"tag": _label(item["tag"], "node.tag"), "category": KINDS[kind],
                            "ref": ident, "sheets": item.get("sheets", []),
                            "confidence": item.get("confidence"), "status": item.get("status"),
                            "provenance": item.get("provenance", [])})
    edges, inferred, links, feeds = set(), [], [], []
    for item in _rows(data, "edges", required=True):
        ident = _label(item.get("id"), "edge.id")
        source = _label(item.get("source"), "edge.source")
        target = _label(item.get("target"), "edge.target")
        kind = _label(item.get("type"), "edge.type")
        if ident in edges or source not in nodes or target not in nodes:
            raise ValueError(f"Lien dupliqué ou extrémité absente : {ident!r}.")
        edges.add(ident)
        attrs = item.get("attributes", {})
        if not isinstance(attrs, dict):
            raise ValueError("edge.attributes doit être un objet.")
        record = {"ref": ident, "type": kind, "from": source, "to": target,
                  "sheet": item.get("sheet"), "confidence": item.get("confidence"),
                  "derived": item.get("derived", False)}
        if attrs.get("flow_direction") == "inferred":
            inferred.append(record)
        if kind in CONTROL_EDGES:
            links.append(record)
        if kind == "FEEDS":
            feeds.append(record)
    loops = [{"ref": ident, "kind": node.get("kind"), "sheets": node.get("sheets", []),
              "attributes": node.get("attributes", {})}
             for ident, node in nodes.items() if node["type"].strip() == "ControlLoop"]
    return _label(plant.get("name"), "plant.name"), entries, {
        "inferred_flow": inferred, "equipment_flow": feeds, "control_links": links, "loops": loops,
        "upstream_issues": _rows(data, "issues"),
    }


def _model(data):
    if data.get("schema_version") != "0.1" or "project" not in data:
        raise ValueError("Modèle AI-PID-Generator 0.1 attendu.")
    sheets = _rows(data, "sheets", required=True)
    default_sheet = sheets[0].get("number") if len(sheets) == 1 else None
    entries = []

    def add(item, category, ref, default=default_sheet):
        if item.get("tag") is not None:
            entries.append({"tag": _label(item["tag"], "tag"), "category": category, "ref": ref,
                            "sheets": [sheet] if (sheet := item.get("sheet") or default) else []})

    for field, category in (("equipment", "equipment"), ("instruments", "instrument")):
        for index, item in enumerate(_rows(data, field, required=True)):
            _label(item.get("tag"), field + ".tag")
            add(item, category, f"{field}[{index}]")
    lines = _rows(data, "lines", required=True)
    for index, line in enumerate(lines):
        for number, item in enumerate(_rows(line, "items")):
            add(item, "equipment", f"lines[{index}].items[{number}]", line.get("sheet") or default_sheet)
    holds = data.get("holds", [])
    if not isinstance(holds, list) or any(not isinstance(hold, str) for hold in holds):
        raise ValueError("holds doit être une liste de textes.")
    return _label(data.get("title"), "title"), entries, {
        "sheets": sheets, "holds": holds, "loops": _rows(data, "loops"),
        "lines": [{key: line.get(key) for key in ("seq", "from", "to", "sheet")} for line in lines],
        "interlocks": _rows(data, "interlocks"), "unexpanded_assemblies": len(_rows(data, "assemblies")),
    }


def _matching(entries, project):
    drawings, fat = defaultdict(list), defaultdict(list)
    for entry in entries:
        drawings[entry["category"], _normalize(entry["tag"])].append(entry)
    for category, items in (("equipment", project.equipment), ("instrument", project.tags)):
        for item in items:
            for key in {_normalize(item.id), _normalize(item.name)}:
                fat[category, key].append(item.id)
    reverse = Counter(
        (category, ident)
        for category, tag in drawings
        for ident in set(fat[category, tag])
    )
    matched_ids = set()
    for entry in entries:
        key = entry["category"], _normalize(entry["tag"])
        candidates = sorted(set(fat[key]))
        if len(drawings[key]) > 1 or len(candidates) > 1 or any(
            reverse[entry["category"], ident] > 1 for ident in candidates
        ):
            match = "ambiguous"
        elif candidates:
            match = "candidate"
            matched_ids.add((entry["category"], candidates[0]))
        else:
            match = "not_found"
        entry.update(match=match, fat_candidates=candidates)
    return [{"category": category, "id": item.id}
            for category, items in (("equipment", project.equipment), ("instrument", project.tags))
            for item in items if (category, item.id) not in matched_ids]


def review_pid(source: Path, project_file: Path | None = None) -> dict:
    data, digest = _read(source)
    if project_file is None:
        return _report(data, digest)
    project_data, project_hash = _read(project_file)
    return _report(data, digest, read_project(project_data), project_hash)


def preview_pid(source: str, project) -> dict:
    data, digest = _parse(source.encode("utf-8"))
    snapshot = json.dumps(project.model_dump(mode="json"), ensure_ascii=False, sort_keys=True,
                          separators=(",", ":"), allow_nan=False).encode("utf-8")
    return _report(data, digest, project, sha256(snapshot).hexdigest(), "browser-draft")


def _report(data, digest, project=None, project_hash=None, project_input="json-file"):
    if "nodes" in data or "edges" in data:
        source_format, extract = "pid-to-kg/graph-1.0", _graph
    else:
        source_format, extract = "ai-pid-generator/model-0.1", _model
    name, entries, review = extract(data)
    entries.sort(key=lambda item: (item["category"], _normalize(item["tag"]), item["ref"]))
    result = {
        "format": "fat-studio/pid-review", "version": "1.0", "status": "pending_human_review",
        "source": {"format": source_format, "name": name, "sha256": digest},
        "entries": entries, "review": review,
    }
    if project is not None:
        unmatched = _matching(entries, project)
        result["comparison"] = {
            "project_id": project.id, "sha256": project_hash, "input": project_input,
            "counts": dict(Counter(item["match"] for item in entries)), "fat_not_matched": unmatched,
        }
    return result
