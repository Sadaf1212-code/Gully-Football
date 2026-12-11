import * as THREE from 'three';
import { TOUCH_CONFIG } from '../config/touch';
import type { Action, Command } from '../input/commands';
import { createFollowCamera, resizeFollowCamera, updateFollowCamera } from '../render/camera';
import type { MatchState } from '../sim/match';
import { createMatchOverlays } from './overlays';
import { createRadar } from './radar';

export interface HudOptions {
  isOnline?: boolean;
  isMuted?: () => boolean;
  onToggleMute?: () => void;
  onPauseToggle?: (open: boolean) => void;
  onRestart?: () => void;
  onQuit?: () => void;
}

export interface Hud {
  update(state: MatchState, command: Command, dt: number, controlledId: string): void;
  setMenuOpen(open: boolean): void;
  dispose(): void;
}

const CHARGE_ACTIONS: readonly Action[] = ['shoot', 'pass', 'through'];

/** Returns true when the controlled player is close enough to be in possession. */
export function hasControlledPossession(state: MatchState, playerId: string): boolean {
  const activeId = state.controlled?.home || playerId;
  const player = state.players.find((p) => p.id === activeId);
  if (!player) return false;
  const dist = Math.hypot(state.ball.pos.x - player.pos.x, state.ball.pos.y - player.pos.y);
  return dist <= TOUCH_CONFIG.possessionDistance;
}

