import { ChunkManager } from '../core/ChunkManager';
import {
  getRecipeHourlyAmount,
  IN_GAME_HOUR_SECONDS,
} from '../core/Formatters';
import {
  type BuildingInstance,
  type BuildingOperatingMode,
  type BuildingScheduleMode,
  type WorldEngineState,
} from '../core/GameState';
import {
  BUILDINGS,
  type BuildingDef,
  getBuildingFootprint,
} from '../data/buildings.data';
import {
  RESOURCE_LIST,
  RESOURCES,
  type ResourceId,
} from '../data/resources.data';
import { DEPOSIT_NAMES, type DepositType } from '../data/trees.data';
import {
  DEFAULT_BUILDING_SETTINGS,
  getBuildingStatsAtLevel,
  getOperatingSettingsModifiers,
  getPlantationLevelSpec,
  getPlantationTheoreticalHourlyWood,
  type BuildingLevelStats,
} from './BuildingSimulation';
import { DistrictServiceSystem } from './DistrictServiceSystem';
import { EnvironmentSystem } from './EnvironmentSystem';
import { ProductionSystem } from './ProductionSystem';
import { RoadNetworkSystem } from './RoadNetworkSystem';
import { TradeHouseSystem } from './TradeHouseSystem';
import { TreePlantationSystem } from './TreePlantationSystem';
import { WorkforceSystem } from './WorkforceSystem';

export type BuildingUiKind =
  | 'residential'
  | 'mine'
  | 'farm'
  | 'factory'
  | 'utility_generator'
  | 'storage'
  | 'commercial'
  | 'public_service';

export type BuildingVisualArchetype =
  // Residential (no industrial stacks)
  | 'res_cabin'
  | 'res_cottage'
  | 'res_rowhouse'
  | 'res_apartment'
  | 'res_tower'
  | 'res_arcology'
  // Mines & Quarries (ore-specific silhouettes + ore piles)
  | 'mine_coal'
  | 'mine_iron'
  | 'mine_copper'
  | 'mine_gold'
  | 'mine_silver'
  | 'quarry_stone'
  | 'quarry_marble'
  | 'quarry_clay_sand'
  // Agriculture & Forestry
  | 'farm_forager'
  | 'farm_crop'
  | 'farm_orchard'
  | 'farm_ranch'
  | 'farm_greenhouse'
  | 'farm_bamboo'
  | 'farm_rubber'
  | 'farm_fishery'
  | 'forestry_compound'
  | 'forestry_lot'
  // Factories & Workshops
  | 'fac_sawmill'
  | 'fac_grain_mill'
  | 'fac_bakery'
  | 'fac_textile'
  | 'fac_paper'
  | 'fac_brick'
  | 'fac_cement'
  | 'fac_glass'
  | 'fac_smelter'
  | 'fac_smithy'
  | 'fac_chemical'
  | 'fac_pharma'
  | 'fac_mint'
  | 'fac_auto'
  | 'fac_electronics'
  | 'fac_battery_solar'
  | 'fac_recycling'
  // Storage
  | 'stor_granary'
  | 'stor_cold'
  | 'stor_warehouse'
  | 'stor_freight_yard'
  // Utilities & Environment
  | 'util_well'
  | 'util_water_tower'
  | 'util_water_plant'
  | 'util_wind'
  | 'util_solar'
  | 'util_substation'
  | 'util_thermal'
  | 'util_nuclear'
  | 'util_clean_core'
  | 'util_scrubber'
  // Commercial
  | 'com_market'
  | 'com_night_market'
  | 'com_mall'
  | 'com_bank'
  | 'com_corporate'
  | 'com_trade_complex'
  // Services, Civic, Cultural & Transit
  | 'srv_school'
  | 'srv_library'
  | 'srv_university'
  | 'srv_observatory'
  | 'srv_clinic'
  | 'srv_hospital'
  | 'srv_town_hall'
  | 'srv_parliament'
  | 'srv_police'
  | 'srv_fire'
  | 'srv_park'
  | 'srv_fountain'
  | 'srv_botanical'
  | 'srv_festival'
  | 'srv_theater'
  | 'srv_stadium'
  | 'srv_monument'
  | 'trn_road_depot'
  | 'trn_rail'
  | 'trn_harbor'
  | 'trn_airport';

export interface BuildingUiProfile {
  kind: BuildingUiKind;
  kindLabel: string;
  industryLabel: string;
  visualArchetype: BuildingVisualArchetype;
  supportsProduction: boolean;
  supportsOperatingSettings: boolean;
  hasInputs: boolean;
  hasOutputs: boolean;
  isResidential: boolean;
  isMine: boolean;
  isUtilityGenerator: boolean;
  isStorageOnly: boolean;
  isCommercial: boolean;
  isPublicService: boolean;
  oreMineralName?: string;
}

export interface RecipeInputTelemetry {
  resourceId: ResourceId;
  name: string;
  requiredPerCycle: number;
  requiredPerHour: number;
  targetPerHour: number;
  stockHave: number;
  stockCap: number;
  shortage: boolean;
}

export interface RecipeOutputTelemetry {
  resourceId: ResourceId;
  name: string;
  producedPerCycle: number;
  baseCapacityPerHour: number;
  targetCapacityPerHour: number;
  actualPerHour: number;
  efficiencyPct: number;
  stockHave: number;
  stockCap: number;
  isFull: boolean;
}

export interface RunningCostTelemetry {
  facilityUpkeepPerMin: number;
  machineryMaintPerMin: number;
  workerWagesPerMin: number;
  totalCostPerMin: number;
  totalCostPerInGameHour: number;
  taxRevenuePerMin: number;
  netPerMin: number;
  wageRatePerWorker: number;
}

export interface UtilityTelemetry {
  powerRequiredMW: number;
  powerSuppliedMW: number;
  powerShortageMW: number;
  powerSatisfactionPct: number;
  powerConnected: boolean;
  powerReason: string;
  powerOutputCapacityMW: number;
  powerOutputLiveMW: number;
  waterRequiredKL: number;
  waterSuppliedKL: number;
  waterShortageKL: number;
  waterSatisfactionPct: number;
  waterConnected: boolean;
  waterReason: string;
  waterOutputCapacityKL: number;
  waterOutputLiveKL: number;
}

export interface RoadTelemetry {
  requiresRoad: boolean;
  connectedCluster: number;
  isDisconnected: boolean;
  restrictedForHeavyTrucks: boolean;
  congestionPct: number;
  label: string;
  statusTone: 'ok' | 'warn' | 'bad' | 'neutral';
}

export interface DepositTelemetry {
  depositType: DepositType;
  mineralName: string;
  remainingQty: number;
  depleted: boolean;
}

export interface ResidentialTelemetry {
  residents: number;
  capacity: number;
  freeSpaces: number;
  occupancyPct: number;
  housingTier: number;
  employedCount: number;
  studentCount: number;
}

