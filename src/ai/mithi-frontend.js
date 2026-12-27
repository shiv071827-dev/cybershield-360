/**
 * CYBERSHIELD 360 — Pure-JS Frontend & SentencePiece Tokenizer for Oomni Mithi v1 Edge
 * -----------------------------------------------------------------------------------
 * Derived from Oomni/mithi-v1-edge (Apache-2.0) and Misaki/Kokoro (Apache-2.0),
 * using eSpeak-NG WebAssembly (GPL-3.0) for phonemization so local browser TTS runs
 * cleanly inside a Web Worker without loading Python or Pyodide.
 */

export const MITHI_ATTRIBUTION = {
  modelName: 'Oomni Mithi v1 Edge',
  modelUrl: 'https://huggingface.co/Oomni/mithi-v1-edge',
  license: 'Apache-2.0',
  selectedVoice: 'ahana',
  selectedVoiceLabel: 'Ahana (Female · Indian EN/HI/KN)',
  frontendCredits: 'Kokoro-82M (Apache-2.0), Misaki (Apache-2.0), ai4bharat/indic-bert (MIT), eSpeak-NG WASM (GPL-3.0)',
};

export const KOKORO_VOCAB = {
  ';': 1, ':': 2, ',': 3, '.': 4, '!': 5, '?': 6, '⁂': 7, '—': 9, '…': 10,
  '"': 11, '(': 12, ')': 13, '“': 14, '”': 15, ' ': 16, '̃': 17,
  'ʣ': 18, 'ʥ': 19, 'ʦ': 20, 'ʨ': 21, 'ᵝ': 22, 'ꭧ': 23,
  A: 24, I: 25, O: 31, Q: 33, S: 35, T: 36, W: 39, Y: 41, 'ᵊ': 42,
  a: 43, b: 44, c: 45, d: 46, e: 47, f: 48, h: 50, i: 51, j: 52, k: 53,
  l: 54, m: 55, n: 56, o: 57, p: 58, q: 59, r: 60, s: 61, t: 62, u: 63,
  v: 64, w: 65, x: 66, y: 67, z: 68, 'ɑ': 69, 'ɐ': 70, 'ɒ': 71, 'æ': 72,
  'β': 75, 'ɔ': 76, 'ɕ': 77, 'ç': 78, 'ɖ': 80, 'ð': 81, 'ʤ': 82, 'ə': 83,
  'ɚ': 85, 'ɛ': 86, 'ɜ': 87, 'ɟ': 90, 'ɡ': 92, 'ɥ': 99, 'ɨ': 101, 'ɪ': 102,
  'ʝ': 103, 'ɯ': 110, 'ɰ': 111, 'ŋ': 112, 'ɳ': 113, 'ɲ': 114, 'ɴ': 115,
  'ø': 116, 'ɸ': 118, 'θ': 119, 'œ': 120, 'ɹ': 123, 'ɾ': 125, 'ɻ': 126,
  'ʁ': 128, 'ɽ': 129, 'ʂ': 130, 'ʃ': 131, 'ʈ': 132, 'ʧ': 133, 'ʊ': 135,
  'ʋ': 136, 'ʌ': 138, 'ɣ': 139, 'ɤ': 140, 'χ': 142, 'ʎ': 143, 'ʒ': 147,
  'ʔ': 148, 'ˈ': 156, 'ˌ': 157, 'ː': 158, 'ʰ': 162, 'ʲ': 164,
  '↓': 169, '→': 171, '↗': 172, '↘': 173, 'ᵻ': 177,
};

const BREATH_ID = 7;
const SPACE_ID = KOKORO_VOCAB[' '];
const PUNCT_CHARS = ',.!?;:—…"“”()';
const PUNCT_SET = new Set([...PUNCT_CHARS]);
const PUNCT_ID_SET = new Set([...PUNCT_CHARS].map((c) => KOKORO_VOCAB[c]).filter(Boolean));
const IPA_ALIASES = [
  ['ɭ', 'l'],
  ['ʉ', 'u'],
  ['̩', ''],
  ['+', ''],
];

