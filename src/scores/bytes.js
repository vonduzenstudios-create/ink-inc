/** Replays are bytes, but travel and are stored as base64 text. */
export function toText(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Throws if the text isn't base64. */
export const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
