import { PITCH } from '../config/fields';
import { DEFAULT_PLAYER, PLAYER_TUNING, type PlayerConfig } from '../config/players';
import { DEFAULT_SKILL_DIR, type SkillId } from '../config/skills';
import { clamp, type Vec2 } from '../core/math';
import type { Action, Command } from '../input/commands';

export type TeamId = 'home' | 'away';

export interface PlayerState {
  id: string;
  team: TeamId;
  pos: Vec2;
  vel: Vec2;
  /** Facing angle in radians (0 = +x, PI/2 = +y). */
  facing: number;
  sprinting: boolean;
  stamina: number;
  shielding: boolean;
  oneTwoBoostTimer: number;
  chargingShot: boolean;
  /** Normalized shot charge in [0, 1]. */
  shotCharge: number;
  dribbleCooldown: number;
  kickCooldown: number;
  slideTimer: number;
  getUpTimer: number;
  slideHitBall: boolean;
  activeSkill: SkillId | null;
  skillTimer: number;
  skillCooldown: number;
  skillDir: Vec2;
  /** Actions held on the previous step, used to detect press and release. */
  prevActions: Action[];
}

export interface ActionEdges {
  pressed: Action[];
  released: Action[];
}

export interface PlayerStepResult {
  player: PlayerState;
  edges: ActionEdges;
  passTriggered: boolean;
  oneTwoTriggered: boolean;
  finesseTriggered: boolean;
  chipTriggered: boolean;
  powerTriggered: boolean;
  firstTimeShotTriggered: boolean;
  skillTriggered: boolean;
  rainbowTriggered: boolean;
  skillDir: Vec2 | null;
  /** Non-null on the step shoot is released after charging. */
  shootPowerRatio: number | null;
  aimDir: Vec2;
}

/** Creates an idle player state at the given pitch position and facing angle. */
export function createPlayer(
  id: string,
  team: TeamId,
  pos: Vec2 = { x: 0, y: 0 },
  facing = 0,
): PlayerState {
  return {
    id,
    team,
    pos: { x: pos.x, y: pos.y },
    vel: { x: 0, y: 0 },
    facing: normalizeAngle(facing),
    sprinting: false,
    stamina: 1,
    shielding: false,
    oneTwoBoostTimer: 0,
    chargingShot: false,
    shotCharge: 0,
    dribbleCooldown: 0,
    kickCooldown: 0,
    slideTimer: 0,
    getUpTimer: 0,
    slideHitBall: false,
    activeSkill: null,
    skillTimer: 0,
    skillCooldown: 0,
    skillDir: { ...DEFAULT_SKILL_DIR },
    prevActions: [],
  };
}

/** Detects newly pressed and newly released actions between consecutive steps. */
export function detectActionEdges(
  prevActions: readonly Action[],
  currentActions: readonly Action[],
): ActionEdges {
  const pressed = currentActions.filter((action) => !prevActions.includes(action));
  const released = prevActions.filter((action) => !currentActions.includes(action));
  return { pressed, released };
}

