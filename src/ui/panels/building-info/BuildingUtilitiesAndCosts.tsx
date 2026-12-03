import React from 'react';
import { Coins, Droplets, Route, Zap } from 'lucide-react';
import type { BuildingDetailedTelemetry } from '../../../systems/BuildingCapabilities';

interface BuildingUtilitiesAndCostsProps {
  telemetry: BuildingDetailedTelemetry;
}

export const BuildingUtilitiesAndCosts: React.FC<BuildingUtilitiesAndCostsProps> = ({
  telemetry,
}) => {
  const { utilities, costs, road, profile, districtCovered } = telemetry;

  const showPower = utilities.powerRequiredMW > 0;
  const showWater = utilities.waterRequiredKL > 0;
  const showRoad = road.requiresRoad || road.connectedCluster > 0;
  const hasUtilityBox = showPower || showWater || showRoad || districtCovered;

  const hasCostLines =
    costs.facilityUpkeepPerMin > 0 ||
    costs.machineryMaintPerMin > 0 ||
    costs.workerWagesPerMin > 0 ||
    costs.taxRevenuePerMin > 0;

  return (
    <div className="space-y-2.5 text-xs tabular-nums min-w-0">
      {hasUtilityBox ? (
        <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2 min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            Utilities &amp; Access
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {showPower ? (
              <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50 space-y-0.5 min-w-0">
                <div className="flex items-center justify-between gap-1 text-stone-400">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    Electricity
                  </span>
                  <span
                    className={`font-bold shrink-0 ${
                      !utilities.powerConnected || utilities.powerShortageMW > 0
                        ? 'text-rose-300'
                        : 'text-amber-200'
                    }`}
                  >
                    {utilities.powerConnected ? `${utilities.powerSatisfactionPct}%` : 'Off-Grid'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] text-stone-300">
                  <span>Req: {utilities.powerRequiredMW.toFixed(1)} MW</span>
                  <span>Sup: {utilities.powerSuppliedMW.toFixed(1)} MW</span>
                </div>
                {utilities.powerShortageMW > 0 ? (
                  <div className="text-[10px] font-semibold text-rose-300">
                    Shortage: {utilities.powerShortageMW.toFixed(1)} MW ({utilities.powerReason})
                  </div>
                ) : null}
              </div>
            ) : null}

            {showWater ? (
              <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50 space-y-0.5 min-w-0">
                <div className="flex items-center justify-between gap-1 text-stone-400">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Droplets className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    Water Supply
                  </span>
                  <span
                    className={`font-bold shrink-0 ${
                      !utilities.waterConnected || utilities.waterShortageKL > 0
                        ? 'text-rose-300'
                        : 'text-sky-200'
                    }`}
                  >
                    {utilities.waterConnected ? `${utilities.waterSatisfactionPct}%` : 'Off-Grid'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] text-stone-300">
                  <span>Req: {utilities.waterRequiredKL.toFixed(1)} kL</span>
                  <span>Sup: {utilities.waterSuppliedKL.toFixed(1)} kL</span>
                </div>
                {utilities.waterShortageKL > 0 ? (
                  <div className="text-[10px] font-semibold text-rose-300">
                    Shortage: {utilities.waterShortageKL.toFixed(1)} kL ({utilities.waterReason})
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {showRoad ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-0.5">
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  road.statusTone === 'bad'
                    ? 'text-rose-300'
                    : road.statusTone === 'warn'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }`}
              >
                <Route className="w-3.5 h-3.5 shrink-0" />
                {road.label}
                {road.congestionPct > 5 ? ` · ${road.congestionPct}% Traffic` : ''}
              </span>
              {districtCovered ? (
                <span className="text-[10px] font-semibold text-emerald-300">District Covered</span>
              ) : null}
            </div>
          ) : districtCovered ? (
            <div className="text-[10px] font-semibold text-emerald-300">District Covered</div>
          ) : null}

          {road.restrictedForHeavyTrucks &&
          (profile.kind === 'factory' ||
            profile.kind === 'mine' ||
            profile.kind === 'storage' ||
            profile.kind === 'commercial') ? (
            <div className="text-[10px] font-semibold text-amber-300">
              Narrow road limits heavy cargo trucks — upgrade to Paved or Freight Avenue.
            </div>
          ) : null}
        </section>
      ) : null}

      {hasCostLines ? (
        <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              Running Costs
            </span>
            <span className="text-xs font-bold text-stone-100 shrink-0">
              {costs.totalCostPerMin.toFixed(1)} C/min · {costs.totalCostPerInGameHour.toFixed(1)} C/hr
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <div className="p-1.5 rounded-lg bg-[#05100b] border border-emerald-900/50 min-w-0">
              <div className="text-stone-400 truncate">Worker Wages</div>
              <div className="font-bold text-stone-100 truncate">
                {costs.workerWagesPerMin.toFixed(1)} C/m
              </div>
            </div>
            <div className="p-1.5 rounded-lg bg-[#05100b] border border-emerald-900/50 min-w-0">
              <div className="text-stone-400 truncate">Facility Upkeep</div>
              <div className="font-bold text-stone-100 truncate">
                {costs.facilityUpkeepPerMin.toFixed(1)} C/m
              </div>
            </div>
            <div className="p-1.5 rounded-lg bg-[#05100b] border border-emerald-900/50 min-w-0">
              <div className="text-stone-400 truncate">Machinery Maint</div>
              <div className="font-bold text-amber-300 truncate">
                {costs.machineryMaintPerMin.toFixed(1)} C/m
              </div>
            </div>
          </div>

          {costs.taxRevenuePerMin > 0 ? (
            <div className="flex items-center justify-between text-[11px] pt-0.5 text-stone-300">
              <span>
                Tax Revenue:{' '}
                <strong className="text-emerald-300">+{costs.taxRevenuePerMin.toFixed(1)} C/min</strong>
              </span>
              <span>
                Net:{' '}
                <strong className={costs.netPerMin >= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                  {costs.netPerMin >= 0 ? '+' : ''}
                  {costs.netPerMin.toFixed(1)} C/min
                </strong>
              </span>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
};
