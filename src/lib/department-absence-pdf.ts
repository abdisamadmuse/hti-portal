import type { DepartmentAbsenceReport } from "./department-absence-api";

export async function saveDepartmentAbsencePdf(
  report: DepartmentAbsenceReport,
  includeHistory = false,
) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  let logo: Uint8Array | undefined;
  try {
    const response = await fetch("/hti-logo.png");
    if (response.ok) logo = new Uint8Array(await response.arrayBuffer());
  } catch {
    /* The report remains available when the logo cannot load. */
  }
  const value = (input: unknown) => (input == null ? "Not recorded" : String(input));
  const departments = report.departments.length
    ? report.departments
    : [{ departmentName: "All selected departments", students: [] }];
  departments.forEach((department, index) => {
    if (index) doc.addPage();
    autoTable(doc, {
      startY: 43,
      margin: { top: 43, left: 10, right: 10, bottom: 12 },
      head: [
        [
          "Student ID",
          "Student name",
          "Class",
          "Before break",
          "After break",
          "Absent days\nselected date",
          "Absent days\nmonth to date",
        ],
      ],
      body: department.students.length
        ? department.students.map((student) => [
            student.admissionNo || student.studentId,
            student.fullName,
            student.className,
            value(student.beforeBreak),
            value(student.afterBreak),
            value(student.selectedDateAbsentDays),
            value(student.monthlyAbsentDays),
          ])
        : [[{ content: "No recorded absences for the selected filters.", colSpan: 7 }]],
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 2.3,
        lineColor: [224, 232, 238],
        lineWidth: 0.15,
        textColor: [38, 53, 72],
        overflow: "linebreak",
      },
      headStyles: { fillColor: [23, 63, 80], textColor: 255, fontSize: 8, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 249, 250] },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 78, fontStyle: "bold" },
        2: { cellWidth: 30 },
        3: { cellWidth: 37 },
        4: { cellWidth: 37 },
        5: { cellWidth: 35, halign: "center" },
        6: { cellWidth: 35, halign: "center", fontStyle: "bold", fillColor: [237, 247, 244] },
      },
      rowPageBreak: "avoid",
      didDrawPage: () => {
        if (logo) {
          doc.addImage(logo, "PNG", 10, 8, 15, 15);
          doc.addImage(logo, "PNG", 272, 8, 15, 15);
        }
        doc.setTextColor(23, 63, 80);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text("HARGEISA TECHNICAL INSTITUTE", 148.5, 13, { align: "center" });
        doc.setFontSize(10);
        doc.text("DEPARTMENT ABSENCE REPORT", 148.5, 19, { align: "center" });
        doc.setFontSize(10);
        doc.text(department.departmentName, 10, 29);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.text(
          `Selected: ${report.selectedDate} | History: ${report.historyStart} to ${report.historyEnd}`,
          287,
          29,
          { align: "right" },
        );
        doc.setTextColor(90, 107, 123);
        doc.text(
          "One missed session = 0.5 day; both sessions = 1 day. Missing records are not absences. History ends on the selected date.",
          10,
          35,
        );
        doc.text(
          "Selected date = absence on this date only. Month to date = absence from the start of the month through this date.",
          10,
          39,
        );
      },
    });
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Students: ${report.totals.students} | Full day: ${report.totals.fullDay} | Half day: ${report.totals.halfDay}`,
      10,
      204,
    );
    doc.text(`Page ${page} of ${pages}`, 287, 204, { align: "right" });
  }
  doc.save(`department-absence-${report.selectedDate}.pdf`);
}
