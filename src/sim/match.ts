import { FIELDS, getSelectedField, PITCH, type FieldId } from '../config/fields';
import { STEP_SECONDS } from '../config/game';
import { DEFAULT_PLAYER, PLAYER_TUNING, type PlayerConfig } from '../config/players';
import type { MatchEvent } from '../core/events';
import type { Vec2 } from '../core/math';
import { emptyCommand, type Command } from '../input/commands';
import { buildAiCommands } from './ai/teammate';
import { createBall, stepBall, type BallState } from './ball';
import { stepPlayer, type PlayerState, type PlayerStepResult, type TeamId } from './player';
import {
  applySkillBallEffect,
  SKILL_FAIL_DRIBBLE_COOLDOWN,
  stepActiveSkill,
  tryStartSkill,
} from './skills';
import {
  advanceMatchClock,
  createFiveVFivePlayers,
  detectGoal,
  detectRestart,
  pickSoonestDefender,
  positionRestartTaker,
  resetPlayersForKickoff,
  switchControlledPlayer,
} from './rules';

export type MatchPhase = 'playing' | 'fulltime';

export interface MatchScore {
  home: number;
  away: number;
}

export interface ControlledPlayers {
  home: string;
  away: string;
}

export interface MatchState {
  field: FieldId;
  phase: MatchPhase;
  half: 1 | 2;
  kickoffTeam: TeamId;
  tick: number;
  elapsedSeconds: number;
  score: MatchScore;
  controlled: ControlledPlayers;
  autoSwitchCooldowns?: { home: number; away: number };
  lastEvent: MatchEvent | null;
  ball: BallState;
  players: PlayerState[];
}

export interface CreateMatchOptions {
  field?: FieldId;
  players?: PlayerState[];
  ball?: BallState;
}

/** Creates a plain serializable match state (defaults to 5 vs 5). */
export function createMatch(options: CreateMatchOptions = {}): MatchState {
  const players = options.players ?? createFiveVFivePlayers();
  const firstHome = players.find((p) => p.team === 'home')?.id ?? players[0]?.id ?? 'p1';
  const firstAway = players.find((p) => p.team === 'away')?.id ?? '';
  const field = getSelectedField() ?? options.field ?? 'street';

  return {
    field,
    phase: 'playing',
    half: 1,
    kickoffTeam: 'home',
    tick: 0,
    elapsedSeconds: 0,
    score: { home: 0, away: 0 },
    controlled: { home: firstHome, away: firstAway },
    autoSwitchCooldowns: { home: 0, away: 0 },
    lastEvent: { type: 'kickoff', half: 1, team: 'home' },
    ball: options.ball
      ? { ...options.ball, pos: { ...options.ball.pos }, vel: { ...options.ball.vel } }
      : createBall(),
    players,
  };
}

/** Resets score, clock, ball, and players for a fresh rematch on the same field. */
export function createRematch(state: MatchState): MatchState {
  const players = resetPlayersForKickoff(state.players);
  const firstHome = players.find((p) => p.team === 'home')?.id ?? players[0]?.id ?? 'p1';
  const firstAway = players.find((p) => p.team === 'away')?.id ?? '';

  return {
    field: state.field,
    phase: 'playing',
    half: 1,
    kickoffTeam: 'home',
    tick: 0,
    elapsedSeconds: 0,
    score: { home: 0, away: 0 },
    controlled: { home: firstHome, away: firstAway },
    autoSwitchCooldowns: { home: 0, away: 0 },
    lastEvent: { type: 'rematch' },
    ball: createBall(),
    players,
  };
}

