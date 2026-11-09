// Dependency-free .pptx builder (Office Open XML) used by server.ts.
// Produces a real PowerPoint file: themed backgrounds, decor shapes, text,
// bullet cards, metric cards, photos (cropped to fit), photo credits and speaker notes.
import zlib from 'zlib';
import type { PresentationDeck, Slide, ThemeConfig } from '../src/types/presentation.ts';
import { getResolved, luminance, chartColors } from '../src/data/themes.ts';

// ---------------------------------------------------------------- ZIP writer
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files: { name: string; data: Buffer | string }[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const raw = typeof f.data === 'string' ? Buffer.from(f.data, 'utf8') : f.data;
    const isMedia = /\.(jpe?g|png|gif)$/i.test(f.name);
    const comp = isMedia ? raw : zlib.deflateRawSync(raw);
    const method = isMedia ? 0 : 8;
    const crc = crc32(raw);
    const nameBuf = Buffer.from(f.name, 'utf8');

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 names
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);

    offset += 30 + nameBuf.length + comp.length;
  }
  const central = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}

// ---------------------------------------------------------------- images
export interface SlideImage {
  data: Buffer;
  ext: 'jpeg' | 'png';
  width: number;
  height: number;
}

function imageInfo(buf: Buffer): SlideImage | null {
  if (buf.length > 24 && buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') {
    return { data: buf, ext: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { data: buf, ext: 'jpeg', height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

export async function fetchSlideImage(url: string, timeoutMs = 10000): Promise<SlideImage | null> {
  if (!url || !/^https?:\/\//.test(url)) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    // Ask for JPEG/PNG (PowerPoint can't always show WebP/AVIF)
    let fetchUrl = url;
    if (/images\.unsplash\.com/.test(url)) fetchUrl = url.replace(/([?&])auto=format&?/, '$1') + (url.includes('?') ? '&' : '?') + 'fm=jpg';
    const res = await fetch(fetchUrl, {
      headers: { Accept: 'image/jpeg,image/png;q=0.9', 'User-Agent': 'VividDeck/1.0 (pptx export)' },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 15 * 1024 * 1024) return null;
    return imageInfo(buf);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- XML helpers
const EMU = 914400; // per inch
const SW = 13.333;
const SH = 7.5;
const emu = (inches: number) => Math.round(inches * EMU);
const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const hex = (c: string) => (c || '#000000').replace('#', '').slice(0, 6).toUpperCase();
const fontName = (css: string) => (css || 'Calibri').split(',')[0].replace(/['"]/g, '').trim();
const clip = (s: string, n: number) => {
  const t = (s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t;
};

function color(c: string, alpha?: number) {
  return alpha === undefined || alpha >= 1
    ? `<a:srgbClr val="${hex(c)}"/>`
    : `<a:srgbClr val="${hex(c)}"><a:alpha val="${Math.round(alpha * 100000)}"/></a:srgbClr>`;
}

interface Para {
  text: string;
  size: number;
  color: string;
  font: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'l' | 'ctr' | 'r';
  spaceAfter?: number; // points
  caps?: boolean;
  runs?: { text: string; bold?: boolean; color?: string; size?: number }[];
}

function paraXml(p: Para): string {
  const runs = p.runs && p.runs.length ? p.runs : [{ text: p.text }];
  const rXml = runs
    .filter((r) => r.text)
    .map((r) => {
      const size = Math.round((r.size || p.size) * 100);
      const bold = r.bold ?? p.bold;
      return `<a:r><a:rPr lang="en-US" sz="${size}"${bold ? ' b="1"' : ''}${p.italic ? ' i="1"' : ''}${p.caps ? ' cap="all"' : ''} dirty="0"><a:solidFill>${color(r.color || p.color)}</a:solidFill><a:latin typeface="${esc(p.font)}"/><a:cs typeface="${esc(p.font)}"/></a:rPr><a:t>${esc(r.text)}</a:t></a:r>`;
    })
    .join('');
  return `<a:p><a:pPr algn="${p.align || 'l'}"><a:spcAft><a:spcPts val="${Math.round((p.spaceAfter ?? 4) * 100)}"/></a:spcAft></a:pPr>${rXml || '<a:endParaRPr lang="en-US"/>'}</a:p>`;
}

class SlideBuilder {
  private id = 2;
  private shapes: string[] = [];
  rels: string[] = [];
  media: { name: string; data: Buffer }[] = [];

  constructor(private slideNo: number) {}

  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    o: { fill?: string; fillAlpha?: number; line?: string; lineW?: number; lineAlpha?: number; geom?: string; radius?: number } = {}
  ) {
    const id = this.id++;
    const geom = o.geom || (o.radius ? 'roundRect' : 'rect');
    const adj = geom === 'roundRect' ? `<a:avLst><a:gd name="adj" fmla="val ${Math.round((o.radius || 0.1) * 100000)}"/></a:avLst>` : '<a:avLst/>';
    const fill = o.fill ? `<a:solidFill>${color(o.fill, o.fillAlpha)}</a:solidFill>` : '<a:noFill/>';
    const line = o.line ? `<a:ln w="${Math.round((o.lineW || 1) * 12700)}"><a:solidFill>${color(o.line, o.lineAlpha)}</a:solidFill></a:ln>` : '<a:ln><a:noFill/></a:ln>';
    this.shapes.push(
      `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Shape ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="${geom}">${adj}</a:prstGeom>${fill}${line}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
    );
  }

  line(x1: number, y1: number, x2: number, y2: number, c: string, widthPt = 2.5) {
    const id = this.id++;
    const flipH = x2 < x1,
      flipV = y2 < y1;
    const x = Math.min(x1, x2),
      y = Math.min(y1, y2);
    const w = Math.max(Math.abs(x2 - x1), 0.001),
      h = Math.max(Math.abs(y2 - y1), 0.001);
    this.shapes.push(
      `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="Line ${id}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm${flipH ? ' flipH="1"' : ''}${flipV ? ' flipV="1"' : ''}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="${Math.round(widthPt * 12700)}" cap="rnd"><a:solidFill>${color(c)}</a:solidFill><a:round/></a:ln></p:spPr></p:cxnSp>`
    );
  }

  text(x: number, y: number, w: number, h: number, paras: Para[], o: { anchor?: 't' | 'ctr' | 'b'; inset?: number; name?: string } = {}) {
    const paragraphs = paras.filter((p) => p.text || (p.runs && p.runs.some((r) => r.text)));
    if (!paragraphs.length) return;
    const id = this.id++;
    const ins = emu(o.inset ?? 0.05);
    this.shapes.push(
      `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(o.name || `Text ${id}`)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="${ins}" tIns="${ins}" rIns="${ins}" bIns="${ins}" anchor="${o.anchor || 't'}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs.map(paraXml).join('')}</p:txBody></p:sp>`
    );
  }

  image(img: SlideImage, x: number, y: number, w: number, h: number, rounded = false) {
    const id = this.id++;
    const n = this.media.length + 1;
    const name = `slide${this.slideNo}_img${n}.${img.ext === 'jpeg' ? 'jpg' : 'png'}`;
    this.media.push({ name, data: img.data });
    const rId = `rId${this.rels.length + 2}`; // rId1 = layout
    this.rels.push(`<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>`);
    // Crop to fill the box ("cover")
    const boxR = w / h;
    const imgR = img.width / img.height || boxR;
    let l = 0,
      t = 0,
      r = 0,
      b = 0;
    if (imgR > boxR) {
      const cut = (1 - boxR / imgR) / 2;
      l = r = Math.round(cut * 100000);
    } else if (imgR < boxR) {
      const cut = (1 - imgR / boxR) / 2;
      t = b = Math.round(cut * 100000);
    }
    const geom = rounded ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 6000"/></a:avLst></a:prstGeom>` : `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
    this.shapes.push(
      `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Picture ${id}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rId}"/><a:srcRect l="${l}" t="${t}" r="${r}" b="${b}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>${geom}</p:spPr></p:pic>`
    );
  }

  xml(bg: string): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr>${bg}<a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${this.shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  }
}

// ---------------------------------------------------------------- slide layouts
type T = ReturnType<typeof getResolved>;

function decor(sb: SlideBuilder, t: T) {
  const a = t.accent;
  switch (t.decor) {
    case 'top-bar':
      sb.rect(0, 0, SW, 0.09, { fill: a });
      break;
    case 'side-stripe':
      sb.rect(0, 0, 0.12, SH, { fill: a });
      sb.rect(0.12, 0, 0.05, SH, { fill: a, fillAlpha: 0.3 });
      break;
    case 'frame':
      sb.rect(0.18, 0.18, SW - 0.36, SH - 0.36, { line: a, lineW: 1.25, lineAlpha: 0.6 });
      break;
    case 'underline':
      sb.rect(0.6, 0.38, 0.8, 0.06, { fill: a });
      sb.rect(0.6, SH - 0.55, SW - 1.2, 0.012, { fill: t.textColor, fillAlpha: 0.35 });
      break;
    case 'top-rule':
      sb.rect(0.45, 0.3, SW - 0.9, 0.03, { fill: a });
      sb.rect(0.45, 0.37, SW - 0.9, 0.012, { fill: a, fillAlpha: 0.5 });
      sb.rect(0.45, SH - 0.32, SW - 0.9, 0.012, { fill: t.textColor, fillAlpha: 0.25 });
      break;
    case 'circles':
      sb.rect(SW - 2.6, -1.0, 3.6, 3.6, { fill: a, fillAlpha: 0.2, geom: 'ellipse' });
      sb.rect(-0.8, SH - 1.6, 2.8, 2.8, { fill: a, fillAlpha: 0.14, geom: 'ellipse' });
      break;
    case 'glow-dots':
    case 'corner-blob':
      sb.rect(SW - 4.5, -2.2, 6.5, 5.0, { fill: a, fillAlpha: 0.12, geom: 'ellipse' });
      sb.rect(-1.5, SH - 2.0, 5.0, 3.8, { fill: a, fillAlpha: 0.08, geom: 'ellipse' });
      break;
    case 'grid':
      for (let x = 0.5; x < SW; x += 0.5) sb.rect(x, 0, 0.008, SH, { fill: a, fillAlpha: 0.08 });
      for (let y = 0.5; y < SH; y += 0.5) sb.rect(0, y, SW, 0.008, { fill: a, fillAlpha: 0.08 });
      break;
  }
}

function cardBox(sb: SlideBuilder, t: T, x: number, y: number, w: number, h: number) {
  const radius = parseFloat(t.radius) > 0 ? Math.min(0.12, parseFloat(t.radius) * 0.06) : 0;
  if (t.cardStyle === 'outline') sb.rect(x, y, w, h, { line: t.accent, lineW: 1.25, lineAlpha: 0.55, radius });
  else if (t.cardStyle === 'flat') sb.rect(x, y, w, h, { fill: t.bg2, radius });
  else sb.rect(x, y, w, h, { fill: t.surface, fillAlpha: t.cardStyle === 'glass' ? 0.82 : 1, line: t.isDark ? '#FFFFFF' : t.textColor, lineAlpha: 0.1, radius });
}

function credit(sb: SlideBuilder, t: T, s: Slide, x: number, y: number, w: number, onDark = false) {
  if (!s.imageCredit && !s.imageSource) return;
  const label = `Photo: ${s.imageCredit || ''}${s.imageSource && s.imageSource !== s.imageCredit ? ` / ${s.imageSource}` : ''}`;
  sb.text(x, y, w, 0.25, [{ text: clip(label, 90), size: 8, color: onDark ? '#FFFFFF' : t.muted, font: fontName(t.bodyFont), align: 'r' }]);
}

function header(sb: SlideBuilder, t: T, s: Slide, x: number, y: number, w: number, titleSize: number, onDark = false) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  const text = onDark ? '#FFFFFF' : t.textColor;
  const muted = onDark ? '#E7E5E4' : t.muted;
  const titleH = titleSize >= 34 ? 1.35 : 1.0;
  sb.text(x, y, w, 0.35, [{ text: clip(s.eyebrow || '', 60), size: 11, color: onDark ? '#FCD34D' : t.accent, font: bf, bold: true, caps: true }]);
  sb.text(x, y + 0.35, w, titleH, [{ text: clip(s.title, 90), size: titleSize, color: text, font: hf, bold: t.headingWeight >= 600, caps: t.titleCase === 'upper' }], { anchor: 'b', name: 'Title' });
  sb.text(x, y + 0.35 + titleH + 0.05, w, 0.5, [{ text: clip(s.subtitle || '', 140), size: 15, color: muted, font: bf }]);
  return y + 0.35 + titleH + 0.6;
}

function bulletParas(t: T, s: Slide, max: number, descLen: number, onDark = false): Para[] {
  const bf = fontName(t.bodyFont);
  return (s.bulletPoints || []).slice(0, max).map((b) => ({
    text: '',
    size: 13,
    color: onDark ? '#E7E5E4' : t.muted,
    font: bf,
    spaceAfter: 8,
    runs: [
      { text: '■  ', color: t.accent, size: 10 },
      { text: clip(b.title, 60), bold: true, color: onDark ? '#FFFFFF' : t.textColor },
      { text: b.desc ? ` — ${clip(b.desc, descLen)}` : '' },
    ],
  }));
}

function layoutSplit(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null) {
  const bf = fontName(t.bodyFont);
  const textW = img ? 6.9 : 11.9;
  let y = header(sb, t, s, 0.7, 0.55, textW, 34);
  sb.text(0.7, y, textW, 1.2, [{ text: clip(s.content || '', img ? 300 : 450), size: 14, color: t.textColor, font: bf }]);
  y += 1.25;
  const isRefs = (s as any).kind === 'references';
  sb.text(0.7, y, textW, SH - y - 0.5, bulletParas(t, s, isRefs ? 6 : 4, isRefs ? 200 : img ? 90 : 160));
  if (img) {
    sb.image(img, 7.95, 0.75, 4.75, 5.6, parseFloat(t.radius) > 0);
    credit(sb, t, s, 7.95, 6.4, 4.75);
  }
}

function layoutHeroFull(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null) {
  if (!img) return layoutSplit(sb, t, s, null);
  const bf = fontName(t.bodyFont);
  sb.image(img, 0, 0, SW, SH);
  sb.rect(0, 0, SW, SH, { fill: '#000000', fillAlpha: 0.35 });
  sb.rect(0.6, 0.9, 7.3, 5.7, { fill: '#0C0A09', fillAlpha: 0.78, radius: parseFloat(t.radius) > 0 ? 0.05 : 0 });
  let y = header(sb, t, s, 0.95, 1.15, 6.6, 36, true);
  sb.text(0.95, y, 6.6, 1.5, [{ text: clip(s.content || '', 260), size: 14, color: '#E7E5E4', font: bf }]);
  const metrics = (s.metrics || []).slice(0, 2);
  metrics.forEach((m, i) => {
    sb.text(0.95 + i * 3.3, 5.35, 3.1, 1.0, [
      { text: clip(m.value, 14), size: 26, color: '#FCD34D', font: fontName(t.headingFont), bold: true, spaceAfter: 0 },
      { text: clip(m.label, 40), size: 10, color: '#D6D3D1', font: bf, caps: true },
    ]);
  });
  credit(sb, t, s, SW - 5.2, SH - 0.4, 5.0, true);
}

function fmtNum(v: number, unit = '') {
  const a = Math.abs(v);
  const s = a >= 1e9 ? `${+(v / 1e9).toFixed(1)}B` : a >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : a >= 1e4 ? `${+(v / 1e3).toFixed(1)}K` : `${+v.toFixed(1)}`;
  return unit === '%' ? `${s}%` : unit.startsWith('$') ? `$${s}` : s;
}

/** Native shapes chart (bar / line / pie-as-stacked-bar) so it stays editable in PowerPoint. */
function drawChart(sb: SlideBuilder, t: T, chart: NonNullable<Slide['chart']>, x: number, y: number, w: number, h: number) {
  const bf = fontName(t.bodyFont);
  const n = Math.min(chart.labels.length, chart.values.length, 8);
  const labels = chart.labels.slice(0, n);
  const values = chart.values.slice(0, n);
  const colors = chartColors(t.accent, t.textColor, t.bg, n);
  cardBox(sb, t, x, y, w, h);
  const unitLabel = chart.unit && chart.unit !== '%' && !chart.unit.startsWith('$') ? ` (${chart.unit})` : '';
  sb.text(x + 0.15, y + 0.08, w - 0.3, 0.4, [{ text: clip(`${chart.title}${unitLabel}`, 80), size: 12, color: t.textColor, font: fontName(t.headingFont), bold: true }]);
  const foot = chart.illustrative ? `Illustrative estimate${chart.source ? `: ${chart.source}` : ''}` : chart.source ? `Source: ${chart.source}` : '';
  if (foot) sb.text(x + 0.15, y + h - 0.32, w - 0.3, 0.26, [{ text: clip(foot, 110), size: 8, color: t.muted, font: bf }]);

  const px = x + 0.3,
    pw = w - 0.6,
    py = y + 0.6,
    ph = h - 1.3; // plot area
  if (chart.type === 'pie' || chart.type === 'donut') {
    const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    let cx = px;
    values.forEach((v, i) => {
      const segW = (Math.max(0, v) / total) * pw;
      if (segW > 0.01) sb.rect(cx, py + 0.1, segW, 0.55, { fill: colors[i] });
      cx += segW;
    });
    const rowH = Math.min(0.34, (ph - 0.9) / Math.ceil(n / 2));
    labels.forEach((l, i) => {
      const col = i % 2,
        row = Math.floor(i / 2);
      const lx = px + col * (pw / 2),
        ly = py + 0.9 + row * rowH;
      sb.rect(lx, ly + 0.07, 0.16, 0.16, { fill: colors[i] });
      sb.text(lx + 0.22, ly, pw / 2 - 0.3, rowH, [
        { text: '', size: 10, color: t.textColor, font: bf, runs: [{ text: clip(l, 22) }, { text: `  ${fmtNum(values[i], chart.unit)}`, color: t.muted }] },
      ]);
    });
    return;
  }
  const max = Math.max(...values, 0) || 1;
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const yOf = (v: number) => py + ph * (1 - (v - min) / span);
  const step = pw / n;
  sb.rect(px, yOf(0), pw, 0.01, { fill: t.textColor, fillAlpha: 0.3 });
  if (chart.type === 'line') {
    const pts = values.map((v, i) => [px + step * i + step / 2, yOf(v)]);
    for (let i = 1; i < pts.length; i++) sb.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], t.accent, 2.75);
    pts.forEach(([cx, cy], i) => {
      sb.rect(cx - 0.07, cy - 0.07, 0.14, 0.14, { fill: t.bg, line: t.accent, lineW: 2, geom: 'ellipse' });
      sb.text(cx - step / 2, cy - 0.36, step, 0.28, [{ text: fmtNum(values[i], chart.unit), size: 9, color: t.textColor, font: bf, bold: true, align: 'ctr' }]);
    });
  } else {
    const bw = Math.min(0.7, step * 0.6);
    const maxIdx = values.indexOf(max);
    values.forEach((v, i) => {
      const bx = px + step * i + (step - bw) / 2;
      const top = Math.min(yOf(v), yOf(0));
      const bh = Math.max(0.02, Math.abs(yOf(v) - yOf(0)));
      sb.rect(bx, top, bw, bh, { fill: i === maxIdx ? t.accent : colors[1] });
      sb.text(bx - 0.3, top - 0.3, bw + 0.6, 0.28, [{ text: fmtNum(v, chart.unit), size: 9, color: t.textColor, font: bf, bold: true, align: 'ctr' }]);
    });
  }
  labels.forEach((l, i) => {
    sb.text(px + step * i, py + ph + 0.04, step, 0.3, [{ text: clip(l, 16), size: 8.5, color: t.muted, font: bf, align: 'ctr' }]);
  });
}

function layoutMetrics(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  header(sb, t, s, 0.7, 0.5, 5.3, 30);
  if (s.chart) {
    drawChart(sb, t, s.chart, 0.7, 2.95, 5.4, 3.95);
  } else if (img) {
    sb.image(img, 0.7, 3.1, 5.2, 3.3, parseFloat(t.radius) > 0);
    credit(sb, t, s, 0.7, 6.45, 5.2);
  } else {
    sb.text(0.7, 3.1, 5.2, 3.3, [{ text: clip(s.content || '', 320), size: 14, color: t.textColor, font: bf }]);
  }
  const metrics = (s.metrics || []).slice(0, 3);
  if (!metrics.length) {
    sb.text(6.5, 0.9, 6.2, 5.5, [{ text: clip(s.content || '', 420), size: 15, color: t.textColor, font: bf }, ...bulletParas(t, s, 4, 140)]);
    return;
  }
  const cardH = 1.75;
  metrics.forEach((m, i) => {
    const y = 0.75 + i * (cardH + 0.3);
    cardBox(sb, t, 6.5, y, 6.2, cardH);
    sb.text(6.8, y + 0.15, 3.6, cardH - 0.3, [
      { text: clip(m.label, 40), size: 11, color: t.muted, font: bf, bold: true, caps: true, spaceAfter: 2 },
      { text: clip(m.value, 16), size: 32, color: t.accent, font: hf, bold: true, spaceAfter: 0 },
    ], { anchor: 'ctr' });
    sb.text(10.3, y + 0.15, 2.2, cardH - 0.3, [
      { text: clip(m.change || '', 18), size: 14, color: t.textColor, font: bf, bold: true, align: 'r' },
      { text: clip(m.trend || '', 40), size: 10, color: t.muted, font: bf, align: 'r' },
    ], { anchor: 'ctr' });
  });
}

function layoutCards(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null, timeline: boolean) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  const headerW = img ? 8.3 : 11.9;
  header(sb, t, s, 0.7, 0.45, headerW, 30);
  if (img) {
    sb.image(img, 9.35, 0.6, 3.35, 2.25, parseFloat(t.radius) > 0);
    credit(sb, t, s, 9.35, 2.88, 3.35);
  }
  const items = (s.bulletPoints || []).slice(0, timeline ? 4 : 3);
  if (!items.length) return;
  const gap = 0.3;
  const top = timeline ? 3.75 : 3.35;
  const w = (SW - 1.4 - gap * (items.length - 1)) / items.length;
  if (timeline) sb.rect(0.7, 3.42, SW - 1.4, 0.04, { fill: t.accent, fillAlpha: 0.6 });
  items.forEach((b, i) => {
    const x = 0.7 + i * (w + gap);
    if (timeline) sb.rect(x + 0.1, 3.27, 0.34, 0.34, { fill: t.accent, geom: 'ellipse' });
    cardBox(sb, t, x, top, w, SH - top - 0.55);
    sb.text(x + 0.2, top + 0.15, w - 0.4, SH - top - 0.85, [
      { text: timeline ? `PHASE ${String(i + 1).padStart(2, '0')}` : String(i + 1).padStart(2, '0'), size: timeline ? 10 : 20, color: t.accent, font: timeline ? bf : hf, bold: true, spaceAfter: 6 },
      { text: clip(b.title, 60), size: 16, color: t.textColor, font: hf, bold: true, spaceAfter: 6 },
      { text: clip(b.desc || '', timeline ? 150 : 210), size: 12, color: t.muted, font: bf },
    ]);
  });
}

function layoutQuote(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  const w = img ? 7.6 : 11.9;
  sb.text(0.7, 0.5, w, 0.35, [{ text: clip(s.eyebrow || s.title, 60), size: 11, color: t.accent, font: bf, bold: true, caps: true }]);
  sb.text(0.7, 0.9, 1.2, 1.2, [{ text: '“', size: 96, color: t.accent, font: hf, bold: true }]);
  sb.text(0.9, 2.0, w - 0.4, 3.0, [{ text: clip(s.quote?.text || s.content || '', 240), size: 28, color: t.textColor, font: hf, italic: true }], { anchor: 'ctr' });
  sb.text(0.9, 5.3, w - 0.4, 0.9, [
    { text: clip(s.quote?.author || '', 50), size: 14, color: t.textColor, font: bf, bold: true, spaceAfter: 0 },
    { text: clip(s.quote?.role || '', 70), size: 12, color: t.muted, font: bf },
  ]);
  if (img) {
    sb.image(img, 8.75, 0.75, 3.95, 5.6, parseFloat(t.radius) > 0);
    credit(sb, t, s, 8.75, 6.4, 3.95);
  }
}

function buildSlide(no: number, s: Slide, t: T, img: SlideImage | null) {
  const sb = new SlideBuilder(no);
  const fullBleed = (s.layout === 'hero-full' || s.layout === 'showcase-fullscreen') && img && s.visualMode !== '3d-model';
  if (!fullBleed) decor(sb, t);
  switch (s.layout) {
    case 'hero-full':
    case 'showcase-fullscreen':
      layoutHeroFull(sb, t, s, img);
      break;
    case 'chart-metric':
    case 'metric-trio':
      layoutMetrics(sb, t, s, img);
      break;
    case 'three-pillars':
    case 'supporting-aside':
      layoutCards(sb, t, s, img, false);
      break;
    case 'timeline-milestone':
      layoutCards(sb, t, s, img, true);
      break;
    case 'quote-spotlight':
      layoutQuote(sb, t, s, img);
      break;
    default:
      layoutSplit(sb, t, s, img);
  }
  // Slide number
  sb.text(SW - 1.3, SH - 0.42, 0.9, 0.3, [{ text: String(no), size: 9, color: fullBleed ? '#FFFFFF' : t.muted, font: fontName(t.bodyFont), align: 'r' }]);
  return sb;
}

// ---------------------------------------------------------------- package parts
const NS_P = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function themeXml(name: string, t: T) {
  const dk = t.isDark ? t.bg : t.textColor;
  const lt = t.isDark ? t.textColor : t.bg;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${esc(name)}"><a:themeElements><a:clrScheme name="${esc(name)}"><a:dk1><a:srgbClr val="${hex(dk)}"/></a:dk1><a:lt1><a:srgbClr val="${hex(lt)}"/></a:lt1><a:dk2><a:srgbClr val="${hex(t.muted)}"/></a:dk2><a:lt2><a:srgbClr val="${hex(t.bg2)}"/></a:lt2><a:accent1><a:srgbClr val="${hex(t.accent)}"/></a:accent1><a:accent2><a:srgbClr val="${hex(t.muted)}"/></a:accent2><a:accent3><a:srgbClr val="${hex(t.bg2)}"/></a:accent3><a:accent4><a:srgbClr val="${hex(t.textColor)}"/></a:accent4><a:accent5><a:srgbClr val="${hex(t.surface)}"/></a:accent5><a:accent6><a:srgbClr val="${hex(t.accent)}"/></a:accent6><a:hlink><a:srgbClr val="${hex(t.accent)}"/></a:hlink><a:folHlink><a:srgbClr val="${hex(t.muted)}"/></a:folHlink></a:clrScheme><a:fontScheme name="${esc(name)}"><a:majorFont><a:latin typeface="${esc(fontName(t.headingFont))}"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="${esc(fontName(t.bodyFont))}"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
}

const CLR_MAP = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const EMPTY_TREE = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree>';

function notesXml(text: string) {
  const paras = (text || ' ')
    .split(/\n+/)
    .map((l) => `<a:p><a:r><a:rPr lang="en-US" dirty="0"/><a:t>${esc(l)}</a:t></a:r></a:p>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes ${NS_P}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paras}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`;
}

const NOTES_MASTER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notesMaster ${NS_P}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="381000" y="685800"/><a:ext cx="6096000" cy="3429000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="3"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="4343400"/><a:ext cx="5486400" cy="4114800"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp></p:spTree></p:cSld>${CLR_MAP}</p:notesMaster>`;

export async function buildPptx(deck: PresentationDeck, theme: ThemeConfig, images: (SlideImage | null)[]): Promise<Buffer> {
  const t = getResolved(theme);
  const slides = deck.slides || [];
  const files: { name: string; data: Buffer | string }[] = [];
  const bgXml = t.decor === 'none' || t.bg.toLowerCase() === t.bg2.toLowerCase()
    ? `<a:solidFill>${color(t.bg)}</a:solidFill>`
    : `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0">${color(t.bg)}</a:gs><a:gs pos="100000">${color(t.bg2)}</a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill>`;

  const slideOverrides: string[] = [];
  const presRels: string[] = [
    `<Relationship Id="rId1" Type="${REL}/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
    `<Relationship Id="rId2" Type="${REL}/notesMaster" Target="notesMasters/notesMaster1.xml"/>`,
    `<Relationship Id="rId3" Type="${REL}/theme" Target="theme/theme1.xml"/>`,
    `<Relationship Id="rId4" Type="${REL}/presProps" Target="presProps.xml"/>`,
    `<Relationship Id="rId5" Type="${REL}/viewProps" Target="viewProps.xml"/>`,
    `<Relationship Id="rId6" Type="${REL}/tableStyles" Target="tableStyles.xml"/>`,
  ];
  const sldIds: string[] = [];

  slides.forEach((s, i) => {
    const no = i + 1;
    const sb = buildSlide(no, s, t, s.visualMode === '3d-model' ? null : images[i] || null);
    files.push({ name: `ppt/slides/slide${no}.xml`, data: sb.xml(bgXml) });
    files.push({
      name: `ppt/slides/_rels/slide${no}.xml.rels`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${sb.rels.join('')}<Relationship Id="rId${sb.rels.length + 2}" Type="${REL}/notesSlide" Target="../notesSlides/notesSlide${no}.xml"/></Relationships>`,
    });
    sb.media.forEach((m) => files.push({ name: `ppt/media/${m.name}`, data: m.data }));
    files.push({ name: `ppt/notesSlides/notesSlide${no}.xml`, data: notesXml(s.speakerNotes || '') });
    files.push({
      name: `ppt/notesSlides/_rels/notesSlide${no}.xml.rels`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/notesMaster" Target="../notesMasters/notesMaster1.xml"/><Relationship Id="rId2" Type="${REL}/slide" Target="../slides/slide${no}.xml"/></Relationships>`,
    });
    slideOverrides.push(
      `<Override PartName="/ppt/slides/slide${no}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
      `<Override PartName="/ppt/notesSlides/notesSlide${no}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
    );
    presRels.push(`<Relationship Id="rId${100 + no}" Type="${REL}/slide" Target="slides/slide${no}.xml"/>`);
    sldIds.push(`<p:sldId id="${255 + no}" r:id="rId${100 + no}"/>`);
  });

  const title = esc(deck.title || 'Presentation');
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  files.unshift(
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/theme/theme2.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/><Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/><Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${slideOverrides.join('')}</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${REL}/extended-properties" Target="docProps/app.xml"/></Relationships>`,
    },
    {
      name: 'docProps/core.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${title}</dc:title><dc:creator>VividDeck</dc:creator><cp:lastModifiedBy>VividDeck</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`,
    },
    {
      name: 'docProps/app.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>VividDeck</Application><Slides>${slides.length}</Slides><Notes>${slides.length}</Notes><PresentationFormat>Widescreen</PresentationFormat></Properties>`,
    },
    {
      name: 'ppt/presentation.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation ${NS_P} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst><p:sldIdLst>${sldIds.join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr></p:defaultTextStyle></p:presentation>`,
    },
    { name: 'ppt/_rels/presentation.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels.join('')}</Relationships>` },
    { name: 'ppt/presProps.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:presentationPr ${NS_P}/>` },
    { name: 'ppt/viewProps.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:viewPr ${NS_P}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>` },
    { name: 'ppt/tableStyles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>` },
    { name: 'ppt/theme/theme1.xml', data: themeXml(t.name, t) },
    { name: 'ppt/theme/theme2.xml', data: themeXml('Notes', t) },
    {
      name: 'ppt/slideMasters/slideMaster1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster ${NS_P}><p:cSld><p:bg><p:bgPr><a:solidFill>${color(t.bg)}</a:solidFill><a:effectLst/></p:bgPr></p:bg>${EMPTY_TREE}</p:cSld>${CLR_MAP}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="3600"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="1800"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`,
    },
    {
      name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${REL}/theme" Target="../theme/theme1.xml"/></Relationships>`,
    },
    {
      name: 'ppt/slideLayouts/slideLayout1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sldLayout ${NS_P} type="blank" preserve="1"><p:cSld name="Blank">${EMPTY_TREE}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    },
    {
      name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`,
    },
    { name: 'ppt/notesMasters/notesMaster1.xml', data: NOTES_MASTER },
    {
      name: 'ppt/notesMasters/_rels/notesMaster1.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/theme" Target="../theme/theme2.xml"/></Relationships>`,
    }
  );

  return zip(files);
}

// Re-export so server.ts can check contrast if needed
export { luminance };
