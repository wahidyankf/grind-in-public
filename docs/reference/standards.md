---
description: >-
  Records which ose-rules code and test standards this repository adopted, and at which commit.
when_to_use: >-
  Use when adopting a code or test standard from the catalog, or when asking where a test or gate convention came from.
---

# Standards

This repository adopts the ose-rules standard at commit `a689f46`, which conforms the catalog to the test and gate
contract. It follows these modules:

- Test-and-gate contract: the gate registry in `repo-config.yml`, and the `quality-gate` job that requires every
  pull-request entry.
- Hermetic unit tests: the lint configuration of `edutech-be`, `edutech-web`, and `knowledge-base-be` rejects access to
  the host, such as the network and processes, from unit tests.
- Behaviour binding: Gherkin corpora under `specs/`, bound to tests by `@scenario` lines and checked by
  `behaviour-coverage`.
- Public-safety scanner: the copy under `scripts/public-safety/`, with its own README beside it.
