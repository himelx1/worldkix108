import React from 'react';
import { Clock, Gauge } from 'lucide-react';
import type { BuildingInstance, BuildingScheduleMode } from '../../../core/GameState';
import type { BuildingDetailedTelemetry } from '../../../systems/BuildingCapabilities';
import { GameController } from '../../bridge/GameController';

interface BuildingOperatingControlsProps {
  building: BuildingInstance;
  telemetry: BuildingDetailedTelemetry;
}

export const BuildingOperatingControls: React.FC<BuildingOperatingControlsProps> = ({
  building: b,
  telemetry,
}) => {
  if (!telemetry.profile.supportsOperatingSettings) {
    return null;
  }

  const { intensityMode, rawOperatingMode, scheduleMode, activeBySchedule } = telemetry;
  const isLegacyMode = rawOperatingMode === 'eco' || rawOperatingMode === 'night_shift';

  return (
    <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2.5 text-xs tabular-nums min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="font-bold text-stone-100 flex items-center gap-1.5 min-w-0 truncate">
          <Gauge className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          Operating Settings
        </span>
        <span
          className={`text-[11px] font-semibold shrink-0 ${
            !activeBySchedule
              ? 'text-stone-400'
              : intensityMode === 'overtime'
                ? 'text-amber-300'
                : 'text-emerald-300'
          }`}
        >
          {!activeBySchedule
            ? 'Off-Shift'
            : intensityMode === 'overtime'
              ? 'Overtime (+25%)'
              : 'Normal (100%)'}
        </span>
      </div>

      {/* Intensity */}
      <div className="space-y-1">
        <div className="text-[10px] font-semibold text-stone-400">Operating Intensity</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() =>
              GameController.dispatch({
                type: 'SET_BUILDING_SETTINGS',
                buildingId: b.id,
                settings: { operatingMode: 'standard', targetOutputPct: 100 },
              })
            }
            className={`min-h-[44px] px-2.5 rounded-xl border text-left transition-colors ${
              intensityMode === 'normal' && !isLegacyMode
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                : 'bg-[#05100b] border-emerald-900/60 text-stone-300 hover:text-white'
            }`}
          >
            <div className="text-xs font-bold">Normal</div>
            <div className="text-[10px] opacity-80">100% speed · base cost</div>
          </button>
          <button
            type="button"
            onClick={() =>
              GameController.dispatch({
                type: 'SET_BUILDING_SETTINGS',
                buildingId: b.id,
                settings: { operatingMode: 'overtime', targetOutputPct: 100 },
              })
            }
            className={`min-h-[44px] px-2.5 rounded-xl border text-left transition-colors ${
              intensityMode === 'overtime'
                ? 'bg-amber-400/20 border-amber-400 text-amber-100'
                : 'bg-[#05100b] border-emerald-900/60 text-stone-300 hover:text-white'
            }`}
          >
            <div className="text-xs font-bold">Overtime</div>
            <div className="text-[10px] opacity-80">+25% speed · +40% wages</div>
          </button>
        </div>
        <div className="text-[10px] text-stone-400 leading-snug">
          {intensityMode === 'overtime'
            ? 'Overtime active: +25% output speed, +40% worker wages, +35% electricity & upkeep.'
            : 'Normal operation: 100% rated output speed with standard worker wages and utility draw.'}
        </div>
        {isLegacyMode ? (
          <div className="text-[10px] text-amber-300">
            Legacy saved mode ({rawOperatingMode.replace(/_/g, ' ')}) active — tap Normal or Overtime to switch.
          </div>
        ) : null}
      </div>

      {/* Work Schedule */}
      <div className="space-y-1">
        <div className="text-[10px] font-semibold text-stone-400 flex items-center gap-1">
          <Clock className="w-3 h-3 text-sky-300 shrink-0" />
          Shift Schedule
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['always', '24/7', 'Continuous'],
              ['day_only', 'Day', '06:00–18:00'],
              ['night_only', 'Night', '18:00–06:00'],
            ] as Array<[BuildingScheduleMode, string, string]>
          ).map(([sched, label, hint]) => (
            <button
              key={sched}
              type="button"
              onClick={() =>
                GameController.dispatch({
                  type: 'SET_BUILDING_SETTINGS',
                  buildingId: b.id,
                  settings: { scheduleMode: sched },
                })
              }
              className={`min-h-[44px] px-2 rounded-xl border text-center transition-colors ${
                scheduleMode === sched
                  ? 'bg-sky-400/20 border-sky-400 text-sky-100'
                  : 'bg-[#05100b] border-emerald-900/60 text-stone-300 hover:text-white'
              }`}
            >
              <div className="text-xs font-bold">{label}</div>
              <div className="text-[10px] opacity-75">{hint}</div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
