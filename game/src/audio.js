// Original WebAudio bleeps: no audio files, every sound is a short oscillator
// envelope. Created lazily on the first user gesture so browsers allow it.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  const SOUNDS = {
    pickup() {
      tone(660, 0.09, 'sine', 0.16, 990);
    },
    chop() {
      tone(180, 0.07, 'triangle', 0.2, 120);
    },
    hit() {
      tone(140, 0.1, 'square', 0.14, 70);
    },
    hurt() {
      tone(220, 0.18, 'sawtooth', 0.16, 90);
    },
    craft() {
      tone(520, 0.1, 'sine', 0.16, 780);
      setTimeout(() => tone(780, 0.12, 'sine', 0.14, 1040), 90);
    },
    eat() {
      tone(440, 0.08, 'sine', 0.14, 560);
    },
    heal() {
      tone(520, 0.16, 'sine', 0.12, 880);
    },
    nightfall() {
      tone(196, 0.5, 'sine', 0.12, 98);
      setTimeout(() => tone(147, 0.6, 'sine', 0.1, 73), 180);
    },
    dawn() {
      tone(262, 0.25, 'sine', 0.12, 392);
      setTimeout(() => tone(392, 0.3, 'sine', 0.12, 523), 160);
    },
    wispDie() {
      tone(880, 0.16, 'sine', 0.12, 220);
    },
    boarDie() {
      tone(160, 0.2, 'square', 0.12, 60);
    },
    dash() {
      tone(300, 0.08, 'sine', 0.08, 600);
    },
    denied() {
      tone(160, 0.12, 'square', 0.1, 110);
    },
  };

  return {
    play(name) {
      if (SOUNDS[name]) SOUNDS[name]();
    },
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
