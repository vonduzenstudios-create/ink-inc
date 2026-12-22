const KEY = 'ink-inc.sound';
const USUAL = { sound: 0.8, music: 0.5, muted: false };

/** What the player chose, kept in the browser: { sound, music } from 0 to 1, and { muted }. */
export class Settings {
  #storage;

  constructor(storage = safeStorage()) {
    this.#storage = storage;
    let saved = null;
    try {
      saved = JSON.parse(storage?.getItem(KEY));
    } catch {
      // Something else wrote there.
    }
    const volume = (name) => (saved?.[name] >= 0 && saved[name] <= 1 ? Number(saved[name]) : USUAL[name]);
    this.sound = volume('sound');
    this.music = volume('music');
    this.muted = saved?.muted === true;
  }

  set(changes) {
    Object.assign(this, changes);
    try {
      this.#storage?.setItem(KEY, JSON.stringify({ sound: this.sound, music: this.music, muted: this.muted }));
    } catch {
      // Private windows can refuse to store anything. The choice still counts until the page is closed.
    }
  }
}

/** Ears hear steps of loudness as shares, so half way on a slider is a quarter of the amplitude. */
export const loudness = (volume) => volume ** 2;

function safeStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
