import * as THREE from 'three';
import { BALL_PHYSICS } from '../config/ball';
import type { FieldId } from '../config/fields';
import { GOAL_CELEBRATION_SECONDS } from '../config/game';
import { STREET_COLORS } from '../config/streetField';
import { UI_CONFIG } from '../config/ui';
import type { MatchState } from '../sim/match';
import type { TeamId } from '../sim/player';
import { createFollowCamera, resizeFollowCamera, updateFollowCamera } from './camera';
import { createBeachField } from './fields/beach';
import { createGrassField } from './fields/grass';
import { createStreetField } from './fields/street';
import { createPlayerView, updatePlayerView, type PlayerView } from './playerView';

export interface MatchScene {
  render(state: MatchState, dt: number): void;
  dispose(): void;
}

const BALL_VISUAL_RADIUS = BALL_PHYSICS.visualRadius;

const SKY_BY_FIELD: Record<FieldId, number> = {
  street: STREET_COLORS.sky,
  beach: 0x4c1d3d,
  grass: 0x1d3557,
};

/** Mounts the Three.js scene and switches field visuals dynamically from MatchState.field. */
export function createMatchScene(container: HTMLElement): MatchScene {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_BY_FIELD.street);

  const camera = createFollowCamera(width / height);
  addLights(scene);
  addStadiumBackdrop(scene);

  let activeFieldId: FieldId | null = null;
  let activeFieldGroup: THREE.Group | null = null;

  const ensureField = (fieldId: FieldId): void => {
    if (activeFieldId === fieldId && activeFieldGroup) return;
    if (activeFieldGroup) scene.remove(activeFieldGroup);
    activeFieldId = fieldId;
    scene.background = new THREE.Color(SKY_BY_FIELD[fieldId]);
    activeFieldGroup =
      fieldId === 'beach'
        ? createBeachField()
        : fieldId === 'grass'
          ? createGrassField()
          : createStreetField();
    scene.add(activeFieldGroup);
  };

  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_VISUAL_RADIUS, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createSoccerBallTexture(),
      roughness: 0.4,
    }),
  );
  ballMesh.castShadow = true;
  scene.add(ballMesh);

  let prevBallX = 0;
  let prevBallY = 0;
  const rollAxis = new THREE.Vector3();

  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(BALL_VISUAL_RADIUS * 1.15, 14),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.02;
  scene.add(ballShadow);

  const playerViews = new Map<string, PlayerView>();
  let lastGoalTick = -1;
  let celebrationTimer = 0;
  let celebrationTeam: TeamId | null = null;
  let netRippleTimer = 0;
  let netRippleSide: TeamId | null = null;

  const onResize = (): void => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    resizeFollowCamera(camera, w, h);
  };
  window.addEventListener('resize', onResize);

  return {
    render(state: MatchState, dt: number): void {
      ensureField(state.field);

      if (state.lastEvent?.type === 'goal' && state.tick !== lastGoalTick) {
        lastGoalTick = state.tick;
        celebrationTeam = state.lastEvent.scoringTeam;
        celebrationTimer = GOAL_CELEBRATION_SECONDS;
        netRippleSide = state.lastEvent.scoringTeam === 'home' ? 'away' : 'home';
        netRippleTimer = UI_CONFIG.netRippleSeconds;
      }

      if (netRippleTimer > 0 && activeFieldGroup && netRippleSide) {
        netRippleTimer = Math.max(0, netRippleTimer - dt);
        animateGoalNet(activeFieldGroup, netRippleSide, netRippleTimer / UI_CONFIG.netRippleSeconds);
      }
      if (celebrationTimer > 0) {
        celebrationTimer = Math.max(0, celebrationTimer - dt);
      }

      ballMesh.position.set(state.ball.pos.x, BALL_VISUAL_RADIUS + state.ball.z, state.ball.pos.y);
      ballShadow.position.set(state.ball.pos.x, 0.02, state.ball.pos.y);

      const dx = state.ball.pos.x - prevBallX;
      const dy = state.ball.pos.y - prevBallY;
      const moveDist = Math.hypot(dx, dy);
      if (moveDist > 1e-4 && moveDist < 4) {
        rollAxis.set(dy / moveDist, 0, -dx / moveDist);
        ballMesh.rotateOnWorldAxis(rollAxis, moveDist / BALL_VISUAL_RADIUS);
      }
      prevBallX = state.ball.pos.x;
      prevBallY = state.ball.pos.y;

      const seen = new Set<string>();
      for (const player of state.players) {
        seen.add(player.id);
        let view = playerViews.get(player.id);
        if (!view) {
          view = createPlayerView(player);
          playerViews.set(player.id, view);
          scene.add(view.group);
        } else {
          updatePlayerView(view, player);
        }
        if (celebrationTimer > 0 && player.team === celebrationTeam) {
          view.group.position.y += Math.abs(Math.sin(celebrationTimer * 12)) * 0.45;
        }
      }

      for (const [id, view] of playerViews) {
        if (!seen.has(id)) {
          scene.remove(view.group);
          playerViews.delete(id);
        }
      }

      updateFollowCamera(camera, state.ball.pos, dt);
      renderer.render(scene, camera);
    },

    dispose(): void {
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function addLights(scene: THREE.Scene): void {
  scene.add(new THREE.HemisphereLight(STREET_COLORS.hemiSky, STREET_COLORS.hemiGround, 0.85));

  const sun = new THREE.DirectionalLight(STREET_COLORS.sun, 1.55);
  sun.position.set(-18, 17, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  sun.shadow.camera.left = -26;
  sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 65;
  scene.add(sun);
}

function animateGoalNet(fieldGroup: THREE.Group, goalSide: TeamId, tNorm: number): void {
  const wave = Math.sin(tNorm * Math.PI * 5) * tNorm;
  fieldGroup.traverse((obj) => {
    if (obj.userData.goalSide !== goalSide) return;
    const baseX = typeof obj.userData.baseX === 'number' ? obj.userData.baseX : obj.position.x;
    const dir = typeof obj.userData.outwardDir === 'number' ? obj.userData.outwardDir : 1;
    obj.scale.set(1 + Math.abs(wave) * 0.28, 1, 1 + wave * 0.08);
    obj.position.x = baseX + dir * Math.abs(wave) * 0.22;
  });
}

function createSoccerBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#0f172a';
    const patches: ReadonlyArray<readonly [number, number, number]> = [
      [16, 16, 9],
      [64, 16, 9],
      [112, 16, 9],
      [40, 32, 10],
      [88, 32, 10],
      [16, 48, 9],
      [64, 48, 9],
      [112, 48, 9],
    ];
    for (const [cx, cy, r] of patches) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addStadiumBackdrop(scene: THREE.Scene): void {
  const backdrop = new THREE.Group();
  const standMat = new THREE.MeshBasicMaterial({ color: 0x0b1528 });
  const tierMat = new THREE.MeshBasicMaterial({ color: 0x111f38 });
  const poleMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  // Subtle dark stands along far side (-Z)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(62, 3.2, 5), standMat);
  stand.position.set(0, 1.4, -29);
  const tier = new THREE.Mesh(new THREE.BoxGeometry(60, 1.4, 3.2), tierMat);
  tier.position.set(0, 3.3, -30);
  backdrop.add(stand, tier);

  // 4 corner floodlight towers (emissive-looking heads, zero extra lights)
  const towerGeo = new THREE.BoxGeometry(0.45, 11, 0.45);
  const headGeo = new THREE.BoxGeometry(2.2, 0.9, 0.4);
  for (const [tx, tz] of [
    [-26, -24],
    [26, -24],
    [-26, 22],
    [26, 22],
  ] as const) {
    const tower = new THREE.Mesh(towerGeo, poleMat);
    tower.position.set(tx, 5.5, tz);
    const head = new THREE.Mesh(headGeo, glowMat);
    head.position.set(tx, 11.1, tz);
    head.lookAt(0, 0, 0);
    backdrop.add(tower, head);
  }

  scene.add(backdrop);
}
