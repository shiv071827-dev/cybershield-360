/**
 * CyberShield 360 — Lisa Audio Capture Module (16 kHz, 16-bit LE PCM)
 *
 * Captures microphone audio via Web Audio API using an AudioWorklet (with
 * graceful ScriptProcessorNode fallback), converts Float32 samples to
 * 16 kHz 16-bit little-endian PCM base64 chunks for Gemini Live API, and
 * emits real-time RMS energy, frequency bins, and lightweight local VAD.
 */

export interface AudioCaptureCallbacks {
  /** Fired for every captured 16 kHz 16-bit LE PCM chunk (base64 encoded). */
  onAudioChunk: (base64Pcm: string) => void;
  /** Fired continuously on audio frames with normalized RMS (0..1) and FFT bins. */
  onLevel?: (rms: number, spectrum: Uint8Array) => void;
  /** Fired when local voice activity crosses the speech-start threshold. */
  onLocalSpeechStart?: () => void;
  /** Fired when local voice activity returns to silence. */
  onLocalSpeechEnd?: () => void;
  /** Fired if microphone access or audio graph setup fails. */
  onError?: (error: Error) => void;
}

export interface AudioCaptureOptions {
  targetSampleRate?: number;
  /** Energy threshold (0..1 RMS) for local speech detection & barge-in hint. */
  vadThreshold?: number;
  /** Consecutive milliseconds of silence before firing onLocalSpeechEnd. */
  vadSilenceMs?: number;
  /** Minimum consecutive ms above threshold before firing onLocalSpeechStart. */
  vadAttackMs?: number;
}

const TARGET_RATE_DEFAULT = 16000;

/**
 * Downsamples a Float32Array from `sourceRate` to `targetRate` via box averaging
 * to avoid aliasing when a browser ignores the requested AudioContext rate.
 */
