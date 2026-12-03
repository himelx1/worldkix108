import type { CitizenProfession, ZoneType } from '../core/GameState';
import type { ResourceId } from './resources.data';
import type { DepositType } from './trees.data';

export type BuildingCategory =
  | 'residential'
  | 'production'
  | 'agricultural'
  | 'storage'
  | 'commercial'
  | 'educational'
  | 'healthcare'
  | 'government'
  | 'industrial'
  | 'recreational'
  | 'transportation'
  | 'energy'
  | 'environmental';

export type WorkerClass = 'laborer' | 'artisan' | 'engineer';

export type EraTier = 1 | 2 | 3 | 4 | 5 | 6;

export type SizeVariant = 'small' | 'medium' | 'large';

export type ModularRole = 'core' | 'extension';

export interface EraTierMeta {
  era: EraTier;
  industrialTier: number;
  name: string;
  shortName: string;
  minLevel: number;
  summary: string;
  color: string;
}

export const APPROVED_FOOTPRINTS: ReadonlyArray<readonly [number, number]> = [
  // 1-tile-wide buildings
  [1, 1],
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [1, 6],
  [1, 7],
  // 2-tile-wide buildings
  [2, 2],
  [2, 3],
  [2, 4],
  [2, 5],
  // 3-tile-wide buildings (Max 3×5)
  [3, 3],
  [3, 4],
  [3, 5],
];

export const APPROVED_FOOTPRINT_SET = new Set<string>(
  APPROVED_FOOTPRINTS.map(([w, h]) => `${w}x${h}`)
);

export const APPROVED_FOOTPRINT_LABELS: ReadonlyArray<string> = APPROVED_FOOTPRINTS.map(
  ([w, h]) => `${w}×${h}`
);

/**
 * Checks whether an unrotated base footprint belongs strictly to the approved standard dimensions:
 * 1×1..1×7, 2×2..2×5, 3×3..3×5.
 */
export function isApprovedBaseFootprint(width: number, height: number): boolean {
  return APPROVED_FOOTPRINT_SET.has(`${width}x${height}`);
}

/**
 * Checks whether a footprint (either canonical or rotated 90 degrees) matches an approved standard dimension.
 */
export function isApprovedFootprint(width: number, height: number): boolean {
  return APPROVED_FOOTPRINT_SET.has(`${width}x${height}`) || APPROVED_FOOTPRINT_SET.has(`${height}x${width}`);
}

export const ERA_TIERS: Record<EraTier, EraTierMeta> = {
  1: {
    era: 1,
    industrialTier: 1,
    name: 'Era I · Pioneer Timber & Harvest',
    shortName: 'Era I · Pioneer',
    minLevel: 1,
    summary: '1×1 to 3×5 timber shelters, small workshops, wells & modular forestry estates',
    color: '#65a30d',
  },
  2: {
    era: 2,
    industrialTier: 2,
    name: 'Era II · Agrarian & Masonry Town',
    shortName: 'Era II · Agrarian',
    minLevel: 4,
    summary: '1×2 to 3×5 masonry, mills, markets, Trade Exchange & Reserve Bank',
    color: '#d97706',
  },
  3: {
    era: 3,
    industrialTier: 3,
    name: 'Era III · Civic & Mercantile City',
    shortName: 'Era III · Mercantile',
    minLevel: 7,
    summary: '1×3 to 3×5 guild workshops, mines, hospitals, rails, and plazas',
    color: '#0284c7',
  },
  4: {
    era: 4,
    industrialTier: 4,
    name: 'Era IV · Industrial & Rail Metropolis',
    shortName: 'Era IV · Industrial',
    minLevel: 10,
    summary: '2×3 to 3×5 foundries, power grids, ports, stadiums & chemical works',
    color: '#f97316',
  },
  5: {
    era: 5,
    industrialTier: 5,
    name: 'Era V · Corporate & Clean Tech City',
    shortName: 'Era V · Corporate',
    minLevel: 14,
    summary: '2×4 to 3×5 corporate towers, semiconductors, gigafactories & solar arrays',
    color: '#8b5cf6',
  },
  6: {
    era: 6,
    industrialTier: 6,
    name: 'Era VI · Sovereign Arcology Horizon',
    shortName: 'Era VI · Arcology',
    minLevel: 18,
    summary: '3×4 to 3×5 arcology citadels, omniforges & biosphere cores',
    color: '#14b8a6',
  },
};

