# Review instructions

Instructions for code review only. The project rules are in [AGENTS.md](AGENTS.md), which
reviewers also read through `CLAUDE.md`. This file does not repeat them; it says how to weigh
them in a review.

## What Important means here

Reserve Important for findings that would:

- break any [domain rule](AGENTS.md#domain-rules), for example: money as floats or rounded
  through floats, non-ISO weeks, totals grouped by import date instead of purchase date;
- leak receipt data: receipt content (product names, prices, OCR text, image paths) in logs,
  error messages, tests, fixtures or calls to external services;
- weaken local-only operation: backend bound to anything other than `127.0.0.1`, CORS wider
  than the Vite dev origin, Ollama reached outside this machine;
- open a security hole: SQL built by string concatenation, `dangerouslySetInnerHTML`,
  unvalidated file names or types from the import folder (path traversal);
- lose or corrupt data: schema changes without a migration path, deletes without the user's
  confirmation, writes outside a transaction where the code relies on one.

Style, naming and refactoring suggestions are Nit at most.

## Cap the nits

Report at most five Nits per review.

## Do not report

- Anything the check commands already enforce: ruff lint and format, pyright, ESLint,
  Prettier, TypeScript type errors.
- Lock files (`uv.lock`, `package-lock.json`).
- Line ending differences (CRLF vs LF) in the working tree.
- Synthetic test data that looks like a receipt. Fixtures are meant to look real; report them
  only if they appear to come from a real receipt.

## Always check

- Behavior changes have a test, and tests name the AC IDs of the spec they cover
  (`specs/features/<feature>.md`).
- A test changed together with production code is backed by the spec. A test edited to make
  a failing run pass is Important (guardrail G7).
- New behavior is in an approved spec. Behavior the spec does not describe is a finding.
- Docs changed in the same change as the code: the subsystem README, `docs/api-reference.md`
  for endpoint changes, `docs/datamodel.md` for schema changes, `docs/glossary.md` for new
  terms, `docs/learnings.md` for bug fixes, and an ADR in `docs/adr/` for a hard-to-infer
  design decision.
- No change to the guardrail configuration (`.claude/settings.json`, `.codex/`,
  `.agents/guardrails/`, `scripts/guard-tests.ps1`) unless the change says the user made it.
- No new dependency unless the spec's plan calls for it.

The full audit checklist, used before a spec is marked Done, is in
[.agents/skills/review-audit/SKILL.md](.agents/skills/review-audit/SKILL.md).
