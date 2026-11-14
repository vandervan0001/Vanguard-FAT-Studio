"""Print language affects presentation while drawing records remain unchanged."""

import base64
import io
from xml.etree import ElementTree as ET

import ezdxf
from fastapi.testclient import TestClient
from PIL import Image
from pypdf import PdfReader
import pytest

from fat_studio import pid_export
from fat_studio.app import create_app
from fat_studio.models import Connection, Equipment, Position, Project
from fat_studio.pid_export import engineering_scene, export_pid, export_pid_preview, project_document
from fat_studio.pid_import import inspect_pid
from fat_studio.pid_models import PidDocument
from fat_studio.pid_sheet import _shape_bounds
from fat_studio.pid_titleblock import DrawingRevision, PidDrawingSettings


def drawing_project():
    # These user values deliberately match French UI messages. Translating every
    # text shape would corrupt them, even if the native attachment stayed intact.
    return Project(id="print-language", name="BROUILLON", equipment=[
        Equipment(id="P", name="P-101", type="pid_symbol", symbol_kind="pump", position=Position(x=0, y=0)),
        Equipment(id="T", name="TK-102", type="pid_symbol", symbol_kind="tank", position=Position(x=150, y=0)),
    ], connections=[Connection(id="pipe", source="P", target="T", label="Liaison déclarée", service="cold_supply")],
        pid_document=PidDocument(source_name="Source française.pdf", warnings=["Avertissement source conservé"]),
        pid_drawing=PidDrawingSettings(company="ENTREPRISE", client="VÉRIFIÉ PAR", revision="B",
            document_number="PID-101", notes="Liaison proposée, à revoir",
            revisions=[DrawingRevision(revision="B", description="BROUILLON")]))


def test_english_pdf_translates_titleblock_status_legend_services_and_keeps_user_values():
    project = drawing_project()
    before = project.model_dump_json()
    pdf = PdfReader(io.BytesIO(export_pid(project, "pdf", "en")[0]))
    text = pdf.pages[0].extract_text()
    for translated in ("COMPANY", "DRAWING TITLE", "ISSUE DATE", "DRAWN BY", "CHECKED BY", "APPROVED BY",
                       "DRAFT", "NOT TO SCALE", "REVISION HISTORY", "LINE LEGEND", "Declared connection",
                       "Proposed connection, review required", "CHWS - Cold supply", "Unspecified"):
        assert translated in text, translated
    for original in ("BROUILLON", "ENTREPRISE", "VÉRIFIÉ PAR", "Liaison déclarée", "Liaison proposée, à revoir"):
        assert original in text, original
    assert pdf.metadata.subject == "PID-101 - Revision B"
    restored = PidDocument.model_validate_json(pdf.attachments["fat-studio-pid.json"][0])
    assert restored == project_document(project)
    assert project.model_dump_json() == before


@pytest.mark.parametrize("status,english,french", [
    ("draft", "DRAFT", "BROUILLON"), ("for_review", "FOR REVIEW", "POUR REVUE"),
    ("for_information", "FOR INFORMATION", "POUR INFORMATION"),
    ("for_construction", "FOR CONSTRUCTION", "POUR CONSTRUCTION"), ("as_built", "AS BUILT", "TEL QUE CONSTRUIT"),
])
def test_status_language_and_default_french_remain_request_local(status, english, french):
    project = Project(id="status", name="Neutral", pid_drawing=PidDrawingSettings(status=status))
    document = project_document(project)
    def texts(scene):
        return [shape["text"] for shape in scene.shapes if shape["kind"] == "text"]
    assert english in texts(engineering_scene(document, "en"))
    assert french in texts(engineering_scene(document))
    assert english in texts(engineering_scene(document, "en"))


@pytest.mark.parametrize("format", ["svg", "pdf", "png", "dxf", "drawio", "json", "graphml", "csv"])
def test_english_drawing_exports_roundtrip_native_values_without_language_field(format):
    project = drawing_project()
    payload, _, extension = export_pid(project, format, "en")
    restored = inspect_pid(payload, "drawing." + extension, ocr=False)
    expected = project_document(project)
    # Reinspection records the receiving filename/hash/format and may append a
    # native-data warning. Those provenance changes are independent of language.
    provenance = {"source_name", "source_format", "source_sha256", "warnings"}
    assert restored.model_dump(exclude=provenance) == expected.model_dump(exclude=provenance)
    assert restored.warnings[:len(expected.warnings)] == expected.warnings
    assert "language" not in restored.model_dump()


def test_english_svg_and_editable_cad_contain_actual_translated_text():
    project = drawing_project()
    svg = ET.fromstring(export_pid(project, "svg", "en")[0])
    text = " ".join(element.text or "" for element in svg.findall("{*}text"))
    assert "documentary drawing" in text and "No PLC binding or human FAT validation" in text
    assert "BROUILLON" in text and "Liaison déclarée" in text
    cad = ezdxf.read(io.StringIO(export_pid(project, "dxf", "en")[0].decode("cp1252")))
    cad_text = [entity.dxf.text for entity in cad.modelspace().query("TEXT")]
    assert "DRAWING TITLE" in cad_text and "DRAFT" in cad_text and "CHWS - Cold supply" in cad_text
    assert "BROUILLON" in cad_text and any("Liaison déclarée" in value for value in cad_text)


