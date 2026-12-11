import { AI_CONFIG, AWAY_ANCHORS, HOME_ANCHORS } from '../../config/ai';
import { PITCH } from '../../config/fields';
import { PLAYER_TUNING } from '../../config/players';
import { clamp, type Vec2 } from '../../core/math';
import type { Command } from '../../input/commands';
import type { MatchState } from '../match';
import type { PlayerState, TeamId } from '../player';
import { computeGoalkeeperCommand, isGoalkeeperId } from './goalkeeper';

/** Generates Commands for all AI-controlled players (teammates, opponents, goalkeepers). */
export function buildAiCommands(
  state: MatchState,
  humanCommands: Readonly<Record<string, Command>>,
): Record<string, Command> {
  const aiCommands: Record<string, Command> = {};
  const homePresserId = findSinglePresserId(state.players, 'home', state.ball.pos);
  const awayPresserId = findSinglePresserId(state.players, 'away', state.ball.pos);
  const possessionTeam = findPossessionTeam(state);

  for (const player of state.players) {
    if (humanCommands[player.id]) continue;

    if (isGoalkeeperId(player.id)) {
      aiCommands[player.id] = computeGoalkeeperCommand(player, state);
      continue;
    }

    const presserId = player.team === 'home' ? homePresserId : awayPresserId;
    aiCommands[player.id] = computeOutfieldAiCommand(
      player,
      state,
      possessionTeam,
      presserId === player.id,
    );
  }

  return aiCommands;
}

/** Returns the single outfield defender closest to the ball for a team. */
export function findSinglePresserId(
  players: readonly PlayerState[],
  team: TeamId,
  ballPos: Vec2,
): string | null {
  let bestId: string | null = null;
  let bestDist = Infinity;

  for (const p of players) {
    if (p.team !== team || isGoalkeeperId(p.id)) continue;
    const d = Math.hypot(p.pos.x - ballPos.x, p.pos.y - ballPos.y);
    if (d < bestDist) {
      bestDist = d;
      bestId = p.id;
    }
  }
  return bestId;
}

function computeOutfieldAiCommand(
  player: PlayerState,
  state: MatchState,
  possessionTeam: TeamId | null,
  isPresser: boolean,
): Command {
  const ball = state.ball;
  const attackDir = player.team === 'home' ? 1 : -1;
  const oppGoal: Vec2 = { x: attackDir * (PITCH.length / 2), y: 0 };
  const distToBall = Math.hypot(ball.pos.x - player.pos.x, ball.pos.y - player.pos.y);

  // Release charged shot once charged enough.
  if (player.chargingShot && player.shotCharge >= AI_CONFIG.shootChargeRelease) {
    return { move: dirTo(player.pos, oppGoal), sprint: false, actions: [] };
  }

  // On the ball: shoot, pass to open forward teammate, or dribble toward goal.
  if (distToBall <= PLAYER_TUNING.kickReach && player.kickCooldown <= 0) {
    const distToGoal = Math.hypot(oppGoal.x - player.pos.x, oppGoal.y - player.pos.y);
    if (distToGoal <= AI_CONFIG.shootRange) {
      return { move: dirTo(player.pos, oppGoal), sprint: false, actions: ['shoot'] };
    }

    const passTarget = findPassTarget(player, state.players, attackDir);
    const pressedByOpponent = hasNearbyOpponent(player, state.players, AI_CONFIG.passPressureRadius);
    if (passTarget && (pressedByOpponent || Math.abs(passTarget.pos.x - player.pos.x) > 3)) {
      return { move: dirTo(player.pos, passTarget.pos), sprint: false, actions: ['pass'] };
    }

    return { move: dirTo(player.pos, oppGoal), sprint: true, actions: [] };
  }

  // Only one defender presses the ball.
  if (isPresser && possessionTeam !== player.team) {
    const shouldTackle =
      distToBall <= PLAYER_TUNING.tackleReach &&
      hasNearbyOpponent(player, state.players, AI_CONFIG.passPressureRadius) &&
      player.kickCooldown <= 0;
    return moveToward(player.pos, ball.pos, true, shouldTackle ? ['tackle'] : []);
  }

  // Teammates support when team has possession.
  const anchor = getFormationAnchor(player, ball.pos);
  if (possessionTeam === player.team) {
    const supportPos: Vec2 = {
      x: clamp(anchor.x + attackDir * AI_CONFIG.supportOffsetX, -PITCH.length / 2 + 2, PITCH.length / 2 - 2),
      y: anchor.y,
    };
    return moveToward(player.pos, supportPos, false, []);
  }

  // Off-ball defenders mark nearest opponent on the goal side or hold formation.
  const markTarget = findMarkTarget(player, state.players, anchor);
  if (markTarget) {
    const ownGoalX = -attackDir * (PITCH.length / 2);
    const toGoal = dirTo(markTarget.pos, { x: ownGoalX, y: 0 });
    const markPos: Vec2 = {
      x: markTarget.pos.x + toGoal.x * AI_CONFIG.markDistance,
      y: markTarget.pos.y + toGoal.y * AI_CONFIG.markDistance,
    };
    return moveToward(player.pos, markPos, false, []);
  }

  return moveToward(player.pos, anchor, false, []);
}

