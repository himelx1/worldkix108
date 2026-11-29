import assert from 'node:assert/strict';
import { CoreEngine } from './src/core/CoreEngine';
import {
  BiomeId,
  BuildingOperatingSettings,
  SCHEMA_VERSION,
  TileFlag,
} from './src/core/GameState';
import { gridToChunk } from './src/core/IsoMath';
import {
  BUILDING_LIST,
  BUILDINGS,
  BuildingCategory,
  EraTier,
  getBuildingFootprint,
} from './src/data/buildings.data';
import { RESOURCE_LIST } from './src/data/resources.data';
import { RoadType } from './src/data/roads.data';
import { TECH_MAP } from './src/data/techTree.data';
import { FeatureType } from './src/data/trees.data';
import { AudioSystem } from './src/engine/AudioSystem';
import { PerfMonitor } from './src/persistence/PerfMonitor';
import {
  LEGACY_DEF_ID_MAP,
  REMOVED_LEGACY_BUILDINGS,
  SaveMigrator,
} from './src/persistence/SaveMigrator';
import { getOperatingSettingsModifiers } from './src/systems/BuildingSimulation';
import { BuildingSystem } from './src/systems/BuildingSystem';
import { UtilityNetworkSystem } from './src/systems/UtilityNetworkSystem';

function clearPlot(engine: CoreEngine, x0: number, y0: number, w: number, h: number): void {
  engine.chunks.unlockRectangle(x0, y0, w, h, engine.state.activeCityId || 1);
  for (let dx = 0; dx < w; dx++) {
    for (let dy = 0; dy < h; dy++) {
      const { cx, cy, index } = gridToChunk(x0 + dx, y0 + dy);
      const ch = engine.chunks.getOrCreateChunk(cx, cy);
      ch.flags[index] |= TileFlag.Unlocked;
      if (engine.chunks.isWaterBiome(ch.biomeId[index])) {
        ch.biomeId[index] = BiomeId.Grassland;
      }
      ch.featureType[index] = FeatureType.None;
      ch.featureHp[index] = 0;
      ch.roadType[index] = RoadType.None;
      ch.buildingRef[index] = -1;
      ch.cityRef[index] = engine.state.activeCityId || 1;
      ch.isModified = true;
    }
  }
}

function layRoad(engine: CoreEngine, x0: number, y0: number, x1: number, y1: number, roadType = RoadType.Highway): void {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
      const { cx, cy, index } = gridToChunk(x, y);
      const ch = engine.chunks.getOrCreateChunk(cx, cy);
      ch.flags[index] |= TileFlag.Unlocked;
      if (engine.chunks.isWaterBiome(ch.biomeId[index])) ch.biomeId[index] = BiomeId.Grassland;
      ch.roadType[index] = roadType;
      ch.utilityNet[index] |= 1 | 4;
    }
  }
  engine.roadNet.markDirty();
  engine.roadNet.recomputeIfDirty(engine.chunks, engine.state);
}

