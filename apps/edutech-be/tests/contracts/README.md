# Contracts

`openapi.json` is the OpenAPI document that `GET /openapi.json` has published. A unit test in `edutech_be/main_tests.py`
compares the served bytes with this file, so a change to the API's documented shape fails until this file changes too.
Operation descriptions are left out of the document on purpose; the handler docstrings stay in `routes.py`.
