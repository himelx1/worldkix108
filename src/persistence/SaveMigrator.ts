import { CoreEngine } from '../core/CoreEngine';
import type { ChunkManager } from '../core/ChunkManager';
import {
  BuildingInstance,
  CalendarState,
  MigrationReport,
  SCHEMA_VERSION,
  WorldEngineState,
} from '../core/GameState';
import { gridToChunk } from '../core/IsoMath';
import { BUILDINGS, getBuildingFootprint } from '../data/buildings.data';
import { FeatureType } from '../data/trees.data';
import {
  BuildingCostCalculator,
  clampBuildingLevel,
  DEFAULT_BUILDING_SETTINGS,
  getEffectiveMaxLevel,
} from '../systems/BuildingSimulation';
import { CitizenAccounting } from '../systems/CitizenAccounting';
import { EnvironmentSystem } from '../systems/EnvironmentSystem';
import { IcfSystem } from '../systems/IcfSystem';
import { ResourceSystem } from '../systems/ResourceSystem';
import { TradeHouseSystem } from '../systems/TradeHouseSystem';
import { TreePlantationSystem } from '../systems/TreePlantationSystem';

export type { MigrationReport };

export interface MigrationResult {
  ok: boolean;
  state?: WorldEngineState;
  error?: string;
  report?: MigrationReport;
}

export const REMOVED_LEGACY_BUILDINGS = new Set([
  'woodcutter_camp',
  'forester_hut',
  'road_connector',
  'automated_logging_factory',
]);

/**
 * Exhaustive mapping of all 294 v1–v5 legacy building definitions (104 base + 190 expansion)
 * into the unified v6 building catalog.
 */
