import React from 'react';
import { Monitor, Tablet, Smartphone, Wifi, RefreshCw } from 'lucide-react';

export type DeviceMode = 'desktop' | 'tablet' | 'mobile';

interface DeviceSimulatorBarProps {
  currentMode: DeviceMode;
  onModeChange: (mode: DeviceMode) => void;
  syncStatus: 'synced' | 'syncing' | 'saved';
}

export const DeviceSimulatorBar: React.FC<DeviceSimulatorBarProps> = ({
  currentMode,
  onModeChange,
  syncStatus,
}) => {
  return (
    <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 rounded-xl p-1 shadow-md">
      <span className="text-[10px] font-mono uppercase text-slate-400 px-2 flex items-center gap-1">
        <Wifi className="w-3 h-3 text-emerald-400" />
        <span className="hidden sm:inline">Sync:</span>
      </span>

      <button
        onClick={() => onModeChange('desktop')}
        className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
          currentMode === 'desktop'
            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
        }`}
        title="Desktop 16:9 Widescreen Studio"
      >
        <Monitor className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Desktop</span>
      </button>

      <button
        onClick={() => onModeChange('tablet')}
        className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
          currentMode === 'tablet'
            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
        }`}
        title="Tablet Pro (4:3 Touch Mode)"
      >
        <Tablet className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Tablet</span>
      </button>

      <button
        onClick={() => onModeChange('mobile')}
        className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
          currentMode === 'mobile'
            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
        }`}
        title="Mobile Presenter Remote & Sync"
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Mobile Remote</span>
      </button>
    </div>
  );
};
