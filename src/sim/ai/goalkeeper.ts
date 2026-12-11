import { AI_CONFIG } from '../../config/ai';
import { PITCH } from '../../config/fields';
import { PLAYER_TUNING } from '../../config/players';
import { clamp, type Vec2 } from '../../core/math';
import type { Action, Command } from '../../input/commands';
import type { MatchState } from '../match';
import type { PlayerState } from '../player';

export function isGoalkeeperId(playerId: string): boolean {
  return playerId === 'h5' || playerId === 'a5';
}

/** Computes a human-compatible Command for a goalkeeper: position, dive, or clear. */
export function computeGoalkeeperCommand(gk: PlayerState, state: MatchState): Command {
  const halfL = PITCH.length / 2;
  const goalX = gk.team === 'home' ? -halfL : halfL;
  const inwardDir = gk.team === 'home' ? 1 : -1;
  const ball = state.ball;

  // Clear or pass if ball is within kick reach.
  const distToBall = Math.hypot(ball.pos.x - gk.pos.x, ball.pos.y - gk.pos.y);
  if (distToBall <= PLAYER_TUNING.kickReach && gk.kickCooldown <= 0) {
    const clearY = gk.pos.y > 0 ? -0.35 : 0.35;
    const len = Math.hypot(inwardDir, clearY);
    return {
      move: { x: inwardDir / len, y: clearY / len },
      sprint: false,
      actions: ['pass'],
    };
  }

  const baseX = goalX + inwardDir * AI_CONFIG.gkLineOffset;
  let targetY = clamp(ball.pos.y, -AI_CONFIG.gkMaxY, AI_CONFIG.gkMaxY);
  let diving = false;

  const movingTowardGoal =
    gk.team === 'home'
      ? ball.vel.x < -AI_CONFIG.gkDiveBallSpeed
      : ball.vel.x > AI_CONFIG.gkDiveBallSpeed;
  const distToGoalX = Math.abs(ball.pos.x - goalX);

  if (movingTowardGoal && distToGoalX <= AI_CONFIG.gkDiveRangeX && Math.abs(ball.vel.x) > 0.1) {
    const timeToLine = (gk.pos.x - ball.pos.x) / ball.vel.x;
    if (timeToLine > 0 && timeToLine < 1.5) {
      targetY = clamp(ball.pos.y + ball.vel.y * timeToLine, -AI_CONFIG.gkMaxY, AI_CONFIG.gkMaxY);
      diving = Math.abs(targetY - gk.pos.y) > 0.4;
    }
  }

  const target: Vec2 = { x: baseX, y: targetY };
  const dx = target.x - gk.pos.x;
  const dy = target.y - gk.pos.y;
  const dist = Math.hypot(dx, dy);

  const actions: Action[] = [];
  if (diving && gk.kickCooldown <= 0) {
    actions.push('tackle');
  }

  if (dist <= 0.15) {
    return { move: { x: 0, y: 0 }, sprint: false, actions };
  }

  return {
    move: { x: dx / dist, y: dy / dist },
    sprint: diving || dist > 1.2,
    actions,
  };
}
