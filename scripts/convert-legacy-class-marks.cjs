const ExcelJS = require("exceljs");
const fs = require("fs");

const [sourcePath, templatePath, outputPath] = process.argv.slice(2);
const normalize = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const valueOf = (cell) => {
  const value = cell.value;
  if (value && typeof value === "object") {
    if (value.result !== undefined) return value.result;
    if (value.text !== undefined) return value.text;
  }
  return value;
};
const number = (value) => normalize(value) === "ng" ? 0 : Number(value);

async function main() {
  const source = new ExcelJS.Workbook();
  const target = new ExcelJS.Workbook();
  await Promise.all([source.xlsx.readFile(sourcePath), target.xlsx.readFile(templatePath)]);

  const sourceRows = new Map();
  for (const sheet of source.worksheets) {
    let headerRow = 0;
    sheet.eachRow((row, rowNumber) => {
      if (normalize(valueOf(row.getCell(1))) === "no" && normalize(valueOf(row.getCell(2))) === "name") headerRow = rowNumber;
    });
    if (!headerRow) continue;
    const headers = new Map();
    for (let column = 1; column <= sheet.columnCount; column += 1) headers.set(normalize(valueOf(sheet.getCell(headerRow, column))), column);
    for (let rowNumber = headerRow + 1; rowNumber <= sheet.rowCount; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      const name = String(valueOf(row.getCell(2)) || "").trim();
      if (!name || !Number(valueOf(row.getCell(1)))) continue;
      const record = { sheet: sheet.name, row: rowNumber, name, values: {} };
      for (const [header, column] of headers) record.values[header] = valueOf(row.getCell(column));
      const key = normalize(name);
      if (!sourceRows.has(key) || sheet.name !== "Sheet1") sourceRows.set(key, record);
    }
  }

  // User-confirmed spelling equivalence.
  const hudaSource = sourceRows.get(normalize("Huda Mohamoud Mohamed"));
  if (hudaSource) sourceRows.set(normalize("Huda Maxamud Maxamed"), hudaSource);

  const marks = target.getWorksheet("Marks");
  const configurations = target.getWorksheet("Subject Configuration");
  const subjectColumns = new Map();
  for (let rowNumber = 2; rowNumber <= configurations.rowCount; rowNumber += 1) {
    const row = configurations.getRow(rowNumber);
    subjectColumns.set(String(valueOf(row.getCell(3))), {
      theory: Number(valueOf(row.getCell(11))) || null,
      practical: Number(valueOf(row.getCell(12))) || null,
    });
  }
  const sourceHeader = {
    IS: "islamic", MT: "math s", EG: "english", PY: "physics",
    MM: "multimedia", WD: "web delelopment", NW: "networking",
  };
  const exceptions = [];
  let matched = 0;
  let written = 0;
  for (let rowNumber = 6; rowNumber <= marks.rowCount; rowNumber += 1) {
    const name = String(valueOf(marks.getCell(rowNumber, 3)) || "").trim();
    if (!name) continue;
    const sourceRow = sourceRows.get(normalize(name));
    if (!sourceRow) {
      exceptions.push({ student: name, admissionNo: valueOf(marks.getCell(rowNumber, 2)), subject: "All", issue: "No matching source student; marks left blank" });
      continue;
    }
    matched += 1;
    for (const [code, columns] of subjectColumns) {
      if (code === "ET") {
        exceptions.push({ student: name, admissionNo: valueOf(marks.getCell(rowNumber, 2)), subject: "Entrepreneurship", issue: "Subject is absent from source workbook; left blank" });
        continue;
      }
      const raw = sourceRow.values[sourceHeader[code]];
      const total = number(raw);
      if (!Number.isFinite(total) || total < 0 || total > 100) {
        exceptions.push({ student: name, admissionNo: valueOf(marks.getCell(rowNumber, 2)), subject: code, issue: `Invalid source mark ${String(raw)}; left blank` });
        continue;
      }
      if (columns.practical) {
        // Equal halves where possible. Above 80, practical is capped at 40 and theory receives the remainder.
        const practical = Math.min(total / 2, 40);
        const theory = total - practical;
        if (theory > 60) {
          exceptions.push({ student: name, admissionNo: valueOf(marks.getCell(rowNumber, 2)), subject: code, issue: `Mark ${total} cannot fit Theory 60 + Practical 40; left blank` });
          continue;
        }
        marks.getCell(rowNumber, columns.theory).value = theory;
        marks.getCell(rowNumber, columns.practical).value = practical;
        written += 2;
      } else {
        marks.getCell(rowNumber, columns.theory).value = total;
        written += 1;
      }
    }
  }

  target.calcProperties.fullCalcOnLoad = true;
  await target.xlsx.writeFile(outputPath);
  const reportPath = outputPath.replace(/\.xlsx$/i, "_exceptions.csv");
  const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [
    ["Admission No", "Student", "Subject", "Issue"],
    ...exceptions.map((item) => [item.admissionNo, item.student, item.subject, item.issue]),
  ].map((row) => row.map(escape).join(",")).join("\r\n");
  fs.writeFileSync(reportPath, csv, "utf8");
  console.log(JSON.stringify({ outputPath, reportPath, matchedStudents: matched, templateStudents: marks.rowCount - 5, markCellsWritten: written, exceptions: exceptions.length }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
