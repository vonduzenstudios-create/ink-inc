import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from 'obscenity';
import { tidyName } from '../src/scores/rules.js';

const rude = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

/** The name to show, or null if it can't be used. */
export function checkName(text) {
  const name = tidyName(text);
  if (!name) return null;
  // Look again without gaps, or "b a d" would get through.
  const joined = name.replace(/[^\p{L}\p{Nd}]/gu, '');
  // Single letters only, because joining whole words finds rude ones that aren't there.
  const spelledOut = /^(\S[ ._'!?-]+)+\S$/u.test(name);
  return rude.hasMatch(name) || (spelledOut && rude.hasMatch(joined)) ? null : name;
}