/** Advances the match by one simulation step using per-player commands. */
export function stepMatch(
  state: MatchState,
  commands: Record<string, Command>,
  dt: number = STEP_SECONDS,
  playerConfigs: Record<string, PlayerConfig> = {},
  random: () => number = Math.random,
): MatchState {
  if (state.phase === 'fulltime') {
    return state;
  }

  const fieldConfig = FIELDS[state.field];
  const resolvedCommands = resolveCommands(state, commands);
  const steps: PlayerStepResult[] = state.players.map((player) => {
    const cmd = resolvedCommands[player.id] ?? emptyCommand();
    const cfg = playerConfigs[player.id] ?? DEFAULT_PLAYER;
    return stepPlayer(player, cmd, dt, cfg, {
      speedMultiplier: fieldConfig.playerSpeedMultiplier,
      staminaDrainMultiplier: fieldConfig.staminaDrainMultiplier,
    });
  });

  let players = resolvePlayerOverlaps(steps.map((s) => stepActiveSkill(s.player, dt)));
  const controlled = { ...state.controlled };
  const autoSwitchCooldowns = {
    home: Math.max(0, (state.autoSwitchCooldowns?.home ?? 0) - dt),
    away: Math.max(0, (state.autoSwitchCooldowns?.away ?? 0) - dt),
  };
  const manualSwitchedTeams = new Set<TeamId>();

  // Handle manual player switching on 'switch' press (always works).
  for (const step of steps) {
    if (!step.edges.pressed.includes('switch')) continue;
    const team = step.player.team;
    const nextId = switchControlledPlayer(players, team, controlled[team], state.ball.pos);
    if (nextId !== controlled[team]) {
      controlled[team] = nextId;
      manualSwitchedTeams.add(team);
      players = players.map((p) =>
        p.id === step.player.id ? { ...p, chargingShot: false, shotCharge: 0, prevActions: [] } : p,
      );
    }
  }

  let ball = state.ball;
  let kickedPlayerId: string | null = null;

  // Trigger skill moves when pressing 'skill' with the ball.
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!step.skillTriggered) continue;
    const hasBall = canReachBall(players[i].pos, ball, PLAYER_TUNING.kickReach);
    const started = tryStartSkill(players[i], step.skillDir, hasBall, step.rainbowTriggered);
    if (started !== players[i]) {
      const outcome = applySkillBallEffect(ball, started, players, random);
      ball = outcome.ball;
      players[i] = outcome.lostBall
        ? { ...started, activeSkill: null, skillTimer: 0, dribbleCooldown: SKILL_FAIL_DRIBBLE_COOLDOWN }
        : { ...started, dribbleCooldown: started.skillTimer };
      kickedPlayerId = players[i].id;
    }
  }

  // Resolve tackles and kicks before dribbling.
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const player = players[i];
    const cfg = playerConfigs[player.id] ?? DEFAULT_PLAYER;

    if (
      step.edges.pressed.includes('slide') &&
      player.kickCooldown <= 0 &&
      player.slideTimer <= 0 &&
      player.getUpTimer <= 0
    ) {
      const dirX = Math.cos(player.facing);
      const dirY = Math.sin(player.facing);
      players[i] = {
        ...player,
        vel: { x: dirX * PLAYER_TUNING.slideSpeed, y: dirY * PLAYER_TUNING.slideSpeed },
        slideTimer: PLAYER_TUNING.slideDuration,
        getUpTimer: 0,
        slideHitBall: false,
        kickCooldown: PLAYER_TUNING.slideDuration + PLAYER_TUNING.slideGetUpDuration,
      };
    }

    if (players[i].slideTimer > 0 && !players[i].slideHitBall) {
      const slider = players[i];
      if (canReachBall(slider.pos, ball, PLAYER_TUNING.slideBallHitRadius)) {
        const dirX = Math.cos(slider.facing);
        const dirY = Math.sin(slider.facing);
        ball = {
          ...ball,
          vel: { x: dirX * PLAYER_TUNING.tackleKnockSpeed, y: dirY * PLAYER_TUNING.tackleKnockSpeed },
          vz: 0,
          lastTouchPlayerId: slider.id,
        };
        players[i] = { ...slider, slideHitBall: true };
        players = applyTackleDispossess(players, players[i], ball.pos);
        kickedPlayerId = slider.id;
        break;
      }
      const fouled = players.find(
        (opp) =>
          opp.team !== slider.team &&
          Math.hypot(opp.pos.x - slider.pos.x, opp.pos.y - slider.pos.y) <=
            PLAYER_TUNING.slidePlayerHitRadius,
      );
      if (fouled) {
        const cleared = players.map((p) => ({ ...p, slideTimer: 0, getUpTimer: 0, slideHitBall: false }));
        return {
          ...state,
          tick: state.tick + 1,
          elapsedSeconds: state.elapsedSeconds + dt,
          controlled,
          autoSwitchCooldowns,
          lastEvent: null,
          ball: createBall(fouled.pos),
          players: positionRestartTaker(cleared, {
            kind: 'free_kick',
            team: fouled.team,
            pos: fouled.pos,
          }),
        };
      }
    }

    if (step.edges.pressed.includes('tackle') && player.kickCooldown <= 0) {
      players[i] = {
        ...player,
        vel: {
          x: step.aimDir.x * PLAYER_TUNING.tackleSpeed,
          y: step.aimDir.y * PLAYER_TUNING.tackleSpeed,
        },
        kickCooldown: PLAYER_TUNING.tackleCooldown,
      };
      if (canReachBall(player.pos, ball, PLAYER_TUNING.tackleReach)) {
        ball = {
          ...ball,
          vel: {
            x: step.aimDir.x * PLAYER_TUNING.tackleKnockSpeed,
            y: step.aimDir.y * PLAYER_TUNING.tackleKnockSpeed,
          },
          vz: 0,
          lastTouchPlayerId: player.id,
        };
        players = applyTackleDispossess(players, players[i], ball.pos);
        kickedPlayerId = player.id;
        break;
      }
    }

    if (!canReachBall(player.pos, ball, PLAYER_TUNING.kickReach) || player.kickCooldown > 0) {
      continue;
    }

    if (step.finesseTriggered) {
      const speed = cfg.shotPower * PLAYER_TUNING.finessePowerMultiplier;
      ball = { ...ball, vel: { x: step.aimDir.x * speed, y: step.aimDir.y * speed }, vz: PLAYER_TUNING.finesseLoft, lastTouchPlayerId: player.id };
      players[i] = withCooldowns(player, PLAYER_TUNING.kickCooldown);
      kickedPlayerId = player.id;
      break;
    }

    if (step.chipTriggered) {
      const speed = cfg.shotPower * PLAYER_TUNING.chipPowerMultiplier;
      ball = { ...ball, vel: { x: step.aimDir.x * speed, y: step.aimDir.y * speed }, vz: PLAYER_TUNING.chipLoft, lastTouchPlayerId: player.id };
      players[i] = withCooldowns(player, PLAYER_TUNING.kickCooldown);
      kickedPlayerId = player.id;
      break;
    }

    if (step.powerTriggered) {
      const speed = cfg.shotPower * PLAYER_TUNING.powerShotMultiplier;
      ball = { ...ball, vel: { x: step.aimDir.x * speed, y: step.aimDir.y * speed }, vz: PLAYER_TUNING.powerShotLoft, lastTouchPlayerId: player.id };
      players[i] = withCooldowns(player, PLAYER_TUNING.kickCooldown);
      kickedPlayerId = player.id;
      break;
    }

    if (step.firstTimeShotTriggered && isIncomingPass(player.pos, ball)) {
      const speed = cfg.shotPower * PLAYER_TUNING.firstTimeShotBonus;
      ball = { ...ball, vel: { x: step.aimDir.x * speed, y: step.aimDir.y * speed }, vz: PLAYER_TUNING.finesseLoft, lastTouchPlayerId: player.id };
      players[i] = withCooldowns({ ...player, chargingShot: false, shotCharge: 0 }, PLAYER_TUNING.kickCooldown);
      kickedPlayerId = player.id;
      break;
    }

    if (step.shootPowerRatio !== null) {
      ball = applyShot(ball, player, step.aimDir, step.shootPowerRatio, cfg.shotPower);
      players[i] = withCooldowns(player, PLAYER_TUNING.kickCooldown);
      kickedPlayerId = player.id;
      break;
    }

    if (step.oneTwoTriggered) {
      const passDir = findPassTargetDir(player, step.aimDir, players);
      ball = { ...ball, vel: { x: passDir.x * PLAYER_TUNING.oneTwoPassSpeed, y: passDir.y * PLAYER_TUNING.oneTwoPassSpeed }, vz: 0, lastTouchPlayerId: player.id };
      players[i] = { ...withCooldowns(player, PLAYER_TUNING.kickCooldown), oneTwoBoostTimer: 0.9 };
      kickedPlayerId = player.id;
      break;
    }

    if (step.passTriggered) {
      ball = applyPass(ball, player, step.aimDir, players);
      players[i] = withCooldowns(player, PLAYER_TUNING.kickCooldown);
      kickedPlayerId = player.id;
      break;
    }
  }

  if (kickedPlayerId === null) {
    const dribblerIndex = findClosestDribbler(players, ball);
    if (dribblerIndex !== -1) {
      const dribbler = players[dribblerIndex];
      ball = applyDribbleTouch(ball, dribbler, steps[dribblerIndex].aimDir, players);
      const cooldown = dribbler.sprinting
        ? PLAYER_TUNING.dribbleCooldownSprint
        : PLAYER_TUNING.dribbleCooldown;
      players[dribblerIndex] = { ...dribbler, dribbleCooldown: cooldown };
    }
  }

  const nextBall = stepBall(ball, fieldConfig, dt);
  applyAutoSwitch(
    players,
    nextBall,
    state.ball.lastTouchPlayerId,
    controlled,
    autoSwitchCooldowns,
    manualSwitchedTeams,
  );

  // Check goal -> update score and reset to kickoff.
  const scoringTeam = detectGoal(nextBall);
  if (scoringTeam !== null) {
    const score: MatchScore = {
      home: state.score.home + (scoringTeam === 'home' ? 1 : 0),
      away: state.score.away + (scoringTeam === 'away' ? 1 : 0),
    };
    const nextKickoffTeam: TeamId = scoringTeam === 'home' ? 'away' : 'home';
    return {
      ...state,
      tick: state.tick + 1,
      elapsedSeconds: state.elapsedSeconds + dt,
      score,
      kickoffTeam: nextKickoffTeam,
      controlled,
      lastEvent: { type: 'goal', scoringTeam, score },
      ball: createBall(),
      players: resetPlayersForKickoff(players),
    };
  }

  // Check kick-ins, corners, and goal kicks when walls are off (Beach / Grass).
  if (!fieldConfig.hasWalls) {
    const restart = detectRestart(nextBall, players);
    if (restart) {
      return {
        ...state,
        tick: state.tick + 1,
        elapsedSeconds: state.elapsedSeconds + dt,
        controlled,
        lastEvent: null,
        ball: createBall(restart.pos),
        players: positionRestartTaker(players, restart),
      };
    }
  }

  // Advance two 2-minute halves -> halftime kickoff or fulltime.
  const clock = advanceMatchClock(state.half, state.elapsedSeconds, dt);
  if (clock.reachedFullTime) {
    return {
      ...state,
      phase: 'fulltime',
      half: 2,
      tick: state.tick + 1,
      elapsedSeconds: clock.elapsedSeconds,
      controlled,
      lastEvent: { type: 'fulltime', score: { ...state.score } },
      ball: nextBall,
      players,
    };
  }

  if (clock.enteredSecondHalf) {
    return {
      ...state,
      half: 2,
      kickoffTeam: 'away',
      tick: state.tick + 1,
      elapsedSeconds: clock.elapsedSeconds,
      controlled,
      lastEvent: { type: 'halftime', score: { ...state.score } },
      ball: createBall(),
      players: resetPlayersForKickoff(players),
    };
  }

  return {
    ...state,
    half: clock.half,
    tick: state.tick + 1,
    elapsedSeconds: clock.elapsedSeconds,
    controlled,
    autoSwitchCooldowns,
    lastEvent: null,
    ball: nextBall,
    players,
  };
}

