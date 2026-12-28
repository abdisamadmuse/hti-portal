const ExcelJS = require("exceljs");
const normalize = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const sourcePath = process.argv[2];
const templatePath = process.argv[3];

async function main() {
  const source = new ExcelJS.Workbook();
  const template = new ExcelJS.Workbook();
  await Promise.all([source.xlsx.readFile(sourcePath), template.xlsx.readFile(templatePath)]);
  const sourceRows = [];
  for (const sheet of source.worksheets) {
    let headerRow = 0;
    sheet.eachRow((row, number) => {
      if (normalize(row.getCell(1).value) === "no" && normalize(row.getCell(2).value) === "name") headerRow = number;
    });
    if (!headerRow) continue;
    for (let rowNumber = headerRow + 1; rowNumber <= sheet.rowCount; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      const name = String(row.getCell(2).value || "").trim();
      if (!name || !Number(row.getCell(1).value)) continue;
      sourceRows.push({ sheet: sheet.name, row: rowNumber, name, key: normalize(name) });
    }
  }
  const templateRows = [];
  const marks = template.getWorksheet("Marks");
  for (let rowNumber = 6; rowNumber <= marks.rowCount; rowNumber += 1) {
    const name = String(marks.getCell(rowNumber, 3).value || "").trim();
    if (name) templateRows.push({ row: rowNumber, admission: marks.getCell(rowNumber, 2).value, name, key: normalize(name) });
  }
  const sourceMap = new Map();
  for (const row of sourceRows) {
    const list = sourceMap.get(row.key) || [];
    list.push(row);
    sourceMap.set(row.key, list);
  }
  const exact = templateRows.filter((row) => sourceMap.has(row.key));
  const missing = templateRows.filter((row) => !sourceMap.has(row.key));
  const duplicate = [...sourceMap.entries()].filter(([, rows]) => rows.length > 1);
  const unused = sourceRows.filter((row) => !templateRows.some((item) => item.key === row.key));
  console.log(JSON.stringify({ sourceStudents: sourceRows.length, templateStudents: templateRows.length, exactMatches: exact.length, missingTemplateStudents: missing, duplicateSourceNames: duplicate, unusedSourceRows: unused }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
