"""Workspace discovery is passive, including damaged or linked inactive entries."""

import json
import os
from pathlib import Path
import subprocess
import sys

from fastapi.testclient import TestClient
import pytest

from fat_studio.app import create_app
from fat_studio.models import Project
from fat_studio.storage import Store
from fat_studio.workspaces import active_workspace, list_workspaces, workspace_path


INACTIVE_ID = "w-" + "1" * 32


def write_workspace(path: Path, project_id="saved-project", name="Projet conservé"):
    (path / "projects").mkdir(parents=True)
    project = Project(id=project_id, name=name)
    (path / "last-project.json").write_text(json.dumps({"id": project.id}), encoding="utf-8")
    (path / "projects" / f"{project.id}.json").write_text(project.model_dump_json(), encoding="utf-8")
    return project


@pytest.mark.parametrize("pointer", [[], None, {}, {"id": 3}, {"id": []}, {"id": "../elsewhere"}])
def test_invalid_inactive_pointer_does_not_hide_active_workspace_or_repair_files(tmp_path, pointer):
    write_workspace(tmp_path)
    inactive = tmp_path / "workspaces" / INACTIVE_ID
    write_workspace(inactive)
    pointer_path = inactive / "last-project.json"
    pointer_path.write_text(json.dumps(pointer), encoding="utf-8")
    before = {path: path.read_bytes() for path in inactive.rglob("*") if path.is_file()}

    rows = list_workspaces(tmp_path, "default")

    assert rows[0] == dict(id="default", name="Projet conservé", path=str(tmp_path),
                           active=True, project_id="saved-project")
    assert rows[1]["id"] == INACTIVE_ID and rows[1]["project_id"] is None
    assert rows[1]["error"] == "Dossier illisible ; conservé intact."
    assert not rows[1]["active"]
    assert {path: path.read_bytes() for path in inactive.rglob("*") if path.is_file()} == before


@pytest.mark.parametrize("document", [[], None, {"id": "saved-project", "name": []},
                                      {"id": "different-project", "name": "Wrong identity"}])
def test_invalid_inactive_project_is_identified_without_losing_other_entries(tmp_path, document):
    write_workspace(tmp_path)
    inactive = tmp_path / "workspaces" / INACTIVE_ID
    write_workspace(inactive)
    project_path = inactive / "projects" / "saved-project.json"
    project_path.write_text(json.dumps(document), encoding="utf-8")
    before = project_path.read_bytes()

    rows = list_workspaces(tmp_path, "default")

    assert rows[0]["active"] and rows[0]["project_id"] == "saved-project"
    assert rows[1]["project_id"] is None and "error" in rows[1]
    assert project_path.read_bytes() == before


def test_http_workspace_discovery_survives_corrupt_inactive_directory(tmp_path):
    with TestClient(create_app(tmp_path), base_url="http://127.0.0.1") as client:
        state_before = client.get("/api/state").json()
        project_before = client.get("/api/project").json()
        inactive = tmp_path / "workspaces" / INACTIVE_ID
        inactive.mkdir(parents=True)
        (inactive / "last-project.json").write_text("[]", encoding="utf-8")

        response = client.get("/api/workspaces")

        assert response.status_code == 200
        rows = response.json()
        assert rows[0]["active"] and rows[0]["project_id"] == project_before["id"]
        assert rows[1]["id"] == INACTIVE_ID and "error" in rows[1]
        state_after = client.get("/api/state").json()
        assert {key: value for key, value in state_after.items() if key != "wall_time"} == {
            key: value for key, value in state_before.items() if key != "wall_time"}
        assert client.get("/api/project").json() == project_before
        assert (inactive / "last-project.json").read_text(encoding="utf-8") == "[]"


def test_listing_does_not_recover_or_change_inactive_run_evidence(tmp_path):
    write_workspace(tmp_path)
    inactive = tmp_path / "workspaces" / INACTIVE_ID
    store = Store(inactive)
    try:
        project = Project(id="inactive", name="Essai interrompu conservé")
        store.save_project(project)
        store.start_run("run-retained", project, None, {"mode": "demo"})
    finally:
        store.close()
    before = {path: path.read_bytes() for path in inactive.rglob("*") if path.is_file()}

    rows = list_workspaces(tmp_path, "default")

    assert rows[1] == dict(id=INACTIVE_ID, name=project.name, path=str(inactive), active=False, project_id=project.id)
    assert {path: path.read_bytes() for path in inactive.rglob("*") if path.is_file()} == before


@pytest.mark.parametrize("value", [None, 7, []])
def test_active_workspace_rejects_non_text_identity_as_a_validation_error(tmp_path, value):
    pointer = tmp_path / "active-workspace.json"
    pointer.write_text(json.dumps({"version": 1, "id": value}), encoding="utf-8")
    before = pointer.read_bytes()
    with pytest.raises(ValueError, match="Identifiant"):
        active_workspace(tmp_path)
    assert pointer.read_bytes() == before


@pytest.mark.parametrize("location", ["workspace", "projects"])
def test_linked_inactive_directories_are_listed_as_unavailable_without_following(tmp_path, location):
    root = tmp_path / "data"
    write_workspace(root)
    inactive = root / "workspaces" / INACTIVE_ID
    target = tmp_path / "external"
    write_workspace(target, name="External must not be displayed")
    if location == "workspace":
        link, destination = inactive, target
    else:
        inactive.mkdir(parents=True)
        (inactive / "last-project.json").write_text('{"id":"saved-project"}', encoding="utf-8")
        link, destination = inactive / "projects", target / "projects"
    link.parent.mkdir(parents=True, exist_ok=True)
    if sys.platform == "win32":
        command = ("$ErrorActionPreference = 'Stop'; "
                   "New-Item -ItemType Junction -Path $env:FAT_TEST_WORKSPACE_LINK "
                   "-Target $env:FAT_TEST_WORKSPACE_TARGET | Out-Null")
        result = subprocess.run(["powershell.exe", "-NoLogo", "-NoProfile", "-NonInteractive", "-Command", command],
                                env={**os.environ, "FAT_TEST_WORKSPACE_LINK": str(link),
                                     "FAT_TEST_WORKSPACE_TARGET": str(destination)},
                                capture_output=True, timeout=15)
        assert result.returncode == 0, result.stderr
        assert link.is_junction()
    else:
        link.symlink_to(destination, target_is_directory=True)
    before = {path: path.read_bytes() for path in target.rglob("*") if path.is_file()}
    try:
        rows = list_workspaces(root, "default")
        assert rows[0]["active"] and rows[0]["name"] == "Projet conservé"
        assert rows[1]["path"] == str(inactive)
        assert "error" in rows[1] and rows[1]["project_id"] is None
        assert "External" not in rows[1]["name"]
        if location == "workspace":
            with pytest.raises(ValueError, match="liens"):
                workspace_path(root, INACTIVE_ID)
        assert {path: path.read_bytes() for path in target.rglob("*") if path.is_file()} == before
    finally:
        # Remove only this fixture's link, never the target directory or its files.
        if link.is_junction():
            link.rmdir()
        elif link.is_symlink():
            link.unlink()
