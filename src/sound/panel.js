import './panel.css';

const SPEAKER = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.5 9.5v5h4l5 4.5V5l-5 4.5z"/>
    <path class="waves" d="M16 9a4.5 4.5 0 0 1 0 6M18.5 6a8.5 8.5 0 0 1 0 12"/>
    <path class="cross" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>
  </svg>`;

/** The speaker in the toolbar. It opens a small sheet with a volume for sounds, one for music, and mute. */
export class SoundPanel {
  constructor({ parent, settings, onChange }) {
    this.settings = settings;
    this.onChange = onChange;
    this.root = document.createElement('div');
    this.root.className = 'sound';
    this.root.innerHTML = `
      <button type="button" class="speaker" aria-expanded="false" title="Sound and music (N to mute)" aria-label="Sound and music">${SPEAKER}<span>Sound</span></button>
      <div class="sheet" role="group" aria-label="Sound and music" hidden>
        <label>Sounds <input type="range" name="sound" min="0" max="100" step="5"></label>
        <label>Music <input type="range" name="music" min="0" max="100" step="5"></label>
        <label class="mute"><input type="checkbox" name="muted"> Mute all <kbd>N</kbd></label>
      </div>`;
    this.button = this.root.querySelector('.speaker');
    this.sheet = this.root.querySelector('.sheet');
    this.input = (name) => this.root.querySelector(`[name=${name}]`);

    // Keep keyboard focus on the game, so Space still jumps.
    this.button.addEventListener('pointerdown', (e) => e.preventDefault());
    this.button.addEventListener('click', () => this.#open(this.sheet.hidden));
    for (const name of ['sound', 'music']) {
      this.input(name).addEventListener('input', (e) => {
        // Someone who turns it up wants to hear it.
        this.#set({ [name]: Number(e.target.value) / 100, muted: false });
      });
    }
    this.input('muted').addEventListener('change', (e) => this.#set({ muted: e.target.checked }));
    this.sheet.addEventListener('pointerup', () => setTimeout(() => document.activeElement?.blur()));
    // The arrow keys move a slider that was reached with Tab, and not the player as well.
    this.sheet.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.#open(false);
      else if (e.code !== 'KeyN' && e.code !== 'Tab') e.stopPropagation();
    });
    window.addEventListener('pointerdown', (e) => !this.root.contains(e.target) && this.#open(false));
    parent.append(this.root);
    this.#show();
  }

  toggleMute() {
    this.#set({ muted: !this.settings.muted });
  }

  #open(isOpen) {
    this.sheet.hidden = !isOpen;
    this.button.setAttribute('aria-expanded', String(isOpen));
  }

  #set(changes) {
    this.settings.set(changes);
    this.#show();
    this.onChange();
  }

  #show() {
    const { sound, music, muted } = this.settings;
    this.input('sound').value = sound * 100;
    this.input('music').value = music * 100;
    this.input('muted').checked = muted;
    this.root.classList.toggle('muted', muted);
  }
}
