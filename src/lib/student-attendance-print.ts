import { isInternshipVisit } from "./attendance-internship.ts";
import type { MonthlyAttendanceReport, MonthlyAttendanceRow } from "./attendance-v2-api";

const escape = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const percentage = (value: number | null) => (value == null ? "—" : `${Number(value.toFixed(1))}%`);
/** Both reports must be requested for the same full month, student and academic context. */
function buildStudentMonthlyReport({
  studentId,
  studentName,
  month,
  academicYear,
  context,
  daily,
  lesson,
}: {
  studentId: number;
  studentName?: string;
  month: string;
  academicYear: string;
  context: string;
  daily: MonthlyAttendanceReport;
  lesson: MonthlyAttendanceReport;
}) {
  const dailyRows = daily.data.filter((row) => row.studentId === studentId);
  const lessonRows = lesson.data.filter((row) => row.studentId === studentId);
  const name =
    studentName || dailyRows[0]?.fullName || lessonRows[0]?.fullName || `Student #${studentId}`;
  const monthName = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));
  const table = (headers: string[], rows: unknown[][]) =>
    `<table><thead><tr>${headers.map((header) => `<th>${escape(header)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map((row) => `<tr>${row.map((value) => `<td>${escape(value)}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">No saved records for this month.</td></tr>`}</tbody></table>`;
  const [year, monthNumber] = month.split("-").map(Number);
  const days = Array.from(
    { length: new Date(Date.UTC(year, monthNumber, 0)).getUTCDate() },
    (_, index) => {
      const date = month + "-" + String(index + 1).padStart(2, "0");
      const calendarDate = new Date(date + "T12:00:00Z");
      return {
        date,
        internship: dailyRows.some((row) => isInternshipVisit(row, date)),
        number: index + 1,
        holiday: [4, 5].includes(calendarDate.getUTCDay()),
        weekday: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(
          calendarDate,
        ),
      };
    },
  );
  const codes = { Present: "P", Absent: "X", Late: "L", Permission: "M", Free: "F" };
  const dailyRecords = daily.details.filter(
    (record) => record.studentId === studentId && record.attendanceDate.slice(0, 7) === month,
  );
  const dailyGrid =
    '<table class="daily-grid"><thead><tr><th>Session</th>' +
    days
      .map(
        (day) =>
          '<th class="' +
          (day.internship ? "internship" : day.holiday ? "holiday" : "") +
          '">' +
          day.number +
          "<small>" +
          day.weekday +
          "</small></th>",
      )
      .join("") +
    "</tr></thead><tbody>" +
    (["BeforeBreak", "AfterBreak"] as const)
      .map(
        (session) =>
          "<tr><th>" +
          (session === "BeforeBreak" ? "Before break" : "After break") +
          "</th>" +
          days
            .map((day) => {
              const records = dailyRecords.filter(
                (record) =>
                  record.attendanceDate.slice(0, 10) === day.date &&
                  record.attendanceSession === session,
              );
              const statuses = records.length
                ? records.map((record) => codes[record.status])
                : [day.internship ? "IV" : day.holiday ? "H" : "-"];
              return (
                '<td class="' +
                (day.internship ? "internship" : day.holiday ? "holiday" : "") +
                '">' +
                statuses
                  .map((code) => '<span class="status-' + code + '">' + escape(code) + "</span>")
                  .join(" / ") +
                "</td>"
              );
            })
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>";
  const statusDays = (
    row: MonthlyAttendanceRow,
    status: "Present" | "Absent" | "Late" | "Permission",
  ) => {
    const records = lesson.details.filter(
      (record) =>
        record.studentId === studentId &&
        record.classId === row.classId &&
        record.termId === row.termId &&
        record.subjectId === row.subjectId &&
        record.attendanceDate.slice(0, 7) === month &&
        record.status === status,
    );
    return records.length === row[status]
      ? new Set(records.map((record) => record.attendanceDate.slice(0, 10))).size
      : "Unavailable";
  };
  const subjectHead = [
    "Subject",
    "Days attended",
    "Days absent",
    "Days late",
    "Permission",
    "Not Taken",
    "Attendance %",
  ];
  const subjectRows = lessonRows.map((row) => [
    row.subjectName || "Subject #" + (row.subjectId ?? "unavailable"),
    statusDays(row, "Present"),
    statusDays(row, "Absent"),
    statusDays(row, "Late"),
    statusDays(row, "Permission"),
    row.coverage === "available" && row.notTaken != null ? row.notTaken : "Unavailable",
    percentage(row.percentage),
  ]);
  const gridHead = ["Session", ...days.map((day) => day.number + "\n" + day.weekday)];
  const gridRows = (["BeforeBreak", "AfterBreak"] as const).map((session) => [
    session === "BeforeBreak" ? "Before break" : "After break",
    ...days.map((day) => {
      const records = dailyRecords.filter(
        (record) =>
          record.attendanceDate.slice(0, 10) === day.date && record.attendanceSession === session,
      );
      return records.length
        ? records.map((record) => codes[record.status]).join(" / ")
        : day.internship
          ? "IV"
          : day.holiday
            ? "H"
            : "-";
    }),
  ]);
  const freeCount = dailyRows.reduce((sum, row) => sum + (row.Free ?? 0), 0);
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(name)} - Monthly attendance</title><style>
    @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:10px Arial,sans-serif;color:#102440;margin:0}header{text-align:center;border-bottom:2px solid #008b62;padding-bottom:8px}header strong{color:#008b62;letter-spacing:2px;font-size:11px}h1{font-size:19px;margin:8px 0}header p{margin:5px 0}h2{font-size:14px;margin:14px 0 7px;color:#07583f}table{width:100%;border-collapse:collapse;font-size:9px;margin:8px 0}th,td{border:1px solid #d5dfeb;padding:6px;text-align:left;overflow-wrap:anywhere}th{background:#eff5f8}thead{display:table-header-group}tr{break-inside:avoid}.daily-grid{table-layout:fixed;text-align:center}.daily-grid th,.daily-grid td{text-align:center;padding:6px 1px;font-size:9px}.daily-grid th:first-child{width:25mm;text-align:left;padding-left:5px}.daily-grid small{display:block;font-size:6px;font-weight:normal;margin-top:3px}.daily-grid td{font-weight:bold}.holiday{background:#fff0f1!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.status-P{color:#008c63}.status-X{color:#df2946}.status-L{color:#ac7100}.status-M{color:#7040b0}.internship{background:#e0f2fe!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.status-IV{color:#0369a1}.status-F{color:#7c3aed}.status-H{color:#c53646}.status--{color:#8794a5}.signatures{display:flex;gap:30px;margin-top:35px;break-inside:avoid}.signatures span{flex:1;border-top:1px solid #bcc9d8;padding-top:8px;font-size:9px}
    </style></head><body><header><strong>HARGEISA TECHNICAL INSTITUTE</strong><h1>Student Monthly Attendance Report</h1><p><b>${escape(name)}</b></p><p>${escape(monthName)} · Academic year: ${escape(academicYear)}${context ? ` · ${escape(context)}` : ""}</p></header>
    <h2>Daily attendance - Days 1-${days.length}</h2>${dailyGrid}<p class="free-summary">Free (F): ${freeCount}${days.some((day) => day.internship) ? " | IV = Internship Visit" : ""}</p>
    <h2>Attendance by subject</h2>${table(subjectHead, subjectRows)}
    <div class="signatures"><span>Reviewed by</span><span>Student / guardian</span><span>Date / official stamp</span></div></body></html>`;
  return {
    html,
    name,
    subtitle: [monthName, "Academic year: " + academicYear, context].filter(Boolean).join(" / "),
    days,
    gridHead,
    gridRows,
    subjectHead,
    subjectRows,
    freeCount,
  };
}

export type StudentMonthlyReportOptions = Parameters<typeof buildStudentMonthlyReport>[0];
export function studentMonthlyAttendancePrintHtml(options: StudentMonthlyReportOptions) {
  return buildStudentMonthlyReport(options).html;
}
export async function createStudentMonthlyAttendancePdf(options: StudentMonthlyReportOptions) {
  const report = buildStudentMonthlyReport(options);
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const width = pdf.internal.pageSize.getWidth();
  pdf.setFont("helvetica", "bold").setFontSize(10).setTextColor(0, 139, 98);
  pdf.text("HARGEISA TECHNICAL INSTITUTE", width / 2, 16, { align: "center" });
  pdf
    .setTextColor(16, 36, 64)
    .setFontSize(18)
    .text("Student Monthly Attendance Report", width / 2, 25, { align: "center" });
  pdf.setFontSize(11).text(report.name, width / 2, 32, { align: "center" });
  pdf.setFont("helvetica", "normal").setFontSize(8);
  const subtitle = pdf.splitTextToSize(report.subtitle, width - 24);
  pdf.text(subtitle, width / 2, 38, { align: "center" });
  const lineY = 41 + (subtitle.length - 1) * 3;
  pdf.setDrawColor(0, 139, 98).line(12, lineY, width - 12, lineY);
  pdf
    .setFont("helvetica", "bold")
    .setFontSize(11)
    .setTextColor(7, 88, 63)
    .text("Daily attendance - Days 1-" + report.days.length, 12, lineY + 8);
  autoTable(pdf, {
    startY: lineY + 11,
    head: [report.gridHead],
    body: report.gridRows,
    theme: "grid",
    margin: 12,
    styles: {
      fontSize: 7,
      cellPadding: 2,
      halign: "center",
      lineColor: [213, 223, 235],
      lineWidth: 0.2,
      textColor: [16, 36, 64],
    },
    headStyles: { fillColor: [239, 245, 248], textColor: [16, 36, 64] },
    columnStyles: { 0: { cellWidth: 25, halign: "left" } },
    didParseCell: (cell) => {
      if (cell.column.index < 1) return;
      if (report.days[cell.column.index - 1].internship)
        cell.cell.styles.fillColor = [224, 242, 254];
      if (report.days[cell.column.index - 1].holiday) cell.cell.styles.fillColor = [255, 240, 241];
      if (cell.section !== "body") return;
      const text = cell.cell.text.join(" ");
      if (text === "IV") {
        cell.cell.styles.textColor = [3, 105, 161];
        return;
      }
      cell.cell.styles.textColor = text.includes("X")
        ? [223, 41, 70]
        : text.includes("P")
          ? [0, 140, 99]
          : text.includes("L")
            ? [172, 113, 0]
            : text.includes("M")
              ? [112, 64, 176]
              : text === "F"
                ? [124, 58, 237]
                : text === "H"
                  ? [197, 54, 70]
                  : [135, 148, 165];
    },
  });
  const finalY = () =>
    (pdf as typeof pdf & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  pdf
    .setFontSize(8)
    .setTextColor(124, 58, 237)
    .text(
      "Free (F): " +
        report.freeCount +
        (report.days.some((day) => day.internship) ? " | IV = Internship Visit" : ""),
      12,
      finalY() + 5,
    );
  pdf
    .setFontSize(11)
    .setTextColor(7, 88, 63)
    .text("Attendance by subject", 12, finalY() + 12);
  autoTable(pdf, {
    startY: finalY() + 15,
    head: [report.subjectHead],
    body: report.subjectRows.length
      ? report.subjectRows
      : [[{ content: "No saved records for this month.", colSpan: 7 }]],
    theme: "grid",
    margin: 12,
    rowPageBreak: "avoid",
    styles: {
      fontSize: 9,
      cellPadding: 3,
      lineColor: [213, 223, 235],
      lineWidth: 0.2,
      textColor: [16, 36, 64],
    },
    headStyles: { fillColor: [239, 245, 248], textColor: [16, 36, 64] },
  });
  let y = finalY() + 20;
  if (y > pdf.internal.pageSize.getHeight() - 20) {
    pdf.addPage();
    y = 25;
  }
  ["Reviewed by", "Student / guardian", "Date / official stamp"].forEach((label, index) => {
    const x = 12 + (index * (width - 24)) / 3;
    pdf.setDrawColor(188, 201, 216).line(x, y, x + (width - 24) / 3 - 12, y);
    pdf
      .setFont("helvetica", "normal")
      .setFontSize(8)
      .setTextColor(16, 36, 64)
      .text(label, x, y + 5);
  });
  return pdf;
}
