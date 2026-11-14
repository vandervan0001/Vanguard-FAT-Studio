"""Local project directories and staged archive restoration, independent of target policy."""
from __future__ import annotations

import json
from pathlib import Path
import re
import tempfile
import uuid

from .archive import restore_archive
from .models import Project
from .security import atomic_json, safe_id
from .storage import Store


def workspace_path(root: Path, id: str) -> Path:
    root = root.resolve()
    if id == "default":
        return root
    if not isinstance(id, str) or not re.fullmatch(r"w-[0-9a-f]{32}", id):
        raise ValueError("Identifiant d'espace local invalide.")
    parent = root / "workspaces"
    path = parent / id
    if parent.is_symlink() or parent.is_junction() or path.is_symlink() or path.is_junction():
        raise ValueError("Les liens de dossier ne sont pas acceptés pour un espace restauré.")
    if not path.resolve().is_relative_to(root):
        raise ValueError("Espace hors du répertoire de données.")
    return path


def active_workspace(root: Path) -> str:
    pointer = root / "active-workspace.json"
    if not pointer.exists():
        return "default"
    value = json.loads(pointer.read_text(encoding="utf-8"))
    if not isinstance(value, dict) or set(value) != {"version", "id"} or type(value["version"]) is not int or value["version"] != 1:
        raise ValueError("Pointeur d'espace local invalide ; les dossiers sont conservés.")
    path = workspace_path(root, value["id"])
    if not path.is_dir():
        raise ValueError("Espace local absent ; les autres dossiers sont conservés.")
    return value["id"]


def select_workspace(root: Path, id: str) -> None:
    if not workspace_path(root, id).is_dir():
        raise ValueError("Espace local absent.")
    atomic_json(root / "active-workspace.json", dict(version=1, id=id))


def workspace_summary(root: Path, id: str, active_id: str) -> dict:
    path = workspace_path(root, id)
    pointer_path = path / "last-project.json"
    projects_path = path / "projects"
    if any(item.is_symlink() or item.is_junction() for item in (pointer_path, projects_path)):
        raise ValueError("Lien de projet refusé.")
    pointer = json.loads(pointer_path.read_text(encoding="utf-8"))
    if not isinstance(pointer, dict) or not isinstance(pointer.get("id"), str):
        raise ValueError("Le fichier last-project.json doit contenir un identifiant de projet texte.")
    project_id = safe_id(pointer["id"])
    project_path = projects_path / (project_id + ".json")
    if project_path.is_symlink() or project_path.is_junction():
        raise ValueError("Lien de projet refusé.")
    project = Project.model_validate_json(project_path.read_text(encoding="utf-8"))
    if project.id != project_id:
        raise ValueError("L'identifiant interne du projet ne correspond pas au nom du fichier.")
    return dict(id=id, name=project.name, path=str(path), active=id == active_id, project_id=project_id)


def list_workspaces(root: Path, active_id: str) -> list[dict]:
    root = root.resolve()
    ids = ["default"]
    parent = root / "workspaces"
    if parent.is_symlink() or parent.is_junction():
        raise ValueError("Répertoire d'espaces lié refusé.")
    if parent.is_dir():
        ids.extend(path.name for path in sorted(parent.iterdir()) if re.fullmatch(r"w-[0-9a-f]{32}", path.name)
                   and (path.is_symlink() or path.is_junction() or path.is_dir()))
    results = []
    for id in ids:
        try:
            results.append(workspace_summary(root, id, active_id))
        except (ValueError, OSError, KeyError):
            # A corrupt inactive directory does not replace or hide the active one.
            # Display the local entry without resolving a refused link again.
            path = root if id == "default" else parent / id
            results.append(dict(id=id, name="Espace à vérifier", path=str(path), active=id == active_id,
                                project_id=None, error="Dossier illisible ; conservé intact."))
    return results


def restore_workspace(root: Path, plan) -> tuple[str, Path]:
    parent = root / "workspaces"
    workspace_path(root, "w-" + "0" * 32)  # Validate parent boundaries before mkdir/staging.
    parent.mkdir(parents=True, exist_ok=True)
    id = "w-" + uuid.uuid4().hex
    destination = workspace_path(root, id)
    with tempfile.TemporaryDirectory(prefix=".fat-stage-", dir=parent) as staging:
        staged = Path(staging) / "project"
        store = Store(staged)
        try:
            restore_archive(store, plan)
        finally:
            store.close()
        if destination.exists():
            raise ValueError("Un espace existe déjà à cette destination.")
        staged.rename(destination)
    return id, destination
