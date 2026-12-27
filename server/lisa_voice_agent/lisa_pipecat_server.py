"""Isolated LISA Real-Time Voice Server (Pipecat 1.19 + SmallWebRTC + Faster-Whisper + Qwen 1.5B + Mithi Edge).

Run:
    server\\lisa_voice_agent\\.venv\\Scripts\\python.exe -m server.lisa_voice_agent.lisa_pipecat_server
"""

from __future__ import annotations

import argparse
import asyncio
import atexit
import os
os.environ["NO_PROXY"] = "127.0.0.1,localhost"
os.environ["no_proxy"] = "127.0.0.1,localhost"
import subprocess
import sys
import time
import urllib.request
import uuid
from collections.abc import AsyncGenerator
from pathlib import Path
from typing import Any

import numpy as np
import psutil
import soundfile as sf
import uvicorn
from fastapi import BackgroundTasks, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from faster_whisper import WhisperModel
from pipecat.audio.turn.smart_turn.local_smart_turn_v3 import LocalSmartTurnAnalyzerV3
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.audio.vad.vad_analyzer import VADParams
from pipecat.frames.frames import (
    BotStartedSpeakingFrame,
    BotStoppedSpeakingFrame,
    ErrorFrame,
    Frame,
    InterruptionFrame,
    LLMContextFrame,
    LLMFullResponseEndFrame,
    LLMFullResponseStartFrame,
    LLMTextFrame,
    OutputAudioRawFrame,
    TranscriptionFrame,
    TTSAudioRawFrame,
    UserStartedSpeakingFrame,
    UserStoppedSpeakingFrame,
)
from pipecat.observers.base_observer import BaseObserver, FramePushed
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.runner import PipelineRunner
from pipecat.pipeline.task import PipelineParams, PipelineTask
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.aggregators.llm_response_universal import (
    LLMContextAggregatorPair,
    LLMUserAggregatorParams,
)
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor
from pipecat.processors.frameworks.rtvi import RTVIObserver, RTVIProcessor
from pipecat.services.openai.llm import OpenAILLMService
from pipecat.services.whisper.stt import WhisperSTTService
from pipecat.transcriptions.language import Language
from pipecat.transports.base_transport import TransportParams
from pipecat.transports.smallwebrtc.request_handler import (
    ConnectionMode,
    IceCandidate,
    SmallWebRTCPatchRequest,
    SmallWebRTCRequest,
    SmallWebRTCRequestHandler,
)
from pipecat.transports.smallwebrtc.transport import SmallWebRTCTransport
from pipecat.turns.empty_user_turn import EmptyUserTurnConfig
from pipecat.turns.user_turn_strategies import UserTurnStrategies
from pipecat.utils.time import time_now_iso8601
from pipecat.utils.types import assert_given

from server.lisa_voice_agent.lisa_knowledge_rag import ConversationMemoryState
from server.lisa_voice_agent.lisa_prompts import build_lisa_voice_system_prompt
from server.lisa_voice_agent.mithi_edge_tts import (
    DEFAULT_MITHI_ONNX_DIR,
    MITHI_SAMPLE_RATE,
    MithiEdgeEngine,
    MithiEdgeTTSService,
)

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"
BIN_DIR = BASE_DIR / "bin" / "llama-cpu"
DEFAULT_WHISPER_DIR = MODELS_DIR / "faster-whisper-small"
DEFAULT_GGUF_PATH = MODELS_DIR / "qwen2.5-1.5b-instruct-q4_k_m.gguf"
DEFAULT_LLAMA_SERVER = BIN_DIR / "llama-server.exe"
BENCHMARK_AUDIO_DIR = BASE_DIR / "benchmarks" / "live_captures"


def _lang_enum_or_none(lang_code: str | None) -> Language | None:
    if not lang_code or lang_code == "auto":
        return None
    low = lang_code.lower()
    if low == "en":
        return Language.EN
    if low == "hi":
        return Language.HI
    if low == "kn":
        return Language.KN
    return None


