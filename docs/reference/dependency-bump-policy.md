---
description: >-
  Requires every dependency, runtime, toolchain, and base image bump to pin one exact version chosen by the
  long-term-support, sixty-day soak, or security waiver path, cleared against vulnerability sources under a written
  cutoff date.
when_to_use: >-
  Use when bumping a dependency, runtime, toolchain, base image, or pipeline action version, or when reviewing a change
  that does.
---

# Dependency Bump Policy

Every bump meets three constraints before it merges: an exact pin, so every install reproduces it; a stability path, so
a fresh release's breakage profile is known before it is adopted; and vulnerability clearance, so known vulnerabilities
are patched rather than inherited.

## Classify, Then Take the Newest Eligible Version

Classify each package, runtime, toolchain, base image, and pipeline action into one path, then pin the most recent
version that path allows. A person classifies an update bot's bump on one path before it merges.

- Long-term support: the upstream designates a long-term-support line. Take the latest patch on that line, whatever its
  age, if it is vulnerability-clean.
- Soak: there is no long-term-support line. Take the latest vulnerability-clean version released at least 60 days before
  the bump date.
- Security waiver: no version is both past the soak and vulnerability-clean. Take the most recent version that patches
  the vulnerabilities, or the security-recommended long-term-support release.

The owner's direction of 2026-12-19 sets a seven-day floor and an advisory check, not the soak, for the toolchain pins:
pnpm, oxlint, oxlint-tsgolint, oxfmt, mise, and typescript. A later bump of one of them is judged by that floor and the
advisory check. A long-term-support line already carries the upstream's own soak. The 60 days are the minimum window for
a community to surface regressions and security issues, and they cover the next monthly patch cycle.

## Write the Cutoff Down

For every bump, record the bump date, the cutoff date (the bump date minus 60 days), and that soak-path versions must be
released on or before the cutoff. When a bump takes more than 60 days to merge, the cutoff has moved: rerun eligibility
before the final merge.

## Clear Every Selected Version

Check each selected version, on every path, against the national vulnerability database, the advisory databases for its
ecosystem, and the project's own security notices. Record one result per package in the pull request description:

| Result          | Means                                                         |
| --------------- | ------------------------------------------------------------- |
| clear           | no vulnerability was on record for this release when checked  |
| clear, patch-of | this release is the fix for each vulnerability listed with it |
| waiver          | the security waiver path applied                              |

## A Waiver Is a Durable Record

A waiver names the package and the pinned version, each vulnerability with a link to its advisory and its severity, the
pinned version's release date, a brief justification, and who applied it. It is kept in the waiver register in
`pnpm-workspace.yaml`, so the exception outlives the change that made it. The owner approves each waiver before the
version is pinned.

## Pin Exactly

Every version specification is an exact string: no range operator, no `latest`, no wildcard. Workspace-internal
references, lockfiles the tooling maintains, and type-only development dependencies with no security surface are outside
this rule.

| Where                              | Required form                                               |
| ---------------------------------- | ----------------------------------------------------------- |
| package manifest dependencies      | an exact version                                            |
| runtime and toolchain version pins | an exact version                                            |
| container base images              | an exact tag, with a digest preferred for production images |
| hosted pipeline actions            | a pinned major version, or an exact commit                  |

A range installs whatever was newest when the install ran, which is a version nobody reviewed.

## Enforcement

The `js-toolchain` gate checks the pnpm pin, the lockfile, the seven-day floor, and the exact `typescript` pin. The
`js-audit` gate runs `pnpm audit` on every pull request. Review checks the other exact pins and the cutoff record.
