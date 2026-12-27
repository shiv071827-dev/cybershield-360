import * as ort from 'onnxruntime-web/wasm';
import { MithiEngine } from './mithi-engine.js';
import {
  buildMithiPiece,
  EspeakPhonemizer,
  loadNpyInt,
  SentencePieceUnigram,
  splitNormalizedSentences,
} from './mithi-frontend.js';

/**
 * CYBERSHIELD 360 — Mithi v1 Edge Dedicated Web Worker
 * ---------------------------------------------------------------------------
 * Lazy-downloads and caches official Apache-2.0 Mithi ONNX weights (~38.9 MB)
 * and GPL-3.0 eSpeak-NG WASM assets in CacheStorage on first voice fallback
 * use, ensuring zero external transmission of conversation text.
 */

const CACHE_NAME = 'cybershield-mithi-v1-edge-v1';
const HF_ONNX_BASE = 'https://huggingface.co/Oomni/mithi-v1-edge/resolve/main/onnx/';
const HF_ESPEAK_BASE = 'https://huggingface.co/spaces/Oomni/mithi-v1-edge-demo/resolve/main/vendor/espeak/';
const ORT_DIST_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ort.env.versions?.web || '1.31.1'}/dist/`;

const ONNX_GRAPH_SIZES = {
  bert: 10513200,
  decoder: 17829547,
  writer_kv: 2824544,
  writer_mem: 384181,
  reader: 2474726,
};

const SUPPORT_ASSET_SIZES = {
  'depth.bin.gz': 1032156,
  'spiece.model.gz': 2238533,
  'old2new.npy.gz': 247546,
  'depth.json': 8616,
  'voices.json': 26751,
  'mithi.json': 832,
};

const ESPEAK_ASSET_SIZES = {
  'espeak-ng.js': 833116,
  'espeak-ng.data': 1908951,
};

const TOTAL_ESTIMATED_BYTES =
  Object.values(ONNX_GRAPH_SIZES).reduce((a, b) => a + b, 0) +
  Object.values(SUPPORT_ASSET_SIZES).reduce((a, b) => a + b, 0) +
  Object.values(ESPEAK_ASSET_SIZES).reduce((a, b) => a + b, 0);

let initPromise = null;
let engine = null;
let phonemizer = null;
let spm = null;
let old2new = null;
let activeSynthId = 0;
let taskChain = Promise.resolve();
const objectUrlsToKeep = [];

function emit(msg, transfer = []) {
  self.postMessage(msg, transfer);
}

async function openAssetCache() {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function fetchBinaryCached(url, { gunzip = false, mimeType = 'application/octet-stream', onDeltaBytes } = {}) {
  const cache = await openAssetCache();
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const buf = new Uint8Array(await hit.arrayBuffer());
        onDeltaBytes?.(buf.byteLength, true);
        return buf;
      }
    } catch {
      // Cache read miss/corrupt -> refetch
    }
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Unable to fetch ${url} (HTTP ${res.status})`);
  }

  let stream = res.body;
  if (stream && onDeltaBytes) {
    stream = stream.pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          onDeltaBytes(chunk.byteLength, false);
          controller.enqueue(chunk);
        },
      })
    );
  }

  if (stream && gunzip && typeof DecompressionStream !== 'undefined') {
    stream = stream.pipeThrough(new DecompressionStream('gzip'));
  }

  const arrayBuffer = stream ? await new Response(stream).arrayBuffer() : await res.arrayBuffer();
  const u8 = new Uint8Array(arrayBuffer);

  if (!stream && onDeltaBytes) {
    onDeltaBytes(u8.byteLength, false);
  }

  if (cache) {
    try {
      await cache.put(
        url,
        new Response(u8, {
          headers: { 'Content-Type': mimeType },
        })
      );
    } catch {
      // Storage quota full -> still work from memory
    }
  }

  return u8;
}

async function prepareOrtWasmPaths() {
  ort.env.wasm.numThreads = 1;
  try {
    const [mjsBytes, wasmBytes] = await Promise.all([
      fetchBinaryCached(`${ORT_DIST_BASE}ort-wasm-simd-threaded.mjs`, {
        mimeType: 'application/javascript',
      }),
      fetchBinaryCached(`${ORT_DIST_BASE}ort-wasm-simd-threaded.wasm`, {
        mimeType: 'application/wasm',
      }),
    ]);
    const mjsUrl = URL.createObjectURL(new Blob([mjsBytes], { type: 'application/javascript' }));
    const wasmUrl = URL.createObjectURL(new Blob([wasmBytes], { type: 'application/wasm' }));
    objectUrlsToKeep.push(mjsUrl, wasmUrl);
    ort.env.wasm.wasmPaths = { mjs: mjsUrl, wasm: wasmUrl };
  } catch {
    // Fallback to direct CDN string path
    ort.env.wasm.wasmPaths = ORT_DIST_BASE;
  }
}

