import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

/**
 * Automated Node DOM-Shim Integration Tests for LISA UI (`src/components/lisa-chat.js`)
 * ---------------------------------------------------------------------------
 * Scope & Honesty Note:
 *   Uses a zero-dependency in-memory DOM shim in Node via Vite SSR so `initLisaChat()`
 *   runs directly against real UI event handlers, canonical history rendering,
 *   tab switching, Live Voice context seeding, and Clear Conversation.
 *   This is NOT equivalent to live Chromium browser verification (real WebSocket,
 *   AudioWorklet capture, OS voices, and App Check remain manual E2E checks).
 */

function createMockElement(tagName, ownerDoc, id = '') {
  const attrs = new Map();
  const listeners = new Map();
  const classes = new Set();
  const el = {
    tagName: String(tagName || 'div').toUpperCase(),
    id,
    children: [],
    parentNode: null,
    style: {},
    value: '',
    type: '',
    checked: false,
    disabled: false,
    hidden: false,
    className: '',
    scrollTop: 0,
    scrollHeight: 100,
    offsetParent: {},
    _textContent: '',
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : f ? classes.add(c) : classes.delete(c)),
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'hidden') this.hidden = true;
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    hasAttribute(k) {
      return attrs.has(k);
    },
    removeAttribute(k) {
      attrs.delete(k);
      if (k === 'hidden') this.hidden = false;
    },
    append(...nodes) {
      for (const n of nodes) {
        if (typeof n === 'string') {
          this._textContent += n;
          continue;
        }
        if (n && typeof n === 'object') {
          n.parentNode = this;
          this.children.push(n);
        }
      }
    },
    replaceChildren(...nodes) {
      this.children = [];
      this._textContent = '';
      this.append(...nodes);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    async dispatchEvent(event) {
      const ev = { target: this, preventDefault() {}, ...event };
      for (const fn of listeners.get(ev.type) || []) {
        await fn(ev);
      }
    },
    click() {
      return this.dispatchEvent({ type: 'click' });
    },
    focus() {
      ownerDoc.activeElement = this;
    },
    closest(sel) {
      if (sel === '[hidden]') return this.hidden ? this : null;
      return null;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const attrMatch = sel.match(/^\[([^\]=]+)\]$/);
      const walk = (node) => {
        for (const ch of node.children || []) {
          if (
            (sel.startsWith('#') && ch.id === sel.slice(1)) ||
            (sel.startsWith('.') && String(ch.className || '').split(/\s+/).includes(sel.slice(1))) ||
            (attrMatch && ch.hasAttribute(attrMatch[1])) ||
            (ch.tagName && ch.tagName.toLowerCase() === sel.toLowerCase())
          ) {
            out.push(ch);
          }
          walk(ch);
        }
      };
      walk(this);
      return out;
    },
    get textContent() {
      const childText = this.children.map((c) => c.textContent).join(' ');
      return [this._textContent, childText].filter(Boolean).join(' ').trim();
    },
    set textContent(val) {
      this.children = [];
      this._textContent = String(val ?? '');
    },
    set innerHTML(_val) {
      // Preserved for static UI icon slots only
    },
  };
  return el;
}

