"""Paginated history uses isolated stores and never mutates stored evidence."""

from contextlib import contextmanager
import asyncio
import json

from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
import pytest
from starlette.middleware import Middleware
from starlette.middleware.base import BaseHTTPMiddleware

from fat_studio.app import create_app
from fat_studio.archive import capture_archive, export_archive, prepare_archive
from fat_studio.models import Project, Scenario
from fat_studio.storage import encode


@contextmanager
def history_client(tmp_path):
    app = create_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1") as client:
        project = client.get("/api/project")
        headers = {"X-FAT-Project-ID": project.json()["id"],
                   "X-FAT-Project-Revision": project.headers["X-FAT-Project-Revision"], "X-FAT-Run-ID": "",
                   "X-FAT-Workspace-ID": project.headers["X-FAT-Workspace-ID"]}
        yield client, app.state.store, headers, app


def seed(store, count=7, *, prefix="run", timestamp="2026-11-14T10:00:00.000+00:00"):
    project = Project(id="history-project", name="Pompe Étalonnée")
    scenario = Scenario(id="pressure-test", name="Épreuve pression")
    rows = [(f"{prefix}-{index:04d}", timestamp, timestamp, project.name, encode(project.model_dump(mode="json")),
             encode(scenario.model_dump(mode="json")) if index % 2 == 0 else None,
             "completed" if index % 2 == 0 else "stopped", encode({"verdict": "not_evaluated", "comment": ""}),
             encode({"mode": "demo", "target": "Synthetic history fixture"}))
            for index in range(count)]
    with store.db:
        store.db.executemany("INSERT INTO runs VALUES (?,?,?,?,?,?,?,?,?)", rows)
    return project


def get_page(client, headers, **params):
    response = client.get("/api/runs/page", headers=headers, params=params)
    assert response.status_code == 200, response.text
    return response.json()


def test_history_visits_more_than_500_equal_timestamp_runs_once_despite_insertions(tmp_path):
    with history_client(tmp_path) as (client, store, headers, _):
        seed(store, 507)
        legacy = client.get("/api/runs").json()
        assert isinstance(legacy, list) and len(legacy) == 500
        page = get_page(client, headers, limit=100)
        assert page["total"] == 507 and page["workspace_id"] == "default"
        assert {row["project_id"] for row in page["items"]} == {"history-project"}
        visited = [row["id"] for row in page["items"]]
        initial_cursor = page["page_cursor"]
        seed(store, 3, prefix="newer", timestamp="2026-11-15T10:00:00.000+00:00")
        # Even backdated imports are excluded by the insertion boundary.
        seed(store, 2, prefix="older", timestamp="2020-01-01T10:00:00.000+00:00")
        while page["next_cursor"]:
            page = get_page(client, headers, limit=100, cursor=page["next_cursor"])
            assert page["total"] == 507
            visited.extend(row["id"] for row in page["items"])
        assert visited == [f"run-{index:04d}" for index in reversed(range(507))]
        assert len(set(visited)) == 507
        revisited = get_page(client, headers, limit=100, cursor=initial_cursor)
        assert revisited["total"] == 507
        assert [row["id"] for row in revisited["items"]] == visited[:100]
        assert get_page(client, headers)["total"] == 512


@pytest.mark.parametrize("query,count", [("  etalonnee   pression  ", 4), ("pressure-test", 4),
                                        ("history-project 2026-11-14", 7), ("14.11.2026", 7),
                                        ("14/11/2026 run-0001", 1), ("%_", 0)])
def test_history_searches_all_projects_scenarios_ids_and_utc_dates(tmp_path, query, count):
    with history_client(tmp_path) as (client, store, headers, _):
        seed(store)
        rows = get_page(client, headers, q=query)
        assert rows["total"] == count and len(rows["items"]) == count
        assert all(row["project_id"] == "history-project" for row in rows["items"])
        assert all(row["scenario_name"] == "Épreuve pression" for row in rows["items"] if row["scenario_id"])


def test_history_metadata_remains_live_without_repeating_ids_or_advancing_context(tmp_path):
    with history_client(tmp_path) as (client, store, headers, _):
        seed(store)
        before_project = client.get("/api/project")
        first = get_page(client, headers, limit=2, verdict="not_evaluated")
        assert first["metadata_live"] is True
        store.set_result("run-0003", "fail", "Synthetic test observation")
        second = get_page(client, headers, limit=2, verdict="not_evaluated", cursor=first["next_cursor"])
        assert second["total"] == 6
        assert [row["id"] for row in second["items"]] == ["run-0004", "run-0002"]
        assert not ({row["id"] for row in first["items"]} & {row["id"] for row in second["items"]})
        failures = get_page(client, headers, status="stopped", verdict="fail")
        assert [row["id"] for row in failures["items"]] == ["run-0003"]
        assert client.get("/api/project").content == before_project.content
        assert client.get("/api/project").headers["X-FAT-Project-Revision"] == headers["X-FAT-Project-Revision"]


@pytest.mark.parametrize("params,expected", [({"limit": 0}, 422), ({"limit": 101}, 422),
                                           ({"q": "x" * 201}, 422), ({"status": "invented"}, 422),
                                           ({"verdict": "accepted"}, 422), ({"cursor": "broken"}, 400),
                                           ({"cursor": "abc.é"}, 400), ({"extra": "x"}, 400)])
def test_history_strict_parameters_reject_invalid_requests(tmp_path, params, expected):
    with history_client(tmp_path) as (client, _, headers, _):
        assert client.get("/api/runs/page", params=params, headers=headers).status_code == expected
        assert client.get("/api/runs/page?limit=1&limit=2", headers=headers).status_code == 400


