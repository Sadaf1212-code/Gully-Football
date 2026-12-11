export interface PlayerConfig {
  name: string;
  speed: number;
  shotPower: number;
}

export interface PlayerTuning {
  acceleration: number;
  deceleration: number;
  turnRate: number;
  turnRateLowSpeed: number;
  turnRateHighSpeed: number;
  sprintTurnMultiplier: number;
  sprintMultiplier: number;
  inputDeadzone: number;
  dribbleReach: number;
  kickReach: number;
  maxControlHeight: number;
  dribbleLeadDistance: number;
  dribbleLeadSprint: number;
  dribbleLeadShield: number;
  dribbleLeadTime: number;
  dribbleCooldown: number;
  dribbleCooldownSprint: number;
  firstTouchSpeedThreshold: number;
  firstTouchDamp: number;
  playerCollisionRadius: number;
  maxDribbleBallSpeed: number;
  minDribbleSpeedThreshold: number;
  dribbleMaxTurnAngle: number;
  kickCooldown: number;
  passSpeed: number;
  shootMinPowerRatio: number;
  shootMaxChargeSeconds: number;
  shootMinLoft: number;
  shootMaxLoft: number;
  shotSpreadMaxRad: number;
  shotGoalAssistChance: number;
  tackleReach: number;
  tackleSpeed: number;
  tackleKnockSpeed: number;
  tackleCooldown: number;
  staminaDrainPerSec: number;
  staminaRegenPerSec: number;
  staminaMinToSprint: number;
  shieldSpeedMultiplier: number;
  oneTwoPassSpeed: number;
  finessePowerMultiplier: number;
  finesseLoft: number;
  chipPowerMultiplier: number;
  chipLoft: number;
  powerShotMultiplier: number;
  powerShotLoft: number;
  firstTimeShotBonus: number;
  autoSwitchCooldown: number;
  slideDuration: number;
  slideGetUpDuration: number;
  slideSpeed: number;
  slideFriction: number;
  slideBallHitRadius: number;
  slidePlayerHitRadius: number;
}

// Placeholder. Replace with your player features later.
export const DEFAULT_PLAYER: PlayerConfig = { name: 'Player', speed: 6, shotPower: 18 };

export const PLAYER_TUNING: PlayerTuning = {
  acceleration: 24,
  deceleration: 20,
  turnRate: 10,
  turnRateLowSpeed: 14,
  turnRateHighSpeed: 6.5,
  sprintTurnMultiplier: 0.72,
  sprintMultiplier: 1.4,
  inputDeadzone: 0.05,
  dribbleReach: 0.9,
  kickReach: 1.2,
  maxControlHeight: 1.2,
  dribbleLeadDistance: 0.54,
  dribbleLeadSprint: 1.05,
  dribbleLeadShield: 0.42,
  dribbleLeadTime: 0.18,
  dribbleCooldown: 0.14,
  dribbleCooldownSprint: 0.22,
  firstTouchSpeedThreshold: 4.5,
  firstTouchDamp: 0.32,
  playerCollisionRadius: 0.36,
  maxDribbleBallSpeed: 12,
  minDribbleSpeedThreshold: 0.15,
  dribbleMaxTurnAngle: Math.PI * 0.65,
  kickCooldown: 0.25,
  passSpeed: 12,
  shootMinPowerRatio: 0.45,
  shootMaxChargeSeconds: 0.6,
  shootMinLoft: 0.5,
  shootMaxLoft: 4.5,
  shotSpreadMaxRad: 0.14,
  shotGoalAssistChance: 0.8,
  tackleReach: 1.5,
  tackleSpeed: 9,
  tackleKnockSpeed: 8,
  tackleCooldown: 0.45,
  staminaDrainPerSec: 0.25,
  staminaRegenPerSec: 0.18,
  staminaMinToSprint: 0.15,
  shieldSpeedMultiplier: 0.45,
  oneTwoPassSpeed: 12.5,
  finessePowerMultiplier: 0.9,
  finesseLoft: 2.2,
  chipPowerMultiplier: 0.65,
  chipLoft: 6.4,
  powerShotMultiplier: 1.25,
  powerShotLoft: 2.0,
  firstTimeShotBonus: 1.15,
  autoSwitchCooldown: 0.8,
  slideDuration: 0.36,
  slideGetUpDuration: 0.28,
  slideSpeed: 10.5,
  slideFriction: 6.5,
  slideBallHitRadius: 1.0,
  slidePlayerHitRadius: 0.78,
};