export const CORPORATE_LEVEL_NAMES: Record<number, string> = {
  1: 'Small Office',
  2: 'Regional Office',
  3: 'Corporate Headquarters',
  4: 'National Headquarters',
  5: 'International Headquarters',
};

export function getCorporateLevelTitle(level: number): string {
  const clamped = Math.max(1, Math.min(5, Math.floor(level)));
  return CORPORATE_LEVEL_NAMES[clamped] ?? 'International Headquarters';
}

export type BuildingRole =
  | 'standard'
  | 'trade_hub'
  | 'icf_bank'
  | 'forestry_estate'
  | 'festival_hub'
  | 'main_hq'
  | 'sub_office'
  | 'immigration_hub'
  | 'shopping_hub'
  | 'fire_hq'
  | 'emergency_hub';

export type BuildingVisualStyle =
  | 'hut'
  | 'cottage'
  | 'townhouse'
  | 'apartment'
  | 'condo_tower'
  | 'arcology'
  | 'farm'
  | 'greenhouse'
  | 'orchard'
  | 'ranch'
  | 'fishery'
  | 'mine'
  | 'quarry'
  | 'mill'
  | 'workshop'
  | 'smelter'
  | 'factory'
  | 'megafactory'
  | 'granary'
  | 'warehouse'
  | 'market'
  | 'mall'
  | 'corporate'
  | 'trade_complex'
  | 'bank'
  | 'library'
  | 'school'
  | 'university'
  | 'observatory'
  | 'clinic'
  | 'hospital'
  | 'town_hall'
  | 'parliament'
  | 'watchtower'
  | 'fire_station'
  | 'park'
  | 'botanical'
  | 'fountain'
  | 'festival'
  | 'theater'
  | 'stadium'
  | 'monument'
  | 'transit_road'
  | 'rail_station'
  | 'harbor'
  | 'airport'
  | 'water_well'
  | 'water_tower'
  | 'water_plant'
  | 'wind_turbine'
  | 'solar_array'
  | 'power_plant'
  | 'nuclear_plant'
  | 'recycling'
  | 'forestry_estate';

export type BuildingPowerSourceKind = 'wind' | 'solar' | 'thermal' | 'nuclear' | 'hydro';

export type BuildingServiceTag =
  | 'food'
  | 'water'
  | 'health'
  | 'education'
  | 'safety'
  | 'recreation'
  | 'transit'
  | 'customs'
  | 'logistics'
  | 'finance';

export interface BuildingUnlockCriteria {
  minPopulation?: number;
  requiredBuildingIds?: string[];
  minUnlockedTiles?: number;
}

export interface ProductionRecipe {
  inputs: Partial<Record<ResourceId, number>>;
  outputs: Partial<Record<ResourceId, number>>;
  cycleSeconds: number;
  xpPerCycle: number;
}

export type BuildingSubCategory =
  | 'gov_civic'
  | 'market'
  | 'trade_port'
  | 'corporate'
  | 'mega_factory'
  | 'farming'
  | 'fishing'
  | 'transit'
  | 'skyscraper'
  | 'utility'
  | 'edu'
  | 'health'
  | 'park';

