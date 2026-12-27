import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../config/experience.js';
import { QUALITY_PRESETS, disposeObject3D } from '../utils/performance.js';
import { createLightingRig } from './lighting.js';
import { createCameraController } from './camera-controller.js';
import { buildWorld, createEnvironmentMap } from './world-builder.js';

/**
 * Single Continuous Three.js Scene Manager
 * ---------------------------------------------------------------------------
 * Uses alpha-transparent rendering across all quality tiers (High / Balanced /
 * Low) so full-bleed Google Flow background videos remain crisp and visible
 * behind the 3D Hero Shield and dark chapter environments.
 */
export class SceneManager {
  constructor(canvas, { quality = 'balanced', reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.qualityId = QUALITY_PRESETS[quality] ? quality : 'balanced';
    this.preset = QUALITY_PRESETS[this.qualityId];
    this.reducedMotion = reducedMotion;

    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.scene.fog = null;

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(
      width < 1024 ? EXPERIENCE_CONFIG.camera.fovMobile : EXPERIENCE_CONFIG.camera.fovDesktop,
      width / Math.max(1, height),
      0.1,
      150
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.preset.antialias,
      powerPreference: 'high-performance',
      alpha: true,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.updateRendererSize();

    this.envTarget = createEnvironmentMap(this.renderer, this.preset.envMapResolution);
    this.scene.environment = this.envTarget.texture;

    this.lighting = createLightingRig(this.scene);
    this.cameraController = createCameraController(this.camera);
    this.cameraController.handleResize(width);

    this.world = buildWorld(this.scene, this.preset);

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.isPaused = false;
    this.lastRenderTime = 0;

    this.onResize = this.handleResize.bind(this);
    this.onVisibilityChange = this.handleVisibilityChange.bind(this);

    window.addEventListener('resize', this.onResize, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  updateRendererSize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.maxPixelRatio);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
  }

  handleResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.cameraController.handleResize(width);
    this.updateRendererSize();
  }

  handleVisibilityChange() {
    this.isPaused = document.hidden || Boolean(this.externallyPaused);
    if (!this.isPaused) {
      this.clock.getDelta();
    }
  }

  pause() {
    this.externallyPaused = true;
    this.isPaused = true;
  }

  resume() {
    this.externallyPaused = false;
    this.isPaused = document.hidden;
    if (!this.isPaused) {
      this.clock.getDelta();
    }
  }

  setScrollProgress(t) {
    this.cameraController.setTargetProgress(t);
  }

  setReducedMotion(flag) {
    this.reducedMotion = Boolean(flag);
  }

  setScamLabDiagnosticState(state) {
    this.world?.scamLabPrism?.setDiagnosticState(state);
  }

  setQuality(qualityId) {
    if (!QUALITY_PRESETS[qualityId] || qualityId === this.qualityId) return;
    this.qualityId = qualityId;
    this.preset = QUALITY_PRESETS[qualityId];
    this.updateRendererSize();

    if (this.world?.worldGroup) {
      this.scene.remove(this.world.worldGroup);
      disposeObject3D(this.world.worldGroup);
    }
    this.world = buildWorld(this.scene, this.preset);
  }

  start() {
    if (this.rafId !== null) return;
    const tick = (now) => {
      this.rafId = window.requestAnimationFrame(tick);
      if (this.isPaused) return;

      const minInterval = 1000 / this.preset.targetFps;
      if (now - this.lastRenderTime < minInterval * 0.9) return;
      this.lastRenderTime = now;

      const dt = this.clock.getDelta();
      const elapsed = this.clock.elapsedTime;
      const smoothT = this.cameraController.update(dt, this.reducedMotion);

      this.lighting.update(smoothT);
      this.world.update(elapsed, smoothT, this.reducedMotion);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  dispose() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.cameraController.dispose();
    if (this.world?.worldGroup) {
      disposeObject3D(this.world.worldGroup);
    }
    if (this.envTarget) {
      this.envTarget.dispose();
    }
    this.renderer.dispose();
  }
}
