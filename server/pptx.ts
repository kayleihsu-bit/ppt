// Dependency-free .pptx builder (Office Open XML) used by server.ts.
// Produces a real PowerPoint file: themed backgrounds, decor shapes, text,
// bullet cards, metric cards, photos (cropped to fit), photo credits and speaker notes.
import zlib from 'zlib';
import type { PresentationDeck, Slide, ThemeConfig } from '../src/types/presentation.ts';
import { getResolved, luminance } from '../src/data/themes.ts';
import { buildReferences, italicParts } from '../src/utils/sources.ts';
import { presenterList, presenterColor } from '../src/utils/group.ts';
import { econGeometry, guessEconGraph, curveLabelSpots, GRAPH, gx, gy, roleColor, toneFill, centroid, graphAccent } from '../src/utils/econGraphs.ts';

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
  /** Hanging indent in inches (APA reference lists) */
  hang?: number;
  runs?: { text: string; bold?: boolean; italic?: boolean; color?: string; size?: number }[];
}

function paraXml(p: Para): string {
  const runs = p.runs && p.runs.length ? p.runs : [{ text: p.text }];
  const rXml = runs
    .filter((r) => r.text)
    .map((r) => {
      const size = Math.round((r.size || p.size) * 100);
      const bold = r.bold ?? p.bold;
      return `<a:r><a:rPr lang="en-US" sz="${size}"${bold ? ' b="1"' : ''}${(r as any).italic ?? p.italic ? ' i="1"' : ''}${p.caps ? ' cap="all"' : ''} dirty="0"><a:solidFill>${color(r.color || p.color)}</a:solidFill><a:latin typeface="${esc(p.font)}"/><a:cs typeface="${esc(p.font)}"/></a:rPr><a:t>${esc(r.text)}</a:t></a:r>`;
    })
    .join('');
  const hang = p.hang ? ` marL="${Math.round(p.hang * 914400)}" indent="-${Math.round(p.hang * 914400)}"` : '';
  return `<a:p><a:pPr algn="${p.align || 'l'}"${hang}><a:spcAft><a:spcPts val="${Math.round((p.spaceAfter ?? 4) * 100)}"/></a:spcAft></a:pPr>${rXml || '<a:endParaRPr lang="en-US"/>'}</a:p>`;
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
    o: { fill?: string; fillAlpha?: number; line?: string; lineW?: number; lineAlpha?: number; geom?: string; radius?: number; name?: string; rot?: number; grad?: { from: string; fromAlpha: number; to: string; toAlpha: number; angle: number } } = {}
  ) {
    const id = this.id++;
    const geom = o.geom || (o.radius ? 'roundRect' : 'rect');
    const adj = geom === 'roundRect' ? `<a:avLst><a:gd name="adj" fmla="val ${Math.round((o.radius || 0.1) * 100000)}"/></a:avLst>` : '<a:avLst/>';
    const fill = o.grad
      ? `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0">${color(o.grad.from, o.grad.fromAlpha)}</a:gs><a:gs pos="100000">${color(o.grad.to, o.grad.toAlpha)}</a:gs></a:gsLst><a:lin ang="${Math.round(o.grad.angle * 60000)}" scaled="0"/></a:gradFill>`
      : o.fill
        ? `<a:solidFill>${color(o.fill, o.fillAlpha)}</a:solidFill>`
        : '<a:noFill/>';
    const line = o.line ? `<a:ln w="${Math.round((o.lineW || 1) * 12700)}"><a:solidFill>${color(o.line, o.lineAlpha)}</a:solidFill></a:ln>` : '<a:ln><a:noFill/></a:ln>';
    this.shapes.push(
      `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(o.name || `Shape ${id}`)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${o.rot ? ` rot="${Math.round(o.rot * 60000)}"` : ''}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="${geom}">${adj}</a:prstGeom>${fill}${line}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
    );
  }

  text(x: number, y: number, w: number, h: number, paras: Para[], o: { anchor?: 't' | 'ctr' | 'b'; inset?: number; name?: string; fill?: string; geom?: string; vert?: boolean } = {}) {
    const paragraphs = paras.filter((p) => p.text || (p.runs && p.runs.some((r) => r.text)));
    if (!paragraphs.length) return;
    const id = this.id++;
    const ins = emu(o.inset ?? 0.05);
    this.shapes.push(
      `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(o.name || `Text ${id}`)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="${o.geom || 'rect'}"><a:avLst/></a:prstGeom>${o.fill ? `<a:solidFill>${color(o.fill)}</a:solidFill>` : '<a:noFill/>'}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="${ins}" tIns="${ins}" rIns="${ins}" bIns="${ins}" anchor="${o.anchor || 't'}"${o.vert ? ' vert="vert270"' : ''}><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs.map(paraXml).join('')}</p:txBody></p:sp>`
    );
  }

  /** Freeform line or polygon through points (inches). Stays editable in PowerPoint. */
  path(pts: [number, number][], o: { line?: string; lineW?: number; dash?: boolean; fill?: string; fillAlpha?: number; closed?: boolean; arrow?: boolean; name?: string } = {}) {
    if (pts.length < 2) return;
    const id = this.id++;
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs),
      y0 = Math.min(...ys);
    const w = Math.max(Math.max(...xs) - x0, 0.01),
      h = Math.max(Math.max(...ys) - y0, 0.01);
    const W = emu(w),
      H = emu(h);
    const pt = (p: [number, number]) => `<a:pt x="${emu(p[0] - x0)}" y="${emu(p[1] - y0)}"/>`;
    const d = `<a:moveTo>${pt(pts[0])}</a:moveTo>${pts.slice(1).map((p) => `<a:lnTo>${pt(p)}</a:lnTo>`).join('')}${o.closed ? '<a:close/>' : ''}`;
    const fill = o.fill ? `<a:solidFill>${color(o.fill, o.fillAlpha)}</a:solidFill>` : '<a:noFill/>';
    const line = o.line
      ? `<a:ln w="${Math.round((o.lineW || 1) * 12700)}" cap="rnd"><a:solidFill>${color(o.line)}</a:solidFill>${o.dash ? '<a:prstDash val="dash"/>' : ''}<a:round/>${o.arrow ? '<a:tailEnd type="triangle" w="med" len="med"/>' : ''}</a:ln>`
      : '<a:ln><a:noFill/></a:ln>';
    this.shapes.push(
      `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(o.name || `Freeform ${id}`)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${emu(x0)}" y="${emu(y0)}"/><a:ext cx="${W}" cy="${H}"/></a:xfrm><a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${W}" h="${H}"${o.fill ? '' : ' fill="none"'}>${d}</a:path></a:pathLst></a:custGeom>${fill}${line}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
    );
  }

  image(img: SlideImage, x: number, y: number, w: number, h: number, rounded = false, shapeName?: string, rot = 0) {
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
      `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${esc(shapeName || `Picture ${id}`)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rId}"/><a:srcRect l="${l}" t="${t}" r="${r}" b="${b}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm${rot ? ` rot="${Math.round(rot * 60000)}"` : ''}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>${geom}</p:spPr></p:pic>`
    );
  }

  xml(bg: string, transition = ''): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr>${bg}<a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${this.shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${transition}</p:sld>`;
  }
}

/**
 * PowerPoint "Morph" transition. Objects with the same "!!name" on two slides
 * (the photo, the title, the colour panel) glide between their positions.
 * Older PowerPoint versions and other apps fall back to a fade.
 */
const MORPH_TRANSITION = `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159"><p:transition spd="slow" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" p14:dur="1600"><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;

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
  sb.text(0.7, y, textW, SH - y - 0.5, bulletParas(t, s, 4, img ? 90 : 160));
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

function layoutMetrics(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  header(sb, t, s, 0.7, 0.5, 5.3, 30);
  if (img) {
    sb.image(img, 0.7, 3.1, 5.2, 3.3, parseFloat(t.radius) > 0);
    credit(sb, t, s, 0.7, 6.45, 5.2);
  } else {
    sb.text(0.7, 3.1, 5.2, 3.3, [{ text: clip(s.content || '', 320), size: 14, color: t.textColor, font: bf }]);
  }
  const metrics = (s.metrics || []).slice(0, 3);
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
  const items = (s.bulletPoints || []).slice(0, timeline ? 6 : 3);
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
      { text: timeline ? clip(b.tag || `Step ${i + 1}`, 24) : String(i + 1).padStart(2, '0'), size: timeline ? 10 : 20, color: t.accent, font: timeline ? bf : hf, bold: true, caps: timeline, spaceAfter: 6 },
      { text: clip(b.title, 60), size: items.length > 4 ? 14 : 16, color: t.textColor, font: hf, bold: true, spaceAfter: 6 },
      { text: clip(b.desc || '', items.length > 4 ? 110 : timeline ? 150 : 210), size: items.length > 4 ? 11 : 12, color: t.muted, font: bf },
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

function layoutComparison(sb: SlideBuilder, t: T, s: Slide) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  header(sb, t, s, 0.7, 0.4, 11.9, 30);
  const cols = (s.columns || []).filter((c) => c.heading).slice(0, 2);
  if (cols.length < 2) return layoutCards(sb, t, s, null, false);
  const top = 2.75;
  const bottom = s.content ? 6.3 : 6.9;
  const gap = 0.6;
  const w = (SW - 1.4 - gap) / 2;
  cols.forEach((c, i) => {
    const x = 0.7 + i * (w + gap);
    if (i === 1) sb.rect(x, top, w, bottom - top, { fill: t.accent, fillAlpha: 0.1, radius: parseFloat(t.radius) > 0 ? 0.06 : 0 });
    else cardBox(sb, t, x, top, w, bottom - top);
    sb.text(x + 0.3, top + 0.2, w - 0.6, 0.6, [{ text: clip(c.heading, 40), size: 20, color: i === 1 ? t.accent : t.textColor, font: hf, bold: true }]);
    sb.rect(x + 0.3, top + 0.85, w - 0.6, 0.02, { fill: t.muted, fillAlpha: 0.4 });
    sb.text(
      x + 0.3,
      top + 1.0,
      w - 0.6,
      bottom - top - 1.15,
      c.points.slice(0, 5).map((p) => ({
        text: '',
        size: 14,
        color: t.textColor,
        font: bf,
        spaceAfter: 8,
        runs: [{ text: '●  ', color: i === 1 ? t.accent : t.muted, size: 9 }, { text: clip(p, 110) }],
      }))
    );
  });
  // "VS" badge between the columns
  sb.rect(SW / 2 - 0.32, (top + bottom) / 2 - 0.32, 0.64, 0.64, { fill: t.accent, geom: 'ellipse' });
  sb.text(SW / 2 - 0.4, (top + bottom) / 2 - 0.2, 0.8, 0.4, [{ text: 'VS', size: 12, color: t.onAccent, font: bf, bold: true, align: 'ctr' }], { anchor: 'ctr' });
  if (s.content) sb.text(0.7, 6.4, SW - 1.4, 0.6, [{ text: clip(s.content, 160), size: 14, color: t.textColor, font: bf, bold: true, align: 'ctr' }]);
}

function layoutGrid(sb: SlideBuilder, t: T, s: Slide) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  header(sb, t, s, 0.7, 0.4, 11.9, 30);
  const items = (s.bulletPoints || []).slice(0, 6);
  if (!items.length) return;
  const perRow = items.length === 4 ? 2 : Math.min(3, items.length);
  const rows = Math.ceil(items.length / perRow);
  const top = 2.7;
  const gap = 0.3;
  const w = (SW - 1.4 - gap * (perRow - 1)) / perRow;
  const h = (SH - top - 0.5 - gap * (rows - 1)) / rows;
  items.forEach((b, i) => {
    const x = 0.7 + (i % perRow) * (w + gap);
    const y = top + Math.floor(i / perRow) * (h + gap);
    if (i % 3 === 0) sb.rect(x, y, w, h, { fill: t.accent, fillAlpha: 0.1, radius: parseFloat(t.radius) > 0 ? 0.06 : 0 });
    else cardBox(sb, t, x, y, w, h);
    sb.text(x + 0.25, y + 0.15, w - 0.5, h - 0.3, [
      { text: clip(b.tag || String(i + 1).padStart(2, '0'), 24), size: 10, color: t.accent, font: bf, bold: true, caps: true, spaceAfter: 4 },
      { text: clip(b.title, 60), size: 16, color: t.textColor, font: hf, bold: true, spaceAfter: 4 },
      { text: clip(b.desc || '', rows > 1 ? 120 : 200), size: 12, color: t.muted, font: bf },
    ]);
  });
}