function applyAutoSwitch(
  players: readonly PlayerState[],
  ball: BallState,
  prevLastTouchId: string | null,
  controlled: ControlledPlayers,
  cooldowns: { home: number; away: number },
  manualSwitchedTeams: Set<TeamId>,
): void {
  const lastTouchPlayer = players.find((p) => p.id === ball.lastTouchPlayerId) ?? null;

  for (const team of ['home', 'away'] as const) {
    if (manualSwitchedTeams.has(team) || cooldowns[team] > 0) continue;

    // 1. Teammate receives the ball -> switch control to him.
    if (
      lastTouchPlayer &&
      lastTouchPlayer.team === team &&
      lastTouchPlayer.id !== controlled[team] &&
      prevLastTouchId !== null &&
      prevLastTouchId !== lastTouchPlayer.id &&
      canReachBall(lastTouchPlayer.pos, ball, PLAYER_TUNING.kickReach)
    ) {
      controlled[team] = lastTouchPlayer.id;
      cooldowns[team] = PLAYER_TUNING.autoSwitchCooldown;
      continue;
    }

    // 2. In defence -> pick the player who can reach the ball soonest.
    const opponentHasBall =
      (lastTouchPlayer !== null && lastTouchPlayer.team !== team) ||
      players.some((p) => p.team !== team && canReachBall(p.pos, ball, PLAYER_TUNING.kickReach));
    const teamHasBall = players.some(
      (p) => p.team === team && canReachBall(p.pos, ball, PLAYER_TUNING.dribbleReach),
    );
    if (opponentHasBall && !teamHasBall) {
      const soonest = pickSoonestDefender(players, team, ball, DEFAULT_PLAYER.speed);
      if (soonest && soonest !== controlled[team]) {
        controlled[team] = soonest;
        cooldowns[team] = PLAYER_TUNING.autoSwitchCooldown;
      }
    }
  }
}

