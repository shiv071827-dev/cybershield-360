class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('cs_muted') === 'true';
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('cs_muted', String(this.muted));
    return this.muted;
  }

  playTone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    if (this.muted || !this.init()) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const start = this.ctx.currentTime + delay;

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(start);
    osc.stop(start + duration);
  }

  // Soft UI button tap
  click() {
    this.playTone(620, 0.06, 'triangle', 0.06);
  }

  // Rising chime when Voice Agent starts listening
  voiceStart() {
    this.playTone(440, 0.12, 'sine', 0.08, 0);
    this.playTone(660, 0.16, 'sine', 0.08, 0.08);
  }

  // Gentle pop for new live threat awareness notification
  alertPop() {
    this.playTone(520, 0.1, 'sine', 0.07, 0);
    this.playTone(780, 0.14, 'sine', 0.07, 0.07);
  }

  // Distinct calm double-tone for 1930 Emergency Card
  emergencyChime() {
    this.playTone(587, 0.18, 'triangle', 0.1, 0);
    this.playTone(587, 0.22, 'triangle', 0.1, 0.22);
  }
}

export const soundEngine = new SoundEngine();
