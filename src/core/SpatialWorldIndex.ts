import type { BuildingInstance } from './GameState';
import { CHUNK_SIZE, chunkNumKey } from './IsoMath';
import { BUILDINGS, getBuildingFootprint, type BuildingRole } from '../data/buildings.data';

export interface SpatialZoneDensitySample {
  totalNearby: number;
  activeNearby: number;
  residentialActive: number;
  commercialActive: number;
  industrialActive: number;
  agriculturalActive: number;
  civicServiceActive: number;
  recreationalActive: number;
  energyActive: number;
  forestryActive: number;
  nightMarketOrFestivalActive: boolean;
  totalWorkersNearby: number;
}

/**
 * SpatialWorldIndex maintains O(1) chunk-hashed building lookups,
 * role-indexed fast buckets, and zero-allocation range queries for
 * both simulation systems and camera frustum culling.
 */
export class SpatialWorldIndex {
  private readonly chunkBuckets = new Map<number, BuildingInstance[]>();
  private readonly buildingChunkSpan = new Map<number, number[]>();
  private readonly byId = new Map<number, BuildingInstance>();
  private readonly roleBuckets = new Map<BuildingRole, BuildingInstance[]>();
  private readonly smokeBuildings: BuildingInstance[] = [];
  private readonly utilityProducers: BuildingInstance[] = [];
  private readonly roadDependentBuildings: BuildingInstance[] = [];
  private readonly stampSeen = new Map<number, number>();
  private queryEpoch = 1;

  public clear(): void {
    this.chunkBuckets.clear();
    this.buildingChunkSpan.clear();
    this.byId.clear();
    this.roleBuckets.clear();
    this.smokeBuildings.length = 0;
    this.utilityProducers.length = 0;
    this.roadDependentBuildings.length = 0;
    this.stampSeen.clear();
    this.queryEpoch = 1;
  }

  public rebuild(buildings: readonly BuildingInstance[]): void {
    this.clear();
    for (let i = 0; i < buildings.length; i++) {
      this.insert(buildings[i]);
    }
  }

