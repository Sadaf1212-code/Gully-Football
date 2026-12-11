import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ANIMATION_CONFIG, ASSET_PATHS } from '../config/animation';
import { PLAYER_VIEW_CONFIG as C } from '../config/playerView';
import type { PlayerState, TeamId } from '../sim/player';
import { createPlayerAnimator, type PlayerAnimator } from './animator';

export interface PlayerView {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  fallbackGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  animator: PlayerAnimator | null;
  phase: number;
  lastUpdateMs: number;
}

const torsoGeo = new THREE.CylinderGeometry(C.torso.topR, C.torso.botR, C.torso.height, 8);
const armGeo = new THREE.CylinderGeometry(C.upperArm.rTop, C.upperArm.rBot, C.upperArm.len * 1.9, 7);
const legGeo = new THREE.CylinderGeometry(C.upperLeg.rTop, C.lowerLeg.rBot, C.upperLeg.len * 1.9, 7);
const headGeo = new THREE.SphereGeometry(C.roundHeadRadius, 10, 8);
const ringGeo = new THREE.RingGeometry(0.32, 0.42, 18);
ringGeo.rotateX(-Math.PI / 2);
const shadowGeo = new THREE.CircleGeometry(0.4, 14);

const kitMats = {
  home: new THREE.MeshStandardMaterial({ color: C.colors.homeKit, roughness: 0.6 }),
  away: new THREE.MeshStandardMaterial({ color: C.colors.awayKit, roughness: 0.6 }),
  homeGk: new THREE.MeshStandardMaterial({ color: C.colors.homeGkKit, roughness: 0.55 }),
  awayGk: new THREE.MeshStandardMaterial({ color: C.colors.awayGkKit, roughness: 0.55 }),
};
const ringMats = {
  home: new THREE.MeshBasicMaterial({ color: C.colors.homeKit, transparent: true, opacity: 0.7 }),
  away: new THREE.MeshBasicMaterial({ color: C.colors.awayKit, transparent: true, opacity: 0.7 }),
  homeGk: new THREE.MeshBasicMaterial({ color: C.colors.homeGkKit, transparent: true, opacity: 0.8 }),
  awayGk: new THREE.MeshBasicMaterial({ color: C.colors.awayGkKit, transparent: true, opacity: 0.8 }),
};
const shortsMat = new THREE.MeshStandardMaterial({ color: C.colors.shorts, roughness: 0.75 });
const skinMat = new THREE.MeshStandardMaterial({ color: C.colors.skin, roughness: 0.7 });
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 });

let cachedGltfPromise: Promise<GLTF | null> | null = null;

function loadPlayerGltf(): Promise<GLTF | null> {
  if (cachedGltfPromise) return cachedGltfPromise;
  const loader = new GLTFLoader();
  cachedGltfPromise = loader
    .loadAsync(ASSET_PATHS.playerGlb)
    .catch(() => loader.loadAsync(ASSET_PATHS.fallbackPlayerGlb).catch(() => null));
  return cachedGltfPromise;
}

function getTeamKey(id: string, team: TeamId): 'home' | 'away' | 'homeGk' | 'awayGk' {
  if (id === 'h5' || id === 'a5') return team === 'home' ? 'homeGk' : 'awayGk';
  return team;
}

function applyKitColorToModel(model: THREE.Object3D, kitColor: number): void {
  const skinRe = /skin|head|face|hand|hair|eye|boot|shoe/;
  const kitRe = /kit|shirt|jersey|torso|short|uniform|cloth/;

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    const meshName = mesh.name.toLowerCase();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const cloned = mats.map((m) => {
      const next = m.clone() as THREE.MeshStandardMaterial;
      const matName = (next.name || '').toLowerCase();
      if (!skinRe.test(matName) && !skinRe.test(meshName) && (kitRe.test(matName) || kitRe.test(meshName))) {
        next.color?.setHex(kitColor);
      }
      return next;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  });
}

function buildFallbackLimb(geo: THREE.BufferGeometry, mat: THREE.Material, len: number, x: number, y: number): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -len / 2;
  mesh.castShadow = true;
  pivot.add(mesh);
  return pivot;
}

