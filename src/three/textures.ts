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

  const [c, ctx] = makeCanvas(512, 512);
  if (theme === 'pulau-api') {
    // Lush, vibrant tropical island meadow grass with sunlit clover & wildflowers
    ctx.fillStyle = '#40a842';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1600; i++) {
      const tone = Math.random();
      ctx.fillStyle =
        tone < 0.34
          ? 'rgba(104, 212, 76, 0.36)'
          : tone < 0.68
            ? 'rgba(42, 138, 52, 0.34)'
            : tone < 0.88
              ? 'rgba(162, 228, 88, 0.28)'
              : 'rgba(224, 198, 120, 0.2)';
      const w = 5 + Math.random() * 18;
      const h = 4 + Math.random() * 14;
      ctx.beginPath();
      ctx.ellipse(Math.random() * 512, Math.random() * 512, w, h, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle sunlit cobblestone pebble scatter
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = 'rgba(210, 200, 178, 0.32)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 6, 3 + Math.random() * 4, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp layered grass blades
    ctx.lineWidth = 2;
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(190, 244, 108, 0.5)' : i % 3 === 1 ? 'rgba(34, 104, 42, 0.4)' : 'rgba(92, 192, 74, 0.42)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 9, y - 8 - Math.random() * 9);
      ctx.stroke();
    }
    // Colorful wildflower petals (yellow daisies, pink blossoms, white florets)
    for (let i = 0; i < 72; i++) {
      const fx = Math.random() * 512;
      const fy = Math.random() * 512;
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(255, 232, 84, 0.78)'
          : i % 4 === 1
            ? 'rgba(255, 255, 255, 0.68)'
            : i % 4 === 2
              ? 'rgba(255, 148, 178, 0.65)'
              : 'rgba(255, 180, 92, 0.62)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'lembah-merah') {
    // Rich sunlit terracotta, turquoise oasis flecks & golden ochre canyon sand
    ctx.fillStyle = '#d47440';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1200; i++) {
      const tone = Math.random();
      ctx.fillStyle =
        tone < 0.38
          ? 'rgba(246, 162, 92, 0.35)'
          : tone < 0.74
            ? 'rgba(176, 76, 44, 0.34)'
            : 'rgba(252, 212, 134, 0.28)';
      const r = 8 + Math.random() * 26;
      ctx.beginPath();
      ctx.ellipse(Math.random() * 512, Math.random() * 512, r, r * 0.42, 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wind-swept sand ripple bands
    ctx.strokeStyle = 'rgba(255, 226, 166, 0.28)';
    ctx.lineWidth = 3;
    for (let y = 16; y < 512; y += 36) {
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 20) {
        const wy = y + Math.sin(x * 0.028 + y * 0.08) * 6;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    // Sun-baked pebbles & cracked dry shale speckles
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(128, 52, 32, 0.35)' : 'rgba(248, 218, 174, 0.32)';
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'iron-cage') {
    // Vivid electric cyber-arena court floor with glowing neon hex grid
    ctx.fillStyle = '#1b2452';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle diagonal carbon weave sheen
    ctx.fillStyle = 'rgba(120, 180, 255, 0.05)';
    for (let y = 0; y < 512; y += 16) {
      for (let x = (y % 32) / 2; x < 512; x += 16) {
        ctx.fillRect(x, y, 8, 8);
      }
    }
    // Panel borders
    ctx.strokeStyle = 'rgba(8, 12, 36, 0.78)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 506);
    ctx.strokeRect(3, 256, 506, 252);
    ctx.strokeRect(256, 3, 252, 506);
    // Glowing cyan + magenta + gold energy inlays
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.56)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 484, 484);
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.42)';
    ctx.beginPath();
    ctx.arc(256, 256, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.48)';
    for (let x = 28; x < 484; x += 44) {
      ctx.fillRect(x, 250, 22, 12);
    }
    ctx.fillStyle = 'rgba(34, 211, 238, 0.4)';
    [
      [34, 34],
      [464, 34],
      [34, 464],
      [464, 464],
    ].forEach(([cx, cy]) => {
      ctx.fillRect(cx - 8, cy - 8, 16, 16);
    });
  } else {
    // Bright crisp daylight industrial concrete yard with painted safety markings
    ctx.fillStyle = '#758394';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = Math.random() > 0.48 ? 'rgba(255,255,255,0.07)' : 'rgba(30,38,52,0.08)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 6, 6);
    }
    ctx.strokeStyle = 'rgba(36, 44, 56, 0.48)';
    ctx.lineWidth = 4;
    for (let p = 0; p <= 512; p += 128) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
    // Bright safety yellow lane dashes & blue zone corner ticks
    ctx.fillStyle = 'rgba(250, 204, 21, 0.62)';
    for (let x = 0; x < 512; x += 48) {
      ctx.fillRect(x + 6, 248, 28, 14);
    }
    ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.fillRect(16, 16, 86, 10);
    ctx.fillRect(410, 486, 86, 10);
  }

  const tex = configureTexture(c, repeat, repeat, true);
  _terrainCache.set(key, tex);
  return tex;
}

