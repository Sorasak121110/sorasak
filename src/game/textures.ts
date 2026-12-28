import * as THREE from 'three';

export interface CityTextures {
  roadEW: THREE.CanvasTexture;
  roadNS: THREE.CanvasTexture;
  intersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  facadeWarm: THREE.CanvasTexture;
  facadeCool: THREE.CanvasTexture;
  facadeShop: THREE.CanvasTexture;
  facadeOffice: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTex(tex: THREE.CanvasTexture, anisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function createRoadTexture(horizontal: boolean, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Asphalt base
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  // Fine asphalt grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 44 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 14})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.save();
  if (!horizontal) {
    ctx.translate(size / 2, size / 2);
    ctx.rotate(Math.PI / 2);
    ctx.translate(-size / 2, -size / 2);
  }

  // Outer curbs / shoulders
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, size, 10);
  ctx.fillRect(0, size - 10, size, 10);

  // White edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 18, size, 4);
  ctx.fillRect(0, size - 22, size, 4);

  // Yellow double center line
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, size / 2 - 5, size, 3);
  ctx.fillRect(0, size / 2 + 2, size, 3);

  // Dashed lane dividers for 4-lane feel
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  for (let x = 16; x < size; x += 48) {
    ctx.fillRect(x, size * 0.27, 26, 4);
    ctx.fillRect(x, size * 0.73 - 4, 26, 4);
  }

  ctx.restore();
  return configureTex(new THREE.CanvasTexture(c), anisotropy);
}

function createIntersectionTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 44 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 14})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Zebra crosswalks on all 4 sides
  ctx.fillStyle = '#f1f5f9';
  const stripeCount = 7;
  for (let i = 0; i < stripeCount; i++) {
    const pos = 30 + i * 30;
    // Top & Bottom
    ctx.fillRect(pos, 6, 16, 26);
    ctx.fillRect(pos, size - 32, 16, 26);
    // Left & Right
    ctx.fillRect(6, pos, 26, 16);
    ctx.fillRect(size - 32, pos, 26, 16);
  }

  // Subtle yellow junction box
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, size - 96, size - 96);

  return configureTex(new THREE.CanvasTexture(c), anisotropy);
}

function createSidewalkTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, size, size);

  // Tile paver grid
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  const step = 32;
  for (let x = 0; x <= size; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  // Subtle tone variation per paver
  for (let x = 0; x < size; x += step) {
    for (let y = 0; y < size; y += step) {
      if ((x / step + y / step) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
  }
  return configureTex(new THREE.CanvasTexture(c), anisotropy);
}

function createGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4d9a55';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(134, 239, 172, 0.22)' : 'rgba(22, 101, 52, 0.22)';
    ctx.fillRect(x, y, 3, 5);
  }
  return configureTex(new THREE.CanvasTexture(c), anisotropy);
}

function createConcreteTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 800; i++) {
    const v = 135 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  return configureTex(new THREE.CanvasTexture(c), anisotropy);
}

function createFacadeTexture(
  baseColor: string,
  trimColor: string,
  windowLit: string,
  windowDark: string,
  cols: number,
  rows: number,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Horizontal floor bands
  const rowH = size / rows;
  const colW = size / cols;
  ctx.fillStyle = trimColor;
  for (let r = 0; r <= rows; r++) {
    ctx.fillRect(0, r * rowH - 2, size, 4);
  }

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const lit = ((r * 7 + col * 13) % 5) < 2;
      const wx = col * colW + colW * 0.2;
      const wy = r * rowH + rowH * 0.22;
      const ww = colW * 0.6;
      const wh = rowH * 0.56;
      ctx.fillStyle = lit ? windowLit : windowDark;
      ctx.fillRect(wx, wy, ww, wh);
      // Window frame reflection
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx + 2, wy + 2, ww * 0.35, wh - 4);
    }
  }
  return configureTex(new THREE.CanvasTexture(c), anisotropy);
}

function createWaterRippleTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 45; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 28;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  return configureTex(new THREE.CanvasTexture(c), anisotropy, 3, 3);
}

export function createCityTextures(maxAnisotropy: number): CityTextures {
  const aniso = Math.min(8, maxAnisotropy || 4);
  const roadEW = createRoadTexture(true, aniso);
  const roadNS = createRoadTexture(false, aniso);
  const intersection = createIntersectionTexture(aniso);
  const sidewalk = createSidewalkTexture(aniso);
  const grass = createGrassTexture(aniso);
  const concrete = createConcreteTexture(aniso);
  const facadeWarm = createFacadeTexture('#f1e7d8', '#d6c5ad', '#fef08a', '#3b5169', 3, 4, aniso);
  const facadeCool = createFacadeTexture('#e2e8f0', '#94a3b8', '#bae6fd', '#334155', 4, 5, aniso);
  const facadeShop = createFacadeTexture('#dbeafe', '#64748b', '#fef3c7', '#1e3a5f', 3, 3, aniso);
  const facadeOffice = createFacadeTexture('#475569', '#64748b', '#7dd3fc', '#1e293b', 5, 7, aniso);
  const waterRipple = createWaterRippleTexture(aniso);

  const all = [
    roadEW,
    roadNS,
    intersection,
    sidewalk,
    grass,
    concrete,
    facadeWarm,
    facadeCool,
    facadeShop,
    facadeOffice,
    waterRipple,
  ];

  return {
    roadEW,
    roadNS,
    intersection,
    sidewalk,
    grass,
    concrete,
    facadeWarm,
    facadeCool,
    facadeShop,
    facadeOffice,
    waterRipple,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
