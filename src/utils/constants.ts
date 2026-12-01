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

/** Live operations area: Guwahati, Assam, India — monsoon flood response. */
export const OPERATION = {
  city: 'Guwahati',
  state: 'Assam',
  country: 'India',
  region: 'Guwahati, Assam',
  event: 'Monsoon Flood Response',
  lat: 26.1445,
  lon: 91.7362,
  timezone: 'Asia/Kolkata',
  refreshSeconds: 60,
} as const;

export const DEFAULT_CONFIG: ScenarioConfig = {
  disasterType: 'Flood',
  severity: 8,
  seed: 260801,
  areaKm2: 9,
  buildings: 160,
  people: 26000,
  vehicles: 70,
  altitude: 120,
  gnssNoise: 2.2,
  yaw: 12,
  pitch: 5,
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
  resources: { ambulances: 6, boats: 5, rescueTeams: 7, reliefTrucks: 5 },
  originLat: OPERATION.lat,
  originLon: OPERATION.lon,
};

/** Plain-English labels for the eight steps, used by the operator dashboard. */
export const AGENT_STEPS: Record<import('../types').AgentId, { title: string; plain: string }> = {
  fusion: { title: 'Collect the evidence', plain: 'Satellite images, radar, roads, population and facility records are combined.' },
  interpretation: { title: 'Spot what matters', plain: 'The AI looks through the UAV footage for people, vehicles and damaged buildings.' },
  georeferencing: { title: 'Place it on the map', plain: 'Every sighting is converted into accurate latitude and longitude.' },
  damage: { title: 'Measure the damage', plain: 'Before and after images are compared to grade buildings, roads and flooding.' },
  spatial: { title: 'Find safe routes', plain: 'Blocked roads are removed and travel times to hospitals and shelters are worked out.' },
  prioritisation: { title: 'Rank the worst-hit areas', plain: 'Areas are scored by damage, people exposed and how hard they are to reach.' },
  planning: { title: 'Send help', plain: 'Boats, ambulances, rescue teams and relief trucks are assigned with ETAs.' },
  qa: { title: 'Double-check the plan', plain: 'The system flags low-confidence results, location errors and unmet needs.' },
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
