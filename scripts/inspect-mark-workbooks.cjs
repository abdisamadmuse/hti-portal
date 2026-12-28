const ExcelJS = require("exceljs");

async function inspect(path) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);
  console.log(`FILE: ${path}`);
  for (const sheet of workbook.worksheets) {
    console.log(`SHEET: ${sheet.name} rows=${sheet.rowCount} columns=${sheet.columnCount} state=${sheet.state}`);
    for (let row = 1; row <= Math.min(sheet.rowCount, 12); row += 1) {
      const values = [];
      for (let column = 1; column <= Math.min(sheet.columnCount, 30); column += 1) {
        const cell = sheet.getCell(row, column);
        const value = cell.value && typeof cell.value === "object" && "result" in cell.value
          ? cell.value.result
          : cell.value;
        if (value !== null && value !== undefined && value !== "") values.push(`${cell.address}=${String(value)}`);
      }
      if (values.length) console.log(values.join(" | "));
    }
  }
}

Promise.all(process.argv.slice(2).map(inspect)).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
