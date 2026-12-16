import hashlib
import json
import subprocess
import sys

import pytest

from fat_studio.pid_review import review_pid


def write(tmp_path, name, data):
    path = tmp_path / name
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


@pytest.fixture
def graph():
    return {
        "schema_version": "1.0", "plant": {"id": "test", "name": "Banc d'essai"},
        "nodes": [
            {"id": "pump", "type": "Equipment", "label": "Pump", "tag": "P-101", "sheets": ["S01"]},
            {"id": "pt", "type": "Instrument", "label": "Pressure", "tag": "PT-101", "confidence": 0.6,
             "provenance": [{"sheet": "S02", "page": 2}]},
            {"id": "loop", "type": "ControlLoop", "label": "P-101 control", "attributes": {"sensors": ["pt"]}},
        ],
        "edges": [
            {"id": "e1", "type": "FLOWS_TO", "source": "pump", "target": "pt",
             "attributes": {"flow_direction": "inferred"}},
            {"id": "e2", "type": "MEASURES", "source": "pt", "target": "pump", "sheet": "S02"},
        ],
        "issues": [{"severity": "warning", "code": "missing_reference"}],
    }


def test_graph_and_fat_project_cli(tmp_path, graph):
    source = write(tmp_path, "graph.json", graph)
    project = write(tmp_path, "fat.json", {
        "format": "fat-studio/project", "version": "1.0",
        "project": {"id": "review-test", "name": "Test",
                    "equipment": [{"id": "p-101", "type": "pump", "name": "Transfer"}],
                    "tags": [{"id": "pressure", "name": "PT-102", "data_type": "REAL", "direction": "input"}]},
    })
    before = {p: p.read_bytes() for p in (source, project)}
    p = subprocess.run([sys.executable, "-m", "fat_studio", "pid-review", str(source), "--project", str(project)],
                       capture_output=True, encoding="utf-8", check=True)
    report = json.loads(p.stdout)
    assert report["status"] == "pending_human_review"
    assert report["source"]["sha256"] == hashlib.sha256(before[source]).hexdigest()
    assert report["comparison"]["sha256"] == hashlib.sha256(before[project]).hexdigest()
    assert report["comparison"]["counts"] == {"candidate": 1, "not_found": 1}
    assert report["comparison"]["fat_not_matched"] == [{"category": "instrument", "id": "pressure"}]
    assert report["entries"][1]["provenance"] == [{"sheet": "S02", "page": 2}]
    assert report["review"]["inferred_flow"][0]["ref"] == "e1"
    assert report["review"]["control_links"][0]["ref"] == "e2"
    assert report["review"]["loops"][0]["attributes"] == {"sensors": ["pt"]}
    assert report["review"]["upstream_issues"] == graph["issues"]
    assert {p: p.read_bytes() for p in before} == before
    assert set(tmp_path.iterdir()) == set(before)


def test_generator_holds_and_assemblies(tmp_path):
    report = review_pid(write(tmp_path, "model.json", {
        "schema_version": "0.1", "project": "Test", "title": "Tank",
        "sheets": [{"number": "S01"}], "equipment": [{"tag": "TK-101"}],
        "instruments": [{"tag": "LT-101"}],
        "lines": [{"seq": "1001", "items": [{"tag": "XV-101"}, {"use": "battery_limit"}]}],
        "holds": ["Line sizing pending."], "assemblies": [{"use": "pump_set"}],
        "loops": [{"id": "L-101", "measurement": "LT-101"}],
        "interlocks": [{"id": "I-101", "causes": ["LT-101"]}],
    }))
    assert report["source"]["format"] == "ai-pid-generator/model-0.1"
    assert [item["tag"] for item in report["entries"]] == ["TK-101", "XV-101", "LT-101"]
    assert all(item["sheets"] == ["S01"] for item in report["entries"])
    assert report["review"]["holds"] == ["Line sizing pending."]
    assert report["review"]["unexpanded_assemblies"] == 1
    assert report["review"]["loops"][0]["id"] == "L-101"
    assert report["review"]["interlocks"][0]["id"] == "I-101"
    assert "comparison" not in report


def test_ambiguous_tags_are_not_matched(tmp_path, graph):
    graph["nodes"].append(dict(graph["nodes"][1], id="pt-copy"))
    source = write(tmp_path, "graph.json", graph)
    project = write(tmp_path, "fat.json", {"id": "review-test", "name": "Test", "tags": [
        {"id": "p1", "name": "PT-101", "data_type": "REAL", "direction": "input"},
        {"id": "p2", "name": "pt-101", "data_type": "REAL", "direction": "output"},
    ]})
    report = review_pid(source, project)
    assert report["comparison"]["counts"] == {"not_found": 1, "ambiguous": 2}
    assert report["entries"][1]["fat_candidates"] == ["p1", "p2"]
    assert len(report["comparison"]["fat_not_matched"]) == 2


@pytest.mark.parametrize("bad", [
    '{"schema_version":"0.1","schema_version":"1.0"}',
    '{"x": NaN}', '{"x": 1e9999}', '["graph"]', '{"schema_version":"99","nodes":[],"edges":[]}',
])
def test_bad_input_fails_without_partial_output(tmp_path, bad):
    p = tmp_path / "bad.json"
    p.write_text(bad, encoding="utf-8")
    result = subprocess.run([sys.executable, "-m", "fat_studio", "pid-review", str(p)],
                            capture_output=True, encoding="utf-8")
    assert result.returncode == 2
    assert not result.stdout
    assert "Erreur" in result.stderr


def test_dangling_edge_rejected(tmp_path, graph):
    graph["edges"][0]["source"] = "missing"
    with pytest.raises(ValueError, match="extrémité absente"):
        review_pid(write(tmp_path, "graph.json", graph))


def test_two_drawing_tags_cannot_share_one_fat_tag(tmp_path, graph):
    graph["nodes"].append(dict(graph["nodes"][1], id="pt-other", tag="PT-102"))
    source = write(tmp_path, "graph.json", graph)
    project = write(tmp_path, "fat.json", {"id": "review-test", "name": "Test", "tags": [
        {"id": "pt-101", "name": "PT-102", "data_type": "REAL", "direction": "input"}
    ]})
    report = review_pid(source, project)
    assert report["comparison"]["counts"] == {"not_found": 1, "ambiguous": 2}
    assert report["comparison"]["fat_not_matched"] == [{"category": "instrument", "id": "pt-101"}]
