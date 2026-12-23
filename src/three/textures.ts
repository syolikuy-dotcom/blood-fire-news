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
const _miscTexCache = new Map<string, THREE.CanvasTexture>();

export function createTerrainTexture(
  theme: 'pulau-api' | 'lembah-merah' | 'factory' | 'iron-cage',
  repeat = 18,
): THREE.CanvasTexture {
  const key = `${theme}:${repeat}`;
  const cached = _terrainCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  if (theme === 'pulau-api') {
    // Lush, vibrant tropical island meadow grass
    ctx.fillStyle = '#47a144';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const tone = Math.random();
      ctx.fillStyle =
        tone < 0.38
          ? 'rgba(104, 198, 72, 0.38)'
          : tone < 0.72
            ? 'rgba(54, 134, 58, 0.36)'
            : tone < 0.92
              ? 'rgba(148, 212, 86, 0.28)'
              : 'rgba(218, 192, 118, 0.22)';
      const w = 3 + Math.random() * 10;
      const h = 3 + Math.random() * 8;
      ctx.beginPath();
      ctx.ellipse(Math.random() * 256, Math.random() * 256, w, h, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp grass blade strokes & tiny sunlit wildflowers
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(162, 224, 96, 0.45)' : 'rgba(38, 102, 46, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 5, y - 5 - Math.random() * 5);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 240, 120, 0.6)' : i % 3 === 1 ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 168, 122, 0.45)';
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'lembah-merah') {
    // Rich sunlit terracotta & golden ochre canyon sand
    ctx.fillStyle = '#c86f42';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 520; i++) {
      const tone = Math.random();
      ctx.fillStyle =
        tone < 0.42
          ? 'rgba(232, 146, 86, 0.34)'
          : tone < 0.78
            ? 'rgba(168, 78, 48, 0.34)'
            : 'rgba(248, 196, 120, 0.25)';
      const r = 4 + Math.random() * 14;
      ctx.beginPath();
      ctx.ellipse(Math.random() * 256, Math.random() * 256, r, r * 0.45, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wind-swept sand ripple bands
    ctx.strokeStyle = 'rgba(255, 214, 152, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 12; y < 256; y += 28) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const wy = y + Math.sin(x * 0.05 + y * 0.1) * 4;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  } else if (theme === 'iron-cage') {
    // Vivid electric cyber-arena court floor
    ctx.fillStyle = '#1b2042';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle diagonal carbon weave sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let y = 0; y < 256; y += 16) {
      for (let x = (y % 32) / 2; x < 256; x += 16) {
        ctx.fillRect(x, y, 8, 8);
      }
    }
    // Panel borders
    ctx.strokeStyle = 'rgba(8, 12, 32, 0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.strokeRect(2, 128, 252, 126);
    // Glowing cyan energy inlays
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
    for (let x = 16; x < 248; x += 28) {
      ctx.fillRect(x, 124, 12, 8);
    }
  } else {
    // Bright crisp daylight industrial concrete yard
    ctx.fillStyle = '#6f7b8a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = Math.random() > 0.48 ? 'rgba(255,255,255,0.065)' : 'rgba(30,38,50,0.075)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
    }
    ctx.strokeStyle = 'rgba(42, 48, 58, 0.45)';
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
    // Bright safety yellow lane dashes
    ctx.fillStyle = 'rgba(250, 204, 21, 0.52)';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x + 4, 123, 18, 9);
    }
  }

  const tex = configureTexture(c, repeat, repeat, true);
  _terrainCache.set(key, tex);
  return tex;
}

