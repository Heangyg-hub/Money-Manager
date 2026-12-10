let audioCtx = null;
let coinNoiseBuffer = null;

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

function getCoinNoiseBuffer(ctx) {
  if (coinNoiseBuffer && coinNoiseBuffer.sampleRate === ctx.sampleRate) {
    return coinNoiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.016));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  coinNoiseBuffer = buffer;
  return buffer;
}

/**
 * Shared loader/player for MP3 sound samples with Web Audio buffer caching
 * and immediate HTMLAudio first-tap playback + synth fallback.
 */
function createSamplePlayer(url) {
  let decodedBuffer = null;
  let loadingPromise = null;

  const loadBuffer = (ctx) => {
    if (decodedBuffer) return Promise.resolve(decodedBuffer);
    if (loadingPromise) return loadingPromise;
    loadingPromise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('Audio fetch failed');
        return res.arrayBuffer();
      })
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => {
        decodedBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        loadingPromise = null;
        return null;
      });
    return loadingPromise;
  };

  return ({ volume = 0.85, rateMin = 0.96, rateMax = 1.04, maxDurationSec = 0, fallback } = {}) => {
    const ctx = getAudioContext();
    if (!ctx) return;

    const rate = rateMin + Math.random() * (rateMax - rateMin);

    if (decodedBuffer) {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = decodedBuffer;
      src.playbackRate.value = rate;
      gain.gain.setValueAtTime(volume, now);

      if (maxDurationSec > 0 && decodedBuffer.duration > maxDurationSec) {
        const fadeStart = now + Math.max(0.15, maxDurationSec - 0.18);
        gain.gain.setValueAtTime(volume, fadeStart);
        gain.gain.exponentialRampToValueAtTime(0.001, now + maxDurationSec);
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + maxDurationSec + 0.02);
      } else {
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
      }
      return;
    }

    // First play: start immediately via HTMLAudio while decoding into WebAudio buffer for next plays
    try {
      const el = new Audio(url);
      el.volume = Math.min(1, Math.max(0, volume));
      el.playbackRate = rate;
      el.play().catch(() => fallback?.(ctx));
    } catch {
      fallback?.(ctx);
    }
    loadBuffer(ctx);
  };
}

const playOinkSample = createSamplePlayer('/sounds/pig-oink.mp3');
const playCoinDropSample = createSamplePlayer('/sounds/freesound_gamestudio-drop-coin-384921.mp3');
const playShakeCoinsSample = createSamplePlayer('/sounds/freesound_community-shaking-coins-36051.mp3');

const COIN_RATIOS = [1.0, 1.74, 2.38, 3.14];
const COIN_GAINS = [0.42, 0.26, 0.16, 0.1];
const COIN_DECAYS = [0.14, 0.1, 0.065, 0.042];

export function playCoinSound(delaySec = 0, pitchJitter = 0, volume = 0.28) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(volume, now);
  masterGain.connect(ctx.destination);

  // 1. Sharp metallic strike transient (high-pass filtered white noise burst)
  const noiseSource = ctx.createBufferSource();
  noiseSource.buffer = getCoinNoiseBuffer(ctx);

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'highpass';
  noiseFilter.frequency.setValueAtTime(3200, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.32, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);

  noiseSource.start(now);
  noiseSource.stop(now + 0.016);

  // 2. Inharmonic metallic partials (natural casino coin ring)
  const baseFreq = Math.max(1200, 2420 + pitchJitter);
  COIN_RATIOS.forEach((ratio, idx) => {
    const decay = COIN_DECAYS[idx];
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    const freq = baseFreq * ratio;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.982, now + decay);

    oscGain.gain.setValueAtTime(COIN_GAINS[idx], now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    osc.connect(oscGain);
    oscGain.connect(masterGain);

    osc.start(now);
    osc.stop(now + decay + 0.005);
  });
}

/**
 * Synthesized fallback for coin drop when sample cannot be loaded.
 */
function playSynthCoinDropFallback() {
  const jitter = (Math.random() - 0.5) * 220;
  playCoinSound(0, jitter, 0.3);
  playCoinSound(0.055, jitter + 140, 0.17);
  playCoinSound(0.105, jitter + 260, 0.08);
}

/**
 * Coin drop into piggy bank: plays real coin drop MP3 with slight pitch variation,
 * falling back to Web Audio metallic synthesis if unavailable.
 */
export function playCoinDropSound() {
  playCoinDropSample({
    volume: 0.85,
    rateMin: 0.95,
    rateMax: 1.06,
    fallback: playSynthCoinDropFallback,
  });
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
  playOinkSample({
    volume: 0.85,
    rateMin: 0.96,
    rateMax: 1.06,
    fallback: playSynthOinkFallback,
  });
}

function playHollowShakeThud(ctx, delaySec = 0, gainPeak = 0.12) {
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(145, now);
  osc.frequency.exponentialRampToValueAtTime(72, now + 0.08);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(340, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.1);
}

function playSynthRattleFallback(total) {
  const clinkCount = total === 1 ? 3 : Math.min(14, Math.max(4, Math.round(3 + total * 0.55)));
  const pitchBias = total >= 18 ? -180 : total >= 8 ? -60 : 60;
  const perCoinVol = Math.min(0.26, 0.48 / Math.sqrt(clinkCount));

  const firstWave = Math.ceil(clinkCount * 0.55);
  for (let i = 0; i < clinkCount; i++) {
    const isSecondWave = i >= firstWave;
    const waveIdx = isSecondWave ? i - firstWave : i;
    const waveBase = isSecondWave ? 0.16 : 0.01;
    const spacing = total === 1 ? 0.085 : Math.max(0.022, 0.042 - total * 0.0008);
    const delay = waveBase + waveIdx * spacing + Math.random() * 0.02;
    const jitter = pitchBias + (Math.random() - 0.5) * 420;
    const vol = perCoinVol * (isSecondWave ? 0.85 : 1) * (0.85 + Math.random() * 0.3);
    playCoinSound(delay, jitter, vol);
  }
}

export function playRattleSound(coinCount = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const total = Math.max(0, Number(coinCount) || 0);

  // Empty piggy bank: soft hollow ceramic shake thud without coin clinks
  if (total === 0) {
    playHollowShakeThud(ctx, 0, 0.13);
    playHollowShakeThud(ctx, 0.14, 0.09);
    return;
  }

  // Subtle physical shake thuds underneath the coin rattle
  playHollowShakeThud(ctx, 0, 0.08);
  playHollowShakeThud(ctx, 0.16, 0.06);

  // 1–3 coins: isolated metallic bounces so a single coin doesn't sound like a full jar
  if (total <= 3) {
    playSynthRattleFallback(total);
    return;
  }

  // 4+ coins: real shaking-coins MP3 scaled by how full the piggy bank is
  const volume = total <= 6 ? 0.6 : total <= 11 ? 0.78 : 0.95;
  playShakeCoinsSample({
    volume,
    rateMin: 0.94,
    rateMax: 1.06,
    maxDurationSec: 1.25,
    fallback: () => playSynthRattleFallback(total),
  });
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
