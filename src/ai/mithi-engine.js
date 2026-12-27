/**
 * CYBERSHIELD 360 — Mithi v1 Edge ONNX Inference Engine
 * ---------------------------------------------------------------------------
 * Clean, readable ES module derived from Oomni/mithi-v1-edge (Apache-2.0):
 * https://huggingface.co/Oomni/mithi-v1-edge
 * Executes bert.onnx, reader.onnx, writer_mem.onnx, writer_kv.onnx, and
 * decoder.onnx locally in the browser using onnxruntime-web (MIT).
 */

const SQRT1_2 = Math.SQRT1_2;

function erfApprox(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (t *
                        (0.27886807 +
                          t * (t * (1.48851587 + t * (0.17087277 * t - 0.82215223)) - 1.13520398)) -
                        0.18628806))))
    );
  return x >= 0 ? 1 - r : r - 1;
}

function gelu(x) {
  return 0.5 * x * (1 + erfApprox(x * SQRT1_2));
}

function createRng(seed) {
  let a = (seed >>> 0) || 2654435769;
  return () => {
    a = (a + 1831565813) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class QuantMatrix {
  constructor(binBuffer, parts) {
    const p = parts.q || parts.f;
    this.rows = p.shape.length === 2 ? p.shape[0] : 1;
    this.cols = p.shape.length === 2 ? p.shape[1] : p.shape[0];
    if (parts.q) {
      this.q = new Int8Array(binBuffer, parts.q.offset, this.rows * this.cols);
      this.s = new Float32Array(binBuffer.slice(parts.s.offset, parts.s.offset + 4 * this.rows));
    } else {
      this.f = new Float32Array(binBuffer.slice(p.offset, p.offset + 4 * this.rows * this.cols));
    }
  }

  mv(x, bias) {
    const { rows, cols } = this;
    const y = new Float32Array(rows);
    for (let r = 0; r < rows; r++) {
      let acc = 0;
      const offset = r * cols;
      if (this.q) {
        for (let c = 0; c < cols; c++) acc += this.q[offset + c] * x[c];
        acc *= this.s[r];
      } else {
        for (let c = 0; c < cols; c++) acc += this.f[offset + c] * x[c];
      }
      y[r] = bias ? acc + bias.f[r] : acc;
    }
    return y;
  }

  addRow(acc, r) {
    const offset = r * this.cols;
    if (this.q) {
      const s = this.s[r];
      for (let c = 0; c < this.cols; c++) acc[c] += this.q[offset + c] * s;
    } else {
      for (let c = 0; c < this.cols; c++) acc[c] += this.f[offset + c];
    }
  }
}

export class MithiEngine {
  constructor(ort, files, opts = {}) {
    this.ort = ort;
    this.files = files;
    this.opts = opts;
    this.meta = files['mithi.json'];
    this.voices = files['voices.json'];
    this.sessions = {};
    this.heads = [];
    this.d = 0;
  }

  async init(onStage) {
    const sessionOpts = {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'disabled',
    };

    const hasKv = Boolean(this.files.sessions?.writer_kv || this.files['writer_kv.onnx']);
    const modelNames = [
      'bert',
      'reader',
      ...(hasKv ? ['writer_mem', 'writer_kv'] : ['writer_step']),
      ...(this.opts.decoder ? [] : ['decoder']),
    ];

    for (const name of modelNames) {
      onStage?.(name);
      if (this.files.sessions?.[name]) {
        this.sessions[name] = this.files.sessions[name];
        continue;
      }
      const bytes = this.files[`${name}.onnx`];
      this.sessions[name] = await this.ort.InferenceSession.create(
        bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
        sessionOpts
      );
    }

    const rawBin = this.files['depth.bin'];
    const binBuffer =
      rawBin instanceof Uint8Array
        ? rawBin.buffer.slice(rawBin.byteOffset, rawBin.byteOffset + rawBin.byteLength)
        : rawBin;

    const parts = {};
    for (const t of this.files['depth.json'].tensors) {
      parts[t.name] ??= {};
      parts[t.name][t.part] = t;
    }

    const mat = (n) => new QuantMatrix(binBuffer, parts[n]);
    this.heads = this.meta.names.map((_, k) => ({
      w1: mat(`w1_${k}`),
      b1: mat(`b1_${k}`),
      w2: mat(`w2_${k}`),
      b2: mat(`b2_${k}`),
      emb: mat(`emb_${k}`),
    }));
    this.d = this.files['depth.json'].d;
  }

  tensor(type, data, dims) {
    return new this.ort.Tensor(type, data, dims);
  }

  i64(arr, dims) {
    return this.tensor('int64', BigInt64Array.from(arr, (x) => BigInt(x)), dims);
  }

  async wordVectors(piece) {
    const n = piece.ids.length;
    const D = 768;
    const wv = new Float32Array(n * D);
    const has = new Uint8Array(n);

    if (piece.n_groups !== piece.words.length || !piece.words.length) {
      return { wv, has };
    }

    const np = piece.bert_ids.length;
    const hidden = (
      await this.sessions.bert.run({
        pieces: this.i64(piece.bert_ids, [1, np]),
      })
    ).hidden.data;

    const W = piece.words.length;
    const sum = new Float32Array(W * D);
    const cnt = new Float32Array(W);

    for (let i = 0; i < np; i++) {
      const w = piece.owner[i];
      if (w < 0) continue;
      cnt[w] += 1;
      for (let c = 0; c < D; c++) {
        sum[w * D + c] += hidden[i * D + c];
      }
    }
    for (let w = 0; w < W; w++) {
      const k = Math.max(cnt[w], 1);
      for (let c = 0; c < D; c++) sum[w * D + c] /= k;
    }
    for (let t = 0; t < n; t++) {
      const w = piece.tok_word[t];
      has[t] = w >= 0 ? 1 : 0;
      const src = Math.max(w, 0);
      wv.set(sum.subarray(src * D, src * D + D), t * D);
    }

    return { wv, has };
  }

  async readText(piece, lang, voice) {
    const ids = piece.ids;
    const Ne = ids.length;
    const { wv, has } = await this.wordVectors(piece);
    const spk = this.meta.voices.indexOf(voice);
    const li = this.meta.writer_langs.indexOf(lang);
    if (spk < 0 || li < 0) {
      throw new Error(`Unsupported voice (${voice}) or language (${lang})`);
    }
    return (
      await this.sessions.reader.run({
        enc_ids: this.i64(ids, [1, Ne]),
        word_vec: this.tensor('float32', wv, [1, Ne, 768]),
        has_word: this.tensor('bool', has, [1, Ne]),
        spk: this.i64([spk], [1]),
        lang: this.i64([li], [1]),
      })
    ).H.data;
  }

  head(k, acc) {
    const H = this.heads[k];
    const h = H.w1.mv(acc, H.b1);
    for (let i = 0; i < h.length; i++) h[i] = gelu(h[i]);
    return H.w2.mv(h, H.b2);
  }

  static sample(logits, temp, rand) {
    let best = 0;
    for (let i = 1; i < logits.length; i++) {
      if (logits[i] > logits[best]) best = i;
    }
    if (temp <= 0) return best;
    const p = new Float64Array(logits.length);
    let z = 0;
    for (let i = 0; i < logits.length; i++) {
      p[i] = Math.exp((logits[i] - logits[best]) / temp);
      z += p[i];
    }
    let u = rand() * z;
    for (let i = 0; i < p.length; i++) {
      u -= p[i];
      if (u <= 0) return i;
    }
    return p.length - 1;
  }

  async *writeSteps(H, Ne, ids, opts, rand) {
    const m = this.meta;
    const s = { ...m.inference, ...opts };
    const names = m.names;
    const K = names.length;
    const pauseSet = new Set(m.pause_ids);
    const BREATH = m.breath_id;
    const temps = names.map((n) => (['voiced', 'uv0', 'uv1'].includes(n) ? s.voicing_temp : s.writer_temp));
    const Ht = this.tensor('float32', H, [1, Ne, this.d]);
    const queue = ids.map((t, i) => [t, i]);
    const decIds = [];
    const decMap = [];
    const rows = [];
    let prevP5 = m.REF_P;
    let prevE3 = m.REF_E;

    const clampP = (x) => Math.min(Math.max(x, 0), m.N_ST - 1);
    const clampE = (x) => Math.min(Math.max(x, 0), m.N_E - 1);

    const kv = this.sessions.writer_kv;
    let mem = null;
    let past = null;

    if (kv) {
      mem = await this.sessions.writer_mem.run({ H: Ht });
      const [L, , nh, , hd] = mem.mem_k.dims;
      const none = () => this.tensor('float32', new Float32Array(0), [L, 1, nh, 0, hd]);
      past = { k: none(), v: none() };
    }

    while (queue.length > 0) {
      const [tok, idx] = queue.shift();
      decIds.push(tok);
      decMap.push(idx);
      const Nd = decIds.length;
      let out;

      if (kv) {
        out = await kv.run({
          hrow: this.tensor('float32', H.subarray(idx * this.d, (idx + 1) * this.d), [1, 1, this.d]),
          dec_id: this.i64([tok], [1, 1]),
          prev: this.i64(rows.length ? rows[rows.length - 1] : new Array(K).fill(0), [1, K]),
          first: this.tensor('float32', Float32Array.of(rows.length ? 0 : 1), [1]),
          past_k: past.k,
          past_v: past.v,
          mem_k: mem.mem_k,
          mem_v: mem.mem_v,
        });
        past = { k: out.present_k, v: out.present_v };
      } else {
        const ctx = new Array(Nd * K).fill(0);
        for (let r = 0; r < rows.length; r++) {
          for (let k = 0; k < K; k++) ctx[r * K + k] = rows[r][k];
        }
        out = await this.sessions.writer_step.run({
          H: Ht,
          dec_ids: this.i64(decIds, [1, Nd]),
          dec_map: this.i64(decMap, [1, Nd]),
          ctx: this.i64(ctx, [1, Nd, K]),
        });
      }

      const acc = Float32Array.from(out.h.data);
      const row = [];
      for (let k = 0; k < K; k++) {
        let val;
        if (k >= 2 && k <= 8 && row[1] === 0) {
          val = k >= 4 ? m.PITCH_NONE : 0;
        } else {
          const c = MithiEngine.sample(this.head(k, acc), temps[k], rand);
          if (k === 4) val = clampP(prevP5 + c - m.D_P);
          else if (k >= 5 && k <= 8) val = clampP(row[k - 1] + c - m.D_P);
          else if (k === 9) val = clampE(prevE3 + c - m.D_E);
          else if (k >= 10 && k <= 11) val = clampE(row[k - 1] + c - m.D_E);
          else val = c;
        }

        if (k === 12 && (!pauseSet.has(tok) || tok === BREATH || queue.length === 0)) {
          val = 0;
        }
        row.push(val);
        this.heads[k].emb.addRow(acc, val);
      }

      rows.push(row);
      if (row[1] === 1) prevP5 = row[8];
      prevE3 = row[11];
      if (row[12] === 1) queue.unshift([BREATH, idx]);

      yield { decIds, decMap, rows, last: queue.length === 0 };
    }
  }

  decode(dur, rows) {
    const m = this.meta;
    const Kp = m.K_PITCH;
    const n = 2 * dur.reduce((a, b) => a + b, 0);
    const f0 = new Float32Array(n);
    const en = new Float32Array(n);

    const interp = (pts, len, out, off) => {
      const k = pts.length;
      for (let x = 0; x < len; x++) {
        const pos = ((x + 0.5) * k) / len - 0.5;
        let v;
        if (pos <= 0) v = pts[0];
        else if (pos >= k - 1) v = pts[k - 1];
        else {
          const j = Math.floor(pos);
          const frac = pos - j;
          v = pts[j] * (1 - frac) + pts[j + 1] * frac;
        }
        out[off + x] = v;
      }
    };

    let s = 0;
    for (let t = 0; t < dur.length; t++) {
      const d = dur[t];
      if (!d) continue;
      const a = 2 * s;
      const b = 2 * (s + d);
      s += d;
      const r = rows[t];
      interp([r[9], r[10], r[11]].map((e) => m.E_LO + m.E_STEP * e), b - a, en, a);

      const p = r.slice(4, 4 + Kp);
      if (p.some((x) => x === m.PITCH_NONE)) continue;

      const v0 = a + Math.min(r[2], b - a);
      const v1 = b - Math.min(r[3], b - a);
      if (v1 > v0) {
        const st = new Float32Array(v1 - v0);
        interp(p.map((x) => m.ST_LO + m.ST_STEP * x), v1 - v0, st, 0);
        for (let x = 0; x < st.length; x++) {
          f0[v0 + x] = 100 * Math.pow(2, st[x] / 12);
        }
      }
    }

    return { f0, en };
  }

  async render(decIds, rows, dur, style, pitchShift) {
    const Nd = decIds.length;
    const { f0, en } = this.decode(dur, rows);
    const shift = Math.pow(2, (pitchShift ?? 0) / 12);
    for (let i = 0; i < f0.length; i++) f0[i] *= shift;

    const T = dur.reduce((a, b) => a + b, 0);
    const aln = new Float32Array(Nd * T);
    for (let j = 0, f = 0; j < Nd; j++) {
      for (let x = 0; x < dur[j]; x++, f++) {
        aln[j * T + f] = 1;
      }
    }

    const audio = (
      await this.sessions.decoder.run({
        ids: this.i64(decIds, [1, Nd]),
        aln: this.tensor('float32', aln, [1, Nd, T]),
        f0: this.tensor('float32', f0, [1, 2 * T]),
        en: this.tensor('float32', en, [1, 2 * T]),
        style: this.tensor('float32', style, [1, 128]),
      })
    ).audio.data;

    for (let i = 0; i < audio.length; i++) {
      audio[i] = Math.max(-1, Math.min(1, audio[i]));
    }
    return { audio, T };
  }

  async synthPieceStream(piece, lang, voice, opts = {}, onChunk = () => {}, shouldStop = () => false) {
    const m = this.meta;
    const s = { ...m.inference, ...opts };
    const rand = createRng(s.seed ?? 0);
    const H = await this.readText(piece, lang, voice);
    const style = Float32Array.from(this.voices[voice].slice(0, 128));
    const speed = s.speed ?? 1.0;

    const ctxFrames = 6;
    const fadeSamples = 480;
    const SPACE = m.space_id ?? 16;
    const clause = new Set([...m.pause_ids.filter((t) => t !== SPACE), m.breath_id]);
    const wordsSet = new Set([SPACE]);

    const dur = [];
    let decIds = [];
    let rows = [];
    let done = 0;
    let doneX = 0;
    let tail = null;

    const firstIn = (lo, hi, set) => {
      for (let c = lo; c < hi; c++) if (set.has(decIds[c])) return c;
      return -1;
    };

    const emitSegment = async (cut, isFinal, cutX = 0) => {
      const a = Math.max(0, done - ctxFrames);
      const b = isFinal ? dur.length : Math.min(dur.length, cut + ctxFrames);
      const dw = dur.slice(a, b);
      const { audio, T } = await this.render(decIds.slice(a, b), rows.slice(a, b), dw, style, s.pitch_shift);
      const spu = T ? audio.length / T : 0;

      const offsetAt = (idx, extra) => {
        let sumUnits = extra;
        for (let i = 0; i < idx - a; i++) sumUnits += dw[i];
        return Math.round(sumUnits * spu);
      };

      const from = offsetAt(done, doneX);
      const to = isFinal ? audio.length : offsetAt(cut, cutX);
      const seg = audio.slice(from, isFinal ? audio.length : Math.min(audio.length, to + fadeSamples));

      if (tail) {
        const k = Math.min(tail.length, seg.length);
        for (let i = 0; i < k; i++) {
          const w = (i + 0.5) / k;
          seg[i] = tail[i] * (1 - w) + seg[i] * w;
        }
      }

      const out = isFinal ? seg : seg.slice(0, to - from);
      tail = isFinal ? null : seg.slice(to - from);
      done = cut;
      doneX = cutX;

      if (out.length > 0) {
        onChunk(out, isFinal);
      } else if (isFinal) {
        onChunk(new Float32Array(0), true);
      }
    };

    let carry = 0;
    let stepCount = 0;
    for await (const st of this.writeSteps(H, piece.ids.length, piece.ids, opts, rand)) {
      decIds = st.decIds;
      rows = st.rows;
      const t = rows.length - 1;
      let d = rows[t][0];
      if (t === 0 || st.last) d = Math.min(d, s.edge_max);
      if (speed !== 1) {
        const x = d / speed + carry;
        const y = Math.max(0, Math.round(x));
        carry = x - y;
        d = y;
      }
      dur.push(d);

      if (++stepCount % 16 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
      if (shouldStop()) return false;
      if (st.last) break;

      const ready = dur.length - ctxFrames;
      const pending = ready - done;
      const minChunk = done === 0 ? 18 : 28;
      if (pending <= minChunk) continue;

      let cut = firstIn(done + minChunk, Math.min(ready, done + minChunk * 3), clause);
      if (cut < 0 && pending < minChunk * 3) continue;
      if (cut < 0) cut = firstIn(done + minChunk, ready, wordsSet);
      if (cut < 0) cut = ready;

      const half = clause.has(decIds[cut]) ? Math.floor(dur[cut] / 2) : 0;
      await emitSegment(cut, false, half);
      await new Promise((r) => setTimeout(r, 0));
      if (shouldStop()) return false;
    }

    await emitSegment(dur.length, true, 0);
    return true;
  }
}
