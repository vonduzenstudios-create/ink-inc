import '@fontsource/caveat/latin-700.css';
import { emit } from '../core/events.js';
import { ITEMS, itemOf, SLOTS } from '../looks/items.js';
import { points } from '../scores/text.js';
import { Book } from './book.js';
import { Mirror } from './mirror.js';
import { makeCanvas, paintFigure, pictureOf } from './picture.js';
import { FIRST_FINISH, PRACTICE, SCORE_PER_POINT, worthOf } from './wallet.js';
import './catalog.css';

export const STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.7.8-5 4.7 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.7 6.7-.8z"/></svg>';
/** A pen line around a price, not quite closed. */
const RING = '<svg class="ring" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M120 5C60-1 8 8 6 30c-2 24 60 26 104 24 50-2 86-10 84-28C192 6 130 2 78 8"/></svg>';

const PER_PAGE = 6;

/** What is at the top of each page of a slot. A slot that needs more pages repeats the last one. */
const HEADS = {
  ink: [['Ink colors', 'Your line stays black. The inside is up to you.'], ['Fancy inks', 'Do not drink any of these.'], ['Seasonal inks', 'Best before: ask your nose.']],
  hat: [['Hats! Hats! Hats!', 'One head? No problem. Collect them all.'], ['More hats!', 'Your head called. It wants another.'], ['The good hats', 'Please wash your hair first.'], ['Holiday hats', 'Wear them in the wrong month. We dare you.'], ['Not really hats', 'But they do stay on.']],
  face: [['Faces', 'You didn’t have one before.'], ['More faces', 'Nobody will know it’s you.']],
  back: [['Things to wear', 'Tested on a real doodle.'], ['Big things to wear', 'Mind the door.'], ['Dress up for the holidays', 'All of them. At once, if you like.'], ['Pool party and beyond', 'No lifeguard on duty.']],
  trail: [['Trails', 'Leave something behind.'], ['More trails', 'Somebody else will sweep up.'], ['Holiday trails', 'Leftovers from every party.'], ['Odd trails', 'We don’t know either.']],
  splat: [['Splats', 'For big falls and bad days.'], ['More splats', 'You are getting good at this.']],
};

/** The catalog: a book of things to buy with good boy points, beside a mirror to try them on in. */
export class Catalog {
  cards = [];
  #hovered = {};
  #kept = {}; // tried on by a click, for as long as the catalog is open

  /** @param getBests gives {level id: best score}, for the copy, and onBests takes those from one */
  constructor({ wallet, getBests, onBests }) {
    this.wallet = wallet;
    this.getBests = getBests;
    this.onBests = onBests;
    this.root = document.createElement('dialog');
    this.root.className = 'catalog';
    this.root.setAttribute('aria-label', 'Catalog');
    this.root.tabIndex = -1; // so that it can have the focus itself
    document.body.append(this.root);
  }

