import * as THREE from 'three';

export interface LevelAtmosphere {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogHex: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  grassTint: number;
}

export function getLevelAtmosphere(level: number): LevelAtmosphere {
  if (level <= 4) {
    // Sunny Morning Deli (Levels 1-4)
    return {
      skyTop: '#0284c7',
      skyMid: '#38bdf8',
      skyHorizon: '#fef9c3',
      fogHex: 0xdbeafe,
      hemiSky: 0xe0f2fe,
      hemiGround: 0xfde68a,
      keyColor: 0xfffbeb,
      keyIntensity: 1.55,
      rimColor: 0x7dd3fc,
      rimIntensity: 0.58,
      grassTint: 0xffffff,
    };
  }
  if (level <= 8) {
    // Golden Hour Boulevard (Levels 5-8)
    return {
      skyTop: '#2563eb',
      skyMid: '#fb7185',
      skyHorizon: '#fde68a',
      fogHex: 0xfed7aa,
      hemiSky: 0xfecdd3,
      hemiGround: 0xfdba74,
      keyColor: 0xffedd5,
      keyIntensity: 1.65,
      rimColor: 0x93c5fd,
      rimIntensity: 0.65,
      grassTint: 0xeef9c8,
    };
  }
  if (level <= 12) {
    // Tropical Berry Pop (Levels 9-12)
    return {
      skyTop: '#4f46e5',
      skyMid: '#ec4899',
      skyHorizon: '#fef08a',
      fogHex: 0xfce7f3,
      hemiSky: 0xf5d0fe,
      hemiGround: 0xfde68a,
      keyColor: 0xfff7ed,
      keyIntensity: 1.58,
      rimColor: 0x67e8f9,
      rimIntensity: 0.68,
      grassTint: 0xd9f99d,
    };
  }
  if (level <= 16) {
    // Emerald Picnic Park (Levels 13-16)
    return {
      skyTop: '#0d9488',
      skyMid: '#34d399',
      skyHorizon: '#fef3c7',
      fogHex: 0xd1fae5,
      hemiSky: 0xccfbf1,
      hemiGround: 0xfde68a,
      keyColor: 0xfffbeb,
      keyIntensity: 1.62,
      rimColor: 0x5eead4,
      rimIntensity: 0.72,
      grassTint: 0xbef264,
    };
  }
  // Royal Twilight Gala (Levels 17-20)
  return {
    skyTop: '#1e1b4b',
    skyMid: '#6366f1',
    skyHorizon: '#fbbf24',
    fogHex: 0xc7d2fe,
    hemiSky: 0xc7d2fe,
    hemiGround: 0xfbbf24,
    keyColor: 0xfef3c7,
    keyIntensity: 1.6,
    rimColor: 0x38bdf8,
    rimIntensity: 0.85,
    grassTint: 0xa7f3d0,
  };
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createSkyGradientTexture(atmo: LevelAtmosphere): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, atmo.skyTop);
  grad.addColorStop(0.45, atmo.skyMid);
  grad.addColorStop(0.84, atmo.skyHorizon);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrackTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Polished warm cream marble/terrazzo runway
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#fed7aa');
  grad.addColorStop(0.09, '#fffbf4');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(0.91, '#fffbf4');
  grad.addColorStop(1, '#fed7aa');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tile plank bands & specular sheen bands
  ctx.fillStyle = 'rgba(251, 146, 60, 0.05)';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(32, y, 448, 64);
  }
  ctx.strokeStyle = 'rgba(253, 186, 116, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(480, y);
    ctx.stroke();
  }

  // Terrazzo color flecks
  for (let i = 0; i < 200; i++) {
    const fx = 36 + Math.abs((Math.sin(i * 19.7) * 43758.5) % 1) * 440;
    const fy = Math.abs((Math.sin(i * 73.1) * 43758.5) % 1) * 512;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(249, 115, 22, 0.08)'
        : i % 3 === 1
          ? 'rgba(56, 189, 248, 0.08)'
          : 'rgba(250, 204, 21, 0.1)';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Vibrant candy-striped racing curbs
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, 30, 512);
  ctx.fillRect(482, 0, 30, 512);

  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(4, y + 6, 22, 30);
    ctx.fillRect(486, y + 6, 22, 30);
  }

  // Crisp inner orange pinstripe
  ctx.fillStyle = '#f97316';
  ctx.fillRect(30, 0, 6, 512);
  ctx.fillRect(476, 0, 6, 512);

  // Dashed lane guides
  const lane1 = 512 / 3;
  const lane2 = (512 / 3) * 2;
  ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
  for (let y = 14; y < 512; y += 64) {
    ctx.beginPath();
    ctx.roundRect(lane1 - 3.5, y, 7, 36, 3.5);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(lane2 - 3.5, y, 7, 36, 3.5);
    ctx.fill();
  }

  // Forward runner chevrons
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cx of [lane1 / 2 + 12, 256, lane2 + (512 - lane2) / 2 - 12]) {
    for (let y = 88; y < 512; y += 256) {
      ctx.beginPath();
      ctx.moveTo(cx - 22, y + 16);
      ctx.lineTo(cx, y);
      ctx.lineTo(cx + 22, y + 16);
      ctx.stroke();
    }
  }

  return configureColorTexture(canvas, anisotropy, 1, 24);
}