function resolveCommands(
  state: MatchState,
  commands: Record<string, Command>,
): Record<string, Command> {
  const homeId = state.controlled.home;
  const withHome =
    commands[homeId] || !commands.p1
      ? commands
      : { ...commands, [homeId]: commands.p1 };
  const ai = buildAiCommands(state, withHome);
  return { ...ai, ...withHome };
}

function applyTackleDispossess(
  players: readonly PlayerState[],
  tackler: PlayerState,
  ballPos: Vec2,
): PlayerState[] {
  return players.map((p) => {
    if (p.id === tackler.id || p.team === tackler.team) return p;
    const distToBall = Math.hypot(p.pos.x - ballPos.x, p.pos.y - ballPos.y);
    const tacklerDist = Math.hypot(tackler.pos.x - p.pos.x, tackler.pos.y - p.pos.y);
    if (p.shielding && tacklerDist > 0.75) return p;
    return distToBall <= PLAYER_TUNING.tackleReach
      ? { ...p, dribbleCooldown: PLAYER_TUNING.tackleCooldown }
      : p;
  });
}

function isIncomingPass(playerPos: Vec2, ball: BallState): boolean {
  const speed = Math.hypot(ball.vel.x, ball.vel.y);
  if (speed < 3.5) return false;
  const toPlayerX = playerPos.x - ball.pos.x;
  const toPlayerY = playerPos.y - ball.pos.y;
  return ball.vel.x * toPlayerX + ball.vel.y * toPlayerY > 0;
}