function findPossessionTeam(state: MatchState): TeamId | null {
  let closest: PlayerState | null = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    const d = Math.hypot(p.pos.x - state.ball.pos.x, p.pos.y - state.ball.pos.y);
    if (d < bestDist) {
      bestDist = d;
      closest = p;
    }
  }
  return closest && bestDist <= AI_CONFIG.possessionRadius ? closest.team : null;
}

function getFormationAnchor(player: PlayerState, ballPos: Vec2): Vec2 {
  const table = player.team === 'home' ? HOME_ANCHORS : AWAY_ANCHORS;
  const base = table[player.id] ?? { x: player.team === 'home' ? -6 : 6, y: 0 };
  return {
    x: clamp(base.x + ballPos.x * AI_CONFIG.formationShiftX, -PITCH.length / 2 + 2, PITCH.length / 2 - 2),
    y: clamp(base.y + ballPos.y * AI_CONFIG.formationShiftY, -PITCH.width / 2 + 1.5, PITCH.width / 2 - 1.5),
  };
}

function findPassTarget(
  carrier: PlayerState,
  players: readonly PlayerState[],
  attackDir: number,
): PlayerState | null {
  let best: PlayerState | null = null;
  let bestScore = -Infinity;

  for (const p of players) {
    if (p.team !== carrier.team || p.id === carrier.id || isGoalkeeperId(p.id)) continue;
    const forwardGain = (p.pos.x - carrier.pos.x) * attackDir;
    if (forwardGain < AI_CONFIG.passMinForwardGain) continue;
    const dist = Math.hypot(p.pos.x - carrier.pos.x, p.pos.y - carrier.pos.y);
    const score = forwardGain - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function findMarkTarget(
  defender: PlayerState,
  players: readonly PlayerState[],
  anchor: Vec2,
): PlayerState | null {
  let best: PlayerState | null = null;
  let bestDist = 8;
  for (const p of players) {
    if (p.team === defender.team || isGoalkeeperId(p.id)) continue;
    const d = Math.hypot(p.pos.x - anchor.x, p.pos.y - anchor.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function hasNearbyOpponent(
  player: PlayerState,
  players: readonly PlayerState[],
  radius: number,
): boolean {
  return players.some(
    (p) => p.team !== player.team && Math.hypot(p.pos.x - player.pos.x, p.pos.y - player.pos.y) <= radius,
  );
}

function dirTo(from: Vec2, to: Vec2): Vec2 {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  return dist > 1e-4 ? { x: dx / dist, y: dy / dist } : { x: 1, y: 0 };
}

function moveToward(
  from: Vec2,
  to: Vec2,
  allowSprint: boolean,
  actions: Command['actions'],
): Command {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= AI_CONFIG.arrivalDeadzone) {
    return { move: { x: 0, y: 0 }, sprint: false, actions };
  }
  return {
    move: { x: dx / dist, y: dy / dist },
    sprint: allowSprint && dist > AI_CONFIG.sprintThreshold,
    actions,
  };
}