function downsampleFloat32(
  input: Float32Array,
  sourceRate: number,
  targetRate: number
): Float32Array {
  if (sourceRate === targetRate) return input;
  const ratio = sourceRate / targetRate;
  const outputLength = Math.floor(input.length / ratio);
  const output = new Float32Array(outputLength);
  let offsetBuffer = 0;

  for (let i = 0; i < outputLength; i++) {
    const nextOffsetBuffer = Math.round((i + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let j = offsetBuffer; j < nextOffsetBuffer && j < input.length; j++) {
      accum += input[j];
      count++;
    }
    output[i] = count > 0 ? accum / count : 0;
    offsetBuffer = nextOffsetBuffer;
  }
  return output;
}

/** Encodes Float32 samples (-1..1) as raw 16-bit signed LE PCM base64. */
export function float32ToBase64Pcm16(samples: Float32Array): string {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

const WORKLET_CODE = `
class LisaPcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = new Float32Array(512);
    this._writeIndex = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    for (let i = 0; i < channel.length; i++) {
      this._buffer[this._writeIndex++] = channel[i];
      if (this._writeIndex >= this._buffer.length) {
        this.port.postMessage(this._buffer.slice(0));
        this._writeIndex = 0;
      }
    }
    return true;
  }
}
registerProcessor('lisa-pcm-processor', LisaPcmProcessor);
`;

export class LisaAudioCapture {
  private readonly callbacks: AudioCaptureCallbacks;
  private readonly targetSampleRate: number;
  private readonly vadThreshold: number;
  private readonly vadSilenceMs: number;
  private readonly vadAttackMs: number;

  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private muteGain: GainNode | null = null;
  private workletUrl: string | null = null;

  private isMuted = false;
  private isRunning = false;
  private isSpeaking = false;
  private speechStartCandidateAt = 0;
  private lastVoiceAt = 0;
  private rafId: number | null = null;
  private spectrumBuf = new Uint8Array(64);
  private currentRms = 0;

  constructor(callbacks: AudioCaptureCallbacks, options: AudioCaptureOptions = {}) {
    this.callbacks = callbacks;
    this.targetSampleRate = options.targetSampleRate ?? TARGET_RATE_DEFAULT;
    this.vadThreshold = options.vadThreshold ?? 0.055;
    this.vadSilenceMs = options.vadSilenceMs ?? 600;
    this.vadAttackMs = options.vadAttackMs ?? 180;
  }

  private startSeq = 0;

  async start(): Promise<void> {
    if (this.isRunning) return;
    const seq = ++this.startSeq;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is not supported in this browser.');
      }

      // Create and unlock AudioContext synchronously inside the user gesture
      // before awaiting getUserMedia so it never stays suspended on Safari/Chrome.
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtxCtor({ sampleRate: this.targetSampleRate });
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      this.audioCtx = ctx;

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // If stop() was called while the user was deciding on mic permission, release immediately.
      if (seq !== this.startSeq || !this.audioCtx || this.audioCtx !== ctx) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        return;
      }
      this.stream = stream;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);
      this.sourceNode = source;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      this.analyser = analyser;
      this.spectrumBuf = new Uint8Array(analyser.frequencyBinCount);
      source.connect(analyser);

      // Zero-gain sink keeps worklet/processor graphs alive without mic feedback.
      const muteGain = ctx.createGain();
      muteGain.gain.value = 0;
      this.muteGain = muteGain;
      muteGain.connect(ctx.destination);

      let usingWorklet = false;
      if (typeof AudioWorkletNode !== 'undefined' && ctx.audioWorklet) {
        try {
          const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
          this.workletUrl = URL.createObjectURL(blob);
          await ctx.audioWorklet.addModule(this.workletUrl);
          if (seq !== this.startSeq || this.audioCtx !== ctx) {
            return;
          }
          const worklet = new AudioWorkletNode(ctx, 'lisa-pcm-processor');
          worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
            this.handleSamples(event.data, ctx.sampleRate);
          };
          source.connect(worklet);
          worklet.connect(muteGain);
          this.workletNode = worklet;
          usingWorklet = true;
        } catch {
          usingWorklet = false;
        }
      }

      if (!usingWorklet) {
        const processor = ctx.createScriptProcessor(1024, 1, 1);
        processor.onaudioprocess = (event: AudioProcessingEvent) => {
          this.handleSamples(event.inputBuffer.getChannelData(0), ctx.sampleRate);
        };
        source.connect(processor);
        processor.connect(muteGain);
        this.processorNode = processor;
      }

      this.isRunning = true;
      this.startMeterLoop();
    } catch (err) {
      if (seq === this.startSeq) {
        this.stop();
      }
      const error =
        err instanceof Error ? err : new Error('Unable to access the microphone.');
      this.callbacks.onError?.(error);
      throw error;
    }
  }

  private handleSamples(raw: Float32Array, sourceRate: number): void {
    if (!this.isRunning) return;

    if (this.isMuted) {
      this.currentRms = 0;
      if (this.isSpeaking) {
        this.isSpeaking = false;
        this.callbacks.onLocalSpeechEnd?.();
      }
      return;
    }

    const resampled =
      sourceRate !== this.targetSampleRate
        ? downsampleFloat32(raw, sourceRate, this.targetSampleRate)
        : raw;

    // Compute frame RMS energy for local VAD & orb responsiveness
    let sumSq = 0;
    for (let i = 0; i < resampled.length; i++) {
      const v = resampled[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / resampled.length);
    this.currentRms = rms;

    const now = performance.now();
    if (rms >= this.vadThreshold) {
      this.lastVoiceAt = now;
      if (!this.isSpeaking) {
        if (this.speechStartCandidateAt === 0) {
          this.speechStartCandidateAt = now;
        } else if (now - this.speechStartCandidateAt >= this.vadAttackMs) {
          this.isSpeaking = true;
          this.callbacks.onLocalSpeechStart?.();
        }
      }
    } else {
      this.speechStartCandidateAt = 0;
      if (this.isSpeaking && now - this.lastVoiceAt >= this.vadSilenceMs) {
        this.isSpeaking = false;
        this.callbacks.onLocalSpeechEnd?.();
      }
    }

    const base64 = float32ToBase64Pcm16(resampled);
    this.callbacks.onAudioChunk(base64);
  }

  private startMeterLoop(): void {
    const tick = () => {
      if (!this.isRunning) return;
      if (this.analyser) {
        if (this.isMuted) {
          this.spectrumBuf.fill(0);
          this.callbacks.onLevel?.(0, this.spectrumBuf);
        } else {
          this.analyser.getByteFrequencyData(this.spectrumBuf);
          const normalized = Math.min(1, this.currentRms * 5.2);
          this.callbacks.onLevel?.(normalized, this.spectrumBuf);
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.stream) {
      for (const track of this.stream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
    if (muted && this.isSpeaking) {
      this.isSpeaking = false;
      this.callbacks.onLocalSpeechEnd?.();
    }
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  stop(): void {
    this.isRunning = false;
    this.isSpeaking = false;
    this.currentRms = 0;
    this.speechStartCandidateAt = 0;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    try {
      this.workletNode?.disconnect();
      this.processorNode?.disconnect();
      this.sourceNode?.disconnect();
      this.analyser?.disconnect();
      this.muteGain?.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }

    this.workletNode = null;
    this.processorNode = null;
    this.sourceNode = null;
    this.analyser = null;
    this.muteGain = null;

    if (this.workletUrl) {
      URL.revokeObjectURL(this.workletUrl);
      this.workletUrl = null;
    }

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }

    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