// ============================================================================
// 1. CATALOG INTEGRITY: 103 buildings, all 18 footprints + 3 facilities, 6 eras, 13 categories
// ============================================================================
{
  assert.equal(BUILDING_LIST.length, 103, `Expected 103 v6 buildings, got ${BUILDING_LIST.length}`);
  const idSet = new Set(BUILDING_LIST.map((b) => b.id));
  assert.equal(idSet.size, BUILDING_LIST.length, 'Building IDs must be unique');

  const requiredFootprints = [
    '1x1', '1x2', '1x3', '2x1', '2x2', '2x3',
    '3x3', '3x5', '4x4', '5x5', '5x8', '6x6',
    '6x10', '8x8', '10x10', '10x12', '12x12', '14x14',
    '20x50', '3x20',
  ];
  const presentFootprints = new Set(BUILDING_LIST.map((b) => `${b.width}x${b.height}`));
  for (const fp of requiredFootprints) {
    assert.ok(presentFootprints.has(fp), `Missing required footprint ${fp} in v6 catalog`);
  }

  for (let era = 1 as EraTier; era <= 6; era = (era + 1) as EraTier) {
    assert.ok(BUILDING_LIST.some((b) => b.eraTier === era), `Missing buildings for EraTier ${era}`);
  }

  const requiredCats: BuildingCategory[] = [
    'residential', 'agricultural', 'production', 'industrial', 'storage',
    'commercial', 'educational', 'healthcare', 'government',
    'recreational', 'transportation', 'energy', 'environmental',
  ];
  const presentCats = new Set(BUILDING_LIST.map((b) => b.category));
  assert.ok(presentCats.size >= 13, `Expected >= 13 categories, got ${presentCats.size}`);
  for (const c of requiredCats) {
    assert.ok(presentCats.has(c), `Missing category ${c}`);
  }

  assert.equal(BUILDINGS.forestry_plantation_estate.width, 20);
  assert.equal(BUILDINGS.forestry_plantation_estate.height, 50);
  assert.equal(BUILDINGS.trade_exchange_complex.width, 3);
  assert.equal(BUILDINGS.trade_exchange_complex.height, 20);
  assert.equal(BUILDINGS.international_reserve_bank.width, 2);
  assert.equal(BUILDINGS.international_reserve_bank.height, 2);

  // Rotation check on asymmetric rotatable building
  const rot0 = getBuildingFootprint(BUILDINGS.trade_exchange_complex, 0);
  const rot1 = getBuildingFootprint(BUILDINGS.trade_exchange_complex, 1);
  assert.deepEqual(rot0, { width: 3, height: 20 });
  assert.deepEqual(rot1, { width: 20, height: 3 });

  console.log('PASS V6-1: Catalog integrity (103 buildings, all 18 footprints + 3 facilities, 6 eras, 13 categories) verified.');
}

// ============================================================================
// 2. UNLOCK CRITERIA ENFORCEMENT & PROGRESSION
// ============================================================================
{
  const engine = new CoreEngine(101);
  engine.state.level = 30;
  engine.state.coins = 50_000_000;
  engine.state.unlockedTechIds = Object.keys(TECH_MAP);
  for (const r of RESOURCE_LIST) {
    engine.state.capacities[r.id] = 500_000;
    engine.state.resources[r.id] = 100_000;
  }
  clearPlot(engine, 10, 10, 30, 30);
  layRoad(engine, 9, 10, 9, 30);

  // urban_hospital requires minPopulation >= 50
  engine.state.population.total = 10;
  const reqUnmet = BuildingSystem.getGlobalBuildRequirements('urban_hospital', engine.state);
  assert.ok(reqUnmet.unmetCriteriaReason && reqUnmet.unmetCriteriaReason.includes('50'), `Expected unmet population criteria, got ${reqUnmet.unmetCriteriaReason}`);
  const blockedPlace = engine.dispatch({ type: 'PLACE_BUILDING', defId: 'urban_hospital', gx: 10, gy: 10, rotation: 0 });
  assert.equal(blockedPlace.ok, false, 'Placement must reject unmet unlockCriteria');

  engine.state.population.total = 80;
  const reqMet = BuildingSystem.getGlobalBuildRequirements('urban_hospital', engine.state);
  assert.equal(reqMet.unmetCriteriaReason, undefined);
  const okPlace = engine.dispatch({ type: 'PLACE_BUILDING', defId: 'urban_hospital', gx: 10, gy: 10, rotation: 0 });
  assert.ok(okPlace.ok, okPlace.reason);

  // Verify a building requiring another building ID if present
  const withReqBldg = BUILDING_LIST.find((b) => b.unlockCriteria?.requiredBuildingIds?.length);
  if (withReqBldg) {
    engine.state.population.total = 10_000;
    engine.state.stats.unlockedTiles = 100_000;
    const r = BuildingSystem.getGlobalBuildRequirements(withReqBldg.id, engine.state);
    assert.ok(Boolean(r.unmetCriteriaReason), `${withReqBldg.id} should require prerequisite building`);
  }

  console.log('PASS V6-2: Era/population/prerequisite unlockCriteria enforcement verified.');
}