export function createSidewalkTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(217, 119, 6, 0.18)';
  ctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = (x / 64 + y / 64) % 2 === 0 ? '#fffbeb' : '#fde68a';
      ctx.fillRect(x, y, 64, 64);
      ctx.strokeRect(x, y, 64, 64);
    }
  }
  return configureColorTexture(canvas, anisotropy, 1, 56);
}

export function createGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(187, 247, 208, 0.28)';
  for (let i = 0; i < 48; i++) {
    const px = Math.abs((Math.sin(i * 12.3) * 43758.5) % 1) * 256;
    const py = Math.abs((Math.sin(i * 51.9) * 43758.5) % 1) * 256;
    ctx.beginPath();
    ctx.arc(px, py, 2.5 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
  return configureColorTexture(canvas, anisotropy, 24, 56);
}

export function createFinishCheckerTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cells = 8;
  const s = 256 / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#0f172a' : '#ffffff';
      ctx.fillRect(c * s, r * s, s, s);
    }
  }
  return configureColorTexture(canvas, anisotropy, 3, 1);
}

export function createHazardStripeTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1e293b';
  for (let x = -128; x < 384; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 88, 128);
    ctx.lineTo(x + 64, 128);
    ctx.closePath();
    ctx.fill();
  }
  return configureColorTexture(canvas, anisotropy, 2, 1);
}

export function createBarrierStripeTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#ef4444';
  for (let x = -128; x < 384; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 92, 128);
    ctx.lineTo(x + 64, 128);
    ctx.closePath();
    ctx.fill();
  }
  return configureColorTexture(canvas, anisotropy, 2, 1);
}

export function createBrickWallTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = offset - 64; col < 256; col += 64) {
      ctx.fillStyle = (row + Math.floor(col / 64)) % 2 === 0 ? '#dc2626' : '#991b1b';
      ctx.fillRect(col + 3, y + 3, 58, 26);
    }
  }
  ctx.strokeStyle = '#fee2e2';
  ctx.lineWidth = 4;
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = offset; col < 256; col += 64) {
      ctx.beginPath();
      ctx.moveTo(col, y);
      ctx.lineTo(col, y + 32);
      ctx.stroke();
    }
  }
  return configureColorTexture(canvas, anisotropy);
}

export function createBoostPadTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#0369a1');
  grad.addColorStop(0.5, '#06b6d4');
  grad.addColorStop(1, '#0369a1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Outer glowing rails
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(242, 0, 14, 512);

  // Repeating seamless chevrons for scrolling animation
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let cy = 64; cy <= 512; cy += 128) {
    ctx.beginPath();
    ctx.moveTo(54, cy + 38);
    ctx.lineTo(128, cy - 28);
    ctx.lineTo(202, cy + 38);
    ctx.stroke();
  }
  return configureColorTexture(canvas, anisotropy, 1, 1);
}

