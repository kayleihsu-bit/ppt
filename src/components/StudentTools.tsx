// Student tools on the prompt screen: rubric, talk length and group members.
import React, { useState } from 'react';
import { ClipboardCheck, Timer, Users, ChevronDown } from 'lucide-react';

export interface StudentToolsValue {
  rubric: string;
  talkMinutes: string; // kept as text so the box can be empty
  groupMembers: string;
}

export const EMPTY_TOOLS: StudentToolsValue = { rubric: '', talkMinutes: '', groupMembers: '' };

/** Turn the panel's values into the extra fields sent with the generate request. */
export function toolsPayload(v: StudentToolsValue) {
  const minutes = parseFloat(v.talkMinutes);
  const members = v.groupMembers.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  return {
    ...(v.rubric.trim() ? { rubric: v.rubric.trim() } : {}),
    ...(Number.isFinite(minutes) && minutes > 0 ? { talkMinutes: minutes } : {}),
    ...(members.length ? { groupMembers: members } : {}),
  };
}

interface Props {
  value: StudentToolsValue;
  onChange: (v: StudentToolsValue) => void;
  disabled?: boolean;
}

export const StudentTools: React.FC<Props> = ({ value, onChange, disabled }) => {
  const active = [value.rubric.trim(), value.talkMinutes.trim(), value.groupMembers.trim()].filter(Boolean).length;
  const [open, setOpen] = useState(active > 0);
  const set = (patch: Partial<StudentToolsValue>) => onChange({ ...value, ...patch });
  const box = 'w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 disabled:opacity-60';
  const label = 'flex items-center gap-1.5 text-[11px] font-semibold text-stone-700';

  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50/70">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-2.5 text-left">
        <span className="text-xs font-semibold text-stone-800">
          🎓 Student tools{' '}
          <span className="font-normal text-stone-500">— rubric, talk length, group{active ? ` · ${active} on` : ''}</span>
        </span>
        <ChevronDown className={`w-4 h-4 text-stone-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4">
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
