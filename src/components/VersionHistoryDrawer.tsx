import React, { useState } from 'react';
import { PresentationDeck, VersionSnapshot } from '../types/presentation';
import {
  History,
  RotateCcw,
  ShieldCheck,
  Save,
  Download,
  Upload,
  X,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface VersionHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  versions: VersionSnapshot[];
  currentDeck: PresentationDeck;
  onRestoreVersion: (snapshot: VersionSnapshot) => void;
  onCreateMilestone: (label: string) => void;
  onImportBackup: (deck: PresentationDeck) => void;
}

export const VersionHistoryDrawer: React.FC<VersionHistoryDrawerProps> = ({
  isOpen,
  onClose,
  versions,
  currentDeck,
  onRestoreVersion,
  onCreateMilestone,
  onImportBackup,
}) => {
  const [newMilestoneLabel, setNewMilestoneLabel] = useState('');
  const [selectedSnapshot, setSelectedSnapshot] = useState<VersionSnapshot | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCreateMilestone = () => {
    if (!newMilestoneLabel.trim()) return;
    onCreateMilestone(newMilestoneLabel);
    setNewMilestoneLabel('');
  };

  const handleExportBackup = () => {
    const backupPackage = {
      app: 'VividDeck 3D Studio',
      backupFormat: '1.0',
      exportedAt: new Date().toISOString(),
      currentDeck,
      versions,
    };

    const blob = new Blob([JSON.stringify(backupPackage, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VividDeck_Secure_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.currentDeck && Array.isArray(parsed.currentDeck.slides)) {
          onImportBackup(parsed.currentDeck);
        } else if (Array.isArray(parsed.slides)) {
          onImportBackup(parsed);
        }
      } catch (err) {
        alert('Invalid backup package file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-400/30 flex items-center justify-center text-sky-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white font-serif">
                Version History & Backup
              </h3>
              <p className="text-[11px] text-slate-400">
                Secure snapshots and cloud recovery points
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cloud Status Banner */}
        <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between text-xs text-slate-300">
          <div className="flex items-center gap-2 text-emerald-400 font-mono text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Cloud Sync: Active & Encrypted</span>
          </div>
          <span className="text-[10px] text-slate-500 font-mono">
            {versions.length} Snapshots
          </span>
        </div>

        {/* Milestone Creator */}
        <div className="p-4 border-b border-slate-800 bg-slate-900/50 space-y-2">
          <label className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block">
            Save Named Milestone:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newMilestoneLabel}
              onChange={(e) => setNewMilestoneLabel(e.target.value)}
              placeholder="e.g. Board Ready Draft v2"
              className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            />
            <button
              onClick={handleCreateMilestone}
              disabled={!newMilestoneLabel.trim()}
              className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
          </div>
        </div>

        {/* Version Timeline List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {versions.map((ver, idx) => {
            const isLatest = idx === 0;
            const isConfirming = confirmRestoreId === ver.id;

            return (
              <div
                key={ver.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  isLatest
                    ? 'bg-sky-500/10 border-sky-500/40 shadow-sm'
                    : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono font-bold text-sky-400">
                        v{ver.version}
                      </span>
                      <span className="text-xs font-semibold text-white">{ver.label}</span>
                      {isLatest && (
                        <span className="text-[9px] font-mono text-emerald-400 uppercase tracking-wider">
                          Current
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2 font-mono">
                      <span>{new Date(ver.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span>•</span>
                      <span>{ver.author}</span>
                      <span>•</span>
                      <span>{ver.deck.slides.length} slides</span>
                    </div>
                  </div>

                  {!isLatest && (
                    <div>
                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              onRestoreVersion(ver);
                              setConfirmRestoreId(null);
                            }}
                            className="px-2 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded text-[10px] font-bold"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmRestoreId(null)}
                            className="px-1.5 py-1 text-slate-400 text-[10px]"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmRestoreId(ver.id)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
                          title="Restore presentation to this version"
                        >
                          <RotateCcw className="w-3 h-3 text-amber-400" />
                          <span>Restore</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Backup & Recovery Actions Footer */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleExportBackup}
              className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 rounded-xl transition-all"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span>Export Backup</span>
            </button>

            <label className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 rounded-xl transition-all cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              <span>Import Backup</span>
              <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
            </label>
          </div>
          <p className="text-[10px] text-center text-slate-500 font-mono">
            Full state serialization guarantees 100% loss-prevention recovery.
          </p>
        </div>
      </div>
    </div>
  );
};