export function createBriocheCrustMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 148);
  grad.addColorStop(0, '#b45309');
  grad.addColorStop(0.5, '#d97706');
  grad.addColorStop(0.82, '#f59e0b');
  grad.addColorStop(1, '#fde68a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#a8a8a8';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 360; i++) {
    const px = Math.abs((Math.sin(i * 19.3) * 43758.5) % 1) * 256;
    const py = Math.abs((Math.sin(i * 41.7) * 43758.5) % 1) * 256;
    const r = 1.4 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 55, 8, 0.16)' : 'rgba(255, 238, 195, 0.24)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = i % 2 === 0 ? '#727272' : '#dedede';
    bCtx.beginPath();
    bCtx.arc(px, py, r, 0, Math.PI * 2);
    bCtx.fill();
  }
  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createBreadCrumbMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 256;
  colorCanvas.height = 256;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#fde6b0';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#d8d8d8';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 560; i++) {
    const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 256;
    const py = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * 256;
    const r = 1.2 + (i % 4) * 0.95;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(198, 134, 62, 0.3)' : 'rgba(255, 250, 232, 0.5)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = i % 3 === 0 ? '#505050' : '#ffffff';
    bCtx.beginPath();
    bCtx.arc(px, py, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: configureColorTexture(colorCanvas, anisotropy),
    bumpMap: configureDataTexture(bumpCanvas, anisotropy),
  };
}

export function createCheeseMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 160);
  grad.addColorStop(0, '#fbbf24');
  grad.addColorStop(0.65, '#f59e0b');
  grad.addColorStop(1, '#ea580c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, 256, 256);

  // Subtle artisan cheddar sheen pores
  for (let i = 0; i < 65; i++) {
    const px = 20 + Math.abs((Math.sin(i * 14.3) * 43758.5) % 1) * 216;
    const py = 20 + Math.abs((Math.sin(i * 61.9) * 43758.5) % 1) * 216;
    const r = 2 + (i % 5);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.26)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = '#888888';
    bCtx.beginPath();
    bCtx.arc(px, py, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createTomatoSliceMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#d0d0d0';
  bCtx.fillRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    bCtx.save();
    bCtx.translate(cx, cy);
    bCtx.rotate(a);

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(58, 0, 32, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = '#555555';
    bCtx.beginPath();
    bCtx.ellipse(58, 0, 30, 18, 0, 0, Math.PI * 2);
    bCtx.fill();

    ctx.fillStyle = '#fca5a5';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(56, 0, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#fef08a';
    bCtx.fillStyle = '#ffffff';
    for (const [sx, sy] of [
      [48, -6],
      [62, 4],
      [54, 8],
      [68, -4],
    ]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 4.5, 2.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      bCtx.beginPath();
      bCtx.ellipse(sx, sy, 4.5, 2.5, 0.4, 0, Math.PI * 2);
      bCtx.fill();
    }
    ctx.restore();
    bCtx.restore();
  }

  ctx.fillStyle = '#fecaca';
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fill();
  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createCucumberTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#bbf7d0';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.arc(64, 64, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef9c3';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22, 5, 2.5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureColorTexture(canvas, anisotropy);
}

export function createLettuceTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 130);
  grad.addColorStop(0, '#ecfccb');
  grad.addColorStop(0.32, '#4ade80');
  grad.addColorStop(0.8, '#22c55e');
  grad.addColorStop(1, '#15803d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(236, 253, 245, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.quadraticCurveTo(
      128 + Math.cos(a + 0.25) * 70,
      128 + Math.sin(a + 0.25) * 70,
      128 + Math.cos(a) * 124,
      128 + Math.sin(a) * 124,
    );
    ctx.stroke();

    bCtx.strokeStyle = '#ebebeb';
    bCtx.lineWidth = 4.5;
    bCtx.beginPath();
    bCtx.moveTo(128, 128);
    bCtx.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124);
    bCtx.stroke();
  }

  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createGrillChickenMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 15, 128, 128, 140);
  grad.addColorStop(0, '#fbbf24');
  grad.addColorStop(0.55, '#d97706');
  grad.addColorStop(1, '#92400e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#b0b0b0';
  bCtx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(78, 25, 6, 0.85)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 14;
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 190, 256);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + 190, 256);
    bCtx.stroke();
  }

  for (let i = 0; i < 90; i++) {
    const px = Math.abs((Math.sin(i * 23.1) * 9999) % 1) * 256;
    const py = Math.abs((Math.sin(i * 61.7) * 9999) % 1) * 256;
    ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#451a03';
    ctx.beginPath();
    ctx.arc(px, py, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createBeefPattyMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#5c2810';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 460; i++) {
    const px = Math.abs((Math.sin(i * 31.7) * 43758.5) % 1) * 256;
    const py = Math.abs((Math.sin(i * 91.3) * 43758.5) % 1) * 256;
    const r = 2 + (i % 4);
    ctx.fillStyle = i % 3 === 0 ? '#3b1506' : '#854d27';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = i % 2 === 0 ? '#383838' : '#e8e8e8';
    bCtx.beginPath();
    bCtx.arc(px, py, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  ctx.strokeStyle = 'rgba(28, 10, 2, 0.58)';
  ctx.lineWidth = 12;
  bCtx.strokeStyle = '#202020';
  bCtx.lineWidth = 12;
  for (let i = -256; i < 512; i += 54) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 150, 256);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + 150, 256);
    bCtx.stroke();
  }

  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createBaconMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 128;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 256, 128);
  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, 256, 128);

  // Wavy cream fat marbling bands
  const drawMarble = (yBase: number, thick: number, col: string, bCol: string) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = thick;
    bCtx.strokeStyle = bCol;
    bCtx.lineWidth = thick;
    ctx.beginPath();
    bCtx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const yy = yBase + Math.sin(x * 0.055 + yBase) * 5;
      if (x === 0) {
        ctx.moveTo(x, yy);
        bCtx.moveTo(x, yy);
      } else {
        ctx.lineTo(x, yy);
        bCtx.lineTo(x, yy);
      }
    }
    ctx.stroke();
    bCtx.stroke();
  };

  drawMarble(26, 14, '#ffedd5', '#e4e4e4');
  drawMarble(56, 22, '#dc2626', '#707070');
  drawMarble(84, 13, '#fed7aa', '#dfdfdf');
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, 0, 256, 9);
  ctx.fillRect(0, 119, 256, 9);

  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createEggWhiteTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 128);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.75, '#fffdf7');
  grad.addColorStop(0.92, '#fde68a');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  return configureColorTexture(canvas, anisotropy);
}

