"""Report language is presentation only; stored evidence remains unchanged."""

import html

import pytest
from fastapi.testclient import TestClient

from fat_studio.app import create_app
from fat_studio.reporting import html_report


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path), base_url="http://127.0.0.1") as client:
        client.headers["X-FAT-Token"] = client.get("/api/session").json()["token"]
        assert client.post("/api/demo/load").is_success
        assert client.post("/api/run/start", json={}).is_success
        assert client.post("/api/markers", json={"message": "Observation française <script>alert(1)</script>"}).is_success
        assert client.post("/api/run/stop").is_success
        yield client


def test_both_report_languages_preserve_original_evidence(client):
    before = client.get("/api/export/json").json()
    for language, heading in (("en", "User conclusion"), ("fr", "Conclusion de l'utilisateur")):
        report = client.get("/api/export/report", params={"language": language})
        assert report.is_success
        assert f'<html lang="{language}">' in report.text
        assert heading in report.text
        assert "Observation française &lt;script&gt;alert(1)&lt;/script&gt;" in report.text
        assert "<script>alert(1)</script>" not in report.text
        assert before["project_sha256"] in report.text
        assert "NOT EVALUATED" in report.text if language == "en" else "NON ÉVALUÉ" in report.text
    after = client.get("/api/export/json").json()
    # The export timestamp changes, the recorded project/events/result do not.
    for field in ("project", "scenario", "events", "result", "project_sha256", "samples"):
        assert after[field] == before[field]
    assert '<html lang="fr">' in client.get("/api/export/report").text


def test_archived_report_language_and_invalid_locale(client):
    run = client.get("/api/state").json()["run_id"]
    response = client.get(f"/api/runs/{run}/report?language=en")
    assert response.is_success and "LOCAL FUNCTIONAL TEST" in response.text
    assert client.get("/api/export/report?language=de").status_code == 422
    with pytest.raises(ValueError, match="Unsupported report language"):
        html_report(client.app.state.store, run, language='en"><script>')


def test_guided_report_does_not_invent_observations(client):
    assert client.post("/api/pilot/load").is_success
    project = client.get("/api/project").json()
    scenario = next(item for item in project["scenarios"] if item.get("execution_mode") == "guided")
    assert client.post("/api/run/start", json={"scenario_id": scenario["id"]}).is_success
    assert client.post("/api/run/stop").is_success
    report = client.get("/api/export/report?language=en").text
    assert "Step-by-step FAT" in report and "NOT EXECUTED" in report
    assert "NOT EVALUATED" in report
    for step in scenario["fat_steps"]:
        assert html.escape(step["name"]) in report
    evidence = client.get("/api/export/json").json()
    assert evidence["scenario"] == scenario
    assert not any(event["kind"] == "fat_step_observed" for event in evidence["events"])
    assert evidence["result"]["verdict"] == "not_evaluated"