const MATRA_FIX = [
  ['ाॅ', 'ॉ'],
  ['ॅा', 'ॉ'],
  ['ाे', 'ो'],
  ['ेा', 'ो'],
  ['ाै', 'ौ'],
  ['ैा', 'ौ'],
];

const E2M_INDIC = Object.entries({
  'a^ɪ': 'I',
  'a^ʊ': 'W',
  'd^z': 'ʣ',
  'd^ʒ': 'ʤ',
  'e^ɪ': 'A',
  'o^ʊ': 'O',
  'ə^ʊ': 'Q',
  's^s': 'S',
  't^s': 'ʦ',
  't^ʃ': 'ʧ',
  'ɔ^ɪ': 'Y',
}).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

const E2M_ENGLISH = Object.entries({
  'ʔˌn\u0329': 'ʔn',
  'ʔn\u0329': 'ʔn',
  'a^ɪ': 'I',
  'a^ʊ': 'W',
  'd^ʒ': 'ʤ',
  'e^ɪ': 'A',
  't^ʃ': 'ʧ',
  'ɔ^ɪ': 'Y',
  'ə^l': 'ᵊl',
  'o^ʊ': 'O',
  'ɜːɹ': 'ɜɹ',
  'ɜː': 'ɜɹ',
  'ɪə': 'iə',
  e: 'A',
  'ʲo': 'jo',
  'ʲə': 'jə',
  'ʲ': '',
  'ɚ': 'əɹ',
  r: 'ɹ',
  x: 'k',
  'ç': 'k',
  'ɐ': 'ə',
  'ɬ': 'l',
  '\u0303': '',
  'ː': '',
}).sort((a, b) => b[0].length - a[0].length);

