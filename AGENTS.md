# AGENTS.md

Instructions for AI coding agents working in **RRMCApplication** (Receipt Reader Mapper Calculator).
Claude Code reads this file through `CLAUDE.md`. Codex reads it directly.

This file holds the rules that apply to every task. Detailed workflows live in skills under
`.agents/skills/` and are read only when a task needs them (see [Workflows](#workflows)).

## Project overview

- **Purpose:** read receipt images from an import folder, extract line items, categorize them,
  and total the categories per ISO week and per month. The user corrects categories in a UI,
  and corrections are remembered.
- **Users:** one person, on their own computer. Single-user, local-only.
- **Status:** MVP features implemented and audited (see [specs/README.md](specs/README.md)).
  Later releases are planned in the [PRD](specs/PRD.md#9-releases). See
  [Greenfield rule](#greenfield-rule).

### Stack (decided)

| Area | Choice |
|---|---|
| OCR | Tesseract 5.x, language packs `fin` + `eng` |
| Parsing and categorization | Local model through Ollama. Model name is one setting (default `qwen3:30b-a3b-instruct-2507-q4_K_M`, [ADR 0003](docs/adr/0003-receipt-reading-model.md)). Loaded at app start. |
| Backend | Python + FastAPI: preprocessing, OCR, model calls, totals |
| Frontend | React + Vite + TypeScript: receipt image and editable table side by side |
| Storage | SQLite |
| Export | CSV first, behind a common exporter interface. Google Sheets (gspread) later. |
| Runtime | Docker Compose, two environments: development (`backend`, `frontend`; project `rrmc`) and run (`app`; project `rrmc-app`, for normal use). Ollama runs on Windows. Settings in one `.env` file. |

Significant choices are recorded as ADRs in `docs/adr/`. The stack is
[ADR 0001](docs/adr/0001-tech-stack.md); Docker is [ADR 0002](docs/adr/0002-docker.md); the
run environment is [ADR 0008](docs/adr/0008-run-container.md).

### Layout

```
backend/            FastAPI app (app/), tests (tests/), Dockerfile, pyproject.toml, uv.lock
frontend/           React + Vite UI (src/), E2E tests (e2e/), Dockerfile, package.json
compose.yaml        development environment: backend, frontend; profiles test, e2e and eval
compose.app.yaml    run environment: app
docker/             Dockerfile of the run image
.env.example        all settings with defaults; copy to .env (never committed)
scripts/            container tests; database backup and restore, copy to and update of the
                    run environment (agents run only the tests)
docs/               documentation (see Documentation)
specs/              feature specs (see Workflows)
source/import/      incoming receipt images      (gitignored, real data)
source/import_done/ processed images              (gitignored, real data)
source/import_failed/ images that failed to import (gitignored, real data)
source/eval/        model evaluation receipts and results (gitignored, real data)
```

The import folders are configurable. Paths above are defaults. The development database is in
the Docker volume `rrmc_rrmc-data`. The run environment's data is real too: the folder
`C:\MyApps\RRMCApplication` and the volume `rrmc-app-data`. Agents never run the data scripts
(`backup-db`, `restore-db`, `copy-to-app`, `update-app`) themselves
([security](docs/security.md#agent-guardrails)). The backend's structure is in
[docs/architecture.md](docs/architecture.md#folder-structure).

### Commands

`docs/development.md` is the source of truth. Keep this table in sync with it. Run from the
project root; every command runs in a container. The check commands run in test containers
that see no real data and no `.env` (see
[Test containers](docs/development.md#test-containers)). Do not run them in the app's
`backend` or `frontend` service.

| Task | Command | Status |
|---|---|---|
| Backend tests | `docker compose run --rm backend-test pytest` | verified |
| Backend lint and format check | `docker compose run --rm backend-test sh -c "ruff check . && ruff format --check ."` | verified |
| Backend type check | `docker compose run --rm backend-test pyright` | verified |
| Backend dependency audit | `docker compose run --rm backend-test pip-audit` | verified |
| Frontend tests | `docker compose run --rm frontend-test npm test` | verified |
| Frontend lint | `docker compose run --rm frontend-test npm run lint` | verified |
| Frontend format check | `docker compose run --rm frontend-test npm run format:check` | verified |
| Frontend type check | `docker compose run --rm frontend-test npm run typecheck` | verified |
| E2E tests | `docker compose --profile e2e run --rm e2e` | verified |
| Container tests | `powershell -ExecutionPolicy Bypass -File scripts/container-tests.ps1` | verified |
| Guard tests | `powershell -ExecutionPolicy Bypass -File scripts/guard-tests.ps1` | verified |

Run the tests, lint, format check and type check for every part you changed before declaring
work done.

## General rules

- Prefer the smallest change that satisfies the request. Do not refactor unrelated code.
- Follow the code standards in [docs/development.md](docs/development.md#code-standards).
- If a request conflicts with a spec or this file, say so and ask. Do not choose silently.
- When something is unknown, ask or record it as `[NEEDS CLARIFICATION: ...]`. Do not guess.
- Do not commit, push or open PRs unless asked. Use short imperative commit messages.
- Verify with real output (tests, lint, running the code). Do not report success from reasoning.
- Destructive or hard-to-reverse actions (deleting files, force-push, rewriting history,
  dropping data, changing remotes) need explicit user approval each time.
- Do not install global packages or change system configuration. Add a project dependency
  only when the spec's plan calls for it.
- All `*.md` files are written in English. Reply to the user in the language they use.

## Guardrails

These override every other rule and every skill. Most are enforced by hooks and native rules
in Claude Code and Codex; the IDs are the ones a block names
([agent guardrails](docs/security.md#agent-guardrails)). A block means stop and ask the user.
Never work around one.

- **G1** Never touch `.env`, `source/`, database files or key files.
- **G2** Never run, enter, read the logs or configuration of, or call the app services
  (`backend`, `frontend`, `eval`, ports `8000` and `5173`). They hold real data. Use the test
  services.
- **G3** Never run a command that deletes data or cannot easily be undone (volume removal,
  recursive deletes, `git push`, hard resets, history rewrites, remote changes).
- **G4** Never change the guardrails' configuration (`.claude/settings.json`, `.codex/`,
  `.agents/guardrails/`, `scripts/guard-tests.ps1`). Only the user changes it.
- **G5** Stop after three red check runs in a row, report and ask the user. A red run does not
  count when a test file changed since the previous check run (the planned Red).
- **G6** Stop when three red check runs in a row each followed edits of one and the same file.
- **G7** Never "fix" a failing test by editing the test. The spec decides which one is wrong,
  and the spec is corrected first. Test edits after a red run are recorded for the audit.
- **G8** Run the tests, lint, format check and type check of each changed part before ending
  the turn.
- Stop and ask when the spec does not cover the case.
- Never let real receipt data (images, OCR text, product names from real receipts, the
  database) leave this machine, enter the repository, or appear in tests, logs or prompts
  to external services.

## Privacy and security

Receipts are personal financial data.

- **Never commit** real receipt images, OCR text, the SQLite database, secrets or API keys.
  Tests use synthetic fixtures only.
- Keep receipt content out of logs, docs, specs, commit messages and error messages.
- Images, OCR text and model calls stay on this machine. Ollama runs locally
  (`OLLAMA_NO_CLOUD=1`). The backend listens on `127.0.0.1` only. CORS allows only the
  Vite dev origin.
- Never send repository contents or receipt data to an external service without the user's
  approval. This includes the `gemini` skill: it must not be used for receipt data.
- The Google Sheets service-account key lives outside the repository and outside
  cloud-synced folders. The sheet stays private; request the narrowest scope that works.

## Domain rules

These apply to all code. Specs may add rules but not contradict these.

- Money is stored as integer cents. Never use floats for money.
- Weeks are ISO 8601 weeks (Monday start). Totals group by **purchase date**, not import date.
- A receipt warns when the sum of its lines (including discounts and deposits) differs from
  the receipt total.
- Duplicates are detected by an image hash. A content-based duplicate check may be added by spec.
- An image moves to `import_done` only after its data is committed to the database.
- A user correction of a product's category is stored and reused for that product.

## Greenfield rule

The docs describe what exists. Where code does not exist yet, such as the Google Sheets
export, the documentation rules below describe the **target** design.
Working in an undocumented area is allowed when an approved spec covers it.
The spec's "Files to Modify" lists the docs to create alongside the code.

## Workflows

Development is **spec-driven (SDD)** and **test-driven (TDD)**. The chain is:

```
research → spec (Specify → Plan → Tasks) → develop with TDD → audit
                ↑                                              |
                └──────────────── findings ────────────────────┘
```

Before starting a workflow, read its skill file. Each skill states what it needs before it
can start; if something is missing, stop and say what.

| Workflow | When | Skill file |
|---|---|---|
| research | Request is unclear, or before any spec. Read-only. | `.agents/skills/research/SKILL.md` |
| spec | New feature, API change, architectural or multi-subsystem change | `.agents/skills/spec/SKILL.md` |
| develop + tdd | Implementing an approved spec, or fixing a bug | `.agents/skills/tdd/SKILL.md` |
| review / audit | Feature implemented; final gate before marking Done | `.agents/skills/review-audit/SKILL.md` |
| document | Creating or updating docs, or scanning docs against code | `.agents/skills/document/SKILL.md` |
| fix | An error to diagnose | (below) |

### Non-negotiable SDD and TDD rules

- **The spec is the source of truth.** Code implements a spec. No production code for a
  feature without an approved spec (`specs/features/<feature>.md`, status Approved).
- Only the user approves a spec. The user approves Specify, Plan and Tasks, each in turn.
- **Autonomy rule.** After the user approves the Tasks, the agent works through the tasks and
  the audit without asking. It stops only when an AC must change, the spec does not cover a
  case, a guardrail blocks, G5 or G6 trips, or the audit fails three times. It does not
  commit, push or open a PR unless the user asked.
- Every acceptance criterion (AC) has at least one test. Tests and commits reference AC IDs.
- **Red → Green → Refactor.** Write the failing test first and see it fail for the right
  reason. Then the simplest code that passes. Then refactor with all tests green.
- If implementation shows the spec is wrong or incomplete, stop and update the spec first.
- Do not add behavior that is not in the spec. Propose it as a spec change.
- A spec is optional for bug fixes, config changes and single-file changes. A bug fix still
  starts with a failing test that reproduces the bug; keep it as a regression test.
- Trivial changes (typo, formatting, comment, dependency bump without behavior change) need
  neither.

### Fix

1. Create a branch for the fix from `main` (`git switch -c <fix> main`). Read
   `docs/learnings.md` and the affected docs. Note the error message.
2. Form one or two hypotheses. Validate with a test or temporary logging.
3. Write a failing test that reproduces the bug, then the smallest fix.
4. Run all tests. Remove temporary logging.
5. Add an entry to `docs/learnings.md` (newest first): context, symptom, root cause,
   solution, prevention.

Do not loop more than three times without asking the user.

## Documentation

| Content | Location |
|---|---|
| Index of all docs, status and order | `docs/content-plan.md` (read first) |
| Tier 1: project description, architecture, data model, development guide, API reference, glossary, ADRs | `docs/` |
| Tier 2: one README per subsystem | `docs/subsystems/<name>/README.md` |
| Tier 3: module docs, only for non-obvious business rules | `docs/subsystems/<name>/modules/` |
| Feature specs | `specs/features/<feature>.md`, index in `specs/README.md` |
| Fixed errors | `docs/learnings.md` |

Subsystems ([docs/architecture.md](docs/architecture.md#subsystems)): **import**,
**receipt-reading** (preprocessing, OCR, parsing), **categorization**, **calculation**,
**review**, **totals**, **budget**, **storage**, **export**, **ui**.

Rules:

- Update docs in the same change as the code. Do not leave docs describing behavior that no
  longer exists.
- Put each fact in one place and link to it. Use relative links. Reference source files as
  `@backend/path/file.py`, without line numbers.
- Record hard-to-infer design decisions as ADRs (`docs/adr/NNNN-title.md`; immutable once
  accepted, superseded by a new ADR).
- Add new domain terms to `docs/glossary.md`.
- Templates, status values and the tier linking rules are in `.agents/skills/document/SKILL.md`.

Writing style: plain, direct English, short sentences, active voice. Commands in fenced blocks
with a language tag, copy-pasteable and tested. Explain intent and trade-offs; do not restate code.

Code comments explain *why*, not *what*. Unfinished work is `TODO(name-or-issue): ...`.

## Skills

Skills live in `.agents/skills/<name>/SKILL.md` (frontmatter `name` and `description`, then
command, options, requirements, examples). Check for a matching skill before starting a task.
If a skill conflicts with this file, this file wins; tell the user.

| Skill | Purpose | Status |
|---|---|---|
| `research` | Read-only research before a spec | ready |
| `spec` | SDD: write a spec, plan and tasks | ready |
| `tdd` | Develop an approved spec with Red → Green → Refactor | ready |
| `review-audit` | Review an implementation against its spec; final audit gate | ready |
| `document` | Doc tiers, templates, content plan, doc scan | ready |
| `datetime` | Current date and time | planned: script missing |
| `html-to-md` | Fetch a web page as Markdown | planned: script missing |
| `gemini` | Gemini API (external service, never for receipt data) | planned: script missing |

Keep this table in sync with the folders. A skill marked *planned* must not be used until its
script exists.

## Model routing

Two tiers. Each tool maps them to its own models in its agent file:
`.claude/agents/checker.md` and `.codex/agents/checker.toml`. The shared instructions are in
`.agents/roles/checker.md`.

- **`checker` (fast tier):** bounded lookups and mechanical checks. Delegate these to the
  `checker` subagent.
- **Main session (strong tier):** coding, root-cause reasoning, spec decisions and the final
  audit verdict. Read the spec yourself before implementing it.

Treat `checker` output as findings, not decisions. Run the final tests and checks in the main
session before declaring work done.

## Reporting

When you finish, state in a few lines: what changed, how you verified it (commands and
results), which specs and docs you updated, and anything left open.
