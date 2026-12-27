/**
 * CyberShield 360 — Lisa Audio Playback Module (24 kHz, 16-bit LE PCM)
 *
 * Plays back raw 24 kHz signed 16-bit little-endian PCM chunks streamed from
 * Gemini Live (`gemini-4-live`) with gapless `nextStartTime` scheduling, an
 * AnalyserNode for live output waveform rendering, and instant interruption
 * (buffer flush + active node stop) for natural barge-in.
 */

export interface AudioPlaybackCallbacks {
  /** Fired on animation frames while running with normalized amplitude (0..1) and FFT bins. */
  onLevel?: (rms: number, spectrum: Uint8Array) => void;
  /** Fired when queued audio playback transitions between idle and playing. */
  onPlayingChange?: (isPlaying: boolean) => void;
}

const DEFAULT_OUTPUT_RATE = 24000;

/** Decodes base64-encoded raw 16-bit signed LE PCM into normalized Float32Array. */
export function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    const int16 = view.getInt16(i * 2, true);
    float32[i] = int16 / 0x8000;
  }
  return float32;
}

export class LisaAudioPlayback {
  private readonly callbacks: AudioPlaybackCallbacks;
  private readonly sampleRate: number;

  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private isPlaying = false;
  private rafId: number | null = null;
  private timeBuf = new Float32Array(128);
  private spectrumBuf = new Uint8Array(64);
  private volume = 1;

  constructor(callbacks: AudioPlaybackCallbacks = {}, sampleRate = DEFAULT_OUTPUT_RATE) {
    this.callbacks = callbacks;
    this.sampleRate = sampleRate;
  }

  ensureContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtxCtor({ sampleRate: this.sampleRate });
      const gain = ctx.createGain();
      gain.gain.value = this.volume;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.74;

      gain.connect(analyser);
      analyser.connect(ctx.destination);

      this.audioCtx = ctx;
      this.gainNode = gain;
      this.analyser = analyser;
      this.timeBuf = new Float32Array(analyser.fftSize);
      this.spectrumBuf = new Uint8Array(analyser.frequencyBinCount);
      this.startMeterLoop();
    }

    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  enqueue(base64Pcm: string): void {
    const ctx = this.ensureContext();
    if (!this.gainNode) return;

    const samples = base64Pcm16ToFloat32(base64Pcm);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, this.sampleRate);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.gainNode);

    // Strict gapless scheduling: only pre-buffer 25ms on cold start / underrun.
    const now = ctx.currentTime;
    if (this.nextStartTime <= now) {
      this.nextStartTime = now + 0.025;
    }

    const startAt = Math.max(now, this.nextStartTime);
    this.nextStartTime = startAt + buffer.duration;

    this.activeSources.add(source);
    if (!this.isPlaying) {
      this.isPlaying = true;
      this.callbacks.onPlayingChange?.(true);
    }

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && this.isPlaying) {
        this.isPlaying = false;
        this.callbacks.onPlayingChange?.(false);
      }
    };

    source.start(startAt);
  }

  /** Immediately stop all scheduled AudioBufferSourceNodes and flush queue with zero fade delay. */
  stopAndFlush(): void {
    for (const source of this.activeSources) {
      try {
        source.onended = null;
        source.stop(0);
        source.disconnect();
      } catch {
        // Node may have already ended
      }
    }
    this.activeSources.clear();
    this.nextStartTime = this.audioCtx ? this.audioCtx.currentTime : 0;
    this.spectrumBuf.fill(0);
    this.callbacks.onLevel?.(0, this.spectrumBuf);

    if (this.isPlaying) {
      this.isPlaying = false;
      this.callbacks.onPlayingChange?.(false);
    }
  }

  /** Immediately stop all active/scheduled audio chunks and clear the queue (barge-in). */
  interrupt(): void {
    this.stopAndFlush();
  }

  setVolume(level: number): void {
    this.volume = Math.max(0, Math.min(1, level));
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setTargetAtTime(this.volume, this.audioCtx.currentTime, 0.03);
    }
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private startMeterLoop(): void {
    const tick = () => {
      if (!this.audioCtx) return;
      if (this.analyser) {
        this.analyser.getByteFrequencyData(this.spectrumBuf);
        this.analyser.getFloatTimeDomainData(this.timeBuf);
        let sum = 0;
        for (let i = 0; i < this.timeBuf.length; i++) {
          const v = this.timeBuf[i];
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / this.timeBuf.length) * 4.5);
        this.callbacks.onLevel?.(this.isPlaying ? rms : 0, this.spectrumBuf);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy(): void {
    this.interrupt();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.gainNode = null;
    this.analyser = null;
  }
}