export const LEGACY_DEF_ID_MAP: Record<string, string> = {
  // Base legacy (104)
  leaf_hut: 'pioneer_cabin',
  timber_cottage: 'timber_duplex',
  brick_townhouse: 'brick_rowhouse',
  modern_apartment: 'merchant_town_apartments',
  gatherer_hut: 'forager_camp',
  fishing_pier: 'coastal_fishery_wharf',
  wheat_farm: 'grain_arable_farm',
  vegetable_farm: 'grain_arable_farm',
  corn_farm: 'central_grain_complex',
  orchard: 'orchard_pasture_ranch',
  poultry_coop: 'orchard_pasture_ranch',
  dairy_ranch: 'dairy_cattle_ranch',
  cotton_plantation: 'textile_weaving_mill',
  lumber_mill: 'timber_sawmill',
  windmill: 'wind_millhouse',
  bakery: 'village_bakery_oven',
  brick_kiln: 'brick_kiln_works',
  carpenter_shop: 'carpenter_joinery',
  textile_mill: 'textile_weaving_mill',
  toolsmith: 'toolsmith_forge',
  paper_mill: 'paper_printing_works',
  granary: 'pioneer_granary',
  medium_granary: 'grain_silo_granary',
  large_granary: 'central_grain_complex',
  warehouse: 'timber_store_shed',
  medium_warehouse: 'general_warehouse_depot',
  large_warehouse: 'general_warehouse_depot',
  market_stall: 'bazaar_arcade',
  trading_post: 'trade_exchange_complex',
  trade_house: 'trade_exchange_complex',
  icf: 'international_reserve_bank',
  shopping_district: 'luxury_department_emporium',
  library: 'district_library',
  school: 'academy_schoolhouse',
  university: 'high_tech_university',
  herbalist_clinic: 'herbal_apothecary',
  hospital: 'urban_hospital',
  town_hall: 'municipal_town_hall',
  watchtower: 'bamboo_watchpost',
  stone_quarry: 'stone_mason_yard',
  clay_pit: 'clay_quarry_pit',
  sand_quarry: 'clay_quarry_pit',
  iron_mine: 'iron_shaft_mine',
  copper_mine: 'copper_shaft_mine',
  coal_mine: 'coal_pit_mine',
  iron_smelter: 'smelting_foundry',
  copper_smelter: 'smelting_foundry',
  glassworks: 'cement_kiln_works',
  cement_plant: 'cement_kiln_works',
  steelworks: 'heavy_foundry_complex',
  machine_factory: 'auto_assembly_plant',
  electronics_plant: 'semiconductor_fab',
  village_park: 'village_green',
  civic_theater: 'civic_opera_amphitheater',
  grand_monument: 'civic_opera_amphitheater',
  cart_depot: 'courier_post',
  harbor_dock: 'cargo_harbor_terminal',
  train_station: 'freight_rail_station',
  airport: 'international_cargo_airfield',
  water_well: 'wellspring_cistern',
  water_tower: 'riverfront_cistern',
  wind_turbine: 'wind_turbine_tower',
  coal_power_plant: 'coal_thermal_plant',
  solar_array: 'solar_photovoltaic_park',
  water_treatment: 'water_purification_complex',
  automated_tree_plantation_factory: 'forestry_plantation_estate',
  bamboo_grove: 'bamboo_coppice',
  spice_garden: 'spice_drying_shed',
  sugarcane_farm: 'spice_drying_shed',
  pottery_workshop: 'brick_kiln_works',
  festival_plaza: 'civic_festival_plaza',
  fire_station: 'civic_fire_hall',
  coffee_roastery: 'spice_drying_shed',
  apothecary: 'herbal_apothecary',
  botanical_garden: 'botanical_conservatory',
  gold_mine: 'gold_silver_mine',
  mint_foundry: 'precious_mint_refinery',
  observatory: 'high_tech_university',
  luxury_atelier: 'precious_mint_refinery',
  tea_plantation: 'tea_terrace_strip',
  silk_loom: 'silk_weaving_house',
  rubber_tapper: 'rubber_tapper_estate',
  marble_quarry: 'marble_extraction_quarry',
  night_market: 'night_lantern_bazaar',
  fountain_plaza: 'botanical_conservatory',
  aqueduct_cistern: 'aqueduct_water_works',
  royal_archive: 'high_tech_university',
  silver_mine: 'gold_silver_mine',
  silver_smelter: 'precious_mint_refinery',
  main_town_hall: 'royal_capital_hall',
  government_office: 'municipal_town_hall',
  tax_office: 'corporate_financial_tower',
  education_ministry: 'high_tech_university',
  worker_office: 'municipal_town_hall',
  sub_town_hall: 'municipal_town_hall',
  sub_government_office: 'municipal_town_hall',
  sub_tax_office: 'municipal_town_hall',
  sub_education_office: 'academy_schoolhouse',
  sub_worker_office: 'municipal_town_hall',
  advanced_agro_greenhouse: 'agro_greenhouse_estate',
  mega_brick_kiln: 'brick_kiln_works',
  heavy_lumber_complex: 'carpenter_joinery',
  regional_bakery_plant: 'regional_food_cannery',
  industrial_steel_complex: 'heavy_foundry_complex',

  // Expansion legacy (190)
  city_hall: 'royal_capital_hall',
  gov_hq: 'royal_capital_hall',
  parliament: 'grand_national_parliament',
  ministry_finance: 'corporate_financial_tower',
  ministry_trade: 'corporate_financial_tower',
  ministry_agriculture: 'municipal_town_hall',
  ministry_transport: 'metro_central_terminal',
  regional_tax_office: 'municipal_town_hall',
  immigration_office: 'grand_national_parliament',
  employment_office: 'municipal_town_hall',
  courthouse: 'royal_capital_hall',
  police_hq: 'bamboo_watchpost',
  fire_department: 'civic_fire_hall',
  post_office: 'courier_post',
  census_office: 'municipal_town_hall',
  public_records_office: 'municipal_town_hall',
  street_market: 'bazaar_arcade',
  farmers_market: 'bazaar_arcade',
  fish_market: 'bazaar_arcade',
  meat_market: 'bazaar_arcade',
  wholesale_market: 'night_lantern_bazaar',
  central_food_market: 'night_lantern_bazaar',
  shopping_mall: 'luxury_department_emporium',
  department_store: 'luxury_department_emporium',
  supermarket: 'luxury_department_emporium',
  hypermarket: 'world_commerce_arcology',
  industrial_supply_market: 'general_warehouse_depot',
  construction_materials_market: 'general_warehouse_depot',
  furniture_market: 'carpenter_joinery',
  electronics_market: 'luxury_department_emporium',
  automobile_market: 'luxury_department_emporium',
  international_trade_center: 'world_commerce_arcology',
  export_processing_center: 'general_warehouse_depot',
  import_distribution_center: 'general_warehouse_depot',
  customs_clearance_office: 'cargo_harbor_terminal',
  container_freight_terminal: 'cargo_harbor_terminal',
  international_shipping_port: 'cargo_harbor_terminal',
  cargo_airport: 'international_cargo_airfield',
  inland_container_depot: 'general_warehouse_depot',
  export_warehouse: 'general_warehouse_depot',
  import_warehouse: 'general_warehouse_depot',
  cold_storage_export_center: 'general_warehouse_depot',
  international_trade_bank: 'international_reserve_bank',
  commodity_exchange_center: 'corporate_financial_tower',
  corp_general_hq: 'corporate_financial_tower',
  corp_banking_hq: 'corporate_financial_tower',
  corp_tech_hq: 'corporate_financial_tower',
  corp_engineering: 'corporate_financial_tower',
  corp_construction: 'corporate_financial_tower',
  corp_logistics_hq: 'corporate_financial_tower',
  corp_shipping: 'corporate_financial_tower',
  corp_agricultural: 'corporate_financial_tower',
  corp_fishing: 'corporate_financial_tower',
  corp_manufacturing_hq: 'corporate_financial_tower',
  corp_energy: 'corporate_financial_tower',
  corp_mining: 'corporate_financial_tower',
  corp_media_hq: 'corporate_financial_tower',
  corp_insurance: 'corporate_financial_tower',
  corp_research_hq: 'corporate_financial_tower',
  corp_real_estate_hq: 'corporate_financial_tower',
  corp_telecom: 'corporate_financial_tower',
  corp_aviation_hq: 'corporate_financial_tower',
  sawmill_mega: 'carpenter_joinery',
  plywood_factory: 'carpenter_joinery',
  mega_furniture_factory: 'carpenter_joinery',
  mega_paper_factory: 'paper_printing_works',
  regional_stone_quarry: 'stone_mason_yard',
  deep_iron_mine: 'iron_shaft_mine',
  deep_coal_mine: 'coal_pit_mine',
  deep_copper_mine: 'copper_shaft_mine',
  mineral_processing_plant: 'smelting_foundry',
  heavy_iron_smelter: 'heavy_foundry_complex',
  steel_mill_mega: 'continental_steel_gigamill',
  metal_processing_factory: 'heavy_foundry_complex',
  heavy_machinery_factory: 'titan_industrial_megaplex',
  auto_parts_factory: 'auto_assembly_plant',
  car_factory: 'auto_assembly_plant',
  truck_factory: 'commercial_vehicle_plant',
  bus_factory: 'commercial_vehicle_plant',
  mega_grain_mill: 'central_grain_complex',
  industrial_bakery: 'regional_food_cannery',
  food_processing_plant: 'regional_food_cannery',
  meat_processing_plant: 'regional_food_cannery',
  dairy_processing_factory: 'dairy_cattle_ranch',
  grain_mega_farm: 'central_grain_complex',
  vegetable_processing_plant: 'agro_greenhouse_estate',
  fruit_processing_factory: 'regional_food_cannery',
  cotton_processing_plant: 'textile_weaving_mill',
  sugar_processing_factory: 'regional_food_cannery',
  fishing_port: 'coastal_fishery_wharf',
  fish_processing_factory: 'seafood_cannery_dock',
  seafood_packaging_factory: 'seafood_cannery_dock',
  fish_cold_storage: 'seafood_cannery_dock',
  cotton_mill: 'textile_weaving_mill',
  textile_factory: 'textile_weaving_mill',
  garment_factory: 'silk_weaving_house',
  clothing_distribution_center: 'luxury_department_emporium',
  mega_electronics_factory: 'semiconductor_fab',
  semiconductor_plant: 'semiconductor_fab',
  computer_factory: 'semiconductor_fab',
  electrical_equipment_factory: 'renewable_hardware_plant',
  chemical_processing_plant: 'chemical_fertilizer_works',
  fertilizer_factory: 'chemical_fertilizer_works',
  industrial_chemical_factory: 'chemical_fertilizer_works',
  mega_cement_factory: 'cement_kiln_works',
  mega_brick_factory: 'brick_kiln_works',
  mega_glass_factory: 'cement_kiln_works',
  construction_materials_factory: 'cement_kiln_works',
  battery_factory: 'battery_gigafactory',
  solar_panel_factory: 'renewable_hardware_plant',
  wind_turbine_factory: 'renewable_hardware_plant',
  small_farm: 'grain_arable_farm',
  crop_farm: 'grain_arable_farm',
  rice_farm: 'grain_arable_farm',
  wheat_farm_ext: 'grain_arable_farm',
  vegetable_farm_ext: 'agro_greenhouse_estate',
  fruit_orchard_ext: 'orchard_pasture_ranch',
  dairy_farm_ext: 'dairy_cattle_ranch',
  cattle_ranch: 'dairy_cattle_ranch',
  poultry_farm: 'orchard_pasture_ranch',
  pig_farm: 'dairy_cattle_ranch',
  sheep_farm: 'dairy_cattle_ranch',
  agro_greenhouse_ext: 'agro_greenhouse_estate',
  irrigation_station: 'aqueduct_water_works',
  grain_silo: 'grain_silo_granary',
  farm_equipment_depot: 'general_warehouse_depot',
  fishing_dock: 'coastal_fishery_wharf',
  fishing_boatyard: 'coastal_fishery_wharf',
  fish_market_hall: 'bazaar_arcade',
  fish_drying_yard: 'seafood_cannery_dock',
  fish_farming_pond: 'coastal_fishery_wharf',
  aquaculture_center: 'seafood_cannery_dock',
  deep_sea_fishing_harbor: 'cargo_harbor_terminal',
  seafood_cold_storage: 'seafood_cannery_dock',
  bus_stop: 'transit_bus_depot',
  bus_terminal: 'transit_bus_depot',
  taxi_stand: 'transit_bus_depot',
  taxi_depot: 'transit_bus_depot',
  passenger_rail_station: 'freight_rail_station',
  central_rail_terminal: 'metro_central_terminal',
  freight_rail_yard: 'freight_rail_station',
  metro_station: 'metro_central_terminal',
  underground_metro_hub: 'metro_central_terminal',
  regional_airport: 'international_cargo_airfield',
  cargo_rail_air_hub: 'hyperloop_freight_hub',
  seaport_passenger_terminal: 'cargo_harbor_terminal',
  small_house: 'pioneer_cabin',
  family_house: 'timber_duplex',
  residential_apartment: 'merchant_town_apartments',
  large_apartment_tower: 'grand_residential_tower',
  residential_skyscraper: 'metropolitan_condo_block',
  luxury_residential_tower: 'skyline_arcology_tower',
  mega_residential_complex: 'sovereign_arcology_citadel',
  government_housing: 'brick_rowhouse',
  worker_housing: 'brick_rowhouse',
  student_dormitory: 'merchant_town_apartments',
  senior_living_complex: 'grand_residential_tower',
  large_power_station: 'coal_thermal_plant',
  solar_power_farm: 'solar_photovoltaic_park',
  wind_turbine_farm: 'clean_wind_farm',
  nuclear_power_plant: 'hydro_nuclear_reactor',
  water_treatment_plant: 'water_purification_complex',
  water_reservoir: 'aqueduct_water_works',
  sewage_treatment_plant: 'water_purification_complex',
  waste_recycling_center: 'recycling_eco_plant',
  garbage_incinerator: 'recycling_eco_plant',
  electricity_substation: 'substation_relay',
  primary_school: 'academy_schoolhouse',
  secondary_school: 'academy_schoolhouse',
  high_school: 'academy_schoolhouse',
  technical_college: 'high_tech_university',
  city_university: 'high_tech_university',
  engineering_university: 'advanced_tech_university',
  agricultural_university: 'advanced_tech_university',
  research_institute: 'advanced_tech_university',
  small_clinic: 'community_clinic',
  general_hospital: 'urban_hospital',
  specialist_hospital: 'urban_hospital',
  medical_research_center: 'medical_research_campus',
  emergency_center: 'urban_hospital',
  city_park: 'village_green',
  central_botanical_garden: 'botanical_conservatory',
  national_park: 'national_wildlife_sanctuary',
  sports_stadium: 'olympic_sports_arena',
  football_stadium: 'olympic_sports_arena',
  public_library: 'district_library',
  city_museum: 'civic_opera_amphitheater',
  convention_center: 'metro_convention_expo',
  exhibition_center: 'metro_convention_expo',
  community_center: 'civic_festival_plaza',
};

