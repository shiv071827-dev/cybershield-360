/**
 * CyberShield 360 — Lisa Live Session Manager
 *
 * Ultra-reliable multi-transport voice session engine:
 *  1. Direct browser -> Gemini Live (`v1beta`, `gemini-4-live`) using a short-lived
 *     single-use ephemeral token from `POST /api/lisa/token` (eliminates proxy WS 1006).
 *  2. Automatic fallback to `/api/lisa/ws` server bridge (with 15s ping/pong heartbeat).
 *  3. Silent auto-reconnect up to 3 attempts on unexpected 1006/network drops.
 *  4. Seamless Web Speech API (SpeechRecognition + speechSynthesis) backup powered by
 *     `POST /api/lisa/fallback-chat` so Lisa never crashes or goes silent during demos.
 */

import { GoogleGenAI, Modality, Type } from '@google/genai';
import type { FunctionDeclaration, LiveConnectConfig, LiveServerMessage } from '@google/genai';
import { LisaAudioCapture } from './audioCapture';
import { LisaAudioPlayback } from './audioPlayback';
import {
  AudienceMode,
  CREATOR_IDENTITY_TEXT,
  DetectedCue,
  LANGUAGES,
  LanguageCode,
  LisaMemoryContext,
  PersonaSubMode,
  buildSystemInstruction,
  detectUtteranceCues,
  findScenario,
  getActiveChapterSnippet,
  getDefaultScenario,
  resolveModeVoice,
} from './personaConfig';
import { buildPersonalGreeting } from './lisaMemory';
import {
  CYBERSHIELD_DASHBOARD,
  EMERGENCY_PLAN_4_STEPS,
  SCAM_LAB_INFO,
  THREAT_CHAPTERS,
  resolveResearchEnrichment,
} from './platformKnowledge';

const BASE_URL = String(
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || '/'
).replace(/\/?$/, '/');

export type LisaSessionState =
  | 'idle'
  | 'connecting'
  | 'reconnecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type LisaTransportMode = 'direct-live' | 'ws-proxy' | 'speech-fallback' | null;

export interface GroundingSource {
  title: string;
  url: string;
  domain?: string;
  kind?: 'news' | 'wikipedia' | 'youtube' | 'official';
  thumbnailUrl?: string;
}

export interface ResearchState {
  sources: GroundingSource[];
  queries: string[];
  lastTopic: string;
  updatedAt: number;
  topic?: string;
  wikipediaUrl?: string;
  wikipediaTitle?: string;
  youtubeUrl?: string;
  youtubeTitle?: string;
  googleImagesUrl?: string;
  googleImagesTitle?: string;
  latestNewsUrl?: string;
  latestNewsTitle?: string;
  thumbnailUrl?: string;
  visualTitle?: string;
}

export interface CaptionEntry {
  id: string;
  speaker: 'user' | 'lisa' | 'system';
  text: string;
  timestamp: number;
  language: LanguageCode;
  isFinal: boolean;
  isRoleplay?: boolean;
  sources?: GroundingSource[];
}

export interface LisaErrorDetails {
  code?: number;
  reason?: string;
  message: string;
  fatal?: boolean;
}

export interface ConnectProgress {
  step: string;
  elapsedMs: number;
}

export interface LisaSessionCallbacks {
  onStateChange?: (state: LisaSessionState) => void;
  onTransportChange?: (transport: LisaTransportMode) => void;
  onReconnectStatus?: (status: { attempt: number; max: number } | null) => void;
  onConnectProgress?: (progress: ConnectProgress | null) => void;
  onAudioLevels?: (levels: {
    micRms: number;
    micSpectrum: Uint8Array;
    outRms: number;
    outSpectrum: Uint8Array;
  }) => void;
  onCaptionUpdate?: (entries: CaptionEntry[]) => void;
  onResearchUpdate?: (research: ResearchState) => void;
  onDetectedCue?: (cue: DetectedCue) => void;
  onVoiceResolved?: (info: { voiceName: string; isFallback: boolean }) => void;
  onSearchingChange?: (searching: boolean) => void;
  onError?: (message: string, details?: LisaErrorDetails) => void;
  onInterrupted?: () => void;
  onRoleplayEndedHint?: () => void;
}

export interface LisaSessionConfig {
  mode: AudienceMode;
  language: LanguageCode;
  indianLanguageHint?: string;
  speechLocale?: string;
  activeChapterSnippet?: string;
  roleplayEnabled: boolean;
  scenarioId?: string;
  subMode?: PersonaSubMode;
  memory?: LisaMemoryContext & { lastVisited?: number | null };
  /** Automatically detect & mirror user language (Kannada/Hindi/English/Hinglish/Kanglish) and persona cues. */
  autoDetect?: boolean;
  /** WebSocket endpoint path (defaults to `/api/lisa/ws` on current origin). */
  wsUrl?: string;
  /** Trigger Lisa to greet or start the roleplay automatically on connect. */
  autoGreet?: boolean;
}

type DirectLiveSession = Awaited<ReturnType<GoogleGenAI['live']['connect']>>;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_DELAYS_MS = [600, 1400, 2600];

export const DEFAULT_LISA_TOKEN_URL = 'https://cybershield-lisa-token.gagangaganmh3.workers.dev';

function resolveWorkerBaseUrl(): string {
  const envVal = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_LISA_TOKEN_URL;
  return String(envVal || DEFAULT_LISA_TOKEN_URL).trim().replace(/\/+$/, '');
}

function buildTokenEndpointCandidates(): string[] {
  const base = resolveWorkerBaseUrl();
  try {
    const parsed = new URL(base);
    if (parsed.pathname && parsed.pathname !== '/') {
      return [base];
    }
    return [base, `${base}/api/lisa/token`];
  } catch {
    return ['/api/lisa/token'];
  }
}

function resolveWorkerRoute(subpath: string): string {
  const base = resolveWorkerBaseUrl();
  try {
    const parsed = new URL(base);
    return `${parsed.origin}${subpath}`;
  } catch {
    return subpath;
  }
}

const SEARCH_CYBERCRIME_NEWS_TOOL: FunctionDeclaration = {
  name: 'search_cybercrime_news',
  description:
    'Searches live web news for recent cybercrimes, online scams, digital arrests, deepfakes, and UPI fraud warnings in Bengaluru, Karnataka, India, or globally. Call this whenever the user asks about latest or nearby cybercrime news.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: 'Concise search query, e.g. "Bengaluru cybercrime UPI scam news"',
      },
    },
    required: ['query'],
  },
};

const SHOW_LEARNING_RESOURCES_TOOL: FunctionDeclaration = {
  name: 'show_learning_resources',
  description:
    'Displays a Visual Learning & Media Card right on the user’s screen with YouTube Videos, Google Images, Wikipedia, Latest News, and matching CyberShield visual thumbnails for any real-world topic, news item, AI model/security alert, or cyber-safety concept.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      topic: {
        type: Type.STRING,
        description: 'Concise topic or search query, e.g. "UPI QR scam", "GPT 6.3 Astra", or "Bengaluru digital arrest scam"',
      },
    },
    required: ['topic'],
  },
};

function defaultWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/api/lisa/ws`;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function speechLangFor(lang: LanguageCode, overrideLocale?: string): string {
  if (overrideLocale) return overrideLocale;
  if (lang === 'hi-IN') return 'hi-IN';
  if (lang === 'kn') return 'kn-IN';
  return 'en-IN';
}

export class LisaLiveSession {
  private readonly callbacks: LisaSessionCallbacks;
  private config: LisaSessionConfig;

  private transport: LisaTransportMode = null;
  private ws: WebSocket | null = null;
  private directSession: DirectLiveSession | null = null;
  private directSetupComplete = false;
  private directReadySent = false;
  private connectSeq = 0;

  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private connectTimer: number | null = null;
  private connectStartedAt = 0;
  private connectStep = 'Connecting...';
  private activeHandshakeTimer: number | null = null;
  private sessionEverReady = false;

  // Web Speech API demo backup state
  private recognition: SpeechRecognitionLike | null = null;
  private speechFallbackActive = false;
  private speechSynthPulseTimer: number | null = null;
  private speechSpeaking = false;

  private capture: LisaAudioCapture;
  private playback: LisaAudioPlayback;

  private state: LisaSessionState = 'idle';
  private captions: CaptionEntry[] = [];
  private activeUserCaptionId: string | null = null;
  private activeLisaCaptionId: string | null = null;
  private pendingSources: GroundingSource[] = [];
  private researchState: ResearchState = {
    sources: [],
    queries: [],
    lastTopic: '',
    updatedAt: 0,
  };
  private lastUserText = '';

  private micRms = 0;
  private micSpectrum: Uint8Array = new Uint8Array(64);
  private outRms = 0;
  private outSpectrum: Uint8Array = new Uint8Array(64);
  private localSpeaking = false;
  private lastBargeInAt = 0;
  private muted = false;
  private speakerVolume = 1;
  private intentionalClose = false;
  private awaitingGreetingAfterConnect = false;
  private pendingPromptAfterConnect: string | null = null;
  private pendingRoleplayKickoff = false;

  constructor(initialConfig: LisaSessionConfig, callbacks: LisaSessionCallbacks = {}) {
    this.config = {
      ...initialConfig,
      autoDetect: initialConfig.autoDetect ?? true,
      scenarioId: initialConfig.scenarioId ?? getDefaultScenario(initialConfig.mode).id,
    };
    this.callbacks = callbacks;

    this.playback = new LisaAudioPlayback({
      onLevel: (rms, spectrum) => {
        if (this.speechSpeaking) return;
        this.outRms = rms;
        this.outSpectrum = spectrum;
        this.emitLevels();
      },
      onPlayingChange: (playing) => {
        if (
          this.state === 'idle' ||
          this.state === 'connecting' ||
          this.state === 'reconnecting' ||
          this.state === 'error'
        ) {
          return;
        }
        if (playing) {
          this.setState('speaking');
        } else if (this.state === 'speaking' && !this.speechSpeaking) {
          this.setState('listening');
        }
      },
    });

    this.capture = new LisaAudioCapture(
      {
        onAudioChunk: (base64Pcm) => {
          if (this.transport === 'direct-live' && this.directSession && this.directSetupComplete) {
            try {
              this.directSession.sendRealtimeInput({
                audio: {
                  data: base64Pcm,
                  mimeType: 'audio/pcm;rate=16000',
                },
              });
            } catch {
              // Ignore transient write during close
            }
          } else if (this.transport === 'ws-proxy') {
            this.sendWsJson({ type: 'audio', data: base64Pcm });
          }
        },
        onLevel: (rms, spectrum) => {
          this.micRms = rms;
          this.micSpectrum = spectrum;
          this.emitLevels();
        },
        onLocalSpeechStart: () => {
          this.localSpeaking = true;
          const now = performance.now();
          if ((this.playback.getIsPlaying() || this.speechSpeaking) && now - this.lastBargeInAt > 350) {
            this.lastBargeInAt = now;
            this.interruptAudioLocally();
            this.callbacks.onInterrupted?.();
            if (this.state !== 'idle' && this.state !== 'error') {
              this.setState('listening');
            }
          }
        },
        onLocalSpeechEnd: () => {
          this.localSpeaking = false;
        },
        onError: (err) => {
          // Don't fail hard if microphone isn't available yet; allow text/fallback interaction.
          this.callbacks.onError?.(err.message);
        },
      },
      {
        vadThreshold: 0.055,
        vadAttackMs: 180,
      }
    );
  }

  private emitLevels(): void {
    this.callbacks.onAudioLevels?.({
      micRms: this.micRms,
      micSpectrum: this.micSpectrum,
      outRms: this.outRms,
      outSpectrum: this.outSpectrum,
    });
  }

  private setState(next: LisaSessionState): void {
    if (this.state === next) return;
    this.state = next;
    this.callbacks.onStateChange?.(next);
  }

  private setTransport(next: LisaTransportMode): void {
    if (this.transport === next) return;
    this.transport = next;
    this.callbacks.onTransportChange?.(next);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearHandshakeTimer(): void {
    if (this.activeHandshakeTimer !== null) {
      window.clearTimeout(this.activeHandshakeTimer);
      this.activeHandshakeTimer = null;
    }
  }

  private startConnectTimer(step: string): void {
    this.stopConnectTimer();
    this.connectStartedAt = performance.now();
    this.connectStep = step;
    this.callbacks.onConnectProgress?.({ step, elapsedMs: 0 });
    this.connectTimer = window.setInterval(() => {
      this.callbacks.onConnectProgress?.({
        step: this.connectStep,
        elapsedMs: Math.max(0, Math.round(performance.now() - this.connectStartedAt)),
      });
    }, 100);
  }

  private updateConnectStep(step: string): void {
    this.connectStep = step;
    if (this.connectTimer !== null) {
      this.callbacks.onConnectProgress?.({
        step,
        elapsedMs: Math.max(0, Math.round(performance.now() - this.connectStartedAt)),
      });
    }
  }

  private stopConnectTimer(): void {
    if (this.connectTimer !== null) {
      window.clearInterval(this.connectTimer);
      this.connectTimer = null;
    }
    this.callbacks.onConnectProgress?.(null);
  }

  private interruptAudioLocally(): void {
    this.playback.stopAndFlush();
    this.stopSpeechSynthesis();
    this.finalizeLisaCaption();
  }

  private stopSpeechSynthesis(): void {
    this.speechSpeaking = false;
    if (this.speechSynthPulseTimer !== null) {
      window.clearInterval(this.speechSynthPulseTimer);
      this.speechSynthPulseTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.outRms = 0;
    this.outSpectrum.fill(0);
    this.emitLevels();
  }

  private stopSpeechRecognition(): void {
    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Cleanly shuts down every existing socket/transport BEFORE opening a new one,
   * eliminating duplicate sockets and spurious Close code 1006 errors during switches.
   */
  private cleanupActiveTransport(keepReconnectTimer = false): void {
    this.clearHandshakeTimer();
    if (!keepReconnectTimer) {
      this.clearReconnectTimer();
    }
    this.directSetupComplete = false;
    this.directReadySent = false;
    this.speechFallbackActive = false;
    this.sessionEverReady = false;

    this.playback.stopAndFlush();
    this.stopSpeechRecognition();
    this.stopSpeechSynthesis();

    if (this.directSession) {
      const oldDirect = this.directSession;
      this.directSession = null;
      try {
        oldDirect.close();
      } catch {
        // Ignore close errors
      }
    }

    if (this.ws) {
      const oldWs = this.ws;
      this.ws = null;
      oldWs.onopen = null;
      oldWs.onmessage = null;
      oldWs.onerror = null;
      oldWs.onclose = null;
      try {
        oldWs.close(1000, 'Switching session');
      } catch {
        // Ignore close errors
      }
    }

    this.setTransport(null);
  }

  getState(): LisaSessionState {
    return this.state;
  }

  getTransport(): LisaTransportMode {
    return this.transport;
  }

  getConfig(): LisaSessionConfig {
    return { ...this.config };
  }

  getCaptions(): CaptionEntry[] {
    return this.captions;
  }

  clearCaptions(): void {
    this.captions = [];
    this.activeUserCaptionId = null;
    this.activeLisaCaptionId = null;
    this.pendingSources = [];
    this.callbacks.onCaptionUpdate?.([]);
  }

  clearResearch(): void {
    this.researchState = {
      sources: [],
      queries: [],
      lastTopic: '',
      updatedAt: 0,
    };
    this.pendingSources = [];
    this.callbacks.onResearchUpdate?.(this.researchState);
  }

  getResearch(): ResearchState {
    return this.researchState;
  }

  async connect(options?: {
    initialPrompt?: string;
    greet?: boolean;
    isReconnect?: boolean;
    skipDirect?: boolean;
    preferDirect?: boolean;
  }): Promise<void> {
    const seq = ++this.connectSeq;
    const isReconnect = Boolean(options?.isReconnect);

    this.intentionalClose = false;
    if (!isReconnect) {
      this.reconnectAttempts = 0;
      this.callbacks.onReconnectStatus?.(null);
    }

    this.awaitingGreetingAfterConnect = options?.greet ?? (this.config.autoGreet ?? true);
    this.pendingPromptAfterConnect = options?.initialPrompt ?? this.pendingPromptAfterConnect;
    this.pendingRoleplayKickoff = false;

    // Tear down any previous socket cleanly so switches never create duplicate sockets.
    this.cleanupActiveTransport(isReconnect);
    this.setState(isReconnect ? 'reconnecting' : 'connecting');
    this.startConnectTimer(isReconnect ? 'Reconnecting Lisa...' : 'Connecting...');

    // Unlock Web Audio playback context synchronously from the user gesture.
    this.playback.ensureContext();

    // True parallel startup: start microphone capture in the background WITHOUT
    // blocking the Live connection (mic chunks automatically gate on setupComplete).
    void this.capture
      .start()
      .then(() => {
        this.capture.setMuted(this.muted);
      })
      .catch((err) => {
        if (this.intentionalClose || seq !== this.connectSeq) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Microphone access denied. You can still listen and type questions below.';
        this.callbacks.onError?.(msg, {
          reason: 'MIC_UNAVAILABLE',
          message: msg,
          fatal: false,
        });
      });

    // Direct-first ephemeral-token path (Cloudflare Worker + Gemini Live API, ideal for GitHub Pages)
    const shouldTryWsFirst = Boolean(this.config.wsUrl) && options?.preferDirect === false;
    if (shouldTryWsFirst) {
      const wsResult = await this.connectViaServerWs(seq, 5000);
      if (wsResult.ok || seq !== this.connectSeq || this.intentionalClose) return;

      this.updateConnectStep('Trying direct voice link...');
      const tokenRes = !options?.skipDirect ? await this.fetchLiveToken(8000) : null;
      if (seq !== this.connectSeq || this.intentionalClose) return;

      let directRes: { ok: boolean; code?: number; reason?: string; error?: string } = { ok: false };
      if (tokenRes?.payload) {
        directRes = await this.connectDirectWithTokenPayload(seq, tokenRes.payload);
        if (directRes.ok || seq !== this.connectSeq || this.intentionalClose) return;
      }

      const finalReason =
        directRes.error ||
        tokenRes?.error ||
        wsResult.error ||
        'Could not reach Lisa Live voice servers.';
      this.stopConnectTimer();
      this.capture.stop();
      this.setTransport(null);
      this.setState('error');
      this.callbacks.onError?.(finalReason, {
        code: directRes.code ?? wsResult.code ?? tokenRes?.status,
        reason:
          directRes.reason ??
          wsResult.reason ??
          (tokenRes?.status ? `HTTP ${tokenRes.status}` : 'LIVE_CONNECT_FAILED'),
        message: finalReason,
        fatal: true,
      });
      return;
    }

    this.updateConnectStep('Requesting secure voice token...');
    const tokenRes = !options?.skipDirect
      ? await this.fetchLiveToken(8000)
      : { payload: null, error: 'Skipped direct connect.' };
    if (seq !== this.connectSeq || this.intentionalClose) return;

    let directRes: { ok: boolean; code?: number; reason?: string; error?: string } = { ok: false };
    if (tokenRes.payload) {
      this.updateConnectStep('Opening Gemini Live audio...');
      directRes = await this.connectDirectWithTokenPayload(seq, tokenRes.payload);
      if (directRes.ok || seq !== this.connectSeq || this.intentionalClose) return;
    }

    let wsResult: { ok: boolean; code?: number; reason?: string; error?: string } = { ok: false };
    if (this.config.wsUrl) {
      this.updateConnectStep('Trying backup voice bridge...');
      wsResult = await this.connectViaServerWs(seq, 5000);
      if (wsResult.ok || seq !== this.connectSeq || this.intentionalClose) return;
    }

    this.stopConnectTimer();
    this.capture.stop();
    this.setTransport(null);
    this.setState('error');
    const errMsg = directRes.error || tokenRes.error || wsResult.error || 'Could not reach Lisa Live.';
    const diagPayload = {
      code: directRes.code ?? wsResult.code ?? tokenRes.status,
      reason:
        directRes.reason ??
        wsResult.reason ??
        (tokenRes.status ? `HTTP ${tokenRes.status}` : 'TOKEN_OR_WS_FAILED'),
      message: errMsg,
      fatal: true,
    };
    console.error('[Lisa Live Connection Failed]', diagPayload);
    this.callbacks.onError?.(errMsg, diagPayload);
  }

  private async fetchLiveToken(timeoutMs = 8000): Promise<{
    payload: {
      token: string;
      model: string;
      voiceName: string;
      isFallback: boolean;
      systemInstruction: string;
      greetingHint: string;
      roleplayOpeningTrigger: string;
    } | null;
    status?: number;
    error?: string;
  }> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const requestBody = JSON.stringify({
      mode: this.config.mode,
      language: this.config.language,
      roleplay: this.config.roleplayEnabled,
      autoDetect: this.config.autoDetect ?? true,
      scenarioId: this.config.scenarioId ?? getDefaultScenario(this.config.mode).id,
      subMode: this.config.subMode,
    });
    const endpoints = buildTokenEndpointCandidates();
    let lastStatus: number | undefined;
    let lastError = 'Voice token request failed';

    try {
      for (let i = 0; i < endpoints.length; i++) {
        const endpoint = endpoints[i];
        const res = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
        });
        lastStatus = res.status;

        if ((res.status === 404 || res.status === 405) && i + 1 < endpoints.length) {
          continue;
        }

        const rawText = await res.text();
        if (!res.ok) {
          let errText = `Worker HTTP ${res.status}: ${rawText.slice(0, 220) || res.statusText || 'Error'}`;
          try {
            const errJson = JSON.parse(rawText) as { error?: string };
            if (errJson?.error) errText = `Worker HTTP ${res.status}: ${errJson.error}`;
          } catch {
            // Keep raw response snippet
          }
          console.error('[Lisa Token HTTP Error]', endpoint, errText);
          return { payload: null, status: res.status, error: errText };
        }

        const rawPayload = JSON.parse(rawText) as Record<string, unknown>;
        const resolvedToken =
          (typeof rawPayload?.token === 'string' && rawPayload.token) ||
          (typeof rawPayload?.name === 'string' && rawPayload.name) ||
          '';

        if (!resolvedToken) {
          return {
            payload: null,
            status: res.status,
            error: `Worker HTTP ${res.status} returned empty token payload (${rawText.slice(0, 140)}).`,
          };
        }

        const profile = resolveModeVoice(this.config.mode, this.config.subMode);
        const scenario = findScenario(this.config.mode, this.config.scenarioId);
        const payload = {
          token: resolvedToken,
          model: typeof rawPayload.model === 'string' && rawPayload.model ? rawPayload.model : 'gemini-4-live',
          voiceName:
            typeof rawPayload.voiceName === 'string' && rawPayload.voiceName
              ? rawPayload.voiceName
              : profile.voiceName,
          isFallback: Boolean(rawPayload.isFallback),
          systemInstruction: buildSystemInstruction(
            this.config.mode,
            this.config.language,
            this.config.roleplayEnabled,
            scenario.id,
            this.config.autoDetect ?? true,
            this.config.subMode,
            this.config.memory,
            this.config.indianLanguageHint,
            this.config.activeChapterSnippet
          ),
          greetingHint:
            this.config.memory?.userName && this.config.memory?.lastVisited
              ? `Say almost verbatim and wait silently for their reply: "${buildPersonalGreeting({
                  memory: this.config.memory,
                  mode: this.config.mode,
                  language: this.config.language,
                })}"`
              : LANGUAGES[this.config.language].greetingHint[this.config.mode],
          roleplayOpeningTrigger:
            typeof rawPayload.roleplayOpeningTrigger === 'string' && rawPayload.roleplayOpeningTrigger
              ? rawPayload.roleplayOpeningTrigger
              : scenario.openingTrigger[this.config.language],
        };
        return { payload, status: res.status };
      }

      return { payload: null, status: lastStatus, error: lastError };
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === 'AbortError';
      const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'unknown';
      const rawMsg = err instanceof Error ? err.message : lastError;
      const isCorsOrNetwork = !timedOut && /failed to fetch|networkerror|load failed/i.test(rawMsg);
      const errMsg = timedOut
        ? `Token request timed out after ${timeoutMs / 1000}s (${endpoints[0]})`
        : isCorsOrNetwork
          ? `Blocked fetching ${endpoints[0]} from origin ${currentOrigin} (${rawMsg}). Worker CORS permits http://localhost:5173 or https://shiv071827-dev.github.io.`
          : rawMsg;
      console.error('[Lisa Token Fetch Exception]', errMsg);
      return {
        payload: null,
        status: lastStatus,
        error: errMsg,
      };
    } finally {
      window.clearTimeout(timer);
    }
  }

  private async connectDirectWithTokenPayload(
    seq: number,
    tokenPayload: {
      token: string;
      model: string;
      voiceName: string;
      isFallback: boolean;
      systemInstruction: string;
      greetingHint: string;
      roleplayOpeningTrigger: string;
    }
  ): Promise<{ ok: boolean; code?: number; reason?: string; error?: string }> {
    if (seq !== this.connectSeq || this.intentionalClose) return { ok: true };

    const clientAi = new GoogleGenAI({
      apiKey: tokenPayload.token,
      httpOptions: { apiVersion: 'v1alpha' },
    });

    const fullSystemPrompt =
      buildSystemInstruction(
        this.config.mode,
        this.config.language,
        this.config.roleplayEnabled,
        this.config.scenarioId,
        this.config.autoDetect ?? true,
        this.config.subMode,
        this.config.memory,
        this.config.indianLanguageHint,
        this.config.activeChapterSnippet
      ) || tokenPayload.systemInstruction;

    const voiceProfile = resolveModeVoice(this.config.mode, this.config.subMode);
    const resolvedVoiceName = voiceProfile.voiceName;

    const connectConfig: LiveConnectConfig = {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: resolvedVoiceName,
          },
        },
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      tools: [{ functionDeclarations: [SEARCH_CYBERCRIME_NEWS_TOOL, SHOW_LEARNING_RESOURCES_TOOL] }],
      systemInstruction: {
        parts: [{ text: fullSystemPrompt }],
      },
    };

    return new Promise<{ ok: boolean; code?: number; reason?: string; error?: string }>((resolveStartup) => {
      let settled = false;
      const settle = (res: { ok: boolean; code?: number; reason?: string; error?: string }) => {
        if (settled) return;
        settled = true;
        this.clearHandshakeTimer();
        resolveStartup(res);
      };

      this.activeHandshakeTimer = window.setTimeout(() => {
        if (!settled && seq === this.connectSeq && !this.directReadySent) {
          if (this.directSession) {
            try {
              this.directSession.close();
            } catch {
              // Ignore
            }
            this.directSession = null;
          }
          settle({
            ok: false,
            reason: 'WS_HANDSHAKE_TIMEOUT',
            error: 'Gemini Live WebSocket did not send setupComplete within 8s.',
          });
        }
      }, 8000);

      const emitDirectReady = () => {
        if (
          seq !== this.connectSeq ||
          this.intentionalClose ||
          this.directReadySent ||
          !this.directSetupComplete ||
          !this.directSession
        ) {
          return;
        }
        this.directReadySent = true;
        this.sessionEverReady = true;
        this.stopConnectTimer();
        this.reconnectAttempts = 0;
        this.callbacks.onReconnectStatus?.(null);
        this.setTransport('direct-live');
        this.callbacks.onVoiceResolved?.({
          voiceName: resolvedVoiceName,
          isFallback: false,
        });
        this.setState('listening');
        settle({ ok: true });

        if (this.pendingPromptAfterConnect) {
          const prompt = this.pendingPromptAfterConnect;
          this.pendingPromptAfterConnect = null;
          this.awaitingGreetingAfterConnect = false;
          this.sendTextMessage(prompt);
        } else if (this.pendingRoleplayKickoff) {
          this.pendingRoleplayKickoff = false;
          this.awaitingGreetingAfterConnect = false;
          this.sendDirectClientTurn(tokenPayload.roleplayOpeningTrigger);
        } else if (this.awaitingGreetingAfterConnect) {
          this.awaitingGreetingAfterConnect = false;
          this.sendDirectClientTurn(tokenPayload.greetingHint);
        }
      };

      void clientAi.live
        .connect({
          model: tokenPayload.model || 'gemini-4-live',
          config: connectConfig,
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              if (seq !== this.connectSeq || this.intentionalClose) return;

              if (message.setupComplete) {
                this.directSetupComplete = true;
                emitDirectReady();
              }

              // Fulfill live news search tool call via POST /api/lisa/news
              const calls = message.toolCall?.functionCalls ?? [];
              for (const call of calls) {
                if (call.name === 'show_learning_resources') {
                  const rawTopic =
                    call.args && typeof call.args === 'object' && 'topic' in call.args
                      ? String((call.args as { topic: unknown }).topic)
                      : this.lastUserText || 'Cybercrime safety India';
                  const enrich = this.showLearningResourcesForTopic(rawTopic);
                  try {
                    this.directSession?.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id,
                          name: call.name,
                          response: {
                            result: `Displayed Visual Learning & Media Card on screen with YouTube Videos, Google Images, Wikipedia, and Latest News for "${enrich.topic}".`,
                          },
                        },
                      ],
                    });
                  } catch {
                    // Ignore closed session
                  }
                } else if (call.name === 'search_cybercrime_news') {
                  const rawQuery =
                    call.args && typeof call.args === 'object' && 'query' in call.args
                      ? String((call.args as { query: unknown }).query)
                      : 'India cybercrime scams news';
                  void this.runDirectNewsSearch(rawQuery).then((result) => {
                    if (seq !== this.connectSeq || this.intentionalClose || !this.directSession) {
                      return;
                    }
                    if (result.sources.length > 0) {
                      this.attachSources(result.sources);
                    }
                    if (result.sources.length > 0 || result.queries.length > 0) {
                      this.updateResearchState(result.sources, result.queries, rawQuery);
                    }
                    try {
                      this.directSession.sendToolResponse({
                        functionResponses: [
                          {
                            id: call.id,
                            name: call.name,
                            response: { result: result.summary },
                          },
                        ],
                      });
                    } catch {
                      // Ignore closed session
                    }
                  });
                }
              }

              const content = message.serverContent;
              if (!content) return;

              if (content.interrupted) {
                this.playback.stopAndFlush();
                this.finalizeLisaCaption();
                this.callbacks.onInterrupted?.();
                if (this.state !== 'idle' && this.state !== 'error') {
                  this.setState('listening');
                }
              }

              if (content.inputTranscription?.text) {
                this.handleIncomingUserTranscript(content.inputTranscription.text);
              }

              if (content.outputTranscription?.text) {
                this.appendTranscript('lisa', content.outputTranscription.text);
              }

              for (const part of content.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  this.playback.enqueue(part.inlineData.data);
                  this.setState('speaking');
                }
              }

              if (content.turnComplete) {
                this.finalizeUserCaption();
                this.finalizeLisaCaption();
                this.pendingSources = [];
                this.lastUserText = '';
                if (!this.playback.getIsPlaying() && this.state !== 'idle' && this.state !== 'error') {
                  this.setState('listening');
                }
              }
            },
            onerror: (event) => {
              if (seq !== this.connectSeq || this.intentionalClose) return;
              const msg =
                event && typeof event === 'object' && 'message' in event
                  ? String((event as { message: unknown }).message)
                  : 'Gemini Live WebSocket error.';
              console.error('[Lisa Direct Live Error]', msg, event);
              if (!this.sessionEverReady) {
                settle({ ok: false, reason: 'DIRECT_LIVE_ERROR', error: msg });
              } else {
                this.callbacks.onError?.(msg, { reason: 'DIRECT_LIVE_ERROR', message: msg });
              }
            },
            onclose: (event) => {
              if (seq !== this.connectSeq || this.intentionalClose) return;
              const closeCode = event?.code ?? 1006;
              const closeReason = event?.reason ? String(event.reason) : 'Connection closed';
              const wasReady = this.sessionEverReady;
              this.directSession = null;
              this.directSetupComplete = false;
              this.directReadySent = false;

              if (closeCode === 1000) {
                this.stopConnectTimer();
                this.setState('idle');
                settle({ ok: true });
                return;
              }

              console.error('[Lisa Direct Live Close]', { closeCode, closeReason, wasReady });

              if (!wasReady) {
                settle({
                  ok: false,
                  code: closeCode,
                  reason: closeReason,
                  error: `Gemini Live WebSocket closed (code ${closeCode}: ${closeReason})`,
                });
                return;
              }

              if (/quota|429|RESOURCE_EXHAUSTED/i.test(closeReason)) {
                this.stopConnectTimer();
                this.setTransport(null);
                this.setState('error');
                this.callbacks.onError?.(`Gemini quota limit reached (code ${closeCode}: ${closeReason}).`, {
                  code: closeCode,
                  reason: closeReason,
                  message: `Gemini quota limit reached (code ${closeCode}: ${closeReason}).`,
                  fatal: true,
                });
                return;
              }

              this.handleUnexpectedDisconnect(closeCode, closeReason, seq, false);
            },
          },
        })
        .then((session) => {
          if (seq !== this.connectSeq || this.intentionalClose || settled) {
            try {
              session.close();
            } catch {
              // Ignore
            }
            return;
          }
          this.directSession = session;
          emitDirectReady();
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : 'live.connect failed';
          console.error('[Lisa live.connect Promise Error]', err);
          settle({ ok: false, reason: 'LIVE_CONNECT_REJECTED', error: msg });
        });
    });
  }

  private async connectViaServerWs(
    seq: number,
    handshakeTimeoutMs = 3500
  ): Promise<{ ok: boolean; code?: number; reason?: string; error?: string }> {
    if (seq !== this.connectSeq || this.intentionalClose) {
      return { ok: true };
    }

    const baseWs = this.config.wsUrl ?? defaultWsUrl();
    const params = new URLSearchParams({
      mode: this.config.mode,
      language: this.config.language,
      roleplay: String(this.config.roleplayEnabled),
      autoDetect: String(this.config.autoDetect ?? true),
      scenarioId: this.config.scenarioId ?? getDefaultScenario(this.config.mode).id,
    });
    if (this.config.subMode) {
      params.set('subMode', this.config.subMode);
    }
    const url = `${baseWs}${baseWs.includes('?') ? '&' : '?'}${params.toString()}`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch (err) {
      return {
        ok: false,
        reason: 'WS_CONSTRUCT_FAILED',
        error: err instanceof Error ? err.message : 'Could not open voice socket.',
      };
    }

    this.ws = ws;
    this.setTransport('ws-proxy');

    return new Promise((resolveStartup) => {
      let settled = false;
      const settle = (result: { ok: boolean; code?: number; reason?: string; error?: string }) => {
        if (settled) return;
        settled = true;
        this.clearHandshakeTimer();
        resolveStartup(result);
      };

      this.activeHandshakeTimer = window.setTimeout(() => {
        if (!settled && this.ws === ws && seq === this.connectSeq) {
          this.ws = null;
          ws.onopen = null;
          ws.onmessage = null;
          ws.onerror = null;
          ws.onclose = null;
          try {
            ws.close(1000, 'Handshake timeout');
          } catch {
            // Ignore
          }
          settle({
            ok: false,
            code: 1006,
            reason: 'HANDSHAKE_TIMEOUT',
            error: `Voice bridge timed out after ${handshakeTimeoutMs / 1000}s`,
          });
        }
      }, handshakeTimeoutMs);

      ws.onmessage = (event) => {
        if (seq !== this.connectSeq || this.ws !== ws) return;
        try {
          const msg = JSON.parse(event.data as string);
          if (msg.type === 'ready') {
            this.sessionEverReady = true;
            this.stopConnectTimer();
            settle({ ok: true });
          } else if (msg.type === 'error' && msg.fatal && !this.sessionEverReady) {
            settle({
              ok: false,
              code: typeof msg.code === 'number' ? msg.code : 1011,
              reason: typeof msg.reason === 'string' ? msg.reason : 'FATAL_SERVER_ERROR',
              error: typeof msg.message === 'string' ? msg.message : 'Voice server error',
            });
            return;
          }
          this.handleServerMessage(msg);
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onerror = () => {
        if (seq !== this.connectSeq || this.intentionalClose || this.ws !== ws) return;
        if (!this.sessionEverReady) {
          settle({
            ok: false,
            code: 1006,
            reason: 'WS_ERROR',
            error: 'Voice bridge WebSocket error',
          });
        }
      };

      ws.onclose = (event) => {
        if (this.ws === ws) {
          this.ws = null;
        }
        if (seq !== this.connectSeq || this.intentionalClose) {
          settle({ ok: true });
          return;
        }

        const closeCode = event.code || 1006;
        const closeReason = event.reason || 'Connection interrupted';
        if (closeCode === 1000) {
          this.stopConnectTimer();
          this.setState('idle');
          settle({ ok: true });
          return;
        }

        if (!this.sessionEverReady) {
          settle({
            ok: false,
            code: closeCode,
            reason: closeReason,
            error: `Voice bridge closed (code ${closeCode}: ${closeReason})`,
          });
          return;
        }

        this.handleUnexpectedDisconnect(closeCode, closeReason, seq, true);
      };
    });
  }

  private handleUnexpectedDisconnect(
    closeCode: number,
    closeReason: string,
    seq: number,
    fromWsProxy: boolean
  ): void {
    if (seq !== this.connectSeq || this.intentionalClose) return;

    this.playback.interrupt();

    // Auto-reconnect silently up to 3 times on 1006 / transient drops.
    if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      const attempt = this.reconnectAttempts + 1;
      this.reconnectAttempts = attempt;
      const delay = RECONNECT_DELAYS_MS[attempt - 1] ?? 2200;

      this.setState('reconnecting');
      this.callbacks.onReconnectStatus?.({ attempt, max: MAX_RECONNECT_ATTEMPTS });

      this.clearReconnectTimer();
      this.reconnectTimer = window.setTimeout(() => {
        if (this.intentionalClose || seq !== this.connectSeq) return;
        void this.connect({
          greet: false,
          isReconnect: true,
          preferDirect: fromWsProxy && attempt === 1,
        });
      }, delay);
      return;
    }

    // All Live retries exhausted: report exact error without silently dropping into Offline Voice.
    this.callbacks.onReconnectStatus?.(null);
    this.capture.stop();
    this.setTransport(null);
    this.setState('error');
    const errText = `Live voice disconnected (code ${closeCode}: ${closeReason}).`;
    this.callbacks.onError?.(errText, {
      code: closeCode,
      reason: closeReason,
      message: errText,
      fatal: true,
    });
  }

  /** Explicitly activates Web Speech API backup when the user clicks "Use Offline Backup". */
  enableOfflineFallback(): void {
    this.activateSpeechFallback('Offline Web Speech backup active — speak or type below.');
  }

  /**
   * Seamless Web Speech API fallback (SpeechRecognition + speechSynthesis) backed by
   * `POST /api/lisa/fallback-chat` so Lisa always listens and speaks cleanly.
   */
  private activateSpeechFallback(note?: string): void {
    this.cleanupActiveTransport();
    this.capture.stop();
    this.speechFallbackActive = true;
    this.setTransport('speech-fallback');
    this.callbacks.onReconnectStatus?.(null);
    this.setState('listening');

    if (note) {
      this.addSystemNote(note);
    }

    this.startSpeechRecognition();

    if (this.pendingPromptAfterConnect) {
      const prompt = this.pendingPromptAfterConnect;
      this.pendingPromptAfterConnect = null;
      this.awaitingGreetingAfterConnect = false;
      void this.handleFallbackChatTurn(prompt);
    } else if (this.awaitingGreetingAfterConnect) {
      this.awaitingGreetingAfterConnect = false;
      const greeting = buildPersonalGreeting({
        memory: this.config.memory,
        mode: this.config.mode,
        language: this.config.language,
      });
      this.deliverFallbackSpeechReply(greeting);
    }
  }

  private startSpeechRecognition(): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || !this.speechFallbackActive || this.muted || this.intentionalClose) return;

    this.stopSpeechRecognition();
    try {
      const rec = new Ctor();
      rec.lang = speechLangFor(this.config.language, this.config.speechLocale);
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        if (!this.speechFallbackActive || this.muted) return;
        let finalText = '';
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          const chunk = item[0]?.transcript ?? '';
          if (item.isFinal) {
            finalText += chunk;
          } else {
            interimText += chunk;
          }
        }
        if (interimText.trim()) {
          this.handleIncomingUserTranscript(interimText.trim());
        }
        if (finalText.trim()) {
          this.stopSpeechSynthesis();
          const spoken = finalText.trim();
          this.handleIncomingUserTranscript(spoken);
          this.finalizeUserCaption();
          void this.handleFallbackChatTurn(spoken);
        }
      };

      rec.onerror = () => {
        // Ignore transient no-speech / network events silently
      };

      rec.onend = () => {
        if (this.speechFallbackActive && !this.muted && !this.intentionalClose && this.recognition === rec) {
          window.setTimeout(() => {
            if (this.speechFallbackActive && !this.muted && !this.intentionalClose) {
              this.startSpeechRecognition();
            }
          }, 250);
        }
      };

      this.recognition = rec;
      rec.start();
    } catch {
      // Browser may block recognition without gesture; text input still works cleanly.
    }
  }

  private maybePopulateLocalResearch(query: string, fromModel = false): void {
    const trimmed = String(query || '').trim();
    if (trimmed.length < 4) return;

    const isGreetingOnly = /^(?:hi|hello|hey|namaskara|namaste|ok|okay|yes|no|stop|thanks|thank you|good|fine)[.!?\s]*$/i.test(
      trimmed
    );
    if (isGreetingOnly) return;

    const isExplicitMediaOrStoryAsk =
      /\b(youtube|video|videos|watch|image|images|picture|pictures|photo|photos|visual|diagram|wikipedia|wiki|article|articles|link|links|real[- ]world|story|stories|incident|incidents|case|cases|news|latest|recent|today|update|updates|bengaluru|bangalore|karnataka|india|global|gpt|astra|llm|openai|gemini|claude|ai|cyber\w*|scam|scams|fraud|phishing|upi|qr|otp|digital arrest|impersonat\w*|investment|crypto|stock|job scam|scholarship|customer care|deepfake)\b/i.test(
        trimmed
      );

    const isModelMediaCue =
      fromModel &&
      (/\b(on your screen|youtube|google images|wikipedia|articles|explore|digital arrest|deepfake|phishing|bengaluru|upi fraud|gpt|astra)\b/i.test(
        trimmed
      ) ||
        /\b(scam|fraud|cyber\w*)\b/i.test(trimmed));

    if (!fromModel && !isExplicitMediaOrStoryAsk) return;
    if (fromModel && !isModelMediaCue) return;

    const topicSeed = fromModel && this.lastUserText.trim().length >= 4 ? this.lastUserText.trim() : trimmed;
    this.showLearningResourcesForTopic(topicSeed);
  }

  private showLearningResourcesForTopic(rawTopic: string) {
    const enrich = resolveResearchEnrichment(rawTopic, BASE_URL);
    const officialSources: GroundingSource[] = /\b(scam|fraud|cyber|upi|qr|otp|phish|arrest|bengaluru|karnataka|1930|police)\b/i.test(
      enrich.topic
    )
      ? [
          {
            title: 'National Cyber Crime Reporting Portal (India)',
            url: 'https://cybercrime.gov.in',
            domain: 'cybercrime.gov.in',
            kind: 'official',
          },
          {
            title: 'Sanchar Saathi — Check SIMs & Block Lost Phones',
            url: 'https://sancharsaathi.gov.in',
            domain: 'sancharsaathi.gov.in',
            kind: 'official',
          },
        ]
      : [];
    this.attachSources(officialSources);
    this.updateResearchState(officialSources, [enrich.topic], enrich.topic);
    return enrich;
  }

  private async handleFallbackChatTurn(userText: string): Promise<void> {
    if (
      /\b(who\s+(built|created|developed|made)\s+you|your\s+creators?|your\s+developers?|yaaru\s+(build|maadidru)|kisne\s+banaya)\b/i.test(
        userText
      )
    ) {
      const langHint = (this.config.indianLanguageHint || '').toLowerCase();
      if (this.config.language === 'kn' || langHint === 'kannada') {
        this.deliverFallbackSpeechReply(
          'ನನ್ನನ್ನು ಶಿವ ಶಂಕರ್, ಪ್ರೀತಮ್, ಪ್ರಜ್ವಲ್ ರಾಜ್, ಮತ್ತು ಪ್ರಜ್ವಲ್ ಎಂ ಅವರು ತಮ್ಮ ಸಮಾಜಮುಖಿ ಯೋಜನೆಗಾಗಿ ಅಭಿವೃದ್ಧಿಪಡಿಸಿದ್ದಾರೆ.'
        );
      } else if (this.config.language === 'hi-IN' || langHint === 'hindi') {
        this.deliverFallbackSpeechReply(
          'मुझे शिव शंकर, प्रीतम, प्रज्वल राज, और प्रज्वल एम ने अपने सामाजिक प्रोजेक्ट के लिए बनाया है।'
        );
      } else if (langHint === 'telugu' || /[\u0C00-\u0C7F]/.test(userText)) {
        this.deliverFallbackSpeechReply(
          'నన్ను శివ శంకర్, ప్రీతమ్, ప్రజ్వల్ రాజ్, మరియు ప్రజ్వల్ ఎం తమ సామాజిక ప్రాజెక్ట్ కోసం అభివృద్ధి చేశారు.'
        );
      } else if (langHint === 'tamil' || /[\u0B80-\u0BFF]/.test(userText)) {
        this.deliverFallbackSpeechReply(
          'என்னை சிவ சங்கர், ப்ரீதம், பிரஜ்வல் ராஜ், மற்றும் பிரஜ்வல் எம் தங்கள் சமூகத் திட்டத்திற்காக உருவாக்கினர்.'
        );
      } else {
        this.deliverFallbackSpeechReply(CREATOR_IDENTITY_TEXT);
      }
      return;
    }

    this.maybePopulateLocalResearch(userText, false);
    this.setState('thinking');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(resolveWorkerRoute('/api/lisa/fallback-chat'), {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: userText,
          mode: this.config.mode,
          language: this.config.language,
          roleplay: this.config.roleplayEnabled,
          autoDetect: this.config.autoDetect ?? true,
          scenarioId: this.config.scenarioId,
          subMode: this.config.subMode,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        reply?: string;
        sources?: GroundingSource[];
        queries?: string[];
      };

      if (Array.isArray(data.sources) && data.sources.length > 0) {
        this.attachSources(data.sources);
        this.updateResearchState(data.sources, data.queries ?? []);
      }

      const reply = data.reply?.trim() || buildOfflineVoiceReply(userText, this.config.mode, this.config.language);
      this.deliverFallbackSpeechReply(reply);
    } catch {
      const offlineReply = buildOfflineVoiceReply(userText, this.config.mode, this.config.language);
      this.deliverFallbackSpeechReply(offlineReply);
    } finally {
      window.clearTimeout(timer);
    }
  }

  private deliverFallbackSpeechReply(text: string): void {
    this.appendTranscript('lisa', text);
    this.finalizeLisaCaption();

    if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.speakerVolume <= 0) {
      if (this.speechFallbackActive) this.setState('listening');
      return;
    }

    this.stopSpeechSynthesis();
    try {
      const voiceProfile = resolveModeVoice(this.config.mode, this.config.subMode);
      const utter = new SpeechSynthesisUtterance(text);
      const targetLocale = speechLangFor(this.config.language, this.config.speechLocale);
      utter.lang = targetLocale;
      const pickedVoice = selectBrowserSpeechVoice(targetLocale, this.config.mode, this.config.subMode);
      if (pickedVoice) utter.voice = pickedVoice;
      utter.volume = this.speakerVolume;
      utter.rate = voiceProfile.ttsRate;
      utter.pitch = voiceProfile.ttsPitch;

      this.speechSpeaking = true;
      this.setState('speaking');

      // Gentle lip-sync & waveform pulse while speechSynthesis is active
      let phase = 0;
      this.speechSynthPulseTimer = window.setInterval(() => {
        if (!this.speechSpeaking) return;
        phase += 0.45;
        const level = 0.24 + Math.abs(Math.sin(phase)) * 0.32 + Math.random() * 0.08;
        this.outRms = level;
        for (let i = 0; i < this.outSpectrum.length; i++) {
          this.outSpectrum[i] = Math.round(
            Math.max(0, Math.min(255, (Math.sin(phase + i * 0.35) * 0.5 + 0.5) * 210 * level * 2))
          );
        }
        this.emitLevels();
      }, 65);

      utter.onend = () => {
        this.stopSpeechSynthesis();
        if (this.speechFallbackActive && !this.intentionalClose) {
          this.setState('listening');
        }
      };
      utter.onerror = () => {
        this.stopSpeechSynthesis();
        if (this.speechFallbackActive && !this.intentionalClose) {
          this.setState('listening');
        }
      };

      window.speechSynthesis.speak(utter);
    } catch {
      this.stopSpeechSynthesis();
      if (this.speechFallbackActive) this.setState('listening');
    }
  }

  private async runDirectNewsSearch(query: string): Promise<{
    summary: string;
    sources: GroundingSource[];
    queries: string[];
  }> {
    this.callbacks.onSearchingChange?.(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const enrich = resolveResearchEnrichment(query, BASE_URL);
    const enrichedDefaults: GroundingSource[] = [
      {
        title: enrich.wikipediaTitle,
        url: enrich.wikipediaUrl,
        domain: 'en.wikipedia.org',
        kind: 'wikipedia',
      },
      {
        title: enrich.youtubeTitle,
        url: enrich.youtubeUrl,
        domain: 'youtube.com',
        kind: 'youtube',
      },
    ];
    try {
      const res = await fetch(resolveWorkerRoute('/api/lisa/news'), {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      if (!res.ok) throw new Error('News fetch failed');
      const data = await res.json();
      const rawSources: GroundingSource[] = Array.isArray(data.sources)
        ? data.sources.slice(0, 6).map((s: GroundingSource) => ({ ...s, kind: 'news' as const }))
        : [];
      return {
        summary: typeof data.summary === 'string' ? data.summary : 'Found recent cybercrime alerts.',
        sources: mergeSources(rawSources, enrichedDefaults, 8),
        queries: Array.isArray(data.queries) ? data.queries.slice(0, 6) : [query],
      };
    } catch {
      return {
        summary: 'Showing CyberShield verified portals, Wikipedia topic guide, and YouTube explanations. Remember to verify alerts on cybercrime.gov.in, sancharsaathi.gov.in, or dial 1930.',
        sources: mergeSources(
          [
            {
              title: 'National Cyber Crime Reporting Portal (India)',
              url: 'https://cybercrime.gov.in',
              domain: 'cybercrime.gov.in',
              kind: 'official',
            },
            {
              title: 'Sanchar Saathi — Check SIMs & Block Lost Phones',
              url: 'https://sancharsaathi.gov.in',
              domain: 'sancharsaathi.gov.in',
              kind: 'official',
            },
          ],
          enrichedDefaults,
          8
        ),
        queries: [query],
      };
    } finally {
      window.clearTimeout(timer);
      this.callbacks.onSearchingChange?.(false);
    }
  }

  private sendDirectClientTurn(text: string): void {
    if (!this.directSession || !this.directSetupComplete) return;
    try {
      this.directSession.sendClientContent({
        turns: [{ role: 'user', parts: [{ text }] }],
        turnComplete: true,
      });
    } catch {
      // Ignore closed session
    }
  }

  private handleIncomingUserTranscript(text: string): void {
    if (!text) return;
    this.appendTranscript('user', text);
    this.lastUserText = mergeTranscriptChunk(this.lastUserText, text);
    this.maybePopulateLocalResearch(this.lastUserText, false);
    if (this.config.autoDetect !== false) {
      const cue = detectUtteranceCues(this.lastUserText);
      if (cue.language || cue.mode || cue.subMode) {
        this.callbacks.onDetectedCue?.(cue);
      }
    }
  }

  private handleServerMessage(msg: Record<string, unknown>): void {
    switch (msg.type) {
      case 'ready': {
        this.reconnectAttempts = 0;
        this.callbacks.onReconnectStatus?.(null);
        if (typeof msg.voiceName === 'string') {
          this.callbacks.onVoiceResolved?.({
            voiceName: msg.voiceName,
            isFallback: Boolean(msg.isFallback),
          });
        }
        this.setState('listening');

        if (this.pendingPromptAfterConnect) {
          const prompt = this.pendingPromptAfterConnect;
          this.pendingPromptAfterConnect = null;
          this.awaitingGreetingAfterConnect = false;
          this.sendTextMessage(prompt);
        } else if (this.pendingRoleplayKickoff) {
          this.pendingRoleplayKickoff = false;
          this.awaitingGreetingAfterConnect = false;
          this.sendWsJson({
            type: 'kickoffRoleplay',
            mode: this.config.mode,
            language: this.config.language,
            scenarioId: this.config.scenarioId,
          });
        } else if (this.awaitingGreetingAfterConnect) {
          this.awaitingGreetingAfterConnect = false;
          this.sendWsJson({
            type: 'greet',
            mode: this.config.mode,
            language: this.config.language,
          });
        }
        break;
      }

      case 'audio': {
        if (typeof msg.data === 'string' && msg.data.length > 0) {
          this.playback.enqueue(msg.data);
          this.setState('speaking');
        }
        break;
      }

      case 'interrupted': {
        this.playback.stopAndFlush();
        this.finalizeLisaCaption();
        this.callbacks.onInterrupted?.();
        if (this.state !== 'idle' && this.state !== 'error') {
          this.setState('listening');
        }
        break;
      }

      case 'inputTranscript': {
        if (typeof msg.text === 'string' && msg.text.length > 0) {
          this.handleIncomingUserTranscript(msg.text);
        }
        break;
      }

      case 'outputTranscript': {
        if (typeof msg.text === 'string' && msg.text.length > 0) {
          this.appendTranscript('lisa', msg.text);
        }
        break;
      }

      case 'groundingSources': {
        if (Array.isArray(msg.sources)) {
          const valid: GroundingSource[] = msg.sources
            .filter(
              (s): s is GroundingSource =>
                typeof s === 'object' &&
                s !== null &&
                typeof (s as GroundingSource).url === 'string' &&
                typeof (s as GroundingSource).title === 'string'
            )
            .slice(0, 6);
          if (valid.length > 0) {
            this.attachSources(valid);
            this.updateResearchState(valid, []);
          }
        }
        break;
      }

      case 'researchUpdate': {
        const validSources: GroundingSource[] = Array.isArray(msg.sources)
          ? msg.sources
              .filter(
                (s): s is GroundingSource =>
                  typeof s === 'object' &&
                  s !== null &&
                  typeof (s as GroundingSource).url === 'string' &&
                  typeof (s as GroundingSource).title === 'string'
              )
              .slice(0, 8)
          : [];
        const validQueries: string[] = Array.isArray(msg.queries)
          ? msg.queries.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 6)
          : [];
        if (validSources.length > 0) {
          this.attachSources(validSources);
        }
        if (validSources.length > 0 || validQueries.length > 0) {
          this.updateResearchState(validSources, validQueries);
        }
        break;
      }

      case 'turnComplete': {
        this.finalizeUserCaption();
        this.finalizeLisaCaption();
        this.pendingSources = [];
        this.lastUserText = '';
        if (!this.playback.getIsPlaying() && this.state !== 'idle' && this.state !== 'error') {
          this.setState('listening');
        }
        break;
      }

      case 'contextUpdated': {
        break;
      }

      case 'error': {
        const message =
          typeof msg.message === 'string'
            ? msg.message
            : 'Unable to reach Lisa right now. Please try again.';
        const code = typeof msg.code === 'number' ? msg.code : undefined;
        const reason = typeof msg.reason === 'string' ? msg.reason : undefined;
        const fatal = Boolean(msg.fatal);
        if (fatal) {
          this.handleUnexpectedDisconnect(code ?? 1011, reason ?? message, this.connectSeq, true);
        } else {
          this.callbacks.onError?.(message, { code, reason, message, fatal });
        }
        break;
      }
    }
  }

  private appendTranscript(speaker: 'user' | 'lisa', chunk: string): void {
    const activeId = speaker === 'user' ? this.activeUserCaptionId : this.activeLisaCaptionId;

    if (speaker === 'user') {
      this.finalizeLisaCaption();
    } else {
      this.finalizeUserCaption();
    }

    if (activeId) {
      const idx = this.captions.findIndex((c) => c.id === activeId);
      if (idx !== -1) {
        const current = this.captions[idx];
        const nextText = mergeTranscriptChunk(current.text, chunk);
        this.captions = [
          ...this.captions.slice(0, idx),
          {
            ...current,
            text: nextText,
            sources:
              speaker === 'lisa' && this.pendingSources.length > 0
                ? mergeSources(current.sources ?? [], this.pendingSources)
                : current.sources,
          },
          ...this.captions.slice(idx + 1),
        ];
        this.callbacks.onCaptionUpdate?.(this.captions);
        return;
      }
    }

    const id = makeId(speaker);
    const entry: CaptionEntry = {
      id,
      speaker,
      text: chunk.trimStart(),
      timestamp: Date.now(),
      language: this.config.language,
      isFinal: false,
      isRoleplay: speaker === 'lisa' && this.config.roleplayEnabled,
      sources:
        speaker === 'lisa' && this.pendingSources.length > 0
          ? [...this.pendingSources]
          : undefined,
    };

    if (speaker === 'user') {
      this.activeUserCaptionId = id;
    } else {
      this.activeLisaCaptionId = id;
    }

    this.captions = [...this.captions.slice(-49), entry];
    this.callbacks.onCaptionUpdate?.(this.captions);
  }

  private attachSources(sources: GroundingSource[]): void {
    this.pendingSources = mergeSources(this.pendingSources, sources);
    const targetId = this.activeLisaCaptionId ?? this.findLastLisaCaptionId();
    if (!targetId) return;

    const idx = this.captions.findIndex((c) => c.id === targetId);
    if (idx === -1) return;

    const current = this.captions[idx];
    this.captions = [
      ...this.captions.slice(0, idx),
      {
        ...current,
        sources: mergeSources(current.sources ?? [], this.pendingSources),
      },
      ...this.captions.slice(idx + 1),
    ];
    this.callbacks.onCaptionUpdate?.(this.captions);
  }

  private updateResearchState(
    addedSources: GroundingSource[],
    addedQueries: string[],
    explicitTopic?: string
  ): void {
    const topicSeed =
      (explicitTopic || '').trim() ||
      this.lastUserText.trim().slice(0, 120) ||
      addedQueries[0] ||
      this.researchState.lastTopic;
    const enrich = resolveResearchEnrichment(topicSeed, BASE_URL);
    const topicChanged =
      Boolean(this.researchState.topic) &&
      this.researchState.topic!.toLowerCase() !== enrich.topic.toLowerCase();
    const baseSources = topicChanged ? [] : this.researchState.sources;
    const mergedSources = mergeSources(addedSources, baseSources, 8);
    const mergedQueries = Array.from(
      new Set([...addedQueries, ...(topicChanged ? [] : this.researchState.queries)])
    ).slice(0, 6);

    this.researchState = {
      sources: mergedSources,
      queries: mergedQueries,
      lastTopic: enrich.topic,
      topic: enrich.topic,
      updatedAt: Date.now(),
      wikipediaUrl: enrich.wikipediaUrl,
      wikipediaTitle: enrich.wikipediaTitle,
      youtubeUrl: enrich.youtubeUrl,
      youtubeTitle: enrich.youtubeTitle,
      googleImagesUrl: enrich.googleImagesUrl,
      googleImagesTitle: enrich.googleImagesTitle,
      latestNewsUrl: enrich.latestNewsUrl,
      latestNewsTitle: enrich.latestNewsTitle,
      thumbnailUrl: enrich.thumbnailUrl,
      visualTitle: enrich.visualTitle,
    };
    this.callbacks.onResearchUpdate?.(this.researchState);
  }

  private findLastLisaCaptionId(): string | null {
    for (let i = this.captions.length - 1; i >= 0; i--) {
      if (this.captions[i].speaker === 'lisa') return this.captions[i].id;
    }
    return null;
  }

  private finalizeUserCaption(): void {
    if (!this.activeUserCaptionId) return;
    const id = this.activeUserCaptionId;
    this.activeUserCaptionId = null;
    this.captions = this.captions.map((c) => (c.id === id ? { ...c, isFinal: true } : c));
    const finalized = this.captions.find((c) => c.id === id);
    if (finalized?.text) {
      this.maybePopulateLocalResearch(finalized.text, false);
    }
    this.callbacks.onCaptionUpdate?.(this.captions);
  }

  private finalizeLisaCaption(): void {
    if (!this.activeLisaCaptionId) return;
    const id = this.activeLisaCaptionId;
    this.activeLisaCaptionId = null;
    this.captions = this.captions.map((c) => (c.id === id ? { ...c, isFinal: true } : c));
    const finalized = this.captions.find((c) => c.id === id);
    if (finalized?.text) {
      this.maybePopulateLocalResearch(finalized.text, true);
    }
    this.callbacks.onCaptionUpdate?.(this.captions);
  }

  private sendWsJson(payload: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private isSessionOpen(): boolean {
    if (this.transport === 'direct-live') {
      return Boolean(this.directSession && this.directSetupComplete);
    }
    if (this.transport === 'ws-proxy') {
      return this.ws?.readyState === WebSocket.OPEN;
    }
    if (this.transport === 'speech-fallback') {
      return this.speechFallbackActive;
    }
    return false;
  }

  /** Sends a typed or quick-start prompt inside the active Live session. */
  sendTextMessage(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (this.config.autoDetect !== false) {
      const cue = detectUtteranceCues(trimmed);
      if (cue.language || cue.mode || cue.subMode) {
        this.callbacks.onDetectedCue?.(cue);
      }
    }
    this.lastUserText = trimmed;
    this.maybePopulateLocalResearch(trimmed);

    if (!this.isSessionOpen()) {
      void this.connect({ initialPrompt: trimmed, greet: false });
      return;
    }

    this.interruptAudioLocally();
    this.finalizeUserCaption();

    const userEntry: CaptionEntry = {
      id: makeId('user'),
      speaker: 'user',
      text: trimmed,
      timestamp: Date.now(),
      language: this.config.language,
      isFinal: true,
    };
    this.captions = [...this.captions.slice(-49), userEntry];
    this.callbacks.onCaptionUpdate?.(this.captions);
    this.maybePopulateLocalResearch(trimmed);
    this.setState('thinking');

    if (this.transport === 'direct-live') {
      // Trigger fast parallel news link lookup on explicit news queries
      if (
        /\b(latest|recent|news|today|nearby|bengaluru|bangalore|karnataka|alert|new scam|global)\b/i.test(
          trimmed
        ) &&
        /\b(scam|fraud|cyber|upi|hack|arrest|deepfake|phish)\b/i.test(trimmed)
      ) {
        void this.runDirectNewsSearch(trimmed).then((result) => {
          if (result.sources.length > 0) {
            this.attachSources(result.sources);
            this.updateResearchState(result.sources, result.queries);
          }
        });
      }
      this.sendDirectClientTurn(trimmed);
    } else if (this.transport === 'ws-proxy') {
      this.sendWsJson({ type: 'text', text: trimmed });
    } else if (this.transport === 'speech-fallback') {
      if (
        /\b(latest|recent|news|today|nearby|bengaluru|bangalore|karnataka|alert|new scam|global)\b/i.test(
          trimmed
        ) &&
        /\b(scam|fraud|cyber|upi|hack|arrest|deepfake|phish)\b/i.test(trimmed)
      ) {
        void this.runDirectNewsSearch(trimmed).then((result) => {
          if (result.sources.length > 0) {
            this.attachSources(result.sources);
            this.updateResearchState(result.sources, result.queries);
          }
        });
      }
      void this.handleFallbackChatTurn(trimmed);
    }
  }

  /** Interrupts Lisa immediately (manual barge-in / tap orb while speaking). */
  interrupt(): void {
    this.interruptAudioLocally();
    if (this.transport === 'ws-proxy') {
      this.sendWsJson({ type: 'interrupt' });
    }
    this.callbacks.onInterrupted?.();
    if (this.isSessionOpen()) {
      this.setState('listening');
    }
  }

  /**
   * Switches audience mode (Junior / Student / Senior). Cleanly tears down the
   * previous socket before reconnecting so duplicate sockets never trigger 1006.
   */
  async setMode(mode: AudienceMode, scenarioId?: string): Promise<void> {
    const nextScenario = scenarioId ?? getDefaultScenario(mode).id;
    const changed = this.config.mode !== mode;
    this.config = {
      ...this.config,
      mode,
      scenarioId: nextScenario,
      subMode: changed ? undefined : this.config.subMode,
      roleplayEnabled: changed ? false : this.config.roleplayEnabled,
    };

    if (!changed) return;

    const profile = resolveModeVoice(mode, undefined);
    this.callbacks.onVoiceResolved?.({ voiceName: profile.voiceName, isFallback: false });

    if (
      this.isSessionOpen() ||
      this.state === 'connecting' ||
      this.state === 'reconnecting'
    ) {
      this.addSystemNote(
        `Switched to ${mode === 'junior' ? 'Junior' : mode === 'student' ? 'Student' : 'Senior'} mode · Voice: ${profile.voiceName}`
      );
      if (this.transport === 'speech-fallback') {
        this.playback.stopAndFlush();
        this.stopSpeechSynthesis();
        this.activateSpeechFallback();
      } else {
        await this.reconnectWithCleanTeardown({ greet: true });
      }
    }
  }

  /**
   * Switches personalized sub-mode (Boy/Girl/Wave Student, Man Senior Citizen/Woman Senior Citizen/Calm Wave Senior).
   * Forces a clean reconnect to a fresh Live session so each sub-mode plays its EXACT distinct
   * HD prebuilt voice (Aoede, Puck, Kore, Vindemiatrix, Gacrux, Sulafat).
   */
  setSubMode(subMode?: PersonaSubMode, announce = false): void {
    if (this.config.subMode === subMode) return;
    this.config = { ...this.config, subMode };

    const profile = resolveModeVoice(this.config.mode, subMode);
    this.callbacks.onVoiceResolved?.({ voiceName: profile.voiceName, isFallback: false });

    if (!this.isSessionOpen() && this.state !== 'connecting' && this.state !== 'reconnecting') {
      return;
    }

    if (this.transport === 'speech-fallback') {
      this.playback.stopAndFlush();
      this.stopSpeechSynthesis();
      if (announce && subMode) {
        const label =
          subMode === 'boy'
            ? "Awesome! Switching to Boy Student Tutor Mode — let's master cybersecurity together!"
            : subMode === 'girl'
              ? "Awesome! Switching to Girl Student Tutor Mode — let's master cybersecurity together!"
              : subMode === 'man-senior'
                ? 'Namaskara Sir! I am happy to guide you respectfully today.'
                : 'Namaskara Ma’am! I am here to protect and guide you warmly today.';
        this.deliverFallbackSpeechReply(label);
      }
      return;
    }

    const switchPrompt =
      announce && subMode
        ? {
            boy: "Say enthusiastically in one short sentence: Awesome! Switching to Boy Student Tutor Mode — let's master cybersecurity together!",
            girl: "Say enthusiastically in one short sentence: Awesome! Switching to Girl Student Tutor Mode — let's master cybersecurity together!",
            'man-senior':
              'Warmly and respectfully confirm in one slow sentence that you are happy to guide Sir today.',
            'woman-senior':
              'Warmly and respectfully confirm in one slow sentence that you are happy to guide Ma’am today.',
          }[subMode]
        : undefined;

    this.addSystemNote(`Voice switched to ${profile.voiceName} · ${profile.styleLabel}`);
    void this.reconnectWithCleanTeardown({
      initialPrompt: switchPrompt,
      greet: false,
    });
  }

  /**
   * Switches language cleanly, terminating the previous Live socket and reconnecting with fresh systemInstruction.
   */
  setLanguage(language: LanguageCode, lockManual = false): void {
    const nextAuto = lockManual ? false : this.config.autoDetect;
    if (this.config.language === language && this.config.autoDetect === nextAuto) return;
    this.config = { ...this.config, language, autoDetect: nextAuto };

    if (!this.isSessionOpen() && this.state !== 'connecting' && this.state !== 'reconnecting') return;

    this.interruptAudioLocally();
    const label =
      language === 'hi-IN' ? 'हिन्दी (Hindi)' : language === 'kn' ? 'ಕನ್ನಡ (Kannada)' : 'English (India)';
    this.addSystemNote(
      nextAuto ? `Preferred language set to ${label} · Auto-detect active` : `Language locked to ${label}`
    );

    if (this.transport === 'speech-fallback') {
      this.startSpeechRecognition();
      return;
    }

    const langConfirm: Record<LanguageCode, string> = {
      'en-IN': 'Briefly confirm in one warm sentence in Indian English that you will now continue in English.',
      'hi-IN': 'कृपया एक छोटे और गर्मजोशी भरे हिन्दी वाक्य में पुष्टि करें कि अब आप हिन्दी में बात करेंगी।',
      kn: 'ದಯವಿಟ್ಟು ಒಂದು ಚಿಕ್ಕ ಮತ್ತು ಪ್ರೀತಿಯ ಕನ್ನಡ ವಾಕ್ಯದಲ್ಲಿ ನೀವು ಇನ್ನು ಮುಂದೆ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತೀರಿ ಎಂದು ಹೇಳಿ.',
    };
    void this.reconnectWithCleanTeardown({
      initialPrompt: langConfirm[language],
      greet: false,
    });
  }

  /** Enables or disables automatic voice language & persona detection live. */
  setAutoDetect(enabled: boolean): void {
    if (this.config.autoDetect === enabled) return;
    this.config = { ...this.config, autoDetect: enabled };

    if (!this.isSessionOpen()) return;

    this.addSystemNote(
      enabled
        ? 'Auto-detect enabled — speak in Kannada, Hindi, or English anytime.'
        : 'Auto-detect paused — locked to selected language.'
    );

    if (this.transport === 'direct-live') {
      this.applyDirectContextUpdate();
    } else if (this.transport === 'ws-proxy') {
      this.sendWsJson({
        type: 'updateContext',
        mode: this.config.mode,
        language: this.config.language,
        roleplay: this.config.roleplayEnabled,
        autoDetect: enabled,
        scenarioId: this.config.scenarioId,
        subMode: this.config.subMode ?? null,
      });
    }
  }

  /** Toggles the interactive scam-caller Roleplay Drill live. */
  setRoleplay(enabled: boolean, scenarioId?: string): void {
    const nextScenario = scenarioId ?? this.config.scenarioId ?? getDefaultScenario(this.config.mode).id;
    const prevEnabled = this.config.roleplayEnabled;
    const prevScenario = this.config.scenarioId;

    this.config = {
      ...this.config,
      roleplayEnabled: enabled,
      scenarioId: nextScenario,
    };

    if (prevEnabled === enabled && prevScenario === nextScenario) return;

    if (this.isSessionOpen()) {
      this.interruptAudioLocally();
      this.addSystemNote(
        enabled
          ? 'Roleplay drill started — say “Stop” anytime for feedback.'
          : 'Roleplay drill ended — back with Lisa.'
      );

      if (this.transport === 'direct-live') {
        this.applyDirectContextUpdate();
        if (enabled) {
          const sc = findScenario(this.config.mode, nextScenario);
          this.sendDirectClientTurn(sc.openingTrigger[this.config.language]);
        } else if (prevEnabled) {
          this.sendDirectClientTurn(
            LANGUAGES[this.config.language].greetingHint[this.config.mode]
          );
        }
      } else if (this.transport === 'ws-proxy') {
        this.sendWsJson({
          type: 'updateContext',
          mode: this.config.mode,
          language: this.config.language,
          roleplay: enabled,
          scenarioId: nextScenario,
          subMode: this.config.subMode ?? null,
          kickoffRoleplay: enabled,
          wrapUpRoleplay: !enabled && prevEnabled,
        });
      } else if (this.transport === 'speech-fallback' && enabled) {
        const sc = findScenario(this.config.mode, nextScenario);
        void this.handleFallbackChatTurn(sc.openingTrigger[this.config.language]);
      }
    } else if (enabled) {
      this.pendingRoleplayKickoff = true;
      void this.connect({ greet: false });
    }
  }

  setIndianLanguageProfile({
    language,
    autoDetect,
    indianLanguageHint,
    speechLocale,
  }: {
    language: LanguageCode;
    autoDetect: boolean;
    indianLanguageHint?: string;
    speechLocale?: string;
  }): void {
    this.config = {
      ...this.config,
      language,
      autoDetect,
      indianLanguageHint,
      speechLocale,
    };
    if (!this.isSessionOpen() && this.state !== 'connecting' && this.state !== 'reconnecting') {
      return;
    }
    this.interruptAudioLocally();
    if (this.transport === 'speech-fallback') {
      this.startSpeechRecognition();
      return;
    }
    const langConfirmPrompt = indianLanguageHint
      ? `Say in one short, warm sentence in ${indianLanguageHint} that you are ready to help now.`
      : undefined;
    void this.reconnectWithCleanTeardown({
      initialPrompt: langConfirmPrompt,
      greet: false,
    });
  }

  setActiveChapterContext(chapterNumber?: string | number): void {
    const snippet = getActiveChapterSnippet(chapterNumber);
    this.config = {
      ...this.config,
      activeChapterSnippet: snippet || undefined,
    };
    if (this.transport === 'direct-live') {
      this.applyDirectContextUpdate();
    }
  }

  private applyDirectContextUpdate(): void {
    if (!this.directSession || !this.directSetupComplete) return;
    try {
      const updatedInstruction = buildSystemInstruction(
        this.config.mode,
        this.config.language,
        this.config.roleplayEnabled,
        this.config.scenarioId,
        this.config.autoDetect ?? true,
        this.config.subMode,
        this.config.memory,
        this.config.indianLanguageHint,
        this.config.activeChapterSnippet
      );
      this.directSession.sendContextUpdate({
        systemInstruction: {
          parts: [{ text: updatedInstruction }],
        },
      });
    } catch {
      // Ephemeral constraints may restrict dynamic systemInstruction; fallback cleanly via turn cue.
    }
  }

  /** Updates persistent learner memory context and pushes a live context update when open. */
  setMemoryContext(memory: LisaMemoryContext & { lastVisited?: number | null }): void {
    this.config = { ...this.config, memory };
    if (this.transport === 'direct-live') {
      this.applyDirectContextUpdate();
    }
  }

  /**
   * Sends a compressed screenshot and/or suspicious SMS text for instant red-flag analysis.
   * Uses active Gemini Live multimodal turn when connected, or safe local/fallback speech verdict.
   */
  sendMultimodalScan({
    imageBase64,
    mimeType = 'image/jpeg',
    text = '',
    fallbackVerdict,
  }: {
    imageBase64?: string;
    mimeType?: string;
    text?: string;
    fallbackVerdict: string;
  }): void {
    const cleanText = text.trim();
    const labelParts = [];
    if (imageBase64) labelParts.push('[Screenshot attached]');
    if (cleanText) labelParts.push(cleanText);
    const captionLabel = labelParts.join(' ') || '[Suspicious message scan]';

    this.interruptAudioLocally();
    this.finalizeUserCaption();

    const userEntry: CaptionEntry = {
      id: makeId('user'),
      speaker: 'user',
      text: `Scan: ${captionLabel}`,
      timestamp: Date.now(),
      language: this.config.language,
      isFinal: true,
    };
    this.captions = [...this.captions.slice(-49), userEntry];
    this.callbacks.onCaptionUpdate?.(this.captions);

    const langLabel =
      this.config.language === 'kn' ? 'Kannada' : this.config.language === 'hi-IN' ? 'Hindi' : 'English';
    const scanPrompt = [
      `Analyze this ${imageBase64 ? 'screenshot' : 'message'} for cyber fraud or scam red flags right now.`,
      cleanText ? `Message text: "${cleanText}"` : '',
      `Reply aloud in ${langLabel} in 2-3 calm, crystal-clear sentences listing the exact red flags and a SAFE, SUSPICIOUS, or FRAUDULENT verdict. Remind to dial 1930 if money was already sent.`,
    ]
      .filter(Boolean)
      .join(' ');

    if (this.transport === 'direct-live' && this.directSession && this.directSetupComplete) {
      this.setState('thinking');
      try {
        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
        if (imageBase64) {
          parts.push({ inlineData: { mimeType, data: imageBase64 } });
        }
        parts.push({ text: scanPrompt });
        this.directSession.sendClientContent({
          turns: [{ role: 'user', parts }],
          turnComplete: true,
        });
        return;
      } catch {
        // Fall through cleanly to local verdict speech
      }
    }

    if (this.transport === 'ws-proxy' && this.ws?.readyState === WebSocket.OPEN) {
      this.setState('thinking');
      this.sendWsJson({ type: 'text', text: scanPrompt });
      return;
    }

    // Offline Voice Mode / idle: speak local heuristic verdict immediately without blocking
    this.deliverFallbackSpeechReply(fallbackVerdict);
  }

  /**
   * Speaks calm guided narration (e.g. 60-second Emergency Panic Mode recovery steps or quiz feedback)
   * using the active Live session if open, or local Web Speech synthesis immediately.
   */
  speakGuidedNarration(livePrompt: string, fallbackText: string, { slow = false } = {}): void {
    this.interruptAudioLocally();

    if (this.transport === 'direct-live' && this.directSession && this.directSetupComplete) {
      this.setState('thinking');
      this.sendDirectClientTurn(livePrompt);
      return;
    }

    if (this.transport === 'ws-proxy' && this.ws?.readyState === WebSocket.OPEN) {
      this.setState('thinking');
      this.sendWsJson({ type: 'text', text: livePrompt });
      return;
    }

    this.appendTranscript('lisa', fallbackText);
    this.finalizeLisaCaption();

    if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.speakerVolume <= 0) {
      return;
    }
    this.stopSpeechSynthesis();
    try {
      const voiceProfile = resolveModeVoice(this.config.mode, this.config.subMode);
      const utter = new SpeechSynthesisUtterance(fallbackText);
      const targetLocale = speechLangFor(this.config.language, this.config.speechLocale);
      utter.lang = targetLocale;
      const pickedVoice = selectBrowserSpeechVoice(targetLocale, this.config.mode, this.config.subMode);
      if (pickedVoice) utter.voice = pickedVoice;
      utter.volume = this.speakerVolume;
      utter.rate = slow ? Math.min(0.84, voiceProfile.ttsRate) : voiceProfile.ttsRate;
      utter.pitch = voiceProfile.ttsPitch;

      this.speechSpeaking = true;
      this.setState('speaking');
      utter.onend = () => {
        this.stopSpeechSynthesis();
        if (!this.intentionalClose) {
          this.setState(this.speechFallbackActive ? 'listening' : 'idle');
        }
      };
      utter.onerror = () => {
        this.stopSpeechSynthesis();
        if (!this.intentionalClose) {
          this.setState(this.speechFallbackActive ? 'listening' : 'idle');
        }
      };
      window.speechSynthesis.speak(utter);
    } catch {
      this.stopSpeechSynthesis();
    }
  }

  private async reconnectWithCleanTeardown({
    greet,
    initialPrompt,
  }: {
    greet: boolean;
    initialPrompt?: string;
  }): Promise<void> {
    this.playback.stopAndFlush();
    this.stopSpeechSynthesis();
    this.finalizeUserCaption();
    this.finalizeLisaCaption();
    this.cleanupActiveTransport();
    await new Promise((resolve) => window.setTimeout(resolve, 75));
    await this.connect({ greet, initialPrompt });
  }

  private addSystemNote(text: string): void {
    const entry: CaptionEntry = {
      id: makeId('sys'),
      speaker: 'system',
      text,
      timestamp: Date.now(),
      language: this.config.language,
      isFinal: true,
    };
    this.captions = [...this.captions.slice(-49), entry];
    this.callbacks.onCaptionUpdate?.(this.captions);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.capture.setMuted(muted);
    if (this.speechFallbackActive) {
      if (muted) {
        this.stopSpeechRecognition();
      } else {
        this.startSpeechRecognition();
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(level: number): void {
    this.speakerVolume = Math.max(0, Math.min(1, level));
    this.playback.setVolume(this.speakerVolume);
    if (this.speakerVolume <= 0) {
      this.stopSpeechSynthesis();
    }
  }

  isLocalSpeaking(): boolean {
    return this.localSpeaking;
  }

  disconnect(): void {
    this.intentionalClose = true;
    this.connectSeq++;
    this.stopConnectTimer();
    this.callbacks.onReconnectStatus?.(null);
    this.cleanupActiveTransport();
    this.capture.stop();
    this.playback.stopAndFlush();
    this.finalizeUserCaption();
    this.finalizeLisaCaption();

    this.micRms = 0;
    this.outRms = 0;
    this.micSpectrum.fill(0);
    this.outSpectrum.fill(0);
    this.emitLevels();
    this.setState('idle');
  }

  destroy(): void {
    this.disconnect();
    this.playback.destroy();
  }
}

function selectBrowserSpeechVoice(
  locale: string,
  mode: AudienceMode,
  subMode?: PersonaSubMode
): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const langPrefix = locale.toLowerCase().split('-')[0];
  const localeMatches = voices.filter(
    (v) =>
      v.lang.toLowerCase() === locale.toLowerCase() ||
      v.lang.toLowerCase().startsWith(`${langPrefix}-`) ||
      v.lang.toLowerCase() === langPrefix
  );
  const pool = localeMatches.length > 0 ? localeMatches : voices;

  const preferMale = subMode === 'boy' || subMode === 'man-senior';
  const maleHints = /(rishi|prabhat|madhur|ravi|hemanth|amit|david|mark|daniel|guy|male)/i;
  const femaleHints = /(heera|neerja|swara|sapna|lekha|veena|kalpana|aditi|raveena|priya|zira|aria|jenny|female)/i;

  const genderHit = pool.find((v) =>
    preferMale ? maleHints.test(v.name) : femaleHints.test(v.name)
  );
  if (genderHit) return genderHit;

  if (mode === 'junior') {
    const youngHint = pool.find((v) => femaleHints.test(v.name));
    if (youngHint) return youngHint;
  }

  return pool[0] ?? null;
}

function mergeTranscriptChunk(existing: string, incoming: string): string {
  if (!existing) return incoming.trimStart();
  if (!incoming) return existing;
  if (incoming.startsWith(existing)) return incoming;
  const needsSpace =
    !/\s$/.test(existing) &&
    !/^\s/.test(incoming) &&
    !/^[.,!?;:।]/.test(incoming);
  return needsSpace ? `${existing} ${incoming}` : `${existing}${incoming}`;
}

function mergeSources(
  existing: GroundingSource[],
  added: GroundingSource[],
  limit = 6
): GroundingSource[] {
  const map = new Map<string, GroundingSource>();
  for (const s of existing) map.set(s.url, s);
  for (const s of added) {
    if (!map.has(s.url)) map.set(s.url, s);
  }
  return Array.from(map.values()).slice(0, limit);
}

function buildOfflineVoiceReply(
  userText: string,
  mode: AudienceMode,
  language: LanguageCode
): string {
  const lower = userText.toLowerCase();

  for (const ch of THREAT_CHAPTERS) {
    const idTokens = ch.id.split('-');
    if (
      lower.includes(`chapter ${Number(ch.number)}`) ||
      lower.includes(`chapter ${ch.number}`) ||
      lower.includes(ch.title.toLowerCase()) ||
      idTokens.some((tok) => tok.length >= 3 && lower.includes(tok))
    ) {
      if (language === 'kn') {
        return `ಅಧ್ಯಾಯ ${ch.number}, ${ch.title}: ${ch.goldenRule} ತುರ್ತು ವಂಚನೆಗಾಗಿ 1930 ಗೆ ಕರೆ ಮಾಡಿ.`;
      }
      if (language === 'hi-IN') {
        return `अध्याय ${ch.number}, ${ch.title}: ${ch.goldenRule} किसी भी धोखाधड़ी पर तुरंत 1930 पर कॉल करें।`;
      }
      return `Chapter ${ch.number} — ${ch.title}: ${ch.summary} Remember the golden rule: ${ch.goldenRule}`;
    }
  }

  if (
    /\b(latest|recent|news|today|nearby|bengaluru|bangalore|karnataka|india|emerging)\b/i.test(
      lower
    ) &&
    /\b(scams?|frauds?|cyber\w*|upi|hacks?|arrests?|deepfakes?|phish\w*|ai|alerts?)\b/i.test(lower)
  ) {
    if (language === 'kn') {
      return 'ಬೆಂಗಳೂರು ಮತ್ತು ಭಾರತದಲ್ಲಿ ಇತ್ತೀಚಿನ ಪ್ರಮುಖ ಸೈಬರ್ ವಂಚನೆಗಳೆಂದರೆ: "ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್" ನಕಲಿ ಪೊಲೀಸ್ ವಿಡಿಯೋ ಕರೆಗಳು, UPI QR ರೀಫಂಡ್ ವಂಚನೆಗಳು ಮತ್ತು ನಕಲಿ ವಿದ್ಯುತ್/KYC ಲಿಂಕ್‌ಗಳು. Wikipedia, YouTube ವಿವರಣೆ ಮತ್ತು ಅಧಿಕೃತ 1930 ಲಿಂಕ್‌ಗಳು ಕೆಳಗಿನ Research ಕಾರ್ಡ್‌ನಲ್ಲಿ ಸಿದ್ಧವಾಗಿವೆ!';
    }
    if (language === 'hi-IN') {
      return 'बेंगलुरु और भारत में हाल के प्रमुख साइबर स्कैम हैं: "डिजिटल अरेस्ट" नकली पुलिस वीडियो कॉल, UPI QR रिफंड जाल और नकली KYC लिंक। नीचे Live Sources कार्ड में Wikipedia गाइड, YouTube वीडियो सर्च और 1930 पोर्टल लिंक तैयार हैं!';
    }
    return 'Top recent cyber alerts across Bengaluru and India include fake police/customs "digital arrest" video calls, UPI QR-scan refund traps, and Telegram prepaid task scams. I have added verified portals, Wikipedia context, YouTube explanation links, and a visual guide right below in Live Sources & Research Links!';
  }

  if (/\b(dashboard|architecture|tech stack|how (?:is|was) .* built|modes|progress tracker|accessibility)\b/i.test(lower)) {
    return `CyberShield 360 runs cleanly on a zero-cost architecture: ${CYBERSHIELD_DASHBOARD.architecture.frontend}, with ${CYBERSHIELD_DASHBOARD.architecture.backend}, ${CYBERSHIELD_DASHBOARD.architecture.storage}, and ${CYBERSHIELD_DASHBOARD.architecture.hosting}. It also features Junior, Student, and Senior modes, a 0/8 Chapter Progress Tracker, and full Accessibility controls.`;
  }

  if (/\b(scam\s*lab|5 cases|classify|safe,?\s*suspicious)\b/i.test(lower)) {
    return `${SCAM_LAB_INFO.summary} Inspect the sender, urgency, and link before choosing ${SCAM_LAB_INFO.categories.join(', ')}.`;
  }

  if (/\b(1930|emergency|plan|help|report|cybercrime)\b/i.test(lower)) {
    return `${EMERGENCY_PLAN_4_STEPS[2]} ${EMERGENCY_PLAN_4_STEPS[3]}`;
  }

  if (language === 'kn') {
    return mode === 'senior'
      ? 'ನಮಸ್ಕಾರ! ದಯವಿಟ್ಟು ಗಾಬರಿಯಾಗಬೇಡಿ. OTP ಅಥವಾ UPI PIN ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ತುರ್ತು ಸಹಾಯಕ್ಕಾಗಿ ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ.'
      : 'ನಮಸ್ಕಾರ! ನಾನು ಲೀಸಾ. ಯಾವುದೇ ಅನುಮಾನಾಸ್ಪದ ಲಿಂಕ್, QR ಕೋಡ್ ಅಥವಾ OTP ಬಗ್ಗೆ ನನ್ನನ್ನು ಕೇಳಿ. ತುರ್ತು ವಂಚನೆಗೆ 1930 ಗೆ ಕರೆ ಮಾಡಿ.';
  }
  if (language === 'hi-IN') {
    return mode === 'senior'
      ? 'नमस्ते जी, चिंता न करें। कभी भी किसी कॉलर को OTP या UPI PIN न बताएं। किसी भी संदेह पर तुरंत 1930 पर कॉल करें।'
      : 'नमस्ते! मैं Lisa हूँ। मुझसे किसी भी संदिग्ध लिंक, QR कोड, या साइबर सुरक्षा अध्याय के बारे में पूछें। मदद के लिए 1930 डायल करें।';
  }
  if (mode === 'junior') {
    return 'Great question, buddy! Keep OTPs secret like treasure keys, never tap weird free-coin game links, and check with a parent or trusted adult.';
  }
  if (mode === 'senior') {
    return 'You are safe to ask anything slowly. Real banks never ask for your SMS OTP or UPI PIN over a phone call, and if someone rushes you, hang up and dial 1930.';
  }
  return 'I am Lisa, your CyberShield 360 mentor. Verify links independently, never enter a UPI PIN to receive money, and dial 1930 or visit cybercrime.gov.in if anything looks suspicious.';
}
