# Feature: One period column in the month table of a date range

## Overview
- **Status:** Done
- **Created:** 2026-12-09
- **Updated:** 2026-12-09: user decisions: only the `Aikaväli` unit changes; the column
  heading is the range's days without `(osittainen)`; the CSV and PDF exports do not
  change; the sum is made in the UI, so the API does not change; a range inside one month
  follows the same rule. Specify approved by the user; Plan added. Plan approved by the
  user; Tasks added. Tasks approved by the user; implemented. PC2 corrected after the code
  review: totals count every receipt, reviewed or not (no AC changed). Audited (PASS), see
  [Audit](#audit).
- **Depends on:** [Free date range for totals](date-range-totals.md),
  [Category totals](totals.md)
- **Implements:** PRD FR-59 (new); NFR-6 for the shown sums.
- **Affected subsystems:** [ui](../../docs/subsystems/ui/README.md)

## Problem Statement
When the user chooses a date range (`Aikaväli`) that covers days of two or more months, the
`Kuukaudet` table of the Yhteenveto page shows one partial column per month. The user wants
the total of the whole range per row, such as the 15th to the 14th, and has to add the
columns up by hand.

## Current Behavior
- For `unit=range`, `GET /api/totals` returns one month column per calendar month that the
  range touches, clipped to the range and marked partial
  ([date range AC2](date-range-totals.md#ac2-columns-of-a-range),
  [API reference](../../docs/api-reference.md#totals)).
- The Yhteenveto page shows these columns in the `Kuukaudet` table, with headings such as
  `10/2026 (osittainen) 15.10.–31.10.2026`
  ([date range PC7](date-range-totals.md#parts), [ui](../../docs/subsystems/ui/README.md)).
- The `Viikot` table shows one column per ISO week.
- A period total on the Yhteenveto page is out of scope of the
  [PDF export spec](pdf-export.md); the monthly PDF has a `Koko jakso` block.

## Proposed Change

- **PC1 One column (FR-59).** When the shown period's unit is `range`, the `Kuukaudet` table
  has one amount column for the whole range, in place of the month columns. This holds for
  every range, also one inside a single month and one that is exactly a calendar month.
- **PC2 Sums.** Each cell of the column is the sum, in integer cents, of the row's month
  amounts in the API answer: group rows, category rows under an open group, categories
  without a group, `Ei kategoriaa`, and `Yhteensä` (the sum of `month_totals`). The rules of
  the totals (deposit refunds, every receipt reviewed or not, purchase date) do not change, because
  the month columns of a range already cover exactly the range's days.
- **PC3 Heading.** The column heading is the range's first and last day, as the answer's
  `start_date` and `end_date`, without `(osittainen)`. Days in the same year:
  `15.10.–14.11.2026`. Days in different years: `30.12.2026–2.1.2027`. One day:
  `7.10.–7.10.2026`.
- **PC4 What stays.** The `Viikot` table, the `Kuukausi` and `Viikko` units (also over
  several months or weeks), the table's caption `Kuukaudet`, the shared expanded groups,
  `GET /api/totals`, and every CSV and PDF export and its links do not change.

### UI texts

No new texts. The heading is built from dates only.

### Out of Scope

- Changes to the API, the backend or the exports. The `Vie kuukausisummat (CSV)` file and
  the monthly PDF keep one block per month for a range, so they no longer match the table
  column by column.
- A period total column for the `Kuukausi` or `Viikko` unit, or a total column beside the
  month columns.
- Changes to the `Viikot` table, the Vertailu page or the year pages.

## Acceptance Criteria

### AC1: A range over two months has one column
**Given** the Yhteenveto page with `unit=range&from=2026-10-15&to=2026-11-14`, and an answer
with the month columns `2026-10` (15–31 Oct, partial) and `2026-11` (1–14 Nov, partial),
where the row `Leivät` has `months` `[200, 400]` and `month_totals` is `[200, 400]`
**When** the page shows the totals
**Then** the `Kuukaudet` table has the header cells `Kategoria` and `15.10.–14.11.2026` only,
the `Leivät` row shows `6,00 €`, and `Yhteensä` shows `6,00 €`

### AC2: Groups and categories are summed
**Given** a range answer with three month columns, a group `Ruoka` with `months`
`[100, 0, 250]` and its category `Maito` with `months` `[100, 0, 50]`, and the row
`Ei kategoriaa` with `months` `[0, 199, 0]`
**When** the page shows the totals and the user opens `Ruoka`
**Then** the `Kuukaudet` table shows `3,50 €` for `Ruoka`, `1,50 €` for `Maito` and
`1,99 €` for `Ei kategoriaa`, and opening `Ruoka` also opens it in the `Viikot` table

### AC3: Heading across a year
**Given** a range answer with `start_date` `2026-12-30`, `end_date` `2027-01-02` and the
month columns `2026-12` and `2027-01`
**When** the page shows the totals
**Then** the `Kuukaudet` column heading is `30.12.2026–2.1.2027`

### AC4: A range inside one month
**Given** a range answer for 7.10.2026–7.10.2026 with one partial month column `2026-10`,
and a range answer for 1.10.2026–31.10.2026 with one month column `2026-10` that is not
partial
**When** the page shows each
**Then** the `Kuukaudet` column headings are `7.10.–7.10.2026` and `1.10.–31.10.2026`, with
no `(osittainen)` and no month such as `10/2026`

### AC5: The week table stays
**Given** the answer of AC1 with the week columns `2026-W42` (partial) to `2026-W46`
(partial)
**When** the page shows the totals
**Then** the `Viikot` table has the five week columns with the headings of the
[date range spec](date-range-totals.md#ac21-partial-column-heading-across-months-and-years),
`vk 42/2026 (osittainen) 15.10.–18.10.2026` first

### AC6: Month and week units stay
**Given** `unit=month&from=2026-10&to=2026-12`, and `unit=week&from=2026-W40&to=2026-W42`
**When** the page shows the totals
**Then** the `Kuukaudet` table has one column per month (`10/2026`, `11/2026` and
`12/2026`) and the existing month and week page tests pass unchanged

### AC7: Exports stay
**Given** the range of AC1 is shown
**When** the user looks at the export links
**Then** the links are the same as in
[date range AC20](date-range-totals.md#ac20-export-links-follow-the-shown-range) and the PDF
links, and the existing backend export tests pass unchanged

### AC8: Changing the unit back
**Given** the range of AC1 is shown with one month column
**When** the user chooses `Kuukausi` in `Jakso`
**Then** the `Kuukaudet` table shows the current month's column with its month heading,
such as `12/2026` on 9.12.2026

## Files to Modify

| File | Change |
|---|---|
| `frontend/src/components/TotalsPage.tsx`, `frontend/src/components/TotalsTable.tsx` | One summed column for a range (PC1, PC2) |
| `frontend/src/period.ts` | The range heading (PC3) |
| `frontend/src/test/totals.ts` | The `RANGE` fixture (P4) |
| `frontend/src/components/TotalsPage.test.tsx`, `frontend/src/components/TotalsTable.test.tsx`, `frontend/src/period.test.ts` | New tests |
| `frontend/e2e/import.spec.ts` | A new range journey over two months (P5) |
| `docs/subsystems/ui/README.md` | The month table of a range |
| `specs/PRD.md` | New FR-59 |
| `specs/README.md`, this spec, `docs/content-plan.md` | Status |

The Plan may refine the frontend files.

## Risk

- **What could break:** the month and week tables of the other units if the shared table
  component changes; a wrong sum when a row's amounts are added (integer cents, so no
  rounding); a heading off by one day if it is built from the columns instead of the
  answer's days; the expanded groups if the row keys change. The change only reads data.
- **Rollback:** revert the commits. There is no migration, no API change and no data
  change.
- **Dependencies:** none new.

## Testing Strategy (MANDATORY)

### Unit tests

| AC | Function | Case | Given | When | Then | Mocks |
|---|---|---|---|---|---|---|
| AC1, AC3, AC4 | range heading in `period.ts` | same year, across a year, one day, whole month | The days of AC1, AC3, AC4 | call | `15.10.–14.11.2026`, `30.12.2026–2.1.2027`, `7.10.–7.10.2026`, `1.10.–31.10.2026` | none |
| AC1, AC2 | `TotalsTable` | one column | The rows of AC2 | render with one range column | One amount column, sums of AC2 | none |
| AC6 | `TotalsTable` | month columns | The existing table tests | render | Unchanged and passing | none |

### Integration tests

None: the backend does not change. AC7 is proven by the existing backend export and totals
tests, which must pass without edits.

### Component tests

MSW for the API; the browser date is faked.

| AC | Scenario | Steps | Expected outcome |
|---|---|---|---|
| AC1 | Range over two months | Render with the address of AC1 | Header cells and sums of AC1 |
| AC2 | Groups | Render, open `Ruoka` | Sums of AC2, `Ruoka` open in both tables |
| AC3 | Year boundary | Render the range of AC3 | The heading of AC3 |
| AC4 | Inside one month | Render each range of AC4 | The headings of AC4 |
| AC5 | Week table | Render the range of AC1 | Five week columns, first heading of AC5 |
| AC6 | Other units | Render the month and the week period of AC6 | Month columns; existing tests unchanged |
| AC7 | Links | Render the range of AC1 | The links of date range AC20 and the PDF links |
| AC8 | Back to months | Choose `Kuukausi` | The month heading of AC8 |

### E2E tests

| AC | Journey | Steps | Expected outcome |
|---|---|---|---|
| AC1 | Range over two months | Open Yhteenveto, choose `Aikaväli`, pick a range around the synthetic receipt's date 5.10.2026 that crosses into November | The `Kuukaudet` table has one column with the range's days and the receipt's sum |

### Coverage target

- Backend: unchanged.
- Frontend: 80 % lines for the changed code; the range branch of the table and the heading:
  every branch tested.

### Test data

- Synthetic fixtures only (no real receipts): invented groups, categories and cents in MSW
  answers; the synthetic E2E receipt.
- Mocks: MSW for the frontend; the browser date is faked in component tests.

## Related Documentation (MANDATORY)

- Tier 1: [API reference](../../docs/api-reference.md#totals) (unchanged),
  [PRD FR-25, FR-49](../PRD.md#65-totals)
- Tier 2: [ui](../../docs/subsystems/ui/README.md),
  [totals](../../docs/subsystems/totals/README.md)
- ADRs: none
- Specs: [Free date range for totals](date-range-totals.md), [Category totals](totals.md),
  [PDF export](pdf-export.md)

## Plan

### P0 Overview

```
GET /api/totals (unchanged) → Totals
  TotalsPage
    Viikot:    TotalsTable unit="week"   columns=totals.weeks   (unchanged)
    Kuukaudet: totals.unit === "range"
                 ? TotalsTable unit="range" columns=[periodColumn(totals)]   (one summed column)
                 : TotalsTable unit="month" columns=totals.months             (unchanged)
  TotalsTable unit="range": amounts = [sum(row.months)], footer = [sum(month_totals)],
                            heading = daysHeading(start_date, end_date)
```

Frontend only. No backend, API, export, migration, dependency or ADR change. The rows and
their keys are passed as they are, so the shared expanded groups keep working (AC2).

### P1 Heading (`frontend/src/period.ts`, PC3)

- A new exported `daysHeading(start: string, end: string): string`: the days of the
  date range spec's partial heading, `15.10.–14.11.2026` in one year and
  `30.12.2026–2.1.2027` across a year. `formatDayMonth` and `formatDate` give the parts.
- `columnHeading` uses `daysHeading` for its partial part, so the rule lives in one place.
  Its result does not change (date range AC21 stays green).
- A new `TableUnit = ColumnUnit | "range"` types `TotalsTable`. `columnHeading` keeps
  `ColumnUnit`, because the Vertailu page's `ComparisonTable` uses it for weeks only.

### P2 Table (`frontend/src/components/TotalsTable.tsx`, PC1, PC2)

- `Props.unit` becomes `TableUnit`.
- `amountsOf(row)`: `week` → `row.weeks`; `month` → `row.months`; `range` →
  `[sum(row.months)]`. The footer: `range` → `[sum(totals)]`, else `totals`. `sum` adds
  integer cents with `reduce`, starting from 0.
- The heading: `range` → `daysHeading(column.start_date, column.end_date)`, else
  `columnHeading(column, unit)`.
- Caption, row keys, toggles and CSS classes do not change.

### P3 Page (`frontend/src/components/TotalsPage.tsx`, PC1, PC4)

- The month table's unit follows the **answer** (`totals.unit`), not the chooser's draft, so
  the table always matches the shown data and the export links (`shownPeriod`). An answer of
  another unit cannot show one column.
- For `range`, the table gets `unit="range"` and `columns=[periodColumn(totals)]`, where
  `periodColumn` is a small function in the page returning
  `{ key: "range", start_date: totals.start_date, end_date: totals.end_date, partial: false }`.
  The heading thus uses the answer's days, not the month columns (Risk).
- `rows` and `totals` stay `totals.rows` and `totals.month_totals`; the table sums them.
- Existing page tests that open a range address answer with the `OCTOBER` fixture, whose
  `unit` is `month`, so they keep their month columns and need no edit.

### P4 Test data (`frontend/src/test/totals.ts`)

- A new fixture `RANGE`: `unit` `range`, `from` `2026-10-15`, `to` `2026-11-14`,
  `start_date` and `end_date` the same days, the five week columns and two month columns of
  date range AC2, the rows of AC1 and AC2 (invented names and cents). AC2's group needs
  three month columns; it gets its own answer built from `RANGE` in the test.

### P5 Tests

| Test file | ACs |
|---|---|
| `frontend/src/period.test.ts` | AC1, AC3, AC4 (`daysHeading`) |
| `frontend/src/components/TotalsTable.test.tsx` | AC1, AC2 (`unit="range"`), AC6 (existing tests unchanged) |
| `frontend/src/components/TotalsPage.test.tsx` | AC1–AC8 |
| `frontend/e2e/import.spec.ts` | AC1: a new journey (below) |

The E2E journey opens Yhteenveto after the synthetic receipt of 5.10.2026 is imported,
chooses `Aikaväli` and sets 5.10.2026 and 5.11.2026 through the calendar's input, as the
existing range journey does. The E2E database keeps earlier tests' receipts,
so the test does not fix a sum: it checks that the `Kuukaudet` table has the header cells
`Kategoria` and `5.10.–5.11.2026` only, and that its `Yhteensä` equals the sum of the
`Viikot` table's `Yhteensä` cells, which is not 0. The existing range journey is not
changed.

AC6 and AC7 are proven by the existing frontend, backend and E2E tests passing without
edits.

### P6 Plan checked against the ACs

| ACs | Covered by |
|---|---|
| AC1, AC2 | P2 sums, P3 one column |
| AC3, AC4 | P1 `daysHeading`, P3 answer's days |
| AC5 | P3: the week table is not touched |
| AC6 | P2 `month` and `week` branches unchanged, P3 by `totals.unit` |
| AC7 | No change to `EXPORT_LINKS`, `PdfLinks` or the backend |
| AC8 | P3: the month table follows the new answer's unit |

### P7 Documentation

- `docs/subsystems/ui/README.md`: the `Kuukaudet` table of a date range has one column of
  the range's days; `TotalsTable` in the file list.
- `specs/PRD.md`: FR-59 in the totals requirements and the release table.
- `specs/README.md`, this spec, `docs/content-plan.md`: status.
- `docs/glossary.md`, `docs/api-reference.md`, the totals and export READMEs: no change.

## Tasks

- [x] **T1 Range heading (P1).** AC1, AC3, AC4. `daysHeading`, `TableUnit`, and
  `columnHeading` using `daysHeading`. Test: `frontend/src/period.test.ts` (new
  `daysHeading` cases; the existing `columnHeading` tests stay green unchanged).
- [x] **T2 Test data (P4).** The `RANGE` fixture in `frontend/src/test/totals.ts`. Proven by
  the tests of T3 and T4.
- [x] **T3 One summed column in the table (P2).** AC1, AC2, AC6. `unit="range"` sums the
  rows and the footer and uses `daysHeading`. Test:
  `frontend/src/components/TotalsTable.test.tsx`.
- [x] **T4 Page (P3).** AC1–AC8. The month table follows `totals.unit`; `periodColumn`.
  Test: `frontend/src/components/TotalsPage.test.tsx`.
- [x] **T5 E2E (P5).** AC1. The new range journey over two months. Test:
  `frontend/e2e/import.spec.ts`.
- [x] **T6 Documentation (P7).** `docs/subsystems/ui/README.md`, `specs/PRD.md` (FR-59),
  `specs/README.md`, `docs/content-plan.md`, this spec.
- [x] **T7 Full check.** AC6, AC7. Frontend tests, lint, format check and type check; backend
  tests (unchanged code, proves AC7); E2E tests. No existing test was edited.

## Audit

Audited 2026-12-09 against this spec, with a code review in a fresh session: **PASS**.

- Acceptance criteria 8/8 and PC1–PC4 met. Coverage: `period.ts` 100 %, `TotalsPage.tsx`
  and `TotalsTable.tsx` 100 % lines; every new branch tested (target 80 %).
- Tests: frontend 479 passed, backend 1665 passed (code unchanged, AC7), E2E 54 passed with
  the new range journey; ESLint, Prettier and tsc clean. The new tests were seen failing
  for the right reason before the code: `daysHeading` missing, then the month columns
  still shown.
- Code review: no correctness bugs; four nits, all fixed: PC2 wrongly said only reviewed
  receipts count; the `ColumnUnit` comment was stale; the tasks were unticked; the AC8 test
  did not check the query sent after choosing `Kuukausi` (it now does).
- G7 record: one log line for `TotalsTable.test.tsx`, a Prettier line wrap in a new test
  after the format check, with no change to what it checks. The AC8 test was made stricter
  after the review. Existing tests changed only their import lines (AC6, AC7).
- Docs: the UI README, PRD FR-59, the spec index and the content plan. The API reference,
  glossary and the totals and export READMEs need no change, since the API is unchanged.
- Security: no findings. Synthetic data only; no new dependency, request or log.
- Environment: the E2E run first failed on a stale stopped `rrmc-backend-e2e-1` container
  whose network no longer existed; the user removed it and the run passed.