export class SaveMigrator {
  public static resolveLegacyDefId(defId: string): string {
    if (BUILDINGS[defId]) return defId;
    return LEGACY_DEF_ID_MAP[defId] ?? defId;
  }

  public static migrate(
    raw: unknown,
    opts?: { backupId?: string; backupCreated?: boolean }
  ): MigrationResult {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Malformed save payload' };
    }
    const candidate = raw as Partial<WorldEngineState>;
    const version = typeof candidate.schemaVersion === 'number' ? candidate.schemaVersion : 0;

    if (version > SCHEMA_VERSION) {
      return {
        ok: false,
        error: `Save schema v${version} is newer than app v${SCHEMA_VERSION}. Please update KUKUS.`,
      };
    }

    const seed = typeof candidate.worldSeed === 'number' ? candidate.worldSeed : 12345;
    const base = CoreEngine.createInitialState(seed);

    const coinsBefore = typeof candidate.coins === 'number' ? candidate.coins : base.coins;
    const popBefore = typeof candidate.population?.total === 'number' ? candidate.population.total : 0;
    const buildingsRaw = Array.isArray(candidate.buildings) ? candidate.buildings : [];
    const warnings: string[] = [];

    const cityName = candidate.settings?.cityName || base.settings.cityName;
    const cities =
      Array.isArray(candidate.cities) && candidate.cities.length > 0
        ? candidate.cities.map((c) => ({ ...c }))
        : [
            {
              id: 1,
              name: cityName,
              color: '#f59e0b',
              createdTick: 0,
              taxRate: typeof candidate.taxRate === 'number' ? candidate.taxRate : 1.0,
              unlockedTiles: candidate.stats?.unlockedTiles ?? 20,
            },
          ];