export interface StorageSummaryTelemetry {
  storageKind: 'crop' | 'material' | 'both' | 'none';
  cropBonus: number;
  materialBonus: number;
  totalStoredInGroup: number;
  totalCapacityInGroup: number;
  utilizationPct: number;
  handlingRate: number;
  truckCapacity: number;
  topStoredItems: Array<{ resourceId: ResourceId; name: string; stored: number; cap: number }>;
}

export type StatusTone = 'good' | 'warn' | 'bad' | 'neutral';

export interface BuildingDetailedTelemetry {
  profile: BuildingUiProfile;
  stats: BuildingLevelStats;
  statusLabel: string;
  statusDetail: string;
  statusTone: StatusTone;
  intensityMode: 'normal' | 'overtime';
  rawOperatingMode: BuildingOperatingMode;
  scheduleMode: BuildingScheduleMode;
  activeBySchedule: boolean;
  effectiveMaxWorkers: number;
  inputs: RecipeInputTelemetry[];
  outputs: RecipeOutputTelemetry[];
  totalBaseCapacityPerHour: number;
  totalTargetCapacityPerHour: number;
  totalActualPerHour: number;
  overallEfficiencyPct: number;
  utilities: UtilityTelemetry;
  costs: RunningCostTelemetry;
  road: RoadTelemetry;
  deposit: DepositTelemetry | null;
  residential: ResidentialTelemetry | null;
  storage: StorageSummaryTelemetry | null;
  adjacencyLabels: string[];
  districtCovered: boolean;
}

const SILVICULTURE_LOT_IDS = new Set([
  'forestry_silviculture_lot_s',
  'forestry_silviculture_lot_m',
  'forestry_silviculture_lot_l',
]);

function inferMineArchetype(def: BuildingDef): {
  archetype: BuildingVisualArchetype;
  mineralName: string;
} {
  const id = def.id.toLowerCase();
  if (id.includes('coal')) return { archetype: 'mine_coal', mineralName: 'Coal' };
  if (id.includes('iron')) return { archetype: 'mine_iron', mineralName: 'Iron Ore' };
  if (id.includes('copper')) return { archetype: 'mine_copper', mineralName: 'Copper Ore' };
  if (id.includes('gold')) return { archetype: 'mine_gold', mineralName: 'Gold & Silver Ore' };
  if (id.includes('silver')) return { archetype: 'mine_silver', mineralName: 'Silver Ore' };
  if (id.includes('marble')) return { archetype: 'quarry_marble', mineralName: 'Marble' };
  if (id.includes('clay') || id.includes('sand')) {
    return {
      archetype: 'quarry_clay_sand',
      mineralName: id.includes('sand') ? 'Clay & Sand' : 'Clay',
    };
  }
  return { archetype: 'quarry_stone', mineralName: 'Stone' };
}

function inferFactoryArchetype(def: BuildingDef): {
  archetype: BuildingVisualArchetype;
  industryLabel: string;
} {
  const id = def.id.toLowerCase();
  if (id.includes('pharma')) return { archetype: 'fac_pharma', industryLabel: 'Pharmaceutical Lab' };
  if (id.includes('mint') || id.includes('silversmith')) {
    return { archetype: 'fac_mint', industryLabel: 'Mint & Refining' };
  }
  if (id.includes('semiconductor') || id.includes('circuit') || id.includes('electronics')) {
    return { archetype: 'fac_electronics', industryLabel: 'Semiconductors & Electronics' };
  }
  if (
    id.includes('battery') ||
    id.includes('cell_pack') ||
    id.includes('solar_cell') ||
    id.includes('turbine_blade') ||
    id.includes('renewable_hardware')
  ) {
    return { archetype: 'fac_battery_solar', industryLabel: 'Clean Energy Manufacturing' };
  }
  if (
    id.includes('auto_') ||
    id.includes('vehicle') ||
    id.includes('gear_lathe') ||
    id.includes('heavy_machinery')
  ) {
    return { archetype: 'fac_auto', industryLabel: 'Machinery & Vehicles' };
  }
  if (
    id.includes('chemical') ||
    id.includes('fertilizer') ||
    id.includes('synthetic_latex')
  ) {
    return { archetype: 'fac_chemical', industryLabel: 'Chemical Works' };
  }
  if (id.includes('recycling') || id.includes('compost')) {
    return { archetype: 'fac_recycling', industryLabel: 'Recycling & Compost' };
  }
  if (
    id.includes('sawmill') ||
    id.includes('lumber') ||
    id.includes('timber_mill') ||
    id.includes('woodcraft') ||
    id.includes('carpenter') ||
    id.includes('furniture')
  ) {
    return { archetype: 'fac_sawmill', industryLabel: 'Timber & Joinery' };
  }
  if (id.includes('millhouse') || id.includes('gristmill') || id.includes('flour_mill') || id.includes('sugar_refinery')) {
    return { archetype: 'fac_grain_mill', industryLabel: 'Grain & Sugar Milling' };
  }
  if (
    id.includes('bakery') ||
    id.includes('baking') ||
    id.includes('grain_complex') ||
    id.includes('preserves') ||
    id.includes('food_packaging') ||
    id.includes('seafood_cannery')
  ) {
    return { archetype: 'fac_bakery', industryLabel: 'Food Processing & Bakery' };
  }
  if (id.includes('textile') || id.includes('silk') || id.includes('apparel')) {
    return { archetype: 'fac_textile', industryLabel: 'Textiles & Apparel' };
  }
  if (id.includes('paper') || id.includes('pulp')) {
    return { archetype: 'fac_paper', industryLabel: 'Paper & Printing' };
  }
  if (id.includes('brick')) {
    return { archetype: 'fac_brick', industryLabel: 'Brick & Ceramics' };
  }
  if (id.includes('cement') || id.includes('mortar')) {
    return { archetype: 'fac_cement', industryLabel: 'Cement & Concrete' };
  }
  if (id.includes('glass')) {
    return { archetype: 'fac_glass', industryLabel: 'Glassworks' };
  }
  if (id.includes('toolsmith') || id.includes('smithy') || id.includes('tool_works')) {
    return { archetype: 'fac_smithy', industryLabel: 'Tools & Forge' };
  }
  return { archetype: 'fac_smelter', industryLabel: 'Smelting & Metallurgy' };
}

