export interface CameraConfig {
  fov: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  followSpeed: number;
  targetXScale: number;
  targetZScale: number;
}

export const FOLLOW_CAMERA: CameraConfig = {
  fov: 42,
  offsetX: 0,
  offsetY: 14,
  offsetZ: 18.5,
  followSpeed: 6,
  targetXScale: 0.75,
  targetZScale: 0.6,
};

export interface StreetBuildingSpec {
  x: number;
  width: number;
  height: number;
  depth: number;
  wallColor: number;
  hasShutter: boolean;
  awningColor: number | null;
  hasBalcony: boolean;
  clothesColors: number[];
}

export const STREET_GOAL = {
  width: 4.8,
  height: 2.1,
  depth: 1.1,
  postRadius: 0.065,
} as const;

export const STREET_COLORS = {
  sky: 0x241e33,
  sun: 0xffcf96,
  hemiSky: 0xffdfb8,
  hemiGround: 0x3b3847,
  concrete: 0x827f77,
  apron: 0x6a6862,
  footpath: 0x99958c,
  crack: 0x4d4b46,
  line: 0xdad7ce,
  endWall: 0xa8a399,
  shutter: 0x64748b,
  windowFrame: 0x334155,
  windowGlass: 0x1e293b,
  balconyRail: 0x1e293b,
  goalPost: 0xf59e0b,
  goalNet: 0xe2e8f0,
  pole: 0x475569,
  wire: 0x1e293b,
} as const;

export const STREET_BUILDINGS: readonly StreetBuildingSpec[] = [
  {
    x: -17.5,
    width: 8.5,
    height: 8.2,
    depth: 5.5,
    wallColor: 0xe2d4b7,
    hasShutter: false,
    awningColor: null,
    hasBalcony: true,
    clothesColors: [0xef4444, 0xf8fafc],
  },
  {
    x: -8.8,
    width: 8.6,
    height: 9.4,
    depth: 5.8,
    wallColor: 0xd9a7a0,
    hasShutter: true,
    awningColor: 0xdc2626,
    hasBalcony: false,
    clothesColors: [],
  },
  {
    x: 0.2,
    width: 9.0,
    height: 8.6,
    depth: 5.5,
    wallColor: 0xb7d5c8,
    hasShutter: false,
    awningColor: null,
    hasBalcony: true,
    clothesColors: [0x14b8a6, 0xa855f7, 0xfacc15],
  },
  {
    x: 9.2,
    width: 8.6,
    height: 9.8,
    depth: 5.8,
    wallColor: 0xe4a86b,
    hasShutter: true,
    awningColor: 0x0284c7,
    hasBalcony: true,
    clothesColors: [0x38bdf8, 0xf97316],
  },
  {
    x: 17.8,
    width: 8.2,
    height: 8.0,
    depth: 5.5,
    wallColor: 0xcbd5e1,
    hasShutter: true,
    awningColor: 0x16a34a,
    hasBalcony: false,
    clothesColors: [],
  },
];

export const STREET_CRACKS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-11, -4, 3.2, 0.3],
  [-6, 5, 2.5, -0.45],
  [2, -6, 2.8, 0.2],
  [7, 4, 3.4, -0.25],
  [13, -2, 2.4, 0.5],
  [-14, 6, 2.1, -0.15],
];

export const STREET_SPECTATORS: ReadonlyArray<readonly [number, number, number, boolean]> = [
  [-13.5, -13.7, 0xfacc15, false],
  [-5.2, -13.6, 0x38bdf8, false],
  [-1.2, -13.9, 0xf43f5e, true],
  [-0.3, -13.9, 0x22c55e, true],
  [11.5, -13.7, 0xa855f7, false],
];
