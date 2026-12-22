import { versionsOf } from './samples.js';

onmessage = ({ data: names }) => {
  for (const name of names) postMessage({ name, versions: versionsOf(name) });
};
