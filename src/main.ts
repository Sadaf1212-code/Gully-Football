import { createSoundManager, triggerMatchAudio } from './audio/sound';
import { createStepper } from './core/loop';
import { mergeCommands } from './input/commands';
import { createKeyboardInput } from './input/keyboard';
import { createTouchInput } from './input/touch';
import { createGuestSession, smoothMatchState } from './net/guest';
import { createHostSession } from './net/host';
import { readRoomCodeFromUrl } from './net/room';
import { createMatchScene } from './render/scene';
import { createMatch, createRematch, stepMatch, type MatchState } from './sim/match';
import { createHud, hasControlledPossession, type HudOptions } from './ui/hud';
import { showLobby } from './ui/lobby';
import { showMenu } from './ui/menu';

const root = document.querySelector<HTMLDivElement>('#app');
const sound = createSoundManager();

const unlockSound = (): void => {
  sound.unlock();
};
window.addEventListener('pointerdown', unlockSound, { passive: true });
window.addEventListener('keydown', unlockSound, { passive: true });

function configureViewport(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (meta && !meta.content.includes('viewport-fit=cover')) {
    meta.content =
      'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
  }
  document.documentElement.style.cssText =
    'margin:0;overflow:hidden;touch-action:none;overscroll-behavior:none';
}

function mountMatchShell(
  container: HTMLElement,
  controlledTeam: 'home' | 'away',
  onRematch: () => void,
  hudOptions: Omit<HudOptions, 'isMuted' | 'onToggleMute'> = {},
) {
  configureViewport();
  container.innerHTML = '';
  container.style.cssText = 'width:100vw;height:100vh;overflow:hidden;touch-action:none';

  const scene = createMatchScene(container);
  const keyboard = createKeyboardInput();
  const touch = createTouchInput(container);
  const hud = createHud(container, onRematch, {
    ...hudOptions,
    isMuted: () => sound.isMuted(),
    onToggleMute: () => {
      sound.toggleMute();
    },
  });

  let menuOpen = false;
  const onMenuKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      menuOpen = !menuOpen;
      hud.setMenuOpen(menuOpen);
    }
  };
  window.addEventListener('keydown', onMenuKey);

  return {
    scene,
    keyboard,
    touch,
    hud,
    setMenuOpen: (open: boolean) => {
      menuOpen = open;
    },
    readInput: () => mergeCommands(keyboard.readCommand(), touch.readCommand()),
    controlledIdFor: (s: MatchState) => s.controlled[controlledTeam],
    dispose: () => {
      window.removeEventListener('keydown', onMenuKey);
      hud.dispose();
      touch.dispose();
      keyboard.dispose();
      scene.dispose();
    },
  };
}

function showDisconnectBanner(container: HTMLElement, message: string, onBack: () => void): void {
  const banner = document.createElement('div');
  banner.style.cssText =
    'position:fixed;inset:0;z-index:40;display:grid;place-content:center;gap:12px;text-align:center;background:rgba(7,16,41,0.84);color:#f8fafc;font-family:system-ui,sans-serif';
  banner.innerHTML = `<div style="font-size:20px;font-weight:700;color:#fb7185">${message}</div>`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Back to Menu';
  btn.style.cssText =
    'padding:10px 22px;border:0;border-radius:8px;background:#35f2a0;color:#071029;font-weight:700;cursor:pointer;margin:0 auto';
  btn.addEventListener('click', onBack);
  banner.appendChild(btn);
  container.appendChild(banner);
}

function startLocalMatch(container: HTMLElement): void {
  let state = createMatch({ field: 'street' });
  let prevState: MatchState | null = null;
  let paused = false;
  let rafId = 0;

  const quitToMenu = (): void => {
    cancelAnimationFrame(rafId);
    shell.dispose();
    showMainMenu(container);
  };

  const resetMatch = (): void => {
    prevState = state;
    state = createRematch(state);
    triggerMatchAudio(sound, prevState, state);
  };

  const shell = mountMatchShell(container, 'home', resetMatch, {
    isOnline: false,
    onPauseToggle: (open) => {
      paused = open;
      shell.setMenuOpen(open);
    },
    onRestart: () => {
      paused = false;
      resetMatch();
    },
    onQuit: quitToMenu,
  });

  triggerMatchAudio(sound, null, state);
  let latestCmd = shell.readInput();
  const advance = createStepper((dt) => {
    latestCmd = shell.readInput();
    prevState = state;
    state = stepMatch(state, { [state.controlled.home]: latestCmd }, dt);
    triggerMatchAudio(sound, prevState, state);
  });

  let lastTime = performance.now();
  const frame = (now: number): void => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!paused) {
      advance(dt);
    }
    const id = shell.controlledIdFor(state);
    shell.touch.setHasBall(hasControlledPossession(state, id));
    shell.scene.render(state, dt);
    shell.hud.update(state, latestCmd, dt, id);
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);
}

