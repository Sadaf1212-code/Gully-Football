import { BALL_PHYSICS } from '../config/ball';
import { PITCH } from '../config/fields';
import { HALF_DURATION_SECONDS, TOTAL_HALVES } from '../config/game';
import { STREET_GOAL } from '../config/streetField';
import { clamp, type Vec2 } from '../core/math';
import { createPlayer, type PlayerState, type TeamId } from './player';
import type { BallState } from './ball';

interface FormationSlot {
  id: string;
  team: TeamId;
  pos: Vec2;
  facing: number;
}

const FIVE_V_FIVE_FORMATION: readonly FormationSlot[] = [
  { id: 'p1', team: 'home', pos: { x: -1.5, y: 0 }, facing: 0 },
  { id: 'h2', team: 'home', pos: { x: -5, y: -5.5 }, facing: 0 },
  { id: 'h3', team: 'home', pos: { x: -5, y: 5.5 }, facing: 0 },
  { id: 'h4', team: 'home', pos: { x: -11, y: 0 }, facing: 0 },
  { id: 'h5', team: 'home', pos: { x: -18.2, y: 0 }, facing: 0 },
  { id: 'a1', team: 'away', pos: { x: 2.5, y: 0 }, facing: Math.PI },
  { id: 'a2', team: 'away', pos: { x: 5, y: -5.5 }, facing: Math.PI },
  { id: 'a3', team: 'away', pos: { x: 5, y: 5.5 }, facing: Math.PI },
  { id: 'a4', team: 'away', pos: { x: 11, y: 0 }, facing: Math.PI },
  { id: 'a5', team: 'away', pos: { x: 18.2, y: 0 }, facing: Math.PI },
];

/** Creates the default 5 vs 5 kickoff lineup (1 goalkeeper + 4 outfield per team). */
export function createFiveVFivePlayers(): PlayerState[] {
  return FIVE_V_FIVE_FORMATION.map((slot) =>
    createPlayer(slot.id, slot.team, slot.pos, slot.facing),
  );
}

/** Resets players to kickoff positions and clears velocity/charge/actions. */
export function resetPlayersForKickoff(players: readonly PlayerState[]): PlayerState[] {
  const byId = new Map(FIVE_V_FIVE_FORMATION.map((s) => [s.id, s]));
  return players.map((player) => {
    const slot = byId.get(player.id);
    if (slot) {
      return createPlayer(slot.id, slot.team, slot.pos, slot.facing);
    }
    return {
      ...player,
      vel: { x: 0, y: 0 },
      sprinting: false,
      chargingShot: false,
      shotCharge: 0,
      dribbleCooldown: 0,
      kickCooldown: 0,
      slideTimer: 0,
      getUpTimer: 0,
      slideHitBall: false,
      prevActions: [],
    };
  });
}

/** Returns the scoring team if the ball entered either goal mouth, otherwise null. */
export function detectGoal(ball: BallState): TeamId | null {
  const goalLineX = PITCH.length / 2 - BALL_PHYSICS.radius - 0.02;
  const halfGoalWidth = STREET_GOAL.width / 2;

  if (Math.abs(ball.pos.y) > halfGoalWidth || ball.z > STREET_GOAL.height) {
    return null;
  }
  if (ball.pos.x >= goalLineX) return 'home';
  if (ball.pos.x <= -goalLineX) return 'away';
  return null;
}

export type RestartKind = 'kick_in' | 'corner' | 'goal_kick' | 'free_kick';

export interface RestartDecision {
  kind: RestartKind;
  team: TeamId;
  pos: Vec2;
}

/** Detects corners and goal kicks when the ball leaves a non-walled end line. */
export function detectRestart(
  ball: BallState,
  players: readonly PlayerState[],
): RestartDecision | null {
  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;
  const lastTouch = players.find((p) => p.id === ball.lastTouchPlayerId)?.team ?? 'home';

  if (Math.abs(ball.pos.x) > halfL) {
    const defendingTeam: TeamId = ball.pos.x > 0 ? 'away' : 'home';
    if (lastTouch === defendingTeam) {
      return {
        kind: 'corner',
        team: defendingTeam === 'home' ? 'away' : 'home',
        pos: {
          x: Math.sign(ball.pos.x) * (halfL - 0.5),
          y: (ball.pos.y >= 0 ? 1 : -1) * (halfW - 0.5),
        },
      };
    }
    return {
      kind: 'goal_kick',
      team: defendingTeam,
      pos: {
        x: Math.sign(ball.pos.x) * (halfL - 3.5),
        y: 0,
      },
    };
  }

  return null;
}

