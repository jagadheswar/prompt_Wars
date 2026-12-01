import type { DisasterType, RiskWeights, ScenarioConfig, ResourceCounts } from '../types';

export const DEFAULT_WEIGHTS: RiskWeights = {
  damage: 0.25,
  population: 0.2,
  vulnerability: 0.15,
  accessibility: 0.2,
  persons: 0.2,
};

export const DEFAULT_RESOURCES: ResourceCounts = {
  ambulances: 4,
  boats: 3,
  rescueTeams: 5,
  reliefTrucks: 4,
};

/** Baseline scenario: a coastal Odisha district (Bhuvan-style grid origin). */
export const DEFAULT_CONFIG: ScenarioConfig = {
  disasterType: 'Flood',
  severity: 6,
  seed: 20261201,
  areaKm2: 9,
  buildings: 140,
  people: 24000,
  vehicles: 65,
  altitude: 110,
  gnssNoise: 2.5,
  yaw: 15,
  pitch: 4,
  roll: 2,
  focalLength: 24,
  sensorWidth: 36,
  sensorHeight: 24,
  imageWidth: 1600,
  imageHeight: 900,
  distortionK1: 0.0012,
  satelliteBefore: true,
  satelliteAfter: true,
  sar: true,
  roadNetwork: true,
  populationDensity: true,
  criticalFacilities: true,
  resources: { ...DEFAULT_RESOURCES },
  originLat: 20.4625,
  originLon: 85.883,
};

export interface Preset {
  id: string;
  label: string;
  description: string;
  overrides: Partial<ScenarioConfig>;
}

export const PRESETS: Preset[] = [
  {
    id: 'mild-flood',
    label: 'Mild Flood',
    description: 'Low water level, clear roads, sparse detections',
    overrides: { disasterType: 'Flood', severity: 2, gnssNoise: 1.2, altitude: 90, seed: 101, resources: { ambulances: 3, boats: 1, rescueTeams: 2, reliefTrucks: 3 } },
  },
  {
    id: 'severe-flood',
    label: 'Severe Flood',
    description: 'Extensive inundation, blocked routes, high demand',
    overrides: { disasterType: 'Flood', severity: 9, gnssNoise: 4.5, altitude: 140, seed: 202, areaKm2: 12, people: 31000, resources: { ambulances: 3, boats: 4, rescueTeams: 4, reliefTrucks: 3 } },
  },
  {
    id: 'earthquake-urban',
    label: 'Earthquake Urban',
    description: 'Dense urban damage, structural collapse, debris roads',
    overrides: { disasterType: 'Earthquake', severity: 8, gnssNoise: 2, altitude: 100, seed: 303, buildings: 230, people: 42000, areaKm2: 6, resources: { ambulances: 5, boats: 0, rescueTeams: 7, reliefTrucks: 5 } },
  },
  {
    id: 'cyclone-coastal',
    label: 'Cyclone Coastal',
    description: 'Wide coastal impact, wind damage, limited accessibility',
    overrides: { disasterType: 'Cyclone', severity: 7, gnssNoise: 6, altitude: 170, seed: 404, areaKm2: 16, people: 28000, resources: { ambulances: 4, boats: 5, rescueTeams: 5, reliefTrucks: 4 } },
  },
];

export const DISASTERS: DisasterType[] = ['Flood', 'Earthquake', 'Cyclone'];

export const FRAME_COUNT = 28;
export const FRAME_RATE = 12; // fps
export const TARGET_MEAN_ERROR_M = 10;
export const GEOREF_PASS_THRESHOLD_M = 10;
export const QA_ERROR_LIMIT_M = 10;
export const NOISE_INJECTION_SIGMA = 1; // noise is already in metres / degrees-scaled
export const EDGE_RESOLUTION_FACTOR = 0.5;
export const EDGE_FRAME_SKIP = 2;
export const EDGE_PRECISION_PENALTY = 0.06;
export const DEPOT_CAPACITY_M = 400;
export const PREP_TIME_MIN = 8;
export const DEGRADED_SPEED_FACTOR = 0.45;
export const PASSABLE_SPEED_MPS = 11;
export const CRITICAL_FACILITY_COUNT = { hospitals: 2, shelters: 3 };

export const CLASS_COLORS: Record<string, string> = {
  Person: '#f472b6',
  Vehicle: '#fbbf24',
  Building: '#38bdf8',
  'Affected Area': '#a78bfa',
};

export const DAMAGE_COLORS: Record<string, string> = {
  No: '#4ade80',
  Minor: '#facc15',
  Major: '#fb923c',
  Destroyed: '#f87171',
};

export const AGENT_META: { id: import('../types').AgentId; name: string; short: string; icon: string }[] = [
  { id: 'fusion', name: 'Data Fusion Agent', short: 'FUSE', icon: 'Layers' },
  { id: 'interpretation', name: 'Image Interpretation Agent', short: 'VISION', icon: 'ScanEye' },
  { id: 'georeferencing', name: 'Georeferencing Agent', short: 'GEO', icon: 'Crosshair' },
  { id: 'damage', name: 'Damage Analysis Agent', short: 'DAMAGE', icon: 'Building2' },
  { id: 'spatial', name: 'Spatial Reasoning Agent', short: 'SPATIAL', icon: 'Network' },
  { id: 'prioritisation', name: 'Prioritisation Agent', short: 'PRIORITY', icon: 'Target' },
  { id: 'planning', name: 'Response Planning Agent', short: 'PLAN', icon: 'Route' },
  { id: 'qa', name: 'Risk & Problem Checker', short: 'QA', icon: 'ShieldAlert' },
];
