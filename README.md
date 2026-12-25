# Show Your Work

A game built with [three.js](https://threejs.org) and [Vite](https://vite.dev).

## Run it

```sh
npm install
npm run dev
```

`npm run build` writes a production build to `dist/`. `npm test` checks the movement, the ink physics, the levels and the sounds.

## Controls

Move with the arrow keys or A and D, jump with Space. Hold toward a wall to slide down it, and jump to kick off. Grab a ledge by falling past it, then press Up to climb or Down to let go. Hold Down or S to crouch, and move to crouch walk. Crouched, the player fits through gaps of 75 cm, such as one stroke of correction fluid, and stays down until there is room to stand. Crouching at a run slides, and a jump with Down held stays low. Drawings move under your weight and the push of your feet, so running inside a loop rolls it like a hamster wheel. Walk into something loose to push it: boxes tip to lie flat on a slope and slide up it, and heavier ones go slower. Scroll to zoom in toward the mouse or out, also while drawing or watching a replay. A gamepad works too. The feel is tuned in `src/player/tuning.js`.

## Start menu and scenes

The game opens on the kid's desk (`src/story/menu.js`). Lines that are drawn on the desk are for fun: the doodle there leaps onto them. Esc, or "Start menu" in the contents, goes there from a level, which waits with its clock until the player comes back. An address with a level, such as `#recess`, goes straight to it. Continue goes to where the player left off. "New game", or Play before anything was finished, shows the opening scene (`opening.js`), and the page that the kid draws on becomes the first level (`landing.js`). Skip goes to the level right away. A new game keeps best scores, points and what was bought.

`game.theater.play(scene)` shows a scene in the place of the game, which holds still meanwhile. What a scene consists of is at the top of `src/story/theater.js`. All of them can use the same classroom, seen from the kid's desk: `buildClassroom()` in `classroom.js` lists what is in it. The people, the hands and the notebook are flat drawings made with `cards.js`, with the lines of the levels. The room is gray, and what is `vivid()` keeps its color. `cameraWork()` in `shots.js` moves the camera, and only cuts for players who asked their system for less motion.

## Tools

The tools are in the bar at the top of the page, above the game. Each mouse button holds one. A left click on a tool puts it on the left button and a right click puts it on the right one. Its number key does the same, with Shift for the right button. If the other button held that tool, the two swap. The choice is kept in the browser. The paint bucket, pencil and eraser are in every level, and so is the pen in all but a few that have only the fine tip, and a tool has the same number everywhere (`src/ink/mouseTools.js`). At first the pen is on the left button and the eraser on the right. F, or the drop in the bar, inks all sketches. The pen, marker and fine tip are tools of their own, but draw from the same bottle of ink, as does the paint bucket. Pointing at a tool tells what it does, in the place of the level's hint.

- **Paint bucket:** hold it inside a closed shape to fill it with the pen's ink, which makes it heavier. Pens only draw, so a line that starts inside a shape never fills it by accident.
- **Eraser:** click or drag over pencil sketches to rub them out. It can't erase ink.
- **Wheels:** near the middle of a wheel a cross appears, and a line that starts or ends there goes exactly through the middle, as an axle. That also works with the pencil on sketched wheels.

## Plan mode

The pencil and the eraser only work on plans, so time stands still for as long as one of them is on the left mouse button. Pick another tool to go on, press the same key again to go back to the last tools, or press F to ink every sketch. Then the ink runs over all of them before time goes on, and they turn solid together. If there is too little ink, or something is in the way, plan mode stays. On the right button they stop time only while that button is held down. The clock keeps running, as it does while time slows down for drawing. What is drawn in ink with the other button during plan mode hangs still until it ends. No level starts in plan mode.

Ctrl+Z, Cmd+Z or the arrow beside restart takes back the last sketch, or the last one that was erased. It is one step only, and it is gone once ink is used or plan mode ends. Ink can't be undone.

## Pens

Every level lists which `brushes` it has. The pencil only sketches, and is there with any pen. A level with `brushes: []` has no pens at all, only what is in its `ink`. In a level with more than one pen, the lines next to the pencil in the bar choose which pen it sketches for, and X picks the next one. A sketch is an outline as wide as that pen and in its colour, and its tag names the pen. It keeps that pen, so one plan can mix them, and any pen that is held on it inks it as it was sketched. Click a sketch with the pencil to change it to the pen that is chosen now. A sketch shows how much ink it takes and what it would weigh, together with anything it touches (`src/ink/plan.js`). A unit of ink weighs 12.9 kg however it is used: as a pen line, a marker line, a rope or poured into a shape. The first levels have just the **pen**. Draw over a line to make it stronger, or go back and forth without lifting the pen: every pass adds strength and costs as much ink as the first. A long line sags under a load and gives way if it sags too far: one line carries the player over about 5.5 m, two over about 10 m and three over 13 m. The **marker** is for later levels. It is as strong as three pen lines and takes less ink than two. It comes in Bold Strokes.

## New tools

The first level that has a new tool starts with an explanation, once for each player (`src/unlocks/`). The art teacher brings the tool in a short scene in the classroom (`gift.js`, on the stage of `src/story/`), and then a page shows how it works: a run that was really played in the game, with a text for each step. Skip or Enter goes on. Tipping the page and fire have one too. "How it works" at the end of the contents shows them again.

Which level that is comes from the levels themselves, so they can be moved around freely. Only the game's own chapters have explanations. A level that is opened by its address has none either.

To explain another tool, add it to `lessons.js`, with a demonstration, and draw what the teacher brings in `props.js`. A demonstration is a replay, so it keeps working when the physics change.

## Helium

Pick the balloon and hold inside a closed shape to fill it with helium. The shape floats up once the helium lifts more than the whole drawing weighs, and a label shows the difference while you fill. Only levels that list `helium` in their `ink` have any: one unit lifts 43 kg and the player weighs 60, so the amount decides whether they can ever fly. Balloons stop just below the top of the level's `bounds`. Balloon Day introduces it.

A shape can be overfilled, so that small ones fly too. A pen line takes twice what fits inside without minding. Past that it turns red, and the redder it is, the lighter a touch bursts it, until it bursts by itself at four times. A marker line takes half as much again. Once it is deep red, brushing against a ceiling, a crate or the player is enough. The outline then falls apart in shreds, the helium is lost, and whatever hung on it falls. The amounts are `overfill` of the helium in `src/ink/inks.js` and `tough` of the marker there, and how hard a touch it takes is `BURSTS_AT` in `src/ink/drawing.js`.

A loop around the player can be filled too, and carries them up if it lifts 60 kg more than it weighs. The label counts them in. Nothing outside can be pushed off from in there, so hopping doesn't make it climb any faster. They can't breathe helium: a ring around the head shows the breath they have left, which lasts 6 seconds in a full shape and longer the less helium is in it, such as 12 seconds in a half full one. In air it comes back within 2 seconds. The numbers are `BREATH` in `src/player/tuning.js`.

## Watercolor

Pick the drop and paint: the water falls, splashes, runs downhill and collects in whatever can hold it. Drag for a stroke, or hold still for a blob that grows. A label shows its weight, and one unit is 55 kg. Water has real weight and pushes on everything it touches, so a filled bucket tips a seesaw, a stream turns a wheel, and hollow drawings float in a flooded pit. Standing in water deeper than 35 cm kills the player, but a splash does no harm. Paint Water introduces it, and a level gets it by listing `watercolor` in its `ink`.

## Glue and the fine tip

Craft Time introduces glue and Recess the fine tip. A level gets the fine-tip pen by listing `fineTip` in its `brushes`, and glue by listing it in its `ink`.

- **Glue:** brush it on the page, and whatever is drawn there sticks, even in mid-air. So does a drawing that glue is brushed over. Nothing collides with the glue itself. A dab costs 1 unit and holds 40 kg for good, and a line of glue costs 2 units and holds 80 kg per metre. Painting over it, or holding the button still, makes that same glue thicker for the same price, up to three coats: 120 kg for a dab. With more than it can hold, it turns red and tears, the sooner the heavier: a platform on one dab falls soon after the player lands on it, and one on a full dab carries them while they stay near its middle. Weight far out to the side counts for more. Glue feels less than half of the weight on a rope or trampoline, so one dab holds a swinging player. The numbers are at the top of `src/ink/glue.js` and in `src/ink/coats.js`.
- **Fine tip:** a floppy line for half of the pen's ink. What you draw decides what it is, and its colour shows which while you draw: brown is slack and violet is tight. It is tied to glue, drawings, balloons, apples, crates and the ground if it starts or ends there. It snaps to things that are close by, and a green ring with a cross shows where, with a click. Start or end a line at the loose end of another to make that one longer.
- **Slack, a rope:** draw from some glue and let go, and it falls into a hanging rope. Draw it with a sag between two dabs to make one to cross. Jump at a rope to grab it. Up and Down climb, Left and Right swing or cross, and Jump leaps off.
- **Weights and pulleys:** a shape drawn over a slack rope, or right at its loose end, hangs from it by its real weight. A rope that is tied at both ends slides over the corners of the ground, so the heavier side sinks and lifts the other. While one end is loose, the rope stays where it was drawn. If it was cut, or what it was tied to is gone, it runs back over the corners. `src/ink/pulley.js` works out how it slides.
- **Tight, a trampoline:** draw it straight between two places that stay put, or two places on the same thing, and land on it. Tied to something that can move, it is a rope however straight it is, and pulls on nothing by itself. Hold Jump to be thrown higher each time, up to about 6 m above it. From below it is a rope, to hang from, cross and leap on top of. A steep one can be climbed.

## Correction fluid

Brush it over walls, ground and your own drawings to erase them. Letting go leaves a real hole. One unit erases one square metre, and only what is really erased costs anything. Whatever is no longer connected to the edge of the page or to permanent ground falls, so the top of a freestanding wall drops when it is cut through. A solid with `superglue: true` is stuck to the page, with glue showing around its edges: it can be cut, but no piece of it falls. Every wall that floats in the air needs that, and a test checks it. Fallen pieces can be cut further or erased, wherever they lie. Second Draft introduces it, and a level gets it by listing `whiteout` in its `ink`.

A hole beside or under a pond fills up, and the surface of the pond drops by what ran in. Ponds and the holes they reach are one body of water: `src/weather/pool.js` lets it flow wherever the ground is open, also through tunnels and up shafts.

It is the only way to erase ink, and besides bursting an overfilled balloon the only way out of a shape that players drew around themselves (`src/ink/cut.js`):

- A line, thin or thick, is cut where the brush covers its middle. Lines on top of each other each cost fluid. What nothing holds any more falls.
- A hollow shape becomes an open line. Helium escapes, and water runs out. Closing the gap with the pen makes it a shape again.
- A shape filled with ink is solid, so any piece can be cut out of it, also a hole in the middle. Every piece keeps its share of the ink, but no more can be poured in.
- A wheel comes off its axle if the ink around the axle is gone. For a hollow wheel that is any cut through its rim. A filled one rolls on with a bite out of it.
- Ropes and trampolines are cut too, and a cut trampoline goes slack. What is tied to erased ink comes loose.
- Glue isn't erased. It goes on holding what is still on it.

Shaded ground is permanent. That is always so under the start, the exit, seesaws and thorns. A level can protect more with `permanent: true` on a solid, or with a list of boxes, `permanent: [{ x, y, w, h }]`. Ground outside the level's `bounds` can't be erased either.

## Fire

Fire burns drawings, ropes, crates, glue and the page itself, and jumps from one to the next. It runs along a line like a fuse, all the way to the end, and what burns through falls apart or drops. Water of any kind puts it out: painted watercolor, pools, and paper that is soaked doesn't burn until it is dry. Burning Page is built around it, and the test area has a fire, crates and a sheet of paper at its left end.

- `fires: [{ x, y, w }]` puts fires on the ground. They burn until water puts them out, and light again if something burning touches them. One with `out: true` starts cold.
- `paper: { x, y, w, h, speed, wait, chases }` is a part of the page that can burn. The fire climbs `speed` metres a second. It starts along the lower edge `wait` seconds after the player begins, or only once something burning touches it if there is no `wait`. With `chases: 3` it gets up to three times faster while the player is far ahead, so it stays close to quick players without being too fast for slow ones. It starts over when the player dies.

`src/fire/paperFire.js` works out how paper burns, `kindling.js` how things that can move do, and `fire.js` brings them together with water, glue and the player. The flames are a small fluid simulation on the graphics card, in `flamesArt.js`. It only draws: nothing in the game depends on it.

## Making levels

Players make their own levels at `?make`. Whatever is on the page while it is made is a real level that stands still, so it looks exactly as it will in play, and Play starts it at once. Esc goes back to making it.

- **Ground** is drawn by hand: go around the shape, and it turns straight and snaps to a grid. Cutting works the same way. Ground that hangs in the air is glued to the page by itself, and walls stand past both sides of the page.
- **Things** are picked in the tray and put down with a click. They land on the ground or on each other. Water fills the hollow it is put in, and thorns follow the ground.
- **Pens and rules** has the pens and supplies that players get, tilting, rain, a burning page and a hint.
- **Grades** come from the maker's own best run since the last change. Such a run leaves three quarters of the `par` and two thirds of the `time`.
- **Sharing** needs no server: the whole page is in the link, `?play#...`. Pages are kept in the browser. They have no board and pay no good boy points.

The code is in `src/maker/`. `page.js` turns a page into level data like that in `src/levels/`, and checks pages that come from links. To add something new to the tray, give it an entry in `things.js` and a picture in `icons.js`. `land.js` is the ground, and `maker.js` the editor.

## Folding the page

This is a prototype, on a page of its own: add `?fold` to the address. With the fold tool (C), take hold of a far place and drag it over to a near one. The page between them is tucked away with everything on it, and the two places meet. It folds sideways as well as up and down. A paper clip holds the fold, and a click opens the page again.

- Time stands still while the page moves. Whoever stands on the part that moved is carried back with it when the page opens, so a fold is also a way to travel, or a lift.
- Crates, drawings and painted water in the fold are stored there, and come back as they were. A drawing is never bent or cut: it goes with its middle, or up and down with what it stands on. If it is halfway in the fold, the page springs back.
- The player, the start and the exit can't be tucked away. The fold stops when it gets to them.
- A level has as many paper clips as its `ink` gives for `fold`, but only one fold at a time works so far.
- Ponds, glue, ropes, seesaws, coffee, wind and correction fluid don't fold yet, so don't combine them. Runs aren't recorded, so there is no replay and no board.

The code is in `src/fold/`: `crease.js` is the geometry, `loose.js` is what lies on the page, `pageFold.js` is the tool, and `foldArt.js` draws it.

## Tipping the page

Hold Q or E, or a trigger on a gamepad, to tip the whole page to the left or right by up to 20°. Let go and it swings back. What is drawn on the page keeps its place on it, and gravity turns instead: crates slide, wheels roll, ponds slosh until they lie level again, ropes and balloons lean, buckets spill, and glue holds the weight from another side. A tipped page is also slippery for loose things. Wind keeps its way in the room, as far as the ground lets it. The player runs and jumps on the page exactly as always (`src/core/tilt.js`).

A level gets it with `tilt: true`, or `tilt: { max: 12 }` for another limit in degrees, up to 45. The test area, `?playground`, has it with `optional: true`: it is off until a click on the sheet in the corner of the game turns it on.

The desk under the page never moves, and the page turns no faster than 30° per second, so that it doesn't make anyone dizzy. In browsers that are set to reduce motion the view stays level, and only the sheet in the corner shows the tilt.

## Dying

The player starts over after each death, while drawings and used ink stay. Any key press skips the rest of the animation.

- **Squashed:** something heavy falls on them, or presses them against a wall. They are flattened, and their ink splatters.
- **Rolled over:** something heavy and round rolls over them and flattens them bit by bit.
- **In water:** deeper than 35 cm, their lines dissolve and the ink bleeds out into the water.
- **Burned:** in a fire for more than about an eighth of a second, or a third on something drawn, so a quick jump over a burning line is fine. They burn up from the feet and leave ash.
- **Out of breath:** in helium for too long. They turn blue, drop to their knees and fade into bubbles.
- **Haunted:** a ghost, a spider or something worse touches them. They throw up their hands, their lines go pale, and a small ghost of them floats away.
- **Thorns and falling off the page:** they burst into flicks of ink. Thorns poke through anything drawn, also a loop around the player, so only feet above the tips are safe.

Nothing is marked as deadly. `src/deaths/crush.js` goes by real weight, speed and force: what falls has to weigh over 100 kg, what rolls over 140 kg, so crates and light drawings never kill. Neither does what the player stands on or runs inside of, nor their own push when they run into a narrow gap, as under a seesaw. A level gets a boulder with `boulders: [{ x, y, r, color }]`. In the test area, `?playground`, one lies at the top of the long hill, and erasing the post below it lets it go. How to add another death is at the top of `src/deaths/index.js`.

## Sound and music

The speaker in the toolbar has a volume for sounds, one for music, and mute, which is also on N. The browser remembers them. Browsers allow no sound before the first key or click.

Every sound and the music are placeholders that the game works out itself, in code, so there are no recordings and no licenses to credit. They are all in one list, `src/sound/sounds.js`. The top of that file tells how to put a recording in the place of any of them, and the top of `music.js` does the same for the music. A recording needs a `source` with its author and license.

- **Add a sound:** add an entry to that list, and play it from anywhere with `emit('sound', { name: 'sizzle', x, y })`, from `src/core/events.js`. A new drawing tool only needs an entry in `TOOL_SOUNDS`, and a new death an entry with its own name. Until then they sound like the pen, and like a plain death.
- **Knocks** follow the physics: the speed that something loses says how loud and bright a knock is, and its weight how loud and deep. Things in the level name what they are made of with `material` (see `src/core/level.js`).
- **Time:** what happens in the game slows down with its time, and is silent while that stands still. The pen, the toolbar and the music are in real time, and the music steps back while the player draws or plans.
- **Crowds:** the more knocks there are at once, the softer each one gets (`crowd.js`), and a limiter keeps the sum from distorting.
- **Replays** sound the same way. They have no physics, so knocks are found in the saved tracks.

## Scores

A run gets up to 1000 points for ink, less for every unit up to the level's `par`, and up to 500 for the share of its `time` that is left. The clock runs on real time, also while time slows down for drawing or stands still in plan mode. It starts with the first move, ink or plan, so looking at the level is free. Taking longer than the level's `time` only means no points for time. A good run without rushing should leave about two thirds of it. A level's `ink` is its supplies, and they are generous: about three times its `par`, so there is room to try things out. `par` is all the inks together, and a good run leaves about three quarters of it. A supply of `Infinity` never runs out, as in the test area. The points are worked out in `src/scores/rules.js`, and the grades are in `src/game/grade.js`.

## Good boy points and the catalog

Finishing pages earns good boy points, and the catalog (the open book in the bar, or the slip on the report) sells looks for them: ink colors, hats, faces, things to wear, trails and splats. There is no real money anywhere, and pens are not sold.

- **Earning:** a page pays 50 for the first finish and 1 for every 10 points of the best score on it. A better run pays the difference, and any finished run pays at least 3. Best runs from before there were points are paid too. The numbers are at the top of `src/catalog/wallet.js`.
- **Prices:** 120 things from 90 to 1,000 points, about 42,000 for everything. They are set for a game of about 225 pages, which pay 30,000 at a score of 850. A test checks that this many pages buy much of the catalog but not all of it, so look at the prices again when there are many more levels. Whoever bought something before a price went up keeps it for what they paid.
- **Only for looks:** nothing worn touches anything. The player's outline is black in every ink, trails and splats lie under the lines of the level, and a low roof presses a hat flat.
- **Saving:** everything is kept in the browser. After the first order the game asks the browser not to clear it. The last page of the catalog gives a copy as text, which also works in another browser. Bringing one back only ever adds things.
- **In replays:** a replay carries the look, so the top 100 shows what others wore. Older replays show the plain figure, and items a version doesn't know are left out. The score server ignores looks.
- **Adding an item:** list it in `src/looks/items.js` and draw it in the file for its slot. The catalog shows a slot's things in the order of the list, and starts another page after every six. The heads of the pages are at the top of `src/catalog/catalog.js`. Keep a blurb to one line. Never reuse or rename an id, because browsers and replays have them.

## Racing a ghost

"Race" under a replay, or the ghost beside a run in the top 100, puts that run on the page while you play: the player and all they drew, at 10% opacity. The ghost starts with your clock and starts over whenever you do. It keeps the pace that the run had on the clock, so it also goes on while you draw or plan. It touches nothing, makes no sound and isn't in your own replay. It stays until you press the × beside the clock or go to another level. Crates, erased walls and painted water of the other run are not shown.

Runs save their pace since December 22, 2026 (`pace` in `src/replay/format.js`). For older ones it is made up from the time they took in all, so they arrive on time, but may be early or late on the way.

## Code layout

- `src/main.js` starts the game and runs the list of systems.
- `src/core/` has the physics world (Rapier 2D), fixed-step loop, camera and level builder.
- `src/core/ground.js` is the level's ground, which correction fluid can cut. `terrain.js` works out the shapes, without physics or art.
- `src/ink/` has drawing: the pen, ink reserves, and turning lines into physical objects. `inks.js` lists every ink and brush, `parts.js` joins strokes into one drawing, and `bend.js` makes drawings bend and snap under a load. `glue.js` has the glue and what sticks to it. `cords.js` has the lines of the fine tip; `chain.js` works out how a limp line hangs, `band.js` how a tight one pushes back, `pulley.js` how one with a weight on it slides over corners, and `route.js` how it runs around the ground. `cut.js` works out what correction fluid leaves of a drawing.
- `src/art/` has the ink line style, notebook paper and palette.
- `src/visuals/` has what brings the page to life, such as levels that sketch themselves in. It only watches the game and never changes how it plays.
- `src/sound/` has the sounds and the music. Like `src/visuals/`, it only watches the game. `index.js` decides what is heard, and `engine.js` plays it.
- `src/game/toolbar.js` is the bar at the top of the page, and `src/ink/hud.js` puts the level's tools in it. The game fills `View.stage`, the room that the bar leaves. To lay the bar over the game instead, see the top of `toolbar.css`.
- `src/game/` runs the levels: loading, hazards, the exit, grades and saved best runs.
- `src/weather/` has water and wind. `pool.js` makes the waves, `air.js` the wind that flows around things, and `silhouette.js` works out which spaces in a drawing are sealed or can hold water. `weather.js` uses all three to push whatever moves, and to lift what is filled with helium. `paint.js` is the water that players paint, made of small drops that push each other apart, and `shell.js` keeps the drops out of drawings and the ground. The files that end in `Art.js` draw it.
- `src/replay/` records a run and plays it back without physics. `format.js` describes the saved format and has no dependencies, so a server can read it too.
- `src/race/` has the ghost to race against. `src/replay/pace.js` works out where it is at any time on the clock.
- `src/scores/` has the top 100 boards, and `server/` has the server that stores them.
- `src/fire/` has fire: how it spreads and what it looks like.
- `src/looks/` has what the player can wear, and how it is drawn. `worn.js` holds the look of whoever is on the page now.
- `src/catalog/` has the good boy points (`wallet.js`) and the catalog. It never touches the level or the score.
- `src/sea/` has ships, cannons, whales, giant squids and diving helmets.
- `src/deaths/` has every way to die: what it looks like, and when something heavy squashes the player.
- `src/levels/` has level descriptions, listed in play order in `index.js`. `playground.js` is a test area, opened with `?playground`. The list is in chapters, which the table of contents shows (`src/game/contents.js`). A level's number comes from its place in the list and its board hangs on its `id`, so levels can be moved. `shapes.js` has outlines that many levels need, such as a yard with walls on both sides. Add a number or an id to the address, such as `#2` or `#roll-out`, to open that level. A level lists its brushes in `brushes`, from `BRUSHES` in `src/ink/inks.js`. Those in the first chapter have only the pen, and every level has the pencil. Every later chapter adds one tool, or something like fire or tipping the page, in its first level, and a level never has something from a later chapter. A test checks that. A chapter with `mixed: true` adds nothing and mixes everything: "Everything at once", and the extra credit after it (`extraCredit.js`), which are big pages with several problems each. A chapter's `note` is a short line under its name in the contents. Crates float or sink by their `density` (30 kg per square metre unless a level says otherwise, and water is 38).
- A level's `hint` is one text, or a list of two: the second one takes over after a minute in the level, for whoever is stuck. Keep each under two lines of the toolbar. Name things by what the player sees, such as "the purple post".
- A big page can have `bookmarks: [{ x, y }]`, ribbons on a pole that stand on the ground at (x, y). A player who dies goes on from the last one they reached.
- A level can have `apples: [{ x, y, r }]` and a `basket: { x, y, w, h }`, with (x, y) the middle of the basket's floor. The exit is then locked until every apple lies in the basket, which the score server checks too (`src/core/goal.js`). `blocks: [{ x, y, w, h, density, color }]` are heavy boxes that can move. With `book: true`, `can: true` or `pips: [3, 5]` they are books, tin cans or dominoes, and with `burns: true` they catch fire. `angle` turns one, and `ice: true` lets anything on it slide away. With `bang: 1` it is a firecracker: a moment after it catches fire it goes off, throws what is loose around it, lights what burns and kills a player who is too close (`src/fire/blast.js`). With `rocket: true` as well it first flies the way its top points. `src/levels/toys.js` builds dominoes, cans, brick walls, heaps of gumballs, firecrackers and rockets.
- An apple with `gift: true` is a wrapped present (`src/core/gift.js`), which slides down gentle slopes. It can have `w` and `h` instead of `r`, a `color` and a `ribbon`. A block with `gift: true` only looks like one. For several baskets on a page list them in `baskets`: every present has to lie in one, and none may stay empty. With `to: 1` on a present only the second basket will do, and tags with dots show which one that is. `sack: true` makes a basket a red sack, and `hang: true` a dashed frame without walls, for apples that have to hang there or come to rest in it.
- A block with `sleigh: true` is a sleigh to ride in (`src/core/sleigh.js`): its runners slide on everything, and what stands or lies in it stays in. `flip: true` turns it to the left, and `steady: 3` keeps it from turning over when it flies.
- A ball with `kind: 'snow'` is a snowball (`src/core/snowball.js`). It grows as it rolls over the ground under the open sky, up to a radius of `most`, and gets heavier: one of 2.4 m across weighs 100 kg, which is about what a player can push on the flat. In a fire it melts, and puts the fire out unless it is tiny.
- A solid with `ice: true` is slippery for everything that slides, and the player gets going and stops slowly on it. Pieces that are cut out of it float. Snow never covers it, and snowballs don't grow on it. `src/levels/winter.js` has snowy ground, ice and icicles to cut down.
- `windows: [{ x, y, w, h, dark }]` are only drawn, on houses, and `rooms: [{ x, y, w, h }]` is lit wallpaper behind a house that is cut open.
- `drafts: [{ x, y, w, h, speed, fire, over }]` is the warm air that rises through a chimney from the fire of that number in `fires`, and stops when that is put out (`src/weather/drafts.js`). With a speed of 24, a present hovers over it, and what is wide and light rides up on it.
- For the holidays, `candy: true` on a block gives it the stripes of a candy cane and `ginger: true` makes it gingerbread, and apples and boulders with `bauble: true` are glass ornaments in any `color`. `trees: [{ x, y, h }]` are big Christmas trees behind everything, and `roots` is how far the trunk goes on below (x, y). Their lights go on when the exit is open. The drawings are in `src/art/festive.js` and `src/core/fir.js`.
- The way on can open from somewhere else on the page (`src/core/locks.js`). `gates: [{ x, y, w, h, lock }]` stand with the middle of their foot at (x, y) and sink into the ground, which has to be about as thick as they are high. `lock` is `'red'`, `'blue'` or `'green'`. `keys: [{ x, y, lock }]` are picked up by touching them, kept after a death, and open every gate of their color that the player comes near. `scales: [{ x, y, w, needs, lock, wire }]` open the gates of their color for as long as `needs` kilograms rest on them, all of them together if there are several of one color. The player weighs 60. `wire` is a dotted line to the gate: `[[x, y], ...]`. A gate never closes on something that stands in it. Leave no way for a rock, crate or apple to get stuck against a wall: let the ground rise there, or leave a step to get behind it.
- Machines run on their own, or are switched on by a lock (`src/core/belt.js`, `src/core/train.js`). `belts: [{ x, y, w, speed, angle, lock }]` are conveyor belts, with (x, y) the middle of the top side. They carry boxes, drawings and the player to the right with `speed` metres per second, or to the left if it is negative, and up a slope with an `angle` of up to about 0.4 radians. Round things roll on the spot instead. With a `lock` a belt runs while the scales of that color are down, and with `stops: true` as well it stands still then. Nobody can walk against one that is faster than 7, but they can hop, so put a low ceiling over it. `trains: [{ x, y, wagons, speed, lock, to }]` are toy trains, with (x, y) the rail under the middle of the engine. A key of their color winds them up for good, and a scale lets them run while it is down. They stop when the engine is at `to`. The open wagons behind the engine carry presents and the player. With `free: true` a train has no motor or brakes, for a page that tips, and `engine: false` leaves only the wagons. `rails: [{ x, y, w }]` are only to look at.
- There are toys, too, which the playground has all of: `balls: [{ x, y, r, kind }]`, where the kind is `rubber`, `beach`, `bowling` or `gumball`, which is light and slippery so that many of them pour (`color` gives any of them another colour); `swings: [{ x, y, length, angle }]`, hanging from a nail at (x, y), with `seat: 2.4` for a plank to stand on or `r: 0.9` for a wrecking ball; and `pinwheels: [{ x, y, r }]`, which wind and falling things turn. A ball's `density` makes it lighter or heavier than its kind.
- `wheels: [{ x, y, r, seats }]` are Ferris wheels without a motor, with the axle at (x, y) (`src/core/ferris.js`). The gondolas hang from the rim and carry the player, drawings and boxes, and the heaviest side goes down. The lowest gondola needs 1.9 m under the rim.
- `friction` on a block makes it slip more (0.08) or less than wood. Stacks of light, slippery blocks burst when something runs into them, where others would jam.

### Other ways to fall

- `gravity: 0.35` makes everything weigh that share of what it does on Earth. Jumps go as much higher, and everything else works as always.
- `planets: [{ x, y, r, pull }]` are worlds that things fall toward from every side, always the nearest one, and the player walks all the way around them (`src/core/gravity.js`). Each needs a round solid as well, which `world()` in `src/levels/space/kit.js` makes along with it. A long line can rest on two worlds, because every part of it falls to its own.
- `zones: [{ x, y, w, h, way, pull }]` are rooms in which things fall `'up'`, `'down'`, `'left'` or `'right'`. (x, y) is the lower left corner.
- Pages with planets or zones have no ropes, glue, helium, water or tipping, which all go by one direction. The exit, bookmarks, gates, scales and fires stand upright, so on a planet they belong at its top.
- `meteors: [{ x, y, r, vx, vy, every, after }]` are rocks that keep falling on the same path (`src/core/meteor.js`). They start at (x, y), which should be out of sight, `after` seconds into the run and then `every` so many. Whatever one hits, it goes off there like a firecracker.
- `holes: [{ x, y, r, pull, reach }]` are black holes (`src/core/blackHole.js`): everything loose within `reach` is drawn in, the player too, and nothing comes out again.
- `ships: [{ x, y, climb, top }]` are rocket ships to ride in, with (x, y) the middle of the foot (`src/core/ship.js`). Something burning at its foot lights the engine, so the page needs a fire and something for a fuse. It climbs until its foot is at `top`, and drifts to the side on which its rider stands. The door is on the left, or with `flip: true` on the right.

### Eggs, rabbit holes and dye

These come from Easter egg hunt (`src/core/easter/`), and every page can have them.

- `eggs: [{ x, y, color }]` are hidden, and the exit stays locked until the player has touched each. With `inside: 0` one is in the first of the level's `boulders`, which has `egg: true`, and comes out when that cracks. `x` and `y` then say where it floats to.
- `egg: true` makes an egg of one of the `apples` or `boulders`. Boulders are giant ones, which crack when they fall about 1.6 m or something heavy hits them. Apples with `fragile: true` break in a fall of 1.2 m or on thorns, and a fresh one lies in the nest. `crack` is the blow that one can stand, in metres per second.
- `vats: [{ x, y, w, h, dye }]` dye the eggs that roll through them `'red'`, `'yellow'` or `'blue'`, and dyes mix. `'water'` washes them. A basket with a `dye` takes only eggs of that color and throws others back out.
- `burrows: [{ a, b, color }]` are pairs of rabbit holes at `{ x, y }`, the middle of the rim. Whatever falls into one comes out of the other just as fast. `way: 1` throws it a little to the right, and `down: true` is a hole in a ceiling. The ground needs a pit there, see `pit()` in `src/levels/easter/garden.js`.
- `flowers: [{ x, y, h, needs }]` grow to a height of `h` when `needs` units of painted water reach their roots, and lift what stands on them.
- `rabbits: [{ path }]` run ahead of the player along `[[x, y], ...]` and show the way.
- `choco: true` on one of the `blocks` makes chocolate of it, which melts over a fire and smothers that. With `bunny: true` it is a hollow bunny.

### Out at sea

The pieces of the Ocean adventure chapter are in `src/sea/`, and any level can use them. `src/levels/ocean/shore.js` has a coast, planks, loaded cannons and jewels for them.

- A block with `ship: true` is a wooden ship to stand in: `{ x, y, w, h, flip, steady, mast, flag }`, with (x, y) the middle of the box around its hull. It floats, and a box that the player draws on deck is its sail. `mast` is how high a mast is drawn on it, and `flag` a color or `'pirate'`. A block with `mast: true` is a loose mast on a heavy foot, to be shot down.
- `cannons: [{ x, y, angle, power, bore, long }]` shoot whatever lies in them, the player too, a moment after something burning touches the fuse at the back. (x, y) is the middle of the bottom of the bore, and `power` is in metres per second. The player flies 1.4 times as fast. With `loads: true` it is open on top at the back, for balls that roll in. With `hidden: true` there is no barrel, and `fuse: { x, y }` says where it catches fire, such as in the belly of a whale.
- `whales: [{ x, y, w, deep, up, down, phase, spout, flip }]` come up for air for `up` seconds and dive for `down`. (x, y) is the middle of the back when it is up. Before it dives it throws whatever is over its blowhole up at `spout` metres per second.
- `squids: [{ x, y, r, arms, hits, flip }]` are giant ones. Each hit of something heavy and fast on the head sinks some of its `arms: [{ x, y, h, slams, every, phase }]`, and after `hits` of them all of it. An arm with `slams: 1` or `-1` comes down to the right or left every so often, and squashes who is under it.
- `helmets: [{ x, y }]` are diving helmets. Whoever takes one can walk and swim under water for the rest of the level.
- An apple with `treasure: 'gem'` is a cut jewel, and a basket with `chest: true` is a treasure chest with a lid. Balls can be of the kind `coin` or `cannonball`.
- `full: true` on `water` also fills the rooms under it, as in a wreck. Usually they are dry until water runs in.

The theme `ocean` has settings for what is in the background, such as `palms`, `boats`, `gulls`, the `hold` of a ship and the `belly` of a whale. They are at the top of `src/art/themes/ocean.js`. Fish and seaweed find their own place in the water.

### Turkeys, popcorn and things to ride

These come from Thanksgiving feast (`src/core/turkey.js`, `corn.js` and `ride.js`), and every page can have them. Except for corn they are `blocks`, and a turkey can also be one of the `apples`, to be herded into a `basket`.

- `turkey: true` is a live turkey of 45 kg, which needs `r: 0.65`, or `w: 1.24, h: 1.3` as a block, and stands 0.66 m over its ground. It runs from the player, hops up steps of 0.85 m and stops at thorns and at edges deeper than 1.15 m. Whoever stands on its back rides it, also through thorns, until it turns around at a wall. If its rider dies it is back at its place, or at x = `also`, if that is nearer to where they start again.
- `kind: 'corn'` among the `balls` is a kernel, best with `r: 0.27`. Up to 3.6 m over a burning fire, also through the bottom of a pot, or right beside anything that burns, it pops, and is more than twice as large from then on. It sets off its neighbours, and a heap of it can be walked on. `fires` with `out: true` make cold stoves, which a rope can light.
- `leaf: true` with `w` is an autumn leaf that hangs still until the player stands on it. Then it sinks slowly, and glides to the lower side of a page that is tipped.
- `parade: 'turkey'`, `'pumpkin'` or `'pie'`, with `w`, `h`, `speed` and `to`, is a balloon that flies off once the player stands on it. `tie: [x, y]` is where its rope is made fast, and with a `lock` it waits for the key or the scales of that colour.

`src/levels/thanksgiving/look.js` has helpers for pots, stoves, lids and the horn of plenty.

### Haunted pages

These come from Halloween horror (`src/levels/halloween/`), and every page can have them.

- `spooks: [{ kind, x, y }]` are ghosts, bats, spiders and monsters (`src/core/spooks.js`). They fly through everything, and touching one is deadly. What else one has says how it behaves: with a `path` of `[[x, y], ...]` it goes back and forth on it at some `speed`, `shy: true` comes closer only while the player looks the other way, and `hunts: true` always does. With `path` and `from` it is a monster that waits until the player is past that x, and then follows them along the path and eats what is drawn there. `room: [left, bottom, right, top]` keeps a hunter in a part of the page. None of them comes near a flame, except a monster or one that is `bold`.
- `lamp: 'pumpkin'` or `'candle'` on one of the `fires` makes a lantern of it. It lights what touches it, but doesn't hurt the player. With `out: true` something burning has to light it, and with a `lock` it opens the gates of that color while it burns.
- `smash: 6.5` on a ball, block, crate, boulder or apple makes it burst when it is hit that hard, in metres per second, or falls that fast. With a `lock` the gates of that color open once it has burst. Balls of the kind `pumpkin` are made for that, see `pumpkin()` in `src/levels/halloween/parts.js`.
- `theme: { name: 'halloween', dark: 0.9 }` makes a page dark, and only what burns gives light. The other settings of the theme (moon, mist, graves, trees, webs, eyes and more) are at the top of `src/art/themes/halloween.js`.

### Holiday pages

A level with `holiday: {}` is dressed for winter, which is only for looks and never changes its board. Snow lies on all ground that has nothing above it, in the place of grass, so not indoors or in caves, and correction fluid takes it away with the ground. The exit has a wreath, and the doodles in the background are snowmen, presents and candy canes. These say more:

- `snow: 0.5` is how hard it snows, from 0 to 1.
- `indoors: true` is for a page inside a house: no snow falls or lies anywhere, and nothing grows on the floor.
- `lights: [[[x, y], [x, y], ...], ...]` are strings of coloured lights in the background, each hung between its nails.
- `snowmen: [{ x, y, h }]` are snowmen in the background that stand on the ground at (x, y). `way: -1` turns one to the left, and `scarf` is a color.
- `night: true`, or how dark from 0 to 1, paints an evening sky with stars, and `moon: { x, y, r }` hangs a moon in it.

`SNOW`, `ICE` and `PINE` in `src/art/palette.js` are colors for the ground, ice and trees. The art is in `src/art/holiday.js` and `src/core/snowCover.js`.

### Themes

A level with `theme: { name: 'halloween' }` is dressed for something else than winter, which is only for looks as well. The themes are in `src/art/themes/`, one file each, and `index.js` there says what a theme can change: the colours of the sky and of water, what grows on the ground, the exit, the doodles, everything behind and in front of the game, and the music. A level can change some of it with `theme: { name, sky: { amount: 0.4 }, water: 0x7a5230, bare: true }`, and a theme can have settings of its own. `costume: 'pumpkin'` on a crate, block, ball, boulder or apple dresses it as one of the theme's `costumes`. The themed chapters are listed in `src/levels/themed.js`.

## Top 100 boards

Each level has a board of the runs with the best scores, and every run on it can be watched. The boards need a server, because GitHub Pages can't store anything. It is a Cloudflare Worker with a D1 database, in `server/`. The game's side is in `src/scores/`, and `src/scores/rules.js` has the rules they share.

- **Try it on your own computer:** run `npm run scores` in one terminal and `VITE_SCORES_URL=http://localhost:8787 npm run dev` in another. Without that address the game has no boards.
- **Publish it:** add the repository secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. The token needs edit access to Workers Scripts and D1. After that, every push to `main` also updates the server, and the first one creates the database.
- **Scores:** the server works out the ink and time used from the replay, not from a number the browser sends, and refuses replays that can't be real. It can't replay the physics, so a careful fake can still get in. Runs with more than about 4 minutes of activity are too big to post.
- **Take someone off the boards:** in the Cloudflare dashboard, open the `ink-inc-scores` D1 database, then its console, and run `UPDATE players SET hidden = 1 WHERE name = 'Their name'`. Names aren't unique, so look with `SELECT * FROM players` first. Set it back to 0 to undo.
- **Changing a level:** moving anything in it, or changing what brushes cost, starts an empty board. Changing its `ink`, `par` or `time` keeps the board, and every run on it is scored again. Old runs stay in the database.

## Deployment

Every push to `main` is built and published to https://vonduzenstudios-create.github.io/ink-inc/ by GitHub Actions. Pull requests are built but not published.
