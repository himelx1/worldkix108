import React from 'react';
import {
  Building2,
  FlaskConical,
  Globe,
  Home,
  Landmark,
  Mountain,
  Package,
  Truck,
  Users,
  Warehouse,
  Wrench,
  Zap,
} from 'lucide-react';
import { formatInGameHourlyRate } from '../../../core/Formatters';
import type { BuildingInstance, WorldEngineState } from '../../../core/GameState';
import { BUILDINGS, getCorporateLevelTitle } from '../../../data/buildings.data';
import type { BuildingDetailedTelemetry } from '../../../systems/BuildingCapabilities';
import { IcfSystem } from '../../../systems/IcfSystem';
import { TradeHouseSystem } from '../../../systems/TradeHouseSystem';
import { GameController } from '../../bridge/GameController';

interface BuildingCategorySectionsProps {
  building: BuildingInstance;
  state: WorldEngineState;
  telemetry: BuildingDetailedTelemetry;
}

const WorkerAllocationRow: React.FC<{
  building: BuildingInstance;
  telemetry: BuildingDetailedTelemetry;
}> = ({ building: b, telemetry }) => {
  const def = BUILDINGS[b.defId];
  if (!def || def.maxWorkers <= 0) return null;
  const effMax = telemetry.effectiveMaxWorkers;
  const lowStaff = b.assignedWorkers < def.minWorkers;

  return (
    <div className="p-2.5 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-1.5 text-xs tabular-nums min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-semibold text-stone-100">
            <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              Workers: {b.assignedWorkers}/{effMax}
            </span>
            <span className="text-[10px] text-stone-400 font-normal">
              ({b.lockedWorkers !== null ? 'Pinned' : 'Auto'})
            </span>
          </div>
          <div className="text-[10px] text-stone-400">
            Min required: {def.minWorkers} · Tier {telemetry.stats.machineryTier}{' '}
            {telemetry.stats.machineryLabel ?? 'Standard Equipment'}
            {lowStaff ? ' · Understaffed' : ''}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              GameController.dispatch({
                type: 'SET_BUILDING_WORKERS',
                buildingId: b.id,
                lockedWorkers: Math.max(0, (b.lockedWorkers ?? b.assignedWorkers) - 1),
              })
            }
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#142c20] border border-emerald-800/60 text-stone-100 font-bold"
            aria-label="Decrease workers"
          >
            -
          </button>
          <button
            type="button"
            onClick={() =>
              GameController.dispatch({
                type: 'SET_BUILDING_WORKERS',
                buildingId: b.id,
                lockedWorkers: Math.min(effMax, (b.lockedWorkers ?? b.assignedWorkers) + 1),
              })
            }
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#142c20] border border-emerald-800/60 text-stone-100 font-bold"
            aria-label="Increase workers"
          >
            +
          </button>
          {b.lockedWorkers !== null ? (
            <button
              type="button"
              onClick={() =>
                GameController.dispatch({
                  type: 'SET_BUILDING_WORKERS',
                  buildingId: b.id,
                  lockedWorkers: null,
                })
              }
              className="min-h-[44px] px-2.5 rounded-xl bg-emerald-700 text-white text-[11px] font-semibold"
            >
              Auto
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export const BuildingCategorySections: React.FC<BuildingCategorySectionsProps> = ({
  building: b,
  state,
  telemetry,
}) => {
  const def = BUILDINGS[b.defId];
  if (!def) return null;

  const { profile, stats, residential, deposit, inputs, outputs, storage, utilities, adjacencyLabels } =
    telemetry;

  return (
    <div className="space-y-2.5 text-xs tabular-nums min-w-0">
      {/* 1. RESIDENTIAL LAYOUT */}
      {profile.kind === 'residential' && residential ? (
        <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
              <Home className="w-3.5 h-3.5 shrink-0" />
              Housing Occupancy
            </span>
            <span className="text-[11px] font-bold text-stone-200">
              Tier {residential.housingTier} · {residential.occupancyPct}% Occupied
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
              <div className="text-[10px] text-stone-400">Residents</div>
              <div className="font-bold text-emerald-300">{residential.residents}</div>
            </div>
            <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
              <div className="text-[10px] text-stone-400">Free Spaces</div>
              <div className="font-bold text-sky-300">{residential.freeSpaces}</div>
            </div>
            <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
              <div className="text-[10px] text-stone-400">Capacity</div>
              <div className="font-bold text-stone-100">{residential.capacity}</div>
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-[#040c08] overflow-hidden border border-emerald-900/60">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${residential.occupancyPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-300">
            <span>Employed: {residential.employedCount}</span>
            <span>Students: {residential.studentCount}</span>
            {def.happinessBonus ? <span>Comfort: +{def.happinessBonus} Happiness</span> : null}
          </div>
        </section>
      ) : null}

      {/* 2. EXTRACTION / FARM / FACTORY PRODUCTION */}
      {(profile.kind === 'mine' || profile.kind === 'farm' || profile.kind === 'factory') && (
        <>
          {deposit ? (
            <section className="p-2.5 rounded-xl bg-[#08150f] border border-emerald-800/60 flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-stone-200">
                <Mountain className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                {deposit.mineralName} Reserve
              </span>
              <span className={`font-bold ${deposit.depleted ? 'text-rose-300' : 'text-amber-300'}`}>
                {deposit.depleted ? 'Depleted' : `${Math.round(deposit.remainingQty).toLocaleString()} units`}
              </span>
            </section>
          ) : null}

          <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
                <Package className="w-3.5 h-3.5 shrink-0" />
                Production Outputs
              </span>
              <span className="text-[11px] font-bold text-amber-300">
                {telemetry.overallEfficiencyPct}% Efficiency · Total {Math.round(b.realizedOutputTotal ?? 0)}
              </span>
            </div>

            {outputs.length > 0 ? (
              <div className="space-y-1.5">
                {outputs.map((out) => (
                  <div
                    key={out.resourceId}
                    className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-stone-100 truncate">{out.name}</span>
                      <span
                        className={`text-[11px] font-bold shrink-0 ${
                          out.actualPerHour > 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {formatInGameHourlyRate(out.actualPerHour)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-400">
                      <span>Capacity: {formatInGameHourlyRate(out.targetCapacityPerHour)}</span>
                      <span>
                        Stock:{' '}
                        <strong className={out.isFull ? 'text-amber-300' : 'text-stone-200'}>
                          {out.stockHave.toLocaleString()} / {out.stockCap.toLocaleString()}
                        </strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-stone-400">No material outputs configured.</div>
            )}

            <div className="pt-1 border-t border-emerald-900/50 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Required Inputs {def.recipe ? `(Cycle ${def.recipe.cycleSeconds}s)` : ''}
              </div>
              {inputs.length > 0 ? (
                <div className="space-y-1">
                  {inputs.map((inp) => (
                    <div
                      key={inp.resourceId}
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[#05100b] border border-emerald-900/50 text-[11px]"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-stone-200">{inp.name}</span>
                        <span className="text-[10px] text-stone-400 ml-1.5">
                          ({inp.requiredPerCycle}/cycle · {formatInGameHourlyRate(inp.requiredPerHour)})
                        </span>
                      </div>
                      <span
                        className={`font-bold shrink-0 ${
                          inp.shortage ? 'text-rose-300' : 'text-emerald-300'
                        }`}
                      >
                        {inp.stockHave.toLocaleString()} in city{inp.shortage ? ' · Shortage' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-stone-400">No material inputs required.</div>
              )}
            </div>
          </section>

          <WorkerAllocationRow building={b} telemetry={telemetry} />
        </>
      )}

      {/* 3. UTILITY GENERATORS & ENVIRONMENTAL FACILITIES */}
      {profile.kind === 'utility_generator' && (
        <>
          <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              Utility Output
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {utilities.powerOutputCapacityMW > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Electricity Output</div>
                  <div className="font-bold text-amber-300">
                    +{utilities.powerOutputLiveMW.toFixed(1)} / {utilities.powerOutputCapacityMW.toFixed(1)} MW
                  </div>
                </div>
              ) : null}
              {utilities.waterOutputCapacityKL > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Water Supply Output</div>
                  <div className="font-bold text-sky-300">
                    +{utilities.waterOutputLiveKL.toFixed(1)} / {utilities.waterOutputCapacityKL.toFixed(1)} kL
                  </div>
                </div>
              ) : null}
              {def.pollutionDelta && def.pollutionDelta < 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Air Scrubbing</div>
                  <div className="font-bold text-emerald-300">
                    -{Math.abs(def.pollutionDelta)} Pollution/min
                  </div>
                </div>
              ) : null}
            </div>

            {inputs.length > 0 ? (
              <div className="pt-1 border-t border-emerald-900/50 space-y-1">
                <div className="text-[10px] font-semibold text-stone-400">Fuel Inputs</div>
                {inputs.map((inp) => (
                  <div
                    key={inp.resourceId}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[#05100b] border border-emerald-900/50 text-[11px]"
                  >
                    <span className="text-stone-200">
                      {inp.name} ({formatInGameHourlyRate(inp.requiredPerHour)})
                    </span>
                    <span className={inp.shortage ? 'text-rose-300 font-bold' : 'text-emerald-300 font-bold'}>
                      {inp.stockHave.toLocaleString()} {inp.shortage ? '· Empty' : 'in stock'}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <WorkerAllocationRow building={b} telemetry={telemetry} />
        </>
      )}

      {/* 4. STORAGE FACILITIES */}
      {profile.kind === 'storage' && (
        <>
          {storage ? (
            <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
                  <Warehouse className="w-3.5 h-3.5 shrink-0" />
                  Storage Yard &amp; Logistics
                </span>
                <span className="text-[11px] font-bold text-amber-300">
                  {storage.utilizationPct}% City Fill
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {storage.cropBonus > 0 ? (
                  <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                    <div className="text-[10px] text-stone-400">Crop Capacity Bonus</div>
                    <div className="font-bold text-emerald-300">+{storage.cropBonus.toLocaleString()} / crop</div>
                  </div>
                ) : null}
                {storage.materialBonus > 0 ? (
                  <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                    <div className="text-[10px] text-stone-400">Material Capacity Bonus</div>
                    <div className="font-bold text-amber-300">
                      +{storage.materialBonus.toLocaleString()} / item
                    </div>
                  </div>
                ) : null}
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Group Inventory</div>
                  <div className="font-bold text-stone-100">
                    {storage.totalStoredInGroup.toLocaleString()} / {storage.totalCapacityInGroup.toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Logistics &amp; Fleet</div>
                  <div className="font-bold text-cyan-300">
                    {storage.handlingRate}/cycle · {storage.truckCapacity} Trucks
                  </div>
                </div>
              </div>

              {storage.topStoredItems.length > 0 ? (
                <div className="grid grid-cols-2 gap-1 text-[10px] pt-0.5">
                  {storage.topStoredItems.map((item) => (
                    <div
                      key={item.resourceId}
                      className="flex items-center justify-between px-2 py-1 rounded bg-[#05100b] border border-emerald-900/40"
                    >
                      <span className="text-stone-300 truncate">{item.name}</span>
                      <span className="font-bold text-stone-100 shrink-0">{item.stored}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
          <WorkerAllocationRow building={b} telemetry={telemetry} />
        </>
      )}

      {/* 5. COMMERCIAL & TRADE HUBS */}
      {profile.kind === 'commercial' && (
        <>
          <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                Commerce &amp; Revenue
              </span>
              {def.corporateSector ? (
                <span className="text-[11px] font-bold text-cyan-300 truncate">
                  {def.corporateSector} · {getCorporateLevelTitle(b.level)}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                <div className="text-[10px] text-stone-400">Tax Revenue</div>
                <div className="font-bold text-emerald-300">
                  +{telemetry.costs.taxRevenuePerMin.toFixed(1)} C/min
                </div>
              </div>
              {def.truckCapacity ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Trade Fleet</div>
                  <div className="font-bold text-lime-300 inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5" />
                    {def.truckCapacity} Trucks
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {def.role === 'trade_hub' ? (() => {
            const thCap = TradeHouseSystem.getStorageCapPerItem(state);
            const thSellCap = TradeHouseSystem.getHourlySellCapPerItem(state);
            const thStored = TradeHouseSystem.getTotalStoredUnits(state);
            const thState = TradeHouseSystem.ensureState(state);
            return (
              <div className="p-3 rounded-xl bg-[#081912] border border-emerald-700/55 space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-4 h-4 shrink-0" /> Integrated Trade Compound
                  </span>
                  <span>
                    Auto-Sell{' '}
                    <strong className={thState.autoSellEnabled ? 'text-emerald-300' : 'text-amber-300'}>
                      {thState.autoSellEnabled ? 'ON' : 'OFF'}
                    </strong>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                    <div className="text-stone-400">Yard Stock</div>
                    <strong className="text-stone-100">{Math.floor(thStored).toLocaleString()}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                    <div className="text-stone-400">Cap / Item</div>
                    <strong className="text-cyan-300">
                      {b.status === 'constructing' ? '—' : Number.isFinite(thCap) ? thCap.toLocaleString() : 'Unlimited'}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                    <div className="text-stone-400">Sell / Hr</div>
                    <strong className="text-amber-300">
                      {b.status === 'constructing' ? '—' : thSellCap.toLocaleString()}
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => GameController.openTradeHouse()}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 text-stone-950 font-bold text-xs"
                >
                  Open Trade House Operations
                </button>
              </div>
            );
          })() : null}

          {def.role === 'icf_bank' ? (() => {
            const avail = IcfSystem.getAvailableCreditFx(state);
            const debt = IcfSystem.getTotalActiveDebtFx(state);
            return (
              <div className="p-3 rounded-xl bg-[#0d2433] border border-cyan-700/55 space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold text-cyan-200">
                  <span className="flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 shrink-0" /> International Currency Fund
                  </span>
                  <span>0% Interest</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="p-2 rounded-lg bg-[#06121b] border border-cyan-900/50">
                    <div className="text-stone-400">Available Credit</div>
                    <strong className="text-emerald-300">{avail.toFixed(0)} FX</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#06121b] border border-cyan-900/50">
                    <div className="text-stone-400">Active Debt</div>
                    <strong className="text-orange-300">{debt.toFixed(2)} FX</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => GameController.openIcf()}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-cyan-500/20 border border-cyan-400/60 text-cyan-100 font-bold text-xs"
                >
                  Open ICF Credit &amp; Loans
                </button>
              </div>
            );
          })() : null}

          <WorkerAllocationRow building={b} telemetry={telemetry} />
        </>
      )}

      {/* 6. PUBLIC SERVICES, CIVIC, EDUCATION, HEALTH, TRANSIT */}
      {profile.kind === 'public_service' && (
        <>
          <section className="p-3 rounded-xl bg-[#08150f] border border-emerald-800/60 space-y-2 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
              Civic &amp; Public Services
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {stats.rpPerMin > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Research Output</div>
                  <div className="font-bold text-cyan-300">+{stats.rpPerMin.toFixed(1)} RP/min</div>
                </div>
              ) : null}
              {stats.happinessBonus > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Citizen Happiness</div>
                  <div className="font-bold text-emerald-300">+{stats.happinessBonus}</div>
                </div>
              ) : null}
              {stats.healthcareBonus > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Health &amp; Longevity</div>
                  <div className="font-bold text-rose-300">
                    +{stats.healthcareBonus} Health{stats.lifeExpectancyBonus > 0 ? ` · +${stats.lifeExpectancyBonus}y` : ''}
                  </div>
                </div>
              ) : null}
              {stats.educationBonus > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Education Reach</div>
                  <div className="font-bold text-sky-300">+{stats.educationBonus} Education</div>
                </div>
              ) : null}
              {stats.safetyBonus > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Public Safety</div>
                  <div className="font-bold text-emerald-300">+{stats.safetyBonus} Safety</div>
                </div>
              ) : null}
              {stats.recreationBonus > 0 ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Recreation</div>
                  <div className="font-bold text-lime-300">+{stats.recreationBonus}</div>
                </div>
              ) : null}
              {def.serviceRadius ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Service Radius</div>
                  <div className="font-bold text-stone-100">{def.serviceRadius} Tiles</div>
                </div>
              ) : null}
              {def.truckCapacity ? (
                <div className="p-2 rounded-lg bg-[#05100b] border border-emerald-900/50">
                  <div className="text-[10px] text-stone-400">Vehicle Fleet</div>
                  <div className="font-bold text-lime-300">{def.truckCapacity} Units</div>
                </div>
              ) : null}
            </div>
            {stats.rpPaperCostPerMin > 0 ? (
              <div className="text-[10px] text-stone-400">
                Paper consumed during active research: {stats.rpPaperCostPerMin.toFixed(1)}/min
              </div>
            ) : null}
          </section>

          <WorkerAllocationRow building={b} telemetry={telemetry} />
        </>
      )}

      {/* Machinery tier fallback line when building has zero workers but machinery specs exist */}
      {def.maxWorkers === 0 && (stats.machineryTier > 1 || def.machineryLabel) ? (
        <div className="px-3 py-2 rounded-xl bg-[#07150e] border border-emerald-900/60 text-[11px] flex items-center gap-1.5 text-amber-200">
          <Wrench className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          Tier {stats.machineryTier} · {stats.machineryLabel ?? 'Standard Equipment'}
        </div>
      ) : null}

      {adjacencyLabels.length > 0 ? (
        <div className="text-[11px] font-medium text-emerald-300 bg-emerald-950/60 border border-emerald-700/50 rounded-xl px-3 py-2">
          Adjacency Bonus: {adjacencyLabels.join(' · ')}
        </div>
      ) : null}
    </div>
  );
};
