import { Board } from './board.js';
import { ScoreClient } from './client.js';
import { Entry } from './entry.js';
import { boardOf } from './rules.js';
import './scores.css';

/**
 * The top 100 for each level. Without a server address, which the build gets from
 * VITE_SCORES_URL, there are no boards and the game plays as if they didn't exist. The
 * playground has none either.
 */
export function createScores({ levels, onWatch, onRace, url = import.meta.env.VITE_SCORES_URL }) {
  if (!url || !levels.every(({ exit }) => exit)) return null;
  const client = new ScoreClient(url);
  const board = new Board({ client, levels, onWatch, onRace });
  const entry = new Entry({ client, onOpen: (level) => board.open(level) });
  return {
    open: (level) => board.open(level),
    /** Offer a finished run to the board, in this part of the page. */
    finish(parent, { level, used, seconds, replay }) {
      entry.show(parent, { level, board: boardOf(level), used, seconds, replay });
    },
    leave: () => entry.hide(),
  };
}
