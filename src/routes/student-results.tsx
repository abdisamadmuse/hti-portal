import { localIdLookup } from "@/lib/student-portal";
import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, type FormEvent } from "react";
import { GraduationCap, Search, LogOut, BookOpen, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "@/components/student-results.css";
import {
  UserRound,
  CalendarDays,
  Layers,
  Trophy,
  ClipboardCheck,
  Percent,
  CircleCheck,
  CircleAlert,
  ChartColumn,
  Download,
  Printer,
  Atom,
  Calculator,
  CodeXml,
  Network,
  TrendingUp,
  BookMarked,
  Landmark,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export const Route = createFileRoute("/student-results")({ component: Portal });
type Scores = {
  total?: number;
  maximum?: number;
  percentage?: number;
  grade?: string;
  status?: string;
};
type Exam = Scores & {
  exam: string;
  year: string;
  term: string;
  group: string;
  position?: number;
  subjects: (Scores & {
    name: string;
    examMark?: number;
    hasPractical: boolean;
    hasMonthly: boolean;
    practical?: number;
    monthly?: number;
  })[];
};
type ResponseData = { fullName: string; admissionNo: string; results: Exam[] };
function Portal() {
  const [data, setData] = useState<ResponseData>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [index, select] = useState(0);
  const result = data?.results[index];
  useEffect(() => {
    if (!data) return;
    const clear = () => setData(undefined);
    const timeout = setTimeout(clear, 5 * 60 * 1000);
    window.addEventListener("pagehide", clear);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("pagehide", clear);
    };
  }, [data]);
  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = JSON.stringify(Object.fromEntries(new FormData(form)));
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest<ResponseData>("/student-portal/lookup", {
        method: "POST",
        body,
        cache: "no-store",
      });
      select(0);
      setData(response);
    } catch (e) {
      setError((e as Error).message);
      const code = form.querySelector<HTMLInputElement>("[name=code]");
      if (code) code.value = "";
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sp-page">
      <header>
        <div className="sp-wrap flex items-center gap-3">
          <img
            src="/hti-logo.png"
            className="size-14 rounded-full bg-white object-contain p-1"
            alt=""
          />
          <div>
            <strong className="text-xl sm:text-2xl">HTI Connect</strong>
            <p className="text-xs sm:text-sm">Hargeisa Technical Institute</p>
          </div>
          <span className="hidden sm:block ml-4 border-l pl-6 text-lg">Student Portal</span>
          {data && (
            <Button
              className="ml-auto border border-white bg-emerald-950/65 text-white hover:bg-emerald-950 rounded-xl px-5"
              onClick={() => setData(undefined)}
            >
              <LogOut /> Exit
            </Button>
          )}
        </div>
        <svg viewBox="0 0 1440 65" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#81ceab" d="M300 65 Q600 -22 900 39L900 65Z" />
          <path fill="#77b339" d="M0 16 Q140 56 400 56V65H0Z" />
          <path fill="#f6f9fd" d="M0 49 C240 83 360 4 870 30 S1160 86 1440 48V65H0Z" />
        </svg>
      </header>
      <div className="sp-wrap sp-body">
        <div className="sp-title">
          <h1>
            <GraduationCap />
            Student Examination Results
          </h1>
          <p>View your published examination results, subject scores and overall performance.</p>
        </div>
        {!data ? (
          <section className="mx-auto max-w-md px-4 pt-5">
            <div className="sp-panel space-y-5 border bg-card p-6 sm:p-8">
              <div className="grid size-12 place-items-center rounded-2xl bg-emerald-50 text-primary">
                <BookOpen />
              </div>
              <div>
                <h2>Find your results</h2>
                <p className="mt-2 text-sm text-slate-600">
                  Enter your admission number{!localIdLookup && " and private code"} to view your
                  published exam results.
                </p>
              </div>
              <form autoComplete="off" onSubmit={lookup} className="space-y-4">
                <label className="block text-sm font-medium">
                  Admission number
                  <Input
                    name="admissionNo"
                    required
                    maxLength={80}
                    placeholder="HTI-0000"
                    className="mt-2 h-11"
                    autoCapitalize="characters"
                  />
                </label>
                {!localIdLookup && (
                  <label className="block text-sm font-medium">
                    Private code
                    <Input
                      type="password"
                      name="code"
                      required
                      maxLength={40}
                      autoComplete="off"
                      className="mt-2 h-11"
                      placeholder="Enter your private code"
                    />
                  </label>
                )}
                {error && (
                  <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={busy} className="h-11 w-full">
                  <Search />
                  {busy ? "Checking…" : "View Results"}
                </Button>
              </form>
              {!localIdLookup && (
                <p className="border-t pt-4 text-sm text-slate-600">
                  Need a code? Contact the HTI exams office.
                </p>
              )}
            </div>
          </section>
        ) : (
          <>
            <section className="sp-panel sp-banner">
              <div className="flex items-center gap-4 min-w-0">
                <UserRound className="sp-avatar" />
                <div className="min-w-0">
                  <h2>{data.fullName}</h2>
                  <p>{data.admissionNo}</p>
                  {result && (
                    <>
                      <select
                        aria-label="Published examinations"
                        value={index}
                        onChange={(e) => select(Number(e.target.value))}
                      >
                        {data.results.map((r, i) => (
                          <option key={i} value={i}>
                            {r.exam} · {r.term} · {r.year} · {r.group}
                          </option>
                        ))}
                      </select>
                      <strong className="hidden print:block">{result.exam}</strong>
                    </>
                  )}
                </div>
              </div>
              {result && (
                <div className="sp-info">
                  {[
                    { icon: CalendarDays, label: "Academic Year", value: result.year },
                    { icon: Layers, label: "Term", value: result.term },
                    { icon: GraduationCap, label: "Class", value: result.group },
                    { icon: BookOpen, label: "Position", value: result.position },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label}>
                      <Icon />
                      <div>
                        {label}
                        <strong>{value ?? "—"}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            {result ? (
              <Report key={index} r={result} student={data} />
            ) : (
              <p className="sp-panel">No results have been published for you yet.</p>
            )}
            <p className="flex justify-center gap-2 text-sm text-slate-600 print:hidden">
              <ShieldCheck size={18} />
              This page closes after five minutes. Exit when finished.
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function score(n?: number, unit = "") {
  return n == null || !Number.isFinite(Number(n)) ? "—" : Number(n).toFixed(2) + unit;
}
function outcome(status?: string) {
  return /^pass(ed)?$/i.test(status ?? "")
    ? "pass"
    : /^fail(ed)?$/i.test(status ?? "")
      ? "fail"
      : "other";
}
function subjectIcon(name: string) {
  if (/math/i.test(name)) return Calculator;
  if (/physics|science|chem/i.test(name)) return Atom;
  if (/web|program/i.test(name)) return CodeXml;
  if (/network/i.test(name)) return Network;
  if (/entre|business/i.test(name)) return TrendingUp;
  if (/islam|history/i.test(name)) return Landmark;
  return BookMarked;
}
function details(s: Exam["subjects"][number]) {
  return s.hasPractical || s.hasMonthly
    ? [
        (s.hasPractical ? "Theory " : "Exam ") + score(s.examMark),
        s.hasPractical && "Practical " + score(s.practical),
        s.hasMonthly && "Monthly " + score(s.monthly),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
}
function values(s: Scores) {
  return [
    score(s.total),
    score(s.maximum),
    score(s.percentage, "%"),
    s.grade ?? "—",
    s.status ?? "—",
  ];
}
const columns = ["Marks", "Maximum", "Percentage", "Grade", "Result"];
function Cells({ s }: { s: Scores }) {
  return (
    <>
      {values(s).map((v, i) => (
        <td key={i} data-label={columns[i]}>
          {i === 4 ? <span className={"sp-pill " + outcome(s.status)}>{v}</span> : v}
        </td>
      ))}
    </>
  );
}
function Report({ r, student }: { r: Exam; student: ResponseData }) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const status = outcome(r.status);
  const average = score(r.percentage, "%");
  const cards = [
    {
      label: "Total Marks",
      value: score(r.total) + " / " + score(r.maximum),
      icon: ClipboardCheck,
      color: "#0986ef",
    },
    { label: "Average", value: average, icon: Percent, color: "#00973a" },
    { label: "Grade", value: r.grade, icon: Layers, color: "#8036ed" },
    { label: "Position", value: r.position, icon: Trophy, color: "#ed9400" },
    {
      label: "Result",
      value: r.status,
      icon: status === "pass" ? CircleCheck : CircleAlert,
      color: status === "pass" ? "#008936" : status === "fail" ? "#c13746" : "#526681",
    },
  ];

  const [printUrl, setPrintUrl] = useState("");
  useEffect(
    () => () => {
      if (printUrl) URL.revokeObjectURL(printUrl);
    },
    [printUrl],
  );
  async function exportResult(print: boolean) {
    setSaving(true);
    setFailed(false);
    try {
      const doc = await createReport(student, r);
      if (print) setPrintUrl(URL.createObjectURL(doc.output("blob")));
      else doc.save("HTI-examination-result.pdf");
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="sp-cards">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div className="sp-panel" key={label} style={{ "--tone": color } as React.CSSProperties}>
            <Icon />
            <div>
              {label}
              <strong>{value ?? "—"}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="sp-grid">
        <section className="sp-panel sp-table">
          <h2>
            <BookOpen />
            Subject Results
          </h2>
          <table>
            <thead>
              <tr>
                {["#", "Subject", ...columns].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.subjects.map((s, i) => {
                const Icon = subjectIcon(s.name);
                return (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <th scope="row">
                      <Icon size={19} />
                      {s.name}
                      {details(s) && <small>{details(s)}</small>}
                    </th>
                    <Cells s={s} />
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={2}>Total</th>
                <Cells s={r} />
              </tr>
            </tfoot>
          </table>
          {!r.subjects.length && <p>No subject details available.</p>}
        </section>
        <aside>
          <section className="sp-panel">
            <h2>
              <ChartColumn />
              Overall Performance
            </h2>
            <div className="sp-chart">
              <div
                className="sp-ring"
                style={{
                  background:
                    "conic-gradient(#009647 " +
                    Math.max(0, Math.min(100, Number(r.percentage) || 0)) +
                    "%, #e6edf4 0)",
                }}
              >
                <div>
                  <strong>{average}</strong>Overall Score
                </div>
              </div>
              <div>
                {cards.slice(2).map(({ label, value, icon: Icon, color }) => (
                  <div key={label}>
                    <Icon style={{ color }} />
                    {label} <b>{value ?? "—"}</b>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <div className={"sp-note " + status}>
            <span aria-hidden="true">{status === "pass" ? "🏆" : "🌱"}</span>
            <div>
              <h2>
                {status === "pass"
                  ? "Congratulations!"
                  : status === "fail"
                    ? "Keep going!"
                    : "Keep learning!"}
              </h2>
              {status === "pass"
                ? "You passed this examination" +
                  (average === "—" ? "" : " with an overall score of " + average) +
                  "."
                : status === "fail"
                  ? "Review your lower scores with your teachers and choose one topic to practise next."
                  : "Review your subject scores and ask your teachers about the next steps."}
            </div>
          </div>
          <div className="sp-actions">
            <Button disabled={saving} onClick={() => exportResult(false)}>
              <Download />
              {saving ? "Preparing PDF…" : "Download Result (PDF)"}
            </Button>
            <Button variant="outline" disabled={saving} onClick={() => exportResult(true)}>
              <Printer />
              Print Result
            </Button>
          </div>
          {printUrl && (
            <iframe
              key={printUrl}
              src={printUrl}
              title="Print examination report"
              className="fixed w-px h-px opacity-0 pointer-events-none"
              tabIndex={-1}
              onLoad={(event) => {
                try {
                  event.currentTarget.contentWindow?.print();
                } catch {
                  setFailed(true);
                }
              }}
            />
          )}
          {failed && <p role="alert">Could not prepare the report. Please try again.</p>}
        </aside>
      </div>
    </>
  );
}

async function createReport(student: ResponseData, r: Exam) {
  const logo = new Image();
  logo.src = "/hti-logo.png";
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    logo.decode(),
  ]);
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait", compress: true });
  const center = doc.internal.pageSize.getWidth() / 2;
  const left = center - 255.5;
  const navy = "#17365d",
    ink = "#17334d";
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    color = navy,
    align: "left" | "center" | "right" = "center",
    width = 511,
  ) {
    doc
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .setTextColor(color);
    const length = doc.getTextWidth(text);
    if (length > width) doc.setFontSize((size * width) / length);
    doc.text(text, x, y, { align });
  }
  doc.addImage(logo, "PNG", center - 28, 13, 56, 56);
  label("HARGEISA TECHNICAL INSTITUTE", center, 89, 19, true, ink);
  label(
    "Tel: 252-2-525766  |  info@hargeisatechnicalinstitute.org  |  Pepsi Road, Hargeisa",
    center,
    108,
    9,
    false,
    "#4d617a",
  );
  doc
    .setDrawColor(navy)
    .setLineWidth(2)
    .line(left, 128, left + 511, 128);
  label("STUDENT EXAMINATION RESULTS", center, 161, 19, true);
  label("Academic Year " + r.year + " | " + r.exam, center, 177.65, 10);
  function info(title: string, value: string, right: boolean, y: number) {
    label(title, right ? 326 : 48, y, 10, true, navy, "left");
    doc.setFont("helvetica", "normal").setFontSize(10).setTextColor("#212b38");
    const lines: string[] = doc.splitTextToSize(value || "—", right ? 142 : 188);
    doc.text(lines, right ? 405 : 130, y, { lineHeightFactor: 1.15 });
    return Math.max(0, lines.length - 1) * 11.5;
  }
  const extra = Math.max(
    info("Student Name:", student.fullName, false, 220),
    info("Student ID:", student.admissionNo, true, 220),
  );
  doc
    .setDrawColor("#e0e8f0")
    .setLineWidth(0.5)
    .line(48, 232 + extra, 547, 232 + extra);
  const offset =
    extra +
    Math.max(
      info("Class:", r.group, false, 245 + extra),
      info("Examination:", [r.exam, r.term].filter(Boolean).join(" / "), true, 245 + extra),
    );
  const summary = [
    score(r.total).replace(/\.00$/, "") + " / " + score(r.maximum).replace(/\.00$/, ""),
    score(r.percentage, "%"),
    r.grade ?? "—",
    String(r.position ?? "—"),
    r.status?.toUpperCase() ?? "—",
  ];
  doc
    .setLineWidth(0.6)
    .setDrawColor("#ced9e7")
    .rect(left, 295.85 + offset, 511, 57.75);
  ["TOTAL MARKS", "AVERAGE", "GRADE", "POSITION", "RESULT"].forEach((title, i) => {
    const x = left + i * 102.2;
    if (i) doc.line(x, 295.85 + offset, x, 353.6 + offset);
    label(title, x + 51.1, 315.85 + offset, 8, true, ink);
    label(
      summary[i],
      x + 51.1,
      335.65 + offset,
      17,
      true,
      i === 4 && outcome(r.status) === "pass" ? "#075843" : navy,
      "center",
      94,
    );
  });
  label("Subject Results", 48, 380.6 + offset, 13, true, ink, "left");
  const band = { fillColor: navy, textColor: "#ffffff", fontStyle: "bold" as const };
  autoTable(doc, {
    startY: 393.15 + offset,
    margin: { left, right: left, top: 48, bottom: 65 },
    theme: "plain",
    head: [["Subject", ...columns]],
    body: r.subjects.map((s) => [s.name, ...values(s)]),
    foot: [["Total", ...values(r)]],
    showFoot: "lastPage",
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 10,
      textColor: "#000000",
      halign: "center",
      valign: "middle",
      cellPadding: 6,
      minCellHeight: 26,
    },
    headStyles: band,
    footStyles: band,
    columnStyles: {
      0: { cellWidth: 164 },
      1: { cellWidth: 67 },
      2: { cellWidth: 71 },
      3: { cellWidth: 85 },
      4: { cellWidth: 56 },
      5: { cellWidth: 68 },
    },
    didParseCell({ column, cell, row, section }) {
      if (column.index === 0) cell.styles.halign = "left";
      if (section === "body" && row.index % 2) cell.styles.fillColor = "#eaf0f7";
    },
  });
  let y = (doc as typeof doc & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 28;
  if (y + 60 > 778) {
    doc.addPage();
    y = 85;
  }
  for (const [x, name, role] of [
    [center - 127.75, "Hassan Hussein Nuuh", "Director"],
    [center + 127.75, "Ayaan Mawliid", "Head of Examination"],
  ] as const) {
    doc
      .setDrawColor(0)
      .setLineWidth(0.65)
      .line(x - 73.4, y, x + 73.4, y);
    label(name, x, y + 21.85, 11, true, ink);
    label(role, x, y + 42.7, 10, false, ink);
  }
  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page);
    doc.setDrawColor(navy).setLineWidth(1).line(42, 793.89, 553, 793.89);
    label("HTI Connect  |  Student Examination Results", 42, 807.89, 8, false, "#64748b", "left");
    label("Page " + page, 553, 807.89, 8, false, "#64748b", "right");
  }
  return doc;
}
