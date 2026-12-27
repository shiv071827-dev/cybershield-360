/**
 * CyberShield 360 — Embeddable Web Component `<cybershield-lisa>`
 *
 * Self-contained Shadow DOM Custom Element so Lisa can be embedded into any
 * existing Vite + Vanilla JS website with a single HTML tag or JS call.
 */

import {
  AUDIENCE_MODES,
  AudienceMode,
  LANGUAGES,
  LanguageCode,
  isValidLanguage,
  isValidMode,
} from './personaConfig';
import { CaptionEntry, LisaLiveSession, LisaSessionState } from './liveSession';
import { LisaOrbRenderer } from './orbRenderer';

export interface MountLisaWidgetOptions {
  target?: HTMLElement | string;
  wsUrl?: string;
  mode?: AudienceMode;
  language?: LanguageCode;
  position?: 'bottom-right' | 'bottom-left';
  captions?: boolean;
}

const SHADOW_STYLES = `
  :host {
    position: fixed;
    z-index: 9999;
    font-family: "Plus Jakarta Sans", "Noto Sans Devanagari", "Noto Sans Kannada", system-ui, sans-serif;
    color: #f8fafc;
  }
  .launcher {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px 8px 10px;
    border-radius: 999px;
    background: rgba(12, 19, 34, 0.86);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid rgba(148, 163, 184, 0.22);
    color: #f8fafc;
    cursor: pointer;
    box-shadow: 0 18px 42px rgba(2, 6, 23, 0.55);
    transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.18s ease;
  }
  .launcher:hover { transform: translateY(-2px); border-color: rgba(56, 189, 248, 0.45); }
  .panel {
    width: 340px;
    max-width: calc(100vw - 24px);
    border-radius: 22px;
    background: rgba(10, 16, 30, 0.92);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    border: 1px solid rgba(148, 163, 184, 0.2);
    box-shadow: 0 28px 64px rgba(2, 6, 23, 0.65);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .title { font-weight: 600; font-size: 14px; letter-spacing: -0.01em; }
  .meta { font-size: 12px; color: #94a3b8; }
  .close-btn, .seg-btn, .action-btn {
    border: 1px solid rgba(148, 163, 184, 0.2);
    background: rgba(30, 41, 59, 0.55);
    color: #e2e8f0;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 500;
    padding: 6px 10px;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  .seg-btn.active {
    background: rgba(56, 189, 248, 0.2);
    border-color: rgba(56, 189, 248, 0.55);
    color: #ffffff;
  }
  .action-btn.primary {
    background: #0284c7;
    border-color: #38bdf8;
    color: #ffffff;
    flex: 1;
    padding: 9px 14px;
  }
  .orb-wrap {
    display: flex;
    justify-content: center;
    align-items: center;
    height: 150px;
  }
  canvas { width: 150px; height: 150px; cursor: pointer; }
  .captions {
    max-height: 130px;
    overflow-y: auto;
    font-size: 13px;
    line-height: 1.5;
    padding: 10px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.12);
    color: #e2e8f0;
  }
  .captions.senior { font-size: 17px; line-height: 1.55; color: #ffffff; }
  .caption-line { margin-bottom: 6px; }
  .caption-line:last-child { margin-bottom: 0; }
  .speaker { font-weight: 600; color: #7dd3fc; margin-right: 4px; }
`;

