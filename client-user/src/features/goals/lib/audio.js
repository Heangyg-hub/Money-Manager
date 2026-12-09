let audioCtx = null;
let oinkBuffer = null;
let oinkLoading = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function loadOinkBuffer(ctx) {
  if (oinkBuffer) return Promise.resolve(oinkBuffer);
  if (oinkLoading) return oinkLoading;
  oinkLoading = fetch('/sounds/pig-oink.mp3')
    .then((res) => {
      if (!res.ok) throw new Error('Audio fetch failed');
      return res.arrayBuffer();
    })
    .then((buf) => ctx.decodeAudioData(buf))
    .then((decoded) => {
      oinkBuffer = decoded;
      return decoded;
    })
    .catch(() => {
      oinkLoading = null;
      return null;
    });
  return oinkLoading;
}

export function playCoinSound(delaySec = 0, pitchJitter = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc1.type = 'sine';
  osc2.type = 'triangle';
  const baseFreq = 1320 + pitchJitter;
  osc1.frequency.setValueAtTime(baseFreq, now);
  osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.09);

  osc2.frequency.setValueAtTime(baseFreq * 2.02, now);
  osc2.frequency.exponentialRampToValueAtTime(baseFreq * 2.5, now + 0.12);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.26);
  osc2.stop(now + 0.26);
}

function playSynthOinkFallback(ctx) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const throat = ctx.createBiquadFilter();
  const env = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(84, now);
  osc.frequency.exponentialRampToValueAtTime(145, now + 0.08);
  osc.frequency.exponentialRampToValueAtTime(86, now + 0.18);
  throat.type = 'lowpass';
  throat.Q.setValueAtTime(4, now);
  throat.frequency.setValueAtTime(260, now);
  throat.frequency.exponentialRampToValueAtTime(860, now + 0.08);
  throat.frequency.exponentialRampToValueAtTime(320, now + 0.18);
  env.gain.setValueAtTime(0.001, now);
  env.gain.linearRampToValueAtTime(0.32, now + 0.02);
  env.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
  osc.connect(throat);
  throat.connect(env);
  env.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

export function playOinkSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const playFromBuffer = (buffer) => {
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = 0.96 + Math.random() * 0.1;
    gain.gain.value = 0.85;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
  };

  if (oinkBuffer) {
    playFromBuffer(oinkBuffer);
    return;
  }

  // First tap: play immediately via HTMLAudio while decoding into WebAudio buffer for next taps
  try {
    const el = new Audio('/sounds/pig-oink.mp3');
    el.volume = 0.85;
    el.play().catch(() => playSynthOinkFallback(ctx));
  } catch {
    playSynthOinkFallback(ctx);
  }
  loadOinkBuffer(ctx);
}

export function playRattleSound(coinCount = 6) {
  const count = Math.max(1, Math.min(14, coinCount));
  for (let i = 0; i < count; i++) {
    const delay = i * 0.038 + Math.random() * 0.025;
    const jitter = (Math.random() - 0.5) * 320;
    playCoinSound(delay, jitter);
  }
}

export function playMilestoneSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];

  notes.forEach((freq, i) => {
    const t = now + i * 0.085;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.15, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  });
}

export function playJingleBellsSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [1568, 1976, 2349, 1976];

  notes.forEach((freq, i) => {
    const t = now + i * 0.09;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  });
}
