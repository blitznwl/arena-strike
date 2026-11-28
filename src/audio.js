// Arena Strike — synthesized WebAudio SFX (no external assets)
export class Sfx {
  constructor() {
    this.ac = null;
    this.master = null;
    this.noise = null;
  }

  ensure() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ac.destination);
      this.noise = this._makeNoise(0.35);
    }
    if (this.ac.state === 'suspended') this.ac.resume();
  }

  _makeNoise(dur) {
    const n = Math.floor(this.ac.sampleRate * dur);
    const buf = this.ac.createBuffer(1, n, this.ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _noise(dur, freq, vol) {
    const src = this.ac.createBufferSource();
    src.buffer = this.noise;
    const f = this.ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ac.createGain();
    const t = this.ac.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  _tone(freq, dur, vol, type = 'sine') {
    const o = this.ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = this.ac.createGain();
    const t = this.ac.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t);
    o.stop(t + dur);
  }

  gunshot(kind) {
    this.ensure();
    if (kind === 'sniper') { this._noise(0.35, 900, 0.9); this._tone(80, 0.25, 0.5); }
    else if (kind === 'pistol') { this._noise(0.14, 1500, 0.6); }
    else { this._noise(0.11, 1800, 0.5); }
  }

  hitmarker(kill) {
    this.ensure();
    this._tone(kill ? 1400 : 950, 0.05, 0.25, 'square');
  }

  reload() {
    this.ensure();
    this._tone(450, 0.06, 0.2, 'square');
  }

  death() {
    this.ensure();
    this._tone(120, 0.5, 0.5);
  }
}
