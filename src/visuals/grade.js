import '@fontsource/caveat/latin-700.css';
import './grade.css';

// Pen strokes for each letter, in the order a hand would make them. About 100 by 120.
const LETTERS = {
  S: ['M80 24C66 4 24 6 26 36c2 24 56 20 54 50-2 30-50 30-64 8'],
  A: ['M12 112C26 80 40 40 51 8c10 34 22 70 37 105', 'M26 76c18-5 36-6 54-5'],
  B: ['M27 12c-2 32-3 64-4 98', 'M20 16C78-4 88 48 30 57c62-8 62 56-8 52'],
  C: ['M84 28C62-2 18 20 18 64c0 48 46 54 70 26'],
  D: ['M27 12c-2 32-3 64-4 98', 'M16 16c88-20 96 94 6 94'],
  F: ['M29 12c-2 34-3 66-4 100', 'M22 15c20-3 38-4 58-3', 'M28 58c14-3 26-4 40-3'],
};
// Twice around, not quite landing on itself, with a flick at the end.
const CIRCLE =
  'M96 2C40-26-32 6-30 64c2 54 60 76 108 62 54-16 68-76 34-112C84-14 12-20-18 26c-26 42 6 96 62 104 40 6 76-12 90-40';
const UNDERLINE = 'M4 6c60-7 130-9 196-4-54 1-104 4-150 9 36-2 70-2 104 0';

const LETTER_SPEED = 420; // drawing units per second
const CIRCLE_SECONDS = 0.6;
const LETTER_WAIT = 0.032; // seconds per handwritten character

/**
 * A grade written in red pen: the letter, a circle around it, then a short note.
 * Returns { element, done, remove() }. done resolves when the pen is finished.
 */
export function showGrade({ grade, note = '', parent = document.body }) {
  const element = document.createElement('div');
  element.className = 'red-pen';
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', `Grade ${grade}. ${note}`);
  // The viewBox leaves room for the circle.
  element.innerHTML = `
    <svg viewBox="-44 -26 200 172"><g transform="rotate(-7 50 60)"></g></svg>
    <p class="words"></p>
    <svg class="under" viewBox="0 0 204 14"></svg>`;
  const [page, under] = element.querySelectorAll('svg');
  parent.append(element);

  let wait = 0.3;
  const stroke = (target, d, width, seconds) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('stroke-width', width);
    path.setAttribute('pathLength', 1);
    target.append(path);
    const time = seconds ?? path.getTotalLength() / LETTER_SPEED;
    path.style.setProperty('--wait', `${wait.toFixed(3)}s`);
    path.style.setProperty('--time', `${time.toFixed(3)}s`);
    wait += time + 0.09; // the pen lifts and moves
  };

  for (const d of LETTERS[grade]) stroke(page.firstElementChild, d, 8);
  wait += 0.1;
  stroke(page.firstElementChild, CIRCLE, 4.5, CIRCLE_SECONDS);
  wait += 0.12;

  const words = element.querySelector('.words');
  // Whole words stay together when the note wraps.
  for (const word of note.split(' ')) {
    const group = document.createElement('span');
    group.style.cssText = 'opacity: 1; animation: none; display: inline-block; white-space: pre';
    for (const character of word) {
      const span = document.createElement('span');
      span.textContent = character;
      span.style.setProperty('--wait', `${wait.toFixed(3)}s`);
      group.append(span);
      wait += LETTER_WAIT;
    }
    words.append(group, ' ');
    wait += LETTER_WAIT;
  }
  stroke(under, UNDERLINE, 3, 0.3);

  return {
    element,
    done: new Promise((resolve) => setTimeout(resolve, wait * 1000)),
    remove: () => element.remove(),
  };
}