function layoutStatement(sb: SlideBuilder, t: T, s: Slide) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  sb.rect(1.0, 1.6, 1.2, 0.1, { fill: t.accent });
  sb.text(1.0, 1.9, SW - 2.0, 3.3, [{ text: clip(s.content || s.title, 150), size: 48, color: t.textColor, font: hf, bold: true, caps: t.titleCase === 'upper' }], { anchor: 'ctr' });
  if (s.subtitle) sb.text(1.0, 5.35, SW - 2.0, 0.7, [{ text: clip(s.subtitle, 140), size: 18, color: t.muted, font: bf }]);
  sb.text(1.0, 6.35, SW - 2.0, 0.4, [{ text: clip(s.title, 80), size: 10, color: t.muted, font: bf, caps: true }]);
}

// ---------------------------------------------------------------- Cinematic / Showcase styles
const stars = (s: string) => (s || '').replace(/\*/g, '');
const SERIF_RE = /playfair|serif|lora|merriweather|dm serif/i;

function lightenForDark(hex: string): string {
  if (luminance(hex) > 0.3) return hex;
  const n = parseInt(hex.replace('#', ''), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * 0.55);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function layoutCinematic(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null, idx: number) {
  const accent = lightenForDark(t.accent);
  const serif = SERIF_RE.test(t.headingFont || '');
  const hf = serif ? fontName(t.headingFont) : 'Bebas Neue';
  const bf = fontName(t.bodyFont);
  const caps = !serif;
  // The photo is a little bigger than the slide and shifts each slide: Morph turns this into a slow camera move
  const zoom = 1.12;
  const ox = idx % 2 ? -(SW * (zoom - 1)) : 0;
  if (img) sb.image(img, ox, -(SH * (zoom - 1)) / 2, SW * zoom, SH * zoom, false, '!!Photo');
  else sb.rect(0, 0, SW, SH, { fill: '#0b0b0d', name: '!!Photo' });
  sb.rect(0, 0, SW, SH, { fill: '#000000', fillAlpha: 0.3 });
  sb.rect(0, SH * 0.55, SW, SH * 0.45, { grad: { from: '#000000', fromAlpha: 0, to: '#000000', toAlpha: 0.65, angle: 90 } });
  const center = ['hero-full', 'big-statement', 'showcase-fullscreen', 'quote-spotlight'].includes(s.layout);
  const white = '#FFFFFF';
  const soft = '#D6D3D1';

  if (center) {
    const text = s.layout === 'quote-spotlight' ? `“${s.quote?.text || s.content}”` : s.layout === 'big-statement' ? stars(s.content || s.title) : stars(s.title);
    sb.text(0.8, 0.7, SW - 1.6, 0.4, [{ text: clip(s.eyebrow || '', 50), size: 11, color: accent, font: bf, bold: true, caps: true, align: 'ctr' }]);
    const sideText = (s.bulletPoints || []).length > 0 && s.layout !== 'quote-spotlight' && s.layout !== 'big-statement';
    sb.text(sideText ? 3.3 : 1.0, 1.6, sideText ? SW - 6.6 : SW - 2.0, 2.8, [{ text: clip(text, 120), size: text.length > 40 ? 36 : sideText ? 50 : 60, color: white, font: s.layout === 'quote-spotlight' ? 'Playfair Display' : hf, bold: serif, italic: s.layout === 'quote-spotlight', caps: caps && s.layout !== 'quote-spotlight', align: 'ctr' }], { anchor: 'ctr', name: '!!Title' });
    const sub = s.layout === 'quote-spotlight' ? `${s.quote?.author || ''}${s.quote?.role ? ` · ${s.quote.role}` : ''}` : s.layout === 'big-statement' ? s.subtitle : s.subtitle || s.content;
    sb.text(2.2, 4.45, SW - 4.4, 0.9, [{ text: clip(sub || '', 160), size: 16, color: soft, font: bf, align: 'ctr' }]);
    (sideText ? s.bulletPoints || [] : []).slice(0, 2).forEach((b, i) => {
      sb.text(i ? SW - 3.0 : 0.6, 2.7, 2.4, 1.4, [
        { text: clip(b.title, 30), size: 11, color: accent, font: bf, bold: true, caps: true, align: i ? 'r' : 'l', spaceAfter: 3 },
        { text: clip(b.desc || '', 90), size: 10, color: soft, font: bf, align: i ? 'r' : 'l' },
      ]);
    });
    const ms = (s.metrics || []).slice(0, 3);
    ms.forEach((m, i) => {
      const w = (SW - 1.6) / Math.max(ms.length, 1);
      sb.rect(0.8 + i * w, 5.75, w - 0.4, 0.015, { fill: white, fillAlpha: 0.4 });
      sb.text(0.8 + i * w, 5.82, w - 0.4, 1.2, [
        { text: clip(m.value, 12), size: 30, color: white, font: hf, bold: serif, spaceAfter: 0 },
        { text: clip(m.label, 40), size: 9, color: soft, font: bf, caps: true },
      ]);
    });
    return;
  }

  // Text on one side of the photo; the side alternates slide to slide
  const left = idx % 2 === 0 || ['chart-metric', 'metric-trio', 'timeline-milestone', 'grid-cards', 'three-pillars', 'supporting-aside', 'comparison'].includes(s.layout);
  const x = left ? 0.7 : SW - 6.6;
  // Soft shading behind the text that fades out across the photo (no hard edge)
  sb.rect(left ? 0 : SW - 8.5, 0, 8.5, SH, { grad: { from: '#000000', fromAlpha: 0.7, to: '#000000', toAlpha: 0, angle: left ? 0 : 180 } });
  sb.text(x, 0.7, 5.9, 0.35, [{ text: clip(s.eyebrow || '', 50), size: 11, color: accent, font: bf, bold: true, caps: true }]);
  sb.text(x, 1.1, 8.5 < SW ? 5.9 : 5.9, 1.6, [{ text: clip(stars(s.title), 80), size: stars(s.title).length > 30 ? 34 : 44, color: white, font: hf, bold: serif, caps }], { anchor: 'b', name: '!!Title' });
  sb.rect(x, 2.85, 0.9, 0.04, { fill: accent, name: '!!Accent' });

  if (s.layout === 'chart-metric' || s.layout === 'metric-trio') {
    sb.text(x, 3.05, 6.5, 1.0, [{ text: clip(s.content || '', 200), size: 15, color: soft, font: bf }]);
    const ms = (s.metrics || []).slice(0, 3);
    ms.forEach((m, i) => {
      const w = (SW - 1.4) / Math.max(ms.length, 1);
      sb.rect(0.7 + i * w, 5.3, w - 0.4, 0.015, { fill: white, fillAlpha: 0.4 });
      sb.text(0.7 + i * w, 5.38, w - 0.4, 1.6, [
        { text: clip(m.value, 12), size: 48, color: white, font: hf, bold: serif, spaceAfter: 0 },
        { text: clip(m.label, 40), size: 10, color: soft, font: bf, caps: true },
      ]);
    });
  } else if (s.layout === 'comparison' && (s.columns || []).length >= 2) {
    (s.columns || []).slice(0, 2).forEach((c, i) => {
      const cx = 0.7 + i * 6.1;
      sb.rect(cx, 3.2, 5.7, 3.6, { fill: i ? accent : '#000000', fillAlpha: i ? 0.18 : 0.45, line: i ? accent : '#FFFFFF', lineAlpha: 0.4, radius: 0.04 });
      sb.text(cx + 0.3, 3.35, 5.1, 3.3, [
        { text: clip(c.heading, 40), size: 24, color: i ? accent : white, font: hf, bold: serif, caps, spaceAfter: 8 },
        ...c.points.slice(0, 5).map((p) => ({ text: clip(p, 100), size: 13, color: soft, font: bf, spaceAfter: 6 })),
      ]);
    });
  } else if (['timeline-milestone', 'grid-cards', 'three-pillars', 'supporting-aside'].includes(s.layout)) {
    const items = (s.bulletPoints || []).slice(0, 6);
    const timeline = s.layout === 'timeline-milestone';
    const perRow = items.length > 4 ? 3 : Math.max(items.length, 1);
    const rows = Math.ceil(items.length / perRow);
    const w = (SW - 1.4 - 0.3 * (perRow - 1)) / perRow;
    const top = timeline ? 4.1 : 3.3;
    const h = (SH - top - 0.5 - 0.25 * (rows - 1)) / rows;
    if (timeline) sb.rect(0.7, top - 0.3, SW - 1.4, 0.015, { fill: white, fillAlpha: 0.5 });
    items.forEach((b, i) => {
      const bx = 0.7 + (i % perRow) * (w + 0.3);
      const by = top + Math.floor(i / perRow) * (h + 0.25);
      if (timeline) sb.rect(bx, top - 0.39, 0.18, 0.18, { fill: accent, geom: 'ellipse' });
      else sb.rect(bx, by, w, h, { fill: '#000000', fillAlpha: 0.45, line: '#FFFFFF', lineAlpha: 0.15, radius: 0.04 });
      sb.text(bx + (timeline ? 0 : 0.2), by + 0.1, w - (timeline ? 0.1 : 0.4), h - 0.2, [
        { text: clip(b.tag || String(i + 1).padStart(2, '0'), 20), size: timeline ? 22 : 10, color: accent, font: timeline ? hf : bf, bold: true, caps: true, spaceAfter: 4 },
        { text: clip(b.title, 50), size: 14, color: white, font: bf, bold: true, spaceAfter: 3 },
        { text: clip(b.desc || '', rows > 1 ? 90 : 140), size: 11, color: soft, font: bf },
      ]);
    });
  } else {
    sb.text(x, 3.05, 5.9, 1.7, [{ text: clip(s.content || '', 260), size: 15, color: soft, font: bf }]);
    sb.text(
      x,
      4.85,
      5.9,
      2.2,
      (s.bulletPoints || []).slice(0, 3).map((b) => ({
        text: '',
        size: 12,
        color: soft,
        font: bf,
        spaceAfter: 6,
        runs: [{ text: clip(b.title, 40), bold: true, color: white }, { text: b.desc ? ` — ${clip(b.desc, 90)}` : '' }],
      }))
    );
  }
}

function layoutShowcase(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null, idx: number, total: number) {
  const accent = t.accent;
  const onAccent = t.onAccent || '#FFFFFF';
  const ink = t.isDark ? '#111111' : t.textColor;
  const muted = t.isDark ? '#666666' : t.muted;
  const light = t.isDark ? '#F4F4F2' : t.bg;
  const hf = 'Montserrat';
  const bf = fontName(t.bodyFont);
  sb.rect(0, 0, SW, SH, { fill: light });
  const title = stars(s.title);

  if (['hero-full', 'big-statement', 'showcase-fullscreen'].includes(s.layout)) {
    if (img) sb.image(img, 0, 0, SW, SH, false, '!!Photo');
    sb.rect(0, 0, SW, SH, { fill: '#000000', fillAlpha: 0.25, name: '!!Panel' });
    const words = title.toUpperCase().split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 4) {
      // "NEW   STYLE   →   ARNOLD"
      const slot = (SW - 1.2) / (words.length + 1);
      words.forEach((w, i) => {
        const pos = i === words.length - 1 ? i + 1 : i;
        // Shrink long words so the spaced letters fit on one line
        const longest = Math.max(...words.map((x) => x.length));
        const size = Math.min(26, Math.floor((slot * 72) / (0.68 * (2 * longest - 1))));
        sb.text(0.6 + pos * slot, 3.35, slot, 0.8, [{ text: w.split('').join(' '), size, color: '#FFFFFF', font: hf, bold: true, align: 'ctr' }], { anchor: 'ctr', name: i === 0 ? '!!Title' : undefined });
      });
      sb.text(0.6 + (words.length - 1) * slot, 3.35, slot, 0.8, [{ text: '→', size: 30, color: '#FFFFFF', font: bf, align: 'ctr' }], { anchor: 'ctr' });
    } else {
      sb.text(1, 2.6, SW - 2, 2, [{ text: clip(title, 80), size: 40, color: '#FFFFFF', font: hf, bold: true, caps: true, align: 'ctr' }], { anchor: 'ctr', name: '!!Title' });
    }
    const sub = s.layout === 'big-statement' ? s.content || s.subtitle : s.subtitle || s.content;
    sb.text(2.5, 5.7, SW - 5, 0.8, [{ text: clip(sub || '', 140), size: 14, color: '#FFFFFF', font: bf, align: 'ctr' }]);
    sb.text(0.6, 0.45, 6, 0.4, [{ text: clip(s.eyebrow || `#${idx + 1}`, 40), size: 10, color: '#FFFFFF', font: hf, bold: true, caps: true }]);
    sb.text(SW - 2.6, SH - 0.65, 2.0, 0.35, [{ text: `#${idx + 1} / ${total}`, size: 10, color: '#FFFFFF', font: hf, bold: true, align: 'r' }]);
    return;
  }

  // Colour panel on the right; its width changes per slide so Morph makes it slide
  const panelW = SW * ([38, 34, 42, 36][idx % 4] / 100);
  const comparison = s.layout === 'comparison' && (s.columns || []).length >= 2;
  const pw = comparison ? SW / 2 : s.layout === 'quote-spotlight' ? SW : panelW;
  sb.rect(SW - pw, 0, pw, SH, { fill: accent, name: '!!Panel' });

  if (s.layout === 'quote-spotlight') {
    sb.text(0.9, 1.5, 7.6, 4.5, [
      { text: clip(`“${s.quote?.text || s.content}”`, 200), size: 30, color: onAccent, font: hf, bold: true, spaceAfter: 14 },
      { text: clip(`${s.quote?.author || ''}${s.quote?.role ? ` · ${s.quote.role}` : ''}`, 80), size: 11, color: onAccent, font: hf, bold: true, caps: true },
    ], { anchor: 'ctr', name: '!!Title' });
    if (img) sb.image(img, 9.0, 1.3, 3.6, 4.9, true, '!!Photo');
    return;
  }

  if (comparison) {
    sb.text(0.6, 0.45, SW - 1.2, 0.8, [{ text: clip(title, 70), size: 28, color: ink, font: hf, bold: true, align: 'ctr' }], { name: '!!Title' });
    (s.columns || []).slice(0, 2).forEach((c, i) => {
      const cx = i ? SW - 4.6 : 0.6;
      const col = i ? onAccent : ink;
      sb.text(cx, 1.9, 4.0, 4.8, [
        { text: `#${i + 1}`, size: 11, color: i ? onAccent : accent, font: hf, bold: true, align: i ? 'r' : 'l', spaceAfter: 2 },
        { text: clip(c.heading, 30), size: 24, color: col, font: hf, bold: true, align: i ? 'r' : 'l', spaceAfter: 10 },
        ...c.points.slice(0, 5).map((p) => ({ text: clip(p, 90), size: 13, color: i ? onAccent : muted, font: bf, align: (i ? 'r' : 'l') as 'r' | 'l', spaceAfter: 6 })),
      ]);
    });
    if (img) sb.image(img, SW / 2 - 1.75, 2.0, 3.5, 3.9, true, '!!Photo');
    if (s.content) sb.text(2.5, 6.4, SW - 5, 0.6, [{ text: clip(s.content, 140), size: 13, color: ink, font: bf, bold: true, align: 'ctr' }]);
    return;
  }

  sb.text(0.6, 0.4, 4, 0.4, [{ text: clip(stars(s.eyebrow || '').split('/').pop()?.trim() || '', 30), size: 10, color: muted, font: hf, bold: true, caps: true }]);
  sb.text(0.6, SH - 0.55, 1.5, 0.35, [{ text: `#${idx + 1}`, size: 10, color: muted, font: hf, bold: true }]);

  const cards = ['grid-cards', 'three-pillars', 'supporting-aside', 'timeline-milestone'].includes(s.layout);
  const textW = SW - panelW - 1.2;
  // Headline with the *starred* word in the accent colour
  const parts = (s.title || '').split(/(\*[^*]+\*)/g).filter(Boolean);
  sb.text(0.6, cards ? 1.0 : 1.6, textW - (cards ? 0 : 1.6), cards ? 1.6 : 2.6, [
    {
      text: '',
      size: stars(s.title).length > 30 ? 30 : 40,
      color: ink,
      font: hf,
      bold: true,
      runs: parts.map((p) => (p.startsWith('*') && p.endsWith('*') ? { text: p.slice(1, -1), color: accent } : { text: p })),
    },
  ], { anchor: cards ? 't' : 'b', name: '!!Title' });

  if (cards) {
    if (img) sb.image(img, SW - panelW + 0.5, 0.6, panelW - 1.0, 2.6, true, '!!Photo');
    const items = (s.bulletPoints || []).slice(0, 6);
    const perRow = items.length > 4 ? 3 : Math.max(items.length, 1);
    const rows = Math.ceil(items.length / perRow);
    const top = 3.5;
    const w = (SW - 1.2 - 0.25 * (perRow - 1)) / perRow;
    const h = (SH - top - 0.6 - 0.2 * (rows - 1)) / rows;
    items.forEach((b, i) => {
      const bx = 0.6 + (i % perRow) * (w + 0.25);
      const by = top + Math.floor(i / perRow) * (h + 0.2);
      sb.rect(bx, by, w, h, { fill: '#FFFFFF' });
      sb.text(bx + 0.2, by + 0.12, w - 0.4, h - 0.24, [
        { text: clip(b.tag || `#${i + 1}`, 20), size: 10, color: accent, font: hf, bold: true, caps: true, spaceAfter: 3 },
        { text: clip(b.title, 50), size: 15, color: ink, font: hf, bold: true, spaceAfter: 3 },
        { text: clip(b.desc || '', rows > 1 ? 90 : 140), size: 11, color: muted, font: bf },
      ]);
    });
    return;
  }

  sb.text(0.6, 4.35, textW - 1.8, 1.2, [{ text: clip(s.content || '', 200), size: 13, color: muted, font: bf }]);
  const b0 = s.bulletPoints?.[0];
  if (b0) {
    sb.rect(0.6, 5.65, 2.4, 0.55, { fill: accent });
    sb.text(0.6, 5.65, 2.4, 0.55, [{ text: clip(b0.title, 22), size: 10, color: onAccent, font: hf, bold: true, caps: true, align: 'ctr' }], { anchor: 'ctr' });
  }
  if (img) sb.image(img, SW - panelW - 2.1, 1.3, 3.5, 4.6, true, '!!Photo');
  const specs = (s.metrics || []).length ? s.metrics : (s.bulletPoints || []).slice(0, 3).map((b) => ({ label: b.tag || b.title, value: b.tag ? b.title : '' }));
  sb.text(SW - panelW + 1.6, 1.6, panelW - 2.1, 5, [
    { text: `#${idx + 1}`, size: 22, color: onAccent, font: hf, bold: true, align: 'r', spaceAfter: 2 },
    { text: clip(s.subtitle || '', 40), size: 18, color: onAccent, font: hf, bold: true, align: 'r', spaceAfter: 12 },
    ...specs.slice(0, 3).flatMap((m) => [
      { text: clip(m.label, 40), size: 10, color: onAccent, font: bf, align: 'r' as const, spaceAfter: 0 },
      { text: clip(m.value || '', 20), size: 18, color: onAccent, font: hf, bold: true, align: 'r' as const, spaceAfter: 8 },
    ]),
  ]);
}

