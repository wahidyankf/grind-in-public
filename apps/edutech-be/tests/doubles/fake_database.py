from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from typing import Any


class FakeResult:
    """Answers the calls SqlAuthStore makes on a result. Rows are plain dicts."""

    def __init__(self, rows: Sequence[Any] = ()) -> None:
        self._rows = list(rows)

    def first(self) -> Any | None:
        return self._rows[0] if self._rows else None

    def mappings(self) -> "FakeResult":
        return self


class FakeConnection:
    """Records each statement and answers from a queue of canned results."""

    def __init__(self, results: Sequence[FakeResult] = ()) -> None:
        self.statements: list[Any] = []
        self._results = list(results)

    def execute(self, statement: Any) -> FakeResult:
        self.statements.append(statement)
        return self._results.pop(0) if self._results else FakeResult()


class FakeEngine:
    """Hands out one FakeConnection per transaction and counts the commits."""

    def __init__(self, connection: FakeConnection) -> None:
        self._connection = connection
        self.transactions_committed = 0
        self.disposed = False

    @contextmanager
    def begin(self) -> Iterator[FakeConnection]:
        yield self._connection
        self.transactions_committed += 1

    def dispose(self) -> None:
        self.disposed = True
