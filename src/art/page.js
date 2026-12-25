import * as THREE from 'three';
import { CLOUD, PAPER } from './palette.js';

export const MAX_IMPACTS = 8;

/** Settings shared by everything drawn on the page. Materials hold references to these. */
export const page = {
  time: { value: 0 },
  /** 0 is full colour, 1 is pencil gray. */
  drain: { value: 0 },
  /** Colours that are washed over the paper, from the bottom of the page to the top, and stars in them if it is starry. */
  sky: {
    amount: { value: 0 }, low: { value: new THREE.Color() }, high: { value: new THREE.Color() }, stars: { value: new THREE.Color() }, starry: { value: 0 },
  },
  /** The colour of water: of its lines, the same as a plain screen colour for washes, and whether it is another than usual. */
  water: { line: { value: new THREE.Color(CLOUD) }, screen: { value: new THREE.Vector3() }, dyed: { value: 0 } },
  /** Which way things fall. It turns when the page is tipped (see core/tilt.js). */
  down: { value: new THREE.Vector2(0, -1) },
  /** Left edge of the page, and the top, in world metres. */
  corner: { value: new THREE.Vector2(-1e4, 0) },
  /** Stains on this page: x, y, radius. */
  rings: { value: [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)] },
  /** Rubbed-out patches: x, y, half length, angle. */
  smudges: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) },
  /** Recent knocks that make the colour spread: x, y, strength now. */
  impacts: { value: Array.from({ length: MAX_IMPACTS }, () => new THREE.Vector3()) },
};

/** Give all water another colour, or with null its own again. */
export function dyeWater(color) {
  const { line, screen, dyed } = page.water;
  const hex = color ?? CLOUD;
  line.value.set(hex);
  screen.value.set((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
  dyed.value = color === null ? 0 : 1;
}
dyeWater(null);

/** A colour as it is written in a shader. */
export const rgb = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(5)).join(', ')})`;
};

export const NOISE_GLSL = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y);
  }
  float cloudy(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.3 + 7.1) * 0.3 + noise(p * 5.1 + 3.7) * 0.15;
  }`;

/** Turns a colour toward the gray a pencil would give it. Needs the drain uniform. */
export const DRAIN_GLSL = /* glsl */ `
  uniform float drain;
  vec3 drained(vec3 c) {
    float light = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return mix(c, vec3(mix(0.1, 0.93, pow(light, 0.8))), drain);
  }`;

