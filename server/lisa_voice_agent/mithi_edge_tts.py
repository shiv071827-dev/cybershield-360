"""Pure-ONNX Mithi v1 Edge TTS Service for Pipecat (zero PyTorch required).

Uses cached Oomni/mithi-v1-edge ONNX weights (Apache-2.0) + espeakng_loader
ctypes bindings + sentencepiece + onnxruntime to stream 24 kHz mono PCM frames
across English ('en'), Hindi ('hi'), and Kannada ('kn').
"""

from __future__ import annotations

import asyncio
import ctypes
import json
import os
import re
import threading
import time
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import AsyncGenerator, Callable, Iterator

import espeakng_loader
import numpy as np
import onnxruntime as ort
import sentencepiece as spm
from loguru import logger

from pipecat.frames.frames import ErrorFrame, Frame
from pipecat.services.settings import TTSSettings
from pipecat.services.tts_service import TTSService, TextAggregationMode
from pipecat.utils.tracing.service_decorators import traced_tts
from pipecat.utils.types import NOT_GIVEN, NotGiven

DEFAULT_MITHI_ONNX_DIR = Path(
    os.environ.get(
        "MITHI_ONNX_DIR",
        r"C:\Users\Shiva\.gemini\antigravity\brain\f29ed99c-c6e5-4ce9-875a-dbf317b52d46\scratch\mithi\onnx",
    )
)

MITHI_SAMPLE_RATE = 24000
FEMALE_VOICES = ("ahana", "charvi", "vaidehi", "malini", "jahnavi")
ALL_VOICES = (
    "satvik",
    "anirban",
    "nakul",
    "vasant",
    "siddhant",
    "charvi",
    "ahana",
    "vaidehi",
    "malini",
    "jahnavi",
)

KOKORO_VOCAB = {
    ";": 1, ":": 2, ",": 3, ".": 4, "!": 5, "?": 6, "⁂": 7, "—": 9, "…": 10,
    '"': 11, "(": 12, ")": 13, "“": 14, "”": 15, " ": 16, "\u0303": 17,
    "ʣ": 18, "ʥ": 19, "ʦ": 20, "ʨ": 21, "ᵝ": 22, "ꭧ": 23,
    "A": 24, "I": 25, "O": 31, "Q": 33, "S": 35, "T": 36, "W": 39, "Y": 41, "ᵊ": 42,
    "a": 43, "b": 44, "c": 45, "d": 46, "e": 47, "f": 48, "h": 50, "i": 51, "j": 52, "k": 53,
    "l": 54, "m": 55, "n": 56, "o": 57, "p": 58, "q": 59, "r": 60, "s": 61, "t": 62, "u": 63,
    "v": 64, "w": 65, "x": 66, "y": 67, "z": 68, "ɑ": 69, "ɐ": 70, "ɒ": 71, "æ": 72,
    "β": 75, "ɔ": 76, "ɕ": 77, "ç": 78, "ɖ": 80, "ð": 81, "ʤ": 82, "ə": 83,
    "ɚ": 85, "ɛ": 86, "ɜ": 87, "ɟ": 90, "ɡ": 92, "ɥ": 99, "ɨ": 101, "ɪ": 102,
    "ʝ": 103, "ɯ": 110, "ɰ": 111, "ŋ": 112, "ɳ": 113, "ɲ": 114, "ɴ": 115,
    "ø": 116, "ɸ": 118, "θ": 119, "œ": 120, "ɹ": 123, "ɾ": 125, "ɻ": 126,
    "ʁ": 128, "ɽ": 129, "ʂ": 130, "ʃ": 131, "ʈ": 132, "ʧ": 133, "ʊ": 135,
    "ʋ": 136, "ʌ": 138, "ɣ": 139, "ɤ": 140, "χ": 142, "ʎ": 143, "ʒ": 147,
    "ʔ": 148, "ˈ": 156, "ˌ": 157, "ː": 158, "ʰ": 162, "ʲ": 164,
    "↓": 169, "→": 171, "↗": 172, "↘": 173, "ᵻ": 177,
}

BREATH_TOKEN = "⁂"
BREATH_ID = 7
SPACE_ID = KOKORO_VOCAB[" "]
PUNCT_CHARS = ',.!?;:—…"“”()'
PUNCT_SET = set(PUNCT_CHARS)
PUNCT_ID_SET = {KOKORO_VOCAB[c] for c in PUNCT_CHARS if c in KOKORO_VOCAB}

IPA_ALIASES = [("ɭ", "l"), ("ʉ", "u"), ("̩", ""), ("+", "")]
MATRA_FIX = [("ाॅ", "ॉ"), ("ॅा", "ॉ"), ("ाे", "ो"), ("ेा", "ो"), ("ाै", "ौ"), ("ैा", "ौ")]
DOUBLE_SIGN_RE = re.compile(r"([ा-ौ])[ा-ौ]+")
MARKS_RE = re.compile(r"([;:,.!?¡¿—…\"«»“”()\[\]{}]+)")
SPLIT_PUNCT_RE = re.compile(r'([,.!?;:—…"“”()])')
LATIN_RUN_RE = re.compile(r"([A-Za-z][A-Za-z']*(?:\s+[A-Za-z][A-Za-z']*)*)")

