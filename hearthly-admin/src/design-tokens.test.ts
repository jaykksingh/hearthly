import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "app/globals.css"), "utf8");

// DESIGN_SPEC.md 1.1 (kebab-case of the spec token names)
const colors: Record<string, string> = {
  ink: "#1b1f3b",
  "text-muted": "#565c7e",
  page: "#f5f6fb",
  surface: "#ffffff",
  line: "#dcdfec",
  "indigo-soft": "#e7e9f6",
  "dark-surface": "#2b3054",
  "on-dark-muted": "#c9cce3",
  marigold: "#e8930c",
  "marigold-text": "#9a5800",
  "marigold-soft": "#fdf0da",
  "on-dark-marigold": "#f7bc55",
  leaf: "#2c7a57",
  "leaf-text": "#1f5e42",
  "leaf-soft": "#e2f2ea",
  "on-dark-leaf": "#5cc497",
  rose: "#b1305a",
  "rose-text": "#8e2448",
  "rose-soft": "#fbe5ec",
  "marigold-pressed": "#d4850a",
  "leaf-pressed": "#24664a",
  unavailable: "#9a9eb8",
};

const decl = (name: string) =>
  new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1].trim();

describe("design tokens match DESIGN_SPEC", () => {
  it.each(Object.entries(colors))("color %s", (name, hex) => {
    expect(decl(`color-${name}`)).toBe(hex);
  });

  it("scrim is ink at 50%", () => {
    expect(decl("color-scrim")).toBe("rgb(27 31 59 / 0.5)");
  });

  it.each([
    ["display-xl", "40px", "44px"],
    ["display-l", "34px", "38px"],
    ["page-title", "30px", "36px"],
    ["hero-question", "28px", "32px"],
    ["price", "24px", "28px"],
    ["screen-title", "22px", "26px"],
    ["section-title", "18px", "24px"],
    ["body-l", "17px", "24px"],
    ["body", "16px", "24px"],
    ["body-s", "15px", "22px"],
    ["caption", "14px", "20px"],
    ["small", "13px", "18px"],
    ["eyebrow", "12px", "16px"],
  ])("type %s", (name, size, lh) => {
    expect(decl(`text-${name}`)).toBe(size);
    expect(decl(`text-${name}--line-height`)).toBe(lh);
  });

  it("radius", () => {
    expect(decl("radius-field")).toBe("8px");
    expect(decl("radius-control")).toBe("10px");
    expect(decl("radius-button")).toBe("12px");
    expect(decl("radius-card")).toBe("14px");
    expect(decl("radius-sheet")).toBe("20px");
    expect(decl("radius-pill")).toBe("999px");
  });

  it("sizes", () => {
    expect(decl("spacing-touch")).toBe("44px");
    expect(decl("spacing-btn-customer")).toBe("56px");
    expect(decl("spacing-btn-partner")).toBe("60px");
    expect(decl("spacing-btn-secondary")).toBe("48px");
    expect(decl("spacing-input")).toBe("56px");
    expect(decl("spacing-chip")).toBe("44px");
  });

  it("elevation", () => {
    expect(decl("shadow-sm")).toBe("0 1px 2px rgb(27 31 59 / 0.12)");
    expect(decl("shadow-md")).toBe("0 1px 4px rgb(27 31 59 / 0.3)");
  });
});

describe("no raw values in components", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f)) files.push(p);
    }
  };
  walk(__dirname);

  it("has no hex colours, rgb() or arbitrary colour/size utilities", () => {
    const offenders: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      if (/#[0-9a-fA-F]{3,8}\b/.test(src.replace(/&#\d+;/g, "")))
        offenders.push(`${f}: hex colour`);
      if (/\brgba?\(/.test(src)) offenders.push(`${f}: rgb()`);
      // text-[17px], h-[44px], bg-[var(--x)], etc.
      const m = src.match(
        /\b(?:text|bg|border|rounded|shadow|h|w|min-h|min-w|max-w|p|px|py|gap)-\[[^\]]+\]/g,
      );
      if (m) offenders.push(`${f}: ${m.join(", ")}`);
    }
    expect(offenders).toEqual([]);
  });
});
