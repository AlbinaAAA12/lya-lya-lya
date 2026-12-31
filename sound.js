/** UI sounds from SND (snd-lib), loaded from its pinned official release. */
const LIBRARY_URL = 'https://cdn.jsdelivr.net/gh/snd-lib/snd-lib@v1.2.4/dist/browser/snd.js?kit=01';

let enabled = true;
let unlocked = false;
let engine = null;
let ready = false;
let loadPromise = null;
let preGestureHoverPlayed = false;
const lastPlayed = new Map();

function loadLibrary() {
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    if (window.Snd) {
      resolve(window.Snd);
      return;
    }
    const script = document.createElement('script');
    script.src = LIBRARY_URL;
    script.async = true;
    script.onload = () => window.Snd ? resolve(window.Snd) : reject(new Error('SND API unavailable'));
    script.onerror = () => reject(new Error('SND could not be loaded'));
    document.head.append(script);
  }).then((Snd) => {
    engine = new Snd({ easySetup: false, preloadSoundKit: null, muteOnWindowBlur: true });
    return engine.load(Snd.KITS.SND01).then(() => {
      ready = true;
      return engine;
    });
  }).catch((error) => {
    ready = false;
    engine = null;
    loadPromise = null;
    throw error;
  });

  return loadPromise;
}

function browserAllowsAudioBeforeGesture() {
  try {
    return typeof navigator.getAutoplayPolicy === 'function'
      && navigator.getAutoplayPolicy('audiocontext') === 'allowed';
  } catch {
    return false;
  }
}

if (typeof window !== 'undefined') {
  // Load early, but drop interactions that happen before the audio kit is ready.
  loadLibrary().catch(() => {});
  const unlock = () => { unlocked = true; };
  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true });
}

const SOUND_MAP = {
  hover: 'select',
  click: 'button',
  back: 'transition_up',
  drag: 'swipe_03',
};
const COOLDOWN_MS = { hover: 260, click: 90, back: 180, drag: 170 };
const VOLUME = { hover: 0.3, click: 0.32, back: 0.3, drag: 0.22 };

export function play(event) {
  if (!enabled || !Object.hasOwn(SOUND_MAP, event)) return;
  if (!ready) {
    if (!loadPromise) loadLibrary().catch(() => {});
    return;
  }

  if (!unlocked) {
    if (event !== 'hover' || preGestureHoverPlayed || !browserAllowsAudioBeforeGesture()) return;
    // At most one best-effort attempt before a gesture, so blocked hovers never stack.
    preGestureHoverPlayed = true;
  }

  const now = performance.now();
  if (now - (lastPlayed.get(event) ?? -Infinity) < COOLDOWN_MS[event]) return;
  lastPlayed.set(event, now);
  try {
    engine.play(SOUND_MAP[event], { volume: VOLUME[event] });
  } catch {
    // A browser can still reject audio even when its policy probe reports allowed.
  }
}

export function toggleSound() {
  enabled = !enabled;
  return enabled;
}

export function isSoundOn() {
  return enabled;
}
