import * as THREE from 'three';
import { PITCH } from '../../config/fields';
import { STREET_COLORS, STREET_CRACKS, STREET_GOAL } from '../../config/streetField';
import { addBuildings, addStreetProps } from './streetProps';
import { createStreetTexture } from './surfaceTextures';

/** Builds the low-poly 3D gully street field, walls, goals, buildings, and props. */
export function createStreetField(): THREE.Group {
  const root = new THREE.Group();
  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;

  addConcreteGround(root, halfW);
  addCracks(root);
  addWornLines(root, halfL, halfW);
  addEndWall(root, -halfL - 0.18, -1);
  addEndWall(root, halfL + 0.18, 1);
  addStreetGoal(root, -halfL, -1);
  addStreetGoal(root, halfL, 1);

  addBuildings(root, -halfW);
  addStreetProps(root, -halfW);

  return root;
}

function addConcreteGround(group: THREE.Group, halfW: number): void {
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 14, PITCH.width + 14),
    new THREE.MeshStandardMaterial({ color: STREET_COLORS.apron, roughness: 0.96 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  group.add(apron);

  const concrete = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshStandardMaterial({ map: createStreetTexture(), roughness: 0.94 }),
  );
  concrete.rotation.x = -Math.PI / 2;
  concrete.receiveShadow = true;
  group.add(concrete);

  // Far-side footpath behind the pitch (never blocks the +Z camera).
  const footpath = new THREE.Mesh(
    new THREE.BoxGeometry(PITCH.length + 6, 0.12, 2.8),
    new THREE.MeshStandardMaterial({ color: STREET_COLORS.footpath, roughness: 0.92 }),
  );
  footpath.position.set(0, 0.04, -halfW - 1.4);
  footpath.receiveShadow = true;
  group.add(footpath);

  // Flat curb on the near side so nothing blocks the camera view.
  const nearCurb = new THREE.Mesh(
    new THREE.BoxGeometry(PITCH.length + 4, 0.04, 1.2),
    new THREE.MeshStandardMaterial({ color: STREET_COLORS.footpath, roughness: 0.94 }),
  );
  nearCurb.position.set(0, 0.0, halfW + 0.65);
  nearCurb.receiveShadow = true;
  group.add(nearCurb);
}

function addCracks(group: THREE.Group): void {
  const crackMat = new THREE.MeshBasicMaterial({
    color: STREET_COLORS.crack,
    transparent: true,
    opacity: 0.7,
  });

  for (const [x, z, len, angle] of STREET_CRACKS) {
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.06), crackMat);
    crack.rotation.x = -Math.PI / 2;
    crack.rotation.z = angle;
    crack.position.set(x, 0.012, z);
    group.add(crack);
  }
}

function addWornLines(group: THREE.Group, halfL: number, halfW: number): void {
  const lineMat = new THREE.MeshBasicMaterial({
    color: STREET_COLORS.line,
    transparent: true,
    opacity: 0.72,
  });

  const addStrip = (x: number, z: number, w: number, h: number): void => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lineMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.015, z);
    group.add(strip);
  };

  // Outer pitch boundary and halfway line
  addStrip(0, -halfW + 0.05, PITCH.length, 0.1);
  addStrip(0, halfW - 0.05, PITCH.length, 0.1);
  addStrip(-halfL + 0.05, 0, 0.1, PITCH.width);
  addStrip(halfL - 0.05, 0, 0.1, PITCH.width);
  addStrip(0, 0, 0.1, PITCH.width);

  // Centre circle and spot
  const circleGeo = new THREE.RingGeometry(3.85, 3.95, 48);
  circleGeo.rotateX(-Math.PI / 2);
  const circle = new THREE.Mesh(circleGeo, lineMat);
  circle.position.y = 0.015;
  group.add(circle);

  const spotGeo = new THREE.CircleGeometry(0.18, 16);
  spotGeo.rotateX(-Math.PI / 2);
  const spot = new THREE.Mesh(spotGeo, lineMat);
  spot.position.y = 0.016;
  group.add(spot);

  // Goal areas at both ends
  const boxDepth = 4.5;
  const boxHalfW = 5.2;
  for (const side of [-1, 1] as const) {
    const innerX = side * (halfL - boxDepth);
    addStrip(innerX, 0, 0.1, boxHalfW * 2);
    addStrip(side * (halfL - boxDepth / 2), -boxHalfW, boxDepth, 0.1);
    addStrip(side * (halfL - boxDepth / 2), boxHalfW, boxDepth, 0.1);
  }
}

function addEndWall(group: THREE.Group, x: number, outwardDir: -1 | 1): void {
  const wallHeight = 7.2;
  const wallDepth = 0.35;
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(wallDepth, wallHeight, PITCH.width + 2.6),
    new THREE.MeshStandardMaterial({ color: STREET_COLORS.endWall, roughness: 0.9 }),
  );
  wall.position.set(x, wallHeight / 2, -1.2);
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Corrugated shutter panel behind the goal (original art, no text).
  const shutter = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 3.2, STREET_GOAL.width + 1.6),
    new THREE.MeshStandardMaterial({ color: STREET_COLORS.shutter, roughness: 0.65 }),
  );
  shutter.position.set(x - outwardDir * 0.18, 1.6, 0);
  shutter.receiveShadow = true;
  group.add(shutter);
}

function addStreetGoal(group: THREE.Group, goalLineX: number, outwardDir: -1 | 1): void {
  const goal = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: STREET_COLORS.goalPost, roughness: 0.35 });
  const postGeo = new THREE.CylinderGeometry(
    STREET_GOAL.postRadius,
    STREET_GOAL.postRadius,
    STREET_GOAL.height,
    10,
  );
  const barGeo = new THREE.CylinderGeometry(
    STREET_GOAL.postRadius,
    STREET_GOAL.postRadius,
    STREET_GOAL.width,
    10,
  );

  const halfGoal = STREET_GOAL.width / 2;
  const netOffset = -outwardDir * (STREET_GOAL.depth / 2);

  for (const zSign of [-1, 1] as const) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(netOffset * 0.1, STREET_GOAL.height / 2, zSign * halfGoal);
    post.castShadow = true;
    goal.add(post);
  }

  const crossbar = new THREE.Mesh(barGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(netOffset * 0.1, STREET_GOAL.height, 0);
  crossbar.castShadow = true;
  goal.add(crossbar);

  const net = new THREE.Mesh(
    new THREE.BoxGeometry(STREET_GOAL.depth, STREET_GOAL.height, STREET_GOAL.width),
    new THREE.MeshBasicMaterial({
      color: STREET_COLORS.goalNet,
      wireframe: true,
      transparent: true,
      opacity: 0.4,
    }),
  );
  net.position.set(outwardDir * (STREET_GOAL.depth / 2) - outwardDir * 0.4, STREET_GOAL.height / 2, 0);
  net.userData.goalSide = outwardDir < 0 ? 'home' : 'away';
  net.userData.baseX = net.position.x;
  net.userData.outwardDir = outwardDir;
  goal.add(net);

  goal.position.x = goalLineX;
  group.add(goal);
}
