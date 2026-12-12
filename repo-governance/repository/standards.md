---
description: >-
  Records which ose-rules standards and artifacts this repository adopted, and at which commits.
when_to_use: >-
  Use when adopting from the catalog, or when asking where a rule, agent, or skill came from.
---

# Standards

This repository adopts the ose-rules standard at commit `a689f46`, which conforms the catalog to the test and gate
contract. It follows these modules:

- Test-and-gate contract: the gate registry in `repo-config.yml`, and the `quality-gate` job that requires every
  pull-request entry.
- Hermetic unit tests: the lint configuration of `edutech-be`, `edutech-web`, and `knowledge-base-be` rejects access to
  the host, such as the network, processes, the clock, and randomness, from unit tests.
- Behaviour binding: Gherkin corpora under `specs/`, bound to tests by `@scenario` lines and checked by
  `behaviour-coverage`.
- Public-safety scanner: the copy under `scripts/public-safety/`. Its README is excluded from the Markdown link check,
  because its links point at ose-rules files that this repository does not hold.

## Agent Surface

The agents in [agents/](../../agents/README.md), the skills in [.agents/skills/](../../.agents/skills/README.md), the
rules they cite, and the machine-local customization rules were adopted by explicit copy at ose-rules commit `3fc68b4`.
A copied rule links to the catalog at that commit for a document this repository did not adopt. No plan system was
adopted.

## Authorization

Dispatch goes only to machines that the [local agent context](../conventions/structure/local-agent-context.md) lists,
under every condition and safety rule of [Remote Dispatch](../development/workflow/remote-dispatch.md). A listing is not
permission.

Each of these needs the owner's authorization for that one operation: skipping a hook or gate; a force or
history-rewriting Git operation; deleting anything the task did not create; a merge, release, or deploy; writing in
another repository; and access to another machine, dispatch included. Production data stores stay closed to agents, as
AGENTS.md states. No adopted document grants a standing permission for any of these.

## Precedence

Where an adopted document disagrees with [AGENTS.md](../../AGENTS.md) or with a document in this directory, this
repository's rule wins. In particular:

- `exercises/` and `local-tmp/` stay personal and untracked, whatever a copied procedure says about temporary files.
- This repository tracks no environment template and pins no compute guard.
- Commits and pushes happen only when the owner asks, and every change lands through a pull request.
- A procedure that needs a plan, an agent, or a tool this repository did not adopt is not available here; say so instead
  of improvising it.
