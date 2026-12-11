import * as THREE from 'three';

/** Deterministic pseudo-random helper so surface textures look consistent. */
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Creates a tiled grass turf texture with subtle mowing streaks and green variation. */
export function createGrassTexture(isLight: boolean): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isLight ? '#248f4b' : '#1b743c';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const r = hash2d(x, y);
        ctx.fillStyle =
          r > 0.65
            ? 'rgba(255,255,255,0.045)'
            : r < 0.3
              ? 'rgba(0,0,0,0.055)'
              : 'rgba(16,185,129,0.03)';
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Subtle mowing lines
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let x = 0; x < size; x += 16) {
      ctx.fillRect(x, 0, 6, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a tiled warm sand texture with fine grain and gentle tonal variation. */
export function createSandTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e6c280';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const r = hash2d(x + 19, y + 7);
        ctx.fillStyle =
          r > 0.68
            ? 'rgba(254,243,199,0.12)'
            : r < 0.28
              ? 'rgba(180,130,65,0.11)'
              : 'rgba(217,176,106,0.06)';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a tiled urban asphalt/concrete texture with restrained aggregate and wear. */
export function createStreetTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#47505d';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const r = hash2d(x + 41, y + 13);
        ctx.fillStyle =
          r > 0.7
            ? 'rgba(226,232,240,0.05)'
            : r < 0.28
              ? 'rgba(15,23,42,0.09)'
              : 'rgba(100,116,139,0.04)';
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Subtle worn patch
    ctx.fillStyle = 'rgba(15,23,42,0.06)';
    ctx.beginPath();
    ctx.ellipse(64, 64, 28, 18, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
