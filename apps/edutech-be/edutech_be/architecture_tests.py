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
# computes or describes a value. None reads the clock, the environment, files, or
# the network. uuid is listed for its UUID type; its uuid4 call is caught below.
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
# Calls that read the wall clock or draw a random id. The domain and the application
# take a time and an id as parameters, and get a clock only through a port such as
# `ports.now()`.
CLOCK_AND_RANDOM_CALLS = frozenset(
    {
        "datetime.datetime.now",
        "datetime.datetime.utcnow",
        "datetime.datetime.today",
        "datetime.date.today",
        "uuid.uuid4",
    }
)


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


def _bound_names(tree: ast.Module) -> dict[str, str]:
    """Map each name an import binds to the dotted name it stands for."""
    bound: dict[str, str] = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                if alias.asname:
                    bound[alias.asname] = alias.name
                else:
                    head = alias.name.split(".")[0]
                    bound[head] = head
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            for alias in node.names:
                bound[alias.asname or alias.name] = f"{node.module}.{alias.name}"
    return bound


def _dotted_name(node: ast.expr) -> str | None:
    """Return `a.b.c` for an attribute chain that starts at a plain name, or None."""
    parts: list[str] = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    if not isinstance(node, ast.Name):
        return None
    parts.append(node.id)
    return ".".join(reversed(parts))


def _clock_and_random_calls(path: Path) -> list[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    bound = _bound_names(tree)
    found: list[str] = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        dotted = _dotted_name(node.func)
        if dotted is None:
            continue
        head, _, rest = dotted.partition(".")
        qualified = bound.get(head, head) + (f".{rest}" if rest else "")
        if qualified in CLOCK_AND_RANDOM_CALLS:
            found.append(f"{path.name}:{node.lineno} calls {qualified}")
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
def test_inner_layers_read_no_clock_or_draw_random_ids(layer: str) -> None:
    """Domain and application never read the clock or draw a random id."""
    found = [
        finding
        for p in _production_modules()
        if _inside(_module_name(p), f"{PACKAGE}.{layer}")
        for finding in _clock_and_random_calls(p)
    ]
    assert found == []