class SharedWhisperSTTService(WhisperSTTService):
    """Reuses a single pre-loaded Faster-Whisper model and records detailed per-turn STT metrics."""

    def __init__(self, *, shared_model: WhisperModel, on_stt_metrics=None, **kwargs):
        self._shared_model = shared_model
        self._on_stt_metrics = on_stt_metrics
        super().__init__(**kwargs)

    def _load(self):
        self._model = self._shared_model
        logger.debug("SharedWhisperSTTService attached to pre-loaded WhisperModel")

    async def run_stt(self, audio: bytes) -> AsyncGenerator[Frame | None, None]:
        if not self._model:
            yield ErrorFrame("Whisper model not available")
            return

        t0 = time.perf_counter()
        await self.start_processing_metrics()
        audio_float = np.frombuffer(audio, dtype=np.int16).astype(np.float32) / 32768.0
        language = assert_given(self._settings.language)
        lang_arg = language if isinstance(language, str) else None
        hotwords = assert_given(self._settings.hotwords)
        initial_prompt = assert_given(self._settings.initial_prompt)

        def _transcribe():
            segs, info = self._model.transcribe(
                audio_float,
                language=lang_arg,
                hotwords=hotwords,
                initial_prompt=initial_prompt,
                vad_filter=False,
            )
            return list(segs), info

        segments, info = await asyncio.to_thread(_transcribe)
        text = ""
        prob_thresh = assert_given(self._settings.no_speech_prob)
        for seg in segments:
            if prob_thresh is not None and seg.no_speech_prob < prob_thresh:
                text += f"{seg.text} "
        text = text.strip()
        stt_ms = (time.perf_counter() - t0) * 1000.0
        await self.stop_processing_metrics()

        detected_lang = getattr(info, "language", lang_arg or "unknown")
        lang_prob = float(getattr(info, "language_probability", 0.0) or 0.0)
        if self._on_stt_metrics:
            self._on_stt_metrics(
                {
                    "text": text,
                    "detected_lang": detected_lang,
                    "lang_prob": round(lang_prob, 3),
                    "stt_ms": round(stt_ms, 1),
                    "audio_secs": round(len(audio_float) / 16000.0, 2),
                }
            )

        if text:
            await self._handle_transcription(text, True, detected_lang or language)
            logger.info(f"[Whisper] ({detected_lang}:{lang_prob:.2f}, {stt_ms:.1f}ms): {text}")
            yield TranscriptionFrame(
                text,
                self._user_id,
                time_now_iso8601(),
                detected_lang or language,
            )


class ConversationGroundingProcessor(FrameProcessor):
    """Applies dynamic CyberShield topic RAG, follow-up resolution, and bounded history on each turn."""

    def __init__(self, memory_state: ConversationMemoryState, session_metrics: dict[str, Any]):
        super().__init__()
        self._memory = memory_state
        self._session_metrics = session_metrics

    async def process_frame(self, frame: Frame, direction: FrameDirection):
        await super().process_frame(frame, direction)

        if isinstance(frame, LLMContextFrame) and direction == FrameDirection.DOWNSTREAM:
            msgs = frame.context.get_messages()
            last_user = ""
            last_assistant = ""
            for msg in reversed(msgs):
                role = msg.get("role")
                content = str(msg.get("content", "")).strip()
                if role == "user" and not last_user:
                    last_user = content
                elif role == "assistant" and not last_assistant:
                    last_assistant = content
                if last_user and last_assistant:
                    break

            if last_assistant:
                self._memory.last_assistant_text = last_assistant

            compacted = self._memory.compact_openai_messages(msgs, last_user, max_recent_messages=6)
            frame.context.set_messages(compacted)
            self._session_metrics["conversation_state"] = {
                "active_chapter": self._memory.active_chapter_id,
                "previous_chapter": self._memory.previous_chapter_id,
                "has_summary": bool(self._memory.rolling_summary),
                "message_count_in_prompt": len(compacted),
                "last_interrupted": self._memory.last_interrupted,
            }

        await self.push_frame(frame, direction)