    const unlockedBuildingLevels: Record<string, number> = {};
    if (candidate.unlockedBuildingLevels) {
      for (const [rawKey, rawLvl] of Object.entries(candidate.unlockedBuildingLevels)) {
        if (REMOVED_LEGACY_BUILDINGS.has(rawKey)) continue;
        const mappedKey = this.resolveLegacyDefId(rawKey);
        const def = BUILDINGS[mappedKey];
        if (!def) continue;
        const maxLvl = getEffectiveMaxLevel(def);
        const lvl = Math.min(maxLvl, Math.max(1, Math.floor(Number(rawLvl ?? 1))));
        unlockedBuildingLevels[mappedKey] = Math.max(unlockedBuildingLevels[mappedKey] ?? 1, lvl);
      }
    }

    const maxPerWorldSeen = new Map<string, number>();
    const usedIds = new Set<number>();
    let highestId = 0;
    for (const rawB of buildingsRaw) {
      if (rawB && typeof rawB === 'object' && typeof rawB.id === 'number' && rawB.id > highestId) {
        highestId = Math.floor(rawB.id);
      }
    }
    let nextIdCursor = Math.max(
      typeof candidate.nextBuildingId === 'number' && candidate.nextBuildingId > 0
        ? Math.floor(candidate.nextBuildingId)
        : 1,
      highestId + 1
    );

    let mappedCount = 0;
    let removedCount = 0;
    const mappedIdsNeedingCheck = new Set<number>();

    const normalizedBuildings: BuildingInstance[] = [];
    for (const b of buildingsRaw) {
      if (!b || typeof b !== 'object' || typeof b.defId !== 'string') continue;
      if (REMOVED_LEGACY_BUILDINGS.has(b.defId)) {
        warnings.push(`Removed obsolete building "${b.defId}" during v${SCHEMA_VERSION} migration.`);
        removedCount++;
        continue;
      }

      const resolvedDefId = this.resolveLegacyDefId(b.defId);
      const wasMapped = resolvedDefId !== b.defId;
      const def = BUILDINGS[resolvedDefId];
      if (!def) {
        warnings.push(`Skipped unknown building "${b.defId}" during save migration.`);
        removedCount++;
        continue;
      }

      if (def.maxPerWorld !== undefined) {
        const seen = maxPerWorldSeen.get(resolvedDefId) ?? 0;
        if (seen >= def.maxPerWorld) {
          warnings.push(`Removed duplicate ${def.name} (maxPerWorld=${def.maxPerWorld}).`);
          removedCount++;
          continue;
        }
        maxPerWorldSeen.set(resolvedDefId, seen + 1);
      }

      let assignedId = typeof b.id === 'number' && b.id > 0 ? Math.floor(b.id) : 0;
      if (assignedId <= 0 || usedIds.has(assignedId)) {
        assignedId = nextIdCursor++;
        warnings.push(`Reassigned duplicate/invalid building ID for ${def.name} -> #${assignedId}.`);
      }
      usedIds.add(assignedId);
      if (assignedId >= nextIdCursor) nextIdCursor = assignedId + 1;

      const canonicalMaxLevel = getEffectiveMaxLevel(def);
      const lvl = clampBuildingLevel(def, Number(b.level ?? 1));
      unlockedBuildingLevels[resolvedDefId] = Math.min(
        canonicalMaxLevel,
        Math.max(unlockedBuildingLevels[resolvedDefId] ?? 1, lvl)
      );

      if (wasMapped) {
        mappedCount++;
        mappedIdsNeedingCheck.add(assignedId);
      }

      const normalized: BuildingInstance = {
        ...b,
        defId: resolvedDefId,
        id: assignedId,
        level: lvl,
        rotation: (b.rotation === 1 ? 1 : 0) as 0 | 1,
        cityId: typeof b.cityId === 'number' && b.cityId > 0 ? b.cityId : cities[0].id,
        settings: b.settings
          ? {
              operatingMode: b.settings.operatingMode ?? DEFAULT_BUILDING_SETTINGS.operatingMode,
              priority: b.settings.priority ?? DEFAULT_BUILDING_SETTINGS.priority,
              targetOutputPct: Math.max(
                25,
                Math.min(100, Math.round(b.settings.targetOutputPct ?? 100))
              ),
              scheduleMode: b.settings.scheduleMode ?? DEFAULT_BUILDING_SETTINGS.scheduleMode,
            }
          : { ...DEFAULT_BUILDING_SETTINGS },
      };
      normalizedBuildings.push(normalized);
    }