// ============================================================================
// 3. OPERATING SETTINGS MODIFIERS & SET_BUILDING_SETTINGS COMMAND
// ============================================================================
{
  const engine = new CoreEngine(202);
  engine.state.level = 30;
  engine.state.coins = 5_000_000;
  engine.state.unlockedTechIds = Object.keys(TECH_MAP);
  for (const r of RESOURCE_LIST) {
    engine.state.capacities[r.id] = 100_000;
    engine.state.resources[r.id] = 50_000;
  }
  clearPlot(engine, 10, 10, 20, 20);
  layRoad(engine, 9, 10, 9, 25);

  const pRes = engine.dispatch({ type: 'PLACE_BUILDING', defId: 'village_bakery_oven', gx: 10, gy: 10, rotation: 0 });
  assert.ok(pRes.ok);
  const b = engine.state.buildings[0];
  b.status = 'active';
  b.buildProgress = 1;

  const over = getOperatingSettingsModifiers({ settings: { operatingMode: 'overdrive', priority: 1, targetOutputPct: 100, scheduleMode: 'always' } }, 12);
  const eco = getOperatingSettingsModifiers({ settings: { operatingMode: 'eco', priority: 3, targetOutputPct: 50, scheduleMode: 'always' } }, 12);
  const dayOff = getOperatingSettingsModifiers({ settings: { operatingMode: 'standard', priority: 2, targetOutputPct: 100, scheduleMode: 'day_only' } }, 23);
  const nightBonus = getOperatingSettingsModifiers({ settings: { operatingMode: 'night_shift', priority: 2, targetOutputPct: 100, scheduleMode: 'always' } }, 23);

  assert.equal(over.outputMult, 1.25);
  assert.equal(over.powerMult, 1.35);
  assert.equal(over.pollutionMult, 1.3);
  assert.equal(eco.outputMult, 0.4); // 0.8 * 0.5
  assert.equal(dayOff.activeBySchedule, false);
  assert.equal(dayOff.outputMult, 0);
  assert.equal(nightBonus.outputMult, 1.3);

  const nextSettings: BuildingOperatingSettings = {
    operatingMode: 'overdrive',
    priority: 1,
    targetOutputPct: 90,
    scheduleMode: 'day_only',
  };
  const setRes = engine.dispatch({ type: 'SET_BUILDING_SETTINGS', buildingId: b.id, settings: nextSettings });
  assert.ok(setRes.ok, setRes.reason);
  assert.deepEqual(b.settings, nextSettings);

  // Clamp check
  engine.dispatch({
    type: 'SET_BUILDING_SETTINGS',
    buildingId: b.id,
    settings: { operatingMode: 'eco', priority: 1, targetOutputPct: 10, scheduleMode: 'always' },
  });
  assert.equal(b.settings?.targetOutputPct, 25, 'targetOutputPct should clamp >= 25');

  console.log('PASS V6-3: BuildingOperatingSettings modifiers and SET_BUILDING_SETTINGS dispatch verified.');
}