class LatencyAndBargeInObserver(BaseObserver):
    """Records exact end-of-speech -> STT -> LLM -> first audible audio timing + barge-in truncation."""

    def __init__(
        self,
        session_metrics: dict[str, Any],
        memory_state: ConversationMemoryState | None = None,
        llm_context: LLMContext | None = None,
    ):
        super().__init__()
        self.metrics = session_metrics
        self._memory = memory_state
        self._context = llm_context
        self._turn_idx = 0
        self._current: dict[str, Any] = {}
        self._bot_tokens: list[str] = []
        self._seen_frame_ids: set[int] = set()

    async def on_push_frame(self, data: FramePushed):
        frame = data.frame
        now = time.perf_counter()

        if isinstance(frame, UserStartedSpeakingFrame):
            self._current["vad_start_t"] = now
        elif isinstance(frame, UserStoppedSpeakingFrame):
            self._turn_idx += 1
            self._current = {
                "turn": self._turn_idx,
                "vad_stop_t": now,
                "interrupted_bot": False,
            }
        elif isinstance(frame, InterruptionFrame):
            if frame.id in self._seen_frame_ids:
                return
            self._seen_frame_ids.add(frame.id)
            self.metrics["interruption_count"] += 1
            if self._current:
                self._current["interrupted_bot"] = True
            spoken_so_far = "".join(self._bot_tokens).strip()
            if self._memory:
                self._memory.last_interrupted = True
                if spoken_so_far:
                    self._memory.last_assistant_text = spoken_so_far
            if self._context and spoken_so_far:
                msgs = list(self._context.get_messages())
                if msgs and msgs[-1].get("role") == "assistant":
                    msgs[-1]["content"] = f"{spoken_so_far} [Interrupted by user before finishing]"
                    self._context.set_messages(msgs)
            self._bot_tokens.clear()
            logger.info(f"[Pipeline] InterruptionFrame (total={self.metrics['interruption_count']})")
        elif isinstance(frame, TranscriptionFrame):
            if self._current and "stt_done_t" not in self._current:
                self._current["stt_done_t"] = now
                self._current["user_text"] = frame.text
                if "vad_stop_t" in self._current:
                    self._current["vad_to_stt_ms"] = round((now - self._current["vad_stop_t"]) * 1000.0, 1)
        elif isinstance(frame, LLMFullResponseStartFrame):
            if frame.id not in self._seen_frame_ids:
                self._seen_frame_ids.add(frame.id)
                self._bot_tokens.clear()
            if self._current and "llm_start_t" not in self._current:
                self._current["llm_start_t"] = now
        elif isinstance(frame, LLMTextFrame):
            if frame.id not in self._seen_frame_ids:
                self._seen_frame_ids.add(frame.id)
                if frame.text:
                    self._bot_tokens.append(frame.text)
            if self._current and "llm_first_token_t" not in self._current and (frame.text or "").strip():
                self._current["llm_first_token_t"] = now
                if "vad_stop_t" in self._current:
                    self._current["vad_to_llm_first_token_ms"] = round(
                        (now - self._current["vad_stop_t"]) * 1000.0, 1
                    )
        elif isinstance(frame, LLMFullResponseEndFrame):
            if frame.id in self._seen_frame_ids:
                return
            self._seen_frame_ids.add(frame.id)
            full_text = "".join(self._bot_tokens).strip()
            if self._memory and full_text:
                self._memory.last_assistant_text = full_text
                self._memory.last_interrupted = False
        elif isinstance(frame, (TTSAudioRawFrame, OutputAudioRawFrame)):
            if self._current and "first_audio_t" not in self._current:
                self._current["first_audio_t"] = now
                if "vad_stop_t" in self._current:
                    total_ms = round((now - self._current["vad_stop_t"]) * 1000.0, 1)
                    self._current["end_of_speech_to_first_audio_ms"] = total_ms
                    logger.info(
                        f"[Telemetry] Turn {self._current['turn']}: end-of-speech -> first audio = {total_ms} ms"
                    )
                self.metrics["turns"].append(
                    {
                        k: v
                        for k, v in self._current.items()
                        if not k.endswith("_t")
                    }
                )
                if len(self.metrics["turns"]) > 30:
                    self.metrics["turns"] = self.metrics["turns"][-30:]
        elif isinstance(frame, BotStartedSpeakingFrame):
            self.metrics["bot_speaking"] = True
        elif isinstance(frame, BotStoppedSpeakingFrame):
            self.metrics["bot_speaking"] = False