/** Creates a player view with instant fallback and async SkeletonUtils-cloned .glb upgrade. */
export function createPlayerView(player: PlayerState): PlayerView {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  const key = getTeamKey(player.id, player.team);
  const kitMat = kitMats[key];

  const torso = new THREE.Mesh(torsoGeo, kitMat);
  torso.position.y = C.torso.centerY;
  torso.scale.set(1, 1, C.torso.depthScale);
  torso.castShadow = true;
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = C.headNeckY + C.roundHeadRadius;
  head.castShadow = true;

  const leftArm = buildFallbackLimb(armGeo, kitMat, C.upperArm.len * 1.9, -C.upperArm.offsetX, C.upperArm.shoulderY);
  const rightArm = buildFallbackLimb(armGeo, kitMat, C.upperArm.len * 1.9, C.upperArm.offsetX, C.upperArm.shoulderY);
  const leftLeg = buildFallbackLimb(legGeo, shortsMat, C.upperLeg.len * 1.9, -C.upperLeg.offsetX, C.upperLeg.hipY);
  const rightLeg = buildFallbackLimb(legGeo, shortsMat, C.upperLeg.len * 1.9, C.upperLeg.offsetX, C.upperLeg.hipY);
  fallbackGroup.add(torso, head, leftArm, rightArm, leftLeg, rightLeg);
  bodyGroup.add(fallbackGroup);
  group.add(bodyGroup);

  const ring = new THREE.Mesh(ringGeo, ringMats[key]);
  ring.position.y = 0.025;
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(ring, shadow);

  const view: PlayerView = {
    group,
    bodyGroup,
    fallbackGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    animator: null,
    phase: 0,
    lastUpdateMs: typeof performance !== 'undefined' ? performance.now() : 0,
  };

  void loadPlayerGltf().then((gltf) => {
    if (!gltf) return;
    const model = SkeletonUtils.clone(gltf.scene);
    const box = new THREE.Box3().setFromObject(model);
    const height = box.max.y - box.min.y;
    const scale = height > 0.01 ? ANIMATION_CONFIG.modelTargetHeight / height : 1;
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    applyKitColorToModel(model, C.colors[`${key}Kit`]);

    fallbackGroup.visible = false;
    bodyGroup.add(model);

    const jerseyVest = new THREE.Mesh(torsoGeo, kitMat);
    jerseyVest.position.set(0, C.torso.centerY + 0.04, 0);
    jerseyVest.scale.set(0.95, 0.82, C.torso.depthScale * 1.15);
    jerseyVest.castShadow = true;
    bodyGroup.add(jerseyVest);

    view.animator = createPlayerAnimator(model, gltf.animations);
  });

  updatePlayerView(view, player);
  return view;
}

/** Syncs position, facing, GLB animation, or fallback procedural motion. */
export function updatePlayerView(view: PlayerView, player: PlayerState): void {
  const now = typeof performance !== 'undefined' ? performance.now() : view.lastUpdateMs;
  const dt = Math.min(0.1, Math.max(0, (now - view.lastUpdateMs) / 1000));
  view.lastUpdateMs = now;

  view.group.position.set(player.pos.x, 0, player.pos.y);
  view.bodyGroup.rotation.y = -player.facing + Math.PI / 2;

  if (view.animator && view.animator.hasClips) {
    view.bodyGroup.position.y = 0;
    view.bodyGroup.rotation.x = 0;
    view.bodyGroup.rotation.z = 0;
    view.animator.update(player, dt);
    return;
  }

  const speed = Math.hypot(player.vel.x, player.vel.y);
  if (player.slideTimer > 0) {
    view.bodyGroup.rotation.x = C.motion.slideTilt;
    view.bodyGroup.position.y = 0.22;
    view.rightLeg.rotation.x = -0.35;
    view.leftLeg.rotation.x = 0.35;
    return;
  }

  view.bodyGroup.rotation.x = player.getUpTimer > 0 ? -0.45 * (player.getUpTimer / C.motion.getUpDuration) : 0;
  const isRunning = speed >= C.motion.runThresholdSpeed;
  view.phase += dt * (isRunning ? speed * C.motion.runCycleRate : C.motion.idleRate);

  if (isRunning) {
    const legAngle = Math.sin(view.phase) * C.motion.runLegSwing;
    view.leftLeg.rotation.x = legAngle;
    view.rightLeg.rotation.x = -legAngle;
    view.leftArm.rotation.x = -legAngle * 0.8;
    view.rightArm.rotation.x = legAngle * 0.8;
    view.bodyGroup.position.y = Math.abs(Math.sin(view.phase)) * C.motion.runBobHeight;
  } else {
    view.leftLeg.rotation.x = 0;
    view.rightLeg.rotation.x = 0;
    view.leftArm.rotation.x = 0;
    view.rightArm.rotation.x = 0;
    view.bodyGroup.position.y = Math.sin(view.phase) * C.motion.idleBobHeight;
  }

  if (player.kickCooldown > 0.05) {
    view.rightLeg.rotation.x = C.motion.kickSwing;
  }
}