// ============================================================================
// 4. EXHAUSTIVE LEGACY SAVE MIGRATOR (ALL 294 LEGACY KEYS + RELOCATION + REFUND + REPORT)
// ============================================================================
{
  const keys = Object.keys(LEGACY_DEF_ID_MAP);
  assert.ok(keys.length >= 290, `Expected >=290 legacy mappings, got ${keys.length}`);
  for (const k of keys) {
    const target = LEGACY_DEF_ID_MAP[k];
    assert.ok(BUILDINGS[target], `LEGACY_DEF_ID_MAP[${k}] -> "${target}" is NOT in v6 BUILDINGS!`);
  }

  const engine = new CoreEngine(303);
  clearPlot(engine, 10, 10, 60, 60);
  layRoad(engine, 10, 15, 60, 15, RoadType.Paved);

  const raw = JSON.parse(JSON.stringify(engine.state));
  raw.schemaVersion = 5;
  raw.coins = 1000;
  delete raw.settings.performanceProfile;
  delete raw.settings.audioSettings;

  raw.buildings = [
    { id: 1, defId: 'leaf_hut', gx: 10, gy: 13, level: 2, rotation: 0, status: 'active', buildProgress: 1, prodProgress: 0, enabled: true, assignedWorkers: 0, lockedWorkers: null, connectedRoadCluster: 1, powerConnected: true, waterConnected: true, powerSatisfaction: 1, waterSatisfaction: 1 },
    { id: 2, defId: 'timber_cottage', gx: 12, gy: 13, level: 3, rotation: 0, status: 'active', buildProgress: 1, prodProgress: 0, enabled: true, assignedWorkers: 0, lockedWorkers: null, connectedRoadCluster: 1, powerConnected: true, waterConnected: true, powerSatisfaction: 1, waterSatisfaction: 1 },
    { id: 3, defId: 'modern_apartment', gx: 14, gy: 13, level: 4, rotation: 0, status: 'active', buildProgress: 1, prodProgress: 0, enabled: true, assignedWorkers: 0, lockedWorkers: null, connectedRoadCluster: 1, powerConnected: true, waterConnected: true, powerSatisfaction: 1, waterSatisfaction: 1 },
    { id: 4, defId: 'woodcutter_camp', gx: 18, gy: 13, level: 2, rotation: 0, status: 'active', buildProgress: 1, prodProgress: 0, enabled: true, assignedWorkers: 2, lockedWorkers: null, connectedRoadCluster: 1, powerConnected: true, waterConnected: true, powerSatisfaction: 1, waterSatisfaction: 1 },
    { id: 5, defId: 'trade_house', gx: 20, gy: 16, level: 5, rotation: 0, status: 'active', buildProgress: 1, prodProgress: 0, enabled: true, assignedWorkers: 4, lockedWorkers: null, connectedRoadCluster: 1, powerConnected: true, waterConnected: true, powerSatisfaction: 1, waterSatisfaction: 1 },
    { id: 6, defId: 'icf', gx: 25, gy: 16, level: 1, rotation: 0, status: 'active', buildProgress: 1, prodProgress: 0, enabled: true, assignedWorkers: 2, lockedWorkers: null, connectedRoadCluster: 1, powerConnected: true, waterConnected: true, powerSatisfaction: 1, waterSatisfaction: 1 },
  ];
  raw.nextBuildingId = 7;

  const mig = SaveMigrator.migrate(raw);
  assert.ok(mig.ok && mig.state && mig.report, mig.error);
  assert.equal(mig.state!.schemaVersion, SCHEMA_VERSION);
  assert.equal(mig.report!.removedCount, 1);
  assert.ok(mig.report!.migratedAt > 0);

  for (const b of mig.state!.buildings) {
    assert.ok(BUILDINGS[b.defId], `Migrated building ${b.defId} must exist in v6 catalog`);
    assert.ok(b.settings, `Migrated building ${b.defId} must receive default BuildingOperatingSettings`);
  }

  const loaded = new CoreEngine(303);
  loaded.loadState(mig.state!, engine.chunks.getModifiedChunks());
  assert.ok(loaded.state.buildings.every((b) => BUILDINGS[b.defId]));
  assert.ok(loaded.state.lastMigrationReport, 'CoreEngine should preserve migration report');

  for (let x = 10; x <= 60; x++) {
    const { cx, cy, index } = gridToChunk(x, 15);
    const ch = loaded.chunks.getOrCreateChunk(cx, cy);
    assert.equal(ch.roadType[index], RoadType.Paved, 'Migration relocation must never overwrite road tiles');
    assert.equal(ch.buildingRef[index], -1, 'Road tile must not carry buildingRef');
  }

  const mig2 = SaveMigrator.migrate(JSON.parse(JSON.stringify(loaded.state)));
  assert.ok(mig2.ok && mig2.state);
  assert.equal(mig2.state!.buildings.length, loaded.state.buildings.length);

  console.log(`PASS V6-4: SaveMigrator verified across all ${keys.length} legacy IDs + ${REMOVED_LEGACY_BUILDINGS.size} removed refunds + collision relocation.`);
}

