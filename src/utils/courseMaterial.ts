// Course material: read the student's files IN THE BROWSER, strip personal info, and
// hand back only text (or, for PDFs, the file itself) for this one generation.
// Nothing here is saved: no localStorage, no deck, no version history.

export interface MaterialFile {
  name: string;
  kind: 'text' | 'pdf';
  text?: string; // extracted + scrubbed text (pptx, docx, txt, md)
  data?: string; // base64 (pdf only — read by Gemini, scrubbed there)
  chars: number;
  removed: RedactionCount;
}

export interface RedactionCount {
  emails: number;
  phones: number;
  ids: number;
}

export const MATERIAL_ACCEPT = '.pptx,.docx,.pdf,.txt,.md';
const MAX_TEXT_PER_FILE = 40_000;
const MAX_PDF_BYTES = 8 * 1024 * 1024;

// ---------------------------------------------------------------- personal info scrubbing
/** Removes emails, phone numbers and ID numbers (e.g. BCIT A00123456) before anything is sent. */
export function scrubPersonalInfo(input: string): { text: string; removed: RedactionCount } {
  const removed: RedactionCount = { emails: 0, phones: 0, ids: 0 };
  let text = input.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, () => (removed.emails++, '[email removed]'));
  text = text.replace(/\b[Aa]0\d{6,8}\b/g, () => (removed.ids++, '[ID removed]')); // BCIT student numbers
  text = text.replace(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, () => (removed.phones++, '[phone removed]'));
  text = text.replace(/\b\d{8,}\b/g, () => (removed.ids++, '[number removed]')); // long ID-like numbers
  return { text, removed };
}

// ---------------------------------------------------------------- minimal zip reader (pptx/docx are zip files)
async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZip(buf: ArrayBuffer, wanted: (name: string) => boolean): Promise<Map<string, string>> {
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  // End of central directory record (search backwards for its signature)
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Not a valid Office file');
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const out = new Map<string, string>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!wanted(name)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const raw = bytes.subarray(start, start + size);
    const data = method === 0 ? raw : method === 8 ? await inflateRaw(raw) : null;
    if (data) out.set(name, dec.decode(data));
  }
  return out;
}

/** Text of each <a:p>/<w:p> paragraph, joined by newlines. */
function paragraphs(xml: string, para: string, run: string): string {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const ps = Array.from(doc.getElementsByTagName(para));
  return ps
    .map((p) => Array.from(p.getElementsByTagName(run)).map((t) => t.textContent || '').join(''))
    .filter((t) => t.trim())
    .join('\n');
}

async function pptxText(buf: ArrayBuffer): Promise<string> {
  const files = await readZip(buf, (n) => /^ppt\/(slides|notesSlides)\/(slide|notesSlide)\d+\.xml$/.test(n));
  const num = (n: string) => +(n.match(/(\d+)\.xml$/) || [])[1];
  const slides = [...files.keys()].filter((n) => n.startsWith('ppt/slides/')).sort((a, b) => num(a) - num(b));
  return slides
    .map((n) => {
      const body = paragraphs(files.get(n)!, 'a:p', 'a:t');
      const notesXml = files.get(`ppt/notesSlides/notesSlide${num(n)}.xml`);
      const notes = notesXml ? paragraphs(notesXml, 'a:p', 'a:t').replace(/^\d+$/gm, '').trim() : '';
      return `--- Slide ${num(n)} ---\n${body}${notes ? `\n(Notes) ${notes}` : ''}`;
    })
    .join('\n\n');
}

async function docxText(buf: ArrayBuffer): Promise<string> {
  const files = await readZip(buf, (n) => n === 'word/document.xml');
  const xml = files.get('word/document.xml');
  return xml ? paragraphs(xml, 'w:p', 'w:t') : '';
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Read one file in the browser. Throws a friendly message for unsupported or oversized files. */
export async function readMaterial(file: File): Promise<MaterialFile> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') {
    if (file.size > MAX_PDF_BYTES) throw new Error(`${file.name} is over 8 MB. Try exporting fewer pages.`);
    const buf = await file.arrayBuffer();
    return { name: file.name, kind: 'pdf', data: toBase64(buf), chars: 0, removed: { emails: 0, phones: 0, ids: 0 } };
  }
  let raw = '';
  if (ext === 'pptx') raw = await pptxText(await file.arrayBuffer());
  else if (ext === 'docx') raw = await docxText(await file.arrayBuffer());
  else if (ext === 'txt' || ext === 'md') raw = await file.text();
  else throw new Error(`${file.name}: use PowerPoint (.pptx), Word (.docx), PDF or text files.`);
  if (!raw.trim()) throw new Error(`Couldn't find any text in ${file.name}.`);
  const { text, removed } = scrubPersonalInfo(raw.slice(0, MAX_TEXT_PER_FILE));
  return { name: file.name, kind: 'text', text, chars: text.length, removed };
}

// ---------------------------------------------------------------- Remove · Replace · Reduce
// Remove happens when the file is read (above). Replace and Reduce run right before sending,
// so they follow the latest prompt and "names to hide" list.

const HONORIFIC = /\b(?:Dr|Prof|Professor|Mr|Mrs|Ms|Mx)\.?[ \t]+([A-Z][a-z'’-]+(?:[ \t]+[A-Z][a-z'’-]+){0,2})/g;
const LABELLED =
  /\b(?:Instructor|Professor|Teacher|Lecturer|Facilitator|Student|Students|Name|Prepared by|Presented by|Submitted by|Written by|Author|Authors|TA|Team members?|Group members?|Contact)[ \t]*[:\-–][ \t]*([A-Z][a-z'’-]+(?:[ \t]+[A-Z][a-z'’-]+){0,2}(?:[ \t]*(?:,|&|and)[ \t]*[A-Z][a-z'’-]+(?:[ \t]+[A-Z][a-z'’-]+){0,2})*)/g;