/** Creates the match HUD: score/timer, radar, mute/pause buttons, goal banner, and fulltime overlay. */
export function createHud(
  container: HTMLElement,
  onRematch?: () => void,
  options: HudOptions = {},
): Hud {
  const root = document.createElement('div');
  root.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:15;font-family:system-ui,sans-serif;color:#f8fafc';
  container.appendChild(root);

  // Top-left score & timer
  const scoreBox = document.createElement('div');
  scoreBox.style.cssText = [
    'position:absolute',
    'left:calc(14px + env(safe-area-inset-left))',
    'top:calc(12px + env(safe-area-inset-top))',
    'display:flex',
    'align-items:center',
    'gap:10px',
    'padding:6px 12px',
    'border-radius:8px',
    'background:rgba(7,16,41,0.78)',
    'border:1px solid rgba(255,255,255,0.14)',
    'font-size:13px',
    'font-weight:700',
  ].join(';');
  const scoreText = document.createElement('span');
  const timerText = document.createElement('span');
  timerText.style.color = '#35f2a0';
  scoreBox.append(scoreText, timerText);
  root.appendChild(scoreBox);

  // Stamina bar under score/timer
  const staminaWrap = document.createElement('div');
  staminaWrap.style.cssText = [
    'position:absolute',
    'left:calc(14px + env(safe-area-inset-left))',
    'top:calc(46px + env(safe-area-inset-top))',
    'width:128px',
    'height:6px',
    'border-radius:4px',
    'background:rgba(7,16,41,0.72)',
    'border:1px solid rgba(255,255,255,0.14)',
    'overflow:hidden',
  ].join(';');
  const staminaFill = document.createElement('div');
  staminaFill.style.cssText = 'height:100%;width:100%;background:#38bdf8;transition:width 0.05s linear';
  staminaWrap.appendChild(staminaFill);
  root.appendChild(staminaWrap);

  // Power bar
  const barWrap = document.createElement('div');
  barWrap.style.cssText = [
    'position:absolute',
    'left:50%',
    'top:calc(14px + env(safe-area-inset-top))',
    'transform:translateX(-50%)',
    'width:150px',
    'padding:4px 8px',
    'border-radius:8px',
    'background:rgba(7,16,41,0.8)',
    'border:1px solid rgba(255,255,255,0.16)',
    'opacity:0',
    'transition:opacity 0.08s ease',
  ].join(';');

  const barLabel = document.createElement('div');
  barLabel.style.cssText = 'font-size:10px;font-weight:700;letter-spacing:0.06em;margin-bottom:3px;text-align:center';
  const barTrack = document.createElement('div');
  barTrack.style.cssText = 'height:7px;border-radius:4px;background:rgba(255,255,255,0.16);overflow:hidden';
  const barFill = document.createElement('div');
  barFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#35f2a0,#facc15,#ef4444)';
  barTrack.appendChild(barFill);
  barWrap.append(barLabel, barTrack);
  root.appendChild(barWrap);

  // Controlled player overhead marker
  const marker = document.createElement('div');
  marker.style.cssText = [
    'position:absolute',
    'left:0',
    'top:0',
    'width:0',
    'height:0',
    'border-left:7px solid transparent',
    'border-right:7px solid transparent',
    'border-top:11px solid #35f2a0',
    'filter:drop-shadow(0 1px 3px rgba(0,0,0,0.6))',
    'transform:translate(-50%,-100%)',
    'display:none',
  ].join(';');
  root.appendChild(marker);

  // Full-time overlay with Rematch button
  const ftOverlay = document.createElement('div');
  ftOverlay.style.cssText = [
    'position:absolute',
    'inset:0',
    'display:none',
    'place-content:center',
    'text-align:center',
    'gap:12px',
    'background:rgba(7,16,41,0.72)',
    'pointer-events:auto',
  ].join(';');
  const ftTitle = document.createElement('div');
  ftTitle.style.cssText = 'font-size:28px;font-weight:800;color:#35f2a0';
  ftTitle.textContent = 'FULL TIME';
  const ftScore = document.createElement('div');
  ftScore.style.cssText = 'font-size:20px;font-weight:700';
  const rematchBtn = document.createElement('button');
  rematchBtn.type = 'button';
  rematchBtn.textContent = 'Rematch';
  rematchBtn.style.cssText =
    'padding:10px 26px;font-size:15px;font-weight:700;border:0;border-radius:8px;background:#35f2a0;color:#071029;cursor:pointer;margin:0 auto';
  if (onRematch) {
    rematchBtn.addEventListener('click', onRematch);
  }
  ftOverlay.append(ftTitle, ftScore, rematchBtn);
  root.appendChild(ftOverlay);

  const radar = createRadar();
  root.appendChild(radar.element);

  let menuOpen = false;
  let muted = options.isMuted?.() ?? false;
  const topRight = document.createElement('div');
  topRight.style.cssText = [
    'position:absolute',
    'right:calc(14px + env(safe-area-inset-right))',
    'top:calc(12px + env(safe-area-inset-top))',
    'display:flex',
    'gap:8px',
    'pointer-events:auto',
  ].join(';');

  const topBtnCss =
    'padding:6px 10px;border-radius:8px;background:rgba(7,16,41,0.78);border:1px solid rgba(255,255,255,0.18);color:#f8fafc;font-size:12px;font-weight:700;cursor:pointer';
  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.style.cssText = topBtnCss;
  const syncMuteBtn = (): void => {
    muted = options.isMuted ? options.isMuted() : muted;
    muteBtn.textContent = muted ? 'Muted' : 'Sound';
    muteBtn.style.color = muted ? '#fb7185' : '#35f2a0';
  };
  syncMuteBtn();
  muteBtn.addEventListener('click', () => {
    options.onToggleMute?.();
    syncMuteBtn();
  });

  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.style.cssText = topBtnCss;
  pauseBtn.textContent = options.isOnline ? 'Menu' : 'Pause';
  topRight.append(muteBtn, pauseBtn);
  root.appendChild(topRight);

  const setMenuOpen = (open: boolean): void => {
    menuOpen = open;
    overlays.setMenuOpen(open);
    syncMuteBtn();
    options.onPauseToggle?.(open);
  };

  const overlays = createMatchOverlays(root, {
    isOnline: Boolean(options.isOnline),
    isMuted: () => (options.isMuted ? options.isMuted() : muted),
    onToggleMute: () => {
      options.onToggleMute?.();
      syncMuteBtn();
    },
    onResume: () => setMenuOpen(false),
    onRestart: options.onRestart
      ? () => {
          setMenuOpen(false);
          options.onRestart?.();
        }
      : undefined,
    onQuit: options.onQuit,
  });

  pauseBtn.addEventListener('click', () => setMenuOpen(!menuOpen));

  const hudCamera = createFollowCamera((container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight));
  const worldVec = new THREE.Vector3();

  const onResize = (): void => {
    resizeFollowCamera(hudCamera, container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  let holdAction: Action | null = null;
  let holdCharge = 0;

  return {
    update(state: MatchState, command: Command, dt: number, controlledId: string): void {
      const halfLabel = state.phase === 'fulltime' ? 'FT' : `${state.half}H`;
      scoreText.textContent = `HOME ${state.score.home} - ${state.score.away} AWAY`;
      timerText.textContent = `${halfLabel} ${formatTime(state.elapsedSeconds)}`;

      if (state.phase === 'fulltime') {
        ftOverlay.style.display = 'grid';
        ftScore.textContent = `HOME ${state.score.home} - ${state.score.away} AWAY`;
      } else {
        ftOverlay.style.display = 'none';
      }

      const activeId = state.controlled?.home || controlledId;
      const player = state.players.find((p) => p.id === activeId);
      const staminaPct = Math.round((player?.stamina ?? 1) * 100);
      staminaFill.style.width = `${staminaPct}%`;
      staminaFill.style.background = staminaPct < 20 ? '#fb7185' : '#38bdf8';
      const activeCharge = CHARGE_ACTIONS.find((a) => command.actions.includes(a)) ?? null;

      if (activeCharge) {
        if (holdAction !== activeCharge) {
          holdAction = activeCharge;
          holdCharge = 0;
        }
        holdCharge = Math.min(1, holdCharge + dt / TOUCH_CONFIG.chargeSeconds);
      } else {
        holdAction = null;
        holdCharge = 0;
      }

      const displayCharge = player?.chargingShot ? player.shotCharge : holdCharge;
      const displayLabel = player?.chargingShot ? 'SHOOT' : holdAction?.toUpperCase() ?? '';

      if (displayCharge > 0 && displayLabel) {
        barWrap.style.opacity = '1';
        barLabel.textContent = displayLabel;
        barFill.style.width = `${Math.round(displayCharge * 100)}%`;
      } else {
        barWrap.style.opacity = '0';
      }

      radar.update(state, activeId);
      overlays.updateGoal(state, dt);

      updateFollowCamera(hudCamera, state.ball.pos, dt);
      if (player) {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        worldVec.set(player.pos.x, 2.05, player.pos.y).project(hudCamera);
        const sx = (worldVec.x * 0.5 + 0.5) * w;
        const sy = (-worldVec.y * 0.5 + 0.5) * h;
        marker.style.display = worldVec.z < 1 ? 'block' : 'none';
        marker.style.left = `${sx}px`;
        marker.style.top = `${sy}px`;
      } else {
        marker.style.display = 'none';
      }
    },

    setMenuOpen,

    dispose(): void {
      overlays.dispose();
      window.removeEventListener('resize', onResize);
      root.remove();
    },
  };
}

function formatTime(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
