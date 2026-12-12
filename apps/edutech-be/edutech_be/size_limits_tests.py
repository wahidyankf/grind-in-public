"""Size limits: files hold at most 300 lines, and functions at most 50."""

import ast
from collections.abc import Iterator
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parents[1]
CHECKED_DIRECTORIES = ("edutech_be", "tests", "migrations")
MAX_FILE_LINES = 300
MAX_FUNCTION_LINES = 50


def _python_files() -> Iterator[Path]:
    for directory in CHECKED_DIRECTORIES:
        yield from sorted((APP_ROOT / directory).rglob("*.py"))


def _oversized_files() -> list[str]:
    found: list[str] = []
    for path in _python_files():
        lines = len(path.read_text(encoding="utf-8").splitlines())
        if lines > MAX_FILE_LINES:
            found.append(f"{path.relative_to(APP_ROOT)} has {lines} lines")
    return found


def _oversized_functions() -> list[str]:
    found: list[str] = []
    for path in _python_files():
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        for node in ast.walk(tree):
            if not isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
                continue
            end = node.end_lineno or node.lineno
            length = end - node.lineno + 1
            if length > MAX_FUNCTION_LINES:
                found.append(
                    f"{path.relative_to(APP_ROOT)}:{node.lineno} {node.name} "
                    f"has {length} lines"
                )
    return found


def test_every_file_stays_within_the_line_limit() -> None:
    """Source and test files hold at most 300 lines."""
    assert _oversized_files() == []


def test_every_function_stays_within_the_line_limit() -> None:
    """Functions hold at most 50 lines."""
    assert _oversized_functions() == []
