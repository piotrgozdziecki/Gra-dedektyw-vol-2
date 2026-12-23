import * as THREE from 'three';

export interface PairedPbrMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function finalizeTexture(tex: THREE.CanvasTexture, isColor: boolean, maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = maxAniso;
  return tex;
}

// Paired oiled walnut wood grain albedo + grayscale bump heightmap
export function createWalnutWoodMaps(maxAniso: number): PairedPbrMaps {
  const cColor = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cColor.width = cBump.width = 512;
  cColor.height = cBump.height = 512;
  const ctx = cColor.getContext('2d');
  const bCtx = cBump.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#382316';
    ctx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = '#7e7e7e';
    bCtx.fillRect(0, 0, 512, 512);

    // Fine plank seams
    for (let p = 1; p < 4; p += 1) {
      const y = p * 128;
      ctx.fillStyle = 'rgba(10, 5, 2, 0.52)';
      ctx.fillRect(0, y, 512, 2);
      bCtx.fillStyle = '#202020';
      bCtx.fillRect(0, y, 512, 2);
    }

    // Layered wood fibers
    for (let i = 0; i < 320; i += 1) {
      const y = (i / 320) * 512;
      const a = 0.06 + Math.random() * 0.14;
      const h = 1 + Math.random() * 2.8;
      ctx.fillStyle = i % 2 === 0 ? `rgba(18,9,4,${a})` : `rgba(102,64,38,${a * 0.65})`;
      ctx.fillRect(0, y, 512, h);
      const bVal = i % 2 === 0 ? Math.floor(90 + Math.random() * 30) : Math.floor(135 + Math.random() * 45);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(0, y, 512, h);
    }

    // Flowing organic grain rings
    for (let k = 0; k < 34; k += 1) {
      const by = Math.random() * 512;
      const c1 = by + (Math.random() - 0.5) * 20;
      const c2 = by + (Math.random() - 0.5) * 20;
      ctx.strokeStyle = `rgba(16,8,3,${0.12 + Math.random() * 0.16})`;
      ctx.lineWidth = 1 + Math.random() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.bezierCurveTo(170, c1, 340, c2, 512, by);
      ctx.stroke();

      bCtx.strokeStyle = 'rgba(42,42,42,0.5)';
      bCtx.lineWidth = ctx.lineWidth;
      bCtx.beginPath();
      bCtx.moveTo(0, by);
      bCtx.bezierCurveTo(170, c1, 340, c2, 512, by);
      bCtx.stroke();
    }
  }

  return {
    map: finalizeTexture(new THREE.CanvasTexture(cColor), true, maxAniso, 2.2, 1.4),
    bumpMap: finalizeTexture(new THREE.CanvasTexture(cBump), false, maxAniso, 2.2, 1.4),
  };
}

