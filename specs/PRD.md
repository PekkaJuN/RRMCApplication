# Product Requirements Document: RRMCApplication

- **Status:** Approved
- **Created:** 2026-10-20
- **Owner:** Pekka Nissinen

RRMCApplication (Receipt Reader Mapper Calculator) is a local, single-user receipt app. It
reads photos of shopping receipts, categorizes the purchases, and totals each category per
week and per month.

This PRD describes the product: what it does and why. Feature specs in `specs/features/`
turn its requirements into acceptance criteria. When a spec and this PRD disagree, raise it
and update one of them.

## 1. Problem

Tracking where grocery and household money goes needs line-level data, but paper receipts
only give it on paper. Typing receipts in by hand takes too long, and cloud receipt
services send personal purchase data to third parties.

## 2. Goals

| # | Goal |
|---|---|
| G1 | Turn a receipt photo into categorized line items with little manual work. |
| G2 | Show how much was spent per category, per ISO week and per month. |
| G3 | Let the user correct categories quickly, and remember each correction. |
| G4 | Keep all receipt data on the user's own computer. |
| G5 | Export the results for use elsewhere: CSV first, Google Sheets later. |

## 3. Non-goals

- Multiple users, accounts or login.
- Hosting on a server, or a mobile app.
- Forecasting or bank-account integration.
- Cloud OCR or cloud language models.
- Reading paper-free e-receipts in the first release (see [Open questions](#11-open-questions)).

## 4. User

One person who photographs their own shopping receipts and wants a category breakdown of
spending. They are comfortable starting a local app, and they correct the results in a UI
rather than in a spreadsheet.

## 5. Main user flow

1. The user saves receipt photos into the import folder (`source/import`).
2. The user presses the import button in the app.
3. For each image, the app reads the text (OCR), extracts the store, date, lines and total,
   and suggests a category for each line.
4. The user opens a receipt and sees the image next to an editable table of its lines.
5. The user fixes wrong categories (and, if needed, line text or amounts). Totals update
   immediately. A warning shows if the lines do not add up to the receipt total.
6. The user confirms the receipt. Processed images have already been moved to
   `source/import_done`, and images that failed to `source/import_failed`.
7. The user views category totals per week and per month, and exports them as CSV.

## 6. Functional requirements

IDs are stable. Specs reference them (e.g. "implements FR-12").

### 6.1 Import

| ID | Requirement |
|---|---|
| FR-1 | The app reads receipt images from a configurable import folder (default `source/import`). |
| FR-45 | The user copies images into the import folder by hand and starts the import with a button in the UI. The app does not watch the folder. |
| FR-2 | Supported formats: JPEG and PNG. HEIC and PDF are not supported. A file of another format fails and moves to the failed folder (FR-4). |
| FR-3 | Each image gets an identifier computed from its content (SHA-256 hash). An image whose identifier already exists is reported as a duplicate and is not imported again. |
| FR-4 | After an image's data is committed to the database, the image moves to a configurable done folder (default `source/import_done`). An image that fails moves to a configurable failed folder (default `source/import_failed`), and the reason is shown to the user without receipt content (NFR-3). A failed image's identifier is not stored, so the user can move it back to the import folder and retry without it being reported as a duplicate. A file whose name already exists in the target folder gets a numbered suffix (e.g. `kuitti (2).jpg`); no file is overwritten. |
| FR-5 | The import reports, per run, how many images were imported, skipped as duplicates and failed. |

### 6.2 Reading and parsing

| ID | Requirement |
|---|---|
| FR-6 | Images are preprocessed for OCR (for example grayscale, deskew, contrast, scaling). |
| FR-7 | Text is read with Tesseract using the Finnish and English language packs (`fin+eng`). |
| FR-8 | A local language model through Ollama turns the OCR text into structured data: store, purchase date (and time if present), line items (name, quantity, unit price, amount) and receipt total. The output is validated against a schema; invalid output is a failure, not silent data. *Note (2026-10-30):* the first release reads store, date, line names and amounts, and the total; quantity, unit price and time are not read, because each extra field costs output time on the CPU ([receipt-reading spec](features/receipt-reading.md)). |
| FR-9 | Parsing handles Finnish receipt conventions: decimal comma, deposit lines (pantti), weighed items spread over two lines, bonus lines, the VAT summary, and the card payment slip after the total, which is ignored. A discount line printed under an item is merged into that item: the line's amount is the net price after the discount, and no separate discount line is created. A deposit line (pantti) printed under an item is merged into that item the same way: the line's amount includes the deposit (e.g. 1,89 € + 0,40 € = 2,29 €), so the deposit counts as spending in the item's category, and no separate deposit line is created. A deposit refund (panttipalautus) stays its own line with a negative amount and is marked as a deposit refund (see FR-44). |
| FR-10 | The raw OCR text is stored with the receipt, so a receipt can be re-parsed without re-running OCR. |

### 6.3 Categorization

| ID | Requirement |
|---|---|
| FR-11 | The user manages categories and groups (add, rename, move, remove when unused). Categories are organized in at most two levels: a **group** holds categories; a category either belongs to one group or stands alone. The app ships with the default list in [section 6.9](#69-default-categories). |
| FR-12 | Each line gets a category. A product name the user has corrected before gets the remembered category first. Otherwise the model suggests one from the category list. The model sees each category with its group (e.g. "Ruoka > Maitotuotteet") and can only choose a category, never a group. |
| FR-13 | When the user changes a line's category, the mapping from that product name to the category is stored and reused for future receipts. |
| FR-14 | Product names are normalized before matching, so small OCR differences (case, spacing, common character mix-ups) still match a remembered product. *Note (2026-10-30):* case and spacing are handled; character mix-ups and fuzzy matching move to a later spec, decided from real corrections, because looser matching changes the uniqueness of existing product names (FR-35) ([categorization spec](features/categorization.md#out-of-scope)). |
| FR-15 | Each line records where its category came from: remembered mapping, model, or user. |

### 6.4 Review UI

| ID | Requirement |
|---|---|
| FR-16 | A receipt view shows the receipt image and an editable table of its lines side by side. |
| FR-17 | Each line's category is chosen from a dropdown of the categories. Categories are listed under their group headings; groups themselves cannot be chosen. |
| FR-18 | The user can edit a line's name, quantity, unit price and amount, add a missing line and delete a wrong one. Store, date and total are editable too. The fields are independent: the app never recalculates one from another (changing the quantity or the amount does not change the other or the unit price). An amount may be negative (e.g. a deposit refund). *Note (2026-10-31):* the first release edits a line's name, amount and deposit refund flag; quantity and unit price are not editable, because they are not read or stored (FR-8 note) and no total uses them ([line editing spec](features/line-editing.md#out-of-scope)). |
| FR-43 | When the user changes a line's name and the new name matches an existing product (after normalization), the line is linked to that product and takes its category and group. If no product matches, the line keeps its category and the new name is stored as a new product with that category (as in FR-13). |
| FR-19 | Category subtotals for the receipt update immediately after any edit. |
| FR-20 | A warning shows when the sum of the line amounts (including deposit refunds) differs from the receipt total, with the difference. Deposit refunds are part of this check because the printed total already has them deducted. |
| FR-21 | A list view shows all receipts with date, store, total, warning state and review state (unreviewed / confirmed). |
| FR-46 | The user can delete an unreviewed receipt and its lines, after a confirmation. A reviewed receipt must be made unreviewed first. Products, categories and the image file are kept; the image is no longer a duplicate, so it can be imported again. |
| FR-47 | The user can create a receipt by hand with store, purchase date and total, and then add its lines in the receipt view. When it is created, an image from the failed folder can be attached to it; the image then moves to the done folder and is not read by OCR or the model. A typed-in receipt is counted, reviewed, deleted and exported like an imported one. |
| FR-51 | *Next release:* date fields show `dd.mm.yyyy`, accept it where they can be typed in, and have a calendar button. Dates are stored and sent as `YYYY-MM-DD`. |

### 6.5 Totals

| ID | Requirement |
|---|---|
| FR-22 | The app shows the total per category per ISO 8601 week (Monday to Sunday) and per calendar month. A group's total is the sum of its categories; the user can expand a group to see its categories. |
| FR-23 | Totals group by the receipt's purchase date, not by the import date. |
| FR-24 | Totals update when a receipt is edited. |
| FR-25 | The user chooses the period shown: one calendar month, a range of months, one ISO week or a range of ISO weeks. The default is the current calendar month. Only receipts whose purchase date falls inside the period are counted. An ISO week that crosses the period's start or end counts only its days inside the period, so it shows a partial total (e.g. ISO week 1 of 2026, Mon 29 Dec 2025 – Sun 4 Jan 2026, shown for January 2026 counts only 1–4 January). |
| FR-49 | *Next release:* the user can also choose the period as a free date range, from a start date to an end date, in addition to the options in FR-25. The same rules apply: only receipts whose purchase date falls inside the range are counted, and weeks and months at the range's edges count only their days inside it. The CSV export (FR-26) uses the same date range, so it can also cover a period such as the 15th to the 14th. |
| FR-54 | The user can view the current calendar year (in Finnish time) on its own page, `Vuosi tuotteineen`: the totals of the whole year and of each month, per group, category and product, counted from reviewed receipts only, sorted by name as on the archived year page (FR-53); the number of unreviewed receipts of the year is shown. These totals can be exported as CSV in the archive file's format. Details in the [year with products spec](features/year-products.md). |
| FR-55 | The Kuitit page tells how many unreviewed receipts have no purchase date, and how many are dated in earlier years and in which years, and lets the user show only these receipts in the list. Details in the [unreviewed receipts note spec](features/unreviewed-receipts-note.md). |
| FR-56 | The user can search the receipts on the Kuitit page by a product name: a receipt is shown when one of its lines has the search text in its own name or its linked product's name, ignoring case and extra spaces. Details in the [receipt search spec](features/receipt-search.md). |
| FR-57 | The user can show only the receipts that have a line without a category (deposit refunds do not count), alone or together with the product name search on the same line. Details in the [receipt search spec](features/receipt-search.md). |
| FR-58 | The user can search the receipts on the Kuitit page by a part of the store name, ignoring case and extra spaces; one search field serves both searches, and the user chooses the target (product or store). Details in the [store search spec](features/store-search.md). |
| FR-59 | When the period is a free date range (FR-49), the month table of the totals view shows the whole range in one column, headed by its first and last day. The week table and the exports keep their week and month columns. Details in the [range month column spec](features/range-month-column.md). |
| FR-44 | Deposit refunds are not deducted from spending. A deposit refund line has no category and is not counted in category, group, weekly or monthly totals, or in exported totals. It is shown on its receipt and counted only in the receipt-total check (FR-20). |

### 6.6 Export

| ID | Requirement |
|---|---|
| FR-26 | The user can export to CSV, generated from the database: receipt lines with group, category and date, and the weekly and monthly totals per group and category. The export covers one period, chosen with the same options and the same rules as the totals view (FR-25), including partial weeks at the period's edges; the period shown in the totals view is preselected. Receipt lines are included by their receipt's purchase date. The export gives two kinds of CSV file, both for Finnish Excel (`;` separator, UTF-8 with BOM, a header row in Finnish): **lines**, one row per receipt line with the columns Päivä, Viikko, Kuukausi, Kauppa, Tuote, Summa, Ryhmä, Kategoria, Pantinpalautus, Kuitin tila (deposit refunds included and marked); and **totals** in long format, by week or by month as the user chooses before the export (one file holds only one of them), one row per week or month column and category that has lines, with the columns Jakso, Alkaa, Päättyy, Osittainen, Ryhmä, Kategoria, Summa (no rows for group sums or zeros; lines without a category as `Ei kategoriaa`; deposit refunds left out, FR-44). Amounts have a decimal comma and no euro sign or thousands separator (`1,25`, `-0,40`); dates are `dd.mm.yyyy` with leading zeros (`06.10.2026`), while the week and month keys (`2026-W41`, `2026-10`) and the file names keep their ISO form ([Finnish CSV dates spec](features/finnish-csv-dates.md)). |
| FR-27 | Exporters implement one common interface, so new targets can be added without changing the rest of the app. |
| FR-28 | *Later release:* export to a private Google Sheet with gspread and a service account. |
| FR-48 | *Next release:* the user can export the totals summary to PDF files, for the period chosen in the totals view (FR-25, FR-49), through the exporter interfaces (FR-27): weekly totals (A4 landscape, at most 31 days) and monthly totals (A4 portrait, months stacked, at most 366 days) as separate files, every group expanded by category, no receipt lines. The budget comparison of the Vertailu page (FR-50) has its own PDF (A4 portrait, the month table). Details in the [PDF export spec](features/pdf-export.md). |
| FR-52 | *Later release:* the user can export the budget comparison of the Vertailu page (FR-50) as a CSV file for Finnish Excel, through the exporter interface (FR-27), for the shown period. The file is in long format with the columns Jakso, Alkaa, Päättyy, Osittainen, Tyyppi, Nimi, Budjetti, Toteutunut, Jäljellä: by default one row per budget row for the whole period (`Koko jakso`), and when the user chooses, also one block per week of the period. No total row; dates are `dd.mm.yyyy`; the other CSV rules of FR-26 apply. Details in the [comparison CSV export spec](features/comparison-csv-export.md). |

### 6.7 Model and settings

| ID | Requirement |
|---|---|
| FR-29 | The model name is one setting. The default is `qwen3:30b-a3b-instruct-2507-q4_K_M`, chosen by the model evaluation ([ADR 0003](../docs/adr/0003-receipt-reading-model.md)); switching model only needs that setting changed. |
| FR-30 | The model is loaded when the app starts and kept loaded while the app runs. |
| FR-31 | If Ollama or the model is not available, the app says so clearly, and import waits instead of failing images. |
| FR-32 | Settings (import, done and failed folders, Ollama address, model name, ports) are kept in one `.env` file outside version control, with a committed `.env.example`. |

### 6.8 Product management

A **product** is a named item with one category. The product list is the app's memory of
which category each product belongs to (FR-12, FR-13). The user can also manage it directly.

| ID | Requirement |
|---|---|
| FR-33 | The user can view all products with their categories, filter them by category and search them by name. |
| FR-34 | The user can add a product with a category, rename a product, change its category and delete it. |
| FR-35 | Product names are unique after normalization (FR-14). Category and group names share one namespace and are unique, ignoring case and surrounding spaces (e.g. only one "Muut"). |
| FR-36 | When the user changes a product's category, every saved receipt line of that product moves to the new category, and all totals reflect the change. Deleting a product does not change saved lines: they keep their current category. |
| FR-37 | A category that is used by a product or by a receipt line cannot be deleted; the user is told how many products and lines use it. A group that still has categories cannot be deleted; the user is told how many. |
| FR-38 | A product always belongs to a category, never directly to a group. |
| FR-39 | The user can create a new group and add new or existing categories to it, move a category from one group to another, and take a category out of a group. Groups cannot be nested. A category that has products cannot be turned into a group. |

### 6.9 Default categories

Created once, on first start, when there are no categories. The user can change them freely
afterwards. Names are in Finnish (NFR-15).

| Group | Categories |
|---|---|
| Ruoka | Maitotuotteet, Liha, Kala, Hedelmät, Vihannekset, Kananmunat, Lihan korvaajat, Leivät, Kuivatuotteet, Pakasteet |
| Auto | Polttoaineet, Autotarvikkeet, Autohuolto |
| (no group) | Juomat, Alkoholi, Herkut, Hygienia, Kodin tarvikkeet, Lemmikit, Ulkona syöminen, Muut |

That is 2 groups and 21 categories.

Categorization rule: a product goes by its product type, not by how it is stored. Frozen
fish goes to Kala and frozen vegetables to Vihannekset. Pakasteet is for frozen products
with no type of their own, such as ready meals.

### 6.10 Archiving (later release)

Not part of the MVP. The purpose is a smaller active dataset that still allows comparing
years. Details will be in the archiving spec (`features/archiving.md`).

| ID | Requirement |
|---|---|
| FR-40 | When the user chooses to, they can archive any finished calendar year (not the current year): all receipts whose purchase date is in that year, and their lines, move to separate archive tables in the same database. An archived line keeps its category and group as names (text), so later category changes (FR-36, FR-37) do not touch the archive. An unreviewed receipt in the year blocks archiving; receipts without a purchase date stay in active data. After the data is committed, the year's images move from the done folder to an archive folder (a setting, FR-32); a failed move leaves the image in the done folder and is reported. Archiving is never automatic and cannot be undone; a confirmation shows the counts and suggests a backup first. |
| FR-41 | The user can permanently delete an archived year, after a confirmation that shows the counts and suggests a backup. The app never deletes image files; the user deletes them from the archive folder by hand. |
| FR-42 | Archived data is not included in the totals, budget comparison or exports of active data, and does not appear in the normal views. When a chosen period touches an archived year, these views and exports warn that the archived part is not included. An archived image stays a duplicate for import until its year is permanently deleted. |
| FR-53 | The user can view an archived year read-only on its own page: the totals of the whole year and of each month, per group, category and product. These totals can be exported. Archived receipts are not viewed one by one. Years are compared by viewing or exporting each year separately; there is no side-by-side view. |

### 6.11 Monthly budget (next release)

| ID | Requirement |
|---|---|
| FR-50 | *Next release:* on a separate page, the user sets a monthly budget for each group and each category without a group. The budget is the same for every month, and the total budget is the sum of these amounts. A second page compares the budget with the actual spending of a chosen period and its weeks: a calendar month, or a period from the 15th to the 14th of the next month. Only reviewed receipts count toward the actual spending. A week's budget is the monthly budget divided by the days of the period, times the week's days in that period, so the weeks of a period add up to its budget. The details are in the [spec](features/budget.md). |

## 7. Non-functional requirements

### 7.1 Privacy and security

| ID | Requirement |
|---|---|
| NFR-1 | Images, OCR text and parsed data never leave the computer. OCR and the model run locally; Ollama runs with cloud features disabled. |
| NFR-2 | The backend listens on `127.0.0.1` only. CORS allows only the local UI origin. |
| NFR-3 | Receipt content does not appear in logs or error messages. *Note (2026-11-04):* the message of an unexpected error stays in the log, to help finding its cause. The user accepted this known exception ([security.md](../docs/security.md#known-limits)). |
| NFR-4 | Receipt images, the database and secrets are never committed to version control. |
| NFR-5 | For Sheets export, the service-account key is stored outside the repository and outside cloud-synced folders; the sheet is private and shared only with the service account; the narrowest working scope is used. |

### 7.2 Correctness

| ID | Requirement |
|---|---|
| NFR-6 | Money is stored and calculated as integer cents. |
| NFR-7 | No data is lost on failure: an image is moved only after its data is committed. |

### 7.3 Performance

| ID | Requirement |
|---|---|
| NFR-8 | One receipt is processed (OCR plus model) in under 3 minutes on the user's computer. The model runs on the CPU (see open question 1), and the import runs in the background, so the UI stays usable meanwhile. |
| NFR-9 | UI edits and total updates feel immediate (under 200 ms). |

### 7.4 Platform

| ID | Requirement |
|---|---|
| NFR-10 | Runs on Windows (the user's machine) with Docker. Prerequisites: Docker Desktop, Git and Ollama. Python, Node.js and Tesseract with `fin` and `eng` run in containers; Ollama runs on Windows. |
| NFR-11 | Setup and start are documented in `docs/development.md` and work from a clean checkout. Normal use runs in a run environment built from a known version of the code, without development tools and with its own data; development runs with `docker compose up` on separate data. |
| NFR-15 | The user interface is in Finnish. Documentation and code are in English (see `AGENTS.md`). |

### 7.5 Quality

| ID | Requirement |
|---|---|
| NFR-12 | Development is spec-driven and test-driven (see `AGENTS.md`). Tests use synthetic receipts only. |
| NFR-13 | OCR and the model sit behind backend interfaces. A configuration setting selects the real implementation or a deterministic fake, so tests and E2E runs do not need Tesseract or Ollama and give the same result every time. |
| NFR-14 | The UI is tested at three levels: component tests (Vitest + React Testing Library, API mocked with MSW), and a few end-to-end tests of the main journeys (Playwright, real backend with the fakes from NFR-13). |
| NFR-16 | The UI has one consistent look from one plain CSS stylesheet (no CSS framework), and meets WCAG 2.1 level AA as far as automated checks can tell: every page passes an axe check in the E2E tests. |

## 8. Solution outline (decided)

| Area | Choice |
|---|---|
| OCR | Tesseract 5.x, `fin` + `eng` |
| Parsing and categorization | Local model through Ollama; structured JSON output |
| Backend | Python + FastAPI: preprocessing, OCR, model calls, totals, export |
| Frontend | React + Vite + TypeScript |
| Storage | SQLite |
| Export | CSV first; Google Sheets (gspread) later, behind the same interface |
| Testing | Backend: pytest. UI: Vitest + React Testing Library + MSW. E2E: Playwright. |
| Runtime | Docker Compose: a backend container (with Tesseract) and a UI container (Vite dev server), both on `127.0.0.1`; Ollama on Windows. Used for both normal use and development. |

Main stored entities: **category** (name, optional group; a group is a category without a
parent that holds other categories), **product** (display name, normalized name, category:
the remembered product–category mapping), **receipt** (image hash, file name, store, purchase date, total, raw OCR text,
review state), **receipt line** (name as read, normalized name, quantity, unit price, amount,
category, category source, product). The data model is defined in `docs/datamodel.md`.

## 9. Releases

| Release | Scope |
|---|---|
| MVP | FR-1 to FR-27, FR-29 to FR-39, FR-43 to FR-47, all NFRs except NFR-5 |
| Next | FR-48 PDF export of the totals summary and the budget comparison, FR-49 free date range for totals, FR-50 monthly budget, FR-51 date fields as `dd.mm.yyyy` |
| Later | FR-28 Google Sheets export (with NFR-5), FR-40 to FR-42 and FR-53 archiving (see [section 6.10](#610-archiving-later-release)), FR-52 CSV export of the budget comparison, FR-54 the current year with products, FR-55 the note on old and undated unreviewed receipts, FR-56 and FR-57 the receipt search, FR-58 the store search, FR-59 one month column for a date range |
| Later (candidates) | e-receipt import, content-based duplicate check (same receipt photographed twice), re-parse with a different model, the rest of FR-14 (common character mix-ups and fuzzy matching) |

A suggested order of feature specs for the MVP:

1. Product management: groups, categories and products (`specs/features/product-management.md`),
   including the minimal backend, frontend and SQLite setup it needs
2. Storage and settings for receipts
3. Import with duplicate detection and file moving
4. OCR and parsing
5. Categorization with remembered corrections
6. Review UI
7. Totals
8. CSV export

## 10. Success measures

| Measure | Target |
|---|---|
| Lines needing a manual category correction | Falls over time; under 10 % after the first month of use |
| Receipts with a sum mismatch warning | Under [NEEDS CLARIFICATION] % |
| Time to review one receipt | Under 1 minute |
| Receipt data sent off the machine | None |

## 11. Open questions

1. Resolved (2026-10-28): Intel Core i9-13900H, 64 GB memory, integrated graphics only
   (Iris Xe), so the model runs on the CPU. Measured with `qwen2.5:7b`: prompt 61 tokens/s,
   output 9.6 tokens/s. A 14B model fits in memory but is about half as fast. The NFR-8
   target is 3 minutes per receipt.
2. Resolved (2026-11-04): receipt images are phone photos. HEIC stays unsupported (FR-2), so
   the phone must save JPEG, or the images are converted before import.
3. [NEEDS CLARIFICATION] Should e-receipts (PDF from store apps) be supported, and when?
4. Resolved (2026-10-30): Tesseract + text model, `qwen3:30b-a3b-instruct-2507-q4_K_M`
   ([ADR 0003](../docs/adr/0003-receipt-reading-model.md)). Was: compare Tesseract + text model against a vision model
   on 20–30 real receipts before the parsing spec is approved.
5. Resolved (2026-11-04): no VAT breakdown and no currency other than euro.
6. Resolved (2026-10-30): a receipt is categorized per line only; a receipt with one line
   gets one category through that line ([categorization spec](features/categorization.md)).
7. Resolved (2026-11-02): CSV format details: FR-26.
8. Resolved (2026-11-13): archiving (FR-40 to FR-42, FR-53). Any finished year can be
   archived; the archive is viewed read-only with yearly and monthly totals per group,
   category and product, and their export, but not receipt by receipt; archiving cannot be undone; FR-36 does not update archived lines; images move to
   an archive folder and the user deletes them by hand.

Resolved:

- Default category list: section 6.9 (2026-10-20).
- UI language: Finnish, NFR-15 (2026-10-20).
- Visual style: one plain CSS stylesheet with custom properties, no framework; automated
  accessibility checks with axe (WCAG 2.1 AA): NFR-16 (2026-11-02).
- Two-level categories with user-created groups: FR-11, FR-38, FR-39 (2026-10-20).
- Changing a product's category also updates saved receipt lines: FR-36 (2026-10-20).
- Categorization is per line; a category used by receipt lines cannot be deleted: open question 6, FR-37 (2026-10-30).
- Line editing: fields are independent and never recalculated; discounts are merged into the item's net amount; negative amounts are allowed (deposit refunds); a renamed line follows a matching product: FR-9, FR-18, FR-43 (2026-10-21).
- Deposit refunds do not reduce spending totals: FR-44 (2026-10-21).
- A deposit (pantti) is part of the item's price and is merged into the item's line: FR-9 (2026-10-22).
- Import is started with a button; the folder is not watched: FR-45 (2026-10-21).
- Only an unreviewed receipt can be deleted, and its image stays in the done folder; a
  receipt can be typed in, with an optional image from the failed folder chosen when it is
  created: FR-46, FR-47 (2026-11-02).
- CSV export: two files (lines, and totals in long format), `;` separator, decimal comma, UTF-8 with BOM, Finnish headers: FR-26, open question 7 (2026-11-02).
- Totals and CSV export are limited to a period (one month, a range of months, one ISO week or a range of weeks); the default is the current month; ISO weeks at the period's edges count only their days inside it: FR-25, FR-26 (2026-11-02).
- Failed images move to `source/import_failed` and can be retried: FR-4 (2026-10-21).
- Supported formats are JPEG and PNG only; HEIC and PDF are not supported: FR-2 (2026-10-28).
- Hardware and processing time: CPU only, 3 minutes per receipt: NFR-8, open question 1 (2026-10-28).
- Single user stays: no buyer or family-member field on receipts (2026-10-21).
- Installation and development use Docker; Ollama stays on Windows; settings are in one `.env` file; one way of running for normal use and development: FR-32, NFR-10, NFR-11 (2026-10-23).
- The one way of running was replaced by a run environment beside the development environment, with its own data copied once: NFR-11, ADR 0008 (2026-11-24).
- Archiving is by calendar year, started by the user; archived data is excluded from
  active totals and exports: FR-40, FR-42 (2026-10-20). Any finished year, separate tables
  in the same database, categories stored as names, read-only archive view with yearly and
  monthly totals and export, no undo, images moved to an archive folder: FR-40 to FR-42,
  FR-53, open question 8 (2026-11-13).

## 12. Risks

| Risk | Mitigation |
|---|---|
| OCR quality on faded thermal paper or angled photos | Preprocessing; editable lines in the UI; possible vision-model fallback |
| Model returns wrong or invalid structure | Schema-constrained output, validation, temperature 0, clear failure state |
| Product names vary through OCR noise, so corrections are not reused | Name normalization (FR-14), fuzzy matching if needed |
| Model too slow on the user's hardware | Model is one setting; smaller model; load once at start |
| Same receipt imported twice from different photos | Shown to the user; content-based check as a later candidate |
| Recategorizing a product changes past totals that were already exported (FR-36) | The confirmation tells the user how many saved lines will move; exports are regenerated from the database |

## 13. Glossary

| Term | Meaning |
|---|---|
| Receipt | One purchase, read from one image. |
| Line | One item row on a receipt, with the item's amount after any discount and including any deposit. Deposit refunds are lines of their own. |
| Category | What a product belongs to, e.g. "Maitotuotteet". Totals are calculated per category. |
| Group | A category that holds other categories, e.g. "Ruoka". Its total is the sum of its categories. Products cannot belong to a group directly. |
| Product | A named item with one category, stored once per normalized name. The product list is the remembered product–category mapping. |
| Normalized name | A product or category name after normalization, used for matching and uniqueness. |
| ISO week | Week as defined by ISO 8601: Monday start; week 1 contains the first Thursday of the year. |
| Pantti | Bottle and can deposit, printed as its own line under the item on Finnish receipts. Part of the item's price: merged into the item's line and counted as spending in its category (FR-9). |
| Panttipalautus | Deposit refund for returned bottles and cans, a negative line on the receipt. Not deducted from spending (FR-44). |

## Related documents

- `AGENTS.md`: development rules, SDD and TDD
- `docs/content-plan.md`: documentation index
- `specs/TEMPLATE.md`: template for the feature specs that implement this PRD
