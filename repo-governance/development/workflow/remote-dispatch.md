---
description: >-
  States when compute may be sent to another machine, the lifecycle each dispatch follows, and the confidentiality rules
  that bind it.
when_to_use: >-
  Use when dispatching compute to another controlled machine, or when reviewing whether a dispatch was admitted.
---

# Remote Dispatch

Adapted by explicit copy from the shared catalog (commit `3fc68b4`). Compute goes only to machines that this machine's
[local agent context](../../conventions/structure/local-agent-context.md) lists, so targets have one validated,
uncommitted source and this repository names none. This repository pins no HIPPO; the HIPPO readings below come from the
HIPPO that the machine itself has.

## Targets

- Targets come only from the `machines` that `./rhino context list` prints on this machine. Never guess a host or an
  alias, and never read the local file directly. Choose by `when_to_use`, connect with the entry's `ssh` value, and work
  under its `path`. (RD-A1, unenforced by decision: only dispatch evidence kept on the machine shows which listing
  governed a past dispatch.)
- Dispatch must not happen when the listing prints `context: none` or `machines: none`, or when `context list` exits
  non-zero because the file is invalid or the command is unavailable. The attempt ends with a recorded refusal, and no
  session, worktree, artifact, or compute starts on a target. (RD-A2, gated by `remote-dispatch-refusal`: this rule must
  keep each refusal case.)
- Never dispatch to this machine, which the listing reports as `self`. Where it reports no `self`, confirm the target's
  hostname differs before the first remote step. (RD-A3, unenforced by decision: only a live listing and target say
  which entry is this machine.)

## Lifecycle

- Dispatch only when the most recent local HIPPO reading before dispatch is non-normal, with that reading recorded. A
  machine with no HIPPO reading does not dispatch. (RD-B1, unenforced by decision: it needs the live local status.)
- Immediately before any remote work, a fresh target query must read normal. (RD-B2, unenforced by decision: it needs a
  live query of another host.)
- Remote compute carries exactly one HIPPO boundary, placed on the target host: one target-side admission, or an
  already-guarded target script supplying it, and no second local or nested boundary. (RD-B3, unenforced by decision:
  review compares the transcript with the target's admission evidence.)
- Remove each artifact a dispatched task creates on the target once the step that needed it ends. After the work, remove
  the task's worktree and branch. List the target's temporary files, worktrees, containers, and disk use before the
  first remote step and after teardown. Never remove what existed before the task or what another session made. (RD-B4,
  unenforced by decision: the state exists only on the target.)
- Each dispatch has one dispatch record naming the dispatch and listing what it created and what teardown left. Write it
  before remote work and delete it last, only once nothing it lists remains. (RD-B5, unenforced by decision: it needs
  the target's own listing.)
- Dispatch-created worktrees count toward any max-worktree cap that applies, and a dispatch waits when the cap is full.
  (RD-B6, unenforced by decision: active worktrees live only on their hosts.)
- Clean up state on a target only when it is proven unused: confirm that no live session or process uses it, remove only
  those items, and report them. Cleaning by age alone never suffices. (RD-B7, unenforced by decision: live use needs the
  target's own listing.)

## Confidentiality

[No Secrets in Tracked Files](../../conventions/security/no-secrets-in-tracked-files.md), [No Machine-Specific
Values][catalog-no-machine-specific-values], and [Public Outbound Safety][catalog-public-outbound-safety] bind every
committed or published artifact touching this rule. No listed name, path, or host is ever copied into one.

## Enforcement

RD-A2 is gated; every other statement above is unenforced by decision, with its reason beside it.

[catalog-no-machine-specific-values]:
  https://github.com/wahidyankf/ose-rules/blob/3fc68b4ccc2b0a4920e5a3b0ea8c794ad9d80b7f/repo-governance/conventions/security/no-machine-specific-values.md
[catalog-public-outbound-safety]:
  https://github.com/wahidyankf/ose-rules/blob/3fc68b4ccc2b0a4920e5a3b0ea8c794ad9d80b7f/repo-governance/conventions/security/public-outbound-safety.md
