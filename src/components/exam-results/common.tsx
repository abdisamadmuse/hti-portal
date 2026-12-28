import { id } from "@/lib/exam-api";
export function Picker({
  title,
  value,
  options,
  change,
  empty,
}: {
  title: string;
  value?: string | number;
  options: ({ id?: number; _id?: number; name: string } | string)[];
  change: (s: string) => void;
  empty: string;
}) {
  return (
    <label className="block min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
      <span>{title}</span>
      <select
        className="block h-9 w-full truncate rounded-lg border bg-card px-2 text-sm font-normal text-foreground focus:ring-2 focus:ring-primary"
        value={value || ""}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">{empty}</option>
        {options.map((o) =>
          typeof o === "string" ? (
            <option key={o}>{o}</option>
          ) : (
            <option key={id(o)} value={id(o)}>
              {o.name}
            </option>
          ),
        )}
      </select>
    </label>
  );
}
export function Stats({ items }: { items: Record<string, string | number> }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4 2xl:flex">
      {Object.entries(items).map(([title, v], i) => (
        <div
          key={title}
          className={
            "student-stat min-w-0 flex-1 border p-3 " +
            (title === "Failed"
              ? "stat-rose"
              : /Missing|Incomplete/.test(title)
                ? "stat-amber"
                : /Pass/.test(title)
                  ? ""
                  : i % 2
                    ? "stat-violet"
                    : "stat-blue")
          }
        >
          <div className="text-xs font-medium text-muted-foreground">{title}</div>
          <strong className="text-xl tabular-nums">{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Badge({ value }: { value?: string }) {
  const colors: Record<string, string> = {
    Published: "bg-emerald-50 text-emerald-700",
    Pass: "bg-emerald-50 text-emerald-700",
    Ready: "bg-emerald-50 text-emerald-700",
    Fail: "bg-rose-50 text-rose-700",
    Incomplete: "bg-amber-50 text-amber-800",
    Absent: "bg-orange-50 text-orange-700",
    Pending: "bg-amber-50 text-amber-800",
  };
  return (
    <span
      className={
        "rounded-full px-2.5 py-1 text-xs font-semibold " +
        (colors[value || ""] || "bg-slate-100 text-slate-600")
      }
    >
      {value || "—"}
    </span>
  );
}
