import { describe, expect, it } from "vitest";
import { escapeHtml, reportHtml, reportTitle } from "./csv";

describe("report output", () => {
  it("escapes anything that could run as markup", () => {
    expect(escapeHtml("<img src=x onerror=alert(1)>")).toBe("&lt;img src=x onerror=alert(1)&gt;");
    expect(escapeHtml('"a" & b')).toBe("&quot;a&quot; &amp; b");
  });

  it("keeps a student's name from breaking out of the printed table", () => {
    const html = reportHtml({ filename: "students", header: ["Name"], rows: [["<script>alert(1)</script>"]] });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("makes a readable title from a file name", () => {
    expect(reportTitle("fee-collection_report")).toBe("Fee collection report");
  });
});