/** Moves the restarting team's taker next to the restart ball position. */
export function positionRestartTaker(
  players: readonly PlayerState[],
  restart: RestartDecision,
): PlayerState[] {
  const candidates = players.filter((p) => p.team === restart.team);
  if (candidates.length === 0) return [...players];

  let taker = candidates[0];
  let bestDist = Infinity;
  for (const p of candidates) {
    const d = Math.hypot(p.pos.x - restart.pos.x, p.pos.y - restart.pos.y);
    if (d < bestDist) {
      bestDist = d;
      taker = p;
    }
  }

  const offsetDir = restart.team === 'home' ? -0.6 : 0.6;
  return players.map((p) =>
    p.id === taker.id
      ? {
          ...p,
          pos: { x: restart.pos.x + offsetDir, y: restart.pos.y },
          vel: { x: 0, y: 0 },
          facing: restart.team === 'home' ? 0 : Math.PI,
        }
      : { ...p, vel: { x: 0, y: 0 } },
  );
}
/** Switches control to the teammate closest to the ball (excluding currentId when possible). */
export function switchControlledPlayer(
  players: readonly PlayerState[],
  team: TeamId,
  currentId: string,
  ballPos: Vec2,
): string {
  const teammates = players
    .filter((p) => p.team === team && p.id !== currentId)
    .sort(
      (a, b) =>
        Math.hypot(a.pos.x - ballPos.x, a.pos.y - ballPos.y) -
        Math.hypot(b.pos.x - ballPos.x, b.pos.y - ballPos.y),
    );
  return teammates[0]?.id ?? currentId;
}

/** Picks the player on `team` who can reach the ball soonest. */
export function pickSoonestDefender(
  players: readonly PlayerState[],
  team: TeamId,
  ball: BallState,
  baseSpeed: number,
): string | null {
  const candidates = players.filter((p) => p.team === team);
  if (candidates.length === 0) return null;

  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;
  const targetX = clamp(ball.pos.x + ball.vel.x * 0.25, -halfL, halfL);
  const targetY = clamp(ball.pos.y + ball.vel.y * 0.25, -halfW, halfW);

  let bestId = candidates[0].id;
  let bestTime = Infinity;

  for (const p of candidates) {
    const dx = targetX - p.pos.x;
    const dy = targetY - p.pos.y;
    const dist = Math.hypot(dx, dy);
    const penalty = p.slideTimer > 0 ? p.slideTimer + 0.28 : p.getUpTimer;
    const towardSpeed =
      dist > 0.01 ? (p.vel.x * dx + p.vel.y * dy) / dist : 0;
    const effectiveSpeed = Math.max(1, baseSpeed + towardSpeed * 0.25);
    const eta = dist / effectiveSpeed + penalty;
    if (eta < bestTime) {
      bestTime = eta;
      bestId = p.id;
    }
  }
  return bestId;
}

export interface ClockAdvanceResult {
  half: 1 | 2;
  elapsedSeconds: number;
  enteredSecondHalf: boolean;
  reachedFullTime: boolean;
}

/** Advances the match clock across two 2-minute halves up to full time. */
export function advanceMatchClock(
  half: 1 | 2,
  elapsedSeconds: number,
  dt: number,
): ClockAdvanceResult {
  const totalMatchSeconds = HALF_DURATION_SECONDS * TOTAL_HALVES;
  const nextElapsed = Math.min(totalMatchSeconds, elapsedSeconds + dt);
  const eps = 1e-6;

  if (nextElapsed + eps >= totalMatchSeconds) {
    return {
      half: 2,
      elapsedSeconds: totalMatchSeconds,
      enteredSecondHalf: false,
      reachedFullTime: true,
    };
  }

  if (half === 1 && nextElapsed + eps >= HALF_DURATION_SECONDS) {
    return {
      half: 2,
      elapsedSeconds: Math.max(nextElapsed, HALF_DURATION_SECONDS),
      enteredSecondHalf: true,
      reachedFullTime: false,
    };
  }

  return {
    half,
    elapsedSeconds: nextElapsed,
    enteredSecondHalf: false,
    reachedFullTime: false,
  };
}