export function createLobbyFloorTexture(): THREE.CanvasTexture {
  const key = 'lobby-floor';
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 512);
  // Sleek reflective slate-indigo sky-deck tiles with electric trim
  ctx.fillStyle = '#1b2848';
  ctx.fillRect(0, 0, 512, 512);

  for (let gy = 0; gy < 512; gy += 128) {
    for (let gx = 0; gx < 512; gx += 128) {
      const grad = ctx.createRadialGradient(gx + 64, gy + 64, 8, gx + 64, gy + 64, 86);
      grad.addColorStop(0, 'rgba(99, 180, 255, 0.18)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.02)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx, gy, 128, 128);

      // Subtle inner chamfer detail
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx + 14, gy + 14, 100, 100);
    }
  }

  // Crisp glowing geometric tile grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  // Fine corner gold accents
  ctx.fillStyle = 'rgba(251, 191, 36, 0.6)';
  for (let gy = 0; gy <= 512; gy += 128) {
    for (let gx = 0; gx <= 512; gx += 128) {
      ctx.fillRect(gx - 5, gy - 5, 10, 10);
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

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#cf9142';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? 'rgba(255,238,195,0.12)' : 'rgba(90,50,15,0.12)';
    ctx.fillRect(0, y, 512, 60);
    ctx.strokeStyle = 'rgba(72,38,14,0.52)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, y, 512, 64);
  }
  // Reinforced dark-steel frame & amber X brace
  ctx.strokeStyle = '#6c421c';
  ctx.lineWidth = 36;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.beginPath();
  ctx.moveTo(32, 32);
  ctx.lineTo(480, 480);
  ctx.moveTo(480, 32);
  ctx.lineTo(32, 480);
  ctx.stroke();

  // Metallic corner brackets + rivets
  ctx.fillStyle = '#334155';
  const corners = [
    [0, 0],
    [448, 0],
    [0, 448],
    [448, 448],
  ];
  corners.forEach(([x, y]) => {
    ctx.fillRect(x, y, 64, 64);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(x + 32, y + 32, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
  });
  // Crisp tactical supply stencil
  ctx.fillStyle = '#facc15';
  ctx.fillRect(168, 224, 176, 62);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUPPLY', 256, 267);

  const tex = configureTexture(c, 1, 1, true);
  _miscTexCache.set(key, tex);
  return tex;
}

export function createConcreteTexture(tint = '#d8dee6'): THREE.CanvasTexture {
  const key = `concrete:${tint}`;
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 512, 512);
  // Soft sunlit plaster noise
  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.09)' : 'rgba(60,72,92,0.05)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 7, 7);
  }
  // Clean architectural panel seams
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 512, 256);
  ctx.strokeRect(0, 256, 512, 256);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();

  // Warm painted trim stripe near base & subtle molding
  ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
  ctx.fillRect(0, 444, 512, 68);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.fillRect(0, 434, 512, 10);

  const tex = configureTexture(c, 2, 1.5, true);
  _miscTexCache.set(key, tex);
  return tex;
}

export function createRoofTileTexture(baseColor = '#c84b31'): THREE.CanvasTexture {
  const key = `roof:${baseColor}`;
  const cached = _miscTexCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 512; row += 48) {
    for (let col = row % 96 === 0 ? 0 : -24; col < 512; col += 48) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,228,186,0.16)' : 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.roundRect(col + 2, row + 2, 44, 44, [6, 6, 18, 18]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,18,12,0.32)';
      ctx.lineWidth = 3;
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

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);
  // Crisp corrugated ribs
  for (let x = 0; x < 512; x += 28) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 9, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 9, 0, 7, 512);
  }
  // Bold dark-steel frame
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, 486, 486);
  // Bright racing stripe & yellow hazard chevron band
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(28, 372, 456, 36);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.94)';
  ctx.fillRect(28, 408, 456, 22);
  // Bold crisp container stencil
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('BF-07', 52, 134);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('SOLARA LOGISTICS', 56, 178);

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

export function afterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  shouldCancel?: () => boolean,
): number {
  const gl = renderer.getContext() as WebGL2RenderingContext | null;
  if (!gl || typeof gl.fenceSync !== 'function') {
    return window.setTimeout(() => {
      if (!shouldCancel?.()) cb();
    }, 80);
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) {
    return window.setTimeout(() => {
      if (!shouldCancel?.()) cb();
    }, 80);
  }
  gl.flush();
  let timer = 0;
  const poll = () => {
    if (shouldCancel?.()) {
      gl.deleteSync(sync);
      return;
    }
    const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      timer = window.setTimeout(poll, 5);
    } else {
      gl.deleteSync(sync);
      timer = window.setTimeout(() => {
        if (!shouldCancel?.()) cb();
      }, 80);
    }
  };
  timer = window.setTimeout(poll, 5);
  return timer;
}