E2M_INDIC = sorted(
    [
        ("a^ɪ", "I"), ("a^ʊ", "W"), ("d^z", "ʣ"), ("d^ʒ", "ʤ"), ("e^ɪ", "A"),
        ("o^ʊ", "O"), ("ə^ʊ", "Q"), ("s^s", "S"), ("t^s", "ʦ"), ("t^ʃ", "ʧ"),
        ("ɔ^ɪ", "Y"),
    ],
    key=lambda kv: kv[0],
)

E2M_ENGLISH = sorted(
    [
        ("ʔˌn\u0329", "ʔn"), ("ʔn\u0329", "ʔn"), ("a^ɪ", "I"), ("a^ʊ", "W"),
        ("d^ʒ", "ʤ"), ("e^ɪ", "A"), ("t^ʃ", "ʧ"), ("ɔ^ɪ", "Y"), ("ə^l", "ᵊl"),
        ("o^ʊ", "O"), ("ɜːɹ", "ɜɹ"), ("ɜː", "ɜɹ"), ("ɪə", "iə"), ("e", "A"),
        ("ʲo", "jo"), ("ʲə", "jə"), ("ʲ", ""), ("ɚ", "əɹ"), ("r", "ɹ"),
        ("x", "k"), ("ç", "k"), ("ɐ", "ə"), ("ɬ", "l"), ("\u0303", ""), ("ː", ""),
    ],
    key=lambda kv: len(kv[0]),
    reverse=True,
)

EN_ONES = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
    "eighteen", "nineteen",
]
EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]


def int_to_english_words(n: int) -> str:
    num = abs(int(n))
    if num < 20:
        return EN_ONES[num]
    if num < 100:
        t, r = divmod(num, 10)
        return f"{EN_TENS[t]} {EN_ONES[r]}" if r else EN_TENS[t]
    if num < 1000:
        h, r = divmod(num, 100)
        return f"{EN_ONES[h]} hundred {int_to_english_words(r)}" if r else f"{EN_ONES[h]} hundred"
    if num < 1_000_000:
        th, r = divmod(num, 1000)
        return f"{int_to_english_words(th)} thousand {int_to_english_words(r)}" if r else f"{int_to_english_words(th)} thousand"
    return " ".join(EN_ONES[int(d)] for d in str(num))


def detect_script_language(text: str, default_lang: str = "en") -> str:
    if re.search(r"[\u0C80-\u0CFF]", text):
        return "kn"
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    if default_lang in ("en", "hi", "kn"):
        return default_lang
    return "en"


def normalize_spoken_text(text: str, lang: str = "en") -> str:
    out = str(text or "")
    out = re.sub(r"```[\s\S]*?```", " ", out)
    out = re.sub(r"[*_`#>]+", " ", out)
    out = re.sub(r"cybercrime\.gov\.in", "cybercrime dot gov dot in", out, flags=re.I)
    out = re.sub(r"sancharsaathi\.gov\.in", "sanchar saathi dot gov dot in", out, flags=re.I)
    out = re.sub(r"https?://(\S+)", lambda m: m.group(1).replace(".", " dot ").replace("/", " "), out, flags=re.I)
    out = re.sub(r"\bCYBERSHIELD\s*360\b", "Cyber Shield three sixty" if lang == "en" else "Cyber Shield 360", out, flags=re.I)
    out = re.sub(r"\b1930\b", "one nine three zero" if lang == "en" else "1930", out)
    for acronym, spoken in [
        ("UPI", "U P I"), ("OTP", "O T P"), ("QR", "Q R"), ("KYC", "K Y C"),
        ("CVV", "C V V"), ("APK", "A P K"), ("SMS", "S M S"), ("URL", "U R L"), ("AI", "A I"),
    ]:
        out = re.sub(rf"\b{acronym}\b", spoken, out)

    if lang == "en":
        out = re.sub(r"₹\s*(\d[\d,]*)", lambda m: f"{int_to_english_words(m.group(1).replace(',', ''))} rupees", out)
        out = re.sub(r"\$\s*(\d[\d,]*)", lambda m: f"{int_to_english_words(m.group(1).replace(',', ''))} dollars", out)
        out = re.sub(r"(\d+)%", lambda m: f"{int_to_english_words(m.group(1))} percent", out)
        out = re.sub(r"\b(\d{1,6})\b", lambda m: int_to_english_words(m.group(1)), out)
    elif lang == "hi":
        out = re.sub(r"₹\s*(\d[\d,]*)", lambda m: f"{m.group(1).replace(',', '')} रुपये", out)
        out = re.sub(r"(\d+)%", r"\1 प्रतिशत", out)
    elif lang == "kn":
        out = re.sub(r"₹\s*(\d[\d,]*)", lambda m: f"{m.group(1).replace(',', '')} ರೂಪಾಯಿ", out)
        out = re.sub(r"(\d+)%", r"\1 ಶೇಕಡಾ", out)

    return re.sub(r"\s+", " ", out).strip()


