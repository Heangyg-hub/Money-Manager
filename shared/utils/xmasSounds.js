let audioCtx = null;

async function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    try {
      await audioCtx.resume();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function playTone(ctx, freq, startOffset, duration, type = 'sine', peakGain = 0.22) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Gentle music-box chime when activating the Christmas theme. */
export async function playThemeChime() {
  const ctx = await getCtx();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((f, idx) => playTone(ctx, f, idx * 0.09, 0.45, 'triangle', 0.22));
}

/** Joyful sleigh bells + sparkle chord for Santa's Sleigh. */
export async function playSleighBells() {
  const ctx = await getCtx();
  if (!ctx) return;
  const bells = [1318.5, 1567.98, 1975.53, 2093.0, 1567.98, 2093.0];
  bells.forEach((f, idx) => playTone(ctx, f, idx * 0.055, 0.28, 'sine', 0.2));
}

/** Warm magical bell sweep for Rudolph. */
export async function playRudolphChime() {
  const ctx = await getCtx();
  if (!ctx) return;
  const notes = [659.25, 830.61, 987.77, 1318.51]; // E5 G#5 B5 E6
  notes.forEach((f, idx) => playTone(ctx, f, idx * 0.06, 0.36, 'sine', 0.2));
}

/** Playful glockenspiel flip arpeggio for the Elf. */
export async function playElfBounce() {
  const ctx = await getCtx();
  if (!ctx) return;
  const notes = [1046.5, 1318.51, 1567.98]; // C6 E6 G6
  notes.forEach((f, idx) => playTone(ctx, f, idx * 0.05, 0.24, 'triangle', 0.2));
}

/** Crisp snow-crystal pop for the Snowman. */
export async function playSnowmanPop() {
  const ctx = await getCtx();
  if (!ctx) return;
  playTone(ctx, 783.99, 0, 0.14, 'sine', 0.22);
  playTone(ctx, 1174.66, 0.06, 0.22, 'sine', 0.18);
}

/** Subtle festive chime when tapping a Quick Service tile. */
export async function playFestiveTap() {
  const ctx = await getCtx();
  if (!ctx) return;
  playTone(ctx, 880, 0, 0.16, 'sine', 0.16);
  playTone(ctx, 1318.51, 0.045, 0.2, 'sine', 0.14);
}

// ── Cozy looping Christmas music-box background melody ("Jingle Bells") ──────
// [frequencyHz, beatDuration, optionalBassHz]
const BGM_SEQUENCE = [
  [659.25, 1, 261.63], [659.25, 1, 0], [659.25, 2, 329.63],
  [659.25, 1, 261.63], [659.25, 1, 0], [659.25, 2, 329.63],
  [659.25, 1, 261.63], [783.99, 1, 0], [523.25, 1.5, 392.0], [587.33, 0.5, 0], [659.25, 4, 261.63],
  [698.46, 1, 349.23], [698.46, 1, 0], [698.46, 1.5, 0], [698.46, 0.5, 0],
  [698.46, 1, 261.63], [659.25, 1, 0], [659.25, 1, 0], [659.25, 0.5, 0], [659.25, 0.5, 0],
  [659.25, 1, 293.66], [587.33, 1, 0], [587.33, 1, 0], [659.25, 1, 0], [587.33, 2, 392.0], [783.99, 2, 0],
  [659.25, 1, 261.63], [659.25, 1, 0], [659.25, 2, 329.63],
  [659.25, 1, 261.63], [659.25, 1, 0], [659.25, 2, 329.63],
  [659.25, 1, 261.63], [783.99, 1, 0], [523.25, 1.5, 392.0], [587.33, 0.5, 0], [659.25, 4, 261.63],
  [698.46, 1, 349.23], [698.46, 1, 0], [698.46, 1.5, 0], [698.46, 0.5, 0],
  [698.46, 1, 261.63], [659.25, 1, 0], [659.25, 1, 0], [659.25, 0.5, 0], [659.25, 0.5, 0],
  [783.99, 1, 392.0], [783.99, 1, 0], [698.46, 1, 0], [587.33, 1, 0], [523.25, 4, 261.63],
];

const BEAT_MS = 340;
let bgmTimer = null;
let bgmStep = 0;
let bgmActive = false;

function scheduleNextBgmNote() {
  if (!bgmActive || !audioCtx || audioCtx.state !== 'running') return;
  const [freq, beats, bass] = BGM_SEQUENCE[bgmStep % BGM_SEQUENCE.length];
  const durSec = (beats * BEAT_MS) / 1000;
  if (freq > 0) {
    playTone(audioCtx, freq, 0, Math.min(durSec * 1.15, 0.9), 'sine', 0.045);
  }
  if (bass > 0) {
    playTone(audioCtx, bass, 0, Math.min(durSec * 1.3, 1.1), 'triangle', 0.03);
  }
  bgmStep = (bgmStep + 1) % BGM_SEQUENCE.length;
  bgmTimer = setTimeout(scheduleNextBgmNote, beats * BEAT_MS);
}

const BGM_MP3_PATH = '/audio/christmas-bgm.mp3';
let bgmAudio = null;
let bgmAudioFailed = false;

export async function startBgMusic() {
  if (bgmActive) return;

  if (!bgmAudioFailed && typeof Audio !== 'undefined') {
    try {
      if (!bgmAudio) {
        bgmAudio = new Audio(BGM_MP3_PATH);
        bgmAudio.loop = true;
        bgmAudio.volume = 0.25;
        bgmAudio.addEventListener('error', () => {
          bgmAudioFailed = true;
          bgmAudio = null;
          if (bgmActive) {
            bgmActive = false;
            startBgMusic();
          }
        });
      }
      bgmActive = true;
      await bgmAudio.play();
      return;
    } catch {
      bgmActive = false;
      bgmAudioFailed = true;
      bgmAudio = null;
    }
  }

  const ctx = await getCtx();
  if (!ctx || ctx.state !== 'running') return;
  bgmActive = true;
  scheduleNextBgmNote();
}

export function stopBgMusic() {
  bgmActive = false;
  if (bgmAudio) {
    bgmAudio.pause();
  }
  if (bgmTimer) {
    clearTimeout(bgmTimer);
    bgmTimer = null;
  }
}
