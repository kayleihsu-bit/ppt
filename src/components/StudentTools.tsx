// Student tools on the prompt screen: course material, rubric, talk length and group members.
import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Timer, Users, ChevronDown, BookOpen, Lock, X, Eye } from 'lucide-react';
import { readMaterial, prepareMaterial, readRubricFile, MATERIAL_ACCEPT, type MaterialFile } from '../utils/courseMaterial';
import { rubricMinutes, PRESENTER_COLORS } from '../utils/group';

export interface StudentToolsValue {
  rubric: string;
  talkMinutes: string; // kept as text so the box can be empty
  groupMembers: string;
  /** Extra names/companies to swap for placeholders in course material */
  hideNames: string;
  /** Only send the parts of the course files that match the topic */
  reduce: boolean;
  /** Add an APA Sources slide at the end */
  sourcesSlide: boolean;
}

export const EMPTY_TOOLS: StudentToolsValue = { rubric: '', talkMinutes: '', groupMembers: '', hideNames: '', reduce: true, sourcesSlide: true };

/** Turn the panel's values into the extra fields sent with the generate request. */
export function toolsPayload(v: StudentToolsValue, materials: MaterialFile[] = [], prompt = '') {
  const minutes = parseFloat(v.talkMinutes);
  const members = v.groupMembers.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  return {
    ...(v.rubric.trim() ? { rubric: v.rubric.trim() } : {}),
    ...(Number.isFinite(minutes) && minutes > 0 ? { talkMinutes: minutes } : {}),
    ...(members.length ? { groupMembers: members } : {}),
    // Course files go with this one request only (see server.ts) — they're never saved
    // Remove (done on upload) → Replace names → Reduce to the topic, all on this device
    ...(materials.length ? { courseMaterial: prepareMaterial(materials, { hide: v.hideNames, prompt, reduce: v.reduce }).files } : {}),
    sourcesSlide: v.sourcesSlide,
  };
}

interface Props {
  value: StudentToolsValue;
  onChange: (v: StudentToolsValue) => void;
  disabled?: boolean;
  materials: MaterialFile[];
  onMaterialsChange: (m: MaterialFile[]) => void;
  /** The prompt, so "Reduce" can show which parts match */
  prompt?: string;
}