function canReachBall(playerPos: Vec2, ball: BallState, reach: number): boolean {
  if (ball.z > PLAYER_TUNING.maxControlHeight) return false;
  return Math.hypot(ball.pos.x - playerPos.x, ball.pos.y - playerPos.y) <= reach;
}

function withCooldowns(player: PlayerState, cooldown: number): PlayerState {
  return { ...player, kickCooldown: cooldown, dribbleCooldown: cooldown };
}

function findPassTargetDir(
  player: PlayerState,
  aimDir: Vec2,
  players: readonly PlayerState[],
): Vec2 {
  let bestDir: Vec2 | null = null;
  let bestScore = -Infinity;

  for (const mate of players) {
    if (mate.team !== player.team || mate.id === player.id) continue;
    const dx = mate.pos.x - player.pos.x;
    const dy = mate.pos.y - player.pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) continue;

    const nx = dx / dist;
    const ny = dy / dist;
    const dot = nx * aimDir.x + ny * aimDir.y;
    if (dot < 0.15) continue;

    const score = dot - dist * 0.015;
    if (score > bestScore) {
      bestScore = score;
      bestDir = { x: nx, y: ny };
    }
  }

  return bestDir ?? aimDir;
}

function applyPass(
  ball: BallState,
  player: PlayerState,
  dir: Vec2,
  players: readonly PlayerState[],
): BallState {
  const passDir = findPassTargetDir(player, dir, players);
  return {
    ...ball,
    vel: { x: passDir.x * PLAYER_TUNING.passSpeed, y: passDir.y * PLAYER_TUNING.passSpeed },
    vz: 0,
    lastTouchPlayerId: player.id,
  };
}

