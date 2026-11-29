import type { GraphicsPerformanceProfile } from '../core/GameState';

export type ResolvedQualityTier = 'high' | 'balanced' | 'low_power';

export interface AdaptiveQualityBudget {
  tier: ResolvedQualityTier;
  targetFps: number;
  maxChunkBakesPerFrame: number;
  particleScale: number;
  crowdDrawCap: number;
  vehicleDrawCap: number;
  shadowsEnabled: boolean;
  waterShimmerEnabled: boolean;
}

export interface PerfMetrics {
  fps: number;
  frameTimeP95Ms: number;
  simTickMs: number;
  loadedChunks: number;
  lowPowerActive: boolean;
  activeTier: ResolvedQualityTier;
  targetFps: number;
}

const TIER_BUDGETS: Record<ResolvedQualityTier, AdaptiveQualityBudget> = {
  high: {
    tier: 'high',
    targetFps: 60,
    maxChunkBakesPerFrame: 2,
    particleScale: 1.0,
    crowdDrawCap: 90,
    vehicleDrawCap: 85,
    shadowsEnabled: true,
    waterShimmerEnabled: true,
  },
  balanced: {
    tier: 'balanced',
    targetFps: 45,
    maxChunkBakesPerFrame: 2,
    particleScale: 0.6,
    crowdDrawCap: 55,
    vehicleDrawCap: 55,
    shadowsEnabled: true,
    waterShimmerEnabled: true,
  },
  low_power: {
    tier: 'low_power',
    targetFps: 30,
    maxChunkBakesPerFrame: 1,
    particleScale: 0.25,
    crowdDrawCap: 28,
    vehicleDrawCap: 30,
    shadowsEnabled: false,
    waterShimmerEnabled: false,
  },
};

export class PerfMonitor {
  private readonly frameSamples: number[] = [];
  private readonly sortedScratch: number[] = [];
  private lastSimMs = 0;
  private loadedChunks = 1;
  private profile: GraphicsPerformanceProfile = 'auto';
  private activeTier: ResolvedQualityTier = 'high';
  private slowStreakFrames = 0;
  private smoothStreakFrames = 0;

  public setProfile(profile: GraphicsPerformanceProfile): void {
    this.profile = profile;
    if (profile !== 'auto') {
      this.activeTier = profile;
      this.slowStreakFrames = 0;
      this.smoothStreakFrames = 0;
    }
  }

  public getProfile(): GraphicsPerformanceProfile {
    return this.profile;
  }

  public recordFrameDelta(deltaMs: number): void {
    if (deltaMs <= 0 || deltaMs > 500) return;
    this.frameSamples.push(deltaMs);
    if (this.frameSamples.length > 60) {
      this.frameSamples.shift();
    }

    if (this.profile !== 'auto') {
      this.activeTier = this.profile;
      return;
    }

    // Hysteresis prevents rapid quality flickering on Android devices
    if (deltaMs > 38) {
      this.slowStreakFrames++;
      this.smoothStreakFrames = 0;
      if (this.slowStreakFrames >= 18) {
        this.activeTier = 'low_power';
        this.slowStreakFrames = 0;
      }
    } else if (deltaMs > 24) {
      this.slowStreakFrames++;
      this.smoothStreakFrames = Math.max(0, this.smoothStreakFrames - 1);
      if (this.slowStreakFrames >= 24 && this.activeTier === 'high') {
        this.activeTier = 'balanced';
        this.slowStreakFrames = 0;
      }
    } else if (deltaMs <= 19) {
      this.slowStreakFrames = Math.max(0, this.slowStreakFrames - 1);
      this.smoothStreakFrames++;
      if (this.smoothStreakFrames >= 120) {
        if (this.activeTier === 'low_power') this.activeTier = 'balanced';
        else if (this.activeTier === 'balanced') this.activeTier = 'high';
        this.smoothStreakFrames = 0;
      }
    }
  }

  public recordSimDuration(ms: number, chunkCount: number): void {
    this.lastSimMs = Number(ms.toFixed(2));
    this.loadedChunks = chunkCount;
  }

  public setLowPowerActive(active: boolean): void {
    if (this.profile === 'auto') {
      this.activeTier = active ? 'low_power' : 'high';
    }
  }

  public getQualityBudget(): AdaptiveQualityBudget {
    return TIER_BUDGETS[this.activeTier];
  }

  public getMetrics(): PerfMetrics {
    const budget = this.getQualityBudget();
    if (this.frameSamples.length === 0) {
      return {
        fps: budget.targetFps,
        frameTimeP95Ms: Number((1000 / budget.targetFps).toFixed(1)),
        simTickMs: this.lastSimMs,
        loadedChunks: this.loadedChunks,
        lowPowerActive: this.activeTier === 'low_power',
        activeTier: this.activeTier,
        targetFps: budget.targetFps,
      };
    }

    let sum = 0;
    this.sortedScratch.length = this.frameSamples.length;
    for (let i = 0; i < this.frameSamples.length; i++) {
      const v = this.frameSamples[i];
      sum += v;
      this.sortedScratch[i] = v;
    }
    this.sortedScratch.sort((a, b) => a - b);
    const avg = sum / this.frameSamples.length;
    const p95 = this.sortedScratch[Math.min(this.sortedScratch.length - 1, Math.floor(this.sortedScratch.length * 0.95))];

    return {
      fps: Math.min(120, Math.round(1000 / Math.max(1, avg))),
      frameTimeP95Ms: Number(p95.toFixed(1)),
      simTickMs: this.lastSimMs,
      loadedChunks: this.loadedChunks,
      lowPowerActive: this.activeTier === 'low_power',
      activeTier: this.activeTier,
      targetFps: budget.targetFps,
    };
  }
}