// ---------------------------------------------------------------- Morph style
// Objects keep the same "!!name" on every slide (logo, header, tabs, panel, polaroid),
// so PowerPoint's Morph transition glides them between slides like the template videos.
function morphRoles(slides: Slide[]) {
  const agenda = slides.findIndex((s, i) => i > 0 && i < 3 && s.layout === 'grid-cards');
  let last = slides.length - 1;
  while (last > 0 && slides[last].layout === 'references') last--;
  const closing = last > 1 && slides[last].layout === 'big-statement' ? last : -1;
  const content = slides.map((_, i) => i).filter((i) => i !== 0 && i !== agenda && i !== closing && slides[i].layout !== 'references');
  return { agenda, closing, content };
}
function darkenHex(hex: string, amt: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (c: number) => Math.max(0, Math.round(c * (1 - amt)));
  return `#${((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`;
}

function layoutMorph(sb: SlideBuilder, t: T, s: Slide, img: SlideImage | null, idx: number, deck: PresentationDeck, logo: SlideImage | null) {
  const slides = deck.slides || [];
  const accent = t.accent;
  const deep = darkenHex(accent, 0.45);
  const light = t.isDark ? '#F3F5F8' : t.bg;
  const ink = t.isDark ? '#14181F' : t.textColor;
  const hl = luminance(accent) < 0.35 ? '#FFD66B' : '#FFFFFF';
  const hf = 'Montserrat';
  const bf = fontName(t.bodyFont);
  const brandName = stars(deck.brand?.name || deck.title || '');
  const { agenda, closing, content } = morphRoles(slides);
  const role = idx === 0 ? 'cover' : idx === agenda ? 'agenda' : idx === closing ? 'closing' : 'content';
  const sections = content.map((i) => ({ i, title: stars(slides[i].title) }));
  const cur = sections.findIndex((x) => x.i === idx);
  const start = Math.max(0, Math.min(sections.length - 6, cur - 2));
  const tabs = sections.slice(start, start + 6);
  sb.rect(0, 0, SW, SH, { fill: light });

  const drawLogo = (x: number, y: number, d: number) => {
    sb.rect(x, y, d, d, { fill: '#FFFFFF', line: accent, lineW: 2, lineAlpha: 0.4, geom: 'ellipse', name: '!!LogoBg' });
    if (logo) sb.image(logo, x + d * 0.2, y + d * 0.2, d * 0.6, d * 0.6, false, '!!Logo');
    else sb.text(x, y, d, d, [{ text: (brandName || 'V').charAt(0).toUpperCase(), size: Math.round(d * 30), color: accent, font: hf, bold: true, align: 'ctr' }], { anchor: 'ctr', name: '!!Logo' });
  };
  const header = () => {
    sb.text(SW - 4.6, 0.42, 3.9, 0.42, [{ text: `       ${brandName.toUpperCase().slice(0, 30)}`, size: 10, color: '#FFFFFF', font: hf, bold: true }], { anchor: 'ctr', fill: accent, name: '!!Header', inset: 0.05 });
    drawLogo(SW - 5.05, 0.3, 0.66);
  };

  if (role === 'cover') {
    sb.rect(4.4, 0, SW - 4.4, SH, { grad: { from: darkenHex(accent, 0.1), fromAlpha: 1, to: darkenHex(accent, 0.3), toAlpha: 1, angle: 30 }, name: '!!Panel' });
    if (img) sb.image(img, 0, 0, 5.2, SH, false, '!!Pic');
    sb.text(6.2, 2.1, 6.4, 2.2, [{ text: clip(stars(s.title), 70).toUpperCase(), size: 38, color: '#FFFFFF', font: hf, bold: true, align: 'r' }], { anchor: 'b', name: '!!Title' });
    sb.text(6.2, 4.35, 6.4, 0.7, [{ text: clip(s.subtitle || '', 90), size: 15, color: '#FFFFFF', font: bf, align: 'r' }]);
    sb.text(6.2, SH - 0.9, 6.4, 0.4, [{ text: brandName.toUpperCase(), size: 10, color: '#FFFFFF', font: hf, bold: true, align: 'r' }]);
    drawLogo(4.55, SH - 1.6, 1.0);
    return;
  }
  if (role === 'agenda') {
    header();
    sb.text(1.0, 2.0, 7, 0.9, [{ text: clip(stars(s.title || 'Contents'), 50), size: 30, color: ink, font: hf, bold: true }], { name: '!!Title' });
    if (s.subtitle) sb.text(1.0, 2.85, 5.5, 0.6, [{ text: clip(s.subtitle, 80), size: 13, color: t.muted, font: bf }]);
    const w = Math.min(2.0, 10 / Math.max(tabs.length, 1));
    tabs.forEach((x, k) => {
      const tx = SW - 0.8 - (k + 1) * w - k * 0.15;
      sb.text(tx, 3.75, w, 1.0, [
        { text: clip(x.title, 26), size: 11, color: '#FFFFFF', font: hf, bold: true, spaceAfter: 0 },
        { text: String(start + k + 1).padStart(2, '0'), size: 8, color: '#FFFFFF', font: bf },
      ], { anchor: 'ctr', fill: k === 0 ? deep : accent, name: `!!Tab${x.i}`, inset: 0.12 });
    });
    return;
  }
  if (role === 'closing') {
    sb.rect(0.4, 0.4, SW - 0.8, SH - 0.8, { grad: { from: deep, fromAlpha: 1, to: accent, toAlpha: 1, angle: 45 }, name: '!!Panel', radius: 0.03 });
    drawLogo(SW / 2 - 0.55, 1.4, 1.1);
    sb.text(1.5, 2.8, SW - 3, 2, [{ text: clip(stars(s.content || s.title), 110), size: 34, color: '#FFFFFF', font: hf, bold: true, align: 'ctr' }], { anchor: 'ctr', name: '!!Title' });
    if (s.subtitle) sb.text(2, 4.9, SW - 4, 0.7, [{ text: clip(s.subtitle, 120), size: 15, color: hl, font: bf, align: 'ctr' }]);
    return;
  }

  // content slide
  const pos = Math.max(0, cur);
  const panelR = [0.65, 1.2, 0.8, 1.45][pos % 4];
  sb.rect(0.8, 1.1, SW - 0.8 - panelR, SH - 1.55, { grad: { from: deep, fromAlpha: 1, to: accent, toAlpha: 1, angle: 20 }, name: '!!Panel', radius: 0.03 });
  header();
  tabs.forEach((x, k) => {
    const active = x.i === idx;
    sb.text(0, 1.3 + k * 0.95, active ? 0.55 : 0.42, 0.85, [{ text: clip(x.title, 16), size: 7, color: '#FFFFFF', font: hf, bold: true, align: 'ctr' }], {
      anchor: 'ctr', fill: active ? deep : accent, name: `!!Tab${x.i}`, vert: true, inset: 0.02,
    });
  });
  // pinned polaroid
  const rot = pos % 2 ? 2.5 : -3;
  sb.rect(1.3, 1.75, 3.6, 3.9, { fill: '#FFFFFF', rot, name: '!!Polaroid' });
  if (img) sb.image(img, 1.45, 1.9, 3.3, 2.95, false, '!!Pic', rot);
  sb.text(1.45, 4.95, 3.3, 0.35, [{ text: clip(`Fig. ${String(pos + 1).padStart(2, '0')} · ${stars(s.imageCaption || s.title)}`, 45), size: 8, color: '#555555', font: bf, italic: true }]);
  sb.rect(4.55, 1.6, 0.28, 0.28, { fill: '#D61F2C', geom: 'ellipse', name: '!!Pin' });

  const tx = 5.6;
  const tw = SW - panelR - tx - 0.5;
  sb.text(tx, 1.75, tw, 0.75, [{ text: clip(stars(s.title), 50).toUpperCase(), size: 26, color: hl, font: hf, bold: true }], { anchor: 'b', name: '!!Title' });
  if (s.subtitle) sb.text(tx, 2.5, tw, 0.45, [{ text: clip(s.subtitle, 70), size: 13, color: hl, font: hf, bold: true }]);
  sb.text(tx, 3.0, tw, 1.2, [{ text: clip(s.content || '', 230), size: 12, color: '#FFFFFF', font: bf }]);
  const ms = (s.metrics || []).slice(0, 3);
  if (ms.length) {
    ms.forEach((m, i) => {
      const w = tw / ms.length;
      sb.rect(tx + i * w, 4.4, w - 0.25, 0.015, { fill: '#FFFFFF', fillAlpha: 0.4 });
      sb.text(tx + i * w, 4.48, w - 0.25, 1.1, [
        { text: clip(m.value, 12), size: 26, color: '#FFFFFF', font: hf, bold: true, spaceAfter: 0 },
        { text: clip(m.label, 30), size: 9, color: '#FFFFFF', font: bf },
      ]);
    });
  } else if ((s.columns || []).length >= 2) {
    (s.columns || []).slice(0, 2).forEach((c, i) => {
      const w = tw / 2;
      sb.text(tx + i * w, 4.35, w - 0.2, 1.6, [
        { text: clip(c.heading, 24), size: 13, color: hl, font: hf, bold: true, spaceAfter: 4 },
        ...c.points.slice(0, 4).map((p) => ({ text: `• ${clip(p, 50)}`, size: 10, color: '#FFFFFF', font: bf, spaceAfter: 2 })),
      ], { fill: deep, inset: 0.12 });
    });
  } else {
    sb.text(
      tx,
      4.3,
      tw,
      1.9,
      (s.bulletPoints || []).slice(0, 4).map((b, i) => ({
        text: '',
        size: 11,
        color: '#FFFFFF',
        font: bf,
        spaceAfter: 5,
        runs: [{ text: `${b.tag || String(i + 1).padStart(2, '0')}   `, color: hl, bold: true }, { text: clip(b.title, 40), bold: true }, { text: b.desc ? ` — ${clip(b.desc, 80)}` : '' }],
      }))
    );
  }
}