/** Make one of three.js's own materials turn gray along with the page. */
export function drainWithPage(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.drain = page.drain;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${DRAIN_GLSL}`)
      .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = drained(gl_FragColor.rgb);\n#include <colorspace_fragment>');
  };
  return material;
}

/** paperAt(world position): the notebook page itself, in linear colour. */
export const PAPER_GLSL = /* glsl */ `
  uniform vec2 corner;
  uniform vec3 rings[2];
  uniform vec4 smudges[3];

  // w is the size of a pixel, passed in because it can't be measured across a repeat.
  float ruled(float at, float width, float w) {
    return 1.0 - smoothstep(width, width + w * 1.5, abs(at));
  }

  vec3 paperAt(vec2 p) {
    vec3 c = ${rgb(PAPER)};
    c *= 0.975 + 0.025 * noise(p * vec2(21.0, 34.0));
    c *= 0.985 + 0.015 * cloudy(p * 0.35);

    // Ruled lines, printed a little unevenly.
    float row = (fract((corner.y - p.y) / 0.95) - 0.5) * 0.95;
    c = mix(c, ${rgb(CLOUD)}, ruled(row, 0.012, fwidth(p.y)) * (0.3 + 0.12 * noise(p * 1.7)));
    c = mix(c, ${rgb(0xe8707a)}, ruled(p.x - corner.x - 2.1, 0.018, fwidth(p.x)) * 0.55);

    for (int i = 0; i < 3; i++) {
      vec4 s = smudges[i];
      if (s.z <= 0.0) continue;
      vec2 d = p - s.xy;
      d = vec2(d.x * cos(s.w) + d.y * sin(s.w), d.y * cos(s.w) - d.x * sin(s.w));
      float inside = 1.0 - smoothstep(0.5, 1.0, length(d / vec2(s.z, s.z * 0.35)) + 0.35 * (noise(d * 2.0) - 0.5));
      float streaks = noise(vec2(d.x * 1.3, d.y * 13.0));
      c = mix(c, vec3(0.42, 0.42, 0.45), inside * (0.05 + 0.13 * streaks));
    }

    // Coffee rings, kept faint and thin so they don't look like a hazard.
    for (int i = 0; i < 2; i++) {
      vec3 r = rings[i];
      if (r.z <= 0.0) continue;
      vec2 d = p - r.xy;
      float far = length(d) + 0.05 * (noise(p * 2.0) - 0.5);
      float turn = noise(normalize(d + 1e-4) * 2.2 + float(i) * 9.0);
      float edge = 1.0 - smoothstep(0.0, 0.05 + 0.09 * turn, abs(far - r.z));
      c *= mix(vec3(1.0), ${rgb(0xc79a63)}, edge * smoothstep(0.15, 0.7, turn) * 0.3);
    }

    // Holes punched down the left side, with the desk showing through.
    float hole = (fract((corner.y - 4.6 - p.y) / 6.0 + 0.5) - 0.5) * 6.0;
    float away = length(vec2(p.x - corner.x - 1.0, hole));
    float aa = fwidth(p.x) * 1.5;
    vec3 desk = mix(${rgb(0x4d4139)}, ${rgb(0x8d7867)}, smoothstep(0.1, -0.45, -hole * 0.9 - 0.12));
    c *= 1.0 - 0.1 * (1.0 - smoothstep(0.38, 0.5, away));
    return mix(desk, c, smoothstep(0.38 - aa, 0.38, away));
  }`;

const paperUniforms = () => ({
  drain: page.drain, corner: page.corner, rings: page.rings, smudges: page.smudges,
});

/** The sheet behind everything. It covers the view and is drawn in world positions, so it scrolls. */
export function createPaper() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { ...paperUniforms(), sky: page.sky.amount, skyLow: page.sky.low, skyHigh: page.sky.high, stars: page.sky.stars, starry: page.sky.starry, time: page.time },
      vertexShader: /* glsl */ `
        varying vec2 world;
        void main() {
          vec4 p = inverse(viewMatrix) * inverse(projectionMatrix) * vec4(position.xy, 0.0, 1.0);
          world = p.xy;
          gl_Position = vec4(position.xy, 0.9999, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 world;
        ${NOISE_GLSL}
        ${DRAIN_GLSL}
        uniform float sky;
        uniform vec3 skyLow;
        uniform vec3 skyHigh;
        uniform vec3 stars;
        uniform float starry;
        uniform float time;
        ${PAPER_GLSL}

        // A sky in watercolour, with stars that twinkle.
        vec3 skyAt(vec2 p, vec3 c) {
          float high = smoothstep(-16.0, -1.0, p.y - corner.y);
          float wash = sky * (0.55 + 0.45 * high) * (0.86 + 0.28 * cloudy(p * 0.22 + 3.0));
          c *= mix(vec3(1.0), mix(skyLow, skyHigh, high), min(1.0, wash));
          if (starry == 0.0) return c;
          vec2 cell = floor(p / 1.7);
          vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 9.1))) * 1.7;
          float lit = step(0.5, hash(cell + 4.7)) * (0.65 + 0.35 * sin(time * 1.6 + hash(cell + 2.3) * 40.0));
          vec2 d = abs(p - at) / (0.09 + 0.1 * hash(cell + 6.5));
          float star = 1.0 - smoothstep(0.75, 1.0, sqrt(d.x) + sqrt(d.y));
          return mix(c, stars, star * lit * sky);
        }
        void main() {
          vec3 c = paperAt(world);
          if (sky > 0.0) c = skyAt(world, c);
          gl_FragColor = vec4(drained(c), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/**
 * Paper inside a shape, with colour soaking inward from its edge like a marker.
 * soak runs from 0 (blank) to 1. Moving things use plain paper, since the page's
 * printed lines would slide through them.
 */
export function soakedPaper(points, color, { movable = false } = {}) {
  const { texture, origin, size, addEdges, reset } = distanceTexture(points);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...paperUniforms(),
      impacts: page.impacts,
      color: { value: new THREE.Color(color) },
      soak: { value: 1 },
      distances: { value: texture },
      origin: { value: origin },
      size: { value: size },
      seed: { value: Math.random() * 50 },
    },
    vertexShader: /* glsl */ `
      varying vec2 local;
      varying vec2 world;
      void main() {
        local = position.xy;
        vec4 p = modelMatrix * vec4(position, 1.0);
        world = p.xy;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 local;
      varying vec2 world;
      uniform vec3 color;
      uniform float soak;
      uniform float seed;
      uniform sampler2D distances;
      uniform vec2 origin;
      uniform vec2 size;
      uniform vec3 impacts[${MAX_IMPACTS}];
      ${NOISE_GLSL}
      ${DRAIN_GLSL}
      ${PAPER_GLSL}
      void main() {
        vec3 c = ${movable ? rgb(0xfffefa) : 'paperAt(world)'};
        float depth = texture2D(distances, (local - origin) / size).r * ${FAR.toFixed(1)};
        float spread = 0.0;
        for (int i = 0; i < ${MAX_IMPACTS}; i++) {
          vec2 d = world - impacts[i].xy;
          spread += impacts[i].z * exp(-dot(d, d) / 0.9);
        }
        float fibres = cloudy(local * 2.6 + seed) + 0.25 * noise(local * 14.0 + seed);
        float reach = soak * (0.2 + 0.62 * fibres) + min(spread, 1.4) * soak * (0.25 + fibres);
        // Ink pools where it stops, so the far edge of a marker stain is a touch darker.
        float inside = 1.0 - smoothstep(reach - 0.16, reach, depth);
        float rim = inside * smoothstep(reach - 0.3, reach - 0.12, depth);
        float amount = inside * (0.36 + 0.1 * noise(local * vec2(3.0, 9.0) + seed)) + rim * 0.14 + 0.07 * soak;
        c *= mix(vec3(1.0), color * 1.08, amount);
        gl_FragColor = vec4(drained(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener('dispose', () => texture.dispose());
  // When part of the shape is cut away, colour soaks in from the new edges too.
  material.userData.soakFrom = addEdges;
  material.userData.soakAsDrawn = reset;
  return material;
}

const FAR = 3; // metres; colour never soaks deeper than this

/** How far each spot inside a polygon is from its edge, baked into a small texture. */
function distanceTexture(points) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const pad = 0.2;
  const origin = new THREE.Vector2(Math.min(...xs) - pad, Math.min(...ys) - pad);
  const size = new THREE.Vector2(Math.max(...xs) + pad, Math.max(...ys) + pad).sub(origin);
  const texels = (length) => Math.min(512, Math.max(24, Math.ceil(length / 0.1)));
  const w = texels(size.x);
  const h = texels(size.y);
  const data = new Uint8Array(w * h).fill(255);
  measure(data, points, { w, h, origin, size });
  const texture = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  let first = null; // the distances to the shape's own edge, kept once others are added
  return {
    texture,
    origin,
    size,
    /** @param asDrawn whether the edge is there from the start, such as that of a hole in the shape */
    addEdges(ring, { asDrawn = false } = {}) {
      if (!asDrawn) first ??= data.slice();
      measure(data, ring, { w, h, origin, size });
      texture.needsUpdate = true;
    },
    reset() {
      if (first) data.set(first);
      texture.needsUpdate = true;
    },
  };
}

/** Lower the distances in a grid wherever a closed outline is nearer than what they say. */
function measure(data, points, { w, h, origin, size }) {
  const range = (values, from, length, n) => [
    Math.max(0, Math.floor(((Math.min(...values) - FAR - from) / length) * n)),
    Math.min(n, Math.ceil(((Math.max(...values) + FAR - from) / length) * n)),
  ];
  const [left, right] = range(points.map((p) => p.x), origin.x, size.x, w);
  const [bottom, top] = range(points.map((p) => p.y), origin.y, size.y, h);
  for (let row = bottom; row < top; row++) {
    const y = origin.y + ((row + 0.5) / h) * size.y;
    for (let col = left; col < right; col++) {
      const x = origin.x + ((col + 0.5) / w) * size.x;
      let best = FAR * FAR;
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1)));
        const dx = x - a.x - ex * t;
        const dy = y - a.y - ey * t;
        best = Math.min(best, dx * dx + dy * dy);
      }
      data[row * w + col] = Math.min(data[row * w + col], (Math.sqrt(best) / FAR) * 255);
    }
  }
}
