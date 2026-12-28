import type { DashboardDepartment } from "@/lib/dashboard-api";

export function ProgramDataTable({ rows, label }: { rows: DashboardDepartment[]; label: string }) {
  const hasOther = rows.some((row) => row.other > 0);
  const totals = rows.reduce(
    (sum, row) => ({
      vocational: sum.vocational + row.vocational,
      secondary: sum.secondary + row.secondary,
      other: sum.other + row.other,
      total: sum.total + row.total,
    }),
    { vocational: 0, secondary: 0, other: 0, total: 0 },
  );
  const format = (value: number) => value.toLocaleString();
  const firstColumn = "Department";
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-emerald-500" aria-hidden="true" />
          <h4 className="text-xs font-semibold text-slate-800">
            {firstColumn === "Department" ? "Department breakdown" : "Graduation breakdown"}
          </h4>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
          {rows.length} {firstColumn === "Department" ? "departments" : "years"}
        </span>
      </div>
      <div
        className="overflow-x-auto"
        role="region"
        aria-label={label + " data table"}
        tabIndex={0}
      >
        <table className="w-full min-w-[410px] border-collapse text-left text-xs tabular-nums">
          <caption className="sr-only">{label}</caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-2.5">
                {firstColumn}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-emerald-700">
                Vocational
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-blue-700">
                Secondary
              </th>
              {hasOther && (
                <th scope="col" className="px-4 py-2.5 text-right">
                  Other
                </th>
              )}
              <th scope="col" className="bg-emerald-50/60 px-4 py-2.5 text-right text-emerald-800">
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr
                className="group transition-colors even:bg-slate-50/40 hover:bg-emerald-50/60"
                key={row.id}
              >
                <th scope="row" className="max-w-64 px-4 py-2.5 font-medium text-slate-700">
                  {row.name}
                </th>
                <td className="px-4 py-2.5 text-right font-medium text-emerald-700">
                  {format(row.vocational)}
                </td>
                <td className="px-4 py-2.5 text-right font-medium text-blue-700">
                  {format(row.secondary)}
                </td>
                {hasOther && (
                  <td className="px-4 py-2.5 text-right text-slate-500">{format(row.other)}</td>
                )}
                <td className="bg-emerald-50/30 px-4 py-2 text-right">
                  <span className="inline-flex min-w-12 justify-end rounded-md bg-emerald-100/70 px-2 py-1 font-semibold text-emerald-900">
                    {format(row.total)}
                  </span>
                  {!!row.classes.length && (
                    <details className="mt-1.5 text-left">
                      <summary className="cursor-pointer whitespace-nowrap text-[10px] font-medium text-blue-600 hover:text-blue-800">
                        View classes
                      </summary>
                      <ul
                        className="mt-2 min-w-48 space-y-2 rounded-lg border border-blue-100 bg-blue-50/50 p-2"
                        aria-label={row.name + " classes"}
                      >
                        {row.classes.map((c) => (
                          <li
                            key={c.id}
                            className="flex items-center justify-between gap-3 text-[11px]"
                          >
                            <span className="text-slate-600">
                              {c.name}
                              <span className="block text-[10px] text-slate-500">
                                {c.id < 0 ? (
                                  "Demo class"
                                ) : (
                                  <>
                                    {c.shift} / Class #{c.id} / Year #{c.academicYearId}
                                  </>
                                )}
                              </span>
                            </span>
                            <span className="font-semibold text-blue-800">{format(c.total)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
            <tr>
              <th scope="row" className="px-4 py-3">
                Overall total
              </th>
              <td className="px-4 py-3 text-right text-emerald-800">{format(totals.vocational)}</td>
              <td className="px-4 py-3 text-right text-blue-800">{format(totals.secondary)}</td>
              {hasOther && <td className="px-4 py-3 text-right">{format(totals.other)}</td>}
              <td className="bg-emerald-100/60 px-4 py-3 text-right text-emerald-900">
                {format(totals.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