/** Names written after "Instructor:", "Prepared by", "Dr." and similar labels. */
export function detectNames(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(HONORIFIC)) found.add(m[1].trim());
  for (const m of text.matchAll(LABELLED)) m[1].split(/\s*(?:,|&|\band\b)\s*/).forEach((n) => n.trim() && found.add(n.trim()));
  return [...found].filter((n) => n.length > 2);
}

const COMPANY = /\b(inc|ltd|llc|corp|corporation|co|company|group|limited)\.?$/i;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Swap each name for a consistent placeholder: Person A, Person B… / Company A… */
export function replaceNames(text: string, names: string[]): { text: string; replaced: string[] } {
  let people = 0;
  let companies = 0;
  const replaced: string[] = [];
  // Longest first, so "Jane Smith" is replaced before "Jane"
  for (const name of [...new Set(names.map((n) => n.trim()).filter((n) => n.length > 1))].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(?<![\\w])${escapeRe(name)}(?![\\w])`, 'gi');
    if (!re.test(text)) continue;
    const label = COMPANY.test(name) ? `Company ${String.fromCharCode(65 + companies++)}` : `Person ${String.fromCharCode(65 + people++)}`;
    text = text.replace(re, label);
    replaced.push(name);
  }
  return { text, replaced };
}

const META = new Set(
  'make create build write slide slides deck presentation powerpoint ppt about using use based from these this that with into lecture lectures course material materials notes chapter week class please want need give minutes minute talk group include includes including help using topic topics summary summarize explain'.split(
    ' '
  )
);
const COMMON = new Set('the and for are was were with that this from your have has had will would should could them they their there what which when where while who how why than then also into over under more most very just some such only other each about after before'.split(' '));
const stemWord = (w: string) => w.replace(/(ing|ed|es|s)$/, '').slice(0, 7);

/** Words from the prompt that say what the deck is about. */
export function topicWords(prompt: string): string[] {
  return [
    ...new Set(
      prompt
        .toLowerCase()
        .replace(/[^a-z0-9 ]+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3 && !META.has(w) && !COMMON.has(w) && !/^\d+$/.test(w))
        .map(stemWord)
    ),
  ];
}

/** Keep only the slides/paragraphs that match the topic (in their original order). */
export function reduceToTopic(text: string, words: string[], maxChars = 14_000): { text: string; kept: number; total: number } {
  const parts = /^--- Slide \d+ ---/m.test(text) ? text.split(/\n\n(?=--- Slide \d+ ---)/) : text.split(/\n\s*\n|\n(?=[A-Z0-9#•\-])/).filter((p) => p.trim());
  if (!words.length || parts.length < 3) return { text, kept: parts.length, total: parts.length };
  const scores = parts.map((p) => {
    const ws = new Set(p.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).map(stemWord));
    return words.filter((w) => ws.has(w)).length;
  });
  if (!scores.some((s) => s > 0)) return { text, kept: parts.length, total: parts.length }; // nothing matched: keep it all
  const order = parts.map((_, i) => i).filter((i) => scores[i] > 0).sort((a, b) => scores[b] - scores[a]);
  const keep = new Set<number>();
  let size = 0;
  for (const i of order) {
    if (size + parts[i].length > maxChars && keep.size) break;
    keep.add(i);
    size += parts[i].length;
  }
  return { text: parts.filter((_, i) => keep.has(i)).join('\n\n'), kept: keep.size, total: parts.length };
}

export interface PreparedMaterial {
  files: { name: string; kind: 'text' | 'pdf'; text?: string; data?: string }[];
  removed: number;
  replacedNames: string[];
  kept: number;
  total: number;
}

/** Apply Replace and Reduce to the files, right before they're sent. */
export function prepareMaterial(materials: MaterialFile[], opts: { hide: string; prompt: string; reduce: boolean }): PreparedMaterial {
  const extra = opts.hide.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean);
  const words = topicWords(opts.prompt);
  const replacedNames = new Set<string>();
  let kept = 0;
  let total = 0;
  const removed = materials.reduce((n, m) => n + m.removed.emails + m.removed.phones + m.removed.ids, 0);
  const files = materials.map((m) => {
    if (m.kind === 'pdf' || !m.text) return { name: m.name, kind: m.kind, data: m.data };
    const r = replaceNames(m.text, [...extra, ...detectNames(m.text)]);
    r.replaced.forEach((n) => replacedNames.add(n));
    const d = opts.reduce ? reduceToTopic(r.text, words) : { text: r.text, kept: 1, total: 1 };
    kept += d.kept;
    total += d.total;
    return { name: m.name, kind: m.kind, text: d.text };
  });
  return { files, removed, replacedNames: [...replacedNames], kept, total };
}

/** Read a rubric / assignment file (Word or text) into plain text, in the browser. */
export async function readRubricFile(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  let text = '';
  if (ext === 'docx') text = await docxText(await file.arrayBuffer());
  else if (ext === 'txt' || ext === 'md') text = await file.text();
  else throw new Error('Upload the rubric as a Word (.docx) or text file, or paste it in.');
  if (!text.trim()) throw new Error(`Couldn't find any text in ${file.name}.`);
  return scrubPersonalInfo(text.slice(0, 12000)).text;
}
