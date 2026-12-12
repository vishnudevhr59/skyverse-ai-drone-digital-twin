import * as THREE from 'three';

export function createGroundGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, 0, size, size);

  // Subtle surface grain
  ctx.fillStyle = 'rgba(30, 48, 82, 0.22)';
  for (let i = 0; i < 64; i++) {
    ctx.fillRect((i * 73) % size, (i * 137) % size, 3, 3);
  }

  // Minor grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  const minor = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * minor;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major perimeter lines
  ctx.strokeStyle = 'rgba(6, 182, 212, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHelipadTexture(code: string, isPrimary: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141e33';
  ctx.fillRect(0, 0, size, size);

  // Outer safety ring
  ctx.strokeStyle = isPrimary ? '#06b6d4' : '#38bdf8';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 215, 0, Math.PI * 2);
  ctx.stroke();

  // Dashed inner calibration ring
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Large H mark
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(175, 148, 36, 216);
  ctx.fillRect(301, 148, 36, 216);
  ctx.fillRect(175, 238, 162, 36);

  // Zone code label
  ctx.fillStyle = '#06b6d4';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(code, size / 2, 422);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182338';
  ctx.fillRect(0, 0, 256, 512);

  // Architectural concrete mullion bands
  ctx.fillStyle = '#1e2c45';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 256, 8);
  }

  // Lit & unlit window bays
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 8; col++) {
      const seed = (row * 13 + col * 29) % 17;
      if (seed < 5) {
        ctx.fillStyle = '#38bdf8';
      } else if (seed < 8) {
        ctx.fillStyle = '#fde68a';
      } else {
        ctx.fillStyle = '#0f172a';
      }
      ctx.fillRect(col * 32 + 6, row * 32 + 12, 20, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b2436';
  ctx.fillRect(0, 0, 256, 256);

  // Side curb markings
  ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.fillRect(10, 0, 4, 256);
  ctx.fillRect(242, 0, 4, 256);

  // Dashed center line
  ctx.fillStyle = 'rgba(245, 158, 11, 0.78)';
  ctx.fillRect(125, 24, 6, 84);
  ctx.fillRect(125, 148, 6, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
