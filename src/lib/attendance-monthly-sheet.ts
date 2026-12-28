import { isInternshipVisit } from "./attendance-internship.ts";
import { reportAttendancePercentage } from "./attendance-status.ts";
import type {
  AttendanceKind,
  AttendanceRecordV2,
  MonthlyAttendanceReport,
} from "./attendance-v2-api";

const codes = { Present: "P", Absent: "X", Late: "L", Permission: "M", Free: "F" };
const signatures = ["HEAD DEPARTMENT", "ATTENDANCE TAKER", "DIRECTOR", "OFFICIAL STAMP"];
const escapeHtml = (value: unknown) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

export interface MonthlySheetOptions {
  kind: AttendanceKind;
  month: string;
  context: string;
  academicYear: string;
  report: MonthlyAttendanceReport;
}

/** Uses saved records only. Calendar columns do not imply expected attendance. */
export function buildMonthlyAttendanceSheet(options: MonthlySheetOptions) {
  const { kind, month, report } = options;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Select a valid month.");
  const [year, monthNumber] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const days = Array.from({ length: count }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    return {
      date,
      holiday: [4, 5].includes(new Date(`${date}T12:00:00Z`).getUTCDay()),
      label: `${i + 1}\n${new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).toUpperCase()}`,
    };
  });
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));
  const internshipCells = report.data.map((row) =>
    days.flatMap((day) => [
      kind === "daily" && isInternshipVisit(row, day.date),
      kind === "daily" && isInternshipVisit(row, day.date),
    ]),
  );
  const rows = report.data.map((row, index) => {
    const records = report.details.filter(
      (record) =>
        record.studentId === row.studentId &&
        record.classId === row.classId &&
        record.termId === row.termId &&
        (kind === "daily" || record.subjectId === row.subjectId),
    );
    const name = row.fullName;
    const cells = days.flatMap((day) => {
      const saved = records.filter((record) => record.attendanceDate.slice(0, 10) === day.date);
      const session = (value: AttendanceRecordV2["attendanceSession"]) =>
        saved
          .filter((record) => record.attendanceSession === value)
          .sort((a, b) => String(a.lessonId ?? "").localeCompare(String(b.lessonId ?? "")));
      const format = (records: AttendanceRecordV2[]) =>
        records.length
          ? records
              .map(
                (record) =>
                  `${kind === "lesson" ? `${record.lessonId || "?"}:` : ""}${codes[record.status]}`,
              )
              .join(" ")
          : kind === "daily" && isInternshipVisit(row, day.date)
            ? "IV"
            : day.holiday
              ? "H"
              : "-";
      return [format(session("BeforeBreak")), format(session("AfterBreak"))];
    });
    return [String(index + 1), name, ...cells];
  });
  const totals = report.totals ?? {
    students: new Set(report.data.map((row) => row.studentId)).size,
    Present: report.data.reduce((sum, row) => sum + row.Present, 0),
    Absent: report.data.reduce((sum, row) => sum + row.Absent, 0),
    Late: report.data.reduce((sum, row) => sum + row.Late, 0),
    Permission: report.data.reduce((sum, row) => sum + row.Permission, 0),
    Free: report.data.reduce((sum, row) => sum + (row.Free ?? 0), 0),
    notTaken: null,
  };
  const recorded =
    totals.Present + totals.Absent + totals.Late + totals.Permission + (totals.Free ?? 0);
  const rate = reportAttendancePercentage(report);
  const stats = [
    ["STUDENTS", String(totals.students)],
    [kind === "daily" ? "MARKED SESSIONS" : "RECORDED LESSONS", String(recorded)],
    ["PRESENT", String(totals.Present)],
    ["ABSENT", String(totals.Absent)],
    ...(kind === "daily" ? [["FREE (F)", String(totals.Free ?? 0)]] : []),
    ["RATE", rate == null ? "-" : Number(rate.toFixed(1)) + "%"],
  ];
  return {
    title:
      kind === "daily"
        ? "Monthly Class Attendance Sheet"
        : "Monthly Subject Lesson Attendance Sheet",
    subtitle: `${monthLabel} / ${options.context || "All permitted classes and terms"} / Academic year: ${options.academicYear} / Days 1-${count}`,
    head: ["No", "Name", ...days.map((day) => day.label)],
    rows,
    internshipCells,
    holidayDays: days.map((day) => day.holiday),
    stats,
    legend: `Each day: left = Before break; right = After break. ${kind === "lesson" ? "Each lesson is shown as period:status (? = no period identifier). " : ""}${kind === "daily" ? "F = Free (authorized release)   IV = Internship Visit   " : ""}H = Holiday (Thursday/Friday; saved attendance still shown)   P = Present   M = Permission   X = Absent   L = Late   - = Not recorded (not confirmed absence).`,
    note: `Rate = Present / (Present + Absent + Late + Permission) x 100. Free and Not taken excluded. Expected coverage: ${totals.notTaken == null ? "Unavailable" : `${totals.notTaken} not taken`}.`,
    filename: `${kind}-monthly-attendance-${month}.pdf`,
  };
}

