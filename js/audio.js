// Synthesized Web Audio sound effects & gentle background music (no external audio files needed)
const SoundFX = (() => {
  let ctx = null;
  let muted = localStorage.getItem('climbing_route_muted') === '1';
  let musicTimer = null;
  let musicStep = 0;
  const melody = [261.63, 329.63, 392.00, 329.63, 293.66, 349.23, 440.00, 392.00];

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 0.12, slideTo = null) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playMusicStep() {
    if (muted) return;
    const note = melody[musicStep % melody.length];
    tone(note, 0.36, 'sine', 0.032);
    if (musicStep % 2 === 0) {
      tone(note * 0.5, 0.42, 'triangle', 0.022);
    }
    musicStep += 1;
  }

  return {
    isMuted: () => muted,
    startMusic() {
      if (musicTimer || muted) return;
      ensureContext();
      musicTimer = setInterval(playMusicStep, 480);
    },
    stopMusic() {
      if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    toggleMute() {
      muted = !muted;
      localStorage.setItem('climbing_route_muted', muted ? '1' : '0');
      if (muted) {
        this.stopMusic();
      } else {
        this.click();
        this.startMusic();
      }
      return muted;
    },
    click() {
      tone(520, 0.06, 'triangle', 0.08, 660);
    },
    grab(type) {
      if (type === 'rest') {
        tone(440, 0.16, 'sine', 0.1, 660);
        setTimeout(() => tone(660, 0.2, 'sine', 0.09, 880), 80);
      } else if (type === 'crimp' || type === 'sloper') {
        tone(280, 0.09, 'triangle', 0.11, 220);
      } else {
        tone(340, 0.08, 'sine', 0.11, 460);
      }
    },
    outOfReach() {
      tone(170, 0.1, 'sawtooth', 0.06, 130);
    },
    hit() {
      tone(150, 0.22, 'sawtooth', 0.14, 55);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        setTimeout(() => tone(n, 0.28, 'triangle', 0.12), i * 110);
      });
    },
    fail() {
      tone(320, 0.18, 'triangle', 0.11, 220);
      setTimeout(() => tone(210, 0.35, 'sawtooth', 0.09, 110), 140);
    },
    lowStamina() {
      tone(620, 0.05, 'sine', 0.05, 580);
    }
  };
})();