    const legacySeason = candidate.season ?? 'spring';
    const seasonIdx = ['spring', 'summer', 'autumn', 'winter'].indexOf(legacySeason);
    const fallbackYear =
      typeof candidate.year === 'number' && candidate.year >= 1 ? Math.floor(candidate.year) : 1;
    const fallbackDayInSeason =
      typeof candidate.dayInSeason === 'number' && candidate.dayInSeason >= 1
        ? Math.floor(candidate.dayInSeason)
        : 1;
    const fallbackMonth = Math.min(
      12,
      Math.max(
        1,
        (seasonIdx >= 0 ? seasonIdx : 0) * 3 + Math.min(3, Math.floor((fallbackDayInSeason - 1) / 28) + 1)
      )
    );
    const rawCal = candidate.calendar as
      | (Partial<CalendarState> & { day?: number; week?: number; totalDays?: number })
      | undefined;
    const calYear =
      typeof rawCal?.year === 'number' && rawCal.year >= 1 ? Math.floor(rawCal.year) : fallbackYear;
    const calMonth =
      typeof rawCal?.month === 'number' && rawCal.month >= 1 && rawCal.month <= 12
        ? Math.floor(rawCal.month)
        : fallbackMonth;
    const rawWeekVal = rawCal?.weekOfMonth ?? rawCal?.week;
    const calWeek =
      typeof rawWeekVal === 'number' && rawWeekVal >= 1 && rawWeekVal <= 4
        ? Math.floor(rawWeekVal)
        : 1;
    const rawDayVal = rawCal?.dayOfWeek ?? rawCal?.day;
    const calDay =
      typeof rawDayVal === 'number' && rawDayVal >= 1 && rawDayVal <= 7 ? Math.floor(rawDayVal) : 1;
    const rawTotalDaysVal = rawCal?.totalDaysElapsed ?? rawCal?.totalDays;
    const calTotalDays =
      typeof rawTotalDaysVal === 'number' && rawTotalDaysVal >= 0
        ? Math.floor(rawTotalDaysVal)
        : ((calYear - 1) * 12 + (calMonth - 1)) * 28 + (calWeek - 1) * 7 + (calDay - 1);

    const rawEcon = candidate.economy;
    const monthKey = `Y${calYear}-M${String(calMonth).padStart(2, '0')}`;

    const rawSettings = (candidate.settings ?? {}) as Partial<WorldEngineState['settings']> & {
      graphicsMode?: string;
    };
    const normalizedGraphicsMode =
      rawSettings.graphicsMode === 'high' ||
      rawSettings.graphicsMode === 'balanced' ||
      rawSettings.graphicsMode === 'low_power' ||
      rawSettings.graphicsMode === 'auto'
        ? rawSettings.graphicsMode
        : rawSettings.graphicsMode === 'low'
          ? 'low_power'
          : 'auto';

