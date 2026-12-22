'use strict';
/* Tiny WebAudio synth: engine hum, item chimes, countdown and fanfare.
   No audio files, nothing loaded from anywhere. */
const SenjaAudio = (() => {
  let ctx = null, engine = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 620;
      engine.connect(filter); filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      return true;
    } catch (e) { return false; }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted() { return muted; },
    engine(speedRatio, boosting) {
      if (!ctx || !engine) return;
      engine.frequency.value = 55 + speedRatio * 165 + (boosting ? 45 : 0);
      engineGain.gain.value = muted ? 0 : 0.016 + speedRatio * 0.02;
    },
    count(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.09); },
    pickup() { tone(660, 0.12, 'sine', 0.12); setTimeout(() => tone(990, 0.16, 'sine', 0.12), 70); },
    boost() { tone(320, 0.5, 'sawtooth', 0.08, 980); },
    shield() { tone(520, 0.3, 'triangle', 0.12, 780); },
    hit() { tone(180, 0.35, 'square', 0.12, 70); },
    lap() { tone(784, 0.16, 'triangle', 0.13); setTimeout(() => tone(1046, 0.24, 'triangle', 0.13), 110); },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(f, 0.42, 'triangle', 0.14), i * 150));
    }
  };
})();
