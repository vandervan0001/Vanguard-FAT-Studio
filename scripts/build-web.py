#!/usr/bin/env python3
"""Copy the Vite production output into the Python package, without a CDN."""

from html.parser import HTMLParser
from pathlib import Path
import shutil
import sys
import tempfile
from urllib.parse import unquote, urlsplit


def check_directory(root: Path, directory: Path) -> None:
    current = root
    for part in directory.relative_to(root).parts:
        current = current / part
        if current.is_symlink() or current.is_junction() or not current.resolve().is_relative_to(root):
            raise ValueError(f"Refus d’un lien ou d’un chemin sortant du dépôt : {current}")
        if current.exists() and not current.is_dir():
            raise ValueError(f"Refus d’un chemin qui n’est pas un dossier : {current}")


class AssetReferences(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references: list[str] = []

    def handle_starttag(self, tag, attrs):
        attribute = "href" if tag == "link" else "src" if tag in {"script", "img", "source", "video", "audio"} else None
        for name, value in attrs:
            if name == attribute and value:
                self.references.append(value)
            if tag == "base" and name == "href":
                raise ValueError("Refus d’une base HTML qui modifierait les chemins des ressources.")


def validate_source(source: Path) -> None:
    index = source / "index.html"
    if not index.is_file():
        raise ValueError("Interface absente. Exécuter npm ci puis npm run build dans frontend/.")
    pending = [source]
    while pending:
        for path in pending.pop().iterdir():
            if path.is_symlink() or path.is_junction():
                raise ValueError(f"Refus d’une ressource liée dans l’interface : {path}")
            if path.is_dir():
                pending.append(path)
            elif not path.is_file():
                raise ValueError(f"Ressource d’interface non régulière : {path}")
    parser = AssetReferences()
    parser.feed(index.read_text(encoding="utf-8"))
    for reference in parser.references:
        url = urlsplit(reference)
        if url.scheme == "data":
            continue
        if url.scheme or url.netloc:
            raise ValueError(f"Ressource d’interface non locale : {reference}")
        if not url.path:
            continue
        name = unquote(url.path).lstrip("/")
        asset = source / name
        if ("\\" in name or "\x00" in name or not asset.resolve().is_relative_to(source.resolve())
                or not asset.is_file()):
            raise ValueError(f"Ressource d’interface absente ou hors du bundle : {reference}")


def build_web(root: Path) -> None:
    root = root.resolve()
    source = root / "frontend" / "dist"
    destination = root / "fat_studio" / "web"
    build_cache = root / "build" / "lib" / "fat_studio" / "web"
    for directory in (source, destination, build_cache):
        check_directory(root, directory)
    validate_source(source)
    destination.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=".web-build-", dir=destination.parent))
    previous = staging / "previous"
    installed = False
    try:
        candidate = staging / "candidate"
        shutil.copytree(source, candidate)
        validate_source(candidate)
        # Nothing served or cached is removed before a complete copy is ready.
        for directory in (destination, build_cache):
            check_directory(root, directory)
        if build_cache.exists():
            shutil.rmtree(build_cache)
        try:
            if destination.exists():
                destination.rename(previous)
            candidate.rename(destination)
            installed = True
        except BaseException:
            # A rename can finish just before Ctrl+C is delivered. Inspect the
            # actual paths, including cancellation while moving the old bundle.
            if previous.exists() and not destination.exists():
                previous.rename(destination)
            raise
    finally:
        # Never delete the only previous copy after an error or cancellation,
        # even if rollback itself was interrupted before it could return.
        if not installed and previous.exists():
            print(f"Ancien bundle conservé dans : {previous}", file=sys.stderr)
        else:
            shutil.rmtree(staging)
    print(f"Interface locale intégrée : {destination}")


if __name__ == "__main__":
    try:
        build_web(Path(__file__).resolve().parents[1])
    except (OSError, ValueError) as exc:
        print(str(exc), file=sys.stderr)
        raise SystemExit(1)
