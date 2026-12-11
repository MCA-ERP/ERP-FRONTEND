import { describe, expect, it } from "vitest";
import { inBatches, isoDate } from "./bulk-upload";

describe("bulk upload helpers", () => {
  it("reads real dates only", () => {
    expect(isoDate("31/12/2026")).toBe("2026-12-31");
    expect(isoDate("29/02/2024")).toBe("2024-02-29");
    expect(isoDate("29/02/2025")).toBe("");
    expect(isoDate("2026-12-31")).toBe("");
    expect(isoDate("")).toBe("");
  });

  it("sends 10,000 rows in order, in batches, without dropping or repeating any", async () => {
    const rows = Array.from({ length: 10_000 }, (_, i) => i);
    const seen: number[] = [];
    const sizes: number[] = [];
    await inBatches(rows, 200, async (slice, from) => { sizes.push(slice.length); expect(slice[0]).toBe(from); seen.push(...slice); });
    expect(seen).toEqual(rows);
    expect(sizes.length).toBe(50);
    expect(Math.max(...sizes)).toBe(200);
  });

  it("handles an empty file", async () => {
    expect(await inBatches([], 50, async () => 1)).toEqual([]);
  });
});
