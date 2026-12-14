import * as THREE from 'three';

/**
 * Procedural Canvas Texture Generators
 * ---------------------------------------------------------------------------
 * Generates crisp, zero-network vector UI and surface textures for 3D screens,
 * QR slabs, and brushed-metal accents.
 */

function createCanvasTexture(width, height, drawFn, { srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createShieldGridTexture() {
  return createCanvasTexture(1024, 1024, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    // Deep midnight-navy smoked glass substrate
    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, w * 0.52);
    bgGrad.addColorStop(0, '#0c274d');
    bgGrad.addColorStop(0.55, '#07152c');
    bgGrad.addColorStop(1, '#040a17');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Fine precision micro-grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1.5;
    const step = 32;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Precision glowing PCB circuit traces radiating from the central shield core
    const traces = [
      [[0, -70], [0, -195], [-42, -238], [-42, -330]],
      [[0, -70], [0, -180], [48, -228], [48, -320]],
      [[75, -40], [160, -40], [205, -85], [205, -185]],
      [[-75, -40], [-160, -40], [-205, -85], [-205, -185]],
      [[82, 20], [185, 20], [235, 70], [235, 165]],
      [[-82, 20], [-185, 20], [-235, 70], [-235, 165]],
      [[55, 85], [115, 145], [115, 245], [72, 290]],
      [[-55, 85], [-115, 145], [-115, 245], [-72, 290]],
      [[0, 95], [0, 265], [0, 350]],
      [[42, -110], [108, -176], [108, -260]],
      [[-42, -110], [-108, -176], [-108, -260]],
      [[90, -10], [140, -10], [175, 25], [260, 25]],
      [[-90, -10], [-140, -10], [-175, 25], [-260, 25]],
    ];

    // Outer subtle glow pass
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    traces.forEach((pts) => {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(cx + px, cy + py);
        else ctx.lineTo(cx + px, cy + py);
      });
      ctx.stroke();

      // Crisp bright circuit core
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(cx + px, cy + py);
        else ctx.lineTo(cx + px, cy + py);
      });
      ctx.stroke();

      // Terminal solder pads
      const [ex, ey] = pts[pts.length - 1];
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(cx + ex, cy + ey, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx + ex, cy + ey, 10, 0, Math.PI * 2);
      ctx.stroke();
    });
  });
}