function applyShot(
  ball: BallState,
  player: PlayerState,
  dir: Vec2,
  powerRatio: number,
  maxShotPower: number,
): BallState {
  const minPower = maxShotPower * PLAYER_TUNING.shootMinPowerRatio;
  const speed = minPower + (maxShotPower - minPower) * powerRatio;
  const vz =
    PLAYER_TUNING.shootMinLoft +
    (PLAYER_TUNING.shootMaxLoft - PLAYER_TUNING.shootMinLoft) * powerRatio;

  const targetGoalX = player.team === 'home' ? PITCH.length / 2 : -PITCH.length / 2;
  const rawHash = Math.sin(
    ball.pos.x * 12.9898 + ball.pos.y * 78.233 + player.pos.x * 43.17 + powerRatio * 91.7,
  );
  const roll = (rawHash + 1) * 0.5; // deterministic [0, 1]

  let shotDir = dir;
  if (roll < PLAYER_TUNING.shotGoalAssistChance) {
    const goalHalfW = 1.6;
    const targetY = Math.max(-goalHalfW, Math.min(goalHalfW, dir.y * goalHalfW + rawHash * 0.4));
    const gx = targetGoalX - ball.pos.x;
    const gy = targetY - ball.pos.y;
    const gMag = Math.hypot(gx, gy) || 1;
    shotDir = { x: gx / gMag, y: gy / gMag };
  }

  const spread = PLAYER_TUNING.shotSpreadMaxRad * powerRatio * powerRatio;
  const angleOffset = spread > 0 && roll >= PLAYER_TUNING.shotGoalAssistChance ? rawHash * spread : 0;
  const baseAngle = Math.atan2(shotDir.y, shotDir.x) + angleOffset;
  return {
    ...ball,
    vel: { x: Math.cos(baseAngle) * speed, y: Math.sin(baseAngle) * speed },
    vz,
    lastTouchPlayerId: player.id,
  };
}

function findClosestDribbler(players: readonly PlayerState[], ball: BallState): number {
  let bestIndex = -1;
  let bestDist = Infinity;
  for (let i = 0; i < players.length; i++) {
    const player = players[i];
    if (player.dribbleCooldown > 0 || !canReachBall(player.pos, ball, PLAYER_TUNING.dribbleReach)) {
      continue;
    }
    const pSpeed = Math.hypot(player.vel.x, player.vel.y);
    const bSpeed = Math.hypot(ball.vel.x, ball.vel.y);
    if (pSpeed < PLAYER_TUNING.minDribbleSpeedThreshold && bSpeed < PLAYER_TUNING.firstTouchSpeedThreshold) {
      continue;
    }
    const dist = Math.hypot(ball.pos.x - player.pos.x, ball.pos.y - player.pos.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function resolvePlayerOverlaps(players: readonly PlayerState[]): PlayerState[] {
  const result = players.map((p) => ({ ...p, pos: { ...p.pos }, vel: { ...p.vel } }));
  const minDist = PLAYER_TUNING.playerCollisionRadius * 2;
  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const a = result[i];
        const b = result[j];
        const dx = b.pos.x - a.pos.x;
        const dy = b.pos.y - a.pos.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= minDist) continue;

        const nx = dist > 1e-5 ? dx / dist : 1;
        const ny = dist > 1e-5 ? dy / dist : 0;
        const push = (minDist - dist) * 0.5;
        a.pos.x = Math.max(-halfL, Math.min(halfL, a.pos.x - nx * push));
        a.pos.y = Math.max(-halfW, Math.min(halfW, a.pos.y - ny * push));
        b.pos.x = Math.max(-halfL, Math.min(halfL, b.pos.x + nx * push));
        b.pos.y = Math.max(-halfW, Math.min(halfW, b.pos.y + ny * push));
      }
    }
  }
  return result;
}

