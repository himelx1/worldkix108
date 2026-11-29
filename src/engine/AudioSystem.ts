import type { SpatialZoneDensitySample } from '../core/SpatialWorldIndex';

export type SfxKind =
  | 'chop'
  | 'tree_clear'
  | 'build'
  | 'road'
  | 'unlock'
  | 'levelup'
  | 'coin'
  | 'discovery'
  | 'festival'
  | 'move'
  | 'demolish'
  | 'error'
  | 'ui';

export interface AmbientAudioContext {
  population: number;
  activeBuildings: number;
  timeOfDayHours: number;
  weather: 'clear' | 'rain' | 'storm' | 'drought' | 'snow';
  speed: number;
  hasWaterVisible: boolean;
  festivalActive?: boolean;
  crowdDensity?: number;
  activeVehicles?: number;
  cameraZoom?: number;
  eraTier?: number;
  zoneDensity?: SpatialZoneDensitySample;
}

export interface AudioSettingsParams {
  masterVolume: number;
  musicVolume?: number;
  ambientVolume: number;
  sfxVolume: number;
  muted?: boolean;
  musicMuted?: boolean;
  ambientMuted?: boolean;
  sfxMuted?: boolean;
}

const MAX_ACTIVE_VOICES = 24;

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private masterVol = 0.7;
  private musicVol = 0.45;
  private ambientVol = 0.65;
  private sfxVol = 0.85;

  private muted = false;
  private musicMuted = false;
  private ambientMuted = false;
  private sfxMuted = false;

  private lastPlayed: Partial<Record<SfxKind, number>> = {};
  private activeVoices = 0;
  private disposed = false;
  private pendingTimers = new Set<ReturnType<typeof setTimeout>>();

  private bedInit = false;
  private noiseBuffer: AudioBuffer | null = null;
  private persistentSources: AudioBufferSourceNode[] = [];

  // Continuous ambient beds
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private waterGain: GainNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private trafficGain: GainNode | null = null;
  private trafficFilter: BiquadFilterNode | null = null;
  private industryGain: GainNode | null = null;
  private industryFilter: BiquadFilterNode | null = null;

  // Procedural event & music schedulers
  private natureCooldown = 1.6;
  private cityCooldown = 1.2;
  private weatherAccentCooldown = 4.5;
  private musicStepCooldown = 1.8;
  private musicStepIndex = 0;

  public unlock(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      const globalAny = globalThis as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const winAny =
        typeof window !== 'undefined'
          ? (window as unknown as {
              AudioContext?: typeof AudioContext;
              webkitAudioContext?: typeof AudioContext;
            })
          : globalAny;
      const AC =
        winAny.AudioContext ||
        winAny.webkitAudioContext ||
        globalAny.AudioContext ||
        globalAny.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      void Promise.resolve(this.ctx.resume()).catch(() => {});
    }
    if (this.ctx && !this.bedInit) {
      this.initAudioGraph(this.ctx);
    }
  }

  public setVolumes(
    master: number,
    sfx: number,
    ambient = this.ambientVol,
    music = this.musicVol
  ): void {
    this.masterVol = clamp01(master);
    this.sfxVol = clamp01(sfx);
    this.ambientVol = clamp01(ambient);
    this.musicVol = clamp01(music);
    this.applyBusGains();
  }

  public setAudioSettings(settings: AudioSettingsParams): void {
    this.masterVol = clamp01(settings.masterVolume);
    this.musicVol = clamp01(settings.musicVolume ?? this.musicVol);
    this.ambientVol = clamp01(settings.ambientVolume);
    this.sfxVol = clamp01(settings.sfxVolume);
    this.muted = Boolean(settings.muted);
    this.musicMuted = Boolean(settings.musicMuted);
    this.ambientMuted = Boolean(settings.ambientMuted);
    this.sfxMuted = Boolean(settings.sfxMuted);
    this.applyBusGains();
  }

  public getEffectiveBusGains(): {
    master: number;
    music: number;
    ambient: number;
    sfx: number;
  } {
    return {
      master: this.muted ? 0 : this.masterVol,
      music: this.muted || this.musicMuted ? 0 : this.musicVol,
      ambient: this.muted || this.ambientMuted ? 0 : this.ambientVol,
      sfx: this.muted || this.sfxMuted ? 0 : this.sfxVol,
    };
  }

  public getActiveVoiceCount(): number {
    return this.activeVoices;
  }

  private applyBusGains(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime ?? 0;
    const g = this.getEffectiveBusGains();
    setGainSmooth(this.masterGain, g.master, now, 0.08);
    if (this.musicGain) setGainSmooth(this.musicGain, g.music, now, 0.12);
    if (this.ambientGain) setGainSmooth(this.ambientGain, g.ambient, now, 0.12);
    if (this.sfxGain) setGainSmooth(this.sfxGain, g.sfx, now, 0.05);
  }

  private initAudioGraph(ctx: AudioContext): void {
    this.bedInit = true;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.masterVol;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    const musicGain = ctx.createGain();
    musicGain.gain.value = this.muted || this.musicMuted ? 0 : this.musicVol;
    musicGain.connect(masterGain);
    this.musicGain = musicGain;

    const ambientGain = ctx.createGain();
    ambientGain.gain.value = this.muted || this.ambientMuted ? 0 : this.ambientVol;
    ambientGain.connect(masterGain);
    this.ambientGain = ambientGain;

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = this.muted || this.sfxMuted ? 0 : this.sfxVol;
    sfxGain.connect(masterGain);
    this.sfxGain = sfxGain;

    // Shared pre-baked pink-weighted noise buffer (reused across all ambient beds)
    const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
    const length = sampleRate * 3;
    const buf = ctx.createBuffer(1, length, sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 0.45;
    }
    this.noiseBuffer = buf;

    const spawnNoiseBed = (
      type: BiquadFilterType,
      freq: number,
      q: number
    ): { filter: BiquadFilterNode; gain: GainNode } => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ambientGain);
      src.start();
      this.persistentSources.push(src);
      return { filter, gain };
    };

    const wind = spawnNoiseBed('bandpass', 330, 0.7);
    this.windFilter = wind.filter;
    this.windGain = wind.gain;

    const water = spawnNoiseBed('highpass', 960, 0.6);
    this.waterFilter = water.filter;
    this.waterGain = water.gain;

    const crowd = spawnNoiseBed('bandpass', 620, 0.85);
    this.crowdFilter = crowd.filter;
    this.crowdGain = crowd.gain;

    const traffic = spawnNoiseBed('bandpass', 180, 0.9);
    this.trafficFilter = traffic.filter;
    this.trafficGain = traffic.gain;

    const industry = spawnNoiseBed('lowpass', 210, 0.65);
    this.industryFilter = industry.filter;
    this.industryGain = industry.gain;
  }

  public updateEnvironment(dtSec: number, env: AmbientAudioContext): void {
    this.updateAmbient(dtSec, env);
  }

  public updateAmbient(dtSec: number, env: AmbientAudioContext): void {
    if (this.disposed || !this.ctx || this.ctx.state !== 'running' || !this.bedInit) return;

    const now = this.ctx.currentTime ?? 0;
    const bus = this.getEffectiveBusGains();
    const paused = env.speed === 0;

    if (paused || bus.master <= 0.01) {
      this.fadeBedsToZero(now);
      return;
    }

    const zoom = Math.max(0.45, Math.min(2.6, env.cameraZoom ?? 1.25));
    // Closer zoom emphasizes street-level crowd/traffic/machines; wide zoom lifts atmospheric wind & softens clutter
    const proximityGain = clampRange((zoom - 0.45) / 1.4, 0.35, 1.15);
    const aerialOpenness = clampRange(1.15 - (zoom - 0.6) * 0.28, 0.65, 1.18);

    const zd = env.zoneDensity;
    const popFactor = Math.min(1, Math.log10(Math.max(1, env.population) + 1) / 3.4); // 0..1 scaling smoothly from 0 to 2500+
    const crowdFactor = clamp01(env.crowdDensity ?? Math.min(1, (zd?.totalWorkersNearby ?? env.population) / 85));
    const trafficFactor = clamp01((env.activeVehicles ?? 0) / 28);
    const urbanZoneIntensity = zd
      ? clamp01((zd.residentialActive * 0.7 + zd.commercialActive * 1.25 + zd.civicServiceActive * 0.8) / 16)
      : Math.min(1, env.activeBuildings / 24);
    const industryIntensity = zd
      ? clamp01((zd.industrialActive * 1.15 + zd.energyActive * 0.9 + zd.forestryActive * 0.85) / 10)
      : 0;
    const natureIntensity = zd
      ? clamp01(1 - urbanZoneIntensity * 0.55 - industryIntensity * 0.45 + (zd.agriculturalActive + zd.recreationalActive) * 0.06)
      : 1 - urbanZoneIntensity * 0.5;

    const isNight = env.timeOfDayHours >= 19.5 || env.timeOfDayHours < 5.5;
    const isTwilight =
      (env.timeOfDayHours >= 17.5 && env.timeOfDayHours < 19.5) ||
      (env.timeOfDayHours >= 5.0 && env.timeOfDayHours < 7.0);
    const festivalBoost = env.festivalActive || zd?.nightMarketOrFestivalActive ? 1.35 : 1.0;
    const nightCurfewAtten = isNight && festivalBoost <= 1.05 ? 0.46 : isTwilight ? 0.82 : 1.0;

    if (bus.ambient > 0.01) {
      // 1. Wind / Forest Breeze
      const stormFactor =
        env.weather === 'storm'
          ? 1.95
          : env.weather === 'rain'
            ? 1.32
            : env.weather === 'snow'
              ? 1.15
              : env.weather === 'drought'
                ? 0.92
                : 1.0;
      const targetWind = 0.048 * stormFactor * aerialOpenness * (0.75 + natureIntensity * 0.35);
      if (this.windGain) setGainSmooth(this.windGain, targetWind, now, 0.35);
      if (this.windFilter) {
        const targetWindFreq =
          env.weather === 'storm'
            ? 540
            : env.weather === 'snow'
              ? 410
              : 295 + Math.sin(now * 0.35) * 60 + (zd?.forestryActive ?? 0) * 14;
        this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.45);
      }

      // 2. Water & Precipitation
      const rainAmt =
        env.weather === 'storm' ? 0.11 : env.weather === 'rain' ? 0.072 : env.weather === 'snow' ? 0.022 : 0;
      const streamAmt = env.hasWaterVisible ? 0.032 * proximityGain : 0;
      if (this.waterGain) setGainSmooth(this.waterGain, rainAmt + streamAmt, now, 0.35);
      if (this.waterFilter) {
        this.waterFilter.frequency.setTargetAtTime(
          env.weather === 'storm' ? 780 : env.weather === 'rain' ? 920 : 1120,
          now,
          0.4
        );
      }

      // 3. Layered Urban Crowd Murmur
      const targetCrowd =
        (popFactor * 0.038 + crowdFactor * 0.035 + urbanZoneIntensity * 0.03) *
        proximityGain *
        nightCurfewAtten *
        festivalBoost;
      if (this.crowdGain) setGainSmooth(this.crowdGain, Math.min(0.14, targetCrowd), now, 0.4);
      if (this.crowdFilter) {
        this.crowdFilter.frequency.setTargetAtTime(
          520 + urbanZoneIntensity * 220 + (env.festivalActive ? 140 : 0),
          now,
          0.5
        );
      }

      // 4. Traffic & Transit Hum
      const targetTraffic =
        trafficFactor * 0.068 * proximityGain * (isNight ? 0.68 : 1.0);
      if (this.trafficGain) setGainSmooth(this.trafficGain, Math.min(0.095, targetTraffic), now, 0.35);
      if (this.trafficFilter) {
        this.trafficFilter.frequency.setTargetAtTime(145 + trafficFactor * 120, now, 0.45);
      }

      // 5. Industrial & Machinery Rumble
      const targetIndustry =
        industryIntensity * 0.072 * proximityGain * (isNight ? 0.78 : 1.0);
      if (this.industryGain) setGainSmooth(this.industryGain, Math.min(0.1, targetIndustry), now, 0.4);
      if (this.industryFilter) {
        this.industryFilter.frequency.setTargetAtTime(160 + industryIntensity * 140, now, 0.5);
      }

      // 6. Procedural Nature & Storm accents
      this.natureCooldown -= dtSec;
      if (this.natureCooldown <= 0) {
        if (isNight && env.weather !== 'storm') {
          this.natureCooldown = 1.4 + Math.random() * 2.2;
          if (natureIntensity > 0.25) {
            this.playCricketChirp(0.036 * natureIntensity);
          }
        } else if (env.weather !== 'storm' && env.weather !== 'snow') {
          this.natureCooldown = 2.0 + Math.random() * 3.0;
          if (natureIntensity > 0.2) {
            this.playBirdChirp(0.044 * natureIntensity * aerialOpenness);
          }
        } else {
          this.natureCooldown = 2.8;
        }
      }

      if (env.weather === 'storm') {
        this.weatherAccentCooldown -= dtSec;
        if (this.weatherAccentCooldown <= 0) {
          this.weatherAccentCooldown = 6.5 + Math.random() * 7.5;
          this.playDistantThunder(0.085);
        }
      }

      // 7. Procedural City Activity Accents (zone-aware)
      this.cityCooldown -= dtSec;
      if (
        this.cityCooldown <= 0 &&
        (env.population > 0 || env.activeBuildings > 0 || env.festivalActive)
      ) {
        const density = Math.max(popFactor, urbanZoneIntensity, industryIntensity);
        this.cityCooldown =
          (env.festivalActive ? 0.62 : Math.max(0.55, 2.5 - density * 1.75)) + Math.random() * 0.9;

        const r = Math.random();
        if ((env.festivalActive || zd?.nightMarketOrFestivalActive) && r < 0.55) {
          this.playMarketChime(0.048 * proximityGain);
        } else if (industryIntensity > 0.2 && r < 0.38) {
          this.playWorkshopClink(0.03 * (0.5 + industryIntensity * 0.5) * proximityGain);
        } else if (trafficFactor > 0.28 && r < 0.56) {
          this.playDistantTrafficAccent(0.022 * trafficFactor * proximityGain);
        } else if (r < 0.78 && (env.population >= 3 || (zd?.commercialActive ?? 0) > 0)) {
          this.playMarketChime(0.024 + density * 0.022);
        } else if (env.activeBuildings >= 2) {
          this.playCityTap((0.028 + density * 0.026) * proximityGain * nightCurfewAtten);
        }
      }
    } else {
      this.fadeBedsToZero(now);
    }

    // 8. Adaptive Background Music Layer (Era, Day/Night, Festival)
    if (bus.music > 0.01) {
      this.musicStepCooldown -= dtSec;
      if (this.musicStepCooldown <= 0) {
        const era = Math.max(1, Math.min(6, Math.round(env.eraTier ?? 1)));
        const baseStep = env.festivalActive ? 1.15 : isNight ? 2.4 : Math.max(1.35, 2.15 - era * 0.1);
        this.musicStepCooldown = baseStep + Math.random() * 0.45;
        this.playAdaptiveMusicPhrase(era, isNight, Boolean(env.festivalActive));
      }
    }
  }

  private fadeBedsToZero(now: number): void {
    if (this.windGain) setGainSmooth(this.windGain, 0, now, 0.25);
    if (this.waterGain) setGainSmooth(this.waterGain, 0, now, 0.25);
    if (this.crowdGain) setGainSmooth(this.crowdGain, 0, now, 0.25);
    if (this.trafficGain) setGainSmooth(this.trafficGain, 0, now, 0.25);
    if (this.industryGain) setGainSmooth(this.industryGain, 0, now, 0.25);
  }

  private playAdaptiveMusicPhrase(era: number, isNight: boolean, festival: boolean): void {
    if (!this.ctx || !this.musicGain || this.activeVoices >= MAX_ACTIVE_VOICES - 2) return;
    const t = this.ctx.currentTime ?? 0;

    // Pentatonic-modal intervals evolving with era & day/night mood
    const dayScale =
      era >= 5
        ? [261.63, 293.66, 329.63, 392.0, 440.0, 493.88, 523.25] // Luminous major 7th
        : era >= 3
          ? [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25] // Warm civic Dorian/pentatonic
          : [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0]; // Acoustic pastoral pentatonic
    const nightScale = [174.61, 196.0, 220.0, 261.63, 293.66, 349.23];

    const scale = isNight && !festival ? nightScale : dayScale;
    const idx = this.musicStepIndex % scale.length;
    this.musicStepIndex = (this.musicStepIndex + (festival ? 2 : 1)) % (scale.length * 4);

    const root = scale[idx];
    const harmony = scale[(idx + 2) % scale.length];

    const oscType: OscillatorType = era >= 5 ? 'sine' : 'triangle';
    const dur = isNight ? 1.9 : festival ? 0.95 : 1.35;
    const peak = festival ? 0.075 : isNight ? 0.048 : 0.06;

    this.spawnVoice(this.musicGain, oscType, root, root * 0.998, t, dur, peak, 0.08);
    if (this.musicStepIndex % 2 === 0 && this.activeVoices < MAX_ACTIVE_VOICES - 1) {
      this.spawnVoice(this.musicGain, 'sine', harmony * 0.5, harmony * 0.5, t + 0.06, dur * 1.1, peak * 0.65, 0.12);
    }
  }

  private playDistantThunder(peak: number): void {
    if (!this.ctx || !this.ambientGain || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    const t = this.ctx.currentTime ?? 0;
    this.spawnVoice(this.ambientGain, 'triangle', 74, 38, t, 1.25, peak, 0.08);
  }

  private playDistantTrafficAccent(peak: number): void {
    if (!this.ctx || !this.ambientGain || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    const t = this.ctx.currentTime ?? 0;
    const base = 310 + Math.random() * 75;
    this.spawnVoice(this.ambientGain, 'sine', base, base * 0.98, t, 0.14, peak, 0.015);
  }

  private playBirdChirp(peak: number): void {
    if (!this.ctx || !this.ambientGain || this.activeVoices >= MAX_ACTIVE_VOICES - 1) return;
    const t = this.ctx.currentTime ?? 0;
    const base = 1650 + Math.random() * 900;
    this.spawnVoice(this.ambientGain, 'sine', base, base * 1.32, t, 0.07, peak);
    this.spawnVoice(this.ambientGain, 'sine', base * 1.15, base * 0.92, t + 0.09, 0.08, peak * 0.85);
  }

  private playCricketChirp(peak: number): void {
    if (!this.ctx || !this.ambientGain || this.activeVoices >= MAX_ACTIVE_VOICES - 2) return;
    const t = this.ctx.currentTime ?? 0;
    for (let i = 0; i < 3; i++) {
      this.spawnVoice(this.ambientGain, 'triangle', 3850, 3950, t + i * 0.045, 0.025, peak);
    }
  }

  private playCityTap(peak: number): void {
    if (!this.ctx || !this.ambientGain || this.activeVoices >= MAX_ACTIVE_VOICES - 1) return;
    const t = this.ctx.currentTime ?? 0;
    const pitch = 210 + Math.random() * 90;
    this.spawnVoice(this.ambientGain, 'triangle', pitch, pitch * 0.65, t, 0.05, peak);
    if (Math.random() < 0.65) {
      this.spawnVoice(this.ambientGain, 'triangle', pitch * 1.06, pitch * 0.68, t + 0.16, 0.05, peak * 0.78);
    }
  }

  private playWorkshopClink(peak: number): void {
    if (!this.ctx || !this.ambientGain || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    const t = this.ctx.currentTime ?? 0;
    this.spawnVoice(this.ambientGain, 'sine', 920 + Math.random() * 180, 740, t, 0.08, peak);
  }

  private playMarketChime(peak: number): void {
    if (!this.ctx || !this.ambientGain || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    const notes = [523.25, 587.33, 659.25, 783.99];
    const n = notes[Math.floor(Math.random() * notes.length)];
    this.spawnVoice(this.ambientGain, 'sine', n, n * 0.995, this.ctx.currentTime ?? 0, 0.24, peak);
  }

  public play(kind: SfxKind): void {
    if (this.disposed || !this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    const bus = this.getEffectiveBusGains();
    if (bus.master <= 0.01 || bus.sfx <= 0.01) return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minInterval = kind === 'chop' || kind === 'road' ? 55 : 40;
    if (nowMs - (this.lastPlayed[kind] ?? 0) < minInterval) return;
    this.lastPlayed[kind] = nowMs;

    const now = this.ctx.currentTime ?? 0;
    const sfxTarget = this.sfxGain;

    switch (kind) {
      case 'chop':
        this.spawnVoice(sfxTarget, 'triangle', 165, 85, now, 0.08, 0.25);
        break;
      case 'tree_clear':
        this.spawnVoice(sfxTarget, 'sine', 240, 420, now, 0.14, 0.22);
        break;
      case 'build':
        this.spawnVoice(sfxTarget, 'triangle', 190, 280, now, 0.12, 0.22);
        break;
      case 'road':
        this.spawnVoice(sfxTarget, 'sine', 140, 120, now, 0.06, 0.15);
        break;
      case 'unlock':
        this.spawnVoice(sfxTarget, 'sine', 330, 520, now, 0.16, 0.22);
        break;
      case 'coin':
        this.spawnVoice(sfxTarget, 'sine', 660, 880, now, 0.11, 0.18);
        break;
      case 'discovery': {
        this.spawnVoice(sfxTarget, 'sine', 440, 659, now, 0.16, 0.22);
        this.scheduleTimer(() => {
          if (!this.disposed && this.ctx && this.ctx.state === 'running' && this.sfxGain) {
            this.spawnVoice(this.sfxGain, 'sine', 659, 880, this.ctx.currentTime ?? 0, 0.22, 0.2);
          }
        }, 90);
        break;
      }
      case 'festival': {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((freq, idx) => {
          this.scheduleTimer(() => {
            if (!this.disposed && this.ctx && this.ctx.state === 'running' && this.sfxGain) {
              this.spawnVoice(this.sfxGain, 'triangle', freq, freq * 1.01, this.ctx.currentTime ?? 0, 0.2, 0.18);
            }
          }, idx * 75);
        });
        break;
      }
      case 'levelup':
        this.spawnVoice(sfxTarget, 'triangle', 392, 523, now, 0.14, 0.24);
        this.scheduleTimer(() => {
          if (!this.disposed && this.ctx && this.ctx.state === 'running' && this.sfxGain) {
            this.spawnVoice(this.sfxGain, 'triangle', 523, 784, this.ctx.currentTime ?? 0, 0.22, 0.24);
          }
        }, 100);
        break;
      case 'move':
        this.spawnVoice(sfxTarget, 'triangle', 260, 390, now, 0.11, 0.2);
        break;
      case 'demolish':
        this.spawnVoice(sfxTarget, 'sawtooth', 180, 75, now, 0.14, 0.16);
        break;
      case 'error':
        this.spawnVoice(sfxTarget, 'sawtooth', 150, 105, now, 0.12, 0.12);
        break;
      case 'ui':
      default:
        this.spawnVoice(sfxTarget, 'sine', 420, 460, now, 0.045, 0.1);
        break;
    }
  }

  private scheduleTimer(fn: () => void, ms: number): void {
    const id = setTimeout(() => {
      this.pendingTimers.delete(id);
      fn();
    }, ms);
    this.pendingTimers.add(id);
  }

  private spawnVoice(
    bus: GainNode,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    duration: number,
    peakGain: number,
    attackSec = 0.01
  ): void {
    if (!this.ctx || this.disposed || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    this.activeVoices++;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), startTime + duration);

    const safePeak = Math.max(0.002, peakGain);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(safePeak, startTime + Math.min(attackSec, duration * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(bus);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };

    if ('onended' in osc) {
      osc.onended = cleanup;
    } else {
      this.scheduleTimer(cleanup, Math.ceil((duration + 0.05) * 1000));
    }

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const id of this.pendingTimers) {
      clearTimeout(id);
    }
    this.pendingTimers.clear();

    for (const src of this.persistentSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore stopped sources
      }
    }
    this.persistentSources = [];

    const nodes: Array<AudioNode | null> = [
      this.windFilter,
      this.windGain,
      this.waterFilter,
      this.waterGain,
      this.crowdFilter,
      this.crowdGain,
      this.trafficFilter,
      this.trafficGain,
      this.industryFilter,
      this.industryGain,
      this.musicGain,
      this.ambientGain,
      this.sfxGain,
      this.masterGain,
    ];
    for (const node of nodes) {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // Ignore
        }
      }
    }

    this.windFilter = null;
    this.windGain = null;
    this.waterFilter = null;
    this.waterGain = null;
    this.crowdFilter = null;
    this.crowdGain = null;
    this.trafficFilter = null;
    this.trafficGain = null;
    this.industryFilter = null;
    this.industryGain = null;
    this.musicGain = null;
    this.ambientGain = null;
    this.sfxGain = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.bedInit = false;
    this.activeVoices = 0;

    if (this.ctx && typeof this.ctx.close === 'function') {
      void Promise.resolve(this.ctx.close()).catch(() => {});
    }
    this.ctx = null;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

function clampRange(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function setGainSmooth(node: GainNode, value: number, now: number, timeConstant: number): void {
  if (typeof node.gain.setTargetAtTime === 'function') {
    node.gain.setTargetAtTime(value, now, timeConstant);
  } else {
    node.gain.value = value;
  }
}