def test_history_cursor_is_signed_and_bound_to_filters_and_current_run(tmp_path):
    with history_client(tmp_path) as (client, store, headers, app):
        seed(store)
        first = get_page(client, headers, limit=2)
        cursor = first["next_cursor"]
        for changed in ({"q": "pressure"}, {"status": "completed"}, {"verdict": "fail"}, {"limit": 3}):
            assert client.get("/api/runs/page", headers=headers, params={"limit": 2, "cursor": cursor, **changed}).status_code == 409
        replacement = "0" if cursor[-1] != "0" else "1"
        assert client.get("/api/runs/page", headers=headers, params={"limit": 2, "cursor": cursor[:-1] + replacement}).status_code == 400
        assert client.get("/api/runs/page").status_code == 400
        for field in headers:
            assert client.get("/api/runs/page", headers={**headers, field: "stale"}).status_code == 409
        app.state.runtime.run_id = "run-test-context"
        assert client.get("/api/runs/page", headers=headers, params={"limit": 2, "cursor": cursor}).status_code == 409
        updated = {**headers, "X-FAT-Run-ID": "run-test-context"}
        assert client.get("/api/runs/page", headers=updated, params={"limit": 2, "cursor": cursor}).status_code == 409
        app.state.runtime.run_id = None


def test_history_workspace_switch_rejects_old_headers_and_cursor(tmp_path):
    with history_client(tmp_path) as (client, store, headers, app):
        project = seed(store, 3)
        first = get_page(client, headers, limit=1)
        with capture_archive(store, project) as snapshot:
            payload = export_archive(snapshot, project)
        token = client.get("/api/session").json()["token"]
        imported = client.post("/api/project/archive/import", headers={**headers, "X-FAT-Token": token, "Content-Type": "application/zip"}, content=payload)
        assert imported.status_code == 200
        assert app.state.workspace_id != "default"
        assert client.get("/api/runs/page", headers=headers).status_code == 409
        current = {"X-FAT-Project-ID": imported.json()["id"],
                   "X-FAT-Project-Revision": imported.headers["X-FAT-Project-Revision"], "X-FAT-Run-ID": "",
                   "X-FAT-Workspace-ID": imported.headers["X-FAT-Workspace-ID"]}
        # Even if the other expected values match, a former workspace cannot
        # download a same-ID archive restored into the newly active workspace.
        for kind in ("json", "csv", "report"):
            assert client.get(f"/api/runs/run-0000/{kind}", headers={**current, "X-FAT-Workspace-ID": "default"}).status_code == 409
        assert client.get("/api/runs/page", headers=current, params={"limit": 1, "cursor": first["next_cursor"]}).status_code == 409
        page = get_page(client, current)
        assert page["total"] == 3 and page["workspace_id"] == app.state.workspace_id
        assert prepare_archive(payload).run_count == 3
        assert all(json.loads(row[0])["id"] == project.id for row in app.state.store.db.execute("SELECT project_json FROM runs"))


def test_archive_keeps_every_run_beyond_legacy_history_limit(tmp_path, monkeypatch):
    from fat_studio import reporting

    # Keep this synthetic 507-report archive small; real branding has separate
    # report/distribution checks. The archive/evidence pipeline remains real.
    monkeypatch.setattr(reporting, "report_identity", lambda: ("", ""))
    with history_client(tmp_path) as (client, store, headers, _):
        project = seed(store, 507)
        assert len(client.get("/api/runs").json()) == 500
        assert get_page(client, headers)["total"] == 507
        with capture_archive(store, project) as snapshot:
            payload = export_archive(snapshot, project)
        plan = prepare_archive(payload)
        assert plan.run_count == 507
        assert {name.split("/")[1] for name, _ in plan.files if name.endswith("/evidence.json")} == {
            f"run-{index:04d}" for index in range(507)}


async def test_project_workspace_header_is_captured_before_a_concurrent_workspace_switch(tmp_path):
    app = create_app(tmp_path)
    ready, release = asyncio.Event(), asyncio.Event()
    hold = False

    async def delay_project_response(request, call_next):
        response = await call_next(request)
        if hold and request.url.path == "/api/project":
            ready.set()
            await release.wait()
        return response

    # Inner middleware holds the route's completed response before the outer
    # application boundary can add headers; a separate real request switches.
    app.user_middleware.append(Middleware(BaseHTTPMiddleware, dispatch=delay_project_response))
    async with app.router.lifespan_context(app):
        async with AsyncClient(transport=ASGITransport(app), base_url="http://127.0.0.1") as client:
            original = await client.get("/api/project")
            headers = {"X-FAT-Project-ID": original.json()["id"],
                       "X-FAT-Project-Revision": original.headers["X-FAT-Project-Revision"],
                       "X-FAT-Workspace-ID": original.headers["X-FAT-Workspace-ID"], "X-FAT-Run-ID": ""}
            payload = export_archive(app.state.store, app.state.runtime.project)
            token = (await client.get("/api/session")).json()["token"]
            hold = True
            pending = asyncio.create_task(client.get("/api/project"))
            try:
                await asyncio.wait_for(ready.wait(), timeout=5)
                imported = await client.post("/api/project/archive/import", content=payload,
                    headers={**headers, "X-FAT-Token": token, "Content-Type": "application/zip"})
                assert imported.status_code == 200
                new_workspace = app.state.workspace_id
                assert new_workspace != "default"
                assert imported.headers["X-FAT-Workspace-ID"] == new_workspace
            finally:
                release.set()
            delayed = await pending
            assert delayed.content == original.content
            assert delayed.headers["X-FAT-Project-Revision"] == original.headers["X-FAT-Project-Revision"]
            assert delayed.headers["X-FAT-Workspace-ID"] == "default"
            assert imported.headers["X-FAT-Project-Revision"] != delayed.headers["X-FAT-Project-Revision"]