function applyDribbleTouch(
  ball: BallState,
  player: PlayerState,
  aimDir: Vec2,
  players: readonly PlayerState[],
): BallState {
  // Smooth turns: blend player's smooth facing with desired aim direction.
  const fx = Math.cos(player.facing);
  const fy = Math.sin(player.facing);
  const dot = Math.max(-1, Math.min(1, fx * aimDir.x + fy * aimDir.y));
  const turnAngle = Math.acos(dot);

  // Soft first touch: cushion fast incoming passes instead of bouncing hard.
  const ballSpeed = Math.hypot(ball.vel.x, ball.vel.y);
  if (ball.lastTouchPlayerId !== player.id && ballSpeed >= PLAYER_TUNING.firstTouchSpeedThreshold) {
    return {
      ...ball,
      vel: {
        x: player.vel.x + ball.vel.x * PLAYER_TUNING.firstTouchDamp + fx * 0.8,
        y: player.vel.y + ball.vel.y * PLAYER_TUNING.firstTouchDamp + fy * 0.8,
      },
      vz: 0,
      lastTouchPlayerId: player.id,
    };
  }

  // Let the ball roll freely on sharp turns instead of snapping it around.
  if (turnAngle > PLAYER_TUNING.dribbleMaxTurnAngle) {
    return ball;
  }

  let dx = fx * 0.65 + aimDir.x * 0.35;
  let dy = fy * 0.65 + aimDir.y * 0.35;
  const dMag = Math.hypot(dx, dy) || 1;
  dx /= dMag;
  dy /= dMag;

  const pSpeed = Math.hypot(player.vel.x, player.vel.y);
  const maxSprintSpeed = DEFAULT_PLAYER.speed * PLAYER_TUNING.sprintMultiplier;
  const speedRatio = maxSprintSpeed > 0 ? Math.min(1, pSpeed / maxSprintSpeed) : 0;
  const effectiveRatio = player.sprinting ? Math.max(speedRatio, 0.75) : speedRatio;
  let leadDist =
    PLAYER_TUNING.dribbleLeadDistance +
    (PLAYER_TUNING.dribbleLeadSprint - PLAYER_TUNING.dribbleLeadDistance) * effectiveRatio;

  // Shielding: tuck ball close on the side away from the nearest defender.
  if (player.shielding) {
    leadDist = PLAYER_TUNING.dribbleLeadShield;
    let nearestOpp: PlayerState | null = null;
    let nearestDist = 2.5;
    for (const p of players) {
      if (p.team === player.team) continue;
      const d = Math.hypot(p.pos.x - player.pos.x, p.pos.y - player.pos.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestOpp = p;
      }
    }
    if (nearestOpp) {
      const ax = player.pos.x - nearestOpp.pos.x;
      const ay = player.pos.y - nearestOpp.pos.y;
      const aMag = Math.hypot(ax, ay) || 1;
      dx = ax / aMag;
      dy = ay / aMag;
    }
  }

  const targetX = player.pos.x + dx * leadDist;
  const targetY = player.pos.y + dy * leadDist;
  let vx = player.vel.x + (targetX - ball.pos.x) / PLAYER_TUNING.dribbleLeadTime;
  let vy = player.vel.y + (targetY - ball.pos.y) / PLAYER_TUNING.dribbleLeadTime;
  const speed = Math.hypot(vx, vy);
  if (speed > PLAYER_TUNING.maxDribbleBallSpeed) {
    const scale = PLAYER_TUNING.maxDribbleBallSpeed / speed;
    vx *= scale;
    vy *= scale;
  }
  return { ...ball, vel: { x: vx, y: vy }, lastTouchPlayerId: player.id };
}
