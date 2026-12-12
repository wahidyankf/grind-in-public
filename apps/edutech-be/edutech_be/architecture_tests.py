"""Layer boundaries for edutech_be, read from the import graph of each module.

Dependencies point inward only: domain, then application, then the adapters at the edge.
The composition root (main.py and config.py) is the one place that imports outbound
adapters. These tests read source files; they start no process and read no environment.
"""

import ast
import sys
from collections.abc import Iterator
from pathlib import Path

import pytest

PACKAGE = "edutech_be"
PACKAGE_ROOT = Path(__file__).resolve().parent
COMPOSITION_MODULES = {"main", "config"}
LAYER_PACKAGES = (
    "domain",
    "application",
    "adapters/outbound",
    "adapters/inbound",
)
# Standard-library modules the domain and the application may import. Each one
# computes or describes a value. None reads the clock, the environment, files,
# the network, or randomness.
PURE_STDLIB = frozenset(
    {
        "__future__",
        "abc",
        "collections",
        "contextlib",
        "dataclasses",
        "datetime",
        "enum",
        "functools",
        "itertools",
        "re",
        "typing",
        "uuid",
    }
)
# Calls that read the wall clock. The domain and the application take a time as a
# parameter, and reach a clock only through a port such as `ports.now()`.
CLOCK_CALLS = frozenset({"now", "utcnow", "today"})
CLOCK_CLASSES = frozenset({"datetime", "date"})


def _module_name(path: Path) -> str:
    relative = path.relative_to(PACKAGE_ROOT.parent).with_suffix("")
    parts = list(relative.parts)
    if parts[-1] == "__init__":
        parts.pop()
    return ".".join(parts)


def _production_modules() -> Iterator[Path]:
    for path in sorted(PACKAGE_ROOT.rglob("*.py")):
        if path.name.endswith("_tests.py") or path.name == "conftest.py":
            continue
        yield path


def _imports(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    found: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            found.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            found.add(node.module)
    return found


def _is_stdlib(name: str) -> bool:
    return name.split(".")[0] in sys.stdlib_module_names


def _inside(name: str, prefix: str) -> bool:
    return name == prefix or name.startswith(prefix + ".")


def _violations(
    layer: str, allowed_internal: tuple[str, ...], allow_third_party: bool
) -> list[str]:
    found: list[str] = []
    for path in _production_modules():
        module = _module_name(path)
        if not _inside(module, f"{PACKAGE}.{layer}"):
            continue
        for imported in sorted(_imports(path)):
            if _is_stdlib(imported) or any(
                _inside(imported, p) for p in allowed_internal
            ):
                continue
            if imported.split(".")[0] == PACKAGE or not allow_third_party:
                found.append(f"{module} imports {imported}")
    return found


def test_every_layer_package_exists() -> None:
    """Every layer package exists."""
    missing = [
        p for p in LAYER_PACKAGES if not (PACKAGE_ROOT / p / "__init__.py").is_file()
    ]
    assert missing == []


def test_domain_imports_only_the_standard_library_and_itself() -> None:
    """The domain imports only the standard library and itself."""
    assert _violations("domain", (f"{PACKAGE}.domain",), allow_third_party=False) == []


def test_application_imports_only_domain_and_its_own_ports() -> None:
    """The application imports only the domain and its own ports."""
    assert (
        _violations(
            "application",
            (f"{PACKAGE}.domain", f"{PACKAGE}.application"),
            allow_third_party=False,
        )
        == []
    )


def test_inbound_adapters_reach_the_application_layer_not_outbound_adapters() -> None:
    """Inbound adapters use the application layer, not outbound adapters."""
    found = _violations(
        "adapters/inbound".replace("/", "."),
        (f"{PACKAGE}.domain", f"{PACKAGE}.application", f"{PACKAGE}.adapters.inbound"),
        allow_third_party=True,
    )
    assert found == []


def test_outbound_adapters_never_import_inbound_adapters_or_the_composition_root() -> (
    None
):
    """Outbound adapters never import inbound adapters or the composition root."""
    found = _violations(
        "adapters.outbound",
        (
            f"{PACKAGE}.domain",
            f"{PACKAGE}.application",
            f"{PACKAGE}.adapters.outbound",
        ),
        allow_third_party=True,
    )
    assert found == []


def test_only_the_composition_root_imports_outbound_adapters() -> None:
    """Only the composition root imports outbound adapters."""
    offenders: list[str] = []
    for path in _production_modules():
        module = _module_name(path)
        if _inside(module, f"{PACKAGE}.adapters.outbound"):
            continue
        if module.split(".")[-1] in COMPOSITION_MODULES and module.count(".") == 1:
            continue
        for imported in _imports(path):
            if _inside(imported, f"{PACKAGE}.adapters.outbound"):
                offenders.append(f"{module} imports {imported}")
    assert offenders == []


@pytest.mark.parametrize("module", ["domain", "application"])
def test_inner_layers_never_import_the_composition_root(module: str) -> None:
    """Inner layers never import the composition root."""
    found = [
        f"{_module_name(p)} imports {i}"
        for p in _production_modules()
        if _inside(_module_name(p), f"{PACKAGE}.{module}")
        for i in _imports(p)
        if i in {f"{PACKAGE}.main", f"{PACKAGE}.config"}
    ]
    assert found == []


def _clock_calls(path: Path) -> list[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    found: list[str] = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        function = node.func
        if (
            isinstance(function, ast.Attribute)
            and function.attr in CLOCK_CALLS
            and isinstance(function.value, ast.Name)
            and function.value.id in CLOCK_CLASSES
        ):
            found.append(f"{path.name}:{node.lineno} calls {function.attr}")
    return found


@pytest.mark.parametrize("layer", ["domain", "application"])
def test_inner_layers_import_only_pure_standard_library(layer: str) -> None:
    """Domain and application import no standard-library module that does I/O."""
    found = [
        f"{_module_name(p)} imports {i}"
        for p in _production_modules()
        if _inside(_module_name(p), f"{PACKAGE}.{layer}")
        for i in _imports(p)
        if _is_stdlib(i) and i.split(".")[0] not in PURE_STDLIB
    ]
    assert found == []


@pytest.mark.parametrize("layer", ["domain", "application"])
def test_inner_layers_read_no_clock(layer: str) -> None:
    """Domain and application take the time as a parameter and never read it."""
    found = [
        finding
        for p in _production_modules()
        if _inside(_module_name(p), f"{PACKAGE}.{layer}")
        for finding in _clock_calls(p)
    ]
    assert found == []