def test_english_preview_differs_visually_without_changing_project_or_embedding_native_data():
    project = drawing_project()
    before = project.model_dump_json()
    english, french = export_pid_preview(project, "en"), export_pid_preview(project)
    en = Image.open(io.BytesIO(base64.b64decode(english["image_data_url"].split(",", 1)[1])))
    fr = Image.open(io.BytesIO(base64.b64decode(french["image_data_url"].split(",", 1)[1])))
    assert en.size == fr.size and en.tobytes() != fr.tobytes()
    assert "fat-studio-pid" not in en.info  # Passive preview has no project payload.
    assert project.model_dump_json() == before


def test_english_warnings_and_empty_drawing_message_are_print_labels():
    empty = engineering_scene(project_document(Project(id="empty", name="Empty")), "en")
    assert any(shape.get("text") == "No equipment in the saved drawing" for shape in empty.shapes)
    dense = Project(id="dense", name="Dense", equipment=[
        Equipment(id=f"T{i}", name=f"TK-{i}", type="tank", position=Position(x=i * 2000, y=0))
        for i in range(8)
    ])
    scene = engineering_scene(project_document(dense), "en")
    assert any(warning.startswith("Dense drawing:") for warning in scene.warnings)
    assert any(shape.get("text", "").startswith("DENSITY:") for shape in scene.shapes)


def test_english_titleblock_labels_fit_their_cells():
    scene = engineering_scene(project_document(drawing_project()), "en")
    for layer in ("PID_TITLEBLOCK", "PID_REVISIONS"):
        cells = [shape for shape in scene.shapes if shape["layer"] == layer and shape["kind"] == "rect"]
        left = min(cell["x"] for cell in cells)
        top = min(cell["y"] for cell in cells)
        for shape in scene.shapes:
            if shape["layer"] != layer or shape["kind"] != "text":
                continue
            # Notes, legend and revision heading are outside these cells.
            if shape["x"] < left or shape["y"] < top:
                continue
            x1, y1, x2, y2 = _shape_bounds(shape)
            assert any(x1 >= cell["x"] and x2 <= cell["x"] + cell["width"]
                       and y1 >= cell["y"] and y2 <= cell["y"] + cell["height"] for cell in cells), shape


def test_dwg_receives_translated_cad_without_claiming_native_converter_qualification(monkeypatch):
    captured = []
    monkeypatch.setattr(pid_export, "dxf_to_dwg", lambda data: captured.append(data) or b"fixture-dwg")
    assert export_pid(drawing_project(), "dwg", "en")[0] == b"fixture-dwg"
    drawing = ezdxf.read(io.StringIO(captured[0].decode("cp1252")))
    assert "DRAFT" in [entity.dxf.text for entity in drawing.modelspace().query("TEXT")]


@pytest.mark.parametrize("function,args", [(export_pid, ("svg",)), (export_pid_preview, ())])
def test_unsupported_print_language_is_rejected(function, args):
    with pytest.raises(ValueError, match="language"):
        function(drawing_project(), *args, language="de")


def test_api_print_language_is_explicit_and_passive(tmp_path, monkeypatch):
    captured = []
    def render(project, language="fr"):
        captured.append((project.model_dump(), language))
        return {"image_data_url": "data:image/png;base64,fixture", "width_mm": 420, "height_mm": 297, "warnings": []}
    monkeypatch.setattr(pid_export, "export_pid_preview", render)
    with TestClient(create_app(tmp_path), base_url="http://127.0.0.1") as client:
        token = client.get("/api/session").json()["token"]
        response = client.get("/api/project")
        original = response.json()
        state = client.get("/api/state").json()
        headers = {"X-FAT-Token": token, "X-FAT-Project-ID": original["id"],
                   "X-FAT-Project-Revision": response.headers["X-FAT-Project-Revision"],
                   "X-FAT-Run-ID": state["run_id"] or ""}
        en = client.get("/api/pid/export/svg?language=en", headers=headers)
        assert en.status_code == 200 and "documentary drawing" in en.text
        fr = client.get("/api/pid/export/svg", headers=headers)
        assert fr.status_code == 200 and "dessin documentaire" in fr.text
        assert client.post("/api/pid/preview?language=en", json={}, headers=headers).status_code == 200
        assert client.post("/api/pid/preview", json={}, headers=headers).status_code == 200
        assert [language for _, language in captured] == ["en", "fr"]
        for route, method in (("/api/pid/export/svg?language=de", "GET"), ("/api/pid/preview?language=de", "POST")):
            response = client.request(method, route, headers=headers, **({"json": {}} if method == "POST" else {}))
            assert response.status_code == 422
        assert len(captured) == 2
        assert client.get("/api/project").json() == original
        assert client.get("/api/state").json()["write_count"] == 0
        assert client.get("/api/project").headers["X-FAT-Project-Revision"] == headers["X-FAT-Project-Revision"]