def fix_matras(text: str) -> str:
    for bad, good in MATRA_FIX:
        text = text.replace(bad, good)
    return DOUBLE_SIGN_RE.sub(r"\1", text)


def _tie_phoneme(word_part: str) -> str:
    out = []
    i = 0
    n = len(word_part)
    while i < n and word_part[i] in ("ˈ", "ˌ"):
        out.append(word_part[i])
        i += 1
    first = True
    for ch in word_part[i:]:
        cp = ord(ch)
        if not first and not (688 <= cp <= 879):
            out.append("^")
        out.append(ch)
        first = False
    return "".join(out)


class EspeakCtypesPhonemizer:
    """Thread-safe wrapper over bundled espeakng_loader espeak-ng.dll."""

    _lock = threading.Lock()
    _initialized = False
    _lib = None

    @classmethod
    def ensure_init(cls):
        with cls._lock:
            if cls._initialized:
                return
            lib_path = espeakng_loader.get_library_path()
            data_path = espeakng_loader.get_data_path()
            lib = ctypes.CDLL(lib_path)
            # AUDIO_OUTPUT_SYNCHRONOUS = 2
            sr = lib.espeak_Initialize(2, 0, data_path.encode("utf-8"), 0)
            if sr <= 0:
                raise RuntimeError(f"espeak_Initialize failed with code {sr}")
            lib.espeak_SetVoiceByName.argtypes = [ctypes.c_char_p]
            lib.espeak_SetVoiceByName.restype = ctypes.c_int
            lib.espeak_TextToPhonemes.argtypes = [
                ctypes.POINTER(ctypes.c_char_p),
                ctypes.c_int,
                ctypes.c_int,
            ]
            lib.espeak_TextToPhonemes.restype = ctypes.c_char_p
            cls._lib = lib
            cls._initialized = True

    def _raw_phonemize(self, text: str, voice: str) -> str:
        if not text or not text.strip():
            return ""
        self.ensure_init()
        mode = 2 | (ord("_") << 8)  # IPA + '_' tie separator
        chunks = []
        with self._lock:
            self._lib.espeak_SetVoiceByName(voice.encode("utf-8"))
            raw = text.encode("utf-8")
            ptr = ctypes.c_char_p(raw)
            while ptr.value:
                res = self._lib.espeak_TextToPhonemes(ctypes.byref(ptr), 1, mode)
                if res:
                    chunks.append(res.decode("utf-8", errors="ignore"))
                if not ptr.value:
                    break
        line = " ".join(chunks)
        line = re.sub(r"\s*\|\s*", " ", line).strip().replace("\n", " ")
        line = re.sub(r"\([^)]*?\)", "", line)
        out = []
        for word in line.split():
            tied = "".join(_tie_phoneme(p) for p in word.strip().split("_") if p)
            if tied:
                out.append(tied)
        return " ".join(out)

    def _with_marks(self, text: str, voice: str) -> str:
        matches = list(MARKS_RE.finditer(text))
        if not matches:
            return self._raw_phonemize(text, voice)
        parts = []
        last = 0
        for m in matches:
            seg = text[last : m.start()]
            if seg.strip():
                parts.append(self._raw_phonemize(seg, voice))
            parts.append(m.group(0))
            last = m.end()
        tail = text[last:]
        if tail.strip():
            parts.append(self._raw_phonemize(tail, voice))
        return " ".join(p for p in parts if p)

    def phonemize_english(self, text: str) -> str:
        ps = self._with_marks(text, "en-us").strip()
        if not ps:
            return ""
        for old_s, new_s in E2M_ENGLISH:
            ps = ps.replace(old_s, new_s)
        ps = re.sub(r"(\S)\u0329", r"ᵊ\1", ps)
        ps = ps.replace("\u0329", "").replace("o", "ɔ").replace("ɾ", "T").replace("ʔ", "t")
        return ps.replace("^", "").replace("-", "")

    def phonemize_indic(self, text: str, lang: str) -> str:
        clean = text.replace("«", "“").replace("»", "”").replace("(", "«").replace(")", "»")
        if lang == "hi":
            clean = re.sub(r"['\-–]+", " ", clean).strip()
            if not clean:
                return ""
        ps = self._with_marks(clean, lang).strip()
        if not ps:
            return ""
        for old_s, new_s in E2M_INDIC:
            ps = ps.replace(old_s, new_s)
        ps = ps.replace("^", "").replace("-", "").replace("«", "(").replace("»", ")")
        if lang == "hi":
            ps = ps.replace("r.", "ɽ").replace(".", "")
        return ps