export function createPickleTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.arc(64, 64, 38, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dcfce7';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26, 5, 3, a, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureColorTexture(canvas, anisotropy);
}

export function createSausageMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 128;
  const bCtx = bCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#9a3412');
  grad.addColorStop(0.5, '#c2410c');
  grad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  bCtx.fillStyle = '#a0a0a0';
  bCtx.fillRect(0, 0, 256, 128);

  // Sear grill stripes and spice flecks
  ctx.strokeStyle = 'rgba(58, 16, 4, 0.72)';
  ctx.lineWidth = 10;
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 10;
  for (let x = 24; x < 256; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 16, 128);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x + 16, 128);
    bCtx.stroke();
  }

  for (let i = 0; i < 80; i++) {
    const px = Math.abs((Math.sin(i * 19.7) * 9999) % 1) * 256;
    const py = Math.abs((Math.sin(i * 47.3) * 9999) % 1) * 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 186, 116, 0.35)' : 'rgba(67, 20, 7, 0.4)';
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createOnionRingTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#9333ea');
  grad.addColorStop(0.28, '#d8b4fe');
  grad.addColorStop(0.55, '#faf5ff');
  grad.addColorStop(0.82, '#e9d5ff');
  grad.addColorStop(1, '#a855f7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return configureColorTexture(canvas, anisotropy);
}

export function createWoodenPlatterMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#c27d38';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 6) {
    ctx.strokeStyle = y % 12 === 0 ? 'rgba(120, 53, 15, 0.25)' : 'rgba(253, 224, 172, 0.2)';
    ctx.lineWidth = 2 + (y % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(y * 0.08) * 5, 170, y - Math.sin(y * 0.08) * 5, 256, y);
    ctx.stroke();

    bCtx.strokeStyle = y % 12 === 0 ? '#686868' : '#b8b8b8';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(256, y);
    bCtx.stroke();
  }

  return {
    map: configureColorTexture(canvas, anisotropy),
    bumpMap: configureDataTexture(bCanvas, anisotropy),
  };
}

export function createHumanIrisTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.32, '#0284c7');
  grad.addColorStop(0.7, '#0ea5e9');
  grad.addColorStop(0.92, '#0369a1');
  grad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20);
    ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
    ctx.stroke();
  }
  return configureColorTexture(canvas, anisotropy);
}

export function createAwningTexture(anisotropy: number, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const stripes = 8;
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorHex : '#fffdf7';
    ctx.fillRect(i * w, 0, w, 128);
  }
  return configureColorTexture(canvas, anisotropy);
}