// ---------------------------------------------------------------- Sources (APA) slide
// The list is rebuilt from the deck at export, so it matches the photos actually used.
function layoutReferences(sb: SlideBuilder, t: T, s: Slide, deck: PresentationDeck, style: string) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  const own = style === 'classic';
  const dark = own && t.isDark;
  const bg = own ? null : t.isDark ? '#F4F4F2' : t.bg;
  const ink = dark || !t.isDark ? t.textColor : '#1C1C1C';
  const muted = dark || !t.isDark ? t.muted : '#5C5C5C';
  if (bg) sb.rect(0, 0, SW, SH, { fill: bg });
  sb.rect(0, 0, 0.15, SH, { fill: t.accent });
  sb.text(1.0, 0.55, SW - 2, 0.35, [{ text: s.eyebrow || 'References', size: 11, color: t.accent, font: bf, bold: true, caps: true }]);
  sb.text(1.0, 0.9, SW - 2, 0.9, [{ text: stars(s.title) || 'Sources', size: 36, color: ink, font: hf, bold: true }]);
  const refs = buildReferences(deck.slides || [], deck.brand);
  const two = refs.length > 7;
  const size = refs.length > 14 ? 9 : refs.length > 9 ? 10.5 : 12;
  const para = (r: string): Para => ({
    text: r,
    size,
    color: ink,
    font: bf,
    hang: 0.3,
    spaceAfter: size * 0.6,
    runs: italicParts(r).map((p) => ({ text: p.text, italic: p.italic })),
  });
  const half = two ? Math.ceil(refs.length / 2) : refs.length;
  const colW = two ? (SW - 2.4) / 2 : SW - 2;
  sb.text(1.0, 2.0, colW, SH - 2.8, refs.slice(0, half).map(para));
  if (two) sb.text(1.0 + colW + 0.4, 2.0, colW, SH - 2.8, refs.slice(half).map(para));
  sb.text(1.0, SH - 0.55, SW - 2, 0.3, [{ text: 'APA 7th edition', size: 9, color: muted, font: bf }]);
}

