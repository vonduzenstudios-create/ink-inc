import * as THREE from 'three';

const DEPTH = 1.95; // over the level, but behind the player and their own ink

/**
 * Shows a scene of its own faintly on the page. It is drawn aside in full first and then laid over the
 * page as one picture, so ink on top of ink never gets any darker than a single line.
 */
export class Faint {
  scene = new THREE.Scene();
  #target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType, stencilBuffer: true });
  #size = new THREE.Vector2();

  /** @param parent the scene of the page */
  constructor(parent, opacity) {
    const material = new THREE.ShaderMaterial({
      uniforms: { picture: { value: this.#target.texture }, opacity: { value: opacity } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 place;
        void main() {
          place = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D picture;
        uniform float opacity;
        varying vec2 place;
        void main() {
          vec4 c = texture2D(picture, place);
          if (c.a <= 0.0) discard;
          // Where an edge covers part of a pixel, its colour was mixed with nothing.
          gl_FragColor = vec4(c.rgb / c.a, c.a * opacity);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    this.mesh.frustumCulled = false;
    this.mesh.position.z = DEPTH;
    this.mesh.onBeforeRender = (renderer, _, camera) => this.#draw(renderer, camera);
    parent.add(this.mesh);
  }

  /** Cover exactly what the camera sees. */
  cover({ camera, width, height }) {
    this.mesh.position.x = camera.position.x;
    this.mesh.position.y = camera.position.y;
    // The camera turns, and sees a little more, while the page is tipped.
    this.mesh.rotation.z = camera.rotation.z;
    this.mesh.scale.set(width / camera.zoom, height / camera.zoom, 1);
  }

  #draw(renderer, camera) {
    const { x, y } = renderer.getDrawingBufferSize(this.#size);
    this.#target.setSize(x, y);
    const [page, alpha] = [renderer.getRenderTarget(), renderer.getClearAlpha()];
    renderer.setRenderTarget(this.#target);
    renderer.setClearAlpha(0);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setClearAlpha(alpha);
    renderer.setRenderTarget(page);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.#target.dispose();
  }
}
