// Procedural WebAudio: sizzle, chop, bell, till, stars + a plucked night-market loop.
export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; this.musicTimer = null; this.step = 0; this.volume = 0.55; this._pitch = 1; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
    this.startMusic();
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : this.volume; }
  setVolume(v) { this.volume = Math.max(0, Math.min(1, v));
    if (this.master && !this.muted) this.master.gain.value = this.volume; }
  tone(freq, dur = 0.18, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq * this._pitch, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo * this._pitch, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur = 0.3, vol = 0.16, freq = 3200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * this._pitch; f.Q.value = 0.7;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  }
  // pitch: per-event variation so repeated verbs never sound identical
  // (sizzle climbs with heat, coins/clicks jitter a few percent).
  play(name, pitch = 1) {
    if (!this.ctx || this.muted) return;
    this._pitch = pitch;
    try { this._play(name); } finally { this._pitch = 1; }
  }
  _play(name) {
    switch (name) {
      case 'card': this.noise(0.09, 0.10, 1800); this.tone(520, 0.07, 'triangle', 0.08, 760); break;
      case 'sizzle': this.noise(0.55, 0.20, 4200); this.noise(0.3, 0.10, 6500, 0.05); break;
      case 'chop': this.noise(0.05, 0.22, 900); this.tone(180, 0.06, 'square', 0.06, 90); break;
      case 'serve': this.noise(0.35, 0.14, 2400); this.tone(660, 0.16, 'sine', 0.14, 990, 0.06); break;
      case 'bell': this.tone(1568, 0.5, 'sine', 0.16); this.tone(2093, 0.4, 'sine', 0.08, null, 0.02); break;
      case 'coin': this.tone(1319, 0.09, 'square', 0.07); this.tone(1760, 0.22, 'square', 0.07, null, 0.08); break;
      case 'star': [880, 1109, 1319, 1760].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.13, null, i * 0.07)); break;
      case 'bad': this.tone(220, 0.35, 'sawtooth', 0.12, 140); this.noise(0.2, 0.08, 500); break;
      case 'turn': this.tone(440, 0.1, 'triangle', 0.09, 554); break;
      case 'click': this.tone(740, 0.05, 'triangle', 0.07); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, null, i * 0.13)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.14, null, i * 0.18)); break;
      case 'phase': this.tone(196, 0.5, 'sawtooth', 0.12, 392); this.noise(0.5, 0.12, 800); break;
      case 'plate': this.tone(2349, 0.28, 'sine', 0.10); this.tone(3136, 0.2, 'sine', 0.05, null, 0.03); this.noise(0.05, 0.05, 5200); break;
      case 'gulp': this.tone(420, 0.16, 'sine', 0.10, 180); this.tone(560, 0.14, 'sine', 0.08, 240, 0.17); break;
      case 'chain0': this.tone(587, 0.14, 'triangle', 0.09); break;
      case 'chain1': [587, 740].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.10, null, i * 0.08)); break;
      case 'chain2': [587, 740, 880].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.11, null, i * 0.08)); break;
      case 'chain3': [587, 740, 880, 1175].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.12, null, i * 0.08)); break;
    }
  }
  startMusic() {
    // pentatonic pluck loop + soft bass + shaker; quiet under the sizzle
    const scale = [262, 294, 330, 392, 440, 523, 587, 659];
    const melody = [4, -1, 5, 4, 2, -1, 3, 2, 0, -1, 2, 3, 4, -1, -1, -1,
                    5, -1, 4, 5, 7, -1, 5, 4, 3, 2, 3, -1, 2, -1, -1, -1];
    const bass = [131, 0, 0, 98, 0, 0, 110, 0, 87, 0, 0, 98, 0, 0, 131, 0];
    const tick = () => {
      if (!this.ctx) return;
      if (!this.muted) {
        const i = this.step % 32;
        const m = melody[i];
        if (m >= 0) this.tone(scale[m], 0.42, 'triangle', 0.055);
        if (i % 2 === 0 && bass[(i / 2) % 16]) this.tone(bass[(i / 2) % 16], 0.5, 'sine', 0.075);
        if (i % 2 === 1) this.noise(0.04, 0.018, 7000);
        if (i % 16 === 0) this.noise(1.4, 0.012, 3600); // distant wok ambience
      }
      this.step++;
      this.musicTimer = setTimeout(tick, 300);
    };
    tick();
  }
}
