import {
  RAINBOW_LOFT_VZ,
  SKILL_LOSE_COOLDOWN,
  SKILL_PRESSURE_RADIUS,
  SKILLS,
  type SkillId,
} from '../config/skills';
import type { Vec2 } from '../core/math';
import type { BallState } from './ball';
import type { PlayerState } from './player';

/** Picks one of the 4 skills from swipe/input direction relative to player facing. */
export function selectSkill(facing: number, dir: Vec2 | null): SkillId {
  if (!dir) return 'step_over';
  const mag = Math.hypot(dir.x, dir.y);
  if (mag < 1e-4) return 'step_over';

  const nx = dir.x / mag;
  const ny = dir.y / mag;
  const fwdX = Math.cos(facing);
  const fwdY = Math.sin(facing);
  const rightX = -fwdY;
  const rightY = fwdX;

  const fwdDot = nx * fwdX + ny * fwdY;
  const rightDot = nx * rightX + ny * rightY;

  if (Math.abs(fwdDot) >= Math.abs(rightDot)) {
    return fwdDot >= 0 ? 'double_touch' : 'roulette';
  }
  return rightDot >= 0 ? 'step_over' : 'body_feint';
}

/** Starts a skill move if the player has the ball and is off cooldown. */
export function tryStartSkill(
  player: PlayerState,
  dir: Vec2 | null,
  hasBall: boolean,
  forceRainbow = false,
): PlayerState {
  if (!hasBall || player.skillTimer > 0 || player.skillCooldown > 0) {
    return player;
  }

  const skillId = forceRainbow ? 'rainbow_flick' : selectSkill(player.facing, dir);
  const spec = SKILLS[skillId];
  const rawDir = dir ?? { x: Math.cos(player.facing), y: Math.sin(player.facing) };
  const mag = Math.hypot(rawDir.x, rawDir.y);
  const normDir: Vec2 =
    mag > 1e-4
      ? { x: rawDir.x / mag, y: rawDir.y / mag }
      : { x: Math.cos(player.facing), y: Math.sin(player.facing) };

  return {
    ...player,
    activeSkill: skillId,
    skillTimer: spec.duration,
    skillCooldown: spec.duration + spec.cooldown,
    skillDir: normDir,
  };
}

/** Advances an active skill's duration and placeholder motion. */
export function stepActiveSkill(player: PlayerState, dt: number): PlayerState {
  if (!player.activeSkill || player.skillTimer <= 0) {
    return player;
  }

  const spec = SKILLS[player.activeSkill];
  const nextTimer = Math.max(0, player.skillTimer - dt);

  let facing = player.facing;
  if (player.activeSkill === 'roulette') {
    facing = Math.atan2(
      Math.sin(facing + (2 * Math.PI * dt) / spec.duration),
      Math.cos(facing + (2 * Math.PI * dt) / spec.duration),
    );
  }

  const fwdX = Math.cos(player.facing);
  const fwdY = Math.sin(player.facing);
  const rightX = -fwdY;
  const rightY = fwdX;
  const lateralSign = player.activeSkill === 'body_feint' ? -1 : 1;
  const phaseWave = Math.sin((nextTimer / spec.duration) * Math.PI);

  const vel: Vec2 =
    player.activeSkill === 'double_touch'
      ? { x: player.skillDir.x * spec.speedBoost, y: player.skillDir.y * spec.speedBoost }
      : {
          x: fwdX * spec.speedBoost + rightX * lateralSign * spec.lateralSpeed * phaseWave,
          y: fwdY * spec.speedBoost + rightY * lateralSign * spec.lateralSpeed * phaseWave,
        };

  return {
    ...player,
    vel,
    facing,
    activeSkill: nextTimer > 0 ? player.activeSkill : null,
    skillTimer: nextTimer,
  };
}

/** Applies skill ball touch or triggers lose-ball risk when an opponent is pressing closely. */
export function applySkillBallEffect(
  ball: BallState,
  player: PlayerState,
  opponents: readonly PlayerState[],
  random: () => number = Math.random,
): { ball: BallState; lostBall: boolean } {
  if (!player.activeSkill) {
    return { ball, lostBall: false };
  }

  const spec = SKILLS[player.activeSkill];
  const pressured = opponents.some(
    (opp) =>
      opp.team !== player.team &&
      Math.hypot(opp.pos.x - player.pos.x, opp.pos.y - player.pos.y) <= SKILL_PRESSURE_RADIUS,
  );

  if (pressured && random() < spec.loseBallRisk) {
    return {
      lostBall: true,
      ball: {
        ...ball,
        vel: {
          x: ball.vel.x * 0.35 + player.skillDir.x * 2.5,
          y: ball.vel.y * 0.35 + player.skillDir.y * 2.5,
        },
        lastTouchPlayerId: null,
      },
    };
  }

  const pushDir =
    player.activeSkill === 'roulette'
      ? { x: Math.cos(player.facing), y: Math.sin(player.facing) }
      : player.skillDir;
  const vz = player.activeSkill === 'rainbow_flick' ? RAINBOW_LOFT_VZ : ball.vz;

  return {
    lostBall: false,
    ball: {
      ...ball,
      vel: {
        x: pushDir.x * spec.ballTouchSpeed,
        y: pushDir.y * spec.ballTouchSpeed,
      },
      vz,
      lastTouchPlayerId: player.id,
    },
  };
}

export const SKILL_FAIL_DRIBBLE_COOLDOWN = SKILL_LOSE_COOLDOWN;