class _QuantLinear:
    def __init__(self, bin_buf: bytes, parts: dict):
        p = parts.get("q") or parts["f"]
        shape = p["shape"]
        self.rows = shape[0]
        self.cols = shape[1] if len(shape) == 2 else 1
        if "q" in parts:
            q_arr = np.frombuffer(bin_buf, dtype=np.int8, count=self.rows * self.cols, offset=parts["q"]["offset"])
            s_arr = np.frombuffer(bin_buf, dtype=np.float32, count=self.rows, offset=parts["s"]["offset"])
            self.w = q_arr.reshape(self.rows, self.cols).astype(np.float32) * s_arr[:, None]
        else:
            f_arr = np.frombuffer(bin_buf, dtype=np.float32, count=self.rows * self.cols, offset=p["offset"])
            self.w = f_arr.reshape(self.rows, self.cols).copy() if len(shape) == 2 else f_arr.copy()

    def mv(self, x: np.ndarray, bias: _QuantLinear | None = None) -> np.ndarray:
        y = self.w @ x
        if bias is not None:
            y = y + bias.w
        return y


def _gelu(x: np.ndarray) -> np.ndarray:
    # Exact erf-style fast approximation matching Mithi engine
    return 0.5 * x * (1.0 + np.tanh(np.sqrt(2.0 / np.pi) * (x + 0.044715 * np.power(x, 3))))


