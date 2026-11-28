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