export function getBuildingUiProfile(def: BuildingDef): BuildingUiProfile {
  const id = def.id;

  // 1. Residential (NEVER has operating settings or production)
  if (def.category === 'residential') {
    let visualArchetype: BuildingVisualArchetype = 'res_cabin';
    if (def.visualStyle === 'cottage') visualArchetype = 'res_cottage';
    else if (def.visualStyle === 'townhouse') visualArchetype = 'res_rowhouse';
    else if (def.visualStyle === 'apartment') visualArchetype = 'res_apartment';
    else if (def.visualStyle === 'condo_tower') visualArchetype = 'res_tower';
    else if (def.visualStyle === 'arcology') visualArchetype = 'res_arcology';
    return {
      kind: 'residential',
      kindLabel: 'Residential Housing',
      industryLabel: `Tier ${def.housingTier ?? 1} Housing`,
      visualArchetype,
      supportsProduction: false,
      supportsOperatingSettings: false,
      hasInputs: false,
      hasOutputs: false,
      isResidential: true,
      isMine: false,
      isUtilityGenerator: false,
      isStorageOnly: false,
      isCommercial: false,
      isPublicService: false,
    };
  }

  // 2. Automated Tree Plantation & Silviculture Wings
  if (def.isAutomatedTreePlantation) {
    return {
      kind: 'farm',
      kindLabel: 'Forestry Plantation',
      industryLabel: 'Industrial Silviculture',
      visualArchetype: 'forestry_compound',
      supportsProduction: true,
      supportsOperatingSettings: true,
      hasInputs: false,
      hasOutputs: true,
      isResidential: false,
      isMine: false,
      isUtilityGenerator: false,
      isStorageOnly: false,
      isCommercial: false,
      isPublicService: false,
    };
  }
  if (SILVICULTURE_LOT_IDS.has(id)) {
    return {
      kind: 'farm',
      kindLabel: 'Forestry Wing',
      industryLabel: 'Silviculture Timber Lot',
      visualArchetype: 'forestry_lot',
      supportsProduction: true,
      supportsOperatingSettings: true,
      hasInputs: false,
      hasOutputs: true,
      isResidential: false,
      isMine: false,
      isUtilityGenerator: false,
      isStorageOnly: false,
      isCommercial: false,
      isPublicService: false,
    };
  }

  // 3. Mines & Quarries (deposit extractors or quarry pits)
  if (def.requiredDeposit || def.visualStyle === 'mine' || def.visualStyle === 'quarry') {
    const mineInfo = inferMineArchetype(def);
    return {
      kind: 'mine',
      kindLabel: def.visualStyle === 'quarry' ? 'Extraction Quarry' : 'Mineral Mine',
      industryLabel: `${mineInfo.mineralName} Extraction`,
      visualArchetype: mineInfo.archetype,
      supportsProduction: true,
      supportsOperatingSettings: true,
      hasInputs: Boolean(def.recipe && Object.keys(def.recipe.inputs).length > 0),
      hasOutputs: Boolean(def.recipe && Object.keys(def.recipe.outputs).length > 0),
      isResidential: false,
      isMine: true,
      isUtilityGenerator: false,
      isStorageOnly: false,
      isCommercial: false,
      isPublicService: false,
      oreMineralName: mineInfo.mineralName,
    };
  }

  // 4. Agriculture (Farms, Groves, Orchards, Ranches, Fisheries, Rubber Estate)
  if (def.category === 'agricultural' || id === 'rubber_tapper_estate') {
    let visualArchetype: BuildingVisualArchetype = 'farm_crop';
    let industryLabel = 'Crop Farming';
    if (id.includes('forager')) {
      visualArchetype = 'farm_forager';
      industryLabel = 'Wild Gathering';
    } else if (id.includes('bamboo')) {
      visualArchetype = 'farm_bamboo';
      industryLabel = 'Bamboo Forestry';
    } else if (id.includes('rubber')) {
      visualArchetype = 'farm_rubber';
      industryLabel = 'Latex Tapping';
    } else if (def.visualStyle === 'fishery' || def.subCategory === 'fishing') {
      visualArchetype = 'farm_fishery';
      industryLabel = 'Fishing & Aquaculture';
    } else if (def.visualStyle === 'greenhouse' || id.includes('nursery') || id.includes('biosphere')) {
      visualArchetype = 'farm_greenhouse';
      industryLabel = 'Greenhouse Horticulture';
    } else if (def.visualStyle === 'ranch' || id.includes('poultry') || id.includes('dairy')) {
      visualArchetype = 'farm_ranch';
      industryLabel = 'Livestock & Dairy';
    } else if (def.visualStyle === 'orchard' || id.includes('tea') || id.includes('berry') || id.includes('fruit')) {
      visualArchetype = 'farm_orchard';
      industryLabel = 'Orchard & Estates';
    }
    return {
      kind: 'farm',
      kindLabel: 'Agricultural Facility',
      industryLabel,
      visualArchetype,
      supportsProduction: true,
      supportsOperatingSettings: true,
      hasInputs: Boolean(def.recipe && Object.keys(def.recipe.inputs).length > 0),
      hasOutputs: Boolean(def.recipe && Object.keys(def.recipe.outputs).length > 0),
      isResidential: false,
      isMine: false,
      isUtilityGenerator: false,
      isStorageOnly: false,
      isCommercial: false,
      isPublicService: false,
    };
  }

  // 5. Storage Only (NEVER has operating settings or recipe)
  if (def.category === 'storage') {
    const isCold = id.includes('icehouse') || id.includes('chilled') || id.includes('cryogenic') || id.includes('cold') || id.includes('cannery');
    const isYard = id.includes('container_yard') || id.includes('bulk_mineral') || id.includes('export_yard') || id.includes('freight_hub');
    const visualArchetype: BuildingVisualArchetype =
      def.visualStyle === 'rail_station'
        ? 'trn_rail'
        : def.visualStyle === 'granary'
          ? 'stor_granary'
          : isCold
            ? 'stor_cold'
            : isYard
              ? 'stor_freight_yard'
              : 'stor_warehouse';
    return {
      kind: 'storage',
      kindLabel: def.visualStyle === 'granary' ? 'Crop Granary' : 'Storage Warehouse',
      industryLabel: isCold ? 'Cold Chain Storage' : isYard ? 'Freight & Yard Storage' : 'Inventory Storage',
      visualArchetype,
      supportsProduction: false,
      supportsOperatingSettings: false,
      hasInputs: false,
      hasOutputs: false,
      isResidential: false,
      isMine: false,
      isUtilityGenerator: false,
      isStorageOnly: true,
      isCommercial: false,
      isPublicService: false,
    };
  }

  // 6. Energy & Utility Plants (Active Power / Water Plants + Compost/Recycling with recipes)
  if (def.category === 'energy' || (def.category === 'environmental' && def.subCategory === 'utility')) {
    if (def.recipe && Object.keys(def.recipe.outputs).length > 0) {
      return {
        kind: 'factory',
        kindLabel: 'Recycling & Compost Plant',
        industryLabel: 'Resource Recovery',
        visualArchetype: 'fac_recycling',
        supportsProduction: true,
        supportsOperatingSettings: true,
        hasInputs: Object.keys(def.recipe.inputs).length > 0,
        hasOutputs: true,
        isResidential: false,
        isMine: false,
        isUtilityGenerator: false,
        isStorageOnly: false,
        isCommercial: false,
        isPublicService: false,
      };
    }

    if (id === 'air_scrubber_tower_m') {
      return {
        kind: 'public_service',
        kindLabel: 'Air Purification Tower',
        industryLabel: 'Pollution Control',
        visualArchetype: 'util_scrubber',
        supportsProduction: false,
        supportsOperatingSettings: false,
        hasInputs: false,
        hasOutputs: false,
        isResidential: false,
        isMine: false,
        isUtilityGenerator: false,
        isStorageOnly: false,
        isCommercial: false,
        isPublicService: true,
      };
    }

    let visualArchetype: BuildingVisualArchetype = 'util_thermal';
    let industryLabel = 'Power Generation';
    if (def.visualStyle === 'water_well') {
      visualArchetype = 'util_well';
      industryLabel = 'Water Extraction';
    } else if (def.visualStyle === 'water_tower') {
      visualArchetype = 'util_water_tower';
      industryLabel = 'Water Distribution';
    } else if (def.visualStyle === 'water_plant') {
      visualArchetype = 'util_water_plant';
      industryLabel = id.includes('desalination') ? 'Desalination Works' : 'Water Purification';
    } else if (def.visualStyle === 'wind_turbine') {
      visualArchetype = 'util_wind';
      industryLabel = 'Wind Power';
    } else if (def.visualStyle === 'solar_array') {
      visualArchetype = id === 'central_clean_energy_core' ? 'util_clean_core' : 'util_solar';
      industryLabel = id === 'central_clean_energy_core' ? 'Clean Fusion & Water Core' : 'Solar Power';
    } else if (def.visualStyle === 'nuclear_plant') {
      visualArchetype = 'util_nuclear';
      industryLabel = 'Nuclear Power';
    } else if (
      id.includes('substation') ||
      id.includes('switchyard')
    ) {
      visualArchetype = 'util_substation';
      industryLabel = 'Grid Substation & Storage';
    }

    return {
      kind: 'utility_generator',
      kindLabel: (def.waterOutput ?? 0) > 0 && !(def.powerOutput ?? 0) ? 'Water Utility Plant' : 'Power Utility Plant',
      industryLabel,
      visualArchetype,
      supportsProduction: false,
      supportsOperatingSettings: true,
      hasInputs: Boolean(def.recipe && Object.keys(def.recipe.inputs).length > 0),
      hasOutputs: false,
      isResidential: false,
      isMine: false,
      isUtilityGenerator: true,
      isStorageOnly: false,
      isCommercial: false,
      isPublicService: false,
    };
  }

  // 7. Production & Industrial Factories
  if (def.category === 'production' || def.category === 'industrial') {
    const fac = inferFactoryArchetype(def);
    return {
      kind: 'factory',
      kindLabel: def.category === 'industrial' ? 'Heavy Industrial Plant' : 'Manufacturing Facility',
      industryLabel: fac.industryLabel,
      visualArchetype: fac.archetype,
      supportsProduction: true,
      supportsOperatingSettings: true,
      hasInputs: Boolean(def.recipe && Object.keys(def.recipe.inputs).length > 0),
      hasOutputs: Boolean(def.recipe && Object.keys(def.recipe.outputs).length > 0),
      isResidential: false,
      isMine: false,
      isUtilityGenerator: false,
      isStorageOnly: false,
      isCommercial: false,
      isPublicService: false,
    };
  }

  // 8. Commercial (Markets, Trade Exchange, ICF Bank, Corporate Towers)
  if (def.category === 'commercial') {
    let visualArchetype: BuildingVisualArchetype = 'com_market';
    let industryLabel = 'Retail & Commerce';
    if (id.includes('night')) {
      visualArchetype = 'com_night_market';
      industryLabel = 'Night Commerce';
    } else if (def.visualStyle === 'mall') {
      visualArchetype = 'com_mall';
      industryLabel = 'Department & Expo';
    } else if (def.visualStyle === 'trade_complex' || def.role === 'trade_hub') {
      visualArchetype = 'com_trade_complex';
      industryLabel = 'Global Trade Exchange';
    } else if (def.visualStyle === 'bank' || def.role === 'icf_bank') {
      visualArchetype = 'com_bank';
      industryLabel = 'Banking & Reserve';
    } else if (def.visualStyle === 'corporate' || def.visualStyle === 'monument') {
      visualArchetype = 'com_corporate';
      industryLabel = def.corporateSector ?? 'Corporate Headquarters';
    }
    return {
      kind: 'commercial',
      kindLabel: 'Commercial Facility',
      industryLabel,
      visualArchetype,
      supportsProduction: false,
      supportsOperatingSettings: false,
      hasInputs: false,
      hasOutputs: false,
      isResidential: false,
      isMine: false,
      isUtilityGenerator: false,
      isStorageOnly: false,
      isCommercial: true,
      isPublicService: false,
    };
  }

  // 9. Public Services, Civic, Healthcare, Education, Parks & Transportation
  let visualArchetype: BuildingVisualArchetype = 'srv_park';
  let kindLabel = 'Public Service';
  let industryLabel = 'Civic Operations';

  if (def.category === 'educational') {
    kindLabel = 'Education & Research';
    industryLabel = 'Academic Institution';
    if (def.visualStyle === 'library') visualArchetype = 'srv_library';
    else if (def.visualStyle === 'observatory') visualArchetype = 'srv_observatory';
    else if (def.visualStyle === 'university') visualArchetype = 'srv_university';
    else visualArchetype = 'srv_school';
  } else if (def.category === 'healthcare') {
    kindLabel = 'Healthcare Facility';
    industryLabel = def.visualStyle === 'hospital' ? 'Medical Hospital' : 'Community Clinic';
    visualArchetype = def.visualStyle === 'hospital' ? 'srv_hospital' : 'srv_clinic';
  } else if (def.category === 'government') {
    kindLabel = 'Civic & Government';
    if (def.visualStyle === 'watchtower' || id.includes('police') || id.includes('constable')) {
      visualArchetype = 'srv_police';
      industryLabel = 'Safety & Policing';
    } else if (def.visualStyle === 'fire_station' || id.includes('fire')) {
      visualArchetype = 'srv_fire';
      industryLabel = 'Fire & Emergency';
    } else if (def.visualStyle === 'parliament') {
      visualArchetype = 'srv_parliament';
      industryLabel = 'National Administration';
    } else {
      visualArchetype = 'srv_town_hall';
      industryLabel = 'Municipal Governance';
    }
  } else if (def.category === 'transportation') {
    kindLabel = 'Transit & Logistics';
    industryLabel = 'Transport Network';
    if (def.visualStyle === 'airport') visualArchetype = 'trn_airport';
    else if (def.visualStyle === 'harbor') visualArchetype = 'trn_harbor';
    else if (def.visualStyle === 'rail_station') visualArchetype = 'trn_rail';
    else if (def.visualStyle === 'warehouse') visualArchetype = 'stor_freight_yard';
    else visualArchetype = 'trn_road_depot';
  } else {
    kindLabel = def.category === 'environmental' ? 'Eco Sanctuary & Park' : 'Recreation & Culture';
    industryLabel = 'Public Amenity';
    if (def.visualStyle === 'botanical') visualArchetype = 'srv_botanical';
    else if (def.visualStyle === 'fountain') visualArchetype = 'srv_fountain';
    else if (def.visualStyle === 'festival') visualArchetype = 'srv_festival';
    else if (def.visualStyle === 'theater') visualArchetype = 'srv_theater';
    else if (def.visualStyle === 'stadium') visualArchetype = 'srv_stadium';
    else if (def.visualStyle === 'monument') visualArchetype = 'srv_monument';
    else visualArchetype = 'srv_park';
  }

  return {
    kind: 'public_service',
    kindLabel,
    industryLabel,
    visualArchetype,
    supportsProduction: false,
    supportsOperatingSettings: false,
    hasInputs: false,
    hasOutputs: false,
    isResidential: false,
    isMine: false,
    isUtilityGenerator: false,
    isStorageOnly: false,
    isCommercial: false,
    isPublicService: true,
  };
}