/** Advances one player's movement, turning, sprint, cooldowns, and kick/charge edges. */
export function stepPlayer(
  player: PlayerState,
  command: Command,
  dt: number,
  config: PlayerConfig = DEFAULT_PLAYER,
  surface: { speedMultiplier?: number; staminaDrainMultiplier?: number } = {},
): PlayerStepResult {
  const held = deduplicateActions(command.actions);
  const edges = detectActionEdges(player.prevActions, held);

  const rawMag = Math.hypot(command.move.x, command.move.y);
  const hasMove = rawMag > PLAYER_TUNING.inputDeadzone;
  const moveDir: Vec2 = hasMove
    ? { x: command.move.x / rawMag, y: command.move.y / rawMag }
    : { x: Math.cos(player.facing), y: Math.sin(player.facing) };

  const clampedMag = hasMove ? Math.min(1, rawMag) : 0;
  const isSliding = player.slideTimer > 0;
  const isGettingUp = !isSliding && player.getUpTimer > 0;
  const lockedInSlide = isSliding || isGettingUp;

  const shielding = !lockedInSlide && held.includes('shield');
  const sprintAllowed = player.sprinting
    ? player.stamina > 0
    : player.stamina >= PLAYER_TUNING.staminaMinToSprint;
  const sprinting = !lockedInSlide && !shielding && hasMove && command.sprint && sprintAllowed;
  const drainMult = surface.staminaDrainMultiplier ?? 1;
  const stamina = sprinting
    ? clamp(player.stamina - PLAYER_TUNING.staminaDrainPerSec * drainMult * dt, 0, 1)
    : clamp(player.stamina + PLAYER_TUNING.staminaRegenPerSec * dt, 0, 1);

  const currentSpeed = Math.hypot(player.vel.x, player.vel.y);
  const maxSprintSpeed = config.speed * PLAYER_TUNING.sprintMultiplier;
  const speedRatio = maxSprintSpeed > 0 ? clamp(currentSpeed / maxSprintSpeed, 0, 1) : 0;
  const baseTurnRate =
    PLAYER_TUNING.turnRateLowSpeed +
    (PLAYER_TUNING.turnRateHighSpeed - PLAYER_TUNING.turnRateLowSpeed) * speedRatio;
  const effectiveTurnRate = baseTurnRate * (sprinting ? PLAYER_TUNING.sprintTurnMultiplier : 1);

  const facing =
    !lockedInSlide && hasMove
      ? rotateTowards(player.facing, Math.atan2(moveDir.y, moveDir.x), effectiveTurnRate * dt)
      : player.facing;

  const oneTwoBoostTimer = Math.max(0, player.oneTwoBoostTimer - dt);
  const surfaceMult = surface.speedMultiplier ?? 1;
  const sprintMult =
    sprinting || oneTwoBoostTimer > 0 ? PLAYER_TUNING.sprintMultiplier : 1;
  const shieldMult = shielding ? PLAYER_TUNING.shieldSpeedMultiplier : 1;
  const maxSpeed = config.speed * surfaceMult * sprintMult * shieldMult * clampedMag;
  const targetVel: Vec2 =
    !lockedInSlide && hasMove
      ? { x: moveDir.x * maxSpeed, y: moveDir.y * maxSpeed }
      : { x: 0, y: 0 };

  let vel: Vec2;
  if (isSliding) {
    const slideDamping = Math.exp(-PLAYER_TUNING.slideFriction * dt);
    vel = { x: player.vel.x * slideDamping, y: player.vel.y * slideDamping };
  } else {
    const accelRate = !lockedInSlide && hasMove ? PLAYER_TUNING.acceleration : PLAYER_TUNING.deceleration;
    vel = moveTowardsVec(player.vel, targetVel, accelRate * dt);
  }

  let nextSlideTimer = Math.max(0, player.slideTimer - dt);
  let nextGetUpTimer = player.getUpTimer;
  if (isSliding && nextSlideTimer === 0) {
    nextGetUpTimer = PLAYER_TUNING.slideGetUpDuration;
  } else if (isGettingUp) {
    nextGetUpTimer = Math.max(0, player.getUpTimer - dt);
  }
  const nextSlideHitBall = nextSlideTimer > 0 ? player.slideHitBall : false;

  const halfLength = PITCH.length / 2;
  const halfWidth = PITCH.width / 2;
  let x = player.pos.x + vel.x * dt;
  let y = player.pos.y + vel.y * dt;

  if (x < -halfLength) {
    x = -halfLength;
    if (vel.x < 0) vel = { x: 0, y: vel.y };
  } else if (x > halfLength) {
    x = halfLength;
    if (vel.x > 0) vel = { x: 0, y: vel.y };
  }

  if (y < -halfWidth) {
    y = -halfWidth;
    if (vel.y < 0) vel = { x: vel.x, y: 0 };
  } else if (y > halfWidth) {
    y = halfWidth;
    if (vel.y > 0) vel = { x: vel.x, y: 0 };
  }

  let chargingShot = player.chargingShot;
  let shotCharge = player.shotCharge;
  let shootPowerRatio: number | null = null;

  if (edges.pressed.includes('shoot')) {
    chargingShot = true;
    shotCharge = 0;
  }
  if (held.includes('shoot') && chargingShot) {
    shotCharge = clamp(shotCharge + dt / PLAYER_TUNING.shootMaxChargeSeconds, 0, 1);
  }
  if (edges.released.includes('shoot') && chargingShot) {
    shootPowerRatio = shotCharge;
    chargingShot = false;
    shotCharge = 0;
  }

  const nextPlayer: PlayerState = {
    id: player.id,
    team: player.team,
    pos: { x, y },
    vel,
    facing,
    sprinting,
    stamina,
    shielding,
    oneTwoBoostTimer,
    chargingShot,
    shotCharge,
    dribbleCooldown: Math.max(0, player.dribbleCooldown - dt),
    kickCooldown: Math.max(0, player.kickCooldown - dt),
    slideTimer: nextSlideTimer,
    getUpTimer: nextGetUpTimer,
    slideHitBall: nextSlideHitBall,
    activeSkill: player.activeSkill,
    skillTimer: player.skillTimer,
    skillCooldown: Math.max(0, player.skillCooldown - dt),
    skillDir: { ...player.skillDir },
    prevActions: held,
  };

  const aimDir: Vec2 = hasMove
    ? moveDir
    : { x: Math.cos(facing), y: Math.sin(facing) };

  const skillDir = command.skillDir
    ? { ...command.skillDir }
    : hasMove
      ? moveDir
      : null;

  return {
    player: nextPlayer,
    edges,
    passTriggered: edges.pressed.includes('pass'),
    oneTwoTriggered: edges.pressed.includes('one_two'),
    finesseTriggered: edges.pressed.includes('finesse'),
    chipTriggered: edges.pressed.includes('chip'),
    powerTriggered: edges.released.includes('shoot') && held.includes('power') || edges.pressed.includes('power'),
    firstTimeShotTriggered: edges.pressed.includes('shoot'),
    skillTriggered: edges.pressed.includes('skill') || edges.pressed.includes('rainbow'),
    rainbowTriggered: edges.pressed.includes('rainbow') || held.includes('rainbow'),
    skillDir,
    shootPowerRatio,
    aimDir,
  };
}

function deduplicateActions(actions: readonly Action[]): Action[] {
  const unique: Action[] = [];
  for (const action of actions) {
    if (!unique.includes(action)) unique.push(action);
  }
  return unique;
}

function normalizeAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function rotateTowards(current: number, target: number, maxDelta: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxDelta) return normalizeAngle(target);
  return normalizeAngle(current + Math.sign(diff) * maxDelta);
}

function moveTowardsVec(current: Vec2, target: Vec2, maxDelta: number): Vec2 {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxDelta || dist === 0) return { x: target.x, y: target.y };
  return {
    x: current.x + (dx / dist) * maxDelta,
    y: current.y + (dy / dist) * maxDelta,
  };
}
