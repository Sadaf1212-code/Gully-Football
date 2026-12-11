import { GOAL_CELEBRATION_SECONDS } from '../config/game';
import { UI_CONFIG } from '../config/ui';
import type { MatchState } from '../sim/match';

export interface PauseOverlayOptions {
  isOnline: boolean;
  isMuted: () => boolean;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart?: () => void;
  onQuit?: () => void;
}

export interface MatchOverlays {
  updateGoal(state: MatchState, dt: number): void;
  setMenuOpen(open: boolean): void;
  dispose(): void;
}

/** Creates goal celebration banner, pause/match menu, and portrait rotate-phone prompt. */
export function createMatchOverlays(root: HTMLElement, options: PauseOverlayOptions): MatchOverlays {
  const goalBanner = document.createElement('div');
  goalBanner.style.cssText = [
    'position:absolute',
    'left:50%',
    'top:22%',
    'transform:translate(-50%,-50%) scale(0.9)',
    'padding:10px 26px',
    'border-radius:12px',
    'background:rgba(7,16,41,0.88)',
    'border:2px solid #35f2a0',
    'font-size:28px',
    'font-weight:900',
    'letter-spacing:0.08em',
    'opacity:0',
    'transition:opacity 0.15s ease, transform 0.15s ease',
  ].join(';');
  root.appendChild(goalBanner);

  const menuOverlay = document.createElement('div');
  menuOverlay.style.cssText = [
    'position:absolute',
    'inset:0',
    'display:none',
    'place-items:center',
    'padding:16px',
    'background:rgba(4,9,22,0.82)',
    'backdrop-filter:blur(4px)',
    'pointer-events:auto',
    'z-index:25',
  ].join(';');

  const styleTag = document.createElement('style');
  styleTag.textContent = `
    .gf-card{width:min(360px,92vw);border-radius:14px;background:linear-gradient(180deg,#0f1b33 0%,#081021 100%);border:2px solid #35f2a0;box-shadow:0 18px 40px rgba(0,0,0,0.55);padding:18px;color:#f8fafc;position:relative;animation:gfPop .14s ease-out}
    .gf-card::before{content:'';position:absolute;inset:8px;border:1px dashed rgba(255,255,255,0.12);border-radius:10px;pointer-events:none}
    .gf-btn{width:100%;padding:12px 18px;font-size:15px;font-weight:800;border:0;border-radius:9px;cursor:pointer;transition:transform .1s ease,filter .12s ease;margin-top:9px}
    .gf-btn:hover{filter:brightness(1.08);transform:translateY(-1px)}
    .gf-btn:active{transform:scale(0.98)}
    .gf-btn:focus-visible{outline:2px solid #facc15;outline-offset:2px}
    @keyframes gfPop{from{opacity:0;transform:scale(0.96)}to{opacity:1;transform:scale(1)}}
  `;
  menuOverlay.appendChild(styleTag);

  const card = document.createElement('div');
  card.className = 'gf-card';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Close menu');
  closeBtn.style.cssText =
    'position:absolute;right:12px;top:12px;width:32px;height:32px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.8);color:#e2e8f0;font-weight:800;cursor:pointer';
  closeBtn.addEventListener('click', options.onResume);

  const menuTitle = document.createElement('div');
  menuTitle.style.cssText =
    'font-size:22px;font-weight:900;letter-spacing:0.06em;color:#35f2a0;display:flex;align-items:center;justify-content:center;gap:8px';
  menuTitle.textContent = options.isOnline ? '⚽ MATCH DAY' : '⚽ PAUSED';

  const accentBar = document.createElement('div');
  accentBar.style.cssText =
    'height:3px;width:96px;margin:8px auto 6px;border-radius:2px;background:linear-gradient(90deg,#35f2a0 0%,#35f2a0 50%,#f97316 50%,#f97316 100%)';

  const menuNote = document.createElement('div');
  menuNote.style.cssText = 'font-size:12px;color:#9fb4d6;margin-bottom:6px';
  menuNote.textContent = options.isOnline ? 'Online matches continue while this menu is open.' : 'Scoreboard & Match Controls';

  const resumeBtn = document.createElement('button');
  resumeBtn.type = 'button';
  resumeBtn.className = 'gf-btn';
  resumeBtn.textContent = options.isOnline ? 'Back to Match' : 'Resume';
  resumeBtn.style.cssText = 'background:#35f2a0;color:#071029';
  resumeBtn.addEventListener('click', options.onResume);

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'gf-btn';
  muteBtn.style.cssText = 'background:#1e293b;color:#f8fafc;border:1px solid #475569';
  const syncMuteLabel = (): void => {
    muteBtn.textContent = options.isMuted() ? 'Unmute Sound' : 'Mute Sound';
  };
  syncMuteLabel();
  muteBtn.addEventListener('click', () => {
    options.onToggleMute();
    syncMuteLabel();
  });

  card.append(closeBtn, menuTitle, accentBar, menuNote, resumeBtn, muteBtn);

  if (!options.isOnline && options.onRestart) {
    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'gf-btn';
    restartBtn.textContent = 'Restart Match';
    restartBtn.style.cssText = 'background:#38bdf8;color:#071029';
    restartBtn.addEventListener('click', options.onRestart);
    card.appendChild(restartBtn);
  }

  if (options.onQuit) {
    const quitBtn = document.createElement('button');
    quitBtn.type = 'button';
    quitBtn.className = 'gf-btn';
    quitBtn.textContent = options.isOnline ? 'Leave Match' : 'Quit to Menu';
    quitBtn.style.cssText = 'background:transparent;color:#fb7185;border:1px solid #fb7185';
    quitBtn.addEventListener('click', options.onQuit);
    card.appendChild(quitBtn);
  }
  menuOverlay.appendChild(card);
  root.appendChild(menuOverlay);

  const rotateBanner = document.createElement('div');
  rotateBanner.style.cssText = [
    'position:fixed',
    'inset:0',
    'display:none',
    'place-content:center',
    'text-align:center',
    'padding:24px',
    'background:rgba(7,16,41,0.92)',
    'color:#f8fafc',
    'z-index:50',
    'pointer-events:auto',
  ].join(';');
  rotateBanner.innerHTML =
    '<div style="font-size:22px;font-weight:800;color:#35f2a0">Rotate your phone</div>' +
    '<div style="margin-top:8px;font-size:14px;color:#cbd5e1">Landscape mode gives you the best pitch view and touch controls.</div>';
  root.appendChild(rotateBanner);

  const updateOrientation = (): void => {
    const isPortraitPhone =
      window.innerHeight > window.innerWidth && window.innerWidth <= UI_CONFIG.portraitMaxWidthPx;
    rotateBanner.style.display = isPortraitPhone ? 'grid' : 'none';
  };
  updateOrientation();
  window.addEventListener('resize', updateOrientation);
  window.addEventListener('orientationchange', updateOrientation);

  let goalTimer = 0;
  let lastGoalTick = -1;

  return {
    updateGoal(state: MatchState, dt: number): void {
      if (state.lastEvent?.type === 'goal' && state.tick !== lastGoalTick) {
        lastGoalTick = state.tick;
        goalTimer = GOAL_CELEBRATION_SECONDS;
        const isHome = state.lastEvent.scoringTeam === 'home';
        const color = isHome ? '#35f2a0' : '#f97316';
        goalBanner.textContent = `GOAL! ${isHome ? 'HOME' : 'AWAY'}`;
        goalBanner.style.color = color;
        goalBanner.style.borderColor = color;
      }
      if (goalTimer > 0) {
        goalTimer = Math.max(0, goalTimer - dt);
        goalBanner.style.opacity = '1';
        goalBanner.style.transform = 'translate(-50%,-50%) scale(1)';
      } else {
        goalBanner.style.opacity = '0';
        goalBanner.style.transform = 'translate(-50%,-50%) scale(0.9)';
      }
    },

    setMenuOpen(open: boolean): void {
      syncMuteLabel();
      menuOverlay.style.display = open ? 'grid' : 'none';
    },

    dispose(): void {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    },
  };
}
