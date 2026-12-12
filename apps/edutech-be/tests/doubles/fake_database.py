"""In-memory fakes for the SQLAlchemy connection and engine."""

from collections.abc import Generator, Sequence
from contextlib import contextmanager
from typing import Any


class FakeResult:
    """Answers the calls SqlAuthStore makes on a result. Rows are plain dicts."""

    def __init__(self, rows: Sequence[Any] = ()) -> None:
        """Hold the rows that this fake result returns."""
        self._rows = list(rows)

    def first(self) -> Any | None:
        """Return the first row, or None."""
        return self._rows[0] if self._rows else None

    def mappings(self) -> "FakeResult":
        """Return this result, since the rows are already mappings."""
        return self


class FakeConnection:
    """Records each statement and answers from a queue of canned results."""

    def __init__(self, results: Sequence[FakeResult] = ()) -> None:
        """Queue the results that execute returns, in order."""
        self.statements: list[Any] = []
        self._results = list(results)

    def execute(self, statement: Any) -> FakeResult:
        """Record the statement and return the next queued result."""
        self.statements.append(statement)
        return self._results.pop(0) if self._results else FakeResult()


class FakeEngine:
    """Hands out one FakeConnection per transaction and counts the commits."""

    def __init__(self, connection: FakeConnection) -> None:
        """Hold the connection that begin yields."""
        self._connection = connection
        self.transactions_committed = 0
        self.disposed = False

    @contextmanager
    def begin(self) -> Generator[FakeConnection]:
        """Yield the fake connection, as a transaction block would."""
        yield self._connection
        self.transactions_committed += 1

    def dispose(self) -> None:
        """Mark the engine as disposed."""
        self.disposed = True
