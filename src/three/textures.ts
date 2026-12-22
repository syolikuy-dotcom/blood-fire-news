import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const _terrainCache = new Map<string, THREE.CanvasTexture>();

export function createTerrainTexture(theme: 'pulau-api' | 'lembah-merah' | 'factory' | 'iron-cage', repeat = 18): THREE.CanvasTexture {
  const key = `${theme}:${repeat}`;
  const cached = _terrainCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  if (theme === 'pulau-api') {
    ctx.fillStyle = '#3f5a33';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 850; i++) {
      const tone = Math.random();
      ctx.fillStyle = tone < 0.4 ? 'rgba(82, 114, 58, 0.36)' : tone < 0.78 ? 'rgba(46, 68, 36, 0.38)' : 'rgba(130, 120, 82, 0.24)';
      const s = 2 + Math.random() * 6;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, s, s);
    }
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = 'rgba(116, 98, 66, 0.22)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 12, 3 + Math.random() * 6);
    }
  } else if (theme === 'lembah-merah') {
    ctx.fillStyle = '#6c3e32';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 850; i++) {
      const tone = Math.random();
      ctx.fillStyle = tone < 0.45 ? 'rgba(138, 72, 54, 0.34)' : tone < 0.8 ? 'rgba(80, 42, 34, 0.38)' : 'rgba(168, 112, 74, 0.24)';
      const s = 2 + Math.random() * 6;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, s, s);
    }
    ctx.strokeStyle = 'rgba(54, 24, 20, 0.24)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 24);
      ctx.stroke();
    }
  } else if (theme === 'iron-cage') {
    ctx.fillStyle = '#202630';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.8)';
    ctx.lineWidth = 3;
    for (let p = 0; p <= 256; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(224, 32, 42, 0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.fillStyle = 'rgba(245, 196, 0, 0.18)';
    for (let x = 0; x < 256; x += 24) {
      ctx.fillRect(x, 125, 10, 5);
    }
  } else {
    ctx.fillStyle = '#333840';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    ctx.strokeStyle = 'rgba(18, 20, 26, 0.65)';
    ctx.lineWidth = 3;
    for (let p = 0; p <= 256; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(245, 196, 0, 0.16)';
    for (let x = 0; x < 256; x += 24) {
      ctx.fillRect(x, 124, 10, 6);
    }
  }
  const tex = configureTexture(c, repeat, repeat, true);
  _terrainCache.set(key, tex);
  return tex;
}

let _lobbyFloorCache: THREE.CanvasTexture | null = null;
export function createLobbyFloorTexture(): THREE.CanvasTexture {
  if (_lobbyFloorCache) return _lobbyFloorCache;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#151a22';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(120, 145, 175, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  _lobbyFloorCache = configureTexture(c, 8, 8, true);
  return _lobbyFloorCache;
}

export function createCrateTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b6236';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,220,170,0.05)';
    ctx.fillRect(0, y, 256, 30);
    ctx.strokeStyle = 'rgba(38,22,8,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, y, 256, 32);
  }
  // diagonal brace & border
  ctx.strokeStyle = '#5c3c1c';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(242, 242);
  ctx.stroke();
  // rivets
  ctx.fillStyle = '#2c2218';
  [20, 236].forEach((rx) => [20, 236].forEach((ry) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }));
  return configureTexture(c, 1, 1, true);
}

export function createConcreteTexture(tint = '#6d727a'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 256, 128);
  ctx.strokeRect(0, 128, 256, 128);
  return configureTexture(c, 2, 2, true);
}

export function createContainerTexture(baseColor: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 5, 0, 4, 256);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = 'bold 28px Arial';
  ctx.fillText('SP-01', 26, 62);
  return configureTexture(c, 1, 1, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientTexture(top: string, mid: string, bottom: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(4, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top);
  g.addColorStop(0.56, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false; // Masked renderer != software GPU; never cap to 10 FPS!
    const gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe/i.test(gpu);
  } catch {
    return false;
  }
}

export function afterDraw(_renderer: THREE.WebGLRenderer, cb: () => void): number {
  return window.requestAnimationFrame(cb);
}