export function createLobbyFloorTexture(): THREE.CanvasTexture {
  const key = 'lobby-floor';
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  // Sleek reflective slate-indigo sky-deck tiles
  ctx.fillStyle = '#1b2640';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle radial glow per tile
  for (let gy = 0; gy < 256; gy += 64) {
    for (let gx = 0; gx < 256; gx += 64) {
      const grad = ctx.createRadialGradient(gx + 32, gy + 32, 4, gx + 32, gy + 32, 42);
      grad.addColorStop(0, 'rgba(99, 165, 255, 0.14)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.02)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx, gy, 64, 64);
    }
  }

  // Crisp glowing geometric tile grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  // Fine corner gold accents
  ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
  for (let gy = 0; gy <= 256; gy += 64) {
    for (let gx = 0; gx <= 256; gx += 64) {
      ctx.fillRect(gx - 3, gy - 3, 6, 6);
    }
  }

  const tex = configureTexture(c, 8, 8, true);
  _miscTexCache.set(key, tex);
  return tex;
}

export function createCrateTexture(): THREE.CanvasTexture {
  const key = 'crate';
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c88c42';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(255,235,190,0.1)' : 'rgba(90,50,15,0.1)';
    ctx.fillRect(0, y, 256, 30);
    ctx.strokeStyle = 'rgba(72,38,14,0.52)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(0, y, 256, 32);
  }
  // Reinforced dark-steel frame & amber X brace
  ctx.strokeStyle = '#6c421c';
  ctx.lineWidth = 20;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(238, 238);
  ctx.moveTo(238, 18);
  ctx.lineTo(18, 238);
  ctx.stroke();

  // Metallic corner brackets + rivets
  ctx.fillStyle = '#334155';
  const corners = [
    [0, 0],
    [224, 0],
    [0, 224],
    [224, 224],
  ];
  corners.forEach(([x, y]) => {
    ctx.fillRect(x, y, 32, 32);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(x + 16, y + 16, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
  });
  // Crisp tactical supply stripe
  ctx.fillStyle = '#facc15';
  ctx.fillRect(92, 114, 72, 28);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUPPLY', 128, 134);

  const tex = configureTexture(c, 1, 1, true);
  _miscTexCache.set(key, tex);
  return tex;
}

export function createConcreteTexture(tint = '#d8dee6'): THREE.CanvasTexture {
  const key = `concrete:${tint}`;
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 256);
  // Soft sunlit plaster noise
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.09)' : 'rgba(60,72,92,0.05)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 5, 5);
  }
  // Clean architectural panel lines
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 256, 128);
  ctx.strokeRect(0, 128, 256, 128);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  // Warm painted trim stripe near base
  ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
  ctx.fillRect(0, 224, 256, 32);

  const tex = configureTexture(c, 2, 1.5, true);
  _miscTexCache.set(key, tex);
  return tex;
}

export function createRoofTileTexture(baseColor = '#c84b31'): THREE.CanvasTexture {
  const key = `roof:${baseColor}`;
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 256; row += 32) {
    for (let col = (row % 64 === 0 ? 0 : -16); col < 256; col += 32) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,220,180,0.12)' : 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.roundRect(col + 1, row + 1, 30, 30, [4, 4, 12, 12]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,18,12,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const tex = configureTexture(c, 3, 2, true);
  _miscTexCache.set(key, tex);
  return tex;
}

export function createContainerTexture(baseColor: string): THREE.CanvasTexture {
  const key = `container:${baseColor}`;
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  // Crisp corrugated ribs
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 5, 0, 4, 256);
  }
  // Bold dark-steel frame
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  // Bright racing stripe & hazard band
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(14, 186, 228, 18);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.9)';
  ctx.fillRect(14, 204, 228, 10);
  // Bold crisp container code
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('BF-07', 26, 68);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('SOLARA LOGISTICS', 28, 92);

  const tex = configureTexture(c, 1, 1, true);
  _miscTexCache.set(key, tex);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact-shadow';
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(8, 16, 28, 0.62)');
  g.addColorStop(0.55, 'rgba(8, 16, 28, 0.28)');
  g.addColorStop(1, 'rgba(8, 16, 28, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _miscTexCache.set(key, tex);
  return tex;
}

export function createSkyGradientTexture(top: string, mid: string, bottom: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(4, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top);
  g.addColorStop(0.52, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunGlowTexture(color = '#fff4c2'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, color);
  g.addColorStop(0.6, 'rgba(255, 200, 120, 0.28)');
  g.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Safely disposes meshes inside a subtree while preserving shared cached
 * geometries and materials marked with `userData.shared = true`.
 */
export function disposeSafe(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((mm) => {
          if (!mm.userData?.shared) mm.dispose();
        });
      } else if (!mesh.material.userData?.shared) {
        mesh.material.dispose();
      }
    }
  });
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe/i.test(gpu);
  } catch {
    return false;
  }
}

export function disposeCachedTextures(): void {
  _terrainCache.forEach((tex) => tex.dispose());
  _terrainCache.clear();
  _miscTexCache.forEach((tex) => tex.dispose());
  _miscTexCache.clear();
}

export function afterDraw(_renderer: THREE.WebGLRenderer, cb: () => void): number {
  return window.requestAnimationFrame(cb);
}
