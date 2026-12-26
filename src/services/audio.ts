class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;
  public volume = 0.78;
  private musicActive = false;

  constructor() {
    try {
      const saved = localStorage.getItem('bf_sound');
      if (saved === 'off') this.enabled = false;
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? this.volume : 0;
        this.master.connect(this.ctx.destination);
        this.createNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.6;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.36));
    }
    this.noiseBuffer = buf;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx && this.enabled) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setEnabled(on: boolean) {
    this.enabled = on;
    try {
      localStorage.setItem('bf_sound', on ? 'on' : 'off');
    } catch {
      // ignore
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.04);
    }
    if (on) {
      this.startAmbient();
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  public unlock() {
    this.ensureContext();
    if (this.enabled && !this.musicActive) {
      this.startAmbient();
    }
  }

  public startAmbient() {
    if (this.musicActive || !this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    try {
      const freqs = [55, 82.41, 110, 146.83];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 260;

        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        gain.gain.value = idx === 0 ? 0.032 : 0.014;

        lfo.frequency.value = 0.12 + idx * 0.04;
        lfoGain.gain.value = 0.008;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master!);

        osc.start();
        lfo.start();
        this.ambientNodes.push(osc, lfo);
      });
      this.musicActive = true;
    } catch {
      // ignore
    }
  }

  public click(freq = 720) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public matchStart() {
    if (!this.enabled) return;
    [220, 330, 440, 660].forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.master) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1400;
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.25);
      }, i * 85);
    });
  }

  public gunShot(baseFreq: number, isShotgun = false, isSniper = false, volume = 0.25, silenced = false) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const vol = silenced ? volume * 0.42 : volume;

    // Punchy low body
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = silenced ? 'sine' : isSniper ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(silenced ? baseFreq * 0.6 : isSniper ? 190 : baseFreq * 0.48, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (silenced ? 0.07 : isSniper ? 0.22 : isShotgun ? 0.16 : 0.09));
    g.gain.setValueAtTime(vol * (isSniper && !silenced ? 1.15 : 0.85), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (silenced ? 0.08 : isSniper ? 0.24 : isShotgun ? 0.18 : 0.1));
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.25);

    // Crisp transient noise crack
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = silenced ? 'lowpass' : 'bandpass';
      filter.frequency.setValueAtTime(silenced ? 800 : isShotgun ? 950 : isSniper ? 1300 : 1900, now);
      filter.Q.value = isSniper ? 0.8 : 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * (isShotgun ? 1.3 : 1.0), now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + (silenced ? 0.06 : isSniper ? 0.3 : isShotgun ? 0.22 : 0.11));
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.32);
    }
  }

  public hitmarker(headshot = false, kill = false) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = headshot ? 'sine' : 'triangle';
    const startF = kill ? 1380 : headshot ? 1680 : 980;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2200 : 540, now + 0.07);
    g.gain.setValueAtTime(headshot ? 0.16 : 0.095, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (kill ? 0.2 : 0.08));
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.21);

    if (headshot) {
      const ding = ctx.createOscillator();
      const dg = ctx.createGain();
      ding.type = 'sine';
      ding.frequency.setValueAtTime(2480, now + 0.02);
      dg.gain.setValueAtTime(0.08, now + 0.02);
      dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      ding.connect(dg);
      dg.connect(this.master);
      ding.start(now + 0.02);
      ding.stop(now + 0.19);
    }
  }

  public killStreak(count: number) {
    if (!this.enabled) return;
    const notes = count >= 4 ? [523, 659, 784, 1046] : count >= 3 ? [494, 659, 880] : [440, 660];
    notes.forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.master) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1800;
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.085, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.28);
      }, i * 75);
    });
  }

  public explosion(volume = 0.42) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.62);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.55);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(volume * 1.15, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.6);
    }
  }

  public smokeHiss() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.58);
  }

  public slide() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.36);
  }

  public parachuteOpen() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.5);
  }

  public pickup() {
    if (!this.enabled) return;
    this.click(880);
    setTimeout(() => {
      if (!this.enabled) return;
      this.click(1240);
    }, 55);
  }

  public skillActivate() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.28);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public zoneWarning() {
    if (!this.enabled) return;
    [520, 440].forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        this.click(f);
      }, i * 160);
    });
  }

  public reload() {
    if (!this.enabled) return;
    [320, 520, 740].forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        this.click(f);
      }, i * 240);
    });
  }

  public glooWall() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.22);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public heal() {
    if (!this.enabled) return;
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.master) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.2);
      }, i * 70);
    });
  }

  public step() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320 + Math.random() * 140;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.07);
  }

  public armorBreak() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.17);
    }
  }

  public crateOpen() {
    if (!this.enabled) return;
    [392, 523.25, 659.25, 987.77].forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.master) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.3);
      }, i * 65);
    });
  }

  public countdownTick(high = false) {
    if (!this.enabled) return;
    this.click(high ? 1040 : 620);
  }

  public victory() {
    if (!this.enabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.master) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.48);
      }, i * 110);
    });
  }

  public defeat() {
    if (!this.enabled) return;
    [330, 277.18, 220].forEach((f, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.master) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 500;
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.38);
      }, i * 150);
    });
  }

  public launchPad() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.34);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public coinPickup() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public mushroom() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public radarPing() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.35);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.44);
  }
}

export const audio = new AudioEngine();
