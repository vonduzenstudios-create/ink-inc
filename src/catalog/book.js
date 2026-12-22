const TURN = 520; // milliseconds
const NARROW = '(width < 900px), (height < 560px) and (width < 1000px)';

/** Pages to leaf through, two at a time, or one where there is no room for two. */
export class Book {
  #turning = null;
  #at = 0; // number of the page on the left

  /** @param pages elements. The first one is the cover. */
  constructor(pages, onTurn = () => {}) {
    this.pages = pages;
    this.onTurn = onTurn;
    this.root = document.createElement('div');
    this.root.className = 'book';
    this.root.innerHTML = '<div class="side left"></div><div class="side right"></div>';
    [this.left, this.right] = this.root.children;
    this.narrow = window.matchMedia(NARROW);
    this.narrow.addEventListener('change', () => this.goTo(this.#at));
    this.#lay();
  }

  get #step() {
    return this.narrow.matches ? 1 : 2;
  }

  get hasNext() {
    return this.#at + this.#step < this.pages.length;
  }

  get hasPrevious() {
    return this.#at > 0;
  }

  goTo(page) {
    this.#turning?.finish();
    this.#at = Math.min(this.pages.length - 1, Math.max(0, page));
    this.#at -= this.#at % this.#step;
    this.#lay();
    this.onTurn();
  }

  /** @param way 1 for the next pages, -1 for the ones before */
  turn(way) {
    if (way > 0 ? !this.hasNext : !this.hasPrevious) return;
    this.#turning?.finish();
    const from = this.#at;
    this.#at += way * this.#step;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.#step === 1 || isStill) this.#lay();
    else this.#flip(Math.min(from, this.#at), way);
    this.onTurn();
  }

  #lay() {
    this.left.replaceChildren(this.pages[this.#at]);
    this.right.replaceChildren(...(this.#step === 2 ? [this.pages[this.#at + 1]] : []));
  }

  /** One sheet has the right page of the earlier two on its front, and the left page of the later two on its back. */
  #flip(first, way) {
    const { pages, root } = this;
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.innerHTML = '<div class="front"></div><div class="back"></div>';
    sheet.firstChild.append(pages[first + 1]);
    sheet.lastChild.append(pages[first + 2]);
    this.left.replaceChildren(pages[first]);
    this.right.replaceChildren(pages[first + 3]);
    root.append(sheet);
    const angles = ['rotateY(0deg)', 'rotateY(-180deg)'];
    const turning = sheet.animate({ transform: way > 0 ? angles : angles.reverse() }, { duration: TURN, easing: 'cubic-bezier(0.45, 0.05, 0.4, 1)', fill: 'both' });
    this.#turning = turning;
    turning.onfinish = () => {
      if (this.#turning !== turning) return;
      this.#turning = null;
      sheet.remove();
      this.#lay();
    };
    // finish() calls that only later, but the next turn needs the pages now.
    const { finish } = turning;
    turning.finish = () => {
      finish.call(turning);
      turning.onfinish?.();
    };
  }
}
