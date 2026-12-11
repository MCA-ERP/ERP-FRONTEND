import { describe, expect, it } from "vitest";
import menu from "../app/super-admin/s/menu.json";

type Page = { key: string; title: string };
type Section = { key: string; label: string; pages: Page[] };
type Mod = { label: string; sections: Section[] };

describe("super admin menu", () => {
  const mods = Object.entries(menu as unknown as Record<string, Mod>);
  it("has no module, section or page without a name, and no repeated keys", () => {
    expect(mods.length).toBeGreaterThan(5);
    for (const [key, m] of mods) {
      expect(m.label, `module ${key}`).toBeTruthy();
      const sections = new Set<string>();
      for (const s of m.sections) {
        expect(s.key && s.label, `section in ${key}`).toBeTruthy();
        expect(sections.has(s.key), `repeated section ${key}/${s.key}`).toBe(false);
        sections.add(s.key);
        const pages = new Set<string>();
        for (const p of s.pages) {
          expect(p.key && p.title, `page in ${key}/${s.key}`).toBeTruthy();
          expect(pages.has(p.key), `repeated page ${key}/${s.key}/${p.key}`).toBe(false);
          pages.add(p.key);
        }
      }
    }
  });
});