    const migrated: WorldEngineState = {
      ...base,
      ...candidate,
      schemaVersion: SCHEMA_VERSION,
      resources: { ...base.resources, ...(candidate.resources ?? {}) },
      capacities: { ...base.capacities, ...(candidate.capacities ?? {}) },
      marketPrices: { ...base.marketPrices, ...(candidate.marketPrices ?? {}) },
      buildings: normalizedBuildings,
      nextBuildingId: nextIdCursor,
      unlockedBuildingLevels,
      cities,
      activeCityId:
        typeof candidate.activeCityId === 'number' &&
        cities.some((c) => c.id === candidate.activeCityId)
          ? candidate.activeCityId
          : cities[0].id,
      nextCityId:
        typeof candidate.nextCityId === 'number'
          ? candidate.nextCityId
          : Math.max(...cities.map((c) => c.id), 1) + 1,
      zones: Array.isArray(candidate.zones) ? candidate.zones : [],
      population: {
        ...base.population,
        ...(candidate.population ?? {}),
        classes: { ...base.population.classes, ...(candidate.population?.classes ?? {}) },
        needs: { ...base.population.needs, ...(candidate.population?.needs ?? {}) },
        ageBreakdown: {
          ...base.population.ageBreakdown,
          ...(candidate.population?.ageBreakdown ?? {}),
        },
        cohorts: Array.isArray(candidate.population?.cohorts) ? candidate.population.cohorts : [],
      },
      environment: { ...base.environment, ...(candidate.environment ?? {}) },
      stats: { ...base.stats, ...(candidate.stats ?? {}) },
      settings: {
        ...base.settings,
        ...rawSettings,
        graphicsMode: normalizedGraphicsMode,
        musicVolume:
          typeof rawSettings.musicVolume === 'number' ? rawSettings.musicVolume : 0.6,
        muted: Boolean(rawSettings.muted),
        musicMuted: Boolean(rawSettings.musicMuted),
        ambientMuted: Boolean(rawSettings.ambientMuted),
        sfxMuted: Boolean(rawSettings.sfxMuted),
      },
      camera: { ...base.camera, ...(candidate.camera ?? {}) },
      activePolicies: Array.isArray(candidate.activePolicies) ? candidate.activePolicies : [],
      foreignCurrency: typeof candidate.foreignCurrency === 'number' ? candidate.foreignCurrency : 0,
      tradeBalance: typeof candidate.tradeBalance === 'number' ? candidate.tradeBalance : 0,
      customsFeeRate:
        typeof candidate.customsFeeRate === 'number' ? candidate.customsFeeRate : 0.08,
      lifeExpectancy:
        typeof candidate.lifeExpectancy === 'number' ? candidate.lifeExpectancy : 72,
      sicknessRate: typeof candidate.sicknessRate === 'number' ? candidate.sicknessRate : 8,
      showZoneBorders: Boolean(candidate.showZoneBorders),
      landModeActive: Boolean(candidate.landModeActive),
      corporateStats: Array.isArray(candidate.corporateStats) ? candidate.corporateStats : [],
      treePlantations:
        candidate.treePlantations && typeof candidate.treePlantations === 'object'
          ? candidate.treePlantations
          : {},
      growingTrees: Array.isArray(candidate.growingTrees) ? candidate.growingTrees : [],
      year: calYear,
      calendar: {
        dayOfWeek: calDay,
        weekOfMonth: calWeek,
        month: calMonth,
        year: calYear,
        totalDaysElapsed: calTotalDays,
      },
      economy: {
        fxRate:
          typeof rawEcon?.fxRate === 'number' &&
          Number.isFinite(rawEcon.fxRate) &&
          rawEcon.fxRate > 0
            ? rawEcon.fxRate
            : base.economy.fxRate,
        fxReserveTargetFx:
          typeof rawEcon?.fxReserveTargetFx === 'number' &&
          Number.isFinite(rawEcon.fxReserveTargetFx) &&
          rawEcon.fxReserveTargetFx >= 0
            ? Number(rawEcon.fxReserveTargetFx.toFixed(2))
            : 0,
        fxHistory:
          Array.isArray(rawEcon?.fxHistory) && rawEcon.fxHistory.length > 0
            ? rawEcon.fxHistory
            : base.economy.fxHistory,
        gdpCurrent: typeof rawEcon?.gdpCurrent === 'number' ? rawEcon.gdpCurrent : 0,
        gdpPrevious: typeof rawEcon?.gdpPrevious === 'number' ? rawEcon.gdpPrevious : 0,
        gdpGrowthPct: typeof rawEcon?.gdpGrowthPct === 'number' ? rawEcon.gdpGrowthPct : 0,
        gdpBreakdown: {
          ...base.economy.gdpBreakdown,
          ...(rawEcon?.gdpBreakdown ?? {}),
        },
        inflationRate:
          typeof rawEcon?.inflationRate === 'number'
            ? rawEcon.inflationRate
            : base.economy.inflationRate,
        inflationDrivers:
          Array.isArray(rawEcon?.inflationDrivers) && rawEcon.inflationDrivers.length > 0
            ? rawEcon.inflationDrivers
            : base.economy.inflationDrivers,
        moneySupplyBaseline:
          typeof rawEcon?.moneySupplyBaseline === 'number' && rawEcon.moneySupplyBaseline > 0
            ? rawEcon.moneySupplyBaseline
            : Math.max(500, Math.round(coinsBefore)),
        transactions: Array.isArray(rawEcon?.transactions) ? rawEcon.transactions : [],
        lastUpdatedMonthKey:
          typeof rawEcon?.lastUpdatedMonthKey === 'string' &&
          rawEcon.lastUpdatedMonthKey.length > 0
            ? rawEcon.lastUpdatedMonthKey
            : monthKey,
        annualReports: Array.isArray(rawEcon?.annualReports) ? rawEcon.annualReports : [],
        lastCompletedYear:
          typeof rawEcon?.lastCompletedYear === 'number' && rawEcon.lastCompletedYear >= 0
            ? Math.floor(rawEcon.lastCompletedYear)
            : Math.max(0, calYear - 1),
        yearlyAccumulators: rawEcon?.yearlyAccumulators ?? {
          year: calYear,
          exportFx: 0,
          importFx: 0,
        },
      },
      tradeHouse: candidate.tradeHouse
        ? {
            ...base.tradeHouse,
            ...candidate.tradeHouse,
            itemRetentionPct: { ...(candidate.tradeHouse.itemRetentionPct ?? {}) },
            inventory: { ...(candidate.tradeHouse.inventory ?? {}) },
            hourlySoldCounts: { ...(candidate.tradeHouse.hourlySoldCounts ?? {}) },
          }
        : TradeHouseSystem.createInitialState({
            calendar: {
              dayOfWeek: calDay,
              weekOfMonth: calWeek,
              month: calMonth,
              year: calYear,
              totalDaysElapsed: calTotalDays,
            },
            timeOfDayHours:
              typeof candidate.timeOfDayHours === 'number'
                ? candidate.timeOfDayHours
                : base.timeOfDayHours,
          }),
      icf: candidate.icf
        ? {
            ...base.icf,
            ...candidate.icf,
            loans: Array.isArray(candidate.icf.loans)
              ? candidate.icf.loans.map((l) => ({ ...l }))
              : [],
          }
        : IcfSystem.createInitialState(),
      pendingMigrationNotices: Array.isArray(candidate.pendingMigrationNotices)
        ? [...candidate.pendingMigrationNotices]
        : [],
      utilitySummary: {
        ...base.utilitySummary,
        ...(candidate.utilitySummary ?? {}),
      },
    };

    delete (migrated as unknown as Record<string, unknown>).loggingStats;
    delete (migrated as unknown as Record<string, unknown>).treeRegrowthQueue;
    delete (migrated as unknown as Record<string, unknown>).autoTradeRules;
    if (mappedIdsNeedingCheck.size > 0) {
      (migrated as unknown as Record<string, unknown>)._mappedIdsNeedingCheck = Array.from(
        mappedIdsNeedingCheck
      );
    }
    if (version < SCHEMA_VERSION || mappedIdsNeedingCheck.size > 0) {
      (migrated as unknown as Record<string, unknown>)._needsFootprintScrub = true;
    }

    // Migrate legacy treePlantations (e.g. 288-slot or 800-slot) to canonical 36-slot 3x5 layouts
    if (migrated.treePlantations) {
      for (const b of migrated.buildings) {
        const def = BUILDINGS[b.defId];
        if (!def?.isAutomatedTreePlantation) continue;
        TreePlantationSystem.ensurePlantationState(b, migrated);
      }
    }

    TradeHouseSystem.ensureState(migrated);
    IcfSystem.ensureState(migrated);
    EnvironmentSystem.syncCalendarToLegacyFields(migrated);
    CitizenAccounting.reconcileCohorts(migrated);