const MARKS_RE = /([;:,.!?¡¿—…"«»“”()[\]{}]+)/g;
const SPLIT_PUNCT_RE = /([,.!?;:—…"“”()])/g;
const LATIN_RUN_RE = /([A-Za-z][A-Za-z']*(?:\s+[A-Za-z][A-Za-z']*)*)/g;

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function intToEnglishWords(n) {
  const num = Math.floor(Math.abs(Number(n) || 0));
  if (num < 20) return EN_ONES[num];
  if (num < 100) {
    const t = Math.floor(num / 10);
    const r = num % 10;
    return r ? `${EN_TENS[t]} ${EN_ONES[r]}` : EN_TENS[t];
  }
  if (num < 1000) {
    const h = Math.floor(num / 100);
    const r = num % 100;
    return r ? `${EN_ONES[h]} hundred ${intToEnglishWords(r)}` : `${EN_ONES[h]} hundred`;
  }
  if (num < 1000000) {
    const th = Math.floor(num / 1000);
    const r = num % 1000;
    return r ? `${intToEnglishWords(th)} thousand ${intToEnglishWords(r)}` : `${intToEnglishWords(th)} thousand`;
  }
  return String(num).split('').map((d) => EN_ONES[Number(d)] || d).join(' ');
}

function normalizeSpokenAcronymsAndNumbers(text, lang = 'en') {
  let out = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>]+/g, ' ')
    .replace(/cybercrime\.gov\.in/gi, 'cybercrime dot gov dot in')
    .replace(/sancharsaathi\.gov\.in/gi, 'sanchar saathi dot gov dot in')
    .replace(/https?:\/\/(\S+)/gi, (_, rest) => rest.replace(/\./g, ' dot ').replace(/\//g, ' '))
    .replace(/\bCYBERSHIELD\s*360\b/gi, lang === 'en' ? 'Cyber Shield three sixty' : 'Cyber Shield 360')
    .replace(/\b1930\b/g, lang === 'en' ? 'one nine three zero' : '1930')
    .replace(/\bUPI\b/g, 'U P I')
    .replace(/\bOTP\b/g, 'O T P')
    .replace(/\bQR\b/g, 'Q R')
    .replace(/\bKYC\b/g, 'K Y C')
    .replace(/\bCVV\b/g, 'C V V')
    .replace(/\bAPK\b/g, 'A P K')
    .replace(/\bSMS\b/g, 'S M S')
    .replace(/\bURL\b/g, 'U R L')
    .replace(/\bAI\b/g, 'A I');

  if (lang === 'en') {
    out = out
      .replace(/₹\s*(\d[\d,]*)/g, (_, num) => `${intToEnglishWords(num.replace(/,/g, ''))} rupees`)
      .replace(/\$\s*(\d[\d,]*)/g, (_, num) => `${intToEnglishWords(num.replace(/,/g, ''))} dollars`)
      .replace(/(\d+)%/g, (_, num) => `${intToEnglishWords(num)} percent`)
      .replace(/\b(\d{1,6})\b/g, (m) => intToEnglishWords(m));
  } else if (lang === 'hi') {
    out = out
      .replace(/₹\s*(\d[\d,]*)/g, (_, n) => `${n.replace(/,/g, '')} रुपये`)
      .replace(/(\d+)%/g, '$1 प्रतिशत');
  } else if (lang === 'kn') {
    out = out
      .replace(/₹\s*(\d[\d,]*)/g, (_, n) => `${n.replace(/,/g, '')} ರೂಪಾಯಿ`)
      .replace(/(\d+)%/g, '$1 ಶೇಕಡಾ');
  }

  return out.replace(/\s+/g, ' ').trim();
}

function fixMatras(text) {
  let out = text;
  for (const [bad, good] of MATRA_FIX) {
    out = out.split(bad).join(good);
  }
  return out.replace(/([ा-ौ])[ा-ौ]+/g, '$1');
}

function tiePhoneme(p) {
  const cs = Array.from(p);
  let out = '';
  let i = 0;
  while (i < cs.length && (cs[i] === 'ˈ' || cs[i] === 'ˌ')) {
    out += cs[i++];
  }
  let first = true;
  for (; i < cs.length; i++) {
    const code = cs[i].codePointAt(0);
    if (!first && !(code >= 688 && code <= 879)) {
      out += '^';
    }
    out += cs[i];
    first = false;
  }
  return out;
}

export class EspeakPhonemizer {
  constructor(espeakModule) {
    this.module = espeakModule;
    this.worker = new espeakModule.eSpeakNGWorker();
    this.currentVoice = null;
    this.decoder = new TextDecoder();
  }

  _readCStr(result) {
    if (typeof result === 'string') return result;
    const heap = this.module.HEAPU8;
    const ptr = result?.ptr ?? 0;
    let end = ptr;
    while (heap[end]) end++;
    return this.decoder.decode(heap.subarray(ptr, end));
  }

  _phonemizeLine(text, voice) {
    if (!text || !text.trim()) return '';
    if (this.currentVoice !== voice) {
      this.worker.set_voice(voice);
      this.currentVoice = voice;
    }
    let line = this._readCStr(this.worker.text_to_phonemes(text, 1));
    line = line.replace(/\s*\|\s*/g, ' ');
    line = line.trim().replace(/\n/g, ' ').replace(/  /g, ' ');
    line = line.replace(/\([^)]*?\)/g, '');
    if (!line) return '';
    let out = '';
    for (const word of line.split(' ')) {
      const tied = word
        .trim()
        .split('_')
        .filter(Boolean)
        .map(tiePhoneme)
        .join('');
      if (tied) out += `${tied} `;
    }
    return out;
  }

  _phonemizeWithMarks(text, voice) {
    const matches = [...text.matchAll(MARKS_RE)];
    if (!matches.length) return this._phonemizeLine(text, voice);
    let out = '';
    let last = 0;
    for (const match of matches) {
      const chunk = text.slice(last, match.index);
      if (chunk.trim()) {
        out += this._phonemizeLine(chunk, voice).trimEnd();
      }
      out += `${match[0]} `;
      last = match.index + match[0].length;
    }
    const tail = text.slice(last);
    if (tail.trim()) {
      out += this._phonemizeLine(tail, voice);
    }
    return out;
  }

  phonemizeEnglish(text) {
    let ps = this._phonemizeWithMarks(text, 'en-us').trim();
    if (!ps) return '';
    for (const [oldStr, newStr] of E2M_ENGLISH) {
      ps = ps.split(oldStr).join(newStr);
    }
    ps = ps
      .replace(/(\S)\u0329/g, 'ᵊ$1')
      .replace(/\u0329/g, '')
      .replace(/o/g, 'ɔ')
      .replace(/ɾ/g, 'T')
      .replace(/ʔ/g, 't')
      .replace(/\^/g, '')
      .replace(/-/g, '');
    return ps;
  }

  phonemizeIndic(text, lang) {
    let clean = text.replace(/«/g, '“').replace(/»/g, '”').replace(/\(/g, '«').replace(/\)/g, '»');
    if (lang === 'hi') {
      clean = clean.replace(/['\-–]+/g, ' ').trim();
      if (!clean) return '';
    }
    let ps = this._phonemizeWithMarks(clean, lang).trim();
    if (!ps) return '';
    for (const [oldStr, newStr] of E2M_INDIC) {
      ps = ps.split(oldStr).join(newStr);
    }
    ps = ps.replace(/\^/g, '').replace(/-/g, '').replace(/«/g, '(').replace(/»/g, ')');
    if (lang === 'hi') {
      ps = ps.replace(/r\./g, 'ɽ').replace(/\./g, '');
    }
    return ps;
  }

  dispose() {
    this.worker = null;
    this.module = null;
  }
}

export function loadNpyInt(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (
    u8[0] !== 0x93 ||
    u8[1] !== 0x4e ||
    u8[2] !== 0x55 ||
    u8[3] !== 0x4d ||
    u8[4] !== 0x50 ||
    u8[5] !== 0x59
  ) {
    throw new Error('Invalid .npy header for old2new.npy');
  }
  const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const major = u8[6];
  const headerLen = major === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
  const start = (major === 1 ? 10 : 12) + headerLen;
  const headerStr = new TextDecoder('latin1').decode(u8.subarray(start - headerLen, start));
  const descrMatch = headerStr.match(/'descr'\s*:\s*'([^']+)'/);
  const descr = descrMatch?.[1] || '<i4';
  const count = Math.floor((u8.byteLength - start) / (descr.endsWith('8') ? 8 : descr.endsWith('2') ? 2 : 4));
  const out = new Int32Array(count);

  if (descr === '<i8') {
    for (let i = 0; i < count; i++) out[i] = Number(view.getBigInt64(start + i * 8, true));
  } else if (descr === '<i4') {
    for (let i = 0; i < count; i++) out[i] = view.getInt32(start + i * 4, true);
  } else if (descr === '<u2') {
    for (let i = 0; i < count; i++) out[i] = view.getUint16(start + i * 2, true);
  } else if (descr === '<i2') {
    for (let i = 0; i < count; i++) out[i] = view.getInt16(start + i * 2, true);
  } else {
    throw new Error(`Unsupported .npy dtype: ${descr}`);
  }
  return out;
}

function readVarint(bytes, idx) {
  let x = 0;
  let s = 0;
  while (true) {
    const c = bytes[idx++];
    x |= (c & 0x7f) << s;
    if (c < 0x80) return [x >>> 0, idx];
    s += 7;
  }
}

function readProtoFields(bytes, start = 0, end = bytes.length) {
  const out = [];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let i = start;
  while (i < end) {
    const [key, nextI] = readVarint(bytes, i);
    i = nextI;
    const field = key >>> 3;
    const wt = key & 7;
    if (wt === 0) {
      const [val, ni] = readVarint(bytes, i);
      out.push([field, wt, val]);
      i = ni;
    } else if (wt === 1) {
      out.push([field, wt, bytes.subarray(i, i + 8)]);
      i += 8;
    } else if (wt === 2) {
      const [len, ni] = readVarint(bytes, i);
      out.push([field, wt, bytes.subarray(ni, ni + len)]);
      i = ni + len;
    } else if (wt === 5) {
      out.push([field, wt, dv.getFloat32(i, true)]);
      i += 4;
    } else {
      throw new Error(`Unsupported protobuf wire type: ${wt}`);
    }
  }
  return out;
}

export class SentencePieceUnigram {
  constructor(modelBytes) {
    const u8 = modelBytes instanceof Uint8Array ? modelBytes : new Uint8Array(modelBytes);
    const td = new TextDecoder('utf-8');
    this.pieces = [];
    this.scores = [];
    this.types = [];
    const norm = {};
    const trainer = {};

    for (const [f, , v] of readProtoFields(u8)) {
      if (f === 1) {
        let piece = '';
        let score = 0;
        let type = 1;
        for (const [f2, , v2] of readProtoFields(v)) {
          if (f2 === 1) piece = td.decode(v2);
          else if (f2 === 2) score = v2;
          else if (f2 === 3) type = v2;
        }
        this.pieces.push(piece);
        this.scores.push(score);
        this.types.push(type);
      } else if (f === 2) {
        for (const [f2, , v2] of readProtoFields(v)) trainer[f2] = v2;
      } else if (f === 3) {
        for (const [f2, , v2] of readProtoFields(v)) norm[f2] = v2;
      }
    }

    this.unkId = trainer[40] ?? 0;
    this.addDummyPrefix = norm[3] !== undefined ? Boolean(norm[3]) : true;
    this.removeExtraWs = norm[4] !== undefined ? Boolean(norm[4]) : true;
    this.escapeWs = norm[5] !== undefined ? Boolean(norm[5]) : true;

    const cm = norm[2];
    if (cm && cm.length >= 4) {
      const dv = new DataView(cm.buffer, cm.byteOffset, cm.byteLength);
      const tsize = dv.getUint32(0, true);
      const trieCount = tsize / 4;
      this.trie = new Uint32Array(trieCount);
      for (let i = 0; i < trieCount; i++) {
        this.trie[i] = dv.getUint32(4 + i * 4, true);
      }
      this.blob = cm.subarray(4 + tsize);
    } else {
      this.trie = null;
      this.blob = new Uint8Array(0);
    }

    this.vocab = new Map();
    this.maxLen = 1;
    let minScore = 0;
    let seenNormal = false;
    for (let i = 0; i < this.pieces.length; i++) {
      const t = this.types[i];
      if (t === 1 || t === 4) {
        const p = this.pieces[i];
        if (!this.vocab.has(p)) {
          this.vocab.set(p, i);
          if (p.length > this.maxLen) this.maxLen = p.length;
        }
      }
      if (t === 1 && (!seenNormal || this.scores[i] < minScore)) {
        minScore = this.scores[i];
        seenNormal = true;
      }
    }
    this.unkScore = Math.fround(minScore - 10.0);
    this.utf8Decoder = new TextDecoder('utf-8', { fatal: false });
    this.utf8Encoder = new TextEncoder();
  }

  _prefix(bytes, startIdx) {
    const a = this.trie;
    if (!a) return null;
    let pos = 0;
    let u = a[0];
    pos ^= (u >>> 10) << ((u & (1 << 9)) >>> 6);
    let best = null;
    for (let k = startIdx; k < bytes.length; k++) {
      const c = bytes[k];
      pos ^= c;
      if (pos >= a.length) break;
      u = a[pos];
      if (((u & (0x80000000 | 0xff)) >>> 0) !== c) break;
      pos ^= (u >>> 10) << ((u & (1 << 9)) >>> 6);
      if ((u >>> 8) & 1) {
        best = [a[pos] & 0x7fffffff, k + 1 - startIdx];
      }
    }
    if (!best) return null;
    const [off, consumed] = best;
    let end = off;
    while (end < this.blob.length && this.blob[end] !== 0) end++;
    return [this.blob.subarray(off, end), consumed];
  }

  static _charLen(c) {
    if (c < 0x80) return 1;
    if (c >> 5 === 6) return 2;
    if (c >> 4 === 14) return 3;
    if (c >> 3 === 30) return 4;
    return 1;
  }

  normalize(text) {
    const bytes = this.utf8Encoder.encode(text);
    let i = 0;
    const n = bytes.length;
    if (this.removeExtraWs) {
      while (i < n && bytes[i] === 0x20) i++;
    }
    const out = [];
    const sp = this.escapeWs ? '▁' : ' ';
    if (this.addDummyPrefix && i < n) out.push(sp);
    let prevSpace = this.addDummyPrefix;

    while (i < n) {
      const r = this._prefix(bytes, i);
      let piece;
      if (!r) {
        const ln = SentencePieceUnigram._charLen(bytes[i]);
        piece = this.utf8Decoder.decode(bytes.subarray(i, Math.min(n, i + ln)));
        i += ln;
      } else {
        piece = this.utf8Decoder.decode(r[0]);
        i += r[1];
      }
      for (const ch of piece) {
        if (ch === ' ') {
          if (this.removeExtraWs && prevSpace) continue;
          prevSpace = true;
          out.push(sp);
        } else {
          prevSpace = false;
          out.push(ch);
        }
      }
    }
    if (this.removeExtraWs) {
      while (out.length && out[out.length - 1] === sp) out.pop();
    }
    return out.join('');
  }

  encode(text) {
    const s = this.normalize(text);
    const chars = Array.from(s);
    const n = chars.length;
    if (!n) return [];
    const best = new Float64Array(n + 1).fill(-Infinity);
    const backIdx = new Int32Array(n + 1).fill(-1);
    const backId = new Int32Array(n + 1).fill(0);
    best[0] = 0;

    for (let i = 0; i < n; i++) {
      if (best[i] === -Infinity) continue;
      const base = best[i];
      let single = false;
      const maxSpan = Math.min(this.maxLen, n - i);
      let sub = '';
      for (let l = 1; l <= maxSpan; l++) {
        sub += chars[i + l - 1];
        const pid = this.vocab.get(sub);
        if (pid === undefined) continue;
        if (l === 1) single = true;
        const sc = Math.fround(base + this.scores[pid]);
        if (sc > best[i + l]) {
          best[i + l] = sc;
          backIdx[i + l] = i;
          backId[i + l] = pid;
        }
      }
      if (!single) {
        const sc = Math.fround(base + this.unkScore);
        if (sc > best[i + 1]) {
          best[i + 1] = sc;
          backIdx[i + 1] = i;
          backId[i + 1] = this.unkId;
        }
      }
    }

    const revIds = [];
    let j = n;
    while (j > 0) {
      revIds.push(backId[j]);
      j = backIdx[j];
    }
    revIds.reverse();
    const out = [];
    for (const pid of revIds) {
      if (pid === this.unkId && out.length && out[out.length - 1] === this.unkId) continue;
      out.push(pid);
    }
    return out;
  }
}

function preprocessWordForBert(word) {
  return word
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

function phonemizeNormalized(normText, lang, phonemizer) {
  let t = normText;
  if (lang === 'hi' || lang === 'mr') {
    t = fixMatras(t);
  }
  t = t.replace(/।/g, '.').replace(/॥/g, '.').replace(/(?<=\w)-(?=\w)/g, ' ');

  let out = '';
  for (const piece of t.split(SPLIT_PUNCT_RE)) {
    if (!piece) continue;
    if (PUNCT_SET.has(piece)) {
      out = `${out.trimEnd()}${piece} `;
      continue;
    }
    const words = [];
    for (const runRaw of piece.split(LATIN_RUN_RE)) {
      const run = runRaw.trim();
      if (!run) continue;
      if (/^[A-Za-z][A-Za-z']*(?:\s+[A-Za-z][A-Za-z']*)*$/.test(run)) {
        words.push(phonemizer.phonemizeEnglish(run));
      } else {
        words.push(phonemizer.phonemizeIndic(run, lang));
      }
    }
    const joined = words.filter(Boolean).join(' ');
    if (joined) out += `${joined} `;
  }

  let clean = out.replace(/\s+/g, ' ').trim();
  for (const [oldCh, newCh] of IPA_ALIASES) {
    clean = clean.split(oldCh).join(newCh);
  }
  return Array.from(clean)
    .filter((ch) => KOKORO_VOCAB[ch] !== undefined)
    .join('');
}

function wordsOf(normText) {
  const t = fixMatras(normText)
    .replace(/।/g, '.')
    .replace(/॥/g, '.')
    .replace(/(?<=\w)-(?=\w)/g, ' ')
    .replace(/['\-–]+/g, ' ');
  let out = '';
  for (const piece of t.split(SPLIT_PUNCT_RE)) {
    if (!piece) continue;
    if (PUNCT_SET.has(piece)) {
      out = `${out.trimEnd()}${piece} `;
    } else if (piece.trim()) {
      out += `${piece.trim()} `;
    }
  }
  const words = [];
  for (const group of out.replace(/\s+/g, ' ').trim().split(' ')) {
    if (!group) continue;
    if (Array.from(group).every((ch) => PUNCT_SET.has(ch))) {
      if (words.length) words[words.length - 1] += group;
    } else {
      words.push(group);
    }
  }
  return words;
}

function tokenWords(ids) {
  const out = [];
  let wordIdx = -1;
  let inWord = false;
  let last = -1;
  for (let k = 0; k < ids.length; k++) {
    const t = ids[k];
    if (k === 0 || k === ids.length - 1 || t === SPACE_ID) {
      out.push(-1);
      inWord = false;
    } else if (t === BREATH_ID || PUNCT_ID_SET.has(t)) {
      out.push(last);
    } else {
      if (!inWord) {
        wordIdx += 1;
        inWord = true;
      }
      out.push(wordIdx);
      last = wordIdx;
    }
  }
  return [out, wordIdx + 1];
}

export function splitNormalizedSentences(text, lang, phonemizer, limit = 400) {
  const normalized = normalizeSpokenAcronymsAndNumbers(text, lang);
  if (!normalized) return [];
  const rawSentences = normalized
    .split(/(?<=[.!?।॥])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Merge ultra-short greetings ("Hi!", "Hello!", "Namaste.") with the following sentence
  // to avoid clipped initial aspirations and keep natural conversational phrasing.
  const mergedSentences = [];
  for (const sent of rawSentences) {
    if (mergedSentences.length > 0 && mergedSentences[mergedSentences.length - 1].length < 18) {
      mergedSentences[mergedSentences.length - 1] = `${mergedSentences[mergedSentences.length - 1]} ${sent}`;
    } else {
      mergedSentences.push(sent);
    }
  }

  const pieces = [];
  for (const sent of mergedSentences) {
    if (phonemizeNormalized(sent, lang, phonemizer).length <= limit) {
      pieces.push(sent);
      continue;
    }
    let cur = '';
    for (const part of sent.split(/(?<=[,;:])\s+/)) {
      const candidate = cur ? `${cur} ${part}` : part;
      if (cur && phonemizeNormalized(candidate, lang, phonemizer).length > limit) {
        pieces.push(cur);
        cur = part;
      } else {
        cur = candidate;
      }
    }
    if (cur) pieces.push(cur);
  }
  return pieces;
}

export function buildMithiPiece(normText, lang, phonemizer, spm, old2new) {
  const ps = phonemizeNormalized(normText, lang, phonemizer);
  const ids = [0];
  for (const ch of ps) {
    const id = KOKORO_VOCAB[ch];
    if (id !== undefined) ids.push(id);
  }
  ids.push(0);

  const words = wordsOf(normText);
  const [tokWord, nGroups] = tokenWords(ids);
  const rawBertIds = [2];
  const owner = [-1];

  for (let w = 0; w < words.length; w++) {
    const encoded = spm.encode(preprocessWordForBert(words[w]));
    for (const pid of encoded) {
      rawBertIds.push(pid);
      owner.push(w);
    }
  }
  rawBertIds.push(3);
  owner.push(-1);

  return {
    text: normText,
    norm: normText,
    ps,
    ids,
    words,
    tok_word: tokWord,
    n_groups: nGroups,
    bert_ids: rawBertIds.map((id) => old2new[id] ?? 0),
    owner,
  };
}
