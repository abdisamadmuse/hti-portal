import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

// Preserve the exact headings and column positions verified by the importer.
export async function compactClassTemplate(blob: Blob) {
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const sheetPath = "xl/worksheets/sheet1.xml";
  const stylesPath = "xl/styles.xml";
  const read = (path: string) =>
    new DOMParser().parseFromString(strFromU8(files[path]), "application/xml");
  if (!files["xl/sharedStrings.xml"] || !files[sheetPath] || !files[stylesPath]) return blob;
  const sheet = read(sheetPath);
  const styles = read(stylesPath);
  const strings = Array.from(
    read("xl/sharedStrings.xml").querySelectorAll("si"),
    (s) => s.textContent,
  );
  const headers = Array.from(sheet.querySelectorAll('row[r="5"] c'));
  const labels = headers.map((c) => strings[Number(c.querySelector("v")?.textContent)]);
  const cols = sheet.querySelector("cols");
  const xfs = styles.querySelector("cellXfs");
  if (!cols || !xfs) return blob;
  const nameColumn = cols.querySelector('col[min="3"][max="3"]');
  if (nameColumn) {
    let width = 42;
    for (const cell of sheet.querySelectorAll('c[r^="C"][t="s"]')) {
      if (!/^C\d+$/.test(cell.getAttribute("r")!)) continue;
      const name = strings[Number(cell.querySelector("v")?.textContent)];
      if (name) width = Math.max(width, Math.ceil(name.length * 1.1) + 3);
    }
    nameColumn.setAttribute("width", String(Math.min(width, 80)));
    // Excel grants column resizing at sheet level, independently of cell edits.
    sheet.querySelector("sheetProtection")?.setAttribute("formatColumns", "0");
  }
  const formats =
    styles.querySelector("numFmts") ??
    styles.documentElement.insertBefore(
      styles.createElementNS(xfs.namespaceURI, "numFmts"),
      styles.documentElement.firstChild,
    );
  let nextId = Math.max(
    163,
    ...Array.from(formats.children, (f) => Number(f.getAttribute("numFmtId"))),
  );
  const displayStyles = new Map<string, string>();
  for (const [index, cell] of headers.entries()) {
    const max = labels[index]?.match(/^Theory \(Max ([\d.]+)\)$/)?.[1];
    if (!max || labels[index + 1] !== `Total (Max ${max})`) continue;
    const ref = cell.getAttribute("r")!.slice(0, -1);
    const first = [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
    const range = Array.from(cols.children).find(
      (c) => Number(c.getAttribute("min")) <= first && Number(c.getAttribute("max")) >= first + 1,
    );
    if (!range) continue;
    // ExcelJS groups adjacent columns with identical widths into one range.
    const end = Number(range.getAttribute("max"));
    const segment = (min: number, last: number) => {
      const col = range.cloneNode(false) as Element;
      col.setAttribute("min", String(min));
      col.setAttribute("max", String(last));
      return cols.insertBefore(col, range);
    };
    const start = Number(range.getAttribute("min"));
    if (start < first) segment(start, first - 1);
    segment(first, first).setAttribute("width", "28");
    segment(first + 1, first + 1).setAttribute("hidden", "1");
    if (end > first + 1) segment(first + 2, end);
    range.remove();

    const key = cell.getAttribute("s") + "/" + max;
    if (!displayStyles.has(key)) {
      const fmt = styles.createElementNS(xfs.namespaceURI, "numFmt");
      fmt.setAttribute("numFmtId", String(++nextId));
      fmt.setAttribute("formatCode", `0;0;0;"Total Marks (Max ${max})"`);
      formats.append(fmt);
      const xf = xfs.children[Number(cell.getAttribute("s"))].cloneNode(true) as Element;
      xf.setAttribute("numFmtId", String(nextId));
      xf.setAttribute("applyNumberFormat", "1");
      displayStyles.set(key, String(xfs.children.length));
      xfs.append(xf);
    }
    cell.setAttribute("s", displayStyles.get(key)!);
  }
  if (!displayStyles.size && !nameColumn) return blob;
  for (const group of [formats, xfs]) group.setAttribute("count", String(group.children.length));
  const serializer = new XMLSerializer();
  files[sheetPath] = strToU8(serializer.serializeToString(sheet));
  if (displayStyles.size) files[stylesPath] = strToU8(serializer.serializeToString(styles));
  return new Blob([new Uint8Array(zipSync(files))], { type: blob.type });
}
