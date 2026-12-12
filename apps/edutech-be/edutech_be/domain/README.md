# Domain

The business rules of the auth context, with no I/O. This layer holds plain values (`auth_model.py`) and pure rules
(`password_policy.py`). It imports only pure standard-library modules, which do no I/O, and itself. The architecture
test in `edutech_be/architecture_tests.py` fails the build when that changes.
