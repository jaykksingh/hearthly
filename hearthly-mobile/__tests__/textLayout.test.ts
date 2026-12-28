/**
 * Text that must line up with a box (OTP digits, the +91 prefix, the WhatsApp
 * checkbox). The metrics in textLayout.ts are checked against the bundled font
 * files, and the layout model against both platforms' rules.
 */
import {
  FONT_METRICS,
  type FontFamily,
  centeredLine,
  fontLineHeight,
  glyphCenterY,
  markerOffset,
  naturalLineHeight,
} from '@/shared/theme';

/* ------------------------- a tiny TrueType reader ------------------------- */

/** The parts of a Node Buffer used here (the app's types have no Node). */
type Bytes = {
  readUInt16BE(at: number): number;
  readInt16BE(at: number): number;
  readUInt32BE(at: number): number;
  toString(encoding: 'latin1', start: number, end: number): string;
};
declare const process: { cwd(): string };
const fs = require('fs');
const path = require('path');

type Font = {
  unitsPerEm: number;
  ascender: number;
  descender: number;
  /** (yMin + yMax) / 2 of a character's outline, in font units. */
  center: (ch: string) => number;
};

function readFont(family: FontFamily): Font {
  const buf: Bytes = fs.readFileSync(
    path.join(process.cwd(), 'assets', 'fonts', `${family}.ttf`),
  );
  const tables: Record<string, number> = {};
  const numTables = buf.readUInt16BE(4);
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    tables[buf.toString('latin1', rec, rec + 4)] = buf.readUInt32BE(rec + 8);
  }
  const head = tables.head;
  const hhea = tables.hhea;
  const longLoca = buf.readInt16BE(head + 50) === 1;

  // cmap: a Unicode BMP subtable (format 4).
  const cmap = tables.cmap;
  let sub = -1;
  for (let i = 0; i < buf.readUInt16BE(cmap + 2); i++) {
    const rec = cmap + 4 + i * 8;
    const platform = buf.readUInt16BE(rec);
    const encoding = buf.readUInt16BE(rec + 2);
    const at = cmap + buf.readUInt32BE(rec + 4);
    if (
      buf.readUInt16BE(at) === 4 &&
      (platform === 0 || (platform === 3 && encoding === 1))
    ) {
      sub = at;
      break;
    }
  }
  const glyphId = (code: number) => {
    const segX2 = buf.readUInt16BE(sub + 6);
    const ends = sub + 14;
    const starts = ends + segX2 + 2;
    const deltas = starts + segX2;
    const ranges = deltas + segX2;
    for (let s = 0; s < segX2 / 2; s++) {
      if (code > buf.readUInt16BE(ends + s * 2)) {
        continue;
      }
      const start = buf.readUInt16BE(starts + s * 2);
      if (code < start) {
        return 0;
      }
      const delta = buf.readInt16BE(deltas + s * 2);
      const rangeAt = ranges + s * 2;
      const range = buf.readUInt16BE(rangeAt);
      if (range === 0) {
        return (code + delta + 0x10000) % 0x10000;
      }
      const g = buf.readUInt16BE(rangeAt + range + (code - start) * 2);
      return g === 0 ? 0 : (g + delta + 0x10000) % 0x10000;
    }
    return 0;
  };
  const glyphAt = (id: number) =>
    tables.glyf +
    (longLoca
      ? buf.readUInt32BE(tables.loca + id * 4)
      : buf.readUInt16BE(tables.loca + id * 2) * 2);

  return {
    unitsPerEm: buf.readUInt16BE(head + 18),
    ascender: buf.readInt16BE(hhea + 4),
    descender: buf.readInt16BE(hhea + 6),
    center: ch => {
      const g = glyphAt(glyphId(ch.charCodeAt(0)));
      return (buf.readInt16BE(g + 4) + buf.readInt16BE(g + 8)) / 2;
    },
  };
}

