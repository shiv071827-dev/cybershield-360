"""Comprehensive benchmark & live WebRTC loopback suite for CYBERSHIELD 360 LISA Pipecat POC."""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from typing import Any

import av
import httpx
import numpy as np
import psutil
import soundfile as sf
from aiortc import MediaStreamTrack, RTCPeerConnection, RTCSessionDescription

from server.lisa_voice_agent.lisa_prompts import CHAPTER_SUMMARIES, build_lisa_voice_system_prompt
from server.lisa_voice_agent.mithi_edge_tts import MITHI_SAMPLE_RATE, MithiEdgeEngine

ROOT = Path(__file__).resolve().parents[2]
AGENT_DIR = ROOT / "server" / "lisa_voice_agent"
BENCH_DIR = AGENT_DIR / "benchmarks"
BENCH_DIR.mkdir(parents=True, exist_ok=True)


def dir_size_bytes(path: Path) -> int:
    if not path.exists():
        return 0
    if path.is_file():
        return path.stat().st_size
    total = 0
    stack = [str(path)]
    while stack:
        cur = stack.pop()
        try:
            with os.scandir(cur) as it:
                for entry in it:
                    try:
                        if entry.is_file(follow_symlinks=False):
                            total += entry.stat(follow_symlinks=False).st_size
                        elif entry.is_dir(follow_symlinks=False):
                            stack.append(entry.path)
                    except OSError:
                        pass
        except OSError:
            pass
    return total


def read_cpu_temp_celsius() -> str:
    try:
        out = subprocess.check_output(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction Stop | Select-Object -First 1 -ExpandProperty CurrentTemperature",
            ],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=5,
        ).strip()
        if out and out.isdigit():
            celsius = (int(out) / 10.0) - 273.15
            return f"{celsius:.1f} C"
    except Exception:
        pass
    return "Unavailable (WMI thermal sensor requires elevated admin / not exposed)"


def resample_to_16k_int16(wav_path: Path) -> np.ndarray:
    audio, sr = sf.read(str(wav_path), dtype="float32")
    if audio.ndim > 1:
        audio = audio[:, 0]
    if sr != 16000:
        old_n = len(audio)
        new_n = int(round(old_n * 16000 / sr))
        x_old = np.linspace(0, 1, old_n, endpoint=False)
        x_new = np.linspace(0, 1, new_n, endpoint=False)
        audio = np.interp(x_new, x_old, audio).astype(np.float32)
    return (np.clip(audio, -1.0, 1.0) * 32767.0).astype("<i2")


class ScriptedSpeechTrack(MediaStreamTrack):
    """Emits queued 20ms 48kHz stereo/mono AudioFrames cleanly for aiortc WebRTC input testing."""

    kind = "audio"

    def __init__(self, sample_rate: int = 16000):
        super().__init__()
        self.sample_rate = sample_rate
        self.frame_samples = int(sample_rate * 0.02)  # 20 ms -> 320 samples @ 16kHz
        self._queue: list[np.ndarray] = []
        self._pts = 0
        self._t0: float | None = None

    def enqueue_pcm(self, pcm16: np.ndarray, trailing_silence_sec: float = 1.1):
        for i in range(0, len(pcm16), self.frame_samples):
            chunk = pcm16[i : i + self.frame_samples]
            if len(chunk) < self.frame_samples:
                chunk = np.pad(chunk, (0, self.frame_samples - len(chunk)))
            self._queue.append(chunk)
        sil_frames = int(round(trailing_silence_sec / 0.02))
        zeros = np.zeros(self.frame_samples, dtype=np.int16)
        for _ in range(sil_frames):
            self._queue.append(zeros)

    def clear_queue(self):
        self._queue.clear()

    async def recv(self) -> av.AudioFrame:
        if self._t0 is None:
            self._t0 = time.perf_counter()
        target_t = self._t0 + (self._pts / self.sample_rate)
        now = time.perf_counter()
        if target_t > now:
            await asyncio.sleep(target_t - now)

        samples = self._queue.pop(0) if self._queue else np.zeros(self.frame_samples, dtype=np.int16)
        frame = av.AudioFrame(format="s16", layout="mono", samples=self.frame_samples)
        frame.sample_rate = self.sample_rate
        frame.pts = self._pts
        self._pts += self.frame_samples
        frame.planes[0].update(samples.astype("<i2").tobytes())
        return frame