  /** The pictures take a moment to draw, so that waits until they are wanted. */
  #build() {
    this.mirror = new Mirror(() => ({ ...this.wallet.look, ...this.#kept, ...this.#hovered }));
    const shelves = Object.keys(SLOTS).flatMap((slot) => this.#shelves(slot));
    const cover = pageOf('cover');
    const pages = [cover, ...shelves, earning(), this.#keeping()];
    if (pages.length % 2) pages.push(backCover()); // the book shows two at a time
    this.#fillCover(cover, pages);
    pages.forEach((page, i) => page.insertAdjacentHTML('beforeend', `<span class="folio">${i ? i + 1 : ''}</span>`));
    this.book = new Book(pages, () => this.update());
    this.root.innerHTML = `
      <div class="you">
        <div class="mirror"></div>
        <p class="wearing" role="status"></p>
        <p class="balance">${STAR}<b></b><span>good boy points</span></p>
      </div>
      <div class="desk">
        <button type="button" class="leaf" value="-1" aria-label="Previous pages">‹</button>
        <button type="button" class="leaf" value="1" aria-label="Next pages">›</button>
      </div>
      <button type="button" class="close" aria-label="Close">×</button>`;
    this.root.querySelector('.mirror').append(this.mirror.canvas);
    this.root.querySelector('.leaf').after(this.book.root);
    // Keys belong to the catalog while it is open. Releases still reach the game, so no key sticks.
    this.root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.target.matches('textarea')) return;
      if (e.key === 'ArrowRight') this.book.turn(1);
      if (e.key === 'ArrowLeft') this.book.turn(-1);
    });
    this.root.addEventListener('click', (e) => this.#onClick(e));
    this.root.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && this.#hover(e.target));
    this.root.addEventListener('pointerleave', () => this.#hover(null));
    this.root.addEventListener('close', () => {
      this.mirror.stop();
      this.#kept = {};
      this.#hovered = {};
    });
  }

  open() {
    if (!this.book) this.#build();
    this.book.goTo(0);
    if (!this.root.open) this.root.showModal();
    this.root.focus(); // rather than the first button in it
    this.mirror.start();
  }

  /** Show what the player has now. */
  update() {
    if (!this.book) return;
    const { wallet } = this;
    this.root.querySelector('.balance b').textContent = points(wallet.balance);
    for (const card of this.cards) {
      const item = itemOf(card.dataset.item);
      // Drawing takes a moment, so each picture waits until its page is first turned to.
      const picture = card.querySelector('.picture');
      if (!picture.firstChild && card.isConnected) picture.append(pictureOf(item));
      const owned = wallet.owns(item.id);
      const worn = wallet.look[item.slot] === item.id;
      const short = item.price - wallet.balance;
      card.classList.toggle('owned', owned);
      card.classList.toggle('worn', worn);
      const button = card.querySelector('.order');
      button.textContent = worn ? 'Take off' : owned ? 'Put on' : short > 0 ? `${points(short)} to go` : 'Order';
      button.disabled = !owned && short > 0;
      button.setAttribute('aria-label', `${button.textContent}: ${item.name}`);
      picture.setAttribute('aria-pressed', this.#kept[item.slot] === item.id);
    }
    const [back, on] = this.root.querySelectorAll('.leaf');
    back.disabled = !this.book.hasPrevious;
    on.disabled = !this.book.hasNext;
    this.#sayWearing();
  }

  #sayWearing() {
    const tried = Object.values({ ...this.#kept, ...this.#hovered }).filter((id) => !Object.values(this.wallet.look).includes(id));
    const text = tried.length ? `Trying on: ${tried.map((id) => itemOf(id).name).join(', ')}` : 'This is you!';
    const el = this.root.querySelector('.wearing');
    if (el.textContent !== text) el.textContent = text;
  }

  #hover(target) {
    const item = itemOf(target?.closest?.('.item')?.dataset.item);
    if (item && this.#hovered[item.slot] === item.id) return;
    this.#hovered = item ? { [item.slot]: item.id } : {};
    this.#sayWearing();
  }

  #onClick(e) {
    if (e.target === this.root) return this.root.close();
    const button = e.target.closest('button');
    if (!button) return undefined;
    if (button.matches('.close')) return this.root.close();
    if (button.matches('.leaf')) return this.book.turn(Number(button.value));
    if (button.matches('.goto')) return this.book.goTo(Number(button.value));
    const item = itemOf(button.closest('.item')?.dataset.item);
    if (!item) return undefined;
    if (button.matches('.picture')) {
      if (this.#kept[item.slot] === item.id) delete this.#kept[item.slot];
      else this.#kept[item.slot] = item.id;
    } else {
      delete this.#kept[item.slot];
      this.#hovered = {};
      if (this.wallet.owns(item.id)) this.wallet.toggle(item.id);
      else if (this.wallet.buy(item.id)) {
        keepForGood();
        emit('sound', { name: 'buy' });
      } else emit('refuse', { tool: null });
    }
    return this.update();
  }

  #fillCover(page, pages) {
    const numberOf = (name) => pages.findIndex((other) => other.classList.contains(name));
    const contents = Object.entries(SLOTS).map(([slot, { name }]) => {
      const at = numberOf(`for-${slot}`);
      return `<button type="button" class="goto" value="${at}">${name} <b>${at + 1}</b></button>`;
    });
    page.innerHTML = `
      <p class="issue">Free! Take one home</p>
      <h2>The Big Doodle Catalog</h2>
      <div class="hero"></div>
      <p class="boast">${ITEMS.length} things you do not need!</p>
      <nav class="inside" aria-label="In this catalog">${contents.join('')}</nav>
      <p class="small">No money! We only take good boy points.<br><button type="button" class="goto" value="${numberOf('earning')}">How do I get some?</button></p>`;
    const canvas = makeCanvas(320, 230);
    paintFigure(canvas, { hat: 'crown', back: 'cape', trail: 'stars', ink: 'gold' }, { x: -0.55, y: 0.98, scale: 112 }, 6.5);
    page.querySelector('.hero').append(canvas);
  }

  #shelves(slot) {
    const cards = ITEMS.filter((item) => item.slot === slot).map((item) => cardOf(item));
    this.cards.push(...cards);
    return Array.from({ length: Math.ceil(cards.length / PER_PAGE) }, (_, i) => {
      const page = pageOf(`for-${slot}`);
      const [title, line] = HEADS[slot][i] ?? HEADS[slot].at(-1);
      page.innerHTML = `<h2>${title}</h2><p class="line">${line}</p><div class="items"></div>`;
      page.querySelector('.items').append(...cards.slice(i * PER_PAGE, (i + 1) * PER_PAGE));
      return page;
    });
  }

  #keeping() {
    const page = pageOf('keeping');
    page.innerHTML = `
      <h2>Keep it safe</h2>
      <p>Your points and things live in <b>this browser, on this computer</b>. They are gone if you clear its site data or play in a private window. Safari may also clear them after a week without playing.</p>
      <p>So keep a copy somewhere, such as in your notes. It works on another computer, too.</p>
      <button type="button" class="copy">Copy my stuff</button>
      <form>
        <label for="catalog-copy">Got a copy? Paste it here. It only adds things.</label>
        <textarea id="catalog-copy" rows="3" spellcheck="false" autocomplete="off" required></textarea>
        <button type="submit">Bring it back</button>
      </form>
      <p class="answer" role="status"></p>`;
    const box = page.querySelector('textarea');
    const say = (text) => (page.querySelector('.answer').textContent = text);
    page.querySelector('.copy').addEventListener('click', async () => {
      const text = this.wallet.copy(this.getBests());
      try {
        await navigator.clipboard.writeText(text);
        say('Copied! Now paste it somewhere safe.');
      } catch {
        box.value = text;
        box.select();
        say('Here it is. Copy it from the box.');
      }
    });
    page.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        this.onBests(this.wallet.restore(box.value));
        box.value = '';
        say('Welcome back! Everything is here.');
      } catch (error) {
        say(error.message);
      }
    });
    return page;
  }
}

