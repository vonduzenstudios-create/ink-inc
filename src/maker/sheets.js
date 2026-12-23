import { GRASS, STEEL, STONE } from '../art/palette.js';
import { ringsOf } from '../core/clip.js';
import { BRUSHES, INKS } from '../ink/inks.js';
import { LONGEST, writeLink } from './link.js';
import { allLand, profile, toArea } from './land.js';
import { copyOf, STARTERS, SUPPLIES, HINT_LENGTH, worriesOf } from './page.js';
import { boxOf } from './things.js';

const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;
const COLORS = { grass: GRASS, stone: STONE, steel: STEEL };

/** A sheet of paper over the page. */
export function openSheet(title, className = '') {
  const root = document.createElement('dialog');
  root.className = `maker-sheet ${className}`;
  root.setAttribute('aria-label', title);
  root.innerHTML = '<header><h2></h2><button type="button" class="close" aria-label="Close">×</button></header><div class="body"></div>';
  root.querySelector('h2').textContent = title;
  root.addEventListener('click', ({ target }) => (target === root || target.closest('.close')) && root.close());
  root.addEventListener('close', () => root.remove());
  document.body.append(root);
  root.showModal();
  return { root, body: root.querySelector('.body'), close: () => root.close() };
}

function button(text, onClick, className = '') {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = text;
  el.className = className;
  el.addEventListener('click', onClick);
  return el;
}

/** A small picture of a page. */
export function drawPreview(canvas, page) {
  const { size, ground, things } = page;
  const [w, h] = [canvas.width, canvas.height];
  const c = canvas.getContext('2d');
  const scale = Math.min(w / (size.right - size.left), h / (size.top - size.bottom));
  const [ox, oy] = [(w - (size.right - size.left) * scale) / 2, (h + (size.top - size.bottom) * scale) / 2];
  const at = (x, y) => [ox + (x - size.left) * scale, oy - (y - size.bottom) * scale];
  c.fillStyle = '#fbfaf6';
  c.fillRect(0, 0, w, h);
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.strokeStyle = '#141416';
  const box = (thing, color) => {
    const { left, right, bottom, top } = boxOf(thing);
    c.fillStyle = color;
    c.fillRect(...at(left, top), (right - left) * scale, (top - bottom) * scale);
  };
  for (const thing of things) if (thing.k === 'water') {
    c.fillStyle = '#9fd0f3';
    const [, y] = at(0, thing.y);
    c.fillRect(0, y, w, h - y);
  }
  // Water is only a band across the picture, and the ground goes over it.
  for (const kind of Object.keys(ground)) {
    c.beginPath();
    for (const ring of ringsOf(toArea(ground[kind]))) {
      ring.forEach((p, i) => (i ? c.lineTo(...at(p.x, p.y)) : c.moveTo(...at(p.x, p.y))));
      c.closePath();
    }
    c.fillStyle = '#fbfaf6';
    c.fill();
    c.fillStyle = `${hex(COLORS[kind])}66`;
    c.fill();
    c.stroke();
  }
  for (const thing of things) {
    if (thing.k === 'start') box(thing, '#ff5a36');
    else if (thing.k === 'door') box(thing, '#f2b632');
    else if (thing.k === 'thorns') {
      c.beginPath();
      profile(allLand(ground), thing.x, thing.y, thing.w / 2)?.forEach((p, i) => (i ? c.lineTo(...at(p.x, p.y + 0.35)) : c.moveTo(...at(p.x, p.y + 0.35))));
      c.lineWidth = 0.7 * scale;
      c.strokeStyle = '#d8475b';
      c.stroke();
    } else if (thing.k === 'fire') box(thing, '#f08a3c');
    else if (!['cloud', 'wind', 'water'].includes(thing.k)) box(thing, '#8c93a6');
  }
}

const card = (page, label) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'page-card';
  const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 150 });
  drawPreview(canvas, page);
  const name = document.createElement('span');
  name.textContent = label;
  el.append(canvas, name);
  return el;
};

