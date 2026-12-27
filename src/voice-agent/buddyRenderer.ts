/**
 * CyberShield 360 — Junior Mode 5-Buddy 3D Glossy/Jelly Cartoon Renderer
 *
 * Original animated HTML5 Canvas characters with real-time Web Audio lip-sync
 * mouth animation connected to Lisa's 24 kHz audio output energy (`outRms`),
 * natural blinking, curious head-tilt while listening, and joyful bouncing.
 *
 * Buddies:
 *  1. Fluffy Peach  — warm peach-gold furry buddy
 *  2. Aqua Drop     — glowing translucent sky-blue water-drop buddy
 *  3. Sunny Sponge  — bright glossy orange-gold cubic smiley buddy
 *  4. Berry Kitty   — translucent pink bow-wearing cute cat buddy
 *  5. Sparky Bot    — glossy cyan-blue friendly mini-robot buddy
 */

import type { LisaSessionState } from './liveSession';
import type { JuniorBuddyId } from './personaConfig';

export interface BuddyRenderInputs {
  buddyId: JuniorBuddyId;
  state: LisaSessionState;
  micRms: number;
  outRms: number;
}

export class LisaBuddyRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private phase = 0;
  private smoothMic = 0;
  private smoothOut = 0;
  private smoothTilt = 0;
  private nextBlinkAt = 0;
  private blinkProgress = 0;
  private reducedMotion = false;
  private width = 260;
  private height = 220;
  private dpr = 1;

  private inputs: BuddyRenderInputs = {
    buddyId: 'fluffy-peach',
    state: 'idle',
    micRms: 0,
    outRms: 0,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is required for LisaBuddyRenderer.');
    }
    this.ctx = ctx;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.nextBlinkAt = performance.now() + 1800;
    this.resize();
  }

  update(next: Partial<BuddyRenderInputs>): void {
    this.inputs = { ...this.inputs, ...next };
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || 260));
    const h = Math.max(120, Math.round(rect.height || 220));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start(): void {
    if (this.rafId !== null) return;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.draw(dt, now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private draw(dt: number, now: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const { state, buddyId } = this.inputs;

    const targetMic = state === 'listening' || state === 'speaking' ? this.inputs.micRms : 0;
    const targetOut = state === 'speaking' ? this.inputs.outRms : 0;
    this.smoothMic += (targetMic - this.smoothMic) * 0.28;
    this.smoothOut += (targetOut - this.smoothOut) * 0.36;

    const speed = this.reducedMotion ? 0.35 : state === 'speaking' ? 4.4 : state === 'listening' ? 2.4 : 1.5;
    this.phase += dt * speed;

    // Natural blink timer
    if (now >= this.nextBlinkAt) {
      this.blinkProgress += dt * 7.8;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.nextBlinkAt = now + 2400 + ((now * 13) % 2400);
      }
    }
    const eyeSquash = Math.max(0.08, 1 - Math.sin(this.blinkProgress) * 0.94);

    // Lip-sync mouth openness strictly driven by Lisa's output audio volume
    const lipOpen =
      state === 'speaking'
        ? Math.min(1, Math.max(0.06, this.smoothOut * 2.1 + Math.abs(Math.sin(this.phase * 3.1)) * 0.14))
        : 0;

    const floatY = this.reducedMotion ? 0 : Math.sin(this.phase) * 4.5;
    const bounceY =
      state === 'speaking' && !this.reducedMotion
        ? -Math.abs(Math.sin(this.phase * 1.9)) * (5 + this.smoothOut * 18)
        : 0;
    const targetTilt =
      state === 'listening'
        ? 0.085 + this.smoothMic * 0.06
        : state === 'thinking' || state === 'connecting'
          ? -0.075
          : state === 'speaking'
            ? Math.sin(this.phase * 1.4) * 0.05
            : 0;
    this.smoothTilt += (targetTilt - this.smoothTilt) * 0.12;

    const squashX =
      state === 'speaking' ? 1 + this.smoothOut * 0.08 : state === 'listening' ? 1 + this.smoothMic * 0.04 : 1;
    const squashY =
      state === 'speaking' ? 1 - this.smoothOut * 0.045 : 1 + Math.sin(this.phase) * 0.015;

    const cx = w * 0.5;
    const cy = h * 0.55 + floatY + bounceY;
    const r = Math.min(w, h) * 0.28;

    ctx.clearRect(0, 0, w, h);

    // Ground soft glow shadow matching buddy hue
    const shadowColor =
      buddyId === 'aqua-drop'
        ? 'rgba(56, 189, 248, 0.34)'
        : buddyId === 'sunny-sponge'
          ? 'rgba(251, 146, 60, 0.34)'
          : buddyId === 'berry-kitty'
            ? 'rgba(244, 114, 182, 0.36)'
            : buddyId === 'sparky-bot'
              ? 'rgba(34, 211, 238, 0.36)'
              : 'rgba(251, 113, 133, 0.32)';

    const sh = ctx.createRadialGradient(cx, h * 0.87, 4, cx, h * 0.87, r * 1.25);
    sh.addColorStop(0, shadowColor);
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.87, r * 1.05, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ambient halo behind character
    const halo = ctx.createRadialGradient(cx, cy - r * 0.08, r * 0.15, cx, cy, r * (1.85 + lipOpen * 0.35));
    halo.addColorStop(0, shadowColor);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1.85 + lipOpen * 0.35), 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.smoothTilt);
    ctx.scale(squashX, squashY);

    switch (buddyId) {
      case 'aqua-drop':
        this.drawAquaDrop(ctx, r, eyeSquash, lipOpen);
        break;
      case 'sunny-sponge':
        this.drawSunnySponge(ctx, r, eyeSquash, lipOpen);
        break;
      case 'berry-kitty':
        this.drawBerryKitty(ctx, r, eyeSquash, lipOpen);
        break;
      case 'sparky-bot':
        this.drawSparkyBot(ctx, r, eyeSquash, lipOpen);
        break;
      case 'fluffy-peach':
      default:
        this.drawFluffyPeach(ctx, r, eyeSquash, lipOpen);
        break;
    }

    ctx.restore();
  }

  private drawFluffyPeach(ctx: CanvasRenderingContext2D, r: number, eyeSquash: number, lipOpen: number): void {
    // Flame tufts
    const drawTuft = (x: number, y: number, sz: number, rot: number, c1: string, c2: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const g = ctx.createLinearGradient(0, -sz * 1.1, 0, sz * 0.5);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-sz * 0.55, sz * 0.45);
      ctx.quadraticCurveTo(-sz * 0.2, -sz * 0.6, 0, -sz * 1.05);
      ctx.quadraticCurveTo(sz * 0.22, -sz * 0.55, sz * 0.55, sz * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawTuft(-r * 0.52, -r * 0.58, r * 0.34, -0.55, '#ff7d8d', '#ffb184');
    drawTuft(r * 0.5, -r * 0.54, r * 0.28, 0.5, '#ff8d87', '#ffc38c');
    drawTuft(-r * 0.25, -r * 0.8, r * 0.38, -0.2, '#ff7788', '#ffa77a');
    drawTuft(r * 0.08, -r * 0.88, r * 0.44, 0.06 + Math.sin(this.phase * 1.3) * 0.04, '#ff6f85', '#ff9f70');

    const grad = ctx.createRadialGradient(r * 0.08, r * 0.1, r * 0.12, 0, -r * 0.15, r * 1.25);
    grad.addColorStop(0, '#fff3c8');
    grad.addColorStop(0.46, '#ffdf9e');
    grad.addColorStop(0.78, '#ff9d7e');
    grad.addColorStop(1, '#ff7684');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.02, r * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft outer fur bristles
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const top = Math.max(0, -Math.sin(a));
      const sway = Math.sin(this.phase * 1.6 + i * 0.6) * 0.03;
      const len = 0.09 + ((i * 7) % 5) * 0.015 + top * 0.05;
      ctx.strokeStyle = top > 0.45 ? '#ff8984' : '#ffdfa0';
      ctx.lineWidth = Math.max(2, r * 0.048);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a + sway) * r * 0.92, Math.sin(a + sway) * r * 0.86);
      ctx.lineTo(Math.cos(a + sway) * r * (0.92 + len), Math.sin(a + sway) * r * (0.86 + len));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    this.drawCheeks(ctx, r, 'rgba(255,112,135,0.42)', 0.42);
    this.drawGlossyEye(ctx, -r * 0.31, r * 0.06, r * 0.14, eyeSquash);
    this.drawGlossyEye(ctx, r * 0.33, r * 0.04, r * 0.135, eyeSquash);
    this.drawLipSyncMouth(ctx, 0, r * 0.22, r, lipOpen, '#3d211d', '#ff8c9b');
  }

  private drawAquaDrop(ctx: CanvasRenderingContext2D, r: number, eyeSquash: number, lipOpen: number): void {
    // Translucent water droplet with cute curled wave tip
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(r * 0.08, -r * 1.18);
    ctx.bezierCurveTo(r * 0.52, -r * 0.92, r * 0.22, -r * 0.55, r * 0.78, -r * 0.22);
    ctx.bezierCurveTo(r * 1.18, r * 0.06, r * 1.08, r * 0.78, r * 0.58, r * 0.92);
    ctx.quadraticCurveTo(0, r * 1.05, -r * 0.62, r * 0.9);
    ctx.bezierCurveTo(-r * 1.1, r * 0.72, -r * 1.12, r * 0.02, -r * 0.62, -r * 0.42);
    ctx.bezierCurveTo(-r * 0.22, -r * 0.72, r * 0.18, -r * 0.78, r * 0.08, -r * 1.18);
    ctx.closePath();

    const bodyGrad = ctx.createRadialGradient(-r * 0.22, -r * 0.35, r * 0.1, 0, r * 0.35, r * 1.35);
    bodyGrad.addColorStop(0, '#e6f9ff');
    bodyGrad.addColorStop(0.32, '#8be0ff');
    bodyGrad.addColorStop(0.68, '#629cff');
    bodyGrad.addColorStop(1, '#ffd4c7');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Specular jelly sheen highlights
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.28, r * 0.24, r * 0.11, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r * 0.32, -r * 0.18, r * 0.065, 0, Math.PI * 2);
    ctx.fill();

    // Tiny glossy floating droplets
    ctx.fillStyle = 'rgba(186,230,253,0.85)';
    ctx.beginPath();
    ctx.arc(-r * 0.72, r * 0.25, r * 0.075, 0, Math.PI * 2);
    ctx.arc(r * 0.68, r * 0.18, r * 0.06, 0, Math.PI * 2);
    ctx.fill();

    this.drawCheeks(ctx, r, 'rgba(255,142,158,0.52)', 0.44);
    this.drawGlossyEye(ctx, -r * 0.3, r * 0.08, r * 0.145, eyeSquash, '#2563eb');
    this.drawGlossyEye(ctx, r * 0.3, r * 0.08, r * 0.145, eyeSquash, '#2563eb');
    this.drawLipSyncMouth(ctx, 0, r * 0.26, r, lipOpen, '#1e3a5f', '#fb7185');
    ctx.restore();
  }

  private drawSunnySponge(ctx: CanvasRenderingContext2D, r: number, eyeSquash: number, lipOpen: number): void {
    const s = r * 0.92;
    ctx.save();
    // Translucent outer jelly cube rim
    this.drawRoundedRect(ctx, -s * 1.04, -s * 0.98, s * 2.08, s * 1.96, r * 0.32);
    ctx.fillStyle = 'rgba(255, 224, 178, 0.4)';
    ctx.fill();

    // Inner bright orange-gold glossy sponge cube
    this.drawRoundedRect(ctx, -s * 0.95, -s * 0.9, s * 1.9, s * 1.8, r * 0.26);
    const grad = ctx.createLinearGradient(0, -s, 0, s);
    grad.addColorStop(0, '#ff6d1f');
    grad.addColorStop(0.55, '#ffb444');
    grad.addColorStop(1, '#ffe49e');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Glossy dimple pores
    const pores = [
      [-0.64, -0.58, 0.13],
      [0.62, -0.52, 0.1],
      [-0.58, 0.48, 0.12],
      [0.58, 0.42, 0.14],
    ];
    for (const [px, py, pr] of pores) {
      ctx.fillStyle = 'rgba(217, 70, 0, 0.22)';
      ctx.beginPath();
      ctx.arc(px * s, py * s, pr * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Playful lashes
    ctx.strokeStyle = '#1f1612';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (const ex of [-r * 0.27, r * 0.27]) {
      for (const ang of [-0.4, 0, 0.4]) {
        ctx.beginPath();
        ctx.moveTo(ex + Math.sin(ang) * r * 0.15, -r * 0.36);
        ctx.lineTo(ex + Math.sin(ang) * r * 0.23, -r * 0.5);
        ctx.stroke();
      }
    }

    // Big sparkling white cartoon eyes with bright blue irises
    for (const ex of [-r * 0.26, r * 0.26]) {
      ctx.save();
      ctx.translate(ex, -r * 0.12);
      ctx.scale(1, eyeSquash);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.125, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.065, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.04, -r * 0.03, r * 0.035, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rosy freckled cheeks + cute button nose
    this.drawCheeks(ctx, r, 'rgba(255,115,40,0.55)', 0.5);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 0.11, r * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();

    // Happy mouth with signature twin teeth when smiling/talking
    this.drawLipSyncMouth(ctx, 0, r * 0.28, r, lipOpen, '#7c2d12', '#fb7185', true);
    ctx.restore();
  }

  private drawBerryKitty(ctx: CanvasRenderingContext2D, r: number, eyeSquash: number, lipOpen: number): void {
    // Translucent jelly cat ears
    const drawEar = (dir: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(dir * r * 0.22, -r * 0.72);
      ctx.quadraticCurveTo(dir * r * 0.85, -r * 1.15, dir * r * 0.82, -r * 0.32);
      ctx.closePath();
      const eg = ctx.createLinearGradient(0, -r, 0, -r * 0.2);
      eg.addColorStop(0, '#ff85b3');
      eg.addColorStop(1, '#ffd4e6');
      ctx.fillStyle = eg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    };
    drawEar(-1);
    drawEar(1);

    // Main translucent pink jelly head
    const grad = ctx.createRadialGradient(-r * 0.22, -r * 0.35, r * 0.12, 0, 0, r * 1.15);
    grad.addColorStop(0, '#fff0f6');
    grad.addColorStop(0.45, '#ff9ec4');
    grad.addColorStop(1, '#ffd6e8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.02, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Cute glossy pink bow on right ear
    ctx.save();
    ctx.translate(r * 0.45, -r * 0.62);
    ctx.rotate(0.28);
    ctx.fillStyle = '#ff5492';
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, 0, r * 0.2, r * 0.13, -0.2, 0, Math.PI * 2);
    ctx.ellipse(r * 0.2, 0, r * 0.2, r * 0.13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff85b3';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Whiskers
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      for (const dy of [-0.02, 0.1, 0.22]) {
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.66, r * dy);
        ctx.lineTo(dir * r * 0.96, r * (dy + (dy - 0.1) * 0.25));
        ctx.stroke();
      }
    }

    this.drawGlossyEye(ctx, -r * 0.34, r * 0.04, r * 0.115, eyeSquash);
    this.drawGlossyEye(ctx, r * 0.34, r * 0.04, r * 0.115, eyeSquash);

    // Golden jelly nose
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.14, r * 0.09, r * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawLipSyncMouth(ctx, 0, r * 0.3, r, lipOpen, '#831843', '#fb7185');
  }

  private drawSparkyBot(ctx: CanvasRenderingContext2D, r: number, eyeSquash: number, lipOpen: number): void {
    // Glowing antenna
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(0, -r * 1.16);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, -r * 1.2, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Translucent cyan side ear-pods
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(dir * r * 0.98, 0, r * 0.16, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Outer glossy blue robot helmet
    const shell = ctx.createRadialGradient(-r * 0.25, -r * 0.38, r * 0.15, 0, 0, r * 1.2);
    shell.addColorStop(0, '#7dd3fc');
    shell.addColorStop(0.55, '#0284c7');
    shell.addColorStop(1, '#075985');
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.96, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner white curved visor face
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 0.74, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Friendly red bell collar accent at bottom
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-r * 0.55, r * 0.72, r * 1.1, r * 0.14);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, r * 0.85, r * 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Expressive glowing eyes + coral button nose
    this.drawGlossyEye(ctx, -r * 0.26, -r * 0.05, r * 0.125, eyeSquash, '#0ea5e9');
    this.drawGlossyEye(ctx, r * 0.26, -r * 0.05, r * 0.125, eyeSquash, '#0ea5e9');
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(0, r * 0.11, r * 0.075, 0, Math.PI * 2);
    ctx.fill();

    this.drawLipSyncMouth(ctx, 0, r * 0.3, r, lipOpen, '#0c4a6e', '#38bdf8');
  }

  private drawCheeks(ctx: CanvasRenderingContext2D, r: number, color: string, offsetX: number): void {
    for (const dir of [-1, 1]) {
      const cg = ctx.createRadialGradient(dir * r * offsetX, r * 0.2, 2, dir * r * offsetX, r * 0.2, r * 0.22);
      cg.addColorStop(0, color);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(dir * r * offsetX, r * 0.2, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGlossyEye(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    squashY: number,
    irisTint?: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, squashY);

    const g = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, radius * 0.1, 0, 0, radius);
    g.addColorStop(0, irisTint ?? '#5b636b');
    g.addColorStop(0.45, '#1e242b');
    g.addColorStop(1, '#090b0f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    if (squashY > 0.35) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(-radius * 0.32, -radius * 0.28, radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(radius * 0.28, radius * 0.24, radius * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLipSyncMouth(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    lipOpen: number,
    strokeColor: string,
    tongueColor: string,
    showTeeth = false
  ): void {
    ctx.save();
    ctx.translate(x, y);

    if (lipOpen > 0.16) {
      const openH = r * (0.065 + lipOpen * 0.145);
      const openW = r * (0.14 + lipOpen * 0.06);
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, openW, openH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute tongue highlight inside open mouth
      ctx.fillStyle = tongueColor;
      ctx.beginPath();
      ctx.ellipse(0, openH * 0.36, openW * 0.62, openH * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      if (showTeeth) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-r * 0.08, -openH * 0.85, r * 0.065, r * 0.085);
        ctx.fillRect(r * 0.015, -openH * 0.85, r * 0.065, r * 0.085);
      }
    } else {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(2.6, r * 0.052);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -r * 0.04, r * 0.13, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();

      if (showTeeth) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-r * 0.072, r * 0.07, r * 0.062, r * 0.082);
        ctx.fillRect(r * 0.01, r * 0.07, r * 0.062, r * 0.082);
      }
    }
    ctx.restore();
  }

  private drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    rad: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}
