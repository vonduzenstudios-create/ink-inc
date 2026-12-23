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
  face: { name: 'Faces', drawn: 'faces.js' },
  back: { name: 'Things to wear', drawn: 'clothes.js' },
  trail: { name: 'Trails', drawn: 'trail.js' },
  splat: { name: 'Splats', drawn: 'splatShapes.js' },
};

export const ITEMS = [
  { id: 'blue', slot: 'ink', name: 'Ballpoint blue', price: 90, blurb: 'The pen everybody borrows.' },
  { id: 'green', slot: 'ink', name: 'Frog green', price: 90, blurb: 'No frogs were asked.' },
  { id: 'purple', slot: 'ink', name: 'Grape', price: 90, blurb: 'Smells like grape. Do not lick.' },
  { id: 'pink', slot: 'ink', name: 'Bubble gum', price: 90, blurb: 'Found under a desk.' },
  { id: 'pool', slot: 'ink', name: 'Swimming pool', price: 120, blurb: 'No running!' },
  { id: 'chalk', slot: 'ink', name: 'Chalk', price: 120, blurb: 'Squeaks a little.' },
  { id: 'gold', slot: 'ink', name: 'Gold star', price: 300, blurb: 'For when you did very well.' },
  { id: 'bee', slot: 'ink', name: 'Bumblebee', price: 350, blurb: 'Bzzz. Bzzz bzzz.' },
  { id: 'melon', slot: 'ink', name: 'Watermelon', price: 400, blurb: 'Watch out for the seeds.' },
  { id: 'candy', slot: 'ink', name: 'Candy cane', price: 400, blurb: 'Minty all year.' },
  { id: 'sunset', slot: 'ink', name: 'Sunset', price: 600, blurb: 'School is out.' },
  { id: 'rainbow', slot: 'ink', name: 'Rainbow', price: 1000, blurb: 'All the pens at once!' },

  { id: 'newspaper', slot: 'hat', name: 'Newspaper hat', price: 120, blurb: 'Yesterday’s news. Today’s hat.' },
  { id: 'sprout', slot: 'hat', name: 'Sprout', price: 120, blurb: 'Somebody watered you.' },
  { id: 'cap', slot: 'hat', name: 'Baseball cap', price: 180, blurb: 'Not allowed in class.' },
  { id: 'party', slot: 'hat', name: 'Party hat', price: 180, blurb: 'It is somebody’s birthday.' },
  { id: 'bobble', slot: 'hat', name: 'Bobble hat', price: 180, blurb: 'Mom said to wear it.' },
  { id: 'ears', slot: 'hat', name: 'Cat ears', price: 200, blurb: 'Meow is not an answer.' },
  { id: 'chef', slot: 'hat', name: 'Chef hat', price: 220, blurb: 'It’s pizza day!' },
  { id: 'frog', slot: 'hat', name: 'Frog hat', price: 250, blurb: 'It looks where you can’t.' },
  { id: 'grad', slot: 'hat', name: 'Graduation cap', price: 280, blurb: 'You did it! Whatever it was.' },
  { id: 'cowboy', slot: 'hat', name: 'Cowboy hat', price: 300, blurb: 'This desk ain’t big enough.' },
  { id: 'pirate', slot: 'hat', name: 'Pirate hat', price: 320, blurb: 'The X is on page 9.' },
  { id: 'top', slot: 'hat', name: 'Top hat', price: 350, blurb: 'The rabbit is out for lunch.' },
  { id: 'viking', slot: 'hat', name: 'Viking helmet', price: 400, blurb: 'Row, row, row your desk.' },
  { id: 'propeller', slot: 'hat', name: 'Propeller beanie', price: 450, blurb: 'Really spins! Won’t fly.' },
  { id: 'wizard', slot: 'hat', name: 'Wizard hat', price: 500, blurb: 'Homework, vanish!' },
  { id: 'crown', slot: 'hat', name: 'Paper crown', price: 600, blurb: 'King of the back row.' },
  { id: 'halo', slot: 'hat', name: 'Halo', price: 700, blurb: 'It wasn’t you. Obviously.' },
  { id: 'fishbowl', slot: 'hat', name: 'Space helmet', price: 800, blurb: 'Sorry about the fish.' },

  { id: 'nose', slot: 'face', name: 'Clown nose', price: 100, blurb: 'Honk.' },
  { id: 'moustache', slot: 'face', name: 'Moustache', price: 150, blurb: 'You look forty.' },
  { id: 'patch', slot: 'face', name: 'Eye patch', price: 180, blurb: 'You still have both eyes.' },
  { id: 'shades', slot: 'face', name: 'Sunglasses', price: 250, blurb: 'Too cool for this school.' },
  { id: 'threed', slot: 'face', name: '3D glasses', price: 300, blurb: 'You are still flat.' },
  { id: 'googly', slot: 'face', name: 'Googly eye', price: 450, blurb: 'It never stops looking.' },

  { id: 'bowtie', slot: 'back', name: 'Bow tie', price: 100, blurb: 'For picture day.' },
  { id: 'tie', slot: 'back', name: 'Dad’s tie', price: 120, blurb: 'You have a meeting at recess.' },
  { id: 'medal', slot: 'back', name: 'Gold medal', price: 200, blurb: 'First place in showing up.' },
  { id: 'backpack', slot: 'back', name: 'Backpack', price: 250, blurb: 'Half of it is crumbs.' },
  { id: 'pencils', slot: 'back', name: 'Pencil quiver', price: 300, blurb: 'All of them need sharpening.' },
  { id: 'scarf', slot: 'back', name: 'Grandma’s scarf', price: 350, blurb: 'She made it extra long.' },
  { id: 'shell', slot: 'back', name: 'Turtle shell', price: 400, blurb: 'Slow is a state of mind.' },
  { id: 'guitar', slot: 'back', name: 'Guitar', price: 450, blurb: 'Knows one song.' },
  { id: 'tail', slot: 'back', name: 'Dinosaur tail', price: 550, blurb: 'Mind the furniture.' },
  { id: 'cape', slot: 'back', name: 'Towel cape', price: 600, blurb: 'Do not get it wet.' },
  { id: 'wings', slot: 'back', name: 'Paper wings', price: 800, blurb: 'They flap. That’s all they do.' },
  { id: 'rocket', slot: 'back', name: 'Soda rockets', price: 900, blurb: 'Do not shake. Too late.' },

  { id: 'crumbs', slot: 'trail', name: 'Eraser crumbs', price: 150, blurb: 'Somebody made mistakes.' },
  { id: 'leaves', slot: 'trail', name: 'Leaves', price: 150, blurb: 'Rake them up later.' },
  { id: 'confetti', slot: 'trail', name: 'Confetti', price: 200, blurb: 'From the hole punch.' },
  { id: 'bubbles', slot: 'trail', name: 'Bubbles', price: 200, blurb: 'Pop quiz!' },
  { id: 'hearts', slot: 'trail', name: 'Hearts', price: 250, blurb: 'You have a crush on running.' },
  { id: 'flowers', slot: 'trail', name: 'Flowers', price: 250, blurb: 'Picked on the way to school.' },
  { id: 'snow', slot: 'trail', name: 'Snowflakes', price: 300, blurb: 'Maybe a snow day?' },
  { id: 'notes', slot: 'trail', name: 'Music notes', price: 300, blurb: 'La la la, can’t hear you.' },
  { id: 'stars', slot: 'trail', name: 'Star stickers', price: 350, blurb: 'They come off as you run.' },
  { id: 'bolts', slot: 'trail', name: 'Lightning', price: 400, blurb: 'You are that fast.' },
  { id: 'planes', slot: 'trail', name: 'Paper planes', price: 450, blurb: 'Wait until the teacher turns.' },
  { id: 'butterflies', slot: 'trail', name: 'Butterflies', price: 600, blurb: 'They just like you.' },

  { id: 'star', slot: 'splat', name: 'Star splat', price: 150, blurb: 'Land hard. Shine bright.' },
  { id: 'heart', slot: 'splat', name: 'Heart splat', price: 150, blurb: 'It hurts, but with love.' },
  { id: 'flower', slot: 'splat', name: 'Flower splat', price: 180, blurb: 'Pushing up daisies.' },
  { id: 'hand', slot: 'splat', name: 'Hand splat', price: 200, blurb: 'High five, floor!' },
  { id: 'cat', slot: 'splat', name: 'Cat splat', price: 250, blurb: 'Landed on its feet. Sort of.' },
  { id: 'paw', slot: 'splat', name: 'Paw splat', price: 250, blurb: 'Who’s a good boy? You are.' },
];

export const itemOf = (id) => ITEMS.find((item) => item.id === id);

/** Only what fits its slot. A look can come from a stranger's replay, or from another version of the game. */
export function cleanLook(look) {
  const known = Object.keys(SLOTS).filter((slot) => itemOf(look?.[slot])?.slot === slot);
  return Object.fromEntries(known.map((slot) => [slot, look[slot]]));
}