/** The pages that were made so far, and some to start from. */
export function openPages({ shelf, current, isFirst, onOpen, onNew, onRemove }) {
  const sheet = openSheet(isFirst ? 'Make your own level' : 'My pages', 'pages-sheet');
  const { body } = sheet;
  const heading = (text) => {
    const h = document.createElement('h3');
    h.textContent = text;
    const list = document.createElement('div');
    list.className = 'page-list';
    body.append(h, list);
    return list;
  };
  const fresh = heading(isFirst ? 'Pick a page to start from. You can change everything on it.' : 'Start a new page');
  for (const starter of STARTERS) {
    const el = card(starter, starter.name);
    el.addEventListener('click', () => {
      sheet.close();
      onNew({ ...copyOf(starter), name: '' });
    });
    fresh.append(el);
  }
  const { pages } = shelf;
  if (!pages.length || isFirst) return;
  const mine = heading('Your pages');
  for (const page of pages) {
    const item = document.createElement('div');
    item.className = 'mine';
    const el = card(page, page.name || 'Page without a name');
    if (page.id === current) el.setAttribute('aria-current', 'page');
    el.addEventListener('click', () => {
      sheet.close();
      onOpen(page);
    });
    const tools = document.createElement('div');
    tools.append(
      button('Copy', () => {
        sheet.close();
        onNew({ ...copyOf(page), id: null, name: page.name ? `${page.name.slice(0, 23)} copy` : '' });
      }),
      // The first click only asks, since a page can't be brought back.
      button('Throw away', ({ target }) => {
        if (target.dataset.sure) {
          onRemove(page.id);
          item.remove();
        } else {
          target.dataset.sure = 'yes';
          target.textContent = 'Really?';
          setTimeout(() => {
            delete target.dataset.sure;
            target.textContent = 'Throw away';
          }, 3000);
        }
      }, 'bin'),
    );
    item.append(el, tools);
    mine.append(item);
  }
}

const NAMES = {
  marker: ['Marker', 'Strong thick lines'],
  fineTip: ['Fine tip', 'Ropes and trampolines'],
  helium: ['Helium', 'Makes closed shapes float'],
  glue: ['Glue', 'Holds drawings in mid-air'],
  watercolor: ['Watercolor', 'Paints real water'],
  whiteout: ['White-out', 'Erases walls and ground'],
  magnet: ['Magnet', 'Sticks to steel'],
};
const EXTRAS = {
  tilt: ['Tilting page', 'Q and E tip the whole page'],
  rain: ['Rain', 'Only for the mood'],
  burning: ['Burning page', 'Fire climbs up from the bottom after a few seconds'],
};