const FAMILIES = Object.keys(FONT_METRICS) as FontFamily[];

describe('font metrics match the bundled fonts', () => {
  it.each(FAMILIES)('%s', family => {
    const f = readFont(family);
    const m = FONT_METRICS[family];
    const per1000 = (v: number) => (v * 1000) / f.unitsPerEm;
    // The line the platforms build from hhea (no line gap in these fonts).
    expect(per1000(f.ascender)).toBe(m.ascent);
    expect(per1000(-f.descender)).toBe(m.descent);
    // Glyph centres within 5/1000 em (0.12 px at 24 px).
    const digits =
      '0123456789'.split('').reduce((s, d) => s + f.center(d), 0) / 10;
    expect(Math.abs(per1000(digits) - m.digitCenter)).toBeLessThanOrEqual(5);
    expect(Math.abs(per1000(f.center('H')) - m.capCenter)).toBeLessThanOrEqual(
      5,
    );
    expect(Math.abs(per1000(f.center('x')) - m.xCenter)).toBeLessThanOrEqual(5);
  });
});

describe('the layout model', () => {
  it('the natural line is 1.6 em for both families (taller than the type tokens)', () => {
    expect(fontLineHeight('Hind-Regular', 15)).toBeCloseTo(24.015, 3);
    expect(naturalLineHeight('Hind-Regular', 15)).toBe(25);
    expect(naturalLineHeight('Baloo2-Bold', 24)).toBe(39);
    expect(naturalLineHeight('Hind-SemiBold', 16)).toBe(26);
  });

  it('with the natural line both platforms put the glyphs in the same place', () => {
    for (const family of FAMILIES) {
      for (const size of [13, 15, 16, 17, 24]) {
        const lh = naturalLineHeight(family, size);
        expect(glyphCenterY('ios', family, size, lh, 'digits')).toBeCloseTo(
          glyphCenterY('android', family, size, lh, 'digits'),
          6,
        );
      }
    }
  });

  it('a compressed line (the old OTP style: Baloo 24 / 30) sits high on iOS only', () => {
    const ios = glyphCenterY('ios', 'Baloo2-Bold', 24, 30, 'digits');
    const android = glyphCenterY('android', 'Baloo2-Bold', 24, 30, 'digits');
    // Android keeps the digits near the middle of the 30 px line...
    expect(Math.abs(android - 15)).toBeLessThan(1);
    // ...iOS draws them about 4 px higher: the misalignment in the reports.
    expect(android - ios).toBeGreaterThan(3.5);
  });

  it.each([
    ['Baloo2-Bold', 24, 'digits'],
    ['Hind-SemiBold', 16, 'digits'],
    ['Hind-Regular', 15, 'text'],
  ] as const)(
    'centeredLine(%s, %d) puts the glyphs within 0.5 px of the middle on both platforms',
    (family, size, band) => {
      const style = centeredLine(family, size, band);
      const lh = style.lineHeight as number;
      const shift = (style.transform as { translateY: number }[])[0].translateY;
      expect(lh).toBe(naturalLineHeight(family, size));
      expect(style.includeFontPadding).toBe(false);
      for (const platform of ['ios', 'android'] as const) {
        const y = glyphCenterY(platform, family, size, lh, band) + shift;
        expect(Math.abs(y - lh / 2)).toBeLessThanOrEqual(0.5);
      }
    },
  );

  it('the WhatsApp checkbox (20 px) meets the middle of its first text line', () => {
    const offset = markerOffset('Hind-Regular', 15, 20);
    expect(offset).toBe(2);
    const lh = naturalLineHeight('Hind-Regular', 15);
    for (const platform of ['ios', 'android'] as const) {
      const textMid = glyphCenterY(platform, 'Hind-Regular', 15, lh, 'text');
      expect(Math.abs(offset + 10 - textMid)).toBeLessThanOrEqual(1);
    }
  });
});