def benchmark_qwen_subjects(llm_url: str) -> dict[str, Any]:
    client = httpx.Client(base_url=llm_url, timeout=60.0)
    prompts = [
        ("ch1_phishing", "en", "student", "I got an SMS saying my bank KYC expires tonight with a bit.ly link. What should I do?"),
        ("ch2_upi_qr", "en", "senior", "A buyer on OLX sent me a QR code and asked me to scan it and enter my UPI PIN to receive 2000 rupees."),
        ("ch3_fake_care", "en", "student", "I searched Google for courier helpline and the person asked me to pay 5 rupees via a link or call them back."),
        ("ch4_job_scam", "en", "student", "An email offers a remote internship with 25000 stipend if I pay a 999 rupee verification fee first."),
        ("ch5_otp_remote", "en", "junior", "Someone from game support asked me to install QuickSupport and read out the six digit OTP on my phone."),
        ("ch6_impersonation", "en", "senior", "My friend's photo appeared on a new WhatsApp number asking for 5000 urgently for a hospital bill."),
        ("ch7_investment", "en", "student", "A Telegram group promises to double my money in 3 days if I finish prepaid VIP tasks."),
        ("ch8_ai_arrest", "en", "senior", "A man in police uniform on WhatsApp video says I am under digital arrest and must transfer money for bail."),
        ("lang_hi", "hi", "student", "मुझे एक अनजान नंबर से कॉल आया जो केवाईसी अपडेट के लिए ओटीपी मांग रहा है, मैं क्या करूं?"),
        ("lang_kn", "kn", "senior", "ನನಗೆ ಯಾರೋ ಕರೆ ಮಾಡಿ ಬ್ಯಾಂಕ್ ಖಾತೆ ಅಪ್‌ಡೇಟ್ ಮಾಡಲು ಓಟಿಪಿ ಕೇಳುತ್ತಿದ್ದಾರೆ, ಏನು ಮಾಡಬೇಕು?"),
    ]

    results = []
    for tag, lang, aud, user_msg in prompts:
        sys_prompt = build_lisa_voice_system_prompt(audience_mode=aud, language=lang)
        t0 = time.perf_counter()
        ttft_ms = None
        chunks = []
        tok_count = 0
        with client.stream(
            "POST",
            "/chat/completions",
            json={
                "model": "qwen2.5-1.5b-instruct-q4_k_m",
                "messages": [
                    {"role": "system", "content": sys_prompt},
                    {"role": "user", "content": user_msg},
                ],
                "temperature": 0.3,
                "max_tokens": 130,
                "stream": True,
            },
        ) as resp:
            resp.raise_for_status()
            for line in resp.iter_lines():
                if not line or not line.startswith("data: "):
                    continue
                payload = line[6:].strip()
                if payload == "[DONE]":
                    break
                data = json.loads(payload)
                delta = data["choices"][0].get("delta", {}).get("content") or ""
                if delta:
                    if ttft_ms is None:
                        ttft_ms = (time.perf_counter() - t0) * 1000.0
                    chunks.append(delta)
                    tok_count += 1
        total_ms = (time.perf_counter() - t0) * 1000.0
        answer = "".join(chunks).strip()
        gen_s = max(0.001, (total_ms - (ttft_ms or 0.0)) / 1000.0)
        tps = tok_count / gen_s
        results.append(
            {
                "id": tag,
                "lang": lang,
                "audience": aud,
                "ttft_ms": round(ttft_ms or total_ms, 1),
                "total_ms": round(total_ms, 1),
                "chunks_approx_tokens": tok_count,
                "approx_tok_per_sec": round(tps, 1),
                "answer": answer,
            }
        )

    # Multi-turn context test
    conv = [
        {"role": "system", "content": build_lisa_voice_system_prompt("student", "en")},
        {"role": "user", "content": "I scanned a fake QR code and lost 3000 rupees two minutes ago."},
    ]
    r1 = client.post(
        "/chat/completions",
        json={"model": "qwen2.5-1.5b-instruct-q4_k_m", "messages": conv, "temperature": 0.3, "max_tokens": 110},
    ).json()["choices"][0]["message"]["content"]
    conv.append({"role": "assistant", "content": r1})
    conv.append({"role": "user", "content": "Which website and helpline should I use first for that amount I just lost?"})
    r2 = client.post(
        "/chat/completions",
        json={"model": "qwen2.5-1.5b-instruct-q4_k_m", "messages": conv, "temperature": 0.3, "max_tokens": 110},
    ).json()["choices"][0]["message"]["content"]

    return {"single_turns": results, "followup_test": {"turn1": r1, "turn2": r2}}


