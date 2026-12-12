# Adapters

Code at the edge of the hexagon. `inbound/` translates HTTP requests into application calls. `outbound/` implements the
ports against Argon2, SHA-256 token hashes, SQLAlchemy, and Alembic. An adapter never imports another adapter. The
composition root in `edutech_be/main.py` is the only place that wires them together.
