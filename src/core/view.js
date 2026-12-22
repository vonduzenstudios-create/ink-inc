import * as THREE from 'three';
import { PAPER } from '../art/palette.js';

const VIEW_HEIGHT = 13; // metres visible from top to bottom
const MIN_VIEW_WIDTH = 16; // narrow windows zoom out to keep at least this much

/** Renderer, scene and a flat camera that follows a point. */
export class View {
  /** Draws something over the finished frame, such as a turning page. */
  overlay = null;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
    document.body.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PAPER);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.camera.position.z = 50;

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const { innerWidth: w, innerHeight: h } = window;
    this.height = Math.max(VIEW_HEIGHT, (MIN_VIEW_WIDTH * h) / w);
    this.width = (this.height * w) / h;
    Object.assign(this.camera, {
      left: -this.width / 2,
      right: this.width / 2,
      top: this.height / 2,
      bottom: -this.height / 2,
    });
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
  }

  /** Ease the camera toward a point, without showing past the level's bounds. */
  follow(target, bounds, realDt) {
    const goal = this.#clamp(target, bounds);
    const k = 1 - Math.exp(-realDt * 5);
    this.camera.position.x += (goal.x - this.camera.position.x) * k;
    this.camera.position.y += (goal.y - this.camera.position.y) * k;
  }

  /** Jump straight to a point. */
  snap(target, bounds) {
    const goal = this.#clamp(target, bounds);
    this.camera.position.x = goal.x;
    this.camera.position.y = goal.y;
  }

  /** Window pixels to world metres. */
  screenToWorld(clientX, clientY) {
    return {
      x: this.camera.position.x + (clientX / window.innerWidth - 0.5) * this.width,
      y: this.camera.position.y - (clientY / window.innerHeight - 0.5) * this.height,
    };
  }

  /** World metres to window pixels. */
  worldToScreen(x, y) {
    return {
      x: ((x - this.camera.position.x) / this.width + 0.5) * window.innerWidth,
      y: (0.5 - (y - this.camera.position.y) / this.height) * window.innerHeight,
    };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
    this.overlay?.();
  }

  #clamp({ x, y }, b) {
    return {
      x: clampToRange(x, b.left + this.width / 2, b.right - this.width / 2),
      y: clampToRange(y, b.bottom + this.height / 2, b.top - this.height / 2),
    };
  }
}

function clampToRange(v, min, max) {
  return min > max ? (min + max) / 2 : Math.min(Math.max(v, min), max);
}