def benchmark_whisper_samples(mithi_dir: Path) -> dict[str, Any]:
    from faster_whisper import WhisperModel

    engine = MithiEdgeEngine(onnx_dir=mithi_dir, threads=4)
    samples = [
        ("en", "Can I trust an SMS link asking me to verify my bank KYC urgently?"),
        ("en_followup", "Which official helpline number and website should I use if I clicked that SMS link?"),
        ("hi", "मेरा बैंक खाता बंद होने का मैसेज आया है, क्या मुझे लिंक पर क्लिक करना चाहिए?"),
        ("kn", "ನನಗೆ ಯುಪಿಐ ಪಿನ್ ಹಾಕಿ ಹಣ ಪಡೆಯಲು ಕ್ಯೂಆರ್ ಕೋಡ್ ಕಳುಹಿಸಿದ್ದಾರೆ, ಇದು ಸುರಕ್ಷಿತವೇ?"),
        ("en_barge", "Stop talking, wait, tell me about cybercrime helpline 1930 instead."),
    ]
    wav_paths: dict[str, Path] = {}
    tts_metrics: dict[str, Any] = {}
    for key, txt in samples:
        lang = key.split("_")[0]
        t0 = time.perf_counter()
        first_ms = None
        pcm_parts = []
        for c in engine.synthesize_stream(txt, lang=lang, voice="ahana"):
            if first_ms is None:
                first_ms = (time.perf_counter() - t0) * 1000.0
            pcm_parts.append(np.frombuffer(c, dtype="<i2"))
        pcm = np.concatenate(pcm_parts)
        out_path = BENCH_DIR / f"prompt_{key}.wav"
        sf.write(str(out_path), pcm, MITHI_SAMPLE_RATE)
        wav_paths[key] = out_path
        tts_metrics[key] = {
            "text": txt,
            "first_audio_ms": round(first_ms or 0.0, 1),
            "total_ms": round((time.perf_counter() - t0) * 1000.0, 1),
            "audio_sec": round(len(pcm) / MITHI_SAMPLE_RATE, 2),
        }

    model = WhisperModel(str(AGENT_DIR / "models" / "faster-whisper-small"), device="cpu", compute_type="int8", cpu_threads=6, local_files_only=True)
    stt_results = []
    for key, txt in samples:
        lang_expected = key.split("_")[0]
        pcm16 = resample_to_16k_int16(wav_paths[key]).astype(np.float32) / 32768.0
        for mode_label, lang_arg in [("auto_detect", None), ("explicit_lang", lang_expected)]:
            t0 = time.perf_counter()
            segs, info = model.transcribe(pcm16, language=lang_arg, vad_filter=False)
            transcript = " ".join(s.text.strip() for s in segs).strip()
            ms = (time.perf_counter() - t0) * 1000.0
            stt_results.append(
                {
                    "sample": key,
                    "mode": mode_label,
                    "expected_lang": lang_expected,
                    "detected_lang": getattr(info, "language", lang_arg),
                    "lang_prob": round(float(getattr(info, "language_probability", 0.0) or 0.0), 3),
                    "stt_ms": round(ms, 1),
                    "expected_text": txt,
                    "transcript": transcript,
                }
            )
    return {"tts_metrics": tts_metrics, "stt_results": stt_results, "wav_paths": {k: str(v) for k, v in wav_paths.items()}}


