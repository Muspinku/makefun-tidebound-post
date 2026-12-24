// Procedural WebAudio: waves, delivery bell, coins, wind. No audio files.
// Starts only after the first user gesture, as browsers require.
export function createAudio() {
  let ctx = null, master = null, muted = false, waveGain = null;

  function ensureStarted() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startWaves();
  }

  function noiseBuffer() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startWaves() {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(); source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    waveGain = ctx.createGain(); waveGain.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain); lfoGain.connect(waveGain.gain);
    source.connect(filter); filter.connect(waveGain); waveGain.connect(master);
    source.start(); lfo.start();
  }

  function tone(freq, seconds, type = "sine", volume = 0.16, slideTo = null) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain); gain.connect(master);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }

  return {
    ensureStarted,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    bell() { tone(1318, 0.7, "sine", 0.18); tone(1975, 0.5, "sine", 0.08); },
    coin() { tone(1568, 0.12, "square", 0.05); setTimeout(() => tone(2093, 0.18, "square", 0.05), 70); },
    pickup() { tone(660, 0.14, "triangle", 0.14, 990); },
    splash() { tone(220, 0.25, "sine", 0.1, 90); },
    warning() { tone(392, 0.22, "triangle", 0.15); setTimeout(() => tone(392, 0.22, "triangle", 0.15), 260); },
    discovery() { [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.3, "triangle", 0.12), i * 110)); },
    gull() {
      tone(1420, 0.16, "sawtooth", 0.025, 980);
      setTimeout(() => tone(1560, 0.13, "sawtooth", 0.02, 1100), 150);
    },
    cartRattle() { tone(140, 0.07, "square", 0.03, 90); },
    sailFlap() { tone(320, 0.18, "triangle", 0.045, 180); },
    setWaveLevel(level) { if (waveGain) waveGain.gain.value = 0.04 + level * 0.03; },
  };
}

// Harbour ambience helper kept separate so main can ring the tide bell
// when a causeway drowns, without owning WebAudio details.
export function tideBellPattern(audio, closing) {
  if (!audio) return;
  if (closing) { audio.warning(); return; }
  audio.bell();
}