export function createFloorCircuitTexture() {
  return createCanvasTexture(1024, 1024, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    // Subtle radial cyan circuit streaks across platform floor
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const innerR = 135;
      const outerR = i % 2 === 0 ? 450 : 340;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(34, 211, 238, 0.45)' : 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      ctx.stroke();

      if (i % 2 === 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Concentric calibration rings
    [160, 235, 315, 415].forEach((r, idx) => {
      ctx.strokeStyle = idx % 2 === 0 ? 'rgba(34, 211, 238, 0.34)' : 'rgba(20, 184, 166, 0.22)';
      ctx.lineWidth = idx === 0 ? 2.5 : 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
  });
}

export function createPhishingScreenTexture() {
  return createCanvasTexture(768, 480, (ctx, w, h) => {
    // Browser window backdrop
    ctx.fillStyle = '#091120';
    ctx.fillRect(0, 0, w, h);

    // Top browser chrome bar
    ctx.fillStyle = '#111c33';
    ctx.fillRect(0, 0, w, 56);

    // Window dots
    ['#f43f5e', '#f59e0b', '#10b981'].forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(28 + idx * 24, 28, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    // Suspicious URL bar
    ctx.fillStyle = '#070d19';
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(110, 13, w - 140, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fda4af';
    ctx.font = '600 16px monospace';
    ctx.fillText('!  http://secure-bank-verify-login.com', 128, 33);

    // Alert card inside laptop screen
    ctx.fillStyle = '#131d31';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(72, 92, w - 144, 326, 18);
    ctx.fill();
    ctx.stroke();

    // Warning triangle icon
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(w / 2, 128);
    ctx.lineTo(w / 2 - 28, 178);
    ctx.lineTo(w / 2 + 28, 178);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', w / 2, 170);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText('URGENT: Account Will Be Blocked', w / 2, 224);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillText('Verify your identity within 24 hours to prevent lock.', w / 2, 260);

    // Deceptive CTA button
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 125, 296, 250, 54, 12);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('VERIFY ACCOUNT NOW', w / 2, 330);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 14px monospace';
    ctx.fillText('WARNING SIGN: Artificial urgency + lookalike domain', w / 2, 388);
  });
}

export function createFakePortalTexture() {
  return createCanvasTexture(512, 384, (ctx, w, h) => {
    ctx.fillStyle = '#0e1628';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.7)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.fillStyle = '#fb7185';
    ctx.font = '700 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('COUNTERFEIT LOGIN', w / 2, 64);

    // Input fields
    for (let i = 0; i < 2; i++) {
      const y = 104 + i * 74;
      ctx.fillStyle = '#080e1a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(56, y, w - 112, 48, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.font = '500 16px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(i === 0 ? 'Account ID / Phone' : 'Password / OTP', 74, y + 30);
    }

    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.beginPath();
    ctx.roundRect(56, 266, w - 112, 62, 10);
    ctx.fill();

    ctx.fillStyle = '#fda4af';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Captures credentials in real time', w / 2, 303);
  });
}

export function createUpiPhoneTexture() {
  return createCanvasTexture(512, 920, (ctx, w, h) => {
    // Sleek dark UPI app interface
    ctx.fillStyle = '#07111f';
    ctx.fillRect(0, 0, w, h);

    // Header
    ctx.fillStyle = '#0d1b30';
    ctx.fillRect(0, 0, w, 120);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '700 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UPI PAY CHECK', w / 2, 68);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillText('Verify Direction Before PIN', w / 2, 98);

    // Receive panel (Safe)
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(36, 160, w - 72, 230, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('RECEIVING MONEY', w / 2, 212);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 42px system-ui, sans-serif';
    ctx.fillText('+ ₹2,500', w / 2, 274);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('NO UPI PIN REQUIRED', w / 2, 332);

    // Send / Collect warning panel
    ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(36, 428, w - 72, 270, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fb923c';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('COLLECT / QR SCAN', w / 2, 480);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 40px system-ui, sans-serif';
    ctx.fillText('- ₹2,500', w / 2, 540);
    ctx.fillStyle = '#fed7aa';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('ENTERING PIN SENDS MONEY', w / 2, 594);

    // Mock action button
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(76, 622, w - 152, 50, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('DECLINE UNKNOWN REQUEST', w / 2, 654);

    // Footer tip
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 18px monospace';
    ctx.fillText('NEVER SHARE PIN OR OTP', w / 2, 790);
  });
}

export function createQrMatrixTexture() {
  return createCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#091426';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    const grid = 15;
    const pad = 56;
    const cell = (w - pad * 2) / grid;

    const drawFinder = (gx, gy) => {
      const x = pad + gx * cell;
      const y = pad + gy * cell;
      const size = cell * 4;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#091426';
      ctx.fillRect(x + cell * 0.65, y + cell * 0.65, size - cell * 1.3, size - cell * 1.3);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(x + cell * 1.3, y + cell * 1.3, size - cell * 2.6, size - cell * 2.6);
    };

    drawFinder(0, 0);
    drawFinder(grid - 4, 0);
    drawFinder(0, grid - 4);

    // Deterministic pattern for inner modules
    ctx.fillStyle = '#e0f2fe';
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const inFinder =
          (r < 5 && c < 5) || (r < 5 && c >= grid - 5) || (r >= grid - 5 && c < 5);
        if (inFinder) continue;
        if ((r * 7 + c * 13 + r * c) % 3 === 0) {
          ctx.fillRect(pad + c * cell + 2, pad + r * cell + 2, cell - 4, cell - 4);
        }
      }
    }
  });
}