async def run_webrtc_loopback(server_url: str, wav_paths: dict[str, str]) -> dict[str, Any]:
    """Connects real SmallWebRTC peer over UDP/ICE to Pipecat server and tests EN, follow-up, interruption, HI, KN."""
    loop_results: list[dict[str, Any]] = []

    async def test_session(session_name: str, language: str, turns: list[tuple[str, float, bool]]):
        # turns = [(wav_key, silence_after_s, interrupt_after_bot_starts)]
        pc = RTCPeerConnection()
        track = ScriptedSpeechTrack(sample_rate=16000)
        pc.addTrack(track)
        dc = pc.createDataChannel("chat")
        dc_messages: list[dict[str, Any]] = []
        bot_speaking_evt = asyncio.Event()
        bot_stopped_evt = asyncio.Event()
        bot_audio_frames: list[np.ndarray] = []
        bot_first_audio_frame_t: list[float] = []
        peer_closed_rx = False

        @dc.on("open")
        def on_dc_open():
            dc.send(json.dumps({"label": "rtvi-ai", "type": "client-ready", "id": "init-1", "data": {"version": "1.0.0", "about": {"library": "bench"}}}))

        @dc.on("message")
        def on_dc_msg(msg):
            try:
                parsed = json.loads(msg)
                dc_messages.append({"t": time.perf_counter(), "msg": parsed})
                t = parsed.get("type")
                if t == "bot-started-speaking":
                    bot_speaking_evt.set()
                    bot_stopped_evt.clear()
                elif t == "bot-stopped-speaking":
                    bot_stopped_evt.set()
            except Exception:
                pass

        @pc.on("track")
        def on_remote_track(remote_track):
            async def drain_rx():
                nonlocal peer_closed_rx
                resampler = av.AudioResampler(format="s16", layout="mono", rate=24000)
                while not peer_closed_rx:
                    try:
                        frame = await asyncio.wait_for(remote_track.recv(), timeout=1.0)
                        for rf in resampler.resample(frame):
                            arr = rf.to_ndarray().reshape(-1)
                            if np.max(np.abs(arr)) > 40:
                                bot_audio_frames.append(arr.copy())
                                if not bot_first_audio_frame_t:
                                    bot_first_audio_frame_t.append(time.perf_counter())
                    except asyncio.TimeoutError:
                        continue
                    except Exception:
                        break

            asyncio.create_task(drain_rx())

        async with httpx.AsyncClient(base_url=server_url, timeout=30.0) as hc:
            start_resp = (await hc.post("/api/start", json={"audienceMode": "student", "language": language, "voice": "ahana", "speed": 1.0})).json()
            offer = await pc.createOffer()
            await pc.setLocalDescription(offer)
            # Wait briefly for local ICE gathering
            for _ in range(25):
                if pc.iceGatheringState == "complete":
                    break
                await asyncio.sleep(0.1)

            ans = (
                await hc.post(
                    start_resp["webrtcUrl"],
                    json={
                        "sdp": pc.localDescription.sdp,
                        "type": pc.localDescription.type,
                        "pc_id": None,
                        "restart_pc": False,
                    },
                )
            ).json()
            await pc.setRemoteDescription(RTCSessionDescription(sdp=ans["sdp"], type=ans["type"]))

            # Wait up to 10s for bot-ready
            for _ in range(100):
                if any(m["msg"].get("type") == "bot-ready" for m in dc_messages):
                    break
                await asyncio.sleep(0.1)

            await asyncio.sleep(0.3)

            for wav_key, wait_s, do_interrupt in turns:
                bot_speaking_evt.clear()
                bot_stopped_evt.clear()
                bot_first_audio_frame_t.clear()
                pcm16 = resample_to_16k_int16(Path(wav_paths[wav_key]))
                track.enqueue_pcm(pcm16, trailing_silence_sec=1.0)
                speech_done_t = time.perf_counter() + (len(pcm16) / 16000.0)

                if do_interrupt:
                    # Wait until bot starts speaking, then cut in with interrupting utterance
                    try:
                        await asyncio.wait_for(bot_speaking_evt.wait(), timeout=22.0)
                    except asyncio.TimeoutError:
                        pass
                    await asyncio.sleep(0.9)
                    barge_pcm = resample_to_16k_int16(Path(wav_paths["en_barge"]))
                    track.enqueue_pcm(barge_pcm, trailing_silence_sec=1.0)
                    try:
                        await asyncio.wait_for(bot_stopped_evt.wait(), timeout=25.0)
                    except asyncio.TimeoutError:
                        pass
                    await asyncio.sleep(1.0)
                else:
                    try:
                        await asyncio.wait_for(bot_speaking_evt.wait(), timeout=22.0)
                        await asyncio.wait_for(bot_stopped_evt.wait(), timeout=25.0)
                    except asyncio.TimeoutError:
                        pass
                    await asyncio.sleep(wait_s)

            metrics_snap = (await hc.get("/api/metrics")).json()

        peer_closed_rx = True
        await pc.close()

        # Save captured bot WebRTC audio so we can listen via read_file!
        rx_path = BENCH_DIR / f"webrtc_rx_{session_name}.wav"
        if bot_audio_frames:
            merged = np.concatenate(bot_audio_frames)
            sf.write(str(rx_path), merged, 24000)

        loop_results.append(
            {
                "session": session_name,
                "language": language,
                "captured_bot_audio_sec": round(sum(len(x) for x in bot_audio_frames) / 24000.0, 2),
                "captured_wav": str(rx_path) if bot_audio_frames else None,
                "metrics": metrics_snap,
            }
        )

    # Session 1: English -> Follow-up Turn -> Live Barge-In Interruption
    await test_session(
        "en_conv_followup_interrupt",
        "en",
        [
            ("en", 0.8, False),
            ("en_followup", 0.8, True),  # asks follow-up, then interrupts mid-answer with en_barge
        ],
    )
    # Session 2: Hindi
    await test_session("hi_conv", "hi", [("hi", 0.8, False)])
    # Session 3: Kannada
    await test_session("kn_conv", "kn", [("kn", 0.8, False)])
    return {"webrtc_sessions": loop_results}