class MithiEdgeEngine:
    """Pure ONNX Runtime inference engine for Oomni/mithi-v1-edge."""

    def __init__(self, onnx_dir: Path | str = DEFAULT_MITHI_ONNX_DIR, threads: int = 4):
        self.onnx_dir = Path(onnx_dir)
        if not self.onnx_dir.exists():
            raise FileNotFoundError(f"Mithi ONNX directory not found: {self.onnx_dir}")

        self.meta = json.loads((self.onnx_dir / "mithi.json").read_text(encoding="utf-8"))
        self.voices = json.loads((self.onnx_dir / "voices.json").read_text(encoding="utf-8"))
        depth_meta = json.loads((self.onnx_dir / "depth.json").read_text(encoding="utf-8"))
        depth_bin = (self.onnx_dir / "depth.bin").read_bytes()

        parts: dict[str, dict] = {}
        for t in depth_meta["tensors"]:
            parts.setdefault(t["name"], {})[t["part"]] = t

        k_heads = len(self.meta["names"])
        self.heads = []
        for k in range(k_heads):
            self.heads.append(
                {
                    "w1": _QuantLinear(depth_bin, parts[f"w1_{k}"]),
                    "b1": _QuantLinear(depth_bin, parts[f"b1_{k}"]),
                    "w2": _QuantLinear(depth_bin, parts[f"w2_{k}"]),
                    "b2": _QuantLinear(depth_bin, parts[f"b2_{k}"]),
                    "emb": _QuantLinear(depth_bin, parts[f"emb_{k}"]),
                }
            )
        self.d = int(depth_meta["d"])

        so = ort.SessionOptions()
        so.intra_op_num_threads = threads
        so.inter_op_num_threads = 1
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC

        providers = ["CPUExecutionProvider"]
        self.sess = {
            name: ort.InferenceSession(str(self.onnx_dir / f"{name}.onnx"), sess_options=so, providers=providers)
            for name in ("bert", "reader", "writer_mem", "writer_kv", "decoder")
        }

        self.spm = spm.SentencePieceProcessor(model_file=str(self.onnx_dir / "spiece.model"))
        self.old2new = np.load(self.onnx_dir / "old2new.npy")
        self.phonemizer = EspeakCtypesPhonemizer()
        self.phonemizer.ensure_init()
        logger.info(f"MithiEdgeEngine loaded from {self.onnx_dir} ({len(self.voices)} voices)")

    def _phonemize_normalized(self, norm_text: str, lang: str) -> str:
        t = fix_matras(norm_text) if lang in ("hi", "mr") else norm_text
        t = t.replace("।", ".").replace("॥", ".")
        t = re.sub(r"(?<=\w)-(?=\w)", " ", t)
        out = ""
        for piece in SPLIT_PUNCT_RE.split(t):
            if not piece:
                continue
            if piece in PUNCT_SET:
                out = out.rstrip() + piece + " "
                continue
            words = []
            for run_raw in LATIN_RUN_RE.split(piece):
                run = run_raw.strip()
                if not run:
                    continue
                if re.fullmatch(r"[A-Za-z][A-Za-z']*(?:\s+[A-Za-z][A-Za-z']*)*", run):
                    words.append(self.phonemizer.phonemize_english(run))
                else:
                    words.append(self.phonemizer.phonemize_indic(run, lang))
            joined = " ".join(w for w in words if w)
            if joined:
                out += joined + " "
        clean = re.sub(r"\s+", " ", out).strip()
        for old_c, new_c in IPA_ALIASES:
            clean = clean.replace(old_c, new_c)
        return "".join(c for c in clean if c in KOKORO_VOCAB)

    @staticmethod
    def _words_of(norm_text: str) -> list[str]:
        t = fix_matras(norm_text).replace("।", ".").replace("॥", ".")
        t = re.sub(r"(?<=\w)-(?=\w)", " ", t)
        t = re.sub(r"['\-–]+", " ", t)
        out = ""
        for piece in SPLIT_PUNCT_RE.split(t):
            if not piece:
                continue
            if piece in PUNCT_SET:
                out = out.rstrip() + piece + " "
            elif piece.strip():
                out += piece.strip() + " "
        words = []
        for g in re.sub(r"\s+", " ", out).strip().split(" "):
            if not g:
                continue
            if all(ch in PUNCT_SET for ch in g):
                if words:
                    words[-1] += g
            else:
                words.append(g)
        return words

    @staticmethod
    def _token_words(ids: list[int]) -> tuple[list[int], int]:
        out, w, in_word, last = [], -1, False, -1
        for k, t in enumerate(ids):
            if k == 0 or k == len(ids) - 1 or t == SPACE_ID:
                out.append(-1)
                in_word = False
            elif t == BREATH_ID or t in PUNCT_ID_SET:
                out.append(last)
            else:
                if not in_word:
                    w += 1
                    in_word = True
                out.append(w)
                last = w
        return out, w + 1

    @staticmethod
    def _preprocess_bert_word(word: str) -> str:
        w = re.sub(r"\s+", " ", word.strip())
        w = "".join(c for c in unicodedata.normalize("NFKD", w) if unicodedata.category(c) != "Mn")
        return w.lower()

    def build_piece(self, norm_text: str, lang: str) -> dict:
        ps = self._phonemize_normalized(norm_text, lang)
        ids = [0] + [KOKORO_VOCAB[ch] for ch in ps if ch in KOKORO_VOCAB] + [0]
        words = self._words_of(norm_text)
        tok_word, n_groups = self._token_words(ids)
        raw_bert_ids = [2]
        owner = [-1]
        for w_idx, word in enumerate(words):
            encoded = self.spm.encode(self._preprocess_bert_word(word))
            for pid in encoded:
                raw_bert_ids.append(int(pid))
                owner.append(w_idx)
        raw_bert_ids.append(3)
        owner.append(-1)
        bert_ids = [int(self.old2new[pid]) if 0 <= pid < len(self.old2new) else 0 for pid in raw_bert_ids]
        return {
            "text": norm_text,
            "ids": ids,
            "words": words,
            "tok_word": tok_word,
            "n_groups": n_groups,
            "bert_ids": bert_ids,
            "owner": owner,
        }

    def split_sentences(self, text: str, lang: str, limit: int = 380) -> list[str]:
        norm = normalize_spoken_text(text, lang)
        if not norm:
            return []
        raw_sents = [s.strip() for s in re.split(r"(?<=[.!?।॥])\s+", norm) if s.strip()]
        merged: list[str] = []
        for s in raw_sents:
            if merged and len(merged[-1]) < 18:
                merged[-1] = f"{merged[-1]} {s}"
            else:
                merged.append(s)
        pieces: list[str] = []
        for s in merged:
            if len(self._phonemize_normalized(s, lang)) <= limit:
                pieces.append(s)
                continue
            cur = ""
            for part in re.split(r"(?<=[,;:])\s+", s):
                cand = f"{cur} {part}".strip() if cur else part
                if cur and len(self._phonemize_normalized(cand, lang)) > limit:
                    pieces.append(cur)
                    cur = part
                else:
                    cur = cand
            if cur:
                pieces.append(cur)
        return pieces

    def _word_vectors(self, piece: dict) -> tuple[np.ndarray, np.ndarray]:
        n = len(piece["ids"])
        d_bert = 768
        wv = np.zeros((1, n, d_bert), dtype=np.float32)
        has = np.zeros((1, n), dtype=bool)
        if piece["n_groups"] != len(piece["words"]) or not piece["words"]:
            return wv, has
        b_ids = np.array([piece["bert_ids"]], dtype=np.int64)
        hidden = self.sess["bert"].run(None, {"pieces": b_ids})[0][0]  # (np, 768)
        w_cnt = len(piece["words"])
        word_vecs = np.zeros((w_cnt, d_bert), dtype=np.float32)
        counts = np.zeros(w_cnt, dtype=np.float32)
        for i, ow in enumerate(piece["owner"]):
            if ow >= 0:
                word_vecs[ow] += hidden[i]
                counts[ow] += 1.0
        counts = np.maximum(counts, 1.0)
        word_vecs /= counts[:, None]
        for t, ow in enumerate(piece["tok_word"]):
            if ow >= 0:
                has[0, t] = True
                wv[0, t] = word_vecs[ow]
        return wv, has

    @staticmethod
    def _sample(logits: np.ndarray, temp: float, rng: np.random.Generator) -> int:
        if temp <= 0:
            return int(np.argmax(logits))
        m = float(np.max(logits))
        p = np.exp((logits - m) / temp)
        p /= float(np.sum(p))
        return int(rng.choice(len(logits), p=p))

    def _decode_f0_en(self, dur: list[int], rows: list[list[int]]) -> tuple[np.ndarray, np.ndarray]:
        m = self.meta
        kp = m["K_PITCH"]
        n = 2 * sum(dur)
        f0 = np.zeros(n, dtype=np.float32)
        en = np.zeros(n, dtype=np.float32)

        def interp(pts: list[float], length: int) -> np.ndarray:
            k = len(pts)
            pos = (np.arange(length, dtype=np.float32) + 0.5) * k / length - 0.5
            return np.interp(pos, np.arange(k, dtype=np.float32), np.array(pts, dtype=np.float32))

        s = 0
        for t, d in enumerate(dur):
            if not d:
                continue
            a, b = 2 * s, 2 * (s + d)
            s += d
            r = rows[t]
            en[a:b] = interp([m["E_LO"] + m["E_STEP"] * r[9 + j] for j in range(3)], b - a)
            p = r[4 : 4 + kp]
            if any(x == m["PITCH_NONE"] for x in p):
                continue
            v0 = a + min(r[2], b - a)
            v1 = b - min(r[3], b - a)
            if v1 > v0:
                st = interp([m["ST_LO"] + m["ST_STEP"] * x for x in p], v1 - v0)
                f0[v0:v1] = 100.0 * np.power(2.0, st / 12.0)
        return f0, en

    def _render_window(
        self, dec_ids: list[int], rows: list[list[int]], dur: list[int], style: np.ndarray, pitch_shift: float = 0.0
    ) -> tuple[np.ndarray, int]:
        nd = len(dec_ids)
        f0, en = self._decode_f0_en(dur, rows)
        if pitch_shift:
            f0 *= float(2.0 ** (pitch_shift / 12.0))
        t_frames = sum(dur)
        aln = np.zeros((1, nd, t_frames), dtype=np.float32)
        f = 0
        for j, d in enumerate(dur):
            if d > 0:
                aln[0, j, f : f + d] = 1.0
                f += d
        audio = self.sess["decoder"].run(
            None,
            {
                "ids": np.array([dec_ids], dtype=np.int64),
                "aln": aln,
                "f0": f0[None, :],
                "en": en[None, :],
                "style": style[None, :],
            },
        )[0]
        return np.clip(audio.reshape(-1).astype(np.float32), -1.0, 1.0), t_frames

    def synthesize_stream(
        self,
        text: str,
        lang: str | None = None,
        voice: str = "ahana",
        speed: float = 1.0,
        stop_check: Callable[[], bool] | None = None,
    ) -> Iterator[bytes]:
        """Yields 24 kHz 16-bit signed mono PCM bytes incrementally per clause/window."""
        use_lang = detect_script_language(text, lang or "en")
        use_voice = voice if voice in self.voices else "ahana"
        m = self.meta
        inf = dict(m["inference"])
        if speed:
            inf["speed"] = float(speed)

        pieces = self.split_sentences(text, use_lang)
        if not pieces:
            return

        style = np.array(self.voices[use_voice][:128], dtype=np.float32)
        names = m["names"]
        k_heads = len(names)
        pause_set = set(m["pause_ids"])
        breath_id = int(m["breath_id"])
        space_id = int(m.get("space_id", 16))
        clause_set = (pause_set - {space_id}) | {breath_id}
        temps = [inf["voicing_temp"] if n in ("voiced", "uv0", "uv1") else inf["writer_temp"] for n in names]

        stream_first = int(inf.get("stream_first", 14))
        stream_small = int(inf.get("stream_small", 12))
        stream_ctx = int(inf.get("stream_ctx", 6))
        stream_fade = int(inf.get("stream_fade", 480))
        chunk_target = 28

        for p_idx, sent in enumerate(pieces):
            if stop_check and stop_check():
                return
            piece = self.build_piece(sent, use_lang)
            ids = piece["ids"]
            ne = len(ids)
            if ne <= 2:
                continue

            wv, has = self._word_vectors(piece)
            spk = m["voices"].index(use_voice)
            li = m["writer_langs"].index(use_lang)
            h_tensor = self.sess["reader"].run(
                None,
                {
                    "enc_ids": np.array([ids], dtype=np.int64),
                    "word_vec": wv,
                    "has_word": has,
                    "spk": np.array([spk], dtype=np.int64),
                    "lang": np.array([li], dtype=np.int64),
                },
            )[0]  # (1, Ne, d)

            mem_k, mem_v = self.sess["writer_mem"].run(None, {"H": h_tensor})
            layers, _, nh, _, hd = mem_k.shape
            past_k = np.zeros((layers, 1, nh, 0, hd), dtype=np.float32)
            past_v = np.zeros((layers, 1, nh, 0, hd), dtype=np.float32)

            rng = np.random.default_rng(int(inf.get("seed", 0)))
            queue: list[tuple[int, int]] = [(tok, i) for i, tok in enumerate(ids)]
            dec_ids: list[int] = []
            rows: list[list[int]] = []
            dur: list[int] = []
            prev_p5 = int(m["REF_P"])
            prev_e3 = int(m["REF_E"])
            carry = 0.0
            done = 0
            done_x = 0
            tail: np.ndarray | None = None

            def clamp_p(x: int) -> int:
                return min(max(x, 0), int(m["N_ST"]) - 1)

            def clamp_e(x: int) -> int:
                return min(max(x, 0), int(m["N_E"]) - 1)

            while queue:
                if stop_check and stop_check():
                    return
                tok, idx = queue.pop(0)
                dec_ids.append(tok)
                prev_row = rows[-1] if rows else [0] * k_heads
                is_first = np.array([1.0 if not rows else 0.0], dtype=np.float32)
                h_out, past_k, past_v = self.sess["writer_kv"].run(
                    None,
                    {
                        "hrow": h_tensor[:, idx : idx + 1, :],
                        "dec_id": np.array([[tok]], dtype=np.int64),
                        "prev": np.array([prev_row], dtype=np.int64),
                        "first": is_first,
                        "past_k": past_k,
                        "past_v": past_v,
                        "mem_k": mem_k,
                        "mem_v": mem_v,
                    },
                )
                acc = h_out[0].copy()
                row: list[int] = []
                for k in range(k_heads):
                    if 2 <= k <= 8 and row[1] == 0:
                        a = int(m["PITCH_NONE"]) if k >= 4 else 0
                    else:
                        logits = self.heads[k]["w2"].mv(_gelu(self.heads[k]["w1"].mv(acc, self.heads[k]["b1"])), self.heads[k]["b2"])
                        c = self._sample(logits, float(temps[k]), rng)
                        if k == 4:
                            a = clamp_p(prev_p5 + c - int(m["D_P"]))
                        elif 5 <= k <= 8:
                            a = clamp_p(row[k - 1] + c - int(m["D_P"]))
                        elif k == 9:
                            a = clamp_e(prev_e3 + c - int(m["D_E"]))
                        elif 10 <= k <= 11:
                            a = clamp_e(row[k - 1] + c - int(m["D_E"]))
                        else:
                            a = c
                    if k == 12 and not (tok in pause_set and tok != breath_id and queue):
                        a = 0
                    row.append(a)
                    acc += self.heads[k]["emb"].w[a]

                rows.append(row)
                if row[1] == 1:
                    prev_p5 = row[8]
                prev_e3 = row[11]
                if row[12] == 1:
                    queue.insert(0, (breath_id, idx))

                t = len(rows) - 1
                is_last = len(queue) == 0
                d = int(row[0])
                if t == 0 or is_last:
                    d = min(d, int(inf["edge_max"]))
                if inf["speed"] != 1.0:
                    x = d / inf["speed"] + carry
                    y = max(0, int(round(x)))
                    carry = x - y
                    d = y
                dur.append(d)

                ready = len(dur) if is_last else len(dur) - stream_ctx
                pending = ready - done
                should_emit = False
                cut = -1
                if is_last:
                    cut = len(dur)
                    should_emit = True
                elif done == 0 and pending >= stream_first:
                    for c_idx in range(done + stream_small, ready):
                        if dec_ids[c_idx] in clause_set or dec_ids[c_idx] == space_id:
                            cut = c_idx
                            break
                    if cut < 0 and pending >= chunk_target:
                        cut = ready
                    should_emit = cut > done
                elif done > 0 and pending >= chunk_target:
                    for c_idx in range(ready - 1, done + stream_small - 1, -1):
                        if dec_ids[c_idx] in clause_set or dec_ids[c_idx] == space_id:
                            cut = c_idx
                            break
                    if cut < 0:
                        cut = ready
                    should_emit = cut > done

                if should_emit and cut > done:
                    cut_x = 0 if is_last else (dur[cut] // 2 if dec_ids[cut] in clause_set else 0)
                    a_idx = max(0, done - stream_ctx)
                    b_idx = len(dur) if is_last else min(len(dur), cut + stream_ctx)
                    dw = dur[a_idx:b_idx]
                    audio, t_frames = self._render_window(
                        dec_ids[a_idx:b_idx], rows[a_idx:b_idx], dw, style, float(inf.get("pitch_shift", 0.0))
                    )
                    spu = (len(audio) / t_frames) if t_frames else 0.0

                    def offset_samples(i_abs: int, x_sub: int) -> int:
                        return int(round((sum(dw[: i_abs - a_idx]) + x_sub) * spu))

                    s_from = offset_samples(done, done_x)
                    s_to = len(audio) if is_last else offset_samples(cut, cut_x)
                    seg = audio[s_from : (len(audio) if is_last else min(len(audio), s_to + stream_fade))].copy()
                    if tail is not None and len(seg) > 0:
                        k_fade = min(len(tail), len(seg))
                        w_fade = (np.arange(k_fade, dtype=np.float32) + 0.5) / k_fade
                        seg[:k_fade] = tail[:k_fade] * (1.0 - w_fade) + seg[:k_fade] * w_fade
                    if is_last:
                        out_f = seg
                        tail = None
                    else:
                        split_at = max(0, s_to - s_from)
                        out_f = seg[:split_at]
                        tail = seg[split_at:] if split_at < len(seg) else None
                    done = cut
                    done_x = cut_x
                    if len(out_f) > 0:
                        pcm16 = (np.clip(out_f, -1.0, 1.0) * 32767.0).astype("<i2").tobytes()
                        yield pcm16

            # Short natural breath gap between sentences
            if p_idx + 1 < len(pieces):
                yield np.zeros(int(0.14 * MITHI_SAMPLE_RATE), dtype="<i2").tobytes()


@dataclass
class MithiEdgeTTSSettings(TTSSettings):
    """Runtime settings for MithiEdgeTTSService."""

    speed: float | None | NotGiven = field(default_factory=lambda: NOT_GIVEN)
    auto_detect_script: bool | NotGiven = field(default_factory=lambda: NOT_GIVEN)


class MithiEdgeTTSService(TTSService):
    """Pipecat TTSService streaming 24 kHz audio from cached Oomni/mithi-v1-edge ONNX."""

    Settings = MithiEdgeTTSSettings
    _settings: Settings

    def __init__(
        self,
        *,
        engine: MithiEdgeEngine | None = None,
        onnx_dir: Path | str = DEFAULT_MITHI_ONNX_DIR,
        voice: str = "ahana",
        language: str = "en",
        speed: float = 1.0,
        settings: Settings | None = None,
        **kwargs,
    ):
        default_settings = self.Settings(
            model="Oomni/mithi-v1-edge",
            voice=voice,
            language=language,
            speed=speed,
            auto_detect_script=True,
        )
        if settings is not None:
            default_settings.apply_update(settings)

        super().__init__(
            text_aggregation_mode=TextAggregationMode.SENTENCE,
            push_start_frame=True,
            push_stop_frames=True,
            sample_rate=MITHI_SAMPLE_RATE,
            settings=default_settings,
            **kwargs,
        )
        self._engine = engine or MithiEdgeEngine(onnx_dir=onnx_dir)
        self._stop_event = threading.Event()
        self.on_first_audio_cb: Callable[[float, str], None] | None = None

    def can_generate_metrics(self) -> bool:
        return True

    async def cancel(self, frame):
        self._stop_event.set()
        await super().cancel(frame)

    async def _handle_interruption(self, frame, direction):
        self._stop_event.set()
        await super()._handle_interruption(frame, direction)

    @traced_tts
    async def run_tts(self, text: str, context_id: str) -> AsyncGenerator[Frame, None]:
        clean = (text or "").strip()
        if not clean:
            return
        self._stop_event.clear()
        start_t = time.perf_counter()
        first_chunk_logged = False
        voice = str(self._settings.voice or "ahana")
        lang = str(self._settings.language or "en")
        speed = float(self._settings.speed or 1.0)
        stop_event = self._stop_event

        gen = self._engine.synthesize_stream(
            clean,
            lang=lang,
            voice=voice,
            speed=speed,
            stop_check=stop_event.is_set,
        )

        def _next_chunk(it):
            try:
                return next(it)
            except StopIteration:
                return None

        async def _async_pcm():
            nonlocal first_chunk_logged
            while not stop_event.is_set():
                chunk = await asyncio.to_thread(_next_chunk, gen)
                if chunk is None or stop_event.is_set():
                    return
                if not first_chunk_logged:
                    first_chunk_logged = True
                    ms = (time.perf_counter() - start_t) * 1000.0
                    logger.info(f"[MithiEdgeTTS] First audio chunk in {ms:.1f} ms for [{clean[:48]}]")
                    if self.on_first_audio_cb:
                        self.on_first_audio_cb(ms, clean)
                yield chunk

        try:
            await self.start_tts_usage_metrics(clean)
            async for frame in self._stream_audio_frames_from_iterator(
                _async_pcm(),
                in_sample_rate=MITHI_SAMPLE_RATE,
                context_id=context_id,
            ):
                await self.stop_ttfb_metrics()
                if stop_event.is_set():
                    break
                yield frame
        except Exception as exc:
            logger.error(f"MithiEdgeTTSService error: {exc}")
            yield ErrorFrame(error=f"Mithi Edge TTS error: {exc}")
        finally:
            await self.stop_ttfb_metrics()