    const validationErrors: string[] = [];
    if (migrated.coins !== coinsBefore) {
      validationErrors.push(`Coins mismatch: before=${coinsBefore}, after=${migrated.coins}`);
    }
    if (migrated.population.total !== popBefore) {
      validationErrors.push(
        `Population mismatch: before=${popBefore}, after=${migrated.population.total}`
      );
    }
    if (migrated.stats.unlockedTiles < 0) {
      validationErrors.push(`Invalid unlockedTiles count: ${migrated.stats.unlockedTiles}`);
    }
    const citizenInv = CitizenAccounting.validateInvariants(migrated);
    if (!citizenInv.valid) {
      validationErrors.push(...citizenInv.errors);
    }

    const report: MigrationReport = {
      fromVersion: version,
      toVersion: SCHEMA_VERSION,
      migratedAt: Date.now(),
      backupCreated: Boolean(opts?.backupCreated),
      backupId: opts?.backupId,
      cityName: migrated.settings.cityName,
      coinsBefore,
      coinsAfter: migrated.coins,
      populationBefore: popBefore,
      populationAfter: migrated.population.total,
      buildingsBefore: buildingsRaw.length,
      buildingsAfter: migrated.buildings.length,
      mappedCount,
      relocatedCount: 0,
      refundedCount: 0,
      removedCount,
      refundedCoins: 0,
      warnings,
      validationPassed: validationErrors.length === 0,
      validationErrors,
    };

    if (version < SCHEMA_VERSION || mappedCount > 0 || removedCount > 0) {
      migrated.lastMigrationReport = report;
    }

