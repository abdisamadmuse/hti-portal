import { read, utils } from "xlsx";

export async function readStudentSpreadsheet(file: File): Promise<string[][]> {
  let workbook;
  try {
    workbook = read(await file.arrayBuffer(), {
      type: "array",
      raw: true,
      cellDates: true,
      dateNF: "yyyy-mm-dd",
    });
  } catch {
    throw new Error("Unable to read this spreadsheet. Save it as .xlsx, .xls, .csv, or .xml and try again.");
  }
  const sheetName = workbook.SheetNames.find((name) => name.toLowerCase() === "students")
    ?? workbook.SheetNames[0];
  if (!sheetName) throw new Error("The spreadsheet contains no worksheets");
  const sheet = workbook.Sheets[sheetName];
  // Excel may store dates as serial numbers with a locale-specific display
  // format. The student API expects an ISO calendar date.
  for (const [address, cell] of Object.entries(sheet)) {
    if (!address.startsWith("!") && cell.t === "d") {
      cell.z = "yyyy-mm-dd";
      delete cell.w;
    }
  }
  return utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  }).map((row) => row.map((value) => String(value).trim()));
}
