export const STATES = { west_bengal: 'West Bengal', uttarakhand: 'Uttarakhand', karnataka: 'Karnataka', telangana: 'Telangana' } as const;
export type StateId = keyof typeof STATES;
export type CityId = 'kolkata' | 'haridwar' | 'dehradun' | 'rishikesh' | 'bengaluru' | 'hyderabad';
export type LandmarkKind = 'marble_hall' | 'river_bridge' | 'clock_tower' | 'ghats' | 'rope_bridge' | 'state_house' | 'four_towers' | 'glass_house' | 'holy_ghat' | 'hill_temple' | 'tiered_temple' | 'forest_institute' | 'palace' | 'lake_statue' | 'fort';
/** Several blocks that belong together. Rough edges in metres; the plan moves them to the nearest streets. */
export type AreaKind = 'river' | 'lake' | 'park' | 'airport' | 'square';
export type AreaDef = { kind: AreaKind; name: string; x0: number; z0: number; x1: number; z1: number };
export type City = {
  id: CityId; name: string; state: StateId; seed: number; /** Metres from the middle to the edge of the streets. */ half: number; line: string;
  airport: boolean; /** Middle of the busiest quarter, and how far it reaches. */ core: { x: number; z: number; r: number }; /** Floors of the tallest towers. */ tall: number;
  /** 0 is flat land all around, 1 is a valley between high hills. */ hills: number;
  /** Paint for walls, and for shutters, doors and awnings. */ walls: readonly string[]; trims: readonly string[];
  /** How many of the houses are old ones with shutters and cornices, from 0 to 1. */ old: number; palms: number;
  taxi: 'taxi' | 'cab'; cows: number; areas: readonly AreaDef[]; landmarks: readonly { kind: LandmarkKind; name: string; /** One line for whoever thinks of going there. */ line: string; x: number; z: number }[];
  /** Where it lies on the map of the country, in parts of its width and height. */ at: readonly [number, number];
};