    return {
      ok: validationErrors.length === 0,
      state: migrated,
      error: validationErrors.length > 0 ? validationErrors.join('; ') : undefined,
      report,
    };
  }

  /**
   * Validates every building's v6 footprint against terrain, roads, features, city borders,
   * and other buildings. Safely relocates colliding or overflowing buildings onto nearby clear
   * unlocked plots without overwriting existing structures, or issues a full coin + material refund.
   */
  public static relocateMigratedBuildingsIfNeeded(
    state: WorldEngineState,
    chunks: ChunkManager
  ): string[] {
    const rawIds = (state as unknown as Record<string, unknown>)._mappedIdsNeedingCheck;
    const mappedSet = new Set<number>(Array.isArray(rawIds) ? (rawIds as number[]) : []);
    const needsFootprintScrub = Boolean(
      (state as unknown as Record<string, unknown>)._needsFootprintScrub
    );
    delete (state as unknown as Record<string, unknown>)._mappedIdsNeedingCheck;
    delete (state as unknown as Record<string, unknown>)._needsFootprintScrub;

    const notices: string[] = [];
    const claimedTiles = new Set<string>();
    const needsRelocation: BuildingInstance[] = [];

    const isPlotClean = (
      bDefId: string,
      gx: number,
      gy: number,
      rot: 0 | 1
    ): { valid: boolean; touchesRoad: boolean } => {
      const def = BUILDINGS[bDefId];
      if (!def) return { valid: false, touchesRoad: false };
      const fp = getBuildingFootprint(def, rot);
      const anchorCity = chunks.getTileCityId(gx, gy);
      for (let dx = 0; dx < fp.width; dx++) {
        for (let dy = 0; dy < fp.height; dy++) {
          const tx = gx + dx;
          const ty = gy + dy;
          if (!chunks.isUnlocked(tx, ty)) return { valid: false, touchesRoad: false };
          if (claimedTiles.has(`${tx}:${ty}`)) return { valid: false, touchesRoad: false };
          const tileCity = chunks.getTileCityId(tx, ty);
          if (anchorCity > 0 && tileCity > 0 && tileCity !== anchorCity) {
            return { valid: false, touchesRoad: false };
          }
          const { chunk, index } = chunks.getTile(tx, ty);
          if (chunks.isWaterBiome(chunk.biomeId[index])) return { valid: false, touchesRoad: false };
          if (chunk.roadType[index] !== 0) return { valid: false, touchesRoad: false };
          if (chunk.featureType[index] !== FeatureType.None) {
            return { valid: false, touchesRoad: false };
          }
        }
      }
      let touchesRoad = false;
      for (let dx = -1; dx <= fp.width && !touchesRoad; dx++) {
        for (let dy = -1; dy <= fp.height; dy++) {
          const onPerim =
            (dx === -1 || dx === fp.width) !== (dy === -1 || dy === fp.height) &&
            dx >= -1 &&
            dx <= fp.width &&
            dy >= -1 &&
            dy <= fp.height;
          if (!onPerim) continue;
          const { chunk, index } = chunks.getTile(gx + dx, gy + dy);
          if (chunk.roadType[index] !== 0) {
            touchesRoad = true;
            break;
          }
        }
      }
      return { valid: true, touchesRoad };
    };

    const claimTiles = (b: BuildingInstance) => {
      const def = BUILDINGS[b.defId];
      if (!def) return;
      const fp = getBuildingFootprint(def, b.rotation ?? 0);
      for (let dx = 0; dx < fp.width; dx++) {
        for (let dy = 0; dy < fp.height; dy++) {
          claimedTiles.add(`${b.gx + dx}:${b.gy + dy}`);
        }
      }
    };

    const stampBuilding = (b: BuildingInstance) => {
      const def = BUILDINGS[b.defId];
      if (!def) return;
      const fp = getBuildingFootprint(def, b.rotation ?? 0);
      for (let dx = 0; dx < fp.width; dx++) {
        for (let dy = 0; dy < fp.height; dy++) {
          const tc = gridToChunk(b.gx + dx, b.gy + dy);
          const chunk = chunks.getOrCreateChunk(tc.cx, tc.cy);
          chunk.buildingRef[tc.index] = b.id;
          chunks.markChunkModified(tc.cx, tc.cy);
        }
      }
    };

    // Pass 1: Keep already-valid buildings anchored in place first (unmapped before newly mapped)
    const ordered = [...state.buildings].sort((a, b) => {
      const aMapped = mappedSet.has(a.id) ? 1 : 0;
      const bMapped = mappedSet.has(b.id) ? 1 : 0;
      return aMapped - bMapped;
    });

    for (const b of ordered) {
      const rot: 0 | 1 = b.rotation === 1 ? 1 : 0;
      if (isPlotClean(b.defId, b.gx, b.gy, rot).valid) {
        claimTiles(b);
      } else {
        needsRelocation.push(b);
      }
    }

    if (needsRelocation.length === 0) {
      if (needsFootprintScrub) {
        // Scrub any excess tiles from shrunk footprints (e.g. v6 20x50 -> v7 3x5 or 14x14 -> 3x5)
        for (const chunk of chunks.getAllLoadedChunks()) {
          let modified = false;
          for (let ly = 0; ly < 16; ly++) {
            for (let lx = 0; lx < 16; lx++) {
              const idx = ly * 16 + lx;
              const ref = chunk.buildingRef[idx];
              if (ref <= 0) continue;
              const gx = chunk.cx * 16 + lx;
              const gy = chunk.cy * 16 + ly;
              if (!claimedTiles.has(`${gx}:${gy}`)) {
                chunk.buildingRef[idx] = -1;
                modified = true;
              }
            }
          }
          if (modified) chunks.markChunkModified(chunk.cx, chunk.cy);
        }
        for (const b of state.buildings) {
          stampBuilding(b);
        }
      }
      return notices;
    }

    const needRelocIds = new Set(needsRelocation.map((b) => b.id));
    for (const chunk of chunks.getAllLoadedChunks()) {
      let modified = false;
      for (let i = 0; i < chunk.buildingRef.length; i++) {
        if (needRelocIds.has(chunk.buildingRef[i])) {
          chunk.buildingRef[i] = -1;
          modified = true;
        }
      }
      if (modified) chunks.markChunkModified(chunk.cx, chunk.cy);
    }

    let relocatedCount = 0;
    let refundedCount = 0;
    let refundedCoins = 0;
    const refundedIds = new Set<number>();

    for (const b of needsRelocation) {
      const def = BUILDINGS[b.defId];
      if (!def) continue;
      const curRot: 0 | 1 = b.rotation === 1 ? 1 : 0;
      const altRot: 0 | 1 = curRot === 0 ? 1 : 0;

      // Try alternate rotation on same anchor
      if (isPlotClean(b.defId, b.gx, b.gy, altRot).valid) {
        b.rotation = altRot;
        claimTiles(b);
        stampBuilding(b);
        relocatedCount++;
        const fp = getBuildingFootprint(def, altRot);
        const msg = `Rotated ${def.name} #${b.id} (${fp.width}×${fp.height}) at (${b.gx}, ${b.gy}) to fit cleanly.`;
        notices.push(msg);
        continue;
      }

      // Spiral outward for nearest clean unlocked plot
      let found: { gx: number; gy: number; rot: 0 | 1 } | null = null;
      let bestFallback: { gx: number; gy: number; rot: 0 | 1 } | null = null;
      const maxRadius = Math.max(40, Math.min(72, Math.max(def.width, def.height) * 3 + 24));
      for (let radius = 1; radius <= maxRadius && !found; radius++) {
        for (let dx = -radius; dx <= radius && !found; dx++) {
          for (let dy = -radius; dy <= radius && !found; dy++) {
            if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
            const cx = b.gx + dx;
            const cy = b.gy + dy;
            for (const rot of [curRot, altRot] as const) {
              const check = isPlotClean(b.defId, cx, cy, rot);
              if (!check.valid) continue;
              if (check.touchesRoad) {
                found = { gx: cx, gy: cy, rot };
                break;
              }
              if (!bestFallback) {
                bestFallback = { gx: cx, gy: cy, rot };
              }
            }
          }
        }
        if (bestFallback && radius >= 24) break;
      }

      const picked = found ?? bestFallback;
      if (picked) {
        b.gx = picked.gx;
        b.gy = picked.gy;
        b.rotation = picked.rot;
        b.cityId = chunks.getTileCityId(picked.gx, picked.gy) || b.cityId || state.activeCityId || 1;
        claimTiles(b);
        stampBuilding(b);
        relocatedCount++;
        const fp = getBuildingFootprint(def, picked.rot);
        const msg = `Safely relocated ${def.name} #${b.id} to clear ${fp.width}×${fp.height} plot at (${picked.gx}, ${picked.gy}).`;
        notices.push(msg);
      } else {
        // Issue full fair refund when no valid plot exists
        const refund = BuildingCostCalculator.getCumulativeBuildCost(def, b.level);
        state.coins += refund.coinCost;
        for (const [rid, amt] of Object.entries(refund.materialCost)) {
          if (!amt || amt <= 0) continue;
          const resKey = rid as keyof typeof state.resources;
          if (resKey in state.resources) {
            state.resources[resKey] = (state.resources[resKey] ?? 0) + amt;
          }
        }
        refundedIds.add(b.id);
        TreePlantationSystem.onDemolishBuilding(b.id, state);
        refundedCount++;
        refundedCoins += refund.coinCost;
        const msg = `Refunded ${def.name} #${b.id} (+${refund.coinCost.toLocaleString()} Coins & materials) — unlock more land to rebuild it.`;
        notices.push(msg);
      }
    }

    if (refundedIds.size > 0) {
      state.buildings = state.buildings.filter((b) => !refundedIds.has(b.id));
      ResourceSystem.recalculateCapacities(state);
    }

    if (notices.length > 0) {
      state.pendingMigrationNotices = [...(state.pendingMigrationNotices ?? []), ...notices];
    }

    if (state.lastMigrationReport) {
      state.lastMigrationReport.relocatedCount += relocatedCount;
      state.lastMigrationReport.refundedCount += refundedCount;
      state.lastMigrationReport.refundedCoins += refundedCoins;
      state.lastMigrationReport.buildingsAfter = state.buildings.length;
      state.lastMigrationReport.coinsAfter = state.coins;
      if (notices.length > 0) {
        state.lastMigrationReport.warnings.push(...notices);
      }
    }

    return notices;
  }
}