class LlamaServerManager:
    """Starts and monitors the local prebuilt CPU llama-server process unless an external URL is supplied."""

    def __init__(self, gguf_path: Path, exe_path: Path, host: str = "127.0.0.1", port: int = 8081, threads: int = 8):
        self.gguf_path = gguf_path
        self.exe_path = exe_path
        self.host = host
        self.port = port
        self.threads = threads
        self.proc: subprocess.Popen | None = None

    @property
    def base_url(self) -> str:
        return f"http://{self.host}:{self.port}/v1"

    def start(self, timeout_s: float = 45.0):
        if not self.exe_path.exists():
            raise FileNotFoundError(f"llama-server.exe not found at {self.exe_path}")
        if not self.gguf_path.exists():
            raise FileNotFoundError(f"GGUF model not found at {self.gguf_path}")

        cmd = [
            str(self.exe_path),
            "-m",
            str(self.gguf_path),
            "--host",
            self.host,
            "--port",
            str(self.port),
            "-c",
            "2048",
            "-t",
            str(self.threads),
            "-ngl",
            "0",
            "--alias",
            self.gguf_path.stem,
        ]
        logger.info(f"Starting llama-server on {self.host}:{self.port} ({self.gguf_path.name})")
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        self.proc = subprocess.Popen(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
        )
        atexit.register(self.stop)

        health_url = f"http://{self.host}:{self.port}/health"
        no_proxy_opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        deadline = time.time() + timeout_s
        while time.time() < deadline:
            if self.proc.poll() is not None:
                raise RuntimeError(f"llama-server exited early with code {self.proc.returncode}")
            try:
                with no_proxy_opener.open(health_url, timeout=1.5) as resp:
                    if resp.status == 200:
                        logger.info(f"llama-server healthy (PID {self.proc.pid})")
                        return
            except Exception:
                pass
            time.sleep(0.5)
        raise TimeoutError(f"llama-server did not become healthy within {timeout_s}s")

    def stop(self):
        if self.proc and self.proc.poll() is None:
            logger.info(f"Stopping llama-server (PID {self.proc.pid})")
            self.proc.terminate()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        self.proc = None


class LisaServerState:
    def __init__(self, whisper_dir: Path, mithi_dir: Path, llm_base_url: str, llm_model: str, llama_mgr: LlamaServerManager | None):
        logger.info(f"Pre-loading Faster-Whisper from {whisper_dir} (CPU int8)...")
        t0 = time.perf_counter()
        self.whisper_model = WhisperModel(
            str(whisper_dir),
            device="cpu",
            compute_type="int8",
            cpu_threads=6,
            local_files_only=True,
        )
        logger.info(f"Faster-Whisper loaded in {time.perf_counter() - t0:.2f}s")

        logger.info(f"Pre-loading Mithi Edge ONNX from {mithi_dir}...")
        self.mithi_engine = MithiEdgeEngine(onnx_dir=mithi_dir, threads=4)
        self.llm_base_url = llm_base_url
        self.llm_model = llm_model
        self.llama_mgr = llama_mgr
        self.sessions: dict[str, dict[str, Any]] = {}
        self.latest_metrics: dict[str, Any] = {
            "interruption_count": 0,
            "bot_speaking": False,
            "turns": [],
            "stt_events": [],
        }