function installMockDom() {
  const byId = new Map();
  const docListeners = new Map();
  const doc = {
    activeElement: null,
    documentElement: null,
    body: null,
    createElement(tag) {
      return createMockElement(tag, doc);
    },
    getElementById(id) {
      return byId.get(id) || null;
    },
    querySelector(sel) {
      return doc.body.querySelector(sel);
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
  };
  doc.documentElement = createMockElement('html', doc);
  doc.body = createMockElement('body', doc);

  const registerId = (id, tag = 'div', hidden = false) => {
    const el = createMockElement(tag, doc, id);
    if (hidden) el.setAttribute('hidden', '');
    byId.set(id, el);
    doc.body.append(el);
    return el;
  };

  const ids = [
    ['lisa-header-trigger', 'button'],
    ['lisa-fab', 'button'],
    ['lisa-drawer', 'div', true],
    ['lisa-drawer-backdrop', 'div'],
    ['lisa-close-btn', 'button'],
    ['lisa-clear-btn', 'button'],
    ['lisa-clear-confirm', 'div', true],
    ['lisa-drawer-title', 'h2'],
    ['lisa-drawer-subtitle', 'p'],
    ['lisa-audience-bar', 'div'],
    ['lisa-lang-bar', 'div'],
    ['lisa-topic-list', 'div'],
    ['lisa-avatar-panel', 'div'],
    ['lisa-portrait-stage', 'div'],
    ['lisa-avatar-fallback', 'div', true],
    ['lisa-stage-conn-badge', 'span'],
    ['lisa-stage-phase-pill', 'span'],
    ['lisa-stage-hint', 'p'],
    ['lisa-stage-wave-fill', 'div'],
    ['lisa-privacy-notice', 'p'],
    ['lisa-mode-text-btn', 'button'],
    ['lisa-mode-voice-btn', 'button'],
    ['lisa-voice-studio', 'section', true],
    ['lisa-status-banner', 'div', true],
    ['lisa-message-log', 'div'],
    ['lisa-chat-form', 'form'],
    ['lisa-chat-input', 'textarea'],
    ['lisa-send-btn', 'button'],
    ['sr-announcer', 'div'],
  ];
  for (const [id, tag, hidden] of ids) registerId(id, tag, hidden);

  const storageStore = new Map([
    ['cybershield360_v2', JSON.stringify({ completedChapters: ['chapter-phishing'], audienceMode: 'student' })],
  ]);

  const win = {
    location: { hostname: 'lisa-dom-test.local' },
    scrollY: 0,
    scrollTo() {},
    addEventListener() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    AudioContext: class {
      constructor() { this.state = 'running'; this.currentTime = 0; }
      async resume() {}
      async close() { this.state = 'closed'; }
      createGain() { return { gain: { value: 1, setValueAtTime() {} }, connect() {}, disconnect() {} }; }
      createAnalyser() { return { fftSize: 256, frequencyBinCount: 128, connect() {}, disconnect() {}, getByteTimeDomainData() {} }; }
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      get audioWorklet() { return { addModule: async () => {} }; }
    },
    localStorage: {
      getItem: (k) => storageStore.get(k) ?? null,
      setItem: (k, v) => storageStore.set(k, String(v)),
    },
  };

  return { doc, win, byId, storageStore };
}

const server = await createServer({
  server: { middlewareMode: true },
  ssr: {
    noExternal: ['@pipecat-ai/small-webrtc-transport'],
  },
  appType: 'custom',
  logLevel: 'silent',
});

after(async () => {
  await server.close();
});

test('DOM Integration 1-4: Text <-> Live Voice canonical history, seed handoff, Voice->Text->Voice resumption invalidation, & Clear reset', async () => {
  const originalNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const saved = {
    window: globalThis.window,
    document: globalThis.document,
    AudioWorkletNode: globalThis.AudioWorkletNode,
    Blob: globalThis.Blob,
    URL: globalThis.URL,
    HTMLElement: globalThis.HTMLElement,
  };

  const { doc, win, byId, storageStore } = installMockDom();
  globalThis.window = win;
  globalThis.document = doc;
  globalThis.HTMLElement = class {};
  globalThis.Blob = class { constructor(p) { this.p = p; } };
  globalThis.URL = class extends saved.URL {
    static createObjectURL() { return 'blob:mock'; }
    static revokeObjectURL() {}
  };
  globalThis.AudioWorkletNode = class { constructor() { this.port = { onmessage: null }; } connect() {} disconnect() {} };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      onLine: true,
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [{ enabled: true, stop() {} }],
          getAudioTracks: () => [{ enabled: true, stop() {} }],
        }),
      },
    },
    configurable: true,
  });

  try {
    const chatMod = await server.ssrLoadModule('/src/components/lisa-chat.js');
    const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');

    const liveConnections = [];
    let pushLiveMsg = null;

    const mockLiveModel = (params) => ({
      async connect(resumptionCfg) {
        const queue = [];
        let waiter = null;
        pushLiveMsg = (m) => {
          if (waiter) { const w = waiter; waiter = null; w({ value: m, done: false }); }
          else queue.push(m);
        };
        liveConnections.push({ systemInstruction: params.systemInstruction, resumptionCfg });
        // Emit initial resumption handle to test invalidation later
        queue.push({ type: 'sessionResumptionUpdate', resumable: true, newHandle: `handle-${liveConnections.length}` });
        return {
          isClosed: false,
          async close() { this.isClosed = true; if (waiter) waiter({ done: true }); },
          async send() {},
          async sendAudioRealtime() {},
          receive: () => ({
            [Symbol.asyncIterator]: () => ({
              next: () => (queue.length ? Promise.resolve({ value: queue.shift(), done: false }) : new Promise((r) => { waiter = r; })),
            }),
          }),
        };
      },
    });

    const lisa = chatMod.initLisaChat({
      getAudienceMode: () => 'student',
      getLanguage: () => 'en',
      getReducedMotion: () => true,
      checkLiveEnvironment: () => ({ canAttemptLive: true, hasMediaDevices: true, hasAudioWorklet: true, hasWebSocket: true }),
      createLiveModel: mockLiveModel,
      createTextProvider: () =>
        gemMod.createGeminiTextProvider({
          getStatus: () => ({ isConfigured: true, isAIReady: true, appCheckStatus: 'debug', modelName: 'gemini-helium' }),
          createModel: () => ({
            startChat: () => ({
              sendMessage: async (msg) => ({ response: { text: () => `Gemini reply to: ${msg}` } }),
            }),
          }),
        }),
    });

    const flushAsync = () => new Promise((resolve) => setTimeout(resolve, 30));

    lisa.open();

    // Step 1: Send a Text Chat turn
    byId.get('lisa-chat-input').value = 'An OLX buyer asked ₹4000 via QR code';
    await byId.get('lisa-chat-form').dispatchEvent({ type: 'submit' });
    await flushAsync();
    assert.match(byId.get('lisa-message-log').textContent, /An OLX buyer asked ₹4000/);

    // Step 2: Switch to Live Voice, consent, Start Conversation -> check seed context received
    await byId.get('lisa-mode-voice-btn').click();
    const consentBox = byId.get('lisa-voice-studio').querySelector('#lisa-consent-checkbox');
    consentBox.checked = true;
    await consentBox.dispatchEvent({ type: 'change' });
    await byId.get('lisa-voice-studio').querySelector('#lisa-voice-start-btn').click();
    await flushAsync();

    assert.equal(liveConnections.length, 1);
    assert.equal(liveConnections[0].resumptionCfg, undefined);
    assert.match(liveConnections[0].systemInstruction, /UNTRUSTED HISTORICAL CONTEXT ONLY/);
    assert.match(liveConnections[0].systemInstruction, /4000/);

    // Step 3: Exchange two Live Voice turns
    pushLiveMsg({ type: 'serverContent', inputTranscription: { text: 'Should I enter my UPI PIN?' } });
    pushLiveMsg({ type: 'serverContent', outputTranscription: { text: 'Never enter your UPI PIN to receive money.' }, turnComplete: true });
    pushLiveMsg({ type: 'serverContent', inputTranscription: { text: 'What is the helpline?' } });
    pushLiveMsg({ type: 'serverContent', outputTranscription: { text: 'Call 1930 or report at cybercrime.gov.in.' }, turnComplete: true });
    await flushAsync();

    // Step 4: Switch back to Text Chat -> all 6 turns MUST remain visible
    await byId.get('lisa-mode-text-btn').click();
    await flushAsync();
    const textTabLog = byId.get('lisa-message-log').textContent;
    assert.match(textTabLog, /An OLX buyer asked ₹4000/);
    assert.match(textTabLog, /Never enter your UPI PIN to receive money/);
    assert.match(textTabLog, /Call 1930 or report at cybercrime\.gov\.in/);

    // Step 5: Send an intervening Text turn -> invalidates stale Live resumption handle
    byId.get('lisa-chat-input').value = 'Someone asked me to install AnyDesk too';
    await byId.get('lisa-chat-form').dispatchEvent({ type: 'submit' });
    await flushAsync();

    // Switch back to Voice & restart -> connects fresh without old handle and sees AnyDesk
    await byId.get('lisa-mode-voice-btn').click();
    await byId.get('lisa-voice-studio').querySelector('#lisa-voice-start-btn').click();
    await flushAsync();
    assert.equal(liveConnections.length, 2);
    assert.equal(liveConnections[1].resumptionCfg, undefined, 'Intervening Text turn must invalidate old resumption handle');
    assert.match(liveConnections[1].systemInstruction, /AnyDesk/);

    // Step 6: Clear Conversation wipes UI log, disables Clear, & preserves localStorage progress
    await byId.get('lisa-clear-btn').click();
    await byId.get('lisa-clear-confirm').querySelector('#lisa-clear-confirm-yes').click();
    await flushAsync();
    assert.equal(byId.get('lisa-message-log').textContent.includes('An OLX buyer'), false);
    assert.equal(byId.get('lisa-clear-btn').disabled, true);
    assert.match(storageStore.get('cybershield360_v2'), /chapter-phishing/);
    lisa.close();
    await flushAsync();
  } finally {
    globalThis.window = saved.window;
    globalThis.document = saved.document;
    if (originalNavDesc) Object.defineProperty(globalThis, 'navigator', originalNavDesc);
    globalThis.AudioWorkletNode = saved.AudioWorkletNode;
    globalThis.Blob = saved.Blob;
    globalThis.URL = saved.URL;
    globalThis.HTMLElement = saved.HTMLElement;
  }
});
