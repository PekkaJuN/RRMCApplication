import type { TotalsColumn, TotalsRow } from "../api/totals";
import { formatCents } from "../format";
import { fi } from "../i18n/fi";
import { columnHeading, daysHeading, type TableUnit } from "../period";

interface Props {
  label: string;
  /** Which columns these are: weeks, months, or one column of a whole date range, whose
   * cells sum the rows' months (range month column PC1, PC2). */
  unit: TableUnit;
  columns: TotalsColumn[];
  rows: TotalsRow[];
  totals: number[];
  /** The ids of the expanded groups; shared by both tables of the page. */
  expanded: ReadonlySet<number>;
  onToggle: (groupId: number) => void;
}

/** Integer cents added up. */
function sum(amounts: number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}

/** One totals table: a row per group, category without a group and no category, then the
 * total; a group's categories show when it is expanded (totals spec PC4). */
export function TotalsTable({ label, unit, columns, rows, totals, expanded, onToggle }: Props) {
  const amountsOf = (row: TotalsRow) =>
    unit === "week" ? row.weeks : unit === "month" ? row.months : [sum(row.months)];
  const footer = unit === "range" ? [sum(totals)] : totals;
  const heading = (column: TotalsColumn) =>
    unit === "range"
      ? daysHeading(column.start_date, column.end_date)
      : columnHeading(column, unit);

  function amountCells(amounts: number[]) {
    return amounts.map((amount, index) => (
      <td key={columns[index]?.key} className="amount">
        {formatCents(amount)}
      </td>
    ));
  }

  function rowsOf(row: TotalsRow) {
    if (row.kind !== "group" || row.id === null) {
      return [
        <tr key={`${row.kind}-${row.id ?? "none"}`}>
          <th scope="row">{row.name ?? fi.totals.noCategory}</th>
          {amountCells(amountsOf(row))}
        </tr>,
      ];
    }
    const groupId = row.id;
    const name = row.name ?? "";
    const open = expanded.has(groupId);
    return [
      <tr key={`group-${groupId}`} className="row-group">
        <th scope="row">
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? fi.totals.collapse(name) : fi.totals.expand(name)}
            onClick={() => onToggle(groupId)}
          >
            {open ? "−" : "+"}
          </button>{" "}
          {name}
        </th>
        {amountCells(amountsOf(row))}
      </tr>,
      ...(open
        ? row.categories.map((category) => (
            <tr key={`category-${category.id ?? "none"}`} className="row-category">
              <th scope="row">{category.name}</th>
              {amountCells(amountsOf(category))}
            </tr>
          ))
        : []),
    ];
  }

  return (
    <div className="table-box">
      <table aria-label={label}>
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">{fi.totals.category}</th>
            {columns.map((column) => (
              <th key={column.key} scope="col" className="amount">
                {heading(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{rows.flatMap(rowsOf)}</tbody>
        <tfoot>
          <tr className="row-total">
            <th scope="row">{fi.totals.total}</th>
            {amountCells(footer)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
