import './race.css';

const ABOVE = 1.25; // metres from the middle of the ghost's body

/** The name that floats over a ghost. */
export class Tag {
  constructor(view, name) {
    this.view = view;
    this.root = document.createElement('div');
    this.root.className = 'ghost-tag';
    this.root.textContent = name;
    this.root.hidden = true;
    view.stage.append(this.root);
  }

  /** @param at the middle of the ghost, or null while it can't be seen */
  show(at) {
    this.root.hidden = !at;
    if (!at) return;
    const { left, top } = this.view.stage.getBoundingClientRect();
    const { x, y } = this.view.worldToScreen(at.x, at.y + ABOVE);
    this.root.style.transform = `translate(${x - left}px, ${y - top}px) translate(-50%, -100%)`;
  }

  dispose() {
    this.root.remove();
  }
}