def build_app(state: LisaServerState, cors_origins: list[str]) -> FastAPI:
    app = FastAPI(title="CYBERSHIELD 360 LISA Pipecat Voice POC")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    webrtc_handler = SmallWebRTCRequestHandler(connection_mode=ConnectionMode.MULTIPLE)

    @app.get("/health")
    def health():
        proc = psutil.Process()
        mem_mb = proc.memory_info().rss / (1024 * 1024)
        llama_mb = 0.0
        if state.llama_mgr and state.llama_mgr.proc and state.llama_mgr.proc.poll() is None:
            try:
                llama_mb = psutil.Process(state.llama_mgr.proc.pid).memory_info().rss / (1024 * 1024)
            except Exception:
                pass
        return {
            "status": "ok",
            "whisperModel": "Systran/faster-whisper-small",
            "llmModel": state.llm_model,
            "llmEndpoint": state.llm_base_url,
            "ttsModel": "Oomni/mithi-v1-edge",
            "pythonRssMB": round(mem_mb, 1),
            "llamaRssMB": round(llama_mb, 1),
            "totalVoiceRssMB": round(mem_mb + llama_mb, 1),
            "cpuPercent": psutil.cpu_percent(interval=0.05),
        }

    @app.get("/api/metrics")
    def get_metrics():
        proc = psutil.Process()
        mem_mb = proc.memory_info().rss / (1024 * 1024)
        llama_mb = 0.0
        if state.llama_mgr and state.llama_mgr.proc and state.llama_mgr.proc.poll() is None:
            try:
                llama_mb = psutil.Process(state.llama_mgr.proc.pid).memory_info().rss / (1024 * 1024)
            except Exception:
                pass
        return {
            **state.latest_metrics,
            "pythonRssMB": round(mem_mb, 1),
            "llamaRssMB": round(llama_mb, 1),
            "totalVoiceRssMB": round(mem_mb + llama_mb, 1),
            "cpuPercent": psutil.cpu_percent(interval=0.05),
        }

    @app.post("/api/start")
    async def start_session(request: Request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        sid = str(uuid.uuid4())
        state.sessions[sid] = {
            "audienceMode": body.get("audienceMode", "student"),
            "language": body.get("language", "en"),
            "voice": body.get("voice", "ahana"),
            "speed": float(body.get("speed", 1.0) or 1.0),
        }
        base = str(request.base_url).rstrip("/")
        return {
            "sessionId": sid,
            "webrtcUrl": f"{base}/api/offer?session_id={sid}",
        }

    async def _run_pipeline_for_connection(webrtc_connection, session_cfg: dict[str, Any]):
        audience_mode = session_cfg.get("audienceMode", "student")
        language = session_cfg.get("language", "en")
        voice = session_cfg.get("voice", "ahana")
        speed = float(session_cfg.get("speed", 1.0) or 1.0)

        transport = SmallWebRTCTransport(
            webrtc_connection=webrtc_connection,
            params=TransportParams(
                audio_in_enabled=True,
                audio_out_enabled=True,
                audio_in_sample_rate=16000,
                audio_out_sample_rate=MITHI_SAMPLE_RATE,
            ),
        )

        stt_lang = _lang_enum_or_none(language)
        stt = SharedWhisperSTTService(
            shared_model=state.whisper_model,
            settings=WhisperSTTService.Settings(
                model=str(DEFAULT_WHISPER_DIR),
                language=stt_lang,
                no_speech_prob=0.55,
                initial_prompt=(
                    "UPI, PIN, OTP, QR code, KYC, AnyDesk, QuickSupport, phishing, digital arrest, 1930, Sanchar Saathi."
                    if language in ("en", "auto")
                    else None
                ),
            ),
            on_stt_metrics=lambda ev: state.latest_metrics["stt_events"].append(ev),
        )

        llm = OpenAILLMService(
            api_key="local-qwen-key",
            base_url=state.llm_base_url,
            settings=OpenAILLMService.Settings(
                model=state.llm_model,
                temperature=0.25,
                max_tokens=160,
            ),
        )

        tts = MithiEdgeTTSService(
            engine=state.mithi_engine,
            voice=voice,
            language="en" if language == "auto" else language,
            speed=speed,
        )

        memory_state = ConversationMemoryState(
            audience_mode=audience_mode,
            language="en" if language == "auto" else language,
        )
        initial_prompt = memory_state.build_system_prompt("")
        messages = [{"role": "system", "content": initial_prompt}]
        context = LLMContext(messages)

        user_aggregator, assistant_aggregator = LLMContextAggregatorPair(
            context,
            user_params=LLMUserAggregatorParams(
                vad_analyzer=SileroVADAnalyzer(
                    sample_rate=16000,
                    params=VADParams(start_secs=0.18, stop_secs=0.60, min_volume=0.25),
                ),
                user_turn_strategies=UserTurnStrategies(),
                user_turn_stop_timeout=10.0,
                audio_idle_timeout=1.0,
                empty_user_turn=EmptyUserTurnConfig(
                    interrupted_prompt=None,
                    idle_prompt=None,
                    max_consecutive_recoveries=0,
                ),
            ),
        )

        rtvi = RTVIProcessor(transport=transport)
        state.latest_metrics = {
            "interruption_count": 0,
            "bot_speaking": False,
            "turns": [],
            "stt_events": [],
            "conversation_state": {},
        }
        grounding_proc = ConversationGroundingProcessor(memory_state, state.latest_metrics)
        latency_observer = LatencyAndBargeInObserver(
            state.latest_metrics,
            memory_state=memory_state,
            llm_context=context,
        )

        pipeline = Pipeline(
            [
                transport.input(),
                stt,
                rtvi,
                user_aggregator,
                grounding_proc,
                llm,
                tts,
                transport.output(),
                assistant_aggregator,
            ]
        )

        task = PipelineTask(
            pipeline,
            params=PipelineParams(
                audio_in_sample_rate=16000,
                audio_out_sample_rate=MITHI_SAMPLE_RATE,
                enable_metrics=True,
                enable_usage_metrics=True,
            ),
            rtvi_processor=rtvi,
            observers=[RTVIObserver(rtvi), latency_observer],
        )

        @rtvi.event_handler("on_client_ready")
        async def on_client_ready(rtvi_proc):
            logger.info("RTVI client ready — notifying peer")
            await rtvi_proc.set_bot_ready()

        @transport.event_handler("on_client_disconnected")
        async def on_client_disconnected(transport_obj, client):
            logger.info("WebRTC client disconnected — cancelling Pipecat task")
            await task.cancel()

        runner = PipelineRunner(handle_sigint=False)
        await runner.run(task)

    @app.post("/api/offer")
    async def offer(request: Request, background_tasks: BackgroundTasks):
        raw = await request.json()
        session_id = request.query_params.get("session_id")
        req_data = raw.get("requestData") or raw.get("request_data") or {}
        session_cfg = dict(state.sessions.get(session_id or "", {}))
        if isinstance(req_data, dict):
            session_cfg.update({k: v for k, v in req_data.items() if v is not None})

        webrtc_req = SmallWebRTCRequest(
            sdp=raw["sdp"],
            type=raw["type"],
            pc_id=raw.get("pc_id"),
            restart_pc=raw.get("restart_pc"),
            request_data=session_cfg,
        )

        async def _on_conn(conn):
            background_tasks.add_task(_run_pipeline_for_connection, conn, session_cfg)

        return await webrtc_handler.handle_web_request(webrtc_req, _on_conn)

    @app.patch("/api/offer")
    async def ice_patch(request: Request):
        raw = await request.json()
        candidates = [
            IceCandidate(
                candidate=c["candidate"],
                sdp_mid=c.get("sdp_mid"),
                sdp_mline_index=c.get("sdp_mline_index"),
            )
            for c in raw.get("candidates", [])
        ]
        patch_req = SmallWebRTCPatchRequest(pc_id=raw["pc_id"], candidates=candidates)
        await webrtc_handler.handle_patch_request(patch_req)
        return {"status": "ok"}

    return app


def main():
    parser = argparse.ArgumentParser(description="LISA Pipecat SmallWebRTC Voice Server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=7860)
    parser.add_argument("--llama-url", default="", help="Optional external OpenAI-compatible URL (e.g. Ollama)")
    parser.add_argument("--llama-model", default=DEFAULT_GGUF_PATH.stem)
    parser.add_argument("--llama-port", type=int, default=8081)
    parser.add_argument("--threads", type=int, default=8)
    args = parser.parse_args()

    llama_mgr: LlamaServerManager | None = None
    if args.llama_url:
        llm_base_url = args.llama_url.rstrip("/")
        if not llm_base_url.endswith("/v1"):
            llm_base_url += "/v1"
    else:
        llama_mgr = LlamaServerManager(
            gguf_path=DEFAULT_GGUF_PATH,
            exe_path=DEFAULT_LLAMA_SERVER,
            host="127.0.0.1",
            port=args.llama_port,
            threads=args.threads,
        )
        llama_mgr.start()
        llm_base_url = llama_mgr.base_url

    state = LisaServerState(
        whisper_dir=DEFAULT_WHISPER_DIR,
        mithi_dir=DEFAULT_MITHI_ONNX_DIR,
        llm_base_url=llm_base_url,
        llm_model=args.llama_model,
        llama_mgr=llama_mgr,
    )
    app = build_app(
        state,
        cors_origins=[
            "http://127.0.0.1:4173",
            "http://localhost:4173",
            "http://127.0.0.1:5173",
            "http://localhost:5173",
            "*",
        ],
    )
    try:
        uvicorn.run(app, host=args.host, port=args.port, log_level="info")
    finally:
        if llama_mgr:
            llama_mgr.stop()


if __name__ == "__main__":
    main()
