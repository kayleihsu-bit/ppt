// Student tools on the prompt screen: course material, rubric, talk length and group members.
import React, { useState } from 'react';
import { ClipboardCheck, Timer, Users, ChevronDown, BookOpen, Lock, X } from 'lucide-react';
import { readMaterial, MATERIAL_ACCEPT, type MaterialFile } from '../utils/courseMaterial';

export interface StudentToolsValue {
  rubric: string;
  talkMinutes: string; // kept as text so the box can be empty
  groupMembers: string;
}

export const EMPTY_TOOLS: StudentToolsValue = { rubric: '', talkMinutes: '', groupMembers: '' };

/** Turn the panel's values into the extra fields sent with the generate request. */
export function toolsPayload(v: StudentToolsValue, materials: MaterialFile[] = []) {
  const minutes = parseFloat(v.talkMinutes);
  const members = v.groupMembers.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  return {
    ...(v.rubric.trim() ? { rubric: v.rubric.trim() } : {}),
    ...(Number.isFinite(minutes) && minutes > 0 ? { talkMinutes: minutes } : {}),
    ...(members.length ? { groupMembers: members } : {}),
    // Course files go with this one request only (see server.ts) — they're never saved
    ...(materials.length ? { courseMaterial: materials.map(({ name, kind, text, data }) => ({ name, kind, text, data })) } : {}),
  };
}

interface Props {
  value: StudentToolsValue;
  onChange: (v: StudentToolsValue) => void;
  disabled?: boolean;
  materials: MaterialFile[];
  onMaterialsChange: (m: MaterialFile[]) => void;
}

export const StudentTools: React.FC<Props> = ({ value, onChange, disabled, materials, onMaterialsChange }) => {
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
  const removedTotal = materials.reduce((n, m) => n + m.removed.emails + m.removed.phones + m.removed.ids, 0);
  const [open, setOpen] = useState(active > 0);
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
                {removedTotal > 0 && <span className="text-[11px] text-emerald-700">✓ {removedTotal} piece{removedTotal > 1 ? 's' : ''} of personal info removed</span>}
              </div>
            )}
            <div className="flex gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[10.5px] leading-snug text-emerald-900">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <div>
                <b>Privacy:</b> files are read on your device, and emails, phone numbers and student/ID numbers are removed from PowerPoint, Word and text files before anything is sent. KayPoint uses them only to write this deck — they're <b>never saved</b> and are cleared as soon as the deck is made.{' '}
                <span className="text-emerald-800/80">
                  Heads up: on the free Gemini plan, Google may review what's sent to improve its AI, so don't upload exams, grades or other students' work. PDFs are sent as they are (the AI is told to skip personal info).
                </span>
              </div>
            </div>
          </div>

          {/* Rubric */}
          <div className="space-y-1.5">
            <div className={label}>
              <ClipboardCheck className="w-3.5 h-3.5 text-amber-600" /> Assignment rubric or instructions
            </div>
            <textarea
              rows={3}
              disabled={disabled}
              value={value.rubric}
              onChange={(e) => set({ rubric: e.target.value })}
              placeholder="Paste the marking rubric or assignment instructions. Every criterion gets a slide, and you'll see a checklist of what's covered."
              className={`${box} resize-y`}
            />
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
              <div className="text-[10px] text-stone-500">Splits the slides between you, with each person's name and their own speaker notes.</div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};
