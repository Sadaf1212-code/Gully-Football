import * as THREE from 'three';
import {
  ANIMATION_ALIASES,
  ANIMATION_CONFIG,
  type AnimationSlot,
} from '../config/animation';
import type { PlayerState } from '../sim/player';

export interface PlayerAnimator {
  update(player: PlayerState, dt: number): void;
  missingSlots: AnimationSlot[];
  hasClips: boolean;
}

const ONE_SHOT_SLOTS = new Set<AnimationSlot>(['kick', 'tackle', 'slide', 'dive', 'celebrate']);

/** Maps GLB animation clips to gameplay slots using case-insensitive substring matching. */
export function resolveClipMap(clips: readonly THREE.AnimationClip[]): {
  map: Partial<Record<AnimationSlot, THREE.AnimationClip>>;
  missing: AnimationSlot[];
} {
  const map: Partial<Record<AnimationSlot, THREE.AnimationClip>> = {};
  const missing: AnimationSlot[] = [];
  const slots = Object.keys(ANIMATION_ALIASES) as AnimationSlot[];

  for (const slot of slots) {
    const aliases = ANIMATION_ALIASES[slot];
    const match = clips.find((clip) => {
      const lower = clip.name.toLowerCase();
      return aliases.some((alias) => lower.includes(alias));
    });
    if (match) {
      map[slot] = match;
    } else {
      missing.push(slot);
    }
  }

  return { map, missing };
}

/** Picks the desired animation slot from PlayerState without delaying controls. */
export function pickAnimationSlot(player: PlayerState, speed: number): AnimationSlot {
  if (player.slideTimer > 0) return 'slide';
  if (player.activeSkill === 'rainbow_flick') return 'celebrate';
  if ((player.id === 'h5' || player.id === 'a5') && Math.abs(player.vel.y) > 4.2 && player.kickCooldown > 0) {
    return 'dive';
  }
  if (player.kickCooldown > 0.25) return 'tackle';
  if (player.kickCooldown > 0.05) return 'kick';
  if (player.sprinting && speed >= ANIMATION_CONFIG.sprintThresholdSpeed) return 'sprint';
  if (speed >= ANIMATION_CONFIG.runThresholdSpeed) return 'run';
  return 'idle';
}

/** Drives smooth cross-faded AnimationMixer playback with speed-matched stride rate. */
export function createPlayerAnimator(
  root: THREE.Object3D,
  clips: readonly THREE.AnimationClip[],
): PlayerAnimator {
  const mixer = new THREE.AnimationMixer(root);
  const { map, missing } = resolveClipMap(clips);
  const actions = new Map<AnimationSlot, THREE.AnimationAction>();

  for (const [slot, clip] of Object.entries(map) as [AnimationSlot, THREE.AnimationClip][]) {
    const action = mixer.clipAction(clip);
    if (ONE_SHOT_SLOTS.has(slot)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions.set(slot, action);
  }

  let currentSlot: AnimationSlot | null = null;
  let currentAction: THREE.AnimationAction | null = null;

  const resolveFallbackAction = (slot: AnimationSlot): THREE.AnimationAction | null => {
    return (
      actions.get(slot) ??
      (slot === 'sprint' ? actions.get('run') : undefined) ??
      (slot === 'slide' ? actions.get('tackle') : undefined) ??
      actions.get('idle') ??
      null
    );
  };

  const initial = resolveFallbackAction('idle');
  if (initial) {
    initial.play();
    currentAction = initial;
    currentSlot = 'idle';
  }

  return {
    missingSlots: missing,
    hasClips: actions.size > 0,
    update(player: PlayerState, dt: number): void {
      if (actions.size === 0) return;

      const speed = Math.hypot(player.vel.x, player.vel.y);
      const desired = pickAnimationSlot(player, speed);
      const nextAction = resolveFallbackAction(desired);

      if (nextAction && nextAction !== currentAction) {
        nextAction.reset().play();
        if (currentAction) {
          currentAction.crossFadeTo(nextAction, ANIMATION_CONFIG.blendSeconds, true);
        }
        currentAction = nextAction;
        currentSlot = desired;
      }

      if (currentAction && (currentSlot === 'run' || currentSlot === 'sprint')) {
        const ref =
          currentSlot === 'sprint'
            ? ANIMATION_CONFIG.sprintRefSpeed
            : ANIMATION_CONFIG.runRefSpeed;
        const scale = Math.min(
          ANIMATION_CONFIG.maxTimeScale,
          Math.max(ANIMATION_CONFIG.minTimeScale, speed / ref),
        );
        currentAction.setEffectiveTimeScale(scale);
      } else if (currentAction) {
        currentAction.setEffectiveTimeScale(1);
      }

      mixer.update(dt);
    },
  };
}
