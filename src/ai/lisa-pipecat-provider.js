import { PipecatClient, RTVIEvent } from '@pipecat-ai/client-js';
import { SmallWebRTCTransport } from '@pipecat-ai/small-webrtc-transport';

/**
 * Isolated LISA Local Pipecat Voice Provider (POC)
 * ---------------------------------------------------------------------------
 * Connects LISA's Voice Studio to the local Python Pipecat + SmallWebRTC
 * server (`server/lisa_voice_agent/lisa_pipecat_server.py`) running:
 *   - Silero VAD + LocalSmartTurnAnalyzerV3
 *   - Faster-Whisper Small (CPU int8, EN / HI / KN)
 *   - Qwen2.5-1.5B-Instruct Q4_K_M via llama-server.exe
 *   - Cached Oomni/mithi-v1-edge (24 kHz ONNX streaming)
 */

const DEFAULT_PIPECAT_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_LISA_PIPECAT_URL) ||
  'http://127.0.0.1:7860';

export async function checkPipecatServerHealth(serverUrl = DEFAULT_PIPECAT_URL) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    const resp = await fetch(`${serverUrl.replace(/\/$/, '')}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!resp.ok) {
      return { ok: false, error: `HTTP ${resp.status}` };
    }
    const data = await resp.json();
    return { ok: data?.status === 'ok', info: data };
  } catch (err) {
    return { ok: false, error: err?.message || 'Pipecat local voice server unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

export function createLisaPipecatProvider(callbacks = {}) {
  const {
    onStateChange = () => {},
    onCaption = () => {},
    onTranscriptTurn = () => {},
    onAudioLevel = () => {},
    onConnectionStatus = () => {},
    onError = () => {},
  } = callbacks;

  let client = null;
  let audioEl = null;
  let audioCtx = null;
  let analyser = null;
  let meterRafId = 0;
  let volume = 0.9;
  let muted = false;
  let active = false;
  let speaking = false;
  let assistantBuffer = '';
  let lastAssistantText = '';

  function stopMeterLoop() {
    if (meterRafId) {
      cancelAnimationFrame(meterRafId);
      meterRafId = 0;
    }
    onAudioLevel(0);
    if (audioCtx) {
      try {
        audioCtx.close();
      } catch {
        // ignore close errors
      }
      audioCtx = null;
    }
    analyser = null;
  }

  function startAudioTrackMeter(track) {
    stopMeterLoop();
    if (!track || typeof window === 'undefined') return;
    try {
      const stream = new MediaStream([track]);
      if (!audioEl) {
        audioEl = document.createElement('audio');
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.style.display = 'none';
        document.body.appendChild(audioEl);
      }
      audioEl.srcObject = stream;
      audioEl.volume = volume;
      audioEl.play().catch(() => {});

      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
      const src = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!analyser || !active) {
          onAudioLevel(0);
          return;
        }
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / buf.length);
        onAudioLevel(Math.min(1, rms * 3.8));
        meterRafId = requestAnimationFrame(tick);
      };
      meterRafId = requestAnimationFrame(tick);
    } catch {
      onAudioLevel(0);
    }
  }

  function cleanupMedia() {
    stopMeterLoop();
    if (audioEl) {
      try {
        const stream = audioEl.srcObject;
        if (stream && typeof stream.getTracks === 'function') {
          stream.getTracks().forEach((t) => t.stop());
        }
        audioEl.srcObject = null;
        audioEl.remove();
      } catch {
        // ignore cleanup errors
      }
      audioEl = null;
    }
  }

  async function startConversation(options = {}) {
    const {
      hasConsent = false,
      audienceMode = 'student',
      language = 'en',
      speed = 1.0,
      initialVolume = 0.9,
      serverUrl = DEFAULT_PIPECAT_URL,
    } = options;

    if (!hasConsent) {
      return { ok: false, error: 'Microphone consent required.' };
    }

    await stopConversation({ nextState: 'idle' });
    volume = Number(initialVolume ?? 0.9);
    muted = false;
    assistantBuffer = '';

    onConnectionStatus('connecting');
    onStateChange('thinking');

    const health = await checkPipecatServerHealth(serverUrl);
    if (!health.ok) {
      onConnectionStatus('offline');
      onStateChange('error');
      const msg = `Local Pipecat server is not running at ${serverUrl} (${health.error}).`;
      onError(msg);
      return { ok: false, error: msg };
    }

    try {
      const transport = new SmallWebRTCTransport();
      client = new PipecatClient({
        transport,
        enableMic: true,
        enableCam: false,
        callbacks: {
          onConnected: () => {
            active = true;
            onConnectionStatus('connected');
            onStateChange('listening');
          },
          onBotReady: () => {
            active = true;
            onConnectionStatus('connected');
            onStateChange('listening');
          },
          onDisconnected: () => {
            active = false;
            speaking = false;
            cleanupMedia();
            onConnectionStatus('ready');
            onStateChange('idle');
          },
          onUserStartedSpeaking: () => {
            if (speaking) {
              speaking = false;
              onCaption({ role: 'assistant', text: assistantBuffer, interrupted: true });
            }
            onStateChange('listening');
          },
          onUserStoppedSpeaking: () => {
            if (active && !speaking) {
              onStateChange('thinking');
            }
          },
          onUserTranscript: (data) => {
            if (data?.final && data?.text) {
              const text = data.text.trim();
              onCaption({ role: 'user', text, interrupted: false });
              onTranscriptTurn({ role: 'user', text, timestamp: Date.now(), interrupted: false });
              onStateChange('thinking');
            }
          },
          onBotStartedSpeaking: () => {
            speaking = true;
            assistantBuffer = '';
            onStateChange('speaking');
          },
          onBotStoppedSpeaking: () => {
            speaking = false;
            if (assistantBuffer.trim()) {
              lastAssistantText = assistantBuffer.trim();
              onTranscriptTurn({
                role: 'assistant',
                text: lastAssistantText,
                timestamp: Date.now(),
                interrupted: false,
              });
            }
            if (active) {
              onStateChange('listening');
            }
          },
          onBotOutput: (data) => {
            if (data?.text) {
              assistantBuffer = assistantBuffer
                ? `${assistantBuffer} ${data.text}`.replace(/\s+/g, ' ').trim()
                : data.text.trim();
              onCaption({ role: 'assistant', text: assistantBuffer, interrupted: false });
            }
          },
          onTrackStarted: (track, participant) => {
            if (track?.kind === 'audio' && participant && !participant.local) {
              startAudioTrackMeter(track);
            }
          },
          onError: (err) => {
            const msg = err?.message || err?.error || 'Pipecat WebRTC error';
            onError(msg);
          },
        },
      });

      client.on(RTVIEvent.BotInterrupted, () => {
        speaking = false;
        onCaption({ role: 'assistant', text: assistantBuffer, interrupted: true });
        onStateChange('listening');
      });

      await client.startBotAndConnect({
        endpoint: `${serverUrl.replace(/\/$/, '')}/api/start`,
        requestData: {
          audienceMode,
          language,
          voice: 'ahana',
          speed: Number(speed || 1.0),
        },
      });

      active = true;
      return { ok: true };
    } catch (err) {
      active = false;
      cleanupMedia();
      if (client) {
        try {
          await client.disconnect();
        } catch {
          // ignore
        }
        client = null;
      }
      const msg = err?.message || 'Unable to start Pipecat WebRTC voice session.';
      onConnectionStatus('error');
      onStateChange('error');
      onError(msg);
      return { ok: false, error: msg };
    }
  }

  async function stopConversation({ nextState = 'idle' } = {}) {
    active = false;
    speaking = false;
    const current = client;
    client = null;
    if (current) {
      try {
        const localTrack = current.transport?.tracks()?.local?.audio;
        if (localTrack) localTrack.stop();
      } catch {
        // ignore
      }
      try {
        await current.disconnect();
      } catch {
        // ignore
      }
    }
    cleanupMedia();
    onConnectionStatus('ready');
    onStateChange(nextState);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (client) {
      try {
        client.enableMic(!muted);
      } catch {
        // ignore
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function setVolume(nextVolume) {
    volume = Math.max(0, Math.min(1, Number(nextVolume ?? 0.9)));
    if (audioEl) {
      audioEl.volume = volume;
    }
  }

  function hasActiveSession() {
    return active;
  }

  function getLastAssistantText() {
    return lastAssistantText;
  }

  return {
    startConversation,
    stopConversation,
    setMuted,
    isMuted,
    setVolume,
    hasActiveSession,
    getLastAssistantText,
  };
}