/** What players get for a page, and what else it does. onChange is called with a changed page. */
export function openSupplies({ page, onChange }) {
  const { body } = openSheet('Pens and rules', 'supplies-sheet');
  let now = page;
  const change = (next) => {
    now = next;
    onChange(next);
    show();
  };
  const rows = [];
  const show = () => rows.forEach((row) => row());

  const section = (title) => {
    const h = document.createElement('h3');
    h.textContent = title;
    const list = document.createElement('div');
    list.className = 'supplies';
    body.append(h, list);
    return list;
  };
  /** A line with a checkbox, unless it is always there, and an amount, if it has one. */
  const row = (parent, [name, note], { isOn = null, toggle, ink = null }) => {
    const el = document.createElement('div');
    el.className = 'supply';
    el.innerHTML = '<label><input type="checkbox"><b></b><small></small></label><div class="amount"><button type="button" aria-label="Less">−</button><output></output><button type="button" aria-label="More">+</button></div>';
    el.querySelector('b').textContent = name;
    el.querySelector('small').textContent = note;
    const check = el.querySelector('input');
    check.disabled = !isOn;
    check.addEventListener('change', () => change(toggle(now, check.checked)));
    const amount = el.querySelector('.amount');
    if (!ink) amount.remove();
    else {
      const [, least, most, step] = SUPPLIES[ink];
      [...amount.querySelectorAll('button')].forEach((b, i) => b.addEventListener('click', () => {
        const units = Math.min(most, Math.max(least, now.ink[ink] + (i ? step : -step)));
        change({ ...now, ink: { ...now.ink, [ink]: units } });
      }));
    }
    rows.push(() => {
      check.checked = isOn ? isOn(now) : true;
      if (!ink) return;
      amount.style.visibility = ink in now.ink ? '' : 'hidden';
      amount.querySelector('output').textContent = now.ink[ink] ?? '';
    });
    parent.append(el);
  };

  const pens = section('What can players draw with?');
  row(pens, ['Pen and ink', 'For all pens and the paint bucket. 10 ink draw 17 m'], { ink: 'black' });
  for (const id of ['marker', 'fineTip']) {
    row(pens, NAMES[id], {
      isOn: ({ brushes }) => brushes.includes(id),
      toggle: (p, on) => ({ ...p, brushes: Object.keys(BRUSHES).filter((b) => (b === id ? on : p.brushes.includes(b))) }),
    });
  }
  for (const id of Object.keys(SUPPLIES).filter((ink) => ink !== 'black' && INKS[ink])) {
    row(pens, NAMES[id], {
      ink: id,
      isOn: ({ ink }) => id in ink,
      toggle: (p, on) => {
        const { [id]: _, ...ink } = p.ink;
        return { ...p, ink: on ? { ...ink, [id]: SUPPLIES[id][0] } : ink };
      },
    });
  }
  const extras = section('What does the page do?');
  for (const [key, words] of Object.entries(EXTRAS)) row(extras, words, { isOn: (p) => p[key], toggle: (p, on) => ({ ...p, [key]: on }) });

  const hint = document.createElement('label');
  hint.className = 'hint';
  hint.innerHTML = '<h3>A hint for players</h3><input type="text" placeholder="Get to the door.">';
  const input = hint.querySelector('input');
  input.maxLength = HINT_LENGTH;
  input.value = page.hint;
  input.addEventListener('input', () => {
    now = { ...now, hint: input.value };
    onChange(now);
  });
  body.append(hint);
  show();
}

/** A link with the whole page in it. */
export async function openShare({ page, onPlay }) {
  const sheet = openSheet('Share this page', 'share-sheet');
  const { body } = sheet;
  const say = (text, className = '') => {
    const p = document.createElement('p');
    p.textContent = text;
    p.className = className;
    body.append(p);
  };
  for (const worry of worriesOf(page)) say(worry, 'worry');
  if (!page.run) {
    say('You have not finished this page since you last changed it. Finish it once, so that your friends know it can be done. Your run also sets the grades.', 'worry');
    body.append(button('Play it now', () => {
      sheet.close();
      onPlay();
    }));
  }
  const code = await writeLink(page);
  if (code.length > LONGEST) {
    say('This page is too big for a link. Take some things away first.', 'worry');
    return;
  }
  say('Send this link to anyone. The whole page is in it, so if you change the page later, send a new link.');
  const link = `${location.origin}${location.pathname}?play#${code}`;
  const field = Object.assign(document.createElement('input'), { type: 'text', readOnly: true, value: link });
  field.setAttribute('aria-label', 'Link to this page');
  field.addEventListener('focus', () => field.select());
  const copy = button('Copy link', async () => {
    try {
      await navigator.clipboard.writeText(link);
      copy.textContent = 'Copied!';
    } catch {
      field.select(); // the browser won't let us, so the player can press Ctrl+C
      copy.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => (copy.textContent = 'Copy link'), 2500);
  }, 'main');
  const line = document.createElement('div');
  line.className = 'link';
  line.append(field, copy);
  body.append(line);
}
