export type AnimationSlot =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'kick'
  | 'tackle'
  | 'slide'
  | 'dive'
  | 'celebrate';

export const ASSET_PATHS = {
  playerGlb: '/models/player.glb',
  fallbackPlayerGlb: '/models/mesh_yqvCsgT.glb',
  logoPng: '/logo.png',
} as const;

export const ANIMATION_CONFIG = {
  blendSeconds: 0.14,
  runThresholdSpeed: 0.35,
  sprintThresholdSpeed: 5.4,
  runRefSpeed: 4.5,
  sprintRefSpeed: 7.5,
  minTimeScale: 0.65,
  maxTimeScale: 1.65,
  modelTargetHeight: 1.7,
} as const;

export const ANIMATION_ALIASES: Record<AnimationSlot, readonly string[]> = {
  idle: ['idle', 'stand', 'breathing'],
  run: ['run', 'jog', 'walk'],
  sprint: ['sprint', 'fast_run', 'dash'],
  kick: ['kick', 'shoot', 'pass', 'strike'],
  tackle: ['tackle', 'standing_tackle'],
  slide: ['slide', 'slide_tackle'],
  dive: ['dive', 'gk_dive', 'save'],
  celebrate: ['celebrate', 'celebration', 'cheer', 'victory'],
};
