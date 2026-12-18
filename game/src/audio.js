'use strict';
/* Tiny WebAudio synth: card snaps, lane chimes, win/lose flourishes.
   No audio files, no network — oscillators only. */

const DuelAudio = {
  context: null,
  muted: false,

  ensureContext() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.context = new AudioCtor();
    }
    if (this.context && this.context.state === 'suspended') this.context.resume();
    return this.context;
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  tone(frequency, startDelay, duration, type, volume) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + startDelay;
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume || 0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  },

  playCardSnap() {
    this.tone(660, 0, 0.09, 'triangle', 0.14);
    this.tone(990, 0.05, 0.12, 'triangle', 0.1);
  },

  playSelectTick() {
    this.tone(880, 0, 0.05, 'sine', 0.06);
  },

  playLaneWin() {
    [523, 659, 784].forEach((note, i) => this.tone(note, i * 0.09, 0.22, 'triangle', 0.13));
  },

  playLaneLoss() {
    [392, 330, 262].forEach((note, i) => this.tone(note, i * 0.1, 0.24, 'sawtooth', 0.05));
  },

  playVictoryFanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((note, i) =>
      this.tone(note, i * 0.13, 0.34, 'triangle', 0.14));
  },

  playDefeatDirge() {
    [440, 415, 349, 262].forEach((note, i) => this.tone(note, i * 0.22, 0.42, 'sine', 0.13));
  },
};
