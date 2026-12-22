/**
 * Everything the player can wear, and what it costs in good boy points. How each thing looks is in
 * the file of its slot. This one has no imports, so anything can read it.
 *
 * Nothing here may change how the game plays. The player's outline stays black in every ink, things
 * they wear don't touch anything, and trails and splats lie under the lines of the level.
 *
 * Ids are saved in browsers and in replays. Never rename one or give it to something else.
 */
export const SLOTS = {
  ink: { name: 'Ink colors', drawn: 'colors.js' },
  hat: { name: 'Hats', drawn: 'hats.js' },
  back: { name: 'Things to wear', drawn: 'clothes.js' },
  trail: { name: 'Trails', drawn: 'trail.js' },
  splat: { name: 'Splats', drawn: 'splatShapes.js' },
};

export const ITEMS = [
  { id: 'blue', slot: 'ink', name: 'Ballpoint blue', price: 60, blurb: 'The pen everybody borrows.' },
  { id: 'green', slot: 'ink', name: 'Frog green', price: 60, blurb: 'No frogs were asked.' },
  { id: 'purple', slot: 'ink', name: 'Grape', price: 60, blurb: 'Smells like grape. Do not lick.' },
  { id: 'pink', slot: 'ink', name: 'Bubble gum', price: 60, blurb: 'Found under a desk.' },
  { id: 'gold', slot: 'ink', name: 'Gold star', price: 150, blurb: 'For when you did very well.' },
  { id: 'rainbow', slot: 'ink', name: 'Rainbow', price: 400, blurb: 'All the pens at once!' },

  { id: 'newspaper', slot: 'hat', name: 'Newspaper hat', price: 80, blurb: 'Yesterday’s news. Today’s hat.' },
  { id: 'cap', slot: 'hat', name: 'Baseball cap', price: 120, blurb: 'Not allowed in class.' },
  { id: 'party', slot: 'hat', name: 'Party hat', price: 120, blurb: 'It is somebody’s birthday.' },
  { id: 'propeller', slot: 'hat', name: 'Propeller beanie', price: 250, blurb: 'Really spins! Does not really fly.' },
  { id: 'crown', slot: 'hat', name: 'Paper crown', price: 300, blurb: 'King of the back row.' },

  { id: 'bowtie', slot: 'back', name: 'Bow tie', price: 60, blurb: 'For picture day.' },
  { id: 'backpack', slot: 'back', name: 'Backpack', price: 150, blurb: 'Half of it is crumbs.' },
  { id: 'scarf', slot: 'back', name: 'Grandma’s scarf', price: 200, blurb: 'She made it extra long.' },
  { id: 'cape', slot: 'back', name: 'Towel cape', price: 350, blurb: 'Bring it back before swimming.' },

  { id: 'crumbs', slot: 'trail', name: 'Eraser crumbs', price: 100, blurb: 'Somebody made mistakes.' },
  { id: 'stars', slot: 'trail', name: 'Star stickers', price: 200, blurb: 'They come off as you run.' },
  { id: 'planes', slot: 'trail', name: 'Paper planes', price: 250, blurb: 'Wait until the teacher turns.' },

  { id: 'star', slot: 'splat', name: 'Star splat', price: 100, blurb: 'Land hard. Shine bright.' },
  { id: 'heart', slot: 'splat', name: 'Heart splat', price: 100, blurb: 'It hurts, but with love.' },
  { id: 'paw', slot: 'splat', name: 'Paw splat', price: 150, blurb: 'Who’s a good boy? You are.' },
];

export const itemOf = (id) => ITEMS.find((item) => item.id === id);

/** Only what fits its slot. A look can come from a stranger's replay, or from another version of the game. */
export function cleanLook(look) {
  const known = Object.keys(SLOTS).filter((slot) => itemOf(look?.[slot])?.slot === slot);
  return Object.fromEntries(known.map((slot) => [slot, look[slot]]));
}