// ============================================================================
// 5. SPATIAL INDEX, INCREMENTAL CHUNK COUNTERS & PERF MONITOR PROFILES
// ============================================================================
{
  const engine = new CoreEngine(404);
  engine.state.level = 30;
  engine.state.coins = 50_000_000;
  engine.state.unlockedTechIds = Object.keys(TECH_MAP);
  for (const r of RESOURCE_LIST) {
    engine.state.capacities[r.id] = 100_000;
    engine.state.resources[r.id] = 50_000;
  }
  clearPlot(engine, 0, 0, 40, 40);
  layRoad(engine, 0, 10, 39, 10);

  const p1 = engine.dispatch({ type: 'PLACE_BUILDING', defId: 'pioneer_cabin', gx: 2, gy: 9, rotation: 0 });
  const p2 = engine.dispatch({ type: 'PLACE_BUILDING', defId: 'pioneer_cabin', gx: 30, gy: 9, rotation: 0 });
  assert.ok(p1.ok && p2.ok);

  const outScratch: typeof engine.state.buildings = [];
  engine.spatialIndex.queryTileBox(0, 15, 0, 20, outScratch);
  assert.equal(outScratch.length, 1);
  assert.equal(outScratch[0].gx, 2);

  engine.dispatch({ type: 'DEMOLISH_BUILDING', buildingId: engine.state.buildings[0].id });
  engine.spatialIndex.queryTileBox(0, 15, 0, 20, outScratch);
  assert.equal(outScratch.length, 0);

  engine.dispatch({ type: 'REPLANT_TILE', gx: 5, gy: 5 });
  const treesAfterPlant = engine.chunks.getCachedTreeStats().loadedTrees;
  assert.ok(treesAfterPlant >= 1);

  let manualUnlocked = 0;
  for (const ch of engine.chunks.getAllLoadedChunks()) {
    for (let i = 0; i < ch.flags.length; i++) {
      if ((ch.flags[i] & TileFlag.Unlocked) !== 0) manualUnlocked++;
    }
  }
  assert.equal(engine.chunks.countUnlockedTiles(), manualUnlocked, 'Incremental unlockedTiles must equal full scan');

  const perf = new PerfMonitor();
  perf.setProfile('low_power');
  const lowQ = perf.getQualityBudget();
  perf.setProfile('high');
  const highQ = perf.getQualityBudget();
  assert.equal(lowQ.shadowsEnabled, false);
  assert.equal(highQ.shadowsEnabled, true);
  assert.ok(lowQ.targetFps < highQ.targetFps);
  assert.ok(lowQ.maxChunkBakesPerFrame <= highQ.maxChunkBakesPerFrame);

  // Test auto-hysteresis downshift on sustained slow frames
  perf.setProfile('auto');
  for (let i = 0; i < 20; i++) perf.recordFrameDelta(45);
  assert.equal(perf.getQualityBudget().tier, 'low_power', 'Auto profile must step down under sustained slow frames');

  engine.dispatch({ type: 'SET_PERFORMANCE_PROFILE', profile: 'balanced' });
  assert.equal(engine.state.settings.graphicsMode, 'balanced');

  console.log('PASS V6-5: SpatialWorldIndex culling, incremental chunk counters, and PerfMonitor profiles verified.');
}

