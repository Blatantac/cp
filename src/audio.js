const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

const CHORDS = [
  { root: 45, notes: [57, 60, 64] },
  { root: 41, notes: [53, 57, 60] },
  { root: 48, notes: [60, 64, 67] },
  { root: 43, notes: [55, 59, 62] },
];
const ARP_PATTERN = [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 1, 2, 1, 0, 1];

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.musicVol = 0.45;
    this.sfxVol = 0.6;
    this.musicOn = true;
    this.musicGainTarget = 0;
  }

  start() {
    if (this.started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.started = true;

    this.master = ctx.createGain();
    this.master.gain.value = 0.7;
    this.master.connect(ctx.destination);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.musicGain.connect(this.master);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.sfxGain.connect(this.master);

    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 280;
    this.engFilter.Q.value = 3;
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.sfxGain);

    this.engOsc1 = ctx.createOscillator();
    this.engOsc1.type = 'sawtooth';
    this.engOsc1.frequency.value = 50;
    this.engOsc2 = ctx.createOscillator();
    this.engOsc2.type = 'square';
    this.engOsc2.frequency.value = 75;
    const eng2Gain = ctx.createGain();
    eng2Gain.gain.value = 0.4;
    this.engOsc1.connect(this.engFilter);
    this.engOsc2.connect(eng2Gain);
    eng2Gain.connect(this.engFilter);
    this.engOsc1.start();
    this.engOsc2.start();

    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.step = 0;
    this.nextTime = ctx.currentTime + 0.15;
    this.stepDur = 60 / 100 / 4;

    this.setVolumes(this.musicOn ? this.musicVol : 0, this.sfxVol);
  }

  setVolumes(music, sfx) {
    this.musicVol = music;
    this.sfxVol = sfx;
    if (!this.started) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.sfxGain.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.1);
    this.musicGainTarget = music * 0.5;
  }

  update(dt, speedRatio, throttle) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const freq = 46 + speedRatio * 140 + throttle * 14;
    this.engOsc1.frequency.setTargetAtTime(freq, now, 0.06);
    this.engOsc2.frequency.setTargetAtTime(freq * 1.5, now, 0.06);
    this.engFilter.frequency.setTargetAtTime(240 + speedRatio * 850 + throttle * 150, now, 0.08);
    this.engGain.gain.setTargetAtTime(0.03 + speedRatio * 0.055 + throttle * 0.012, now, 0.1);

    this.musicGain.gain.setTargetAtTime(this.musicGainTarget, now, 0.25);

    const ctx = this.ctx;
    if (this.musicGainTarget <= 0.0001) {
      this.nextTime = Math.max(this.nextTime, ctx.currentTime + 0.05);
      return;
    }
    while (this.nextTime < ctx.currentTime + 0.18) {
      this.scheduleStep(this.step, this.nextTime);
      this.step = (this.step + 1) % 64;
      this.nextTime += this.stepDur;
    }
  }

  scheduleStep(step, time) {
    const ctx = this.ctx;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const chord = CHORDS[bar];

    if (s % 2 === 0) this.playBass(midi(chord.root), time, 0.22);
    if (s === 0) for (const n of chord.notes) this.playPad(midi(n), time, this.stepDur * 16);
    if (s % 2 === 0 || s === 7 || s === 15) {
      const n = chord.notes[ARP_PATTERN[s]] + 12;
      this.playArp(midi(n), time, 0.045);
    }
    if (s === 0 || s === 7 || s === 8) this.playKick(time);
    if (s === 4 || s === 12) this.playSnare(time);
    if (s % 2 === 0) this.playHat(time, s % 4 === 2 ? 0.05 : 0.03);
  }

  playBass(freq, time, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(320, time);
    f.frequency.exponentialRampToValueAtTime(120, time + dur);
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(0.26, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    o.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  playPad(freq, time, dur) {
    const ctx = this.ctx;
    for (const detune of [-6, 6]) {
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = detune;
      f.type = 'lowpass';
      f.frequency.value = 800;
      g.gain.setValueAtTime(0, time);
      g.gain.linearRampToValueAtTime(0.035, time + dur * 0.25);
      g.gain.linearRampToValueAtTime(0.001, time + dur);
      o.connect(f);
      f.connect(g);
      g.connect(this.musicGain);
      o.start(time);
      o.stop(time + dur + 0.05);
    }
  }

  playArp(freq, time, gain) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(gain, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(time);
    o.stop(time + 0.22);
  }

  playKick(time) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, time);
    o.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    g.gain.setValueAtTime(0.5, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(time);
    o.stop(time + 0.26);
  }

  playNoise(time, dur, type, freq, gain) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    src.start(time, Math.random() * 0.5);
    src.stop(time + dur + 0.02);
  }

  playSnare(time) {
    this.playNoise(time, 0.17, 'bandpass', 1800, 0.2);
  }

  playHat(time, gain) {
    this.playNoise(time, 0.045, 'highpass', 7500, gain);
  }
}