// Paired stitched leather blotter albedo + grain bump
export function createLeatherBlotterMaps(maxAniso: number): PairedPbrMaps {
  const cColor = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cColor.width = cBump.width = 512;
  cColor.height = cBump.height = 320;
  const ctx = cColor.getContext('2d');
  const bCtx = cBump.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#14171a';
    ctx.fillRect(0, 0, 512, 320);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, 512, 320);

    for (let i = 0; i < 4200; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 320;
      const a = 0.03 + Math.random() * 0.05;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${a * 0.45})` : `rgba(0,0,0,${a * 1.4})`;
      ctx.fillRect(x, y, 1.5, 1.5);
      bCtx.fillStyle = i % 2 === 0 ? '#969696' : '#555555';
      bCtx.fillRect(x, y, 1.6, 1.6);
    }

    const grad = ctx.createRadialGradient(256, 160, 40, 256, 160, 290);
    grad.addColorStop(0, 'rgba(255,214,158,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);

    // Double brass border inlay + saddle stitch
    ctx.strokeStyle = 'rgba(212,168,75,0.48)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 488, 296);
    ctx.strokeStyle = 'rgba(212,168,75,0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(20, 20, 472, 280);
    ctx.setLineDash([]);

    bCtx.strokeStyle = '#d4d4d4';
    bCtx.lineWidth = 2;
    bCtx.setLineDash([7, 5]);
    bCtx.strokeRect(20, 20, 472, 280);
    bCtx.setLineDash([]);
  }

  return {
    map: finalizeTexture(new THREE.CanvasTexture(cColor), true, maxAniso),
    bumpMap: finalizeTexture(new THREE.CanvasTexture(cBump), false, maxAniso),
  };
}

// Paired cork evidence board texture
export function createCorkMaps(maxAniso: number): PairedPbrMaps {
  const cColor = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cColor.width = cBump.width = 512;
  cColor.height = cBump.height = 256;
  const ctx = cColor.getContext('2d');
  const bCtx = cBump.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#382619';
    ctx.fillRect(0, 0, 512, 256);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 4800; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const r = 1 + Math.random() * 2.5;
      const s = Math.random();
      ctx.fillStyle =
        s > 0.65
          ? `rgba(122,82,48,${0.18 + Math.random() * 0.16})`
          : s > 0.25
            ? `rgba(68,44,26,${0.24 + Math.random() * 0.18})`
            : `rgba(20,12,7,${0.32 + Math.random() * 0.2})`;
      ctx.fillRect(x, y, r, r);
      const bv = s > 0.65 ? 168 : s > 0.25 ? 110 : 58;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, r, r);
    }
  }

  return {
    map: finalizeTexture(new THREE.CanvasTexture(cColor), true, maxAniso, 1.8, 1.2),
    bumpMap: finalizeTexture(new THREE.CanvasTexture(cBump), false, maxAniso, 1.8, 1.2),
  };
}

// Aged redacted dossier sheet
export function createDossierPaperTexture(maxAniso: number, stampHex = '#b91c1c'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#cfc2aa';
    ctx.fillRect(0, 0, 256, 320);

    // Subtle paper aging vignette
    const vg = ctx.createRadialGradient(128, 160, 40, 128, 160, 220);
    vg.addColorStop(0, 'rgba(255,250,235,0.2)');
    vg.addColorStop(1, 'rgba(65,45,25,0.26)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 256, 320);

    // Header bar
    ctx.fillStyle = '#1f1914';
    ctx.fillRect(24, 26, 134, 9);
    ctx.fillStyle = '#5a4d3f';
    ctx.fillRect(24, 41, 78, 3);

    // Typed & redacted lines
    for (let row = 0; row < 12; row += 1) {
      const y = 64 + row * 17;
      const redacted = row === 2 || row === 6 || row === 9;
      ctx.fillStyle = redacted ? 'rgba(18,14,12,0.88)' : 'rgba(42,35,28,0.48)';
      ctx.fillRect(24, y, 120 + ((row * 41) % 82), redacted ? 8 : 3);
    }

    // Crisp confidential stamp frame
    ctx.save();
    ctx.translate(166, 252);
    ctx.rotate(-0.18);
    ctx.strokeStyle = stampHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(-50, -16, 100, 32);
    ctx.fillStyle = stampHex;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAJNE', 0, 1);
    ctx.restore();
  }
  return finalizeTexture(new THREE.CanvasTexture(canvas), true, maxAniso);
}

// Soft radial contact-shadow disc
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.68)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Vintage brass alarm clock dial with Roman/numeric indices and brass chapter ring
export function createClockDialTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 128;
    const cy = 128;
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 122);
    grad.addColorStop(0, '#211c17');
    grad.addColorStop(0.82, '#14110e');
    grad.addColorStop(1, '#090807');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(218, 174, 92, 0.58)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 174, 92, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 60; i += 1) {
      const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const rInner = isHour ? 94 : 102;
      const rOuter = 110;
      ctx.strokeStyle = isHour ? '#e8d8b5' : 'rgba(218, 174, 92, 0.45)';
      ctx.lineWidth = isHour ? 3 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
      ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
      ctx.stroke();
    }

    ctx.fillStyle = '#f3e7cb';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('12', cx, 44);
    ctx.fillText('3', 212, cy + 1);
    ctx.fillText('6', cx, 212);
    ctx.fillText('9', 44, cy + 1);

    ctx.fillStyle = '#dcb357';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

// Backlit amber-ivory analog reel-to-reel VU meter dial
export function createVuMeterTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#f0d8a8');
    grad.addColorStop(1, '#c89e56');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#1c140c';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    // Meter arc
    const cx = 128;
    const cy = 116;
    const r = 84;
    ctx.strokeStyle = '#291c11';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 1.18, Math.PI * 1.66);
    ctx.stroke();

    // Red peak zone
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 1.66, Math.PI * 1.82);
    ctx.stroke();

    const labels = ['-20', '-10', '-5', '0', '+3'];
    labels.forEach((lbl, idx) => {
      const t = idx / (labels.length - 1);
      const ang = Math.PI * (1.2 + t * 0.6);
      const x = cx + Math.cos(ang) * (r - 16);
      const y = cy + Math.sin(ang) * (r - 16);
      ctx.fillStyle = idx >= 3 ? '#991b1b' : '#1f160e';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, x, y);
    });

    ctx.fillStyle = '#382717';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VU dB', cx, 98);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