export function normalizeIntensityMode(mode?: BuildingOperatingMode): 'normal' | 'overtime' {
  return mode === 'overtime' || mode === 'overdrive' ? 'overtime' : 'normal';
}

function formatUtilityReasonLabel(prefix: 'Power' | 'Water', reason?: string): string {
  switch (reason) {
    case 'not_connected_to_network':
      return `${prefix} line not connected`;
    case 'disconnected_section_no_source':
      return `${prefix} section has no source`;
    case 'source_inactive':
      return `${prefix} generator offline`;
    case 'insufficient_supply':
      return `${prefix} grid brownout`;
    case 'distribution_overloaded':
      return `${prefix} distribution overloaded`;
    case 'ok':
    case undefined:
      return 'Supplied';
    default:
      return reason.replace(/_/g, ' ');
  }
}

export function getBuildingDetailedTelemetry(
  b: BuildingInstance,
  state: WorldEngineState,
  chunks: ChunkManager,
  roadNet: RoadNetworkSystem,
  workforce: WorkforceSystem
): BuildingDetailedTelemetry | null {
  const def = BUILDINGS[b.defId];
  if (!def) return null;

  const profile = getBuildingUiProfile(def);
  const stats = getBuildingStatsAtLevel(def, b.level);
  const settings = b.settings ?? DEFAULT_BUILDING_SETTINGS;
  const opMod = getOperatingSettingsModifiers(b, state.timeOfDayHours);
  const intensityMode = normalizeIntensityMode(settings.operatingMode);
  const scheduleMode: BuildingScheduleMode = settings.scheduleMode ?? 'always';
  const isConstructing = b.status === 'constructing';
  const effectiveMaxWorkers = workforce.getEffectiveMaxWorkers(b);

  // Utilities (mirrors UtilityNetworkSystem)
  const climate = EnvironmentSystem.getClimateModifiers(state);
  const waterPolicyCut = state.activePolicies?.includes('eco_water_pact') ? 0.75 : 1.0;

  const basePowerDemand = stats.powerDemand;
  const scaledPowerDemand =
    !isConstructing && b.enabled && basePowerDemand > 0
      ? Math.max(1, Math.round(basePowerDemand * opMod.powerMult))
      : basePowerDemand;
  const powerSat = basePowerDemand > 0 ? (b.powerConnected ? (b.powerSatisfaction ?? 0) : 0) : 1;
  const powerSupplied =
    !isConstructing && b.enabled && basePowerDemand > 0
      ? Math.round(scaledPowerDemand * powerSat)
      : 0;
  const powerShortage = Math.max(0, scaledPowerDemand - powerSupplied);

  const baseWaterDemand = stats.waterDemand;
  const scaledWaterDemand =
    !isConstructing && b.enabled && baseWaterDemand > 0
      ? Math.max(1, Math.round(baseWaterDemand * climate.waterDemandMult * waterPolicyCut * opMod.waterMult))
      : baseWaterDemand;
  const waterSat = baseWaterDemand > 0 ? (b.waterConnected ? (b.waterSatisfaction ?? 0) : 0) : 1;
  const waterSupplied =
    !isConstructing && b.enabled && baseWaterDemand > 0
      ? Math.round(scaledWaterDemand * waterSat)
      : 0;
  const waterShortage = Math.max(0, scaledWaterDemand - waterSupplied);

  // Utility Generation (Power / Water generators)
  const powerOutputCapacityMW = stats.powerOutput;
  let powerOutputLiveMW = 0;
  if (!isConstructing && b.enabled && powerOutputCapacityMW > 0) {
    const workerOk = def.minWorkers <= 0 || b.assignedWorkers >= def.minWorkers;
    const fuelOk = !def.recipe?.inputs.coal || state.resources.coal >= 1;
    const climateMult =
      def.powerSourceKind === 'wind'
        ? climate.windPowerMult
        : def.powerSourceKind === 'solar'
          ? climate.solarPowerMult
          : 1;
    const activeScheduleMult = profile.supportsOperatingSettings ? (opMod.activeBySchedule ? opMod.outputMult : 0) : 1;
    if (workerOk && fuelOk && activeScheduleMult > 0) {
      powerOutputLiveMW = Math.round(powerOutputCapacityMW * climateMult * activeScheduleMult);
    }
  }

  const waterOutputCapacityKL = stats.waterOutput;
  let waterOutputLiveKL = 0;
  if (!isConstructing && b.enabled && waterOutputCapacityKL > 0) {
    const workerOk = def.minWorkers <= 0 || b.assignedWorkers >= def.minWorkers;
    const activeScheduleMult = profile.supportsOperatingSettings ? (opMod.activeBySchedule ? opMod.outputMult : 0) : 1;
    if (workerOk && activeScheduleMult > 0) {
      const pMult = basePowerDemand > 0 ? powerSat : 1;
      waterOutputLiveKL = Math.round(waterOutputCapacityKL * activeScheduleMult * pMult);
    }
  }

  // Road access
  const access = roadNet.getCachedRoadAccess(b, chunks);
  const clusterInfo =
    access.connectedCluster > 0 ? roadNet.getClusterInfo(access.connectedCluster) : undefined;
  const needsHeavy =
    def.category === 'industrial' ||
    def.category === 'production' ||
    def.category === 'storage' ||
    def.role === 'trade_hub' ||
    def.subCategory === 'trade_port' ||
    (def.truckCapacity ?? 0) > 0;
  const congestionPct = Math.round((1 - (b.congestionFactor ?? 1)) * 100);

  let roadLabel = 'Off-Road Allowed';
  let roadTone: RoadTelemetry['statusTone'] = 'neutral';
  if (access.connectedCluster > 0) {
    if (clusterInfo?.isDisconnected) {
      roadLabel = `Isolated Net #${access.connectedCluster}`;
      roadTone = 'warn';
    } else if (needsHeavy && access.restrictedForHeavyTrucks) {
      roadLabel = `Narrow Road (Net #${access.connectedCluster})`;
      roadTone = 'warn';
    } else {
      roadLabel =
        congestionPct > 5
          ? `Connected Net #${access.connectedCluster} · ${congestionPct}% Traffic`
          : `Connected (Net #${access.connectedCluster})`;
      roadTone = congestionPct > 30 ? 'warn' : 'ok';
    }
  } else if (def.requiresRoad) {
    roadLabel = b.roadReason || 'No adjacent drivable road';
    roadTone = 'bad';
  }

  // Deposit remaining (mines / quarries)
  let deposit: DepositTelemetry | null = null;
  if (def.requiredDeposit) {
    const fp = getBuildingFootprint(def, b.rotation ?? 0);
    const remainingQty = chunks.getFootprintDepositTotal(
      b.gx,
      b.gy,
      fp.width,
      fp.height,
      def.requiredDeposit
    );
    deposit = {
      depositType: def.requiredDeposit,
      mineralName: DEPOSIT_NAMES[def.requiredDeposit] ?? profile.oreMineralName ?? 'Ore',
      remainingQty,
      depleted: remainingQty <= 0,
    };
  }

  // Recipe Inputs & Individual Outputs
  const inputs: RecipeInputTelemetry[] = [];
  const outputs: RecipeOutputTelemetry[] = [];
  let totalBaseCapacityPerHour = 0;
  let totalTargetCapacityPerHour = 0;
  let totalActualPerHour = 0;

  if (def.isAutomatedTreePlantation) {
    const ps = state.treePlantations?.[b.id];
    const modBonus = TreePlantationSystem.getModularBonus(state);
    const baseCap = Number((getPlantationTheoreticalHourlyWood(b.level) * modBonus.yieldMult).toFixed(1));
    const targetCap = Number((baseCap * (opMod.activeBySchedule ? opMod.outputMult : 0)).toFixed(1));
    const liveActual = b.status === 'active' ? Number((b.actualHourlyRate ?? 0).toFixed(1)) : 0;
    const effPct =
      targetCap > 0
        ? Math.min(200, Math.round((liveActual / targetCap) * 100))
        : 0;
    const stockHave = Math.floor(state.resources.wood ?? 0);
    const stockCap = Math.floor(state.capacities.wood ?? RESOURCES.wood.baseCap);
    outputs.push({
      resourceId: 'wood',
      name: RESOURCES.wood.name,
      producedPerCycle: getPlantationLevelSpec(b.level).woodPerTree,
      baseCapacityPerHour: baseCap,
      targetCapacityPerHour: targetCap,
      actualPerHour: liveActual,
      efficiencyPct: effPct,
      stockHave,
      stockCap,
      isFull: ps ? ps.timberYardStored >= ps.timberYardCapacity : stockHave >= stockCap,
    });
    totalBaseCapacityPerHour = baseCap;
    totalTargetCapacityPerHour = targetCap;
    totalActualPerHour = liveActual;
  } else if (def.recipe) {
    const outEntries = Object.entries(def.recipe.outputs).filter(([, v]) => (v ?? 0) > 0);
    const totalCycleOut = outEntries.reduce((s, [, v]) => s + (v ?? 0), 0);
    const mult = stats.multiplier;
    const liveTotalRate = b.status === 'active' ? (b.actualHourlyRate ?? 0) : 0;

    for (const [k, qtyRaw] of outEntries) {
      const rid = k as ResourceId;
      const qty = qtyRaw ?? 0;
      const baseCap = getRecipeHourlyAmount(qty, def.recipe.cycleSeconds, mult);
      const targetCap = Number((baseCap * (opMod.activeBySchedule ? opMod.outputMult : 0)).toFixed(1));
      const share = totalCycleOut > 0 ? qty / totalCycleOut : 0;
      const actual = Number((liveTotalRate * share).toFixed(1));
      const effPct = targetCap > 0 ? Math.min(250, Math.round((actual / targetCap) * 100)) : 0;
      const stockHave = Math.floor(state.resources[rid] ?? 0);
      const stockCap = Math.floor(state.capacities[rid] ?? RESOURCES[rid]?.baseCap ?? 100);
      outputs.push({
        resourceId: rid,
        name: RESOURCES[rid]?.name ?? rid,
        producedPerCycle: qty,
        baseCapacityPerHour: baseCap,
        targetCapacityPerHour: targetCap,
        actualPerHour: actual,
        efficiencyPct: effPct,
        stockHave,
        stockCap,
        isFull: stockHave >= stockCap,
      });
      totalBaseCapacityPerHour += baseCap;
      totalTargetCapacityPerHour += targetCap;
      totalActualPerHour += actual;
    }

    for (const [k, needRaw] of Object.entries(def.recipe.inputs)) {
      const need = needRaw ?? 0;
      if (need <= 0) continue;
      const rid = k as ResourceId;
      const baseNeedHr = getRecipeHourlyAmount(need, def.recipe.cycleSeconds, mult);
      const liveNeedHr =
        b.status === 'active' && totalBaseCapacityPerHour > 0 && totalActualPerHour > 0
          ? Number(((baseNeedHr * totalActualPerHour) / totalBaseCapacityPerHour).toFixed(1))
          : Number((baseNeedHr * (opMod.activeBySchedule ? opMod.outputMult : 0)).toFixed(1));
      const stockHave = Math.floor(state.resources[rid] ?? 0);
      const stockCap = Math.floor(state.capacities[rid] ?? RESOURCES[rid]?.baseCap ?? 100);
      inputs.push({
        resourceId: rid,
        name: RESOURCES[rid]?.name ?? rid,
        requiredPerCycle: need,
        requiredPerHour: liveNeedHr,
        targetPerHour: Number((baseNeedHr * (opMod.activeBySchedule ? opMod.outputMult : 0)).toFixed(1)),
        stockHave,
        stockCap,
        shortage: stockHave < need,
      });
    }

    totalBaseCapacityPerHour = Number(totalBaseCapacityPerHour.toFixed(1));
    totalTargetCapacityPerHour = Number(totalTargetCapacityPerHour.toFixed(1));
    totalActualPerHour = Number(totalActualPerHour.toFixed(1));
  }

  const overallEfficiencyPct =
    totalTargetCapacityPerHour > 0
      ? Math.min(250, Math.round((totalActualPerHour / totalTargetCapacityPerHour) * 100))
      : b.status === 'active'
        ? 100
        : 0;

  // Running Costs (matches EconomySystem.ts formulas directly)
  const relaxedFactor = state.settings.difficulty === 'relaxed' ? 0.75 : 1.0;
  const hasActiveFireCov = state.buildings.some(
    (fb) =>
      fb.status === 'active' &&
      fb.enabled &&
      BUILDINGS[fb.defId]?.role === 'fire_hq' &&
      Math.abs(fb.gx - b.gx) <= 8 &&
      Math.abs(fb.gy - b.gy) <= 8
  );
  const fireDiscount = hasActiveFireCov ? 0.8 : 1.0;
  const costOpMult = profile.supportsOperatingSettings ? opMod.upkeepMult : 1;
  const wageOpMult = profile.supportsOperatingSettings ? opMod.wageMult : 1;
  const facilityUpkeepPerMin =
    !isConstructing && b.enabled && stats.facilityUpkeepPerMin > 0
      ? Number((stats.facilityUpkeepPerMin * relaxedFactor * fireDiscount * costOpMult).toFixed(1))
      : 0;
  const machineryMaintPerMin =
    !isConstructing && b.enabled && stats.maintenanceCostPerMin > 0
      ? Number((stats.maintenanceCostPerMin * relaxedFactor * fireDiscount * costOpMult).toFixed(1))
      : 0;
  const wageRate = def.workerClass === 'engineer' ? 1.2 : def.workerClass === 'artisan' ? 0.7 : 0.35;
  const workerWagesPerMin =
    !isConstructing && b.assignedWorkers > 0
      ? Number((b.assignedWorkers * wageRate * wageOpMult).toFixed(1))
      : 0;
  const totalCostPerMin = Number(
    (facilityUpkeepPerMin + machineryMaintPerMin + workerWagesPerMin).toFixed(1)
  );
  // 1 in-game hour = 12.5 real seconds = 12.5 / 60 minutes
  const totalCostPerInGameHour = Number(
    ((totalCostPerMin * IN_GAME_HOUR_SECONDS) / 60).toFixed(1)
  );

  // Tax Revenue estimate matching EconomySystem
  const cov = DistrictServiceSystem.getBuildingCoverage(b, state);
  let taxRevenuePerMin = 0;
  if (!isConstructing && stats.taxPerMin > 0 && (profile.isResidential || b.status === 'active')) {
    let t = stats.taxPerMin * cov.taxBonusMult;
    if (profile.isResidential) {
      const fillRatio =
        state.population.capacity > 0
          ? Math.min(1, state.population.total / state.population.capacity)
          : 0;
      t *= fillRatio * state.taxRate;
    }
    taxRevenuePerMin = Number(t.toFixed(1));
  }
  const netPerMin = Number((taxRevenuePerMin - totalCostPerMin).toFixed(1));

  // Residential occupancy from cohorts
  let residential: ResidentialTelemetry | null = null;
  if (profile.isResidential) {
    const cohorts = (state.population.cohorts ?? []).filter((c) => c.homeBuildingId === b.id);
    const residents = cohorts.reduce((s, c) => s + c.count, 0);
    const employedCount = cohorts
      .filter((c) => c.employmentStatus === 'employed')
      .reduce((s, c) => s + c.count, 0);
    const studentCount = cohorts
      .filter((c) => c.employmentStatus === 'student')
      .reduce((s, c) => s + c.count, 0);
    const capacity = stats.housingCapacity;
    residential = {
      residents,
      capacity,
      freeSpaces: Math.max(0, capacity - residents),
      occupancyPct: capacity > 0 ? Math.min(100, Math.round((residents / capacity) * 100)) : 0,
      housingTier: def.housingTier ?? 1,
      employedCount,
      studentCount,
    };
  }

  // Storage summary for storage buildings
  let storage: StorageSummaryTelemetry | null = null;
  if (profile.isStorageOnly || stats.totalStorageBonus > 0) {
    const cropBonus = stats.granaryBonus;
    const materialBonus = stats.warehouseBonus + stats.storageCapacityBonus;
    const storageKind: StorageSummaryTelemetry['storageKind'] =
      cropBonus > 0 && materialBonus > 0
        ? 'both'
        : cropBonus > 0
          ? 'crop'
          : materialBonus > 0
            ? 'material'
            : 'none';
    let totalStoredInGroup = 0;
    let totalCapacityInGroup = 0;
    const items: StorageSummaryTelemetry['topStoredItems'] = [];
    for (const r of RESOURCE_LIST) {
      const matches =
        storageKind === 'both' ||
        (storageKind === 'crop' && r.storageGroup === 'granary') ||
        (storageKind === 'material' && r.storageGroup === 'warehouse');
      if (!matches) continue;
      const stored = Math.floor(state.resources[r.id] ?? 0);
      const cap = Math.floor(state.capacities[r.id] ?? r.baseCap);
      totalStoredInGroup += stored;
      totalCapacityInGroup += cap;
      if (stored > 0) items.push({ resourceId: r.id, name: r.name, stored, cap });
    }
    items.sort((aItem, bItem) => bItem.stored - aItem.stored);
    storage = {
      storageKind,
      cropBonus,
      materialBonus,
      totalStoredInGroup,
      totalCapacityInGroup,
      utilizationPct:
        totalCapacityInGroup > 0
          ? Math.min(100, Math.round((totalStoredInGroup / totalCapacityInGroup) * 100))
          : 0,
      handlingRate: stats.storageHandlingRate,
      truckCapacity: def.truckCapacity ?? 0,
      topStoredItems: items.slice(0, 6),
    };
  }

  // Clear human-readable status label
  let statusLabel = 'Operating';
  let statusDetail = b.productionBottleneck || 'Running normally';
  let statusTone: StatusTone = 'good';

  if (isConstructing) {
    statusLabel = 'Under Construction';
    statusDetail = `${Math.round(b.buildProgress * 100)}% built`;
    statusTone = 'neutral';
  } else if (!b.enabled) {
    statusLabel = 'Paused';
    statusDetail = 'Paused by player';
    statusTone = 'neutral';
  } else if (profile.supportsOperatingSettings && !opMod.activeBySchedule) {
    statusLabel = 'Off-Shift';
    statusDetail =
      scheduleMode === 'day_only'
        ? 'Scheduled Day Shift (06:00–18:00)'
        : 'Scheduled Night Shift (18:00–06:00)';
    statusTone = 'neutral';
  } else if (b.status === 'no_road') {
    statusLabel = 'No Road Access';
    statusDetail = b.roadReason || 'Connect an adjacent road';
    statusTone = 'bad';
  } else if (b.status === 'no_workers') {
    statusLabel = 'Waiting for Workers';
    statusDetail = `Assigned ${b.assignedWorkers}/${def.minWorkers} minimum workers`;
    statusTone = 'bad';
  } else if (b.status === 'no_power') {
    statusLabel = 'Electricity Shortage';
    statusDetail = formatUtilityReasonLabel('Power', b.powerReason);
    statusTone = 'bad';
  } else if (b.status === 'no_water') {
    statusLabel = 'Water Shortage';
    statusDetail = formatUtilityReasonLabel('Water', b.waterReason);
    statusTone = 'bad';
  } else if (b.status === 'deposit_depleted' || (deposit && deposit.depleted)) {
    statusLabel = 'Deposit Depleted';
    statusDetail = 'No remaining local ore in building footprint';
    statusTone = 'bad';
  } else if (b.status === 'no_inputs') {
    statusLabel = 'Waiting for Resources';
    const missingNames = inputs.filter((i) => i.shortage).map((i) => i.name);
    statusDetail =
      missingNames.length > 0
        ? `Waiting for ${missingNames.join(', ')}`
        : b.productionBottleneck || 'Missing cycle inputs';
    statusTone = 'warn';
  } else if (b.status === 'storage_full') {
    statusLabel = 'Storage Full';
    statusDetail = 'Expand Granary, Warehouse, or Trade Exchange capacity';
    statusTone = 'warn';
  } else if (profile.isResidential && residential) {
    if (residential.residents > 0) {
      statusLabel = residential.freeSpaces === 0 ? 'Full Occupancy' : 'Occupied';
      statusDetail = `${residential.residents} / ${residential.capacity} residents housed`;
      statusTone = 'good';
    } else {
      statusLabel = 'Vacant';
      statusDetail = `Ready for up to ${residential.capacity} residents`;
      statusTone = 'neutral';
    }
  } else if (profile.isUtilityGenerator) {
    const hasFuelShortage = Boolean(def.recipe?.inputs.coal && state.resources.coal < 1);
    if (hasFuelShortage) {
      statusLabel = 'Waiting for Resources';
      statusDetail = 'Needs Coal supply to generate electricity';
      statusTone = 'warn';
    } else if (powerOutputLiveMW > 0 || waterOutputLiveKL > 0) {
      statusLabel = 'Generating';
      statusDetail =
        powerOutputLiveMW > 0 && waterOutputLiveKL > 0
          ? `+${powerOutputLiveMW} MW · +${waterOutputLiveKL} kL active output`
          : powerOutputLiveMW > 0
            ? `+${powerOutputLiveMW} MW active generation`
            : `+${waterOutputLiveKL} kL active water supply`;
      statusTone = 'good';
    } else {
      statusLabel = 'Reduced Capacity';
      statusDetail = 'Output currently curtailed';
      statusTone = 'warn';
    }
  } else if (profile.supportsProduction) {
    const partialUtility = (basePowerDemand > 0 && powerSat < 1) || (baseWaterDemand > 0 && waterSat < 1);
    const lowStaff = def.maxWorkers > 0 && b.assignedWorkers < effectiveMaxWorkers;
    if (totalActualPerHour <= 0 && b.enabled) {
      statusLabel = 'Waiting';
      statusDetail = b.productionBottleneck || 'Starting production cycle';
      statusTone = 'warn';
    } else if (partialUtility || overallEfficiencyPct < 75 || lowStaff) {
      statusLabel = 'Reduced Capacity';
      if (partialUtility) {
        statusDetail =
          powerSat < waterSat
            ? formatUtilityReasonLabel('Power', b.powerReason)
            : formatUtilityReasonLabel('Water', b.waterReason);
      } else if (lowStaff) {
        statusDetail = `Partial crew (${b.assignedWorkers}/${effectiveMaxWorkers} workers)`;
      } else {
        statusDetail = b.productionBottleneck || `Running at ${overallEfficiencyPct}% efficiency`;
      }
      statusTone = 'warn';
    } else {
      statusLabel = 'Producing';
      statusDetail =
        intensityMode === 'overtime'
          ? `Overtime shift · ${overallEfficiencyPct}% of normal capacity`
          : `Running smoothly at ${overallEfficiencyPct}% efficiency`;
      statusTone = 'good';
    }
  } else if (profile.isStorageOnly) {
    statusLabel = 'Operating';
    statusDetail =
      storage && storage.cropBonus > 0
        ? `+${storage.cropBonus} Crop Cap · Active`
        : storage && storage.materialBonus > 0
          ? `+${storage.materialBonus} Material Cap · Active`
          : 'Inventory Hub Active';
    statusTone = 'good';
  } else if (profile.isCommercial) {
    statusLabel = 'Operating';
    statusDetail =
      def.role === 'trade_hub'
        ? `${TradeHouseSystem.ensureState(state).autoSellEnabled ? 'Auto-Sell Active' : 'Manual Export'}`
        : `Tax Revenue ${taxRevenuePerMin} C/min`;
    statusTone = 'good';
  } else {
    statusLabel = 'Operating';
    statusDetail = 'Civic service active';
    statusTone = 'good';
  }

  const adj = ProductionSystem.getBuildingAdjacencyBonus(b, state, chunks);
  const districtCovered =
    cov.hasCivicHqOrSub ||
    cov.hasTaxCoverage ||
    cov.hasEducationCoverage ||
    cov.hasWorkerCoverage ||
    cov.hasGovCoverage;

  return {
    profile,
    stats,
    statusLabel,
    statusDetail,
    statusTone,
    intensityMode,
    rawOperatingMode: settings.operatingMode ?? 'standard',
    scheduleMode,
    activeBySchedule: opMod.activeBySchedule,
    effectiveMaxWorkers,
    inputs,
    outputs,
    totalBaseCapacityPerHour,
    totalTargetCapacityPerHour,
    totalActualPerHour,
    overallEfficiencyPct,
    utilities: {
      powerRequiredMW: scaledPowerDemand,
      powerSuppliedMW: powerSupplied,
      powerShortageMW: powerShortage,
      powerSatisfactionPct: Math.round(powerSat * 100),
      powerConnected: b.powerConnected ?? false,
      powerReason: formatUtilityReasonLabel('Power', b.powerReason),
      powerOutputCapacityMW,
      powerOutputLiveMW,
      waterRequiredKL: scaledWaterDemand,
      waterSuppliedKL: waterSupplied,
      waterShortageKL: waterShortage,
      waterSatisfactionPct: Math.round(waterSat * 100),
      waterConnected: b.waterConnected ?? false,
      waterReason: formatUtilityReasonLabel('Water', b.waterReason),
      waterOutputCapacityKL,
      waterOutputLiveKL,
    },
    costs: {
      facilityUpkeepPerMin,
      machineryMaintPerMin,
      workerWagesPerMin,
      totalCostPerMin,
      totalCostPerInGameHour,
      taxRevenuePerMin,
      netPerMin,
      wageRatePerWorker: wageRate,
    },
    road: {
      requiresRoad: def.requiresRoad,
      connectedCluster: access.connectedCluster,
      isDisconnected: Boolean(clusterInfo?.isDisconnected),
      restrictedForHeavyTrucks: Boolean(access.restrictedForHeavyTrucks),
      congestionPct,
      label: roadLabel,
      statusTone: roadTone,
    },
    deposit,
    residential,
    storage,
    adjacencyLabels: adj.labels,
    districtCovered,
  };
}
