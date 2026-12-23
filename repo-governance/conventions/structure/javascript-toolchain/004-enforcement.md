---
description: >-
  Ordered continuation of JavaScript Toolchain Convention, covering how each rule is enforced.
when_to_use: >-
  Use after the parent entrypoint routes to this ordered module.
---

# JavaScript Toolchain — Enforcement

[Back to JavaScript Toolchain Convention](../javascript-toolchain.md)

| Rules         | Disposition    | Enforced by                                                  |
| ------------- | -------------- | ------------------------------------------------------------ |
| 1-3, 6, 8, 14 | gated          | a `js-toolchain` check on the pull-request surface           |
| 4             | partly covered | `js-toolchain` checks install shape, retirement, and keys    |
| 13            | partly covered | `js-toolchain` checks headings and reasons; fit is reviewed  |
| 5             | gated          | the pull-request audit gate, `js-audit`                      |
| 7             | gated          | an `oxlint` check on the pull-request surface                |
| 9, 10         | gated          | `format-staged`, which runs oxfmt, and the `oxfmt --check`   |
| 11            | partly covered | `js-toolchain` rejects competing formatters; review the rest |
| 12            | unenforced     | by decision: a reviewer judges the document's subject        |
| 15            | gated          | `js-toolchain` for the pin and options, `js-typecheck`       |

A gated rule is enforced once its check exists. Until then, review holds it, and the declaration names the check.