  public insert(b: BuildingInstance): void {
    if (this.byId.has(b.id)) {
      this.remove(b.id);
    }
    this.byId.set(b.id, b);

    const def = BUILDINGS[b.defId];
    const fp = def
      ? getBuildingFootprint(def, b.rotation ?? 0)
      : { width: 1, height: 1 };
    const minCx = Math.floor(b.gx / CHUNK_SIZE);
    const maxCx = Math.floor((b.gx + fp.width - 1) / CHUNK_SIZE);
    const minCy = Math.floor(b.gy / CHUNK_SIZE);
    const maxCy = Math.floor((b.gy + fp.height - 1) / CHUNK_SIZE);

    const span: number[] = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = chunkNumKey(cx, cy);
        let list = this.chunkBuckets.get(key);
        if (!list) {
          list = [];
          this.chunkBuckets.set(key, list);
        }
        list.push(b);
        span.push(key);
      }
    }
    this.buildingChunkSpan.set(b.id, span);

    if (def) {
      if (def.role) {
        let rb = this.roleBuckets.get(def.role);
        if (!rb) {
          rb = [];
          this.roleBuckets.set(def.role, rb);
        }
        rb.push(b);
      }
      if (def.hasSmoke) {
        this.smokeBuildings.push(b);
      }
      if ((def.powerOutput ?? 0) > 0 || (def.waterOutput ?? 0) > 0) {
        this.utilityProducers.push(b);
      }
      if (def.requiresRoad) {
        this.roadDependentBuildings.push(b);
      }
    }
  }

  public remove(buildingId: number): void {
    const existing = this.byId.get(buildingId);
    if (!existing) return;
    this.byId.delete(buildingId);

    const span = this.buildingChunkSpan.get(buildingId);
    if (span) {
      for (let i = 0; i < span.length; i++) {
        const key = span[i];
        const list = this.chunkBuckets.get(key);
        if (!list) continue;
        this.swapRemove(list, buildingId);
        if (list.length === 0) {
          this.chunkBuckets.delete(key);
        }
      }
      this.buildingChunkSpan.delete(buildingId);
    }

    const def = BUILDINGS[existing.defId];
    if (def) {
      if (def.role) {
        const rb = this.roleBuckets.get(def.role);
        if (rb) this.swapRemove(rb, buildingId);
      }
      if (def.hasSmoke) this.swapRemove(this.smokeBuildings, buildingId);
      if ((def.powerOutput ?? 0) > 0 || (def.waterOutput ?? 0) > 0) {
        this.swapRemove(this.utilityProducers, buildingId);
      }
      if (def.requiresRoad) this.swapRemove(this.roadDependentBuildings, buildingId);
    }
  }

  public update(b: BuildingInstance): void {
    this.remove(b.id);
    this.insert(b);
  }

  public getById(id: number): BuildingInstance | undefined {
    return this.byId.get(id);
  }

  public getByRole(role: BuildingRole): readonly BuildingInstance[] {
    return this.roleBuckets.get(role) ?? EMPTY_LIST;
  }

  public getFirstByRole(role: BuildingRole): BuildingInstance | null {
    const list = this.roleBuckets.get(role);
    return list && list.length > 0 ? list[0] : null;
  }

  public getSmokeBuildings(): readonly BuildingInstance[] {
    return this.smokeBuildings;
  }

  public getUtilityProducers(): readonly BuildingInstance[] {
    return this.utilityProducers;
  }

  public getRoadDependentBuildings(): readonly BuildingInstance[] {
    return this.roadDependentBuildings;
  }

  /**
   * Appends deduplicated BuildingInstance references overlapping [minCx..maxCx, minCy..maxCy]
   * into `out` (clears `out` first). Zero internal allocations after warmup.
   */
  public queryChunkRange(
    minCx: number,
    maxCx: number,
    minCy: number,
    maxCy: number,
    out: BuildingInstance[]
  ): BuildingInstance[] {
    out.length = 0;
    const epoch = this.nextEpoch();
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.chunkBuckets.get(chunkNumKey(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const b = bucket[i];
          if (this.stampSeen.get(b.id) === epoch) continue;
          this.stampSeen.set(b.id, epoch);
          out.push(b);
        }
      }
    }
    return out;
  }

  /**
   * Appends deduplicated buildings overlapping a tile bounding box into `out`.
   */
  public queryTileBox(
    minGx: number,
    maxGx: number,
    minGy: number,
    maxGy: number,
    out: BuildingInstance[]
  ): BuildingInstance[] {
    const minCx = Math.floor(minGx / CHUNK_SIZE);
    const maxCx = Math.floor(maxGx / CHUNK_SIZE);
    const minCy = Math.floor(minGy / CHUNK_SIZE);
    const maxCy = Math.floor(maxGy / CHUNK_SIZE);
    out.length = 0;
    const epoch = this.nextEpoch();
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.chunkBuckets.get(chunkNumKey(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const b = bucket[i];
          if (this.stampSeen.get(b.id) === epoch) continue;
          const def = BUILDINGS[b.defId];
          const fp = def ? getBuildingFootprint(def, b.rotation ?? 0) : { width: 1, height: 1 };
          if (
            b.gx + fp.width - 1 < minGx ||
            b.gx > maxGx ||
            b.gy + fp.height - 1 < minGy ||
            b.gy > maxGy
          ) {
            continue;
          }
          this.stampSeen.set(b.id, epoch);
          out.push(b);
        }
      }
    }
    return out;
  }

  /**
   * Samples camera-local zone composition & activity density using chunk buckets (O(local)).
   */
  public sampleZoneDensity(
    centerGx: number,
    centerGy: number,
    radiusTiles: number,
    out: SpatialZoneDensitySample
  ): SpatialZoneDensitySample {
    out.totalNearby = 0;
    out.activeNearby = 0;
    out.residentialActive = 0;
    out.commercialActive = 0;
    out.industrialActive = 0;
    out.agriculturalActive = 0;
    out.civicServiceActive = 0;
    out.recreationalActive = 0;
    out.energyActive = 0;
    out.forestryActive = 0;
    out.nightMarketOrFestivalActive = false;
    out.totalWorkersNearby = 0;

    const minGx = Math.floor(centerGx - radiusTiles);
    const maxGx = Math.ceil(centerGx + radiusTiles);
    const minGy = Math.floor(centerGy - radiusTiles);
    const maxGy = Math.ceil(centerGy + radiusTiles);
    const minCx = Math.floor(minGx / CHUNK_SIZE);
    const maxCx = Math.floor(maxGx / CHUNK_SIZE);
    const minCy = Math.floor(minGy / CHUNK_SIZE);
    const maxCy = Math.floor(maxGy / CHUNK_SIZE);
    const epoch = this.nextEpoch();

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.chunkBuckets.get(chunkNumKey(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const b = bucket[i];
          if (this.stampSeen.get(b.id) === epoch) continue;
          this.stampSeen.set(b.id, epoch);

          const def = BUILDINGS[b.defId];
          if (!def) continue;
          const fp = getBuildingFootprint(def, b.rotation ?? 0);
          const bCenterX = b.gx + fp.width * 0.5;
          const bCenterY = b.gy + fp.height * 0.5;
          if (
            Math.abs(bCenterX - centerGx) > radiusTiles + fp.width * 0.5 ||
            Math.abs(bCenterY - centerGy) > radiusTiles + fp.height * 0.5
          ) {
            continue;
          }

          out.totalNearby++;
          if (b.status !== 'active') continue;
          out.activeNearby++;
          out.totalWorkersNearby += b.assignedWorkers;

          if (def.category === 'residential') out.residentialActive++;
          else if (def.category === 'commercial') out.commercialActive++;
          else if (def.category === 'industrial' || def.category === 'production') {
            if (def.isAutomatedTreePlantation || def.role === 'forestry_estate') {
              out.forestryActive++;
            } else {
              out.industrialActive++;
            }
          } else if (def.category === 'agricultural') out.agriculturalActive++;
          else if (def.category === 'recreational') out.recreationalActive++;
          else if (def.category === 'energy') out.energyActive++;
          else if (
            def.category === 'government' ||
            def.category === 'educational' ||
            def.category === 'healthcare' ||
            def.category === 'transportation' ||
            def.category === 'storage'
          ) {
            out.civicServiceActive++;
          }

          if (
            def.role === 'festival_hub' ||
            (def.nightActivityBonus ?? 1) > 1.2
          ) {
            out.nightMarketOrFestivalActive = true;
          }
        }
      }
    }

    return out;
  }

  private nextEpoch(): number {
    this.queryEpoch += 1;
    if (this.queryEpoch > 2_000_000_000) {
      this.stampSeen.clear();
      this.queryEpoch = 1;
    }
    return this.queryEpoch;
  }

  private swapRemove(arr: BuildingInstance[], id: number): void {
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].id === id) {
        const last = arr.pop()!;
        if (i < arr.length) {
          arr[i] = last;
        }
        return;
      }
    }
  }
}

const EMPTY_LIST: readonly BuildingInstance[] = [];
