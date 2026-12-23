import * as THREE from 'three';

/**
 * How a scene ends in a level without a break. The scene ends on a figure on a blank page. The level
 * waits behind it with the same figure in the same place, on a page that is still blank, and then
 * draws itself in while the view moves back.
 *
 * Both functions take the place of the figure in the scene's last picture: `high`, how many of its
 * metres fit in the window from top to bottom, and `x` and `y`, how far its feet are from the middle.
 */

/** Put the view of the game where its player has that place in the window. */
export function lookFrom({ view, player }, { high, x, y }) {
  const { top, height } = view.stage.getBoundingClientRect();
  const metre = high / (top + height); // for one pixel
  const feet = player.feet;
  // The toolbar pushes the middle of the game down.
  view.look({ x: feet.x - x, y: feet.y - y - (top / 2) * metre, zoom: (height * metre) / view.usualHeight });
  return top * metre;
}

/** A picture of what the game will show then, in the whole window: there is more of the page where the toolbar will be. */
export function pictureFrom(game, place) {
  const { view, player } = game;
  const { renderer, scene } = view;
  const { classList } = document.body;
  classList.remove('in-theater'); // only to measure
  view.resize();
  const above = lookFrom(game, place);
  const camera = view.camera.clone();
  camera.top += above;
  camera.updateProjectionMatrix();
  classList.add('in-theater');
  view.resize();
  player.render(1);
  renderer.render(scene, camera);
  return grab(renderer);
}

/** What was just drawn, as a texture. */
export function grab(renderer) {
  const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
  const texture = new THREE.FramebufferTexture(x, y);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  renderer.copyFramebufferToTexture(texture);
  return texture;
}
