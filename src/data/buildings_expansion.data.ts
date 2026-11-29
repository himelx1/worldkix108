import type { BuildingDef } from './buildings.data';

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

/**
 * Legacy expansion catalog has been consolidated into the unified era-tiered
 * v6 Building System in buildings.data.ts.
 */
export const EXPANSION_BUILDINGS: Record<string, BuildingDef> = {};
