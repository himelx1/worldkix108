import React from 'react';
import type { BuildingDef } from '../../data/buildings.data';
import { getBuildingUiProfile } from '../../systems/BuildingCapabilities';

interface BuildingPreviewIconProps {
  def: BuildingDef;
  className?: string;
}

export const BuildingPreviewIcon: React.FC<BuildingPreviewIconProps> = ({
  def,
  className = 'w-11 h-11',
}) => {
  const { visualArchetype: arch } = getBuildingUiProfile(def);

  const renderGlyph = () => {
    // 1. Residential (warm homes, balconies, pitched roofs — zero industrial stacks)
    if (arch === 'res_cabin' || arch === 'res_cottage' || arch === 'res_rowhouse') {
      return (
        <>
          <polygon points="10,21 22,26 22,36 10,31" fill={def.wallColor} />
          <polygon points="22,26 34,21 34,31 22,36" fill={def.wallColor} fillOpacity="0.75" />
          <polygon points="22,10 36,20 22,26 8,20" fill={def.roofColor} />
          <rect x="19" y="29" width="4" height="6" fill="#451a03" />
          <rect x="13" y="23" width="3.5" height="3.5" fill="#fef08a" />
          <rect x="27" y="23" width="3.5" height="3.5" fill="#fde047" />
          <circle cx="35" cy="31" r="2.8" fill="#22c55e" />
        </>
      );
    }

    if (arch === 'res_apartment' || arch === 'res_tower' || arch === 'res_arcology') {
      const topY = arch === 'res_arcology' ? 5 : arch === 'res_tower' ? 7 : 12;
      return (
        <>
          <polygon points={`11,${topY + 6} 22,${topY + 11} 22,36 11,31`} fill={def.wallColor} />
          <polygon points={`22,${topY + 11} 33,${topY + 6} 33,31 22,36`} fill={def.wallColor} fillOpacity="0.75" />
          <polygon points={`22,${topY} 33,${topY + 5} 22,${topY + 10} 11,${topY + 5}`} fill={def.roofColor} />
          <rect x="14" y={topY + 11} width="4" height="3" fill="#bae6fd" />
          <rect x="25" y={topY + 11} width="4" height="3" fill="#7dd3fc" />
          <rect x="14" y={topY + 17} width="4" height="3" fill="#bae6fd" />
          <rect x="25" y={topY + 17} width="4" height="3" fill="#7dd3fc" />
          <circle cx="22" cy={topY + 4} r="3" fill="#22c55e" />
        </>
      );
    }

    // 2. Mines & Quarries (ore-specific color piles + headframes / derricks)
    if (arch.startsWith('mine_') || arch.startsWith('quarry_')) {
      const oreColor =
        arch === 'mine_coal'
          ? '#1e293b'
          : arch === 'mine_iron'
            ? '#c2410c'
            : arch === 'mine_copper'
              ? '#2dd4bf'
              : arch === 'mine_gold'
                ? '#facc15'
                : arch === 'mine_silver'
                  ? '#e2e8f0'
                  : arch === 'quarry_marble'
                    ? '#f8fafc'
                    : arch === 'quarry_clay_sand'
                      ? '#ea580c'
                      : '#94a3b8';
      return (
        <>
          <ellipse cx="18" cy="30" rx="9" ry="4.5" fill="#0f172a" />
          <polyline points="11,31 18,11 25,31" fill="none" stroke="#cbd5e1" strokeWidth="2.2" />
          <circle cx="18" cy="14.5" r="2.6" fill={def.accentColor} />
          <path d="M23,34 Q29,23 36,34 Z" fill={oreColor} />
          <rect x="27" y="29" width="2.2" height="2.2" fill="#ffffff" fillOpacity="0.7" />
        </>
      );
    }

    // 3. Agriculture & Forestry
    if (arch === 'farm_fishery' || arch === 'trn_harbor') {
      return (
        <>
          <ellipse cx="24" cy="32" rx="13" ry="5" fill="#0284c7" />
          <rect x="9" y="21" width="12" height="10" fill={def.wallColor} />
          <polygon points="15,15 22,21 8,21" fill={def.roofColor} />
          <polygon points="21,29 35,28 32,33 23,33" fill="#f8fafc" />
          <line x1="28" y1="29" x2="28" y2="16" stroke="#78350f" strokeWidth="2" />
        </>
      );
    }
    if (arch === 'farm_greenhouse') {
      return (
        <>
          <polygon points="10,20 22,25 22,36 10,31" fill="#38bdf8" fillOpacity="0.45" stroke="#bae6fd" strokeWidth="1.2" />
          <polygon points="22,25 34,20 34,31 22,36" fill="#0ea5e9" fillOpacity="0.45" stroke="#bae6fd" strokeWidth="1.2" />
          <polygon points="22,12 35,19 22,25 9,19" fill="#bae6fd" fillOpacity="0.65" />
          <circle cx="17" cy="28" r="2.5" fill="#22c55e" />
          <circle cx="27" cy="28" r="2.5" fill="#4ade80" />
        </>
      );
    }
    if (arch === 'farm_ranch') {
      return (
        <>
          <polygon points="22,26 35,31 22,37 9,31" fill="#4d7c0f" />
          <rect x="11" y="17" width="11" height="10" fill="#dc2626" />
          <polygon points="16.5,10 24,17 9,17" fill="#991b1b" />
          <rect x="26" y="21" width="6" height="10" rx="2" fill="#e2e8f0" />
          <circle cx="24" cy="31" r="2.2" fill="#f8fafc" />
        </>
      );
    }
    if (arch === 'forestry_compound' || arch === 'forestry_lot' || arch === 'farm_rubber' || arch === 'farm_bamboo' || arch === 'farm_orchard' || arch === 'farm_forager' || arch === 'farm_crop') {
      return (
        <>
          <polygon points="22,25 36,31 22,37 8,31" fill={arch === 'farm_crop' ? '#654321' : '#15803d'} />
          <circle cx="16" cy="25" r="4.5" fill="#16a34a" />
          <circle cx="27" cy="24" r="4.5" fill="#22c55e" />
          <rect x="18" y="14" width="8" height="7" fill={def.wallColor} />
          <polygon points="22,9 28,14 16,14" fill={def.roofColor} />
        </>
      );
    }

    // 4. Utilities (Substations ≠ Cooling Towers!)
    if (arch === 'util_substation') {
      return (
        <>
          <rect x="10" y="23" width="9" height="11" fill="#cbd5e1" />
          <rect x="23" y="23" width="9" height="11" fill="#94a3b8" />
          <rect x="12" y="26" width="5" height="2.2" fill="#22d3ee" />
          <rect x="25" y="26" width="5" height="2.2" fill="#22d3ee" />
          <line x1="14" y1="23" x2="14" y2="10" stroke="#94a3b8" strokeWidth="2" />
          <line x1="28" y1="23" x2="28" y2="10" stroke="#94a3b8" strokeWidth="2" />
          <line x1="14" y1="12" x2="28" y2="12" stroke="#fbbf24" strokeWidth="2" />
        </>
      );
    }
    if (arch === 'util_wind') {
      return (
        <>
          <rect x="20.5" y="15" width="3" height="20" fill="#e2e8f0" />
          <line x1="22" y1="16" x2="22" y2="5" stroke="#f8fafc" strokeWidth="2.2" />
          <line x1="22" y1="16" x2="12" y2="23" stroke="#f8fafc" strokeWidth="2.2" />
          <line x1="22" y1="16" x2="32" y2="23" stroke="#f8fafc" strokeWidth="2.2" />
        </>
      );
    }
    if (arch === 'util_solar' || arch === 'util_clean_core') {
      return (
        <>
          <polygon points="10,27 20,21 26,25 16,31" fill="#0284c7" stroke="#bae6fd" strokeWidth="1" />
          <polygon points="19,21 29,15 35,19 25,25" fill="#0369a1" stroke="#bae6fd" strokeWidth="1" />
          {arch === 'util_clean_core' ? <circle cx="22" cy="14" r="5" fill="#22d3ee" /> : null}
        </>
      );
    }
    if (arch === 'util_thermal' || arch === 'util_nuclear') {
      return (
        <>
          <polygon points="12,11 19,11 21,31 10,31" fill="#cbd5e1" />
          <polygon points="24,13 31,13 33,31 22,31" fill="#94a3b8" />
          <rect x="12" y="11" width="7" height="2.2" fill={arch === 'util_nuclear' ? '#06b6d4' : '#f59e0b'} />
          {arch === 'util_nuclear' ? <path d="M15,34 A7,7 0 0,1 29,34 Z" fill="#f8fafc" /> : null}
        </>
      );
    }
    if (arch === 'util_well' || arch === 'util_water_tower' || arch === 'util_water_plant' || arch === 'util_scrubber') {
      return (
        <>
          <ellipse cx="22" cy="31" rx="12" ry="5" fill="#0284c7" />
          <rect x="14" y="16" width="16" height="11" fill="#e2e8f0" rx="2" />
          <polygon points="22,8 31,16 13,16" fill={arch === 'util_scrubber' ? '#22c55e' : '#0284c7'} />
        </>
      );
    }

    // 5. Factories by distinct visual archetype
    if (arch === 'fac_pharma') {
      return (
        <>
          <polygon points="10,18 22,23 22,35 10,30" fill="#f1f5f9" />
          <polygon points="22,23 34,18 34,30 22,35" fill="#cbd5e1" />
          <polygon points="22,12 34,17 22,22 10,17" fill="#0d9488" />
          <rect x="15" y="10" width="5" height="7" fill="#e2e8f0" />
          <rect x="23" y="10" width="5" height="7" fill="#e2e8f0" />
          <rect x="14" y="25" width="5" height="3" fill="#5eead4" />
        </>
      );
    }
    if (arch === 'fac_electronics' || arch === 'fac_battery_solar') {
      return (
        <>
          <polygon points="10,19 22,24 22,35 10,30" fill="#cbd5e1" />
          <polygon points="22,24 34,19 34,30 22,35" fill="#94a3b8" />
          <polygon points="22,13 34,18 22,23 10,18" fill="#0f172a" />
          <ellipse cx="22" cy="15" rx="7" ry="4" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1" />
          <rect x="13" y="26" width="6" height="2.5" fill="#22d3ee" />
        </>
      );
    }
    if (arch === 'fac_mint') {
      return (
        <>
          <polygon points="11,18 22,23 22,35 11,30" fill="#94a3b8" />
          <polygon points="22,23 33,18 33,30 22,35" fill="#64748b" />
          <polygon points="22,12 33,17 22,22 11,17" fill="#78350f" />
          <rect x="15" y="6" width="3.5" height="9" fill="#475569" />
          <circle cx="22" cy="29" r="3" fill="#fbbf24" />
        </>
      );
    }
    if (arch.startsWith('fac_')) {
      return (
        <>
          <polygon points="10,19 22,24 22,35 10,30" fill={def.wallColor} />
          <polygon points="22,24 34,19 34,30 22,35" fill={def.wallColor} fillOpacity="0.72" />
          <polygon points="22,13 34,18 22,23 10,18" fill={def.roofColor} />
          <rect x="14" y="7" width="3.5" height="9" fill="#475569" />
          <rect x="25" y="5" width="3.5" height="11" fill="#475569" />
          <rect x="14" y="7" width="3.5" height="2" fill={def.accentColor} />
          <rect x="25" y="5" width="3.5" height="2" fill={def.accentColor} />
        </>
      );
    }

    // 6. Storage
    if (arch === 'stor_granary') {
      return (
        <>
          <rect x="11" y="17" width="9" height="16" fill={def.wallColor} />
          <path d="M11,17 A4.5,4.5 0 0,1 20,17 Z" fill={def.roofColor} />
          <rect x="23" y="14" width="9" height="19" fill={def.wallColor} />
          <path d="M23,14 A4.5,4.5 0 0,1 32,14 Z" fill={def.roofColor} />
        </>
      );
    }
    if (arch.startsWith('stor_')) {
      return (
        <>
          <polygon points="9,20 22,25 22,36 9,31" fill={arch === 'stor_cold' ? '#e0f2fe' : def.wallColor} />
          <polygon points="22,25 35,20 35,31 22,36" fill={arch === 'stor_cold' ? '#bae6fd' : def.wallColor} fillOpacity="0.75" />
          <polygon points="22,14 35,19 22,24 9,19" fill={arch === 'stor_cold' ? '#0284c7' : def.roofColor} />
          <rect x="13" y="27" width="6" height="5" fill="#0f172a" />
          <rect x="25" y="27" width="6" height="5" fill={def.accentColor} />
        </>
      );
    }

    // 7. Healthcare, Education, Civic, Commercial & Landmarks
    if (arch === 'srv_clinic' || arch === 'srv_hospital') {
      return (
        <>
          <polygon points="10,18 22,23 22,35 10,30" fill="#f8fafc" />
          <polygon points="22,23 34,18 34,30 22,35" fill="#cbd5e1" />
          <polygon points="22,12 34,17 22,22 10,17" fill="#e2e8f0" />
          <rect x="20.5" y="13" width="3" height="8" fill="#ef4444" />
          <rect x="18" y="15.5" width="8" height="3" fill="#ef4444" />
        </>
      );
    }

    if (arch === 'srv_park' || arch === 'srv_botanical' || arch === 'srv_fountain') {
      return (
        <>
          <polygon points="22,24 36,30 22,36 8,30" fill="#22c55e" />
          <circle cx="15" cy="27" r="3" fill="#15803d" />
          <circle cx="29" cy="27" r="3" fill="#15803d" />
          <ellipse cx="22" cy="28" rx="6" ry="3" fill="#38bdf8" />
        </>
      );
    }

    return (
      <>
        <polygon points="11,19 22,24 22,36 11,31" fill={def.wallColor} />
        <polygon points="22,24 33,19 33,31 22,36" fill={def.wallColor} fillOpacity="0.72" />
        <polygon points="22,9 35,18 22,25 9,18" fill={def.roofColor} />
        <circle cx="22" cy="15" r="2.5" fill={def.accentColor} />
      </>
    );
  };

  return (
    <svg
      viewBox="0 0 44 44"
      className={`${className} shrink-0 rounded-xl bg-[#07150e] border border-emerald-800/60 p-1 shadow-inner`}
      aria-hidden="true"
    >
      <polygon points="22,28 38,34 22,40 6,34" fill="#1b4332" stroke="#2d6a4f" strokeWidth="1" />
      {renderGlyph()}
    </svg>
  );
};
