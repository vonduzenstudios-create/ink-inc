import { toBytes, toText } from '../scores/bytes.js';
import { readPage } from './page.js';

/*
 * A page as text that fits in a link: compressed JSON, in the letters that addresses allow. The page
 * is all in the link, so sharing needs no server and works for as long as the game knows the format.
 */

const FORMAT = '1';
const MOST = 200_000; // bytes of JSON; a full page is far below that
export const LONGEST = 60_000; // characters of a link that is worth reading

/** The maker's own best run goes along, because it sets the grades. */
export async function writeLink(page) {
  const { id, ...rest } = page;
  const stream = new Blob([JSON.stringify(rest)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return FORMAT + toText(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Rejects if the text isn't a page. */
export async function readLink(text) {
  if (text[0] !== FORMAT || text.length > LONGEST) throw new Error('This link has no page that this game can read.');
  const bytes = toBytes(text.slice(1).replaceAll('-', '+').replaceAll('_', '/'));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let json = '';
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    json += decoder.decode(next.value, { stream: true });
    if (json.length > MOST) {
      await reader.cancel();
      throw new Error('This page is too big.');
    }
  }
  return readPage(JSON.parse(json));
}
