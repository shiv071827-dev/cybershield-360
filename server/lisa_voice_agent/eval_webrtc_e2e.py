"""End-to-end live WebRTC verification of upgraded Pipecat LISA server (RTVIObserver, no empty-turn misfire, barge-in & disconnect recovery)."""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
import time
import urllib.request
import wave
from fractions import Fraction
from pathlib import Path

os.environ["NO_PROXY"] = "127.0.0.1,localhost"
os.environ["no_proxy"] = "127.0.0.1,localhost"

import av
import numpy as np
from aiortc import AudioStreamTrack, RTCPeerConnection, RTCSessionDescription

BENCH_DIR = Path(__file__).resolve().parent / "benchmarks"
LOG_PATH = BENCH_DIR / "eval_webrtc_server.log"
OUT_PATH = BENCH_DIR / "eval_webrtc_results.json"


class ScriptedAudioTrack(AudioStreamTrack):
    """Pushes 20ms 16kHz mono PCM frames cleanly from queued audio arrays or silence."""

    kind = "audio"

    def __init__(self, sample_rate: int = 16000):
        super().__init__()
        self.sample_rate = sample_rate
        self.samples_per_frame = int(sample_rate * 0.02)
        self._queue: list[np.ndarray] = []
        self._pts = 0
        self._start_t = None

    def enqueue_wav(self, wav_path: Path):
        with wave.open(str(wav_path), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
            pcm = np.frombuffer(raw, dtype=np.int16)
            if wf.getnchannels() > 1:
                pcm = pcm[:: wf.getnchannels()]
            if wf.getframerate() != self.sample_rate:
                ratio = self.sample_rate / wf.getframerate()
                idx = np.arange(0, len(pcm) * ratio) / ratio
                idx = np.clip(idx.astype(int), 0, len(pcm) - 1)
                pcm = pcm[idx]
        for i in range(0, len(pcm), self.samples_per_frame):
            chunk = pcm[i : i + self.samples_per_frame]
            if len(chunk) < self.samples_per_frame:
                chunk = np.pad(chunk, (0, self.samples_per_frame - len(chunk)))
            self._queue.append(chunk)
        # 1.2s trailing silence for Silero VAD endpointing
        silence = np.zeros(self.samples_per_frame, dtype=np.int16)
        for _ in range(60):
            self._queue.append(silence)

    async def recv(self) -> av.AudioFrame:
        if self._start_t is None:
            self._start_t = time.perf_counter()
        target = self._start_t + (self._pts / self.sample_rate)
        delay = target - time.perf_counter()
        if delay > 0:
            await asyncio.sleep(delay)

        pcm = self._queue.pop(0) if self._queue else np.zeros(self.samples_per_frame, dtype=np.int16)
        frame = av.AudioFrame.from_ndarray(pcm.reshape(1, -1), format="s16", layout="mono")
        frame.sample_rate = self.sample_rate
        frame.pts = self._pts
        frame.time_base = Fraction(1, self.sample_rate)
        self._pts += self.samples_per_frame
        return frame


def _http_json(url: str, payload: dict | None = None, method: str | None = None) -> dict:
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method=method or ("POST" if payload is not None else "GET"),
    )
    with opener.open(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


async def run_webrtc_session(base_url: str) -> dict:
    start_res = _http_json(f"{base_url}/api/start", {"audienceMode": "student", "language": "en", "voice": "ahana", "speed": 1.0})
    pc = RTCPeerConnection()
    mic = ScriptedAudioTrack(16000)
    pc.addTrack(mic)

    rtvi_events: list[dict] = []
    rx_audio_frames = 0
    bot_speaking_started = asyncio.Event()
    bot_finished_turn = asyncio.Event()

    @pc.on("track")
    def on_track(track):
        if track.kind != "audio":
            return

        async def drain():
            nonlocal rx_audio_frames
            while True:
                try:
                    await track.recv()
                    rx_audio_frames += 1
                except Exception:
                    break

        asyncio.create_task(drain())

    channel = pc.createDataChannel("rtvi-datachannel")

    @channel.on("open")
    def on_open():
        channel.send(json.dumps({"id": "client-ready-1", "label": "rtvi-ai", "type": "client-ready", "data": {"version": "1.0.0"}}))

    @channel.on("message")
    def on_message(msg):
        try:
            ev = json.loads(msg)
        except Exception:
            return
        t = ev.get("type", "")
        rtvi_events.append({"type": t, "data": ev.get("data")})
        if t in ("bot-started-speaking", "bot-tts-started"):
            bot_speaking_started.set()
        elif t in ("bot-stopped-speaking", "bot-tts-stopped"):
            bot_finished_turn.set()

    offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    while pc.iceGatheringState != "complete":
        await asyncio.sleep(0.05)

    answer = _http_json(
        start_res["webrtcUrl"],
        {"sdp": pc.localDescription.sdp, "type": pc.localDescription.type},
    )
    await pc.setRemoteDescription(RTCSessionDescription(sdp=answer["sdp"], type=answer["type"]))

    # Wait for channel open + bot-ready
    await asyncio.sleep(2.0)

    # Turn 1: send prompt_en.wav
    mic.enqueue_wav(BENCH_DIR / "prompt_en.wav")
    try:
        await asyncio.wait_for(bot_speaking_started.wait(), timeout=22.0)
    except asyncio.TimeoutError:
        pass

    # Barge-in right after 0.6s of bot audio!
    await asyncio.sleep(0.6)
    bot_speaking_started.clear()
    bot_finished_turn.clear()
    mic.enqueue_wav(BENCH_DIR / "prompt_en_followup.wav")
    try:
        await asyncio.wait_for(bot_speaking_started.wait(), timeout=22.0)
        await asyncio.wait_for(bot_finished_turn.wait(), timeout=15.0)
    except asyncio.TimeoutError:
        pass

    await asyncio.sleep(1.0)
    metrics = _http_json(f"{base_url}/api/metrics")
    health = _http_json(f"{base_url}/health")

    await pc.close()
    await asyncio.sleep(1.2)
    health_after_disconnect = _http_json(f"{base_url}/health")

    return {
        "rx_audio_frames": rx_audio_frames,
        "rtvi_event_types": [e["type"] for e in rtvi_events],
        "rtvi_sample_events": rtvi_events[:12],
        "metrics": metrics,
        "health_active": health,
        "health_after_disconnect": health_after_disconnect,
    }


def main():
    venv_py = Path(__file__).resolve().parent / ".venv" / "Scripts" / "python.exe"
    BENCH_DIR.mkdir(parents=True, exist_ok=True)
    log_f = open(LOG_PATH, "w", encoding="utf-8")
    proc = subprocess.Popen(
        [
            str(venv_py),
            "-m",
            "server.lisa_voice_agent.lisa_pipecat_server",
            "--host",
            "127.0.0.1",
            "--port",
            "7861",
            "--llama-port",
            "8083",
        ],
        stdout=log_f,
        stderr=subprocess.STDOUT,
        text=True,
    )
    try:
        base_url = "http://127.0.0.1:7861"
        deadline = time.time() + 45.0
        ready = False
        while time.time() < deadline:
            if proc.poll() is not None:
                raise RuntimeError(f"Server exited early: {proc.returncode}")
            try:
                h = _http_json(f"{base_url}/health")
                if h.get("status") == "ok":
                    ready = True
                    break
            except Exception:
                pass
            time.sleep(0.6)
        if not ready:
            raise TimeoutError("Pipecat server did not become healthy within 45s")

        result = asyncio.run(run_webrtc_session(base_url))
        log_f.flush()
        log_text = LOG_PATH.read_text(encoding="utf-8", errors="replace")
        result["server_log_checks"] = {
            "rtvi_observer_missing_error": "no RTVIObserver in observers" in log_text,
            "empty_user_turn_warnings": log_text.count("Empty user turn"),
            "interruption_logs": log_text.count("InterruptionFrame"),
        }
        OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps({
            "rx_audio_frames": result["rx_audio_frames"],
            "rtvi_event_count": len(result["rtvi_event_types"]),
            "rtvi_types_unique": sorted(set(result["rtvi_event_types"])),
            "interruption_count": result["metrics"].get("interruption_count"),
            "turns": result["metrics"].get("turns"),
            "conversation_state": result["metrics"].get("conversation_state"),
            "server_log_checks": result["server_log_checks"],
            "totalVoiceRssMB": result["health_active"].get("totalVoiceRssMB"),
        }, indent=2))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=6)
        except subprocess.TimeoutExpired:
            proc.kill()
        log_f.close()


if __name__ == "__main__":
    main()