export interface BuildingDef {
  id: string;
  name: string;
  category: BuildingCategory;
  subCategory?: BuildingSubCategory;
  description: string;
  eraTier: EraTier;
  industrialTier: number;
  unlockLevel: number;
  requiredTech?: string;
  unlockCriteria?: BuildingUnlockCriteria;
  coinCost: number;
  materialCost: Partial<Record<ResourceId, number>>;
  width: number;
  height: number;
  sizeVariant?: SizeVariant;
  variantGroup?: string;
  machineryTier?: number;
  machineryLabel?: string;
  maintenanceCostPerMin?: number;
  storageHandlingRate?: number;
  modularGroup?: string;
  modularRole?: ModularRole;
  modularBonusDesc?: string;
  buildTime: number;
  minWorkers: number;
  maxWorkers: number;
  workerClass: WorkerClass;
  upkeepPerMin: number;
  maxLevel: number;
  requiresRoad: boolean;
  minRoadTier?: number; // 1=Dirt..5=Highway
  requiresCoast?: boolean;
  requiredDeposit?: DepositType;
  powerDemand?: number;
  powerOutput?: number;
  powerSourceKind?: BuildingPowerSourceKind;
  waterDemand?: number;
  waterOutput?: number;
  housingCapacity?: number;
  housingTier?: EraTier;
  taxPerMin?: number;
  granaryBonus?: number;
  warehouseBonus?: number;
  healthcareBonus?: number;
  educationBonus?: number;
  safetyBonus?: number;
  recreationBonus?: number;
  happinessBonus?: number;
  pollutionDelta?: number; // positive emits, negative cleans
  rpPerMin?: number;
  rpPaperCostPerMin?: number;
  tradeCapacity?: number;
  logisticsBoost?: number;
  maxPerWorld?: number;
  role?: BuildingRole;
  visualStyle: BuildingVisualStyle;
  serviceTags?: BuildingServiceTag[];
  isScenic?: boolean;
  hasSmoke?: boolean;
  smokeStacks?: number;
  nightActivityBonus?: number;
  isEcoOrchard?: boolean;
  forestEquivTrees?: number;
  industryGroup?: string;
  professionHint?: CitizenProfession;
  isMainHq?: boolean;
  isSubOffice?: boolean;
  serviceRadius?: number;
  allowedZones?: ZoneType[];
  footprintRotatable?: boolean;
  isLargeFactory?: boolean;
  corporateSector?: string;
  truckCapacity?: number;
  storageCapacityBonus?: number;
  isAutomatedTreePlantation?: boolean;
  transitKind?: 'bus' | 'taxi' | 'rail' | 'metro' | 'air' | 'sea';
  isCustoms?: boolean;
  lifeExpectancyBonus?: number;
  recipe?: ProductionRecipe;
  accentColor: string;
  roofColor: string;
  wallColor: string;
  xpOnBuild: number;
}

export function getBuildingLevelMultiplier(
  level: number,
  def?: Pick<BuildingDef, 'isLargeFactory' | 'sizeVariant' | 'width' | 'height'>
): number {
  const lvl = Math.max(1, Math.floor(level));
  if (lvl === 1) return 1;
  if (def?.isLargeFactory || def?.sizeVariant === 'large') {
    const table = [1, 2.2, 3.8, 5.6, 7.8, 10.2, 13.0, 16.0];
    return table[lvl - 1] ?? 16.0 + (lvl - 8) * 3.0;
  }
  if (def?.sizeVariant === 'medium') {
    return 1 + (lvl - 1) * 0.65;
  }
  return 1 + (lvl - 1) * 0.45;
}

export function getBuildingFootprint(
  def: Pick<BuildingDef, 'width' | 'height' | 'footprintRotatable'>,
  rotation: 0 | 1 = 0
): { width: number; height: number } {
  if (rotation === 1 && def.footprintRotatable !== false && def.width !== def.height) {
    return { width: def.height, height: def.width };
  }
  return { width: def.width, height: def.height };
}

export function isLargeFactory(
  def: Pick<BuildingDef, 'isLargeFactory' | 'sizeVariant' | 'width' | 'height'>
): boolean {
  return Boolean(
    def.isLargeFactory ||
      def.sizeVariant === 'large' ||
      (def.width >= 3 && def.height >= 4) ||
      (def.width >= 4 && def.height >= 3)
  );
}

export function getEraTierMeta(era: EraTier): EraTierMeta {
  return ERA_TIERS[era];
}

export type MakeBuildingInput = Omit<BuildingDef, 'industrialTier' | 'footprintRotatable'> &
  Partial<Pick<BuildingDef, 'industrialTier' | 'footprintRotatable'>>;

export function makeDef(partial: MakeBuildingInput): BuildingDef {
  const w = partial.width;
  const h = partial.height;
  // Normalize canonical base footprint so width <= height when asymmetric (rotatable swaps them cleanly)
  const shouldNormalize = w > h && partial.footprintRotatable !== false;
  const width = shouldNormalize ? h : w;
  const height = shouldNormalize ? w : h;
  const area = width * height;
  const defaultMachineryTier = Math.max(
    1,
    Math.min(
      6,
      partial.eraTier + (partial.sizeVariant === 'large' ? 1 : 0)
    )
  );
  const defaultMaintenance =
    partial.maintenanceCostPerMin ??
    (partial.category === 'industrial' ||
    partial.category === 'production' ||
    partial.category === 'energy' ||
    partial.category === 'transportation' ||
    partial.category === 'storage'
      ? Math.max(1, Math.round(partial.upkeepPerMin * (0.28 + area * 0.025)))
      : 0);

  return {
    industrialTier: partial.eraTier,
    footprintRotatable: width !== height,
    role: 'standard',
    machineryTier: partial.machineryTier ?? defaultMachineryTier,
    maintenanceCostPerMin: defaultMaintenance,
    ...partial,
    width,
    height,
  };
}
