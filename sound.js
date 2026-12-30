/**
 * Small, opt-in UI cues from SND (snd-lib), loaded from the project's pinned
 * official jsDelivr release. Audio is silent until the visitor's first gesture.
 */
const STORAGE_KEY = 'drago-sound-enabled';
const LIBRARY_URL = 'https://cdn.jsdelivr.net/gh/snd-lib/snd-lib@v1.2.4/dist/browser/snd.js?kit=01';

let enabled = readPreference();
let unlocked = false;
let engine = null;
let loadPromise = null;
let lastPlayed = new Map();

function readPreference() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  } catch {
    return true;
  }
}

function loadLibrary() {
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    if (window.Snd) {
      resolve(window.Snd);
      return;
    }

    const existing = document.querySelector('script[data-snd-lib]');
    const script = existing || document.createElement('script');
    script.src = LIBRARY_URL;
    script.async = true;
    script.dataset.sndLib = 'true';
    script.onload = () => window.Snd ? resolve(window.Snd) : reject(new Error('SND did not expose its browser API'));
    script.onerror = () => reject(new Error('SND could not be loaded'));
    if (!existing) document.head.append(script);
  }).then((Snd) => {
    engine = new Snd({ easySetup: false, preloadSoundKit: null, muteOnWindowBlur: true });
    return engine.load(Snd.KITS.SND01).then(() => engine);
  }).catch((error) => {
    // Let a later interaction retry after a transient CDN/network failure.
    loadPromise = null;
    throw error;
  });

  return loadPromise;
}

if (typeof window !== 'undefined') {
  // Begin fetching the sound kit early. Playback still waits for a real gesture.
  loadLibrary().catch(() => {});
  const unlock = () => { unlocked = true; };
  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true });
}

const SOUND_MAP = {
  hover: 'tap_02',
  click: 'button',
  back: 'transition_up',
  drag: 'swipe_03',
};

const COOLDOWN_MS = { hover: 260, click: 90, back: 180, drag: 170 };
const VOLUME = { hover: 0.22, click: 0.32, back: 0.3, drag: 0.22 };

export function play(event) {
  if (!enabled || !unlocked || !Object.hasOwn(SOUND_MAP, event)) return;

  const now = performance.now();
  const cooldown = COOLDOWN_MS[event];
  if (now - (lastPlayed.get(event) ?? -Infinity) < cooldown) return;
  lastPlayed.set(event, now);

  loadLibrary().then((snd) => {
    if (!enabled || !unlocked) return;
    snd.play(SOUND_MAP[event], { volume: VOLUME[event] });
  }).catch(() => {});
}

export function toggleSound() {
  enabled = !enabled;
  try { localStorage.setItem(STORAGE_KEY, String(enabled)); } catch {}
  if (enabled) {
    loadLibrary().then(() => { unlocked = true; }).catch(() => {});
  }
  return enabled;
}

export function isSoundOn() {
  return enabled;
}