const river = (name: string, x0: number, x1: number): AreaDef => ({ kind: 'river', name, x0, x1, z0: -1e4, z1: 1e4 });
/** Six cities in four states. Everything else about them follows from these lines. */
export const CITIES: Record<CityId, City> = {
  kolkata: {
    id: 'kolkata', name: 'Kolkata', state: 'west_bengal', seed: 7001, half: 3600, line: 'Yellow taxis, old balconies, and the river', airport: true, core: { x: 820, z: 560, r: 700 }, tall: 34, hills: 0,
    walls: ['#e3c99a', '#d8a96f', '#c98a6a', '#e9dcc3', '#b9c4b1', '#d9b7a0', '#a9bcc4', '#efe6d4', '#c7a58a'], trims: ['#3f6b57', '#7a3b2e', '#2f5168', '#8a6a3a', '#5a4636'], old: 0.5, palms: 0.35, taxi: 'taxi', cows: 0.15,
    areas: [river('The river', -1080, -640), { kind: 'park', name: 'The Maidan', x0: -640, z0: 260, x1: -60, z1: 900 }, { kind: 'airport', name: 'Kolkata Airport', x0: -300, z0: -2950, x1: 2300, z1: -2150 }, { kind: 'lake', name: 'East Lake', x0: 1500, z0: -500, x1: 2050, z1: 40 }],
    landmarks: [{ kind: 'marble_hall', name: 'Victoria Memorial', line: 'White marble and wide lawns', x: -350, z: 700 }, { kind: 'river_bridge', name: 'Howrah Bridge', line: 'Steel over the river, day and night', x: -860, z: 0 }], at: [0.76, 0.49],
  },
  haridwar: {
    id: 'haridwar', name: 'Haridwar', state: 'uttarakhand', seed: 7102, half: 2400, line: 'Lamps on the water at dusk', airport: false, core: { x: 420, z: 260, r: 300 }, tall: 9, hills: 0.75,
    walls: ['#e8b05c', '#e58f4a', '#f0dcb0', '#d9785a', '#f3e7cf', '#cdb58d', '#e6c3a0'], trims: ['#9b3b2a', '#b8762b', '#4a6b52', '#7a4a2f'], old: 0.6, palms: 0.1, taxi: 'cab', cows: 0.8,
    areas: [river('The Ganga', -520, -190), { kind: 'park', name: 'Riverside Garden', x0: -190, z0: 380, x1: 180, z1: 700 }],
    landmarks: [{ kind: 'holy_ghat', name: 'Har Ki Pauri', line: 'Steps, spires and lamps on the water', x: -190, z: 60 }, { kind: 'hill_temple', name: 'Mansa Devi Hill', line: 'The temple on the hill, and its ropeway', x: -150, z: 20 }], at: [0.33, 0.24],
  },
  dehradun: {
    id: 'dehradun', name: 'Dehradun', state: 'uttarakhand', seed: 7203, half: 2800, line: 'Bakeries, schools, and hills after the rain', airport: true, core: { x: 480, z: 300, r: 340 }, tall: 12, hills: 0.9,
    walls: ['#efe8d8', '#d9d2bd', '#b9c9b8', '#c9b49a', '#e4c7a6', '#a8b7a2', '#d7c1b0'], trims: ['#2f5a3f', '#7a2f2f', '#4b4a3a', '#8f6b3d'], old: 0.35, palms: 0.02, taxi: 'cab', cows: 0.25,
    areas: [{ kind: 'airport', name: 'Dehradun Airport', x0: -300, z0: -2550, x1: 2200, z1: -1750 }, { kind: 'park', name: 'Forest Park', x0: -900, z0: 300, x1: -350, z1: 850 }],
    landmarks: [{ kind: 'clock_tower', name: 'Ghanta Ghar', line: 'The clock tower with six faces', x: 480, z: 300 }, { kind: 'forest_institute', name: 'Forest Research Institute', line: 'Red brick, arches and endless lawns', x: -620, z: 560 }], at: [0.32, 0.215],
  },
  rishikesh: {
    id: 'rishikesh', name: 'Rishikesh', state: 'uttarakhand', seed: 7304, half: 1900, line: 'A bridge of ropes, and a green river', airport: false, core: { x: 330, z: 220, r: 220 }, tall: 6, hills: 1,
    walls: ['#f2ead8', '#e9c98f', '#d99a6c', '#c8d3c0', '#efe0c2', '#e3a35f'], trims: ['#2f6b63', '#a5482f', '#5f7a3f', '#7a5a35'], old: 0.3, palms: 0.05, taxi: 'cab', cows: 0.7,
    areas: [river('The Ganga', -470, -190), { kind: 'park', name: 'Banyan Garden', x0: -190, z0: 260, x1: 120, z1: 560 }],
    landmarks: [{ kind: 'rope_bridge', name: 'Lakshman Jhula', line: 'The bridge that sways above the green river', x: -330, z: 0 }, { kind: 'ghats', name: 'Triveni Ghat', line: 'Lamps on the water at dusk', x: -190, z: 160 }, { kind: 'tiered_temple', name: 'Tera Manzil Temple', line: 'Thirteen storeys of bells above the bridge', x: -126, z: 84 }], at: [0.335, 0.225],
  },
  bengaluru: {
    id: 'bengaluru', name: 'Bengaluru', state: 'karnataka', seed: 7405, half: 3600, line: 'Glass towers, rain trees, filter coffee', airport: true, core: { x: 760, z: 460, r: 760 }, tall: 38, hills: 0.1,
    walls: ['#ece7dc', '#cfd6d2', '#e2cfb6', '#c9a98d', '#d8dfe0', '#b8a48e', '#e6d8c4'], trims: ['#2d4a5c', '#8a3f33', '#3c5a45', '#6a6a6e'], old: 0.12, palms: 0.15, taxi: 'cab', cows: 0.15,
    areas: [{ kind: 'park', name: 'Garden City Park', x0: -780, z0: 150, x1: -180, z1: 820 }, { kind: 'lake', name: 'Heron Lake', x0: 1500, z0: 700, x1: 2100, z1: 1250 }, { kind: 'airport', name: 'Bengaluru Airport', x0: -300, z0: -2950, x1: 2300, z1: -2150 }],
    landmarks: [{ kind: 'state_house', name: 'Vidhana Soudha', line: 'Granite, columns and a great dome', x: -420, z: 60 }, { kind: 'glass_house', name: 'Lalbagh Glass House', line: 'A hall of glass full of flowers', x: -480, z: 520 }, { kind: 'palace', name: 'Bangalore Palace', line: 'Turrets, battlements and ivy', x: -260, z: 760 }], at: [0.375, 0.785],
  },
  hyderabad: {
    id: 'hyderabad', name: 'Hyderabad', state: 'telangana', seed: 7506, half: 3600, line: 'Four towers, pearls, and biryani', airport: true, core: { x: 700, z: 520, r: 660 }, tall: 30, hills: 0.15,
    walls: ['#ead9b8', '#d9b98a', '#c79a6b', '#f0e7d6', '#b9b09a', '#e0c2a2', '#cdb9a6'], trims: ['#5a3a2a', '#2f5a55', '#7a4f2c', '#40495a'], old: 0.35, palms: 0.3, taxi: 'cab', cows: 0.3,
    areas: [{ kind: 'lake', name: 'The Great Lake', x0: -1350, z0: -500, x1: -600, z1: 420 }, { kind: 'park', name: 'Lakeside Park', x0: -600, z0: 150, x1: -250, z1: 560 }, { kind: 'airport', name: 'Hyderabad Airport', x0: -300, z0: -2950, x1: 2300, z1: -2150 }],
    landmarks: [{ kind: 'four_towers', name: 'Charminar', line: 'Four towers over four arches', x: 560, z: 160 }, { kind: 'lake_statue', name: 'Hussain Sagar Statue', line: 'The great stone figure in the lake', x: -690, z: 60 }, { kind: 'fort', name: 'Golconda Fort', line: 'Walls and bastions on the granite hill', x: -430, z: 360 }], at: [0.415, 0.625],
  },
};
export const CITY_IDS = Object.keys(CITIES) as CityId[];
export const isCity = (id: string): id is CityId => Object.hasOwn(CITIES, id);
export const cityName = (id: CityId): string => CITIES[id].name;
/** Our house stands in every city. This is the one that opens when nobody has chosen. */
export const FIRST_CITY: CityId = 'kolkata';
export const AIRPORTS: readonly CityId[] = CITY_IDS.filter((id) => CITIES[id].airport);