async function ensureInitialized() {
  if (engine && phonemizer && spm && old2new) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    let loadedBytes = 0;
    const trackBytes = (delta) => {
      loadedBytes = Math.min(TOTAL_ESTIMATED_BYTES, loadedBytes + Math.max(0, delta || 0));
      const pct = Math.min(96, Math.round((loadedBytes / TOTAL_ESTIMATED_BYTES) * 96));
      emit({
        type: 'progress',
        stage: 'downloading',
        percent: pct,
        loadedBytes,
        totalBytes: TOTAL_ESTIMATED_BYTES,
      });
    };

    await prepareOrtWasmPaths();

    const sessionOpts = {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'disabled',
    };

    const sessions = {};
    const files = { sessions };

    const espeakPromise = (async () => {
      const [jsBytes, dataBytes] = await Promise.all([
        fetchBinaryCached(`${HF_ESPEAK_BASE}espeak-ng.js`, {
          mimeType: 'application/javascript',
          onDeltaBytes: trackBytes,
        }),
        fetchBinaryCached(`${HF_ESPEAK_BASE}espeak-ng.data`, {
          mimeType: 'application/octet-stream',
          onDeltaBytes: trackBytes,
        }),
      ]);
      const jsUrl = URL.createObjectURL(new Blob([jsBytes], { type: 'application/javascript' }));
      const dataUrl = URL.createObjectURL(new Blob([dataBytes], { type: 'application/octet-stream' }));
      const dataBuffer = dataBytes.buffer.slice(dataBytes.byteOffset, dataBytes.byteOffset + dataBytes.byteLength);
      objectUrlsToKeep.push(jsUrl, dataUrl);
      const { default: createEspeak } = await import(/* @vite-ignore */ jsUrl);
      const espeakModule = await createEspeak({
        locateFile: () => dataUrl,
        getPreloadedPackage: () => dataBuffer,
      });
      return new EspeakPhonemizer(espeakModule);
    })();

    const graphPromises = Object.keys(ONNX_GRAPH_SIZES).map(async (name) => {
      const modelBytes = await fetchBinaryCached(`${HF_ONNX_BASE}${name}.onnx.gz`, {
        gunzip: true,
        onDeltaBytes: trackBytes,
      });
      sessions[name] = await ort.InferenceSession.create(modelBytes, sessionOpts);
    });

    const supportPromises = ['depth.bin.gz', 'spiece.model.gz', 'old2new.npy.gz'].map(async (fname) => {
      files[fname.replace(/\.gz$/, '')] = await fetchBinaryCached(`${HF_ONNX_BASE}${fname}`, {
        gunzip: true,
        onDeltaBytes: trackBytes,
      });
    });

    const jsonPromises = ['depth.json', 'voices.json', 'mithi.json'].map(async (fname) => {
      const raw = await fetchBinaryCached(`${HF_ONNX_BASE}${fname}`, {
        mimeType: 'application/json',
        onDeltaBytes: trackBytes,
      });
      files[fname] = JSON.parse(new TextDecoder().decode(raw));
    });

    emit({ type: 'progress', stage: 'initializing', percent: 97, loadedBytes, totalBytes: TOTAL_ESTIMATED_BYTES });

    const [resolvedPhonemizer] = await Promise.all([
      espeakPromise,
      ...graphPromises,
      ...supportPromises,
      ...jsonPromises,
    ]);

    phonemizer = resolvedPhonemizer;
    spm = new SentencePieceUnigram(files['spiece.model']);
    old2new = loadNpyInt(files['old2new.npy']);

    engine = new MithiEngine(ort, files);
    await engine.init();

    emit({ type: 'progress', stage: 'ready', percent: 100, loadedBytes: TOTAL_ESTIMATED_BYTES, totalBytes: TOTAL_ESTIMATED_BYTES });
    emit({ type: 'ready' });
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

async function handleSynth({ id, text, lang, voice, opts }) {
  activeSynthId = id;
  await ensureInitialized();
  if (activeSynthId !== id) {
    emit({ type: 'cancelled', id });
    return;
  }

  const maxPhonemes = engine.meta?.inference?.max_phonemes_per_piece || 400;
  const sentences = splitNormalizedSentences(text, lang, phonemizer, maxPhonemes);
  if (sentences.length === 0) {
    emit({ type: 'done', id });
    return;
  }

  const isCancelled = () => activeSynthId !== id;

  for (let i = 0; i < sentences.length; i++) {
    if (isCancelled()) {
      emit({ type: 'cancelled', id });
      return;
    }
    if (i > 0) {
      // Natural short conversational pause between sentences (150ms @ 24 kHz)
      const pause = new Float32Array(3600);
      emit({ type: 'chunk', id, audio: pause, isFinalPiece: false }, [pause.buffer]);
    }

    const piece = buildMithiPiece(sentences[i], lang, phonemizer, spm, old2new);
    const ok = await engine.synthPieceStream(
      piece,
      lang,
      voice,
      opts,
      (audioChunk, isSegmentFinal) => {
        if (isCancelled()) return;
        const copy = audioChunk instanceof Float32Array ? audioChunk.slice() : new Float32Array(audioChunk);
        emit(
          {
            type: 'chunk',
            id,
            audio: copy,
            isFinalPiece: isSegmentFinal && i === sentences.length - 1,
          },
          [copy.buffer]
        );
      },
      isCancelled
    );

    if (!ok || isCancelled()) {
      emit({ type: 'cancelled', id });
      return;
    }
  }

  emit({ type: 'done', id });
}

self.onmessage = (event) => {
  const msg = event.data || {};
  if (msg.type === 'stop') {
    activeSynthId = -1;
    return;
  }

  taskChain = taskChain.then(async () => {
    try {
      if (msg.type === 'init') {
        await ensureInitialized();
      } else if (msg.type === 'synth') {
        await handleSynth(msg);
      }
    } catch (err) {
      emit({
        type: 'error',
        id: msg.id ?? null,
        message: err?.message || String(err),
      });
    }
  });
};