function openOnlineLobby(container: HTMLElement, initialCode: string | null = null): void {
  let activeCleanup: (() => void) | null = null;
  const backToMenu = (): void => {
    activeCleanup?.();
    showMainMenu(container);
  };

  showLobby(container, {
    initialCode,
    onBack: backToMenu,
    onHost: (code, setStatus) => {
      activeCleanup?.();
      let state = createMatch({ field: 'street' });
      let rafId = 0;

      const host = createHostSession(code, {
        onReady: () => setStatus(`Waiting for opponent in room ${code}...`),
        onError: (msg) => setStatus(msg, true),
        onGuestDisconnect: (reason) => {
          cancelAnimationFrame(rafId);
          showDisconnectBanner(container, reason, backToMenu);
        },
        onRematchRequest: () => {
          state = createRematch(state);
          host.sendStart(state);
        },
        onGuestJoin: () => {
          let prevState: MatchState | null = null;
          const shell = mountMatchShell(
            container,
            'home',
            () => {
              prevState = state;
              state = createRematch(state);
              triggerMatchAudio(sound, prevState, state);
              host.sendStart(state);
            },
            {
              isOnline: true,
              onPauseToggle: (open) => shell.setMenuOpen(open),
              onQuit: backToMenu,
            },
          );
          activeCleanup = () => {
            cancelAnimationFrame(rafId);
            host.dispose();
            shell.dispose();
          };
          triggerMatchAudio(sound, null, state);
          host.sendStart(state);

          let latestCmd = shell.readInput();
          const advance = createStepper((dt) => {
            latestCmd = shell.readInput();
            const guestCmd = host.getGuestCommand();
            prevState = state;
            state = stepMatch(
              state,
              { [state.controlled.home]: latestCmd, [state.controlled.away]: guestCmd },
              dt,
            );
            triggerMatchAudio(sound, prevState, state);
            host.maybeSendState(state, dt);
          });

          let lastTime = performance.now();
          const frame = (now: number): void => {
            const dt = (now - lastTime) / 1000;
            lastTime = now;
            advance(dt);
            const id = shell.controlledIdFor(state);
            shell.touch.setHasBall(hasControlledPossession(state, id));
            shell.scene.render(state, dt);
            shell.hud.update(state, latestCmd, dt, id);
            rafId = requestAnimationFrame(frame);
          };
          rafId = requestAnimationFrame(frame);
        },
      });
      activeCleanup = () => host.dispose();
    },
    onJoin: (code, setStatus) => {
      activeCleanup?.();
      let targetState: MatchState | null = null;
      let drawnState: MatchState | null = null;
      let rafId = 0;
      let mounted = false;

      const guest = createGuestSession(code, {
        onError: (msg) => setStatus(msg, true),
        onDisconnect: (reason) => {
          cancelAnimationFrame(rafId);
          if (mounted) showDisconnectBanner(container, reason, backToMenu);
          else setStatus(reason, true);
        },
        onRematch: () => {},
        onState: (next) => {
          targetState = next;
        },
        onStart: (initial) => {
          targetState = initial;
          drawnState = initial;
          if (mounted) return;
          mounted = true;

          let prevAudioState: MatchState | null = null;
          triggerMatchAudio(sound, null, initial);

          const shell = mountMatchShell(container, 'away', () => guest.sendRematch(), {
            isOnline: true,
            onPauseToggle: (open) => shell.setMenuOpen(open),
            onQuit: backToMenu,
          });
          activeCleanup = () => {
            cancelAnimationFrame(rafId);
            guest.dispose();
            shell.dispose();
          };

          let lastTime = performance.now();
          const frame = (now: number): void => {
            const dt = (now - lastTime) / 1000;
            lastTime = now;
            const cmd = shell.readInput();
            guest.sendInputIfChanged(cmd);

            if (targetState && drawnState) {
              if (targetState !== prevAudioState) {
                triggerMatchAudio(sound, prevAudioState, targetState);
                prevAudioState = targetState;
              }
              drawnState = smoothMatchState(drawnState, targetState, dt);
              const id = shell.controlledIdFor(drawnState);
              shell.touch.setHasBall(hasControlledPossession(drawnState, id));
              shell.scene.render(drawnState, dt);
              shell.hud.update(drawnState, cmd, dt, id);
            }
            rafId = requestAnimationFrame(frame);
          };
          rafId = requestAnimationFrame(frame);
        },
      });
      activeCleanup = () => guest.dispose();
    },
  });
}

function showMainMenu(container: HTMLElement): void {
  showMenu(
    container,
    () => startLocalMatch(container),
    () => openOnlineLobby(container),
  );
}

if (root) {
  const urlCode = readRoomCodeFromUrl();
  if (urlCode) {
    openOnlineLobby(root, urlCode);
  } else {
    showMainMenu(root);
  }
}
