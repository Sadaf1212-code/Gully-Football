import { PITCH } from '../config/fields';
import { UI_CONFIG } from '../config/ui';
import type { MatchState } from '../sim/match';

export interface RadarView {
  element: HTMLCanvasElement;
  update(state: MatchState, controlledId: string): void;
}

/** Creates a lightweight canvas pitch radar showing players, controlled ring, and ball. */
export function createRadar(): RadarView {
  const { width, height, playerRadius, ballRadius } = UI_CONFIG.radar;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.cssText = [
    'position:absolute',
    'left:50%',
    'bottom:calc(10px + env(safe-area-inset-bottom))',
    'transform:translateX(-50%)',
    `width:${width}px`,
    `height:${height}px`,
    'border-radius:6px',
    'background:rgba(7,16,41,0.72)',
    'border:1px solid rgba(255,255,255,0.18)',
  ].join(';');

  const ctx = canvas.getContext('2d');
  const toX = (wx: number): number => ((wx + PITCH.length / 2) / PITCH.length) * (width - 8) + 4;
  const toY = (wy: number): number => ((wy + PITCH.width / 2) / PITCH.width) * (height - 8) + 4;

  return {
    element: canvas,
    update(state: MatchState, controlledId: string): void {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Pitch outline and halfway line
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(4, 4, width - 8, height - 8);
      ctx.beginPath();
      ctx.moveTo(width / 2, 4);
      ctx.lineTo(width / 2, height - 4);
      ctx.stroke();

      for (const p of state.players) {
        const px = toX(p.pos.x);
        const py = toY(p.pos.y);
        ctx.fillStyle = p.team === 'home' ? '#35f2a0' : '#f97316';
        ctx.beginPath();
        ctx.arc(px, py, playerRadius, 0, Math.PI * 2);
        ctx.fill();

        if (p.id === controlledId) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, playerRadius + 1.8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(toX(state.ball.pos.x), toY(state.ball.pos.y), ballRadius, 0, Math.PI * 2);
      ctx.fill();
    },
  };
}
