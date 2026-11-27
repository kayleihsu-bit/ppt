// Student tools on the prompt screen: rubric, talk length, group members and "My cover" details.
import React, { useState } from 'react';
import { ClipboardCheck, Timer, Users, IdCard, ChevronDown } from 'lucide-react';
import type { CoverProfile } from '../types/presentation';

export interface StudentToolsValue {
  rubric: string;
  talkMinutes: string; // kept as text so the box can be empty
  groupMembers: string;
  useProfile: boolean;
}

export const EMPTY_TOOLS: StudentToolsValue = { rubric: '', talkMinutes: '', groupMembers: '', useProfile: true };

const PROFILE_KEY = 'vividdeck_cover_profile';
export function loadProfile(): CoverProfile {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
    return { name: p.name || '', course: p.course || '', instructor: p.instructor || '', school: p.school || '' };
  } catch {
    return { name: '', course: '', instructor: '', school: '' };
  }
}
function saveProfile(p: CoverProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable */
  }
}

/** Turn the panel's values into the extra fields sent with the generate request. */
export function toolsPayload(v: StudentToolsValue, profile: CoverProfile) {
  const minutes = parseFloat(v.talkMinutes);
  const members = v.groupMembers.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  const hasProfile = Object.values(profile).some((x) => x.trim());
  return {
    ...(v.rubric.trim() ? { rubric: v.rubric.trim() } : {}),
    ...(Number.isFinite(minutes) && minutes > 0 ? { talkMinutes: minutes } : {}),
    ...(members.length ? { groupMembers: members } : {}),
    ...(v.useProfile && hasProfile ? { coverProfile: profile } : {}),
    today: new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }),
  };
}

interface Props {
  value: StudentToolsValue;
  onChange: (v: StudentToolsValue) => void;
  profile: CoverProfile;
  onProfileChange: (p: CoverProfile) => void;
  disabled?: boolean;
}

export const StudentTools: React.FC<Props> = ({ value, onChange, profile, onProfileChange, disabled }) => {
  const active = [value.rubric.trim(), value.talkMinutes.trim(), value.groupMembers.trim(), value.useProfile && profile.name.trim()].filter(Boolean).length;
  const [open, setOpen] = useState(active > 0);
  const set = (patch: Partial<StudentToolsValue>) => onChange({ ...value, ...patch });
  const setProfile = (patch: Partial<CoverProfile>) => {
    const next = { ...profile, ...patch };
    onProfileChange(next);
    saveProfile(next);
  };
  const box = 'w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 disabled:opacity-60';
  const label = 'flex items-center gap-1.5 text-[11px] font-semibold text-stone-700';

  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50/70">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-2.5 text-left">
        <span className="text-xs font-semibold text-stone-800">
          🎓 Student tools{' '}
          <span className="font-normal text-stone-500">— rubric, talk length, group, my cover{active ? ` · ${active} on` : ''}</span>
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

          {/* My cover */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className={label}>
                <IdCard className="w-3.5 h-3.5 text-amber-600" /> My cover details <span className="font-normal text-stone-500">(saved for next time)</span>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-stone-600 cursor-pointer">
                <input type="checkbox" checked={value.useProfile} disabled={disabled} onChange={(e) => set({ useProfile: e.target.checked })} className="accent-amber-600" />
                Add to cover
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input className={box} disabled={disabled} value={profile.name} onChange={(e) => setProfile({ name: e.target.value })} placeholder="Your name" />
              <input className={box} disabled={disabled} value={profile.course} onChange={(e) => setProfile({ course: e.target.value })} placeholder="Course (e.g. COMM 1100)" />
              <input className={box} disabled={disabled} value={profile.instructor} onChange={(e) => setProfile({ instructor: e.target.value })} placeholder="Instructor" />
              <input className={box} disabled={disabled} value={profile.school} onChange={(e) => setProfile({ school: e.target.value })} placeholder="School (e.g. BCIT)" />
            </div>
            <div className="text-[10px] text-stone-500">With group members filled in, the cover lists everyone's names instead of yours.</div>
          </div>
        </div>
      )}
    </div>
  );
};