function pageOf(name) {
  const page = document.createElement('section');
  page.className = `page ${name}`;
  return page;
}

function backCover() {
  const page = pageOf('back-cover');
  page.innerHTML = `
    <h2>That’s all!</h2>
    <div class="hero"></div>
    <p>There is nothing on this page. You can go and play now.</p>`;
  const canvas = makeCanvas(320, 230);
  paintFigure(canvas, { ink: 'lights', hat: 'duck', face: 'disguise', back: 'floaty', trail: 'chicks' }, { x: -0.4, y: 0.98, scale: 112 }, 6.5);
  page.querySelector('.hero').append(canvas);
  return page;
}

function cardOf(item) {
  const card = document.createElement('article');
  card.className = 'item';
  card.dataset.item = item.id;
  card.innerHTML = `
    <button type="button" class="picture" aria-label="Try on: ${item.name}"></button>
    <h3>${item.name}</h3>
    <p>${item.blurb}</p>
    <div class="deal"><span class="price">${STAR}${points(item.price)}${RING}</span><button type="button" class="order"></button></div>`;
  return card;
}

function earning() {
  const page = pageOf('earning');
  page.innerHTML = `
    <h2>How to be a good boy</h2>
    <p>Finish pages. That’s it! Anybody can be a good boy.</p>
    <table>
      <tr><th scope="row">Finish a page for the first time</th><td>${STAR}${FIRST_FINISH}</td></tr>
      <tr><th scope="row">Every ${SCORE_PER_POINT} points of your best score on it</th><td>${STAR}1</td></tr>
      <tr><th scope="row">Finish any page again</th><td>${STAR}${PRACTICE}</td></tr>
    </table>
    <p class="sum">Get 800 on a new page and you earn ${worthOf(800)}. Come back and get 1000, and it pays the other ${worthOf(1000) - worthOf(800)}.</p>
    <h3>The small print</h3>
    <p class="small">Good boy points can’t be bought, and nothing here costs money. Things from this catalog are only for looks: they never make you faster, stronger or score higher. Others see what you wore when they watch your run in the top 100. Pens are not sold here. Ask your art teacher.</p>`;
  return page;
}

/** Ask the browser not to throw this away when it runs out of room. Some ask the player, so it waits for a first order. */
function keepForGood() {
  navigator.storage?.persist?.().catch(() => {});
}