export type MonthlyAttendanceSheet = ReturnType<typeof buildMonthlyAttendanceSheet>;

export function monthlyAttendancePrintHtml(sheet: MonthlyAttendanceSheet) {
  const lines = (text: string) => text.split("\n").map(escapeHtml).join("<br>");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(sheet.title)}</title><style>
    @page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:9px Arial,sans-serif;color:#071b39;margin:0}header{text-align:center;border-bottom:1.5px solid #00885e;padding:7px 0}h1{font-size:20px;margin:5px 0}header strong{letter-spacing:2px;color:#00885e;font-size:11px}header p{margin:3px 0;font-size:9px}.stats{display:flex;gap:9px;margin:10px 0}.stat{flex:1;border:1px solid #d2dbe7;border-radius:3px;padding:8px}.stat small{display:block;font-size:7px;color:#506480}.stat b{display:block;font-size:13px;margin-top:4px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:0.5px solid #a5b9d2;padding:2px 1px;text-align:center;font-size:6px;overflow-wrap:anywhere}th{background:#f1f5fa;font-size:6px}td:nth-child(2){text-align:left;padding:3px;font-size:6.5px}td{color:#087a62}td:first-child,td:nth-child(2){color:#071b39}thead{display:table-header-group}tr{break-inside:avoid}.legend{font-size:7px;margin:7px 0;line-height:1.6}.signatures{display:flex;gap:28px;margin-top:28px;break-inside:avoid}.signatures div{flex:1;border-top:1px solid #c4cfde;padding-top:8px;font-size:7px;font-weight:bold}.absent{color:#e02e3d}.late{color:#aa6900}.permission{color:#7040b0}.missing{color:#7d8ba0}.free{color:#7c3aed}.internship{background:#e0f2fe!important;color:#0369a1;print-color-adjust:exact;-webkit-print-color-adjust:exact}.holiday{background:#fff0f1!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}th.holiday,.holiday-mark{color:#c53646}
    </style></head><body><header><strong>HARGEISA TECHNICAL INSTITUTE</strong><h1>${escapeHtml(sheet.title)}</h1><p>${escapeHtml(sheet.subtitle)}</p></header><div class="stats">${sheet.stats.map(([label, value]) => `<div class="stat"><small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b></div>`).join("")}</div><table><colgroup><col style="width:3%"><col style="width:17%">${Array.from({ length: (sheet.head.length - 2) * 2 }, () => `<col>`).join("")}</colgroup><thead><tr>${sheet.head.map((text, index) => `<th${index > 1 ? ` colspan="2"${sheet.holidayDays[index - 2] ? ` class="holiday" title="Holiday"` : ""}` : ""}>${lines(text)}</th>`).join("")}</tr></thead><tbody>${
      sheet.rows.length
        ? sheet.rows
            .map(
              (row, rowIndex) =>
                `<tr>${row
                  .map(
                    (text, index) =>
                      `<td${index > 1 && sheet.internshipCells[rowIndex]?.[index - 2] ? ` class="internship" title="Internship Visit"` : index > 1 && sheet.holidayDays[Math.floor((index - 2) / 2)] ? ` class="holiday"` : ""}>${
                        index < 2
                          ? lines(text)
                          : text
                              .split("\n")
                              .map((line) =>
                                line
                                  .split(" ")
                                  .map(
                                    (token) =>
                                      `<span class="${token.endsWith("X") ? "absent" : token.endsWith("L") ? "late" : token.endsWith("M") ? "permission" : token === "-" ? "missing" : token === "F" ? "free" : token === "H" ? "holiday-mark" : ""}">${escapeHtml(token)}</span>`,
                                  )
                                  .join(" "),
                              )
                              .join("<br>")
                      }</td>`,
                  )
                  .join("")}</tr>`,
            )
            .join("")
        : `<tr><td colspan="${2 + (sheet.head.length - 2) * 2}">No attendance records for the selected filters.</td></tr>`
    }</tbody></table><p class="legend">${escapeHtml(sheet.legend)}<br>${escapeHtml(sheet.note)}</p><div class="signatures">${signatures.map((label) => `<div>${label}</div>`).join("")}</div></body></html>`;
}

export async function createMonthlyAttendancePdf(sheet: MonthlyAttendanceSheet) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const width = pdf.internal.pageSize.getWidth();
  const margin = 9;
  const content = width - margin * 2;
  pdf.setTextColor(0, 128, 91).setFont("helvetica", "bold").setFontSize(10);
  pdf.text("HARGEISA TECHNICAL INSTITUTE", width / 2, 17, { align: "center" });
  pdf.setTextColor(7, 27, 57).setFontSize(18);
  pdf.text(sheet.title, width / 2, 25, { align: "center" });
  pdf.setFont("helvetica", "normal").setFontSize(8);
  const subtitle = pdf.splitTextToSize(sheet.subtitle, content);
  pdf.text(subtitle, width / 2, 31, { align: "center" });
  const ruleY = 34 + (subtitle.length - 1) * 3;
  pdf.setDrawColor(0, 136, 94).line(margin, ruleY, width - margin, ruleY);
  sheet.stats.forEach(([label, value], index) => {
    const boxWidth = (content - (sheet.stats.length - 1) * 3) / sheet.stats.length;
    const x = margin + index * (boxWidth + 3);
    pdf
      .setDrawColor(210, 219, 231)
      .setLineWidth(0.2)
      .roundedRect(x, ruleY + 3, boxWidth, 15, 1, 1);
    pdf
      .setTextColor(80, 100, 128)
      .setFontSize(6)
      .text(label, x + 2, ruleY + 8);
    pdf
      .setTextColor(7, 27, 57)
      .setFont("helvetica", "bold")
      .setFontSize(11)
      .text(value, x + 2, ruleY + 14);
  });
  const columnCount = 2 + (sheet.head.length - 2) * 2;
  const shiftWidth = (content - 8 - 49) / (columnCount - 2);
  autoTable(pdf, {
    startY: ruleY + 22,
    margin: { left: margin, right: margin, top: 12, bottom: 14 },
    head: [sheet.head.map((text, index) => ({ content: text, colSpan: index > 1 ? 2 : 1 }))],
    body: sheet.rows.length
      ? sheet.rows
      : [
          [
            {
              content: "No attendance records for the selected filters.",
              colSpan: columnCount,
            },
          ],
        ],
    theme: "grid",
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 5.1,
      cellPadding: { top: 0.8, bottom: 0.8, left: 0.25, right: 0.25 },
      lineColor: [165, 185, 210],
      lineWidth: 0.15,
      textColor: [7, 27, 57],
      halign: "center",
      valign: "middle",
      overflow: "linebreak",
    },
    headStyles: { fillColor: [241, 245, 250], textColor: [7, 27, 57], fontSize: 5.1 },
    columnStyles: Object.fromEntries(
      Array.from({ length: columnCount }, (_, index) => [
        index,
        {
          cellWidth: index === 0 ? 8 : index === 1 ? 49 : shiftWidth,
          ...(index === 1 ? { halign: "left" as const } : {}),
        },
      ]),
    ),
    didParseCell: (cell) => {
      if (cell.column.index < 2) return;
      if (
        cell.section === "body" &&
        sheet.internshipCells[cell.row.index]?.[cell.column.index - 2]
      ) {
        cell.cell.styles.fillColor = [224, 242, 254];
      }
      if (sheet.holidayDays[Math.floor((cell.column.index - 2) / 2)]) {
        cell.cell.styles.fillColor = [255, 240, 241];
        if (cell.section === "head") cell.cell.styles.textColor = [197, 54, 70];
      }
      if (cell.section !== "body") return;
      const text = cell.cell.text.join(" ");
      if (text === "IV") {
        cell.cell.styles.textColor = [3, 105, 161];
        return;
      }
      if (text === "F") {
        cell.cell.styles.textColor = [124, 58, 237];
        return;
      }
      cell.cell.styles.textColor =
        text === "F"
          ? [124, 58, 237]
          : text === "H"
            ? [197, 54, 70]
            : /X/.test(text)
              ? [224, 46, 61]
              : /L/.test(text)
                ? [170, 105, 0]
                : /M/.test(text)
                  ? [112, 64, 176]
                  : /P/.test(text)
                    ? [8, 122, 98]
                    : [125, 139, 160];
    },
  });
  let y = (pdf as typeof pdf & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  const notes = pdf.splitTextToSize(`${sheet.legend}\n${sheet.note}`, content);
  if (y + notes.length * 3 + 23 > pdf.internal.pageSize.getHeight() - 10) {
    pdf.addPage();
    y = 15;
  }
  pdf.setFont("helvetica", "normal").setTextColor(7, 27, 57).setFontSize(7).text(notes, margin, y);
  y += notes.length * 3 + 13;
  signatures.forEach((label, index) => {
    const x = margin + (index * content) / 4;
    pdf.setDrawColor(196, 207, 222).line(x, y, x + content / 4 - 10, y);
    pdf
      .setFont("helvetica", "bold")
      .setFontSize(6)
      .text(label, x, y + 5);
  });
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal").setFontSize(6).setTextColor(80, 100, 128);
    pdf.text(
      `${sheet.title} | ${page} / ${pdf.getNumberOfPages()}`,
      width - margin,
      pdf.internal.pageSize.getHeight() - 5,
      { align: "right" },
    );
  }
  return pdf;
}
