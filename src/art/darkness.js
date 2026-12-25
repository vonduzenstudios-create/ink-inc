import * as THREE from 'three';
import { page } from './page.js';
import { viewPlane } from './viewPlane.js';

const MOST = 24; // lights at once
const MERGE = 1.1; // metres; flames that are closer together than this are one light
const HEARTH = 5.2; // metres that a fire on the ground lights up
const FLAME = 3; // the same for something that burns
const DEPTH = 5.5; // over the page, but under flames and ghosts

/** Everything that gives light, as [{ x, y, r }], from the fires on the ground and all flames. Those of fires on the ground come first. */
export function lightsOf({ hearths = [], flames = [] } = {}) {
  const lights = hearths.filter(({ out }) => !out).map(({ x, y, w }) => ({ x, y: y + 0.5, r: HEARTH + w * 0.6 }));
  for (const { x, y } of flames) {
    if (!lights.some((light) => Math.abs(light.x - x) < MERGE && Math.abs(light.y - y) < MERGE)) lights.push({ x, y, r: FLAME });
  }
  return lights;
}

/**
 * Darkness over the whole page, with holes where there is light: around the player, around what burns and at the places in `lamps`.
 * @param amount how dark it is, from 0 to 1
 * @param own metres that the player sees around them
 * @param lamps lights that are always on, as [{ x, y, r }]
 */
export function darkness({ amount, own = 4.2, lamps = [] }) {
  const spots = { value: Array.from({ length: MOST }, () => new THREE.Vector3(0, 0, 0)) };
  const player = { value: new THREE.Vector3(0, 0, own) };
  const mesh = viewPlane({
    z: DEPTH,
    uniforms: { spots, player, amount: { value: amount } },
    head: `uniform vec3 spots[${MOST}]; uniform vec3 player; uniform float amount;`,
    body: /* glsl */ `
      float lit = 1.0 - smoothstep(0.25, 1.0, length(world - player.xy) / player.z);
      float warm = 0.0;
      for (int i = 0; i < ${MOST}; i++) {
        vec3 s = spots[i];
        if (s.z <= 0.0) break;
        float flicker = 1.0 + 0.035 * sin(time * 9.0 + float(i) * 4.0) + 0.025 * sin(time * 23.0 + float(i) * 7.0);
        float near = 1.0 - smoothstep(0.2, 1.0, length(world - s.xy) / (s.z * flicker));
        warm = max(warm, near);
      }
      // The edge of the light is hatched, as if someone had shaded the page with a pencil.
      float edge = max(lit, warm);
      float hatch = 0.12 * (noise(vec2((world.x + world.y) * 6.0, (world.x - world.y) * 0.7)) - 0.5);
      float shade = 1.0 - smoothstep(0.0, 1.0, edge + hatch * (1.0 - edge));
      vec3 night = vec3(0.022, 0.016, 0.07) * (0.8 + 0.4 * cloudy(world * 0.3));
      // While someone draws or plans, they can see a little more of the page.
      color = vec4(mix(night, vec3(1.0, 0.45, 0.08), 0.35 * warm * (1.0 - drain)), max(shade * amount * (1.0 - 0.28 * drain), 0.1 * warm));`,
  });
  mesh.renderOrder = 30; // over water
  return {
    mesh,
    render(at, lights) {
      player.value.set(at.x, at.y + 0.2, own);
      const all = [...lamps, ...lights];
      if (all.length > MOST) all.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
      spots.value.forEach((spot, i) => (all[i] ? spot.set(all[i].x, all[i].y, all[i].r) : spot.set(0, 0, 0)));
    },
  };
}