// ---------------------------------------------------------------- Economics graph slide
// Curves, shaded areas and labels are real PowerPoint shapes, so the graph can be edited.
function layoutEconGraph(sb: SlideBuilder, t: T, s: Slide, style: string) {
  const hf = fontName(t.headingFont);
  const bf = fontName(t.bodyFont);
  const own = style === 'classic';
  const dark = own && t.isDark;
  const bg = own ? null : t.isDark ? '#F4F4F2' : t.bg;
  const ink = dark || !t.isDark ? t.textColor : '#1C1C1C';
  const muted = dark || !t.isDark ? t.muted : '#5C5C5C';
  if (bg) sb.rect(0, 0, SW, SH, { fill: bg });
  sb.rect(0, 0, 0.15, SH, { fill: t.accent });
  // Left: explanation
  const paras: Para[] = [];
  if (s.eyebrow) paras.push({ text: s.eyebrow, size: 10, color: t.accent, font: bf, bold: true, caps: true, spaceAfter: 6 });
  paras.push({ text: stars(s.title), size: s.title.length > 40 ? 24 : 28, color: ink, font: hf, bold: true, spaceAfter: 10 });
  if (s.content) paras.push({ text: s.content, size: 13, color: muted, font: bf, spaceAfter: 12 });
  (s.bulletPoints || []).slice(0, 3).forEach((b, i) => {
    paras.push({ text: `${i + 1}. ${b.title}`, size: 13, color: ink, font: bf, bold: true, spaceAfter: 2 });
    if (b.desc) paras.push({ text: b.desc, size: 11, color: muted, font: bf, spaceAfter: 8 });
  });
  sb.text(0.75, 0.6, 3.9, SH - 1.1, paras);

  // Right: white card with the graph
  const cx = 5.1,
    cy = 0.5,
    cw = SW - cx - 0.5,
    ch = SH - 1.0;
  sb.rect(cx, cy, cw, ch, { fill: '#FFFFFF', radius: 0.03, name: 'Graph card' });
  const graph = s.econGraph || guessEconGraph(`${s.title} ${s.content}`);
  const geo = econGeometry(graph);
  const notes = [graph.caption, ...geo.notes.map((n) => n.text)].filter(Boolean).join(' · ');
  const gw = cw - 0.4,
    gh = Math.min(ch - (notes ? 0.8 : 0.3), (gw * GRAPH.H) / GRAPH.W);
  const k = Math.min(gw / GRAPH.W, gh / GRAPH.H);
  const ox = cx + (cw - GRAPH.W * k) / 2,
    oy = cy + 0.15;
  const X = (x: number) => ox + gx(x) * k,
    Y = (y: number) => oy + gy(y) * k;
  const pt = (u: number) => u * k * 72; // svg units -> points
  const colors = { ink: '#1C1C1C', muted: '#8A8A8A', accent: graphAccent(t.accent) };
  const label = (x: number, y: number, text: string, size: number, col: string, align: 'l' | 'ctr' | 'r' = 'l', bold = true) => {
    const w = 2.2;
    const left = align === 'l' ? x : align === 'r' ? x - w : x - w / 2;
    sb.text(left, y - (pt(size) / 72) * 0.85, w, (pt(size) / 72) * 1.6, [{ text, size: pt(size), color: col, font: bf, bold, align }], { inset: 0 });
  };

  geo.areas.forEach((a) => {
    sb.path(a.pts.map((p) => [X(p[0]), Y(p[1])] as [number, number]), { fill: toneFill(a.tone, colors), fillAlpha: 0.22, closed: true, name: a.label });
    const c = centroid(a.pts);
    label(X(c[0]), Y(c[1]) + 0.04, a.label, 13, colors.ink, 'ctr');
  });
  // axes
  sb.path([[X(0), oy + (GRAPH.T - 6) * k], [X(0), Y(0)], [ox + (GRAPH.L + GRAPH.PW + 6) * k, Y(0)]], { line: colors.ink, lineW: 1.5, name: 'Axes' });
  label(ox + (GRAPH.L + GRAPH.PW) * k, Y(0) + 40 * k, geo.xLabel, 15, colors.ink, 'r');
  sb.text(ox + 4 * k, oy + GRAPH.T * k, 22 * k, GRAPH.PH * k * 0.9, [{ text: geo.yLabel, size: pt(15), color: colors.ink, font: bf, bold: true, align: 'r' }], { vert: true, inset: 0 });
  // guides + ticks
  geo.points.forEach((p) => {
    if (p.guides) sb.path([[X(0), Y(p.at[1])], [X(p.at[0]), Y(p.at[1])], [X(p.at[0]), Y(0)]], { line: colors.muted, lineW: 0.8, dash: true });
    if (p.xTick) label(X(p.at[0]), Y(0) + 18 * k, p.xTick, 13, colors.ink, 'ctr', false);
    if (p.yTick) label(X(0) - 8 * k, Y(p.at[1]) + 4 * k, p.yTick, 13, colors.ink, 'r', false);
  });
  // curves
  const spots = curveLabelSpots(geo);
  geo.curves.forEach((c, i) => {
    const col = roleColor(c.role, colors);
    sb.path(c.pts.map((p) => [X(p[0]), Y(p[1])] as [number, number]), { line: col, lineW: 2.4, dash: c.dashed, name: c.label });
    label(X(spots[i].x), Y(spots[i].y) + 5 * k, c.label, 14, col, spots[i].right ? 'r' : 'l');
  });
  geo.brackets.forEach((b) => {
    const y = Y(b.y);
    sb.path([[X(b.x1), y - 6 * k], [X(b.x1), y + 6 * k]], { line: colors.ink, lineW: 1.2 });
    sb.path([[X(b.x1), y], [X(b.x2), y]], { line: colors.ink, lineW: 1.2 });
    sb.path([[X(b.x2), y - 6 * k], [X(b.x2), y + 6 * k]], { line: colors.ink, lineW: 1.2 });
    label((X(b.x1) + X(b.x2)) / 2, y + 20 * k, b.label, 14, '#DC2626', 'ctr');
  });
  geo.arrows.forEach((a) => sb.path([[X(a.from[0]), Y(a.from[1])], [X(a.to[0]), Y(a.to[1])]], { line: colors.ink, lineW: 1.6, arrow: true, name: 'Shift' }));
  geo.points.forEach((p) => {
    const r = 5.5 * k;
    sb.rect(X(p.at[0]) - r, Y(p.at[1]) - r, r * 2, r * 2, { fill: colors.ink, geom: 'ellipse' });
    if (p.label) label(X(p.at[0]) + (p.labelLeft ? -9 : 9) * k, Y(p.at[1]) - 9 * k, p.label, 13, colors.ink, p.labelLeft ? 'r' : 'l');
  });
  if (notes) sb.text(cx + 0.3, cy + ch - 0.62, cw - 0.6, 0.5, [{ text: notes, size: 11, color: '#4A4A4A', font: bf, align: 'ctr' }], { anchor: 'ctr' });
}

