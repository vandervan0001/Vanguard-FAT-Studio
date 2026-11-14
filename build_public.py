"""Setuptools hooks: no implicit discovery or cached private payload in releases."""

from pathlib import Path
import sys

from setuptools.command.build_py import build_py
from setuptools.command.sdist import sdist

sys.path.insert(0, str(Path(__file__).resolve().parent))
from public_distribution import (  # noqa: E402
    ROOT, check_content, checked_file, is_allowed, load_policy, selected_files, validate_source_payload,
)


class PublicBuildPy(build_py):
    def run(self):
        selected_files(ROOT, "wheel")
        super().run()
        policy = load_policy(ROOT)
        build_root = Path(self.build_lib).resolve()
        payload = {}
        for path in build_root.rglob("*"):
            if not path.is_file():
                continue
            name = path.relative_to(build_root).as_posix()
            if not is_allowed(name, policy["wheel_files"], policy.get("wheel_patterns", [])):
                raise ValueError("Unexpected cached build payload: " + name)
            content = checked_file(build_root, name).read_bytes()
            check_content(name, content)
            payload[name] = content
        validate_source_payload(ROOT, payload)


class PublicSdist(sdist):
    def make_release_tree(self, base_dir, files):
        # Egg-info SOURCES can remember old files; never use it as a release allowlist.
        names = selected_files(ROOT, "source")
        super().make_release_tree(base_dir, names)