export class CyberShieldLisaElement extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['mode', 'language', 'ws-url', 'position', 'captions'];
  }

  private root: ShadowRoot;
  private session: LisaLiveSession | null = null;
  private renderer: LisaOrbRenderer | null = null;
  private expanded = false;
  private state: LisaSessionState = 'idle';
  private mode: AudienceMode = 'student';
  private language: LanguageCode = 'en-IN';
  private captionsEnabled = true;
  private captions: CaptionEntry[] = [];

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    const modeAttr = this.getAttribute('mode');
    if (isValidMode(modeAttr)) this.mode = modeAttr;
    const langAttr = this.getAttribute('language');
    if (isValidLanguage(langAttr)) this.language = langAttr;
    this.captionsEnabled = this.getAttribute('captions') !== 'false';
    this.applyPosition();
    this.initSession();
    this.render();
  }

  disconnectedCallback(): void {
    this.renderer?.stop();
    this.session?.destroy();
    this.session = null;
    this.renderer = null;
  }

  attributeChangedCallback(name: string, _old: string | null, next: string | null): void {
    if (name === 'mode' && isValidMode(next)) {
      this.mode = next;
      void this.session?.setMode(next);
    } else if (name === 'language' && isValidLanguage(next)) {
      this.language = next;
      this.session?.setLanguage(next);
    } else if (name === 'captions') {
      this.captionsEnabled = next !== 'false';
    } else if (name === 'position') {
      this.applyPosition();
    }
    this.render();
  }

  private applyPosition(): void {
    const pos = this.getAttribute('position') === 'bottom-left' ? 'left' : 'right';
    this.style.bottom = '20px';
    this.style.left = pos === 'left' ? '20px' : 'auto';
    this.style.right = pos === 'right' ? '20px' : 'auto';
  }

  private initSession(): void {
    this.session = new LisaLiveSession(
      {
        mode: this.mode,
        language: this.language,
        roleplayEnabled: false,
        wsUrl: this.getAttribute('ws-url') || undefined,
      },
      {
        onStateChange: (state) => {
          this.state = state;
          this.renderer?.update({ state });
          this.updateStatusUi();
        },
        onAudioLevels: (levels) => {
          this.renderer?.update(levels);
        },
        onCaptionUpdate: (entries) => {
          this.captions = entries;
          this.updateCaptionsUi();
        },
      }
    );
  }

  private stateLabel(): string {
    switch (this.state) {
      case 'connecting':
        return 'Connecting...';
      case 'listening':
        return 'Listening — speak freely';
      case 'thinking':
        return 'Thinking...';
      case 'speaking':
        return 'Lisa is speaking (tap to interrupt)';
      case 'error':
        return 'Connection issue — tap to retry';
      default:
        return `${AUDIENCE_MODES[this.mode].label} · ${LANGUAGES[this.language].nativeLabel}`;
    }
  }

  private updateStatusUi(): void {
    const status = this.root.getElementById('status-text');
    if (status) status.textContent = this.stateLabel();
    const toggleBtn = this.root.getElementById('call-btn');
    if (toggleBtn) {
      toggleBtn.textContent = this.state === 'idle' || this.state === 'error' ? 'Talk to Lisa' : 'End Call';
    }
  }

  private updateCaptionsUi(): void {
    const box = this.root.getElementById('captions-box');
    if (!box) return;
    box.textContent = '';
    const recent = this.captions.slice(-3);
    if (recent.length === 0) {
      const placeholder = document.createElement('div');
      placeholder.className = 'meta';
      placeholder.textContent = 'Live captions will appear here as you speak.';
      box.appendChild(placeholder);
      return;
    }
    for (const item of recent) {
      const line = document.createElement('div');
      line.className = 'caption-line';
      if (item.speaker !== 'system') {
        const sp = document.createElement('span');
        sp.className = 'speaker';
        sp.textContent = item.speaker === 'lisa' ? 'Lisa:' : 'You:';
        line.appendChild(sp);
      }
      line.appendChild(document.createTextNode(item.text));
      box.appendChild(line);
    }
    box.scrollTop = box.scrollHeight;
  }

  private render(): void {
    this.renderer?.stop();
    this.renderer = null;

    if (!this.expanded) {
      this.root.innerHTML = '';
      const style = document.createElement('style');
      style.textContent = SHADOW_STYLES;
      const btn = document.createElement('button');
      btn.className = 'launcher';
      btn.setAttribute('aria-label', 'Open Lisa Voice Assistant');
      btn.textContent = 'Ask Lisa · CyberShield 360';
      btn.onclick = () => {
        this.expanded = true;
        this.render();
      };
      this.root.append(style, btn);
      return;
    }

    const modeCfg = AUDIENCE_MODES[this.mode];
    const isSenior = this.mode === 'senior';

    this.root.innerHTML = '';
    const style = document.createElement('style');
    style.textContent = SHADOW_STYLES;

    const panel = document.createElement('div');
    panel.className = 'panel';

    const header = document.createElement('div');
    header.className = 'row';
    const titleWrap = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = 'Lisa — CyberShield 360';
    const status = document.createElement('div');
    status.className = 'meta';
    status.id = 'status-text';
    status.textContent = this.stateLabel();
    titleWrap.append(title, status);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'close-btn';
    closeBtn.textContent = 'Minimize';
    closeBtn.onclick = () => {
      this.expanded = false;
      this.render();
    };
    header.append(titleWrap, closeBtn);

    const orbWrap = document.createElement('div');
    orbWrap.className = 'orb-wrap';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', 'Lisa voice orb');
    canvas.onclick = () => {
      if (this.state === 'speaking') {
        this.session?.interrupt();
      } else if (this.state === 'idle' || this.state === 'error') {
        void this.session?.connect();
      }
    };
    orbWrap.appendChild(canvas);

    const modeRow = document.createElement('div');
    modeRow.className = 'row';
    for (const m of ['junior', 'student', 'senior'] as AudienceMode[]) {
      const b = document.createElement('button');
      b.className = `seg-btn${this.mode === m ? ' active' : ''}`;
      b.style.flex = '1';
      b.textContent = AUDIENCE_MODES[m].label;
      b.onclick = () => {
        this.mode = m;
        void this.session?.setMode(m);
        this.render();
      };
      modeRow.appendChild(b);
    }

    const langRow = document.createElement('div');
    langRow.className = 'row';
    for (const l of ['en-IN', 'hi-IN', 'kn'] as LanguageCode[]) {
      const b = document.createElement('button');
      b.className = `seg-btn${this.language === l ? ' active' : ''}`;
      b.style.flex = '1';
      b.textContent = LANGUAGES[l].nativeLabel;
      b.onclick = () => {
        this.language = l;
        this.session?.setLanguage(l);
        this.render();
      };
      langRow.appendChild(b);
    }

    panel.append(header, orbWrap, modeRow, langRow);

    if (this.captionsEnabled) {
      const cap = document.createElement('div');
      cap.className = `captions${isSenior ? ' senior' : ''}`;
      cap.id = 'captions-box';
      panel.appendChild(cap);
    }

    const actionRow = document.createElement('div');
    actionRow.className = 'row';
    const callBtn = document.createElement('button');
    callBtn.className = 'action-btn primary';
    callBtn.id = 'call-btn';
    callBtn.textContent = this.state === 'idle' || this.state === 'error' ? 'Talk to Lisa' : 'End Call';
    callBtn.onclick = () => {
      if (this.state === 'idle' || this.state === 'error') {
        void this.session?.connect();
      } else {
        this.session?.disconnect();
      }
    };
    const muteBtn = document.createElement('button');
    muteBtn.className = 'action-btn';
    muteBtn.textContent = this.session?.isMuted() ? 'Unmute' : 'Mute';
    muteBtn.onclick = () => {
      const next = !this.session?.isMuted();
      this.session?.setMuted(next);
      muteBtn.textContent = next ? 'Unmute' : 'Mute';
    };
    actionRow.append(callBtn, muteBtn);

    const footer = document.createElement('div');
    footer.className = 'meta';
    footer.style.textAlign = 'center';
    footer.textContent = `Urgent fraud? Dial 1930 · ${modeCfg.ageRange}`;

    panel.append(actionRow, footer);
    this.root.append(style, panel);

    this.renderer = new LisaOrbRenderer(canvas);
    this.renderer.update({ mode: this.mode, state: this.state });
    this.renderer.start();
    this.updateCaptionsUi();
  }
}

export function registerLisaWebComponent(tagName = 'cybershield-lisa'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, CyberShieldLisaElement);
  }
}

export function mountLisaWidget(options: MountLisaWidgetOptions = {}): CyberShieldLisaElement {
  registerLisaWebComponent();
  const el = document.createElement('cybershield-lisa') as CyberShieldLisaElement;
  if (options.mode) el.setAttribute('mode', options.mode);
  if (options.language) el.setAttribute('language', options.language);
  if (options.wsUrl) el.setAttribute('ws-url', options.wsUrl);
  if (options.position) el.setAttribute('position', options.position);
  if (options.captions === false) el.setAttribute('captions', 'false');

  const parent =
    typeof options.target === 'string'
      ? document.querySelector(options.target) ?? document.body
      : options.target ?? document.body;
  parent.appendChild(el);
  return el;
}
