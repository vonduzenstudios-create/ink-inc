import { Puffs } from '../player/puffs.js';

/** The player bursts into flicks of ink, such as on thorns. */
export class Burst {
  constructor({ root, feet }) {
    this.root = root;
    this.puffs = new Puffs();
    this.puffs.mesh.position.z = 2.8;
    root.add(this.puffs.mesh);
    this.puffs.burst(feet.x, feet.y + 0.5, 1.2);
    this.puffs.burst(feet.x, feet.y + 1, 0.8);
  }

  update(dt) {
    this.puffs.update(dt);
  }

  get done() {
    return !this.puffs.items.length;
  }

  dispose() {
    this.puffs.dispose();
  }
}