function buildSlide(no: number, s: Slide, t: T, img: SlideImage | null, style: string = 'classic', total = 1, deck?: PresentationDeck, logo: SlideImage | null = null) {
  const sb = new SlideBuilder(no);
  if (s.layout === 'econ-graph') {
    layoutEconGraph(sb, t, s, style);
    return sb;
  }
  if (s.layout === 'references' && deck) {
    layoutReferences(sb, t, s, deck, style);
    return sb;
  }
  if (style === 'morph' && deck) {
    layoutMorph(sb, t, s, img, no - 1, deck, logo);
    return sb;
  }
  if (style === 'cinematic' || style === 'showcase') {
    if (style === 'cinematic') layoutCinematic(sb, t, s, img, no - 1);
    else layoutShowcase(sb, t, s, img, no - 1, total);
    return sb;
  }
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
    case 'comparison':
      layoutComparison(sb, t, s);
      break;
    case 'grid-cards':
      layoutGrid(sb, t, s);
      break;
    case 'big-statement':
      layoutStatement(sb, t, s);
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

export async function buildPptx(deck: PresentationDeck, theme: ThemeConfig, images: (SlideImage | null)[], logo: SlideImage | null = null): Promise<Buffer> {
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
    const style = deck.style || 'classic';
    const sb = buildSlide(no, s, t, s.visualMode === '3d-model' ? null : images[i] || null, style, slides.length, deck, logo);
    // Group mode: a coloured tab on the right edge with the presenter's name
    if (s.presenter) {
      const members = presenterList(slides, deck.presenters);
      const col = presenterColor(s.presenter, members);
      sb.rect(SW - 0.32, SH / 2 - 1.1, 0.4, 2.2, { fill: col, radius: 0.3, name: `Presenter: ${s.presenter}` });
      sb.text(SW - 0.32, SH / 2 - 1.1, 0.32, 2.2, [{ text: s.presenter, size: 10, color: '#FFFFFF', font: fontName(t.bodyFont), bold: true, align: 'ctr' }], { vert: true, anchor: 'ctr', inset: 0.02 });
    }
    // Styled decks get Morph between slides (not on the first slide)
    const transition = style !== 'classic' && no > 1 ? MORPH_TRANSITION : '';
    files.push({ name: `ppt/slides/slide${no}.xml`, data: sb.xml(style === 'cinematic' ? '<a:solidFill><a:srgbClr val="000000"/></a:solidFill>' : style === 'morph' ? `<a:solidFill>${color(t.isDark ? '#F3F5F8' : t.bg)}</a:solidFill>` : bgXml, transition) });
    files.push({
      name: `ppt/slides/_rels/slide${no}.xml.rels`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${sb.rels.join('')}<Relationship Id="rId${sb.rels.length + 2}" Type="${REL}/notesSlide" Target="../notesSlides/notesSlide${no}.xml"/></Relationships>`,
    });
    sb.media.forEach((m) => files.push({ name: `ppt/media/${m.name}`, data: m.data }));
    // Group mode: start each slide's notes with who presents it
    files.push({ name: `ppt/notesSlides/notesSlide${no}.xml`, data: notesXml(`${s.presenter ? `[${s.presenter}] ` : ''}${s.speakerNotes || ''}`) });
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
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${title}</dc:title><dc:creator>KayPoint</dc:creator><cp:lastModifiedBy>KayPoint</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`,
    },
    {
      name: 'docProps/app.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>KayPoint</Application><Slides>${slides.length}</Slides><Notes>${slides.length}</Notes><PresentationFormat>Widescreen</PresentationFormat></Properties>`,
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