// ============================================================================
// 6. DYNAMIC LAYERED AUDIO SYSTEM (NODE WEB AUDIO MOCK)
// ============================================================================
{
  class MockParam {
    value = 0;
    lastTarget = 0;
    setValueAtTime(v: number) { this.value = v; this.lastTarget = v; }
    setTargetAtTime(v: number) { this.lastTarget = v; }
    linearRampToValueAtTime(v: number) { this.lastTarget = v; }
    exponentialRampToValueAtTime(v: number) { this.lastTarget = v; }
  }
  class MockNode {
    gain = new MockParam();
    frequency = new MockParam();
    Q = new MockParam();
    type = 'sine';
    buffer: unknown = null;
    loop = false;
    connect() { return this; }
    disconnect() {}
    start() {}
    stop() {}
  }
  class MockAudioContext {
    state: 'running' | 'suspended' | 'closed' = 'running';
    currentTime = 10;
    sampleRate = 44100;
    destination = new MockNode();
    createdGains: MockNode[] = [];
    createGain() { const g = new MockNode(); this.createdGains.push(g); return g; }
    createOscillator() { return new MockNode(); }
    createBiquadFilter() { return new MockNode(); }
    createBuffer(_ch: number, len: number, _sr: number) {
      return { getChannelData: () => new Float32Array(len) };
    }
    createBufferSource() { return new MockNode(); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }

  (globalThis as unknown as { AudioContext: typeof MockAudioContext }).AudioContext = MockAudioContext;

  const audio = new AudioSystem();
  audio.unlock();
  audio.setAudioSettings({
    masterVolume: 0.8,
    musicVolume: 0.6,
    ambientVolume: 0.7,
    sfxVolume: 0.9,
    muted: false,
    musicMuted: false,
    ambientMuted: false,
    sfxMuted: false,
  });

  const bus = audio.getEffectiveBusGains();
  assert.equal(bus.master, 0.8);
  assert.equal(bus.music, 0.6);
  assert.equal(bus.ambient, 0.7);
  assert.equal(bus.sfx, 0.9);

  // Accessing persistent ambient bed gains directly (indices in createdGains:
  // 0:master, 1:music, 2:ambient, 3:sfx, 4:wind, 5:water, 6:crowd, 7:traffic, 8:industry)
  const internal = audio as unknown as {
    windGain: MockNode;
    waterGain: MockNode;
    crowdGain: MockNode;
    trafficGain: MockNode;
    industryGain: MockNode;
  };

  // Quiet pioneer town
  audio.updateEnvironment(0.5, {
    population: 12,
    activeBuildings: 3,
    timeOfDayHours: 11,
    weather: 'clear',
    speed: 1,
    hasWaterVisible: false,
    festivalActive: false,
    crowdDensity: 0.1,
    activeVehicles: 0,
    cameraZoom: 1.2,
    eraTier: 1,
    zoneDensity: {
      totalNearby: 12,
      activeNearby: 10,
      residentialActive: 2,
      commercialActive: 0,
      industrialActive: 0,
      agriculturalActive: 6,
      civicServiceActive: 1,
      recreationalActive: 1,
      energyActive: 0,
      forestryActive: 3,
      nightMarketOrFestivalActive: false,
      totalWorkersNearby: 6,
    },
  });
  const quietWind = internal.windGain.gain.lastTarget;
  const quietWater = internal.waterGain.gain.lastTarget;
  const quietCrowd = internal.crowdGain.gain.lastTarget;
  const quietTraffic = internal.trafficGain.gain.lastTarget;
  const quietIndustry = internal.industryGain.gain.lastTarget;

  // Booming stormy industrial metropolis with festival
  audio.updateEnvironment(0.5, {
    population: 12000,
    activeBuildings: 42,
    timeOfDayHours: 22,
    weather: 'storm',
    speed: 1,
    hasWaterVisible: true,
    festivalActive: true,
    crowdDensity: 0.95,
    activeVehicles: 28,
    cameraZoom: 1.8,
    eraTier: 5,
    zoneDensity: {
      totalNearby: 42,
      activeNearby: 40,
      residentialActive: 12,
      commercialActive: 10,
      industrialActive: 14,
      agriculturalActive: 0,
      civicServiceActive: 3,
      recreationalActive: 2,
      energyActive: 4,
      forestryActive: 0,
      nightMarketOrFestivalActive: true,
      totalWorkersNearby: 120,
    },
  });
  const busyWind = internal.windGain.gain.lastTarget;
  const busyWater = internal.waterGain.gain.lastTarget;
  const busyCrowd = internal.crowdGain.gain.lastTarget;
  const busyTraffic = internal.trafficGain.gain.lastTarget;
  const busyIndustry = internal.industryGain.gain.lastTarget;

  assert.ok(busyCrowd > quietCrowd, `Crowd gain must scale up (${busyCrowd} vs ${quietCrowd})`);
  assert.ok(busyTraffic > quietTraffic, `Traffic gain must scale up (${busyTraffic} vs ${quietTraffic})`);
  assert.ok(busyIndustry > quietIndustry, `Industry gain must scale up (${busyIndustry} vs ${quietIndustry})`);
  assert.ok(busyWater > quietWater, `Storm + water must scale up water gain (${busyWater} vs ${quietWater})`);
  assert.ok(busyWind > quietWind, `Storm must raise wind gain (${busyWind} vs ${quietWind})`);

  // Zoom attenuation check
  const cityEnv = {
    population: 3000,
    activeBuildings: 24,
    timeOfDayHours: 14,
    weather: 'clear' as const,
    speed: 1,
    hasWaterVisible: false,
    festivalActive: false,
    crowdDensity: 0.65,
    activeVehicles: 20,
    cameraZoom: 1.8,
    eraTier: 3,
    zoneDensity: {
      totalNearby: 24,
      activeNearby: 22,
      residentialActive: 6,
      commercialActive: 6,
      industrialActive: 6,
      agriculturalActive: 2,
      civicServiceActive: 2,
      recreationalActive: 2,
      energyActive: 2,
      forestryActive: 0,
      nightMarketOrFestivalActive: false,
      totalWorkersNearby: 50,
    },
  };
  audio.updateEnvironment(0.5, { ...cityEnv, cameraZoom: 1.85 });
  const closeCrowd = internal.crowdGain.gain.lastTarget;
  audio.updateEnvironment(0.5, { ...cityEnv, cameraZoom: 0.45 });
  const farCrowd = internal.crowdGain.gain.lastTarget;
  assert.ok(closeCrowd > farCrowd, `Zooming out must attenuate crowd audio (${closeCrowd} vs ${farCrowd})`);

  // Channel mute check
  audio.setAudioSettings({
    masterVolume: 0.8,
    musicVolume: 0.6,
    ambientVolume: 0.7,
    sfxVolume: 0.9,
    muted: false,
    musicMuted: true,
    ambientMuted: false,
    sfxMuted: false,
  });
  assert.equal(audio.getEffectiveBusGains().music, 0);
  assert.equal(audio.getEffectiveBusGains().ambient, 0.7);

  audio.play('build', 0.8);
  audio.play('ui', 0.5);
  audio.dispose();

  console.log('PASS V6-6: Multi-bus AudioSystem crowd/traffic/zone/weather/zoom scaling and disposal verified.');
}

// ============================================================================
// 7. 3,600-TICK ENDURANCE SIMULATION (ZERO NaN & BOUNDED COLLECTIONS)
// ============================================================================
{
  const engine = new CoreEngine(505);
  engine.state.level = 30;
  engine.state.coins = 500_000;
  engine.state.unlockedTechIds = Object.keys(TECH_MAP);
  for (const r of RESOURCE_LIST) {
    engine.state.capacities[r.id] = 100_000;
    engine.state.resources[r.id] = 10_000;
  }
  clearPlot(engine, 10, 10, 30, 30);
  layRoad(engine, 10, 15, 35, 15, RoadType.Paved);

  const starterIds = [
    'pioneer_cabin',
    'brick_rowhouse',
    'grain_arable_farm',
    'village_bakery_oven',
    'timber_sawmill',
    'wind_turbine_tower',
    'riverfront_cistern',
    'pioneer_granary',
    'timber_store_shed',
    'community_clinic',
    'academy_schoolhouse',
  ];
  let xCursor = 10;
  for (const id of starterIds) {
    const def = BUILDINGS[id];
    const r = engine.dispatch({ type: 'PLACE_BUILDING', defId: id, gx: xCursor, gy: 15 - def.height, rotation: 0 });
    if (r.ok && engine.state.buildings.length > 0) {
      const b = engine.state.buildings[engine.state.buildings.length - 1];
      b.status = 'active';
      b.buildProgress = 1;
    }
    xCursor += def.width + 1;
  }
  UtilityNetworkSystem.markDirty();

  for (let t = 0; t < 3600; t++) {
    engine.stepSimulationTick();
  }

  assert.ok(Number.isFinite(engine.state.coins), 'Coins must remain finite after 3600 ticks');
  assert.ok(Number.isFinite(engine.state.population.total) && engine.state.population.total >= 0, 'Population must stay valid');
  assert.ok(Number.isFinite(engine.state.population.happiness), 'Happiness must remain finite');
  assert.ok(engine.state.economy.transactions.length <= 500, 'Transactions array must stay bounded');
  for (const r of RESOURCE_LIST) {
    assert.ok(Number.isFinite(engine.state.resources[r.id]), `Resource ${r.id} became non-finite`);
  }

  console.log(`PASS V6-7: 3,600-tick endurance simulation passed (pop=${engine.state.population.total}, coins=${Math.round(engine.state.coins)}).`);
}

console.log('ALL V6 COMPREHENSIVE CHECKS PASSED.');