export const StudentTools: React.FC<Props> = ({ value, onChange, disabled, materials, onMaterialsChange, prompt = '' }) => {
  const active = [materials.length, value.rubric.trim(), value.talkMinutes.trim(), value.groupMembers.trim()].filter(Boolean).length;
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState('');
  const addFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    setReading(true);
    setFileError('');
    const next = [...materials];
    for (const f of Array.from(list).slice(0, 5 - materials.length)) {
      try {
        next.push(await readMaterial(f)); // read on this device; personal info removed here
      } catch (e: any) {
        setFileError(e?.message || `Couldn't read ${f.name}`);
      }
    }
    onMaterialsChange(next);
    setReading(false);
  };
  // Live preview of exactly what will leave this device
  const prepared = useMemo(
    () => (materials.length ? prepareMaterial(materials, { hide: value.hideNames, prompt, reduce: value.reduce }) : null),
    [materials, value.hideNames, value.reduce, prompt]
  );
  const removedTotal = prepared?.removed || 0;
  const hasText = materials.some((m) => m.kind === 'text');
  const hasPdf = materials.some((m) => m.kind === 'pdf');
  const [open, setOpen] = useState(active > 0);
  const [peek, setPeek] = useState(false);
  const [rubricNote, setRubricNote] = useState('');
  // The rubric says how long the talk is → fill in the talk length (if the student hasn't)
  const detected = useMemo(() => rubricMinutes(value.rubric), [value.rubric]);
  useEffect(() => {
    if (detected && !value.talkMinutes.trim()) set({ talkMinutes: String(detected.minutes) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detected?.minutes]);
  const members = value.groupMembers.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  const minutes = parseFloat(value.talkMinutes);
  const loadRubric = async (f?: File | null) => {
    if (!f) return;
    try {
      const text = await readRubricFile(f);
      set({ rubric: text });
      setRubricNote(`✓ Read ${f.name} on your device`);
    } catch (e: any) {
      setRubricNote(e?.message || `Couldn't read ${f.name}`);
    }
  };
  const set = (patch: Partial<StudentToolsValue>) => onChange({ ...value, ...patch });
  const box = 'w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 disabled:opacity-60';
  const label = 'flex items-center gap-1.5 text-[11px] font-semibold text-stone-700';

  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50/70">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-2.5 text-left">
        <span className="text-xs font-semibold text-stone-800">
          🎓 Student tools{' '}
          <span className="font-normal text-stone-500">— course material, rubric, talk length, group{active ? ` · ${active} on` : ''}</span>
        </span>
        <ChevronDown className={`w-4 h-4 text-stone-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4">
          {/* Course material */}
          <div className="space-y-1.5">
            <div className={label}>
              <BookOpen className="w-3.5 h-3.5 text-amber-600" /> Use my course material <span className="font-normal text-stone-500">(lecture slides, readings, notes — up to 5)</span>
            </div>
            <label className={`flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-white px-3 py-3 text-xs text-stone-600 ${disabled || materials.length >= 5 ? 'opacity-60' : 'cursor-pointer hover:border-amber-400'}`}>
              <input
                type="file"
                multiple
                accept={MATERIAL_ACCEPT}
                disabled={disabled || reading || materials.length >= 5}
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              {reading ? 'Reading on your device…' : 'Add PowerPoint, Word, PDF or text files'}
            </label>
            {fileError && <div className="text-[11px] text-red-600">{fileError}</div>}
            {materials.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {materials.map((m, i) => (
                  <span key={i} className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] text-amber-900">
                    {m.name}
                    <button type="button" disabled={disabled} onClick={() => onMaterialsChange(materials.filter((_, k) => k !== i))} className="hover:text-red-600" title="Remove">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Remove · Replace · Reduce */}
            {hasText && prepared && (
              <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2.5">
                <div className="grid sm:grid-cols-3 gap-2 text-[10.5px] leading-snug">
                  <div className="rounded-lg bg-stone-50 px-2.5 py-2">
                    <b className="block text-stone-800">1 · Remove</b>
                    <span className="text-emerald-700">
                      {removedTotal ? `✓ ${removedTotal} email${removedTotal > 1 ? 's' : ''}, phone or ID number${removedTotal > 1 ? 's' : ''} taken out` : '✓ No emails, phones or ID numbers found'}
                    </span>
                  </div>
                  <div className="rounded-lg bg-stone-50 px-2.5 py-2">
                    <b className="block text-stone-800">2 · Replace</b>
                    <span className="text-emerald-700">
                      {prepared.replacedNames.length ? `✓ ${prepared.replacedNames.length} name${prepared.replacedNames.length > 1 ? 's' : ''} → Person A, B…` : 'No names found to swap'}
                    </span>
                  </div>
                  <div className="rounded-lg bg-stone-50 px-2.5 py-2">
                    <b className="block text-stone-800">3 · Reduce</b>
                    <span className={value.reduce ? 'text-emerald-700' : 'text-stone-500'}>
                      {!value.reduce
                        ? 'Off: sending everything'
                        : prepared.kept < prepared.total
                          ? `✓ Sending ${prepared.kept} of ${prepared.total} parts that match your topic`
                          : prompt.trim()
                            ? 'All parts match your topic'
                            : 'Type your topic to trim the rest'}
                    </span>
                  </div>
                </div>
                <input
                  type="text"
                  disabled={disabled}
                  value={value.hideNames}
                  onChange={(e) => set({ hideNames: e.target.value })}
                  placeholder="Other names to hide, e.g. your instructor, a client, a company (comma separated)"
                  className={box}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-[11px] text-stone-700 cursor-pointer">
                    <input type="checkbox" disabled={disabled} checked={value.reduce} onChange={(e) => set({ reduce: e.target.checked })} className="accent-amber-600" />
                    Only send the parts that match my topic
                  </label>
                  <button type="button" onClick={() => setPeek(!peek)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:text-amber-900">
                    <Eye className="w-3.5 h-3.5" /> {peek ? 'Hide' : 'See exactly what will be sent'}
                  </button>
                </div>
                {peek && (
                  <div className="max-h-56 overflow-y-auto rounded-lg bg-stone-900 text-stone-100 p-3 text-[10.5px] leading-relaxed font-mono whitespace-pre-wrap">
                    {prepared.files.map((f, i) => (
                      <div key={i} className="mb-3">
                        <div className="text-amber-300">▸ {f.name}</div>
                        {f.kind === 'pdf' ? '(PDF — sent as the original file)' : f.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[10.5px] leading-snug text-emerald-900">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <div>
                <b>Privacy:</b> PowerPoint, Word and text files are read on your device: contact details and ID numbers are <b>removed</b>, names are <b>replaced</b> with placeholders, and only the parts you need are sent (<b>reduce</b>). KayPoint uses them only to write this deck — they're <b>never saved</b> and are cleared as soon as the deck is made.{' '}
                <span className="text-emerald-800/80">
                  Heads up: on the free Gemini plan, Google may review what's sent to improve its AI, so don't upload exams, grades or other students' work. PDFs are sent as they are (the AI is told to skip personal info){hasPdf ? ' — for full protection, upload the PowerPoint or Word version instead' : ''}.
                </span>
              </div>
            </div>
          </div>

          {/* Rubric */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className={label}>
                <ClipboardCheck className="w-3.5 h-3.5 text-amber-600" /> Assignment rubric or instructions
              </div>
              <label className={`text-[11px] font-semibold text-amber-700 ${disabled ? 'opacity-60' : 'cursor-pointer hover:text-amber-900'}`}>
                Upload rubric (.docx)
                <input type="file" accept=".docx,.txt,.md" disabled={disabled} className="hidden" onChange={(e) => { loadRubric(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            </div>
            <textarea
              rows={3}
              disabled={disabled}
              value={value.rubric}
              onChange={(e) => set({ rubric: e.target.value })}
              placeholder="Paste the marking rubric or assignment instructions. Every criterion gets a slide, and you'll see a checklist of what's covered."
              className={`${box} resize-y`}
            />
            {(rubricNote || detected) && (
              <div className="text-[10.5px] text-emerald-700">
                {rubricNote}
                {rubricNote && detected ? ' · ' : ''}
                {detected ? `Rubric asks for ${detected.label} → aiming for ${detected.minutes} min` : ''}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {/* Talk length */}
            <div className="space-y-1.5">
              <div className={label}>
                <Timer className="w-3.5 h-3.5 text-amber-600" /> Talk length (minutes)
              </div>
              <input
                type="number"
                min={1}
                max={90}
                step={0.5}
                disabled={disabled}
                value={value.talkMinutes}
                onChange={(e) => set({ talkMinutes: e.target.value })}
                placeholder="e.g. 8"
                className={box}
              />
              <div className="text-[10px] text-stone-500">Sets the slide count and speaker notes, and adds a practice timer to Present mode.</div>
            </div>

            {/* Group */}
            <div className="space-y-1.5">
              <div className={label}>
                <Users className="w-3.5 h-3.5 text-amber-600" /> Group members
              </div>
              <input
                type="text"
                disabled={disabled}
                value={value.groupMembers}
                onChange={(e) => set({ groupMembers: e.target.value })}
                placeholder="e.g. Kaylei, Alex, Sam"
                className={box}
              />
              <div className="text-[10px] text-stone-500">Splits the slides evenly in speaking order, each person in one block with their own colour, notes and a hand-off line.</div>
              {members.length > 1 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {members.slice(0, 8).map((m, i) => (
                    <span key={i} className="inline-flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: PRESENTER_COLORS[i % PRESENTER_COLORS.length] }}>
                      <span className="w-2 h-2 rounded-full" style={{ background: PRESENTER_COLORS[i % PRESENTER_COLORS.length] }} />
                      {m}
                      {minutes > 0 ? <span className="font-normal text-stone-500">~{(minutes / members.length).toFixed(1)} min</span> : null}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sources slide */}
          <label className="flex items-start gap-2 text-[11px] text-stone-700 cursor-pointer">
            <input type="checkbox" disabled={disabled} checked={value.sourcesSlide} onChange={(e) => set({ sourcesSlide: e.target.checked })} className="accent-amber-600 mt-0.5" />
            <span>
              <b>Add a Sources slide</b> <span className="text-stone-500">— APA references for every photo, logo and course file used, plus the AI tool. Updates by itself when you change a photo.</span>
            </span>
          </label>
        </div>
      )}
    </div>
  );
};