def main():
    disk_breakdown = {
        "venv_MB": round(dir_size_bytes(AGENT_DIR / ".venv") / (1024 * 1024), 1),
        "llama_cpu_bin_MB": round(dir_size_bytes(AGENT_DIR / "bin" / "llama-cpu") / (1024 * 1024), 1),
        "qwen25_1_5b_q4km_MB": round(dir_size_bytes(AGENT_DIR / "models" / "qwen2.5-1.5b-instruct-q4_k_m.gguf") / (1024 * 1024), 1),
        "faster_whisper_small_MB": round(dir_size_bytes(AGENT_DIR / "models" / "faster-whisper-small") / (1024 * 1024), 1),
        "pipecat_npm_packages_MB": round(dir_size_bytes(ROOT / "node_modules" / "@pipecat-ai") / (1024 * 1024), 1),
        "cached_mithi_edge_onnx_MB": round(dir_size_bytes(Path(r"C:\Users\Shiva\.gemini\antigravity\brain\f29ed99c-c6e5-4ce9-875a-dbf317b52d46\scratch\mithi\onnx")) / (1024 * 1024), 1),
    }
    disk_breakdown["total_new_slim_suite_MB"] = round(
        disk_breakdown["venv_MB"]
        + disk_breakdown["llama_cpu_bin_MB"]
        + disk_breakdown["qwen25_1_5b_q4km_MB"]
        + disk_breakdown["faster_whisper_small_MB"]
        + disk_breakdown["pipecat_npm_packages_MB"],
        1,
    )

    # 1. Start Pipecat server subprocess (which spawns llama-server.exe on 8081)
    print("Starting lisa_pipecat_server on 127.0.0.1:7860...")
    srv_log = (BENCH_DIR / "server.log").open("w", encoding="utf-8")
    srv_proc = subprocess.Popen(
        [sys.executable, "-m", "server.lisa_voice_agent.lisa_pipecat_server", "--host", "127.0.0.1", "--port", "7860"],
        cwd=str(ROOT),
        stdout=srv_log,
        stderr=subprocess.STDOUT,
    )

    try:
        health_data = None
        deadline = time.time() + 75.0
        while time.time() < deadline:
            if srv_proc.poll() is not None:
                raise RuntimeError(f"lisa_pipecat_server exited with code {srv_proc.returncode}")
            try:
                with urllib.request.urlopen("http://127.0.0.1:7860/health", timeout=2.0) as resp:
                    health_data = json.loads(resp.read().decode("utf-8"))
                    break
            except Exception:
                time.sleep(1.0)
        if not health_data:
            raise TimeoutError("Pipecat server did not become healthy within 75s")

        print("Server healthy:", json.dumps(health_data))
        cpu_before = psutil.cpu_percent(interval=0.5)
        temp_before = read_cpu_temp_celsius()

        print("Running Qwen 1.5B 8-subject + EN/HI/KN + follow-up benchmarks...")
        qwen_bench = benchmark_qwen_subjects("http://127.0.0.1:8081/v1")

        print("Running Mithi Edge + Faster-Whisper EN/HI/KN benchmarks...")
        mithi_dir = Path(r"C:\Users\Shiva\.gemini\antigravity\brain\f29ed99c-c6e5-4ce9-875a-dbf317b52d46\scratch\mithi\onnx")
        speech_bench = benchmark_whisper_samples(mithi_dir)

        print("Running live SmallWebRTC loopback + interruption + HI/KN benchmarks...")
        webrtc_bench = asyncio.run(run_webrtc_loopback("http://127.0.0.1:7860", speech_bench["wav_paths"]))

        with urllib.request.urlopen("http://127.0.0.1:7860/health", timeout=3.0) as resp:
            health_after = json.loads(resp.read().decode("utf-8"))

        report = {
            "disk_breakdown": disk_breakdown,
            "system_resources": {
                "health_idle": health_data,
                "health_post_benchmark": health_after,
                "cpu_idle_percent": cpu_before,
                "cpu_temp_idle": temp_before,
                "cpu_temp_post": read_cpu_temp_celsius(),
                "system_ram_used_GB": round(psutil.virtual_memory().used / (1024**3), 2),
                "system_ram_free_GB": round(psutil.virtual_memory().available / (1024**3), 2),
            },
            "qwen_1_5b_benchmarks": qwen_bench,
            "whisper_and_mithi_benchmarks": speech_bench,
            "webrtc_loopback_benchmarks": webrtc_bench,
        }
        out_json = BENCH_DIR / "benchmark_results.json"
        out_json.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"Benchmark complete! Wrote {out_json}")
    finally:
        srv_proc.terminate()
        try:
            srv_proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            srv_proc.kill()
        # Ensure llama-server.exe child doesn't linger
        subprocess.run(["taskkill", "/F", "/IM", "llama-server.exe"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        srv_log.close()


if __name__ == "__main__":
    main()
