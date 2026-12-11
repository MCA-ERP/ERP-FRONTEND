/**
 * Reads an uploaded sheet, CSV or Excel (.xlsx), into rows of text. An .xlsx file is a zip of XML files; the browser can
 * open both by itself, so no library is needed.
 */

export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const body = text.replace(/^﻿/, "");
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c === '"' && body[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && body[i + 1] === "\n") i++;
      row.push(cell); out.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}

/** The files inside a zip, found through its directory at the end of the file. */
function zipEntries(buf: ArrayBuffer) {
  const view = new DataView(buf);
  let end = buf.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("This Excel file is damaged. Save it again and retry.");
  const files = new Map<string, { method: number; data: Uint8Array }>();
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), comment = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, at + 46, nameLength));
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    files.set(name, { method, data: new Uint8Array(buf, start, size) });
    at += 46 + nameLength + extra + comment;
  }
  return files;
}

async function xlsxRows(buf: ArrayBuffer): Promise<string[][]> {
  const files = zipEntries(buf);
  const xml = async (name: string) => {
    const f = files.get(name);
    if (!f) return null;
    const text = f.method === 0
      ? new TextDecoder().decode(f.data)
      : await new Response(new Blob([f.data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    return new DOMParser().parseFromString(text, "application/xml");
  };
  const all = (node: Document | Element, tag: string) => [...node.getElementsByTagNameNS("*", tag)];
  const textOf = (node: Element) => all(node, "t").filter((t) => t.parentElement?.localName !== "rPh").map((t) => t.textContent ?? "").join("");

  const shared = await xml("xl/sharedStrings.xml");
  const strings = shared ? all(shared, "si").map(textOf) : [];
  const first = [...files.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))[0];
  const sheet = first ? await xml(first) : null;
  if (!sheet) throw new Error("This Excel file has no sheet in it.");

  const rows: string[][] = [];
  for (const row of all(sheet, "row")) {
    const cells: string[] = [];
    for (const [n, c] of all(row, "c").entries()) {
      // "C7" is the third column: empty cells are left out of the file, so the position comes from the name
      const letters = c.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
      const col = letters ? [...letters].reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1 : n;
      const value = all(c, "v")[0]?.textContent ?? "";
      const type = c.getAttribute("t");
      cells[col] = type === "s" ? strings[Number(value)] ?? "" : type === "inlineStr" ? textOf(c) : value;
    }
    rows.push(Array.from(cells, (x) => x ?? ""));
  }
  return rows;
}

export async function readSheet(file: File): Promise<string[][]> {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 4));
  let rows: string[][];
  if (head[0] === 0x50 && head[1] === 0x4b) rows = await xlsxRows(buf);
  else if (head[0] === 0xd0 && head[1] === 0xcf) throw new Error("This is an old Excel file (.xls). Open it and save it as .xlsx or CSV, then upload that.");
  else rows = parseCsv(new TextDecoder().decode(buf));
  return rows.filter((r) => r.some((x) => x.trim()));
}