export function createGateSignTexture(
  label: string,
  subLabel: string,
  accentColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 228, 36);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.roundRect(26, 24, 460, 86, 24);
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 228, 36);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 72px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillText(label, 256, 108);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fillText(subLabel, 256, 188);

  return configureColorTexture(canvas, anisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.56)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface MaterialPalette {
  trackMat: THREE.MeshStandardMaterial;
  trackTrimMat: THREE.MeshStandardMaterial;
  sidewalkMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  finishMat: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  barrierMat: THREE.MeshStandardMaterial;
  brickWallMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshPhysicalMaterial;
  woodPlatterMat: THREE.MeshPhysicalMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameCoreMat: THREE.MeshBasicMaterial;
  humanIrisMat: THREE.MeshStandardMaterial;
  humanLipMat: THREE.MeshPhysicalMaterial;
  humanTongueMat: THREE.MeshPhysicalMaterial;
  humanInnerMouthMat: THREE.MeshStandardMaterial;
  humanTeethMat: THREE.MeshPhysicalMaterial;
  breadCrustMat: THREE.MeshPhysicalMaterial;
  breadCrumbMat: THREE.MeshStandardMaterial;
  sesameMat: THREE.MeshStandardMaterial;
  cheeseMat: THREE.MeshPhysicalMaterial;
  goldenCheeseMat: THREE.MeshPhysicalMaterial;
  tomatoOuterMat: THREE.MeshPhysicalMaterial;
  tomatoSliceMat: THREE.MeshPhysicalMaterial;
  onionMat: THREE.MeshPhysicalMaterial;
  cucumberOuterMat: THREE.MeshPhysicalMaterial;
  cucumberSliceMat: THREE.MeshPhysicalMaterial;
  lettuceMat: THREE.MeshPhysicalMaterial;
  chickenMat: THREE.MeshStandardMaterial;
  pattyMat: THREE.MeshStandardMaterial;
  sausageMat: THREE.MeshPhysicalMaterial;
  baconMat: THREE.MeshPhysicalMaterial;
  pickleOuterMat: THREE.MeshPhysicalMaterial;
  pickleSliceMat: THREE.MeshPhysicalMaterial;
  eggWhiteMat: THREE.MeshPhysicalMaterial;
  eggYolkMat: THREE.MeshPhysicalMaterial;
  chilliMat: THREE.MeshPhysicalMaterial;
  hotSauceMat: THREE.MeshPhysicalMaterial;
  truffleMat: THREE.MeshPhysicalMaterial;
  rottenMat: THREE.MeshStandardMaterial;
  moldPurpleMat: THREE.MeshStandardMaterial;
  garbageMat: THREE.MeshStandardMaterial;
  dirtyMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  pedestalGlowMat: THREE.MeshBasicMaterial;
  specialPedestalGlowMat: THREE.MeshBasicMaterial;
  badPedestalGlowMat: THREE.MeshBasicMaterial;
  boostPadTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createMaterialPalette(anisotropy: number): MaterialPalette {
  const textures: THREE.Texture[] = [];
  const trackTex = createTrackTexture(anisotropy);
  const sidewalkTex = createSidewalkTexture(anisotropy);
  const grassTex = createGrassTexture(anisotropy);
  const finishTex = createFinishCheckerTexture(anisotropy);
  const hazardTex = createHazardStripeTexture(anisotropy);
  const barrierTex = createBarrierStripeTexture(anisotropy);
  const brickTex = createBrickWallTexture(anisotropy);
  const boostPadTex = createBoostPadTexture(anisotropy);
  const crustMaps = createBriocheCrustMaps(anisotropy);
  const crumbMaps = createBreadCrumbMaps(anisotropy);
  const cheeseMaps = createCheeseMaps(anisotropy);
  const tomatoMaps = createTomatoSliceMaps(anisotropy);
  const cucumberTex = createCucumberTexture(anisotropy);
  const lettuceMaps = createLettuceTexture(anisotropy);
  const chickenMaps = createGrillChickenMaps(anisotropy);
  const pattyMaps = createBeefPattyMaps(anisotropy);
  const sausageMaps = createSausageMaps(anisotropy);
  const baconMaps = createBaconMaps(anisotropy);
  const onionTex = createOnionRingTexture(anisotropy);
  const eggWhiteTex = createEggWhiteTexture(anisotropy);
  const pickleTex = createPickleTexture(anisotropy);
  const platterMaps = createWoodenPlatterMaps(anisotropy);
  const irisTex = createHumanIrisTexture(anisotropy);
  const shadowTex = createContactShadowTexture();

  textures.push(
    trackTex,
    sidewalkTex,
    grassTex,
    finishTex,
    hazardTex,
    barrierTex,
    brickTex,
    boostPadTex,
    crustMaps.map,
    crustMaps.bumpMap,
    crumbMaps.map,
    crumbMaps.bumpMap,
    cheeseMaps.map,
    cheeseMaps.bumpMap,
    tomatoMaps.map,
    tomatoMaps.bumpMap,
    cucumberTex,
    lettuceMaps.map,
    lettuceMaps.bumpMap,
    chickenMaps.map,
    chickenMaps.bumpMap,
    pattyMaps.map,
    pattyMaps.bumpMap,
    sausageMaps.map,
    sausageMaps.bumpMap,
    baconMaps.map,
    baconMaps.bumpMap,
    onionTex,
    eggWhiteTex,
    pickleTex,
    platterMaps.map,
    platterMaps.bumpMap,
    irisTex,
    shadowTex,
  );

  const trackMat = new THREE.MeshStandardMaterial({
    map: trackTex,
    roughness: 0.28,
    metalness: 0.05,
  });
  const trackTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.32,
    metalness: 0.14,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.72 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.88 });
  const finishMat = new THREE.MeshStandardMaterial({ map: finishTex, roughness: 0.28, metalness: 0.06 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.42, metalness: 0.12 });
  const barrierMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.34, metalness: 0.12 });
  const brickWallMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.75 });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.12,
    metalness: 0.94,
    clearcoat: 0.4,
  });
  const woodPlatterMat = new THREE.MeshPhysicalMaterial({
    map: platterMaps.map,
    bumpMap: platterMaps.bumpMap,
    bumpScale: 0.015,
    roughness: 0.36,
    clearcoat: 0.42,
    clearcoatRoughness: 0.25,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.88,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.96,
  });
  const humanIrisMat = new THREE.MeshStandardMaterial({
    map: irisTex,
    roughness: 0.12,
    metalness: 0.05,
  });
  const humanLipMat = new THREE.MeshPhysicalMaterial({
    color: 0xe17b72,
    roughness: 0.34,
    clearcoat: 0.38,
    clearcoatRoughness: 0.35,
  });
  const humanTongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xf43f5e,
    roughness: 0.22,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
  });
  const humanInnerMouthMat = new THREE.MeshStandardMaterial({
    color: 0x580c12,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const humanTeethMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffdf9,
    roughness: 0.14,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
  });

  const breadCrustMat = new THREE.MeshPhysicalMaterial({
    map: crustMaps.map,
    bumpMap: crustMaps.bumpMap,
    bumpScale: 0.026,
    roughness: 0.42,
    clearcoat: 0.62,
    clearcoatRoughness: 0.24,
  });
  const breadCrumbMat = new THREE.MeshStandardMaterial({
    map: crumbMaps.map,
    bumpMap: crumbMaps.bumpMap,
    bumpScale: 0.032,
    roughness: 0.88,
  });
  const sesameMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, roughness: 0.28 });

  const cheeseMat = new THREE.MeshPhysicalMaterial({
    map: cheeseMaps.map,
    bumpMap: cheeseMaps.bumpMap,
    bumpScale: 0.015,
    roughness: 0.16,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
  });
  const goldenCheeseMat = new THREE.MeshPhysicalMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.42,
    metalness: 0.86,
    roughness: 0.12,
    clearcoat: 1.0,
  });

  const tomatoOuterMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.1, clearcoat: 0.96 });
  const tomatoSliceMat = new THREE.MeshPhysicalMaterial({
    map: tomatoMaps.map,
    bumpMap: tomatoMaps.bumpMap,
    bumpScale: 0.025,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const onionMat = new THREE.MeshPhysicalMaterial({
    map: onionTex,
    roughness: 0.16,
    clearcoat: 0.82,
    sheen: 0.48,
    sheenColor: new THREE.Color(0xf5d0fe),
  });
  const cucumberOuterMat = new THREE.MeshPhysicalMaterial({ color: 0x166534, roughness: 0.2, clearcoat: 0.78 });
  const cucumberSliceMat = new THREE.MeshPhysicalMaterial({
    map: cucumberTex,
    roughness: 0.11,
    clearcoat: 0.92,
  });

  const lettuceMat = new THREE.MeshPhysicalMaterial({
    map: lettuceMaps.map,
    bumpMap: lettuceMaps.bumpMap,
    bumpScale: 0.03,
    roughness: 0.26,
    clearcoat: 0.58,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xbbf7d0),
    side: THREE.DoubleSide,
  });
  const chickenMat = new THREE.MeshStandardMaterial({
    map: chickenMaps.map,
    bumpMap: chickenMaps.bumpMap,
    bumpScale: 0.044,
    roughness: 0.45,
  });
  const pattyMat = new THREE.MeshStandardMaterial({
    map: pattyMaps.map,
    bumpMap: pattyMaps.bumpMap,
    bumpScale: 0.046,
    roughness: 0.6,
  });
  const sausageMat = new THREE.MeshPhysicalMaterial({
    map: sausageMaps.map,
    bumpMap: sausageMaps.bumpMap,
    bumpScale: 0.028,
    roughness: 0.22,
    clearcoat: 0.76,
    clearcoatRoughness: 0.14,
  });
  const baconMat = new THREE.MeshPhysicalMaterial({
    map: baconMaps.map,
    bumpMap: baconMaps.bumpMap,
    bumpScale: 0.03,
    roughness: 0.18,
    clearcoat: 0.88,
    side: THREE.DoubleSide,
  });
  const pickleOuterMat = new THREE.MeshPhysicalMaterial({ color: 0x15803d, roughness: 0.2, clearcoat: 0.74 });
  const pickleSliceMat = new THREE.MeshPhysicalMaterial({ map: pickleTex, roughness: 0.14, clearcoat: 0.82 });
  const eggWhiteMat = new THREE.MeshPhysicalMaterial({
    map: eggWhiteTex,
    roughness: 0.14,
    clearcoat: 0.88,
  });
  const eggYolkMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const chilliMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.28,
    roughness: 0.1,
    clearcoat: 0.96,
  });
  const hotSauceMat = new THREE.MeshPhysicalMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.44,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const truffleMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b21a8,
    emissive: 0x9333ea,
    emissiveIntensity: 0.36,
    metalness: 0.48,
    roughness: 0.22,
    clearcoat: 1.0,
  });

  const rottenMat = new THREE.MeshStandardMaterial({
    color: 0x65a30d,
    emissive: 0x3f6212,
    emissiveIntensity: 0.34,
    roughness: 0.78,
  });
  const moldPurpleMat = new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.65 });
  const garbageMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
  const dirtyMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.75 });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const pedestalGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const specialPedestalGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const badPedestalGlowMat = new THREE.MeshBasicMaterial({
    color: 0x84cc16,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });

  const materials: THREE.Material[] = [
    trackMat, trackTrimMat, sidewalkMat, grassMat, finishMat, hazardMat, barrierMat, brickWallMat, chromeMat,
    woodPlatterMat, flameOuterMat, flameCoreMat,
    humanIrisMat, humanLipMat, humanTongueMat, humanInnerMouthMat, humanTeethMat,
    breadCrustMat, breadCrumbMat, sesameMat, cheeseMat, goldenCheeseMat, tomatoOuterMat, tomatoSliceMat,
    onionMat, cucumberOuterMat, cucumberSliceMat, lettuceMat, chickenMat, pattyMat, sausageMat, baconMat,
    pickleOuterMat, pickleSliceMat, eggWhiteMat, eggYolkMat, chilliMat, hotSauceMat, truffleMat,
    rottenMat, moldPurpleMat, garbageMat, dirtyMat, bootMat, contactShadowMat, pedestalGlowMat,
    specialPedestalGlowMat, badPedestalGlowMat,
  ];

  return {
    trackMat, trackTrimMat, sidewalkMat, grassMat, finishMat, hazardMat, barrierMat, brickWallMat, chromeMat,
    woodPlatterMat, flameOuterMat, flameCoreMat,
    humanIrisMat, humanLipMat, humanTongueMat, humanInnerMouthMat, humanTeethMat,
    breadCrustMat, breadCrumbMat, sesameMat, cheeseMat, goldenCheeseMat, tomatoOuterMat, tomatoSliceMat,
    onionMat, cucumberOuterMat, cucumberSliceMat, lettuceMat, chickenMat, pattyMat, sausageMat, baconMat,
    pickleOuterMat, pickleSliceMat, eggWhiteMat, eggYolkMat, chilliMat, hotSauceMat, truffleMat,
    rottenMat, moldPurpleMat, garbageMat, dirtyMat, bootMat, contactShadowMat, pedestalGlowMat,
    specialPedestalGlowMat, badPedestalGlowMat,
    boostPadTex,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
