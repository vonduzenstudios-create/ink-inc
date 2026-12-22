/**
 * The forces that touching things put on a collider in the last physics step, in newtons.
 * Calls visit(at, fx, fy, other) for each, with the place and the force as seen from the world, and
 * the collider that pushes.
 */
export function readContacts(world, mine, dt, visit) {
  world.contactPairsWith(mine, (other) => {
    world.contactPair(mine, other, (manifold, flipped) => {
      const normal = manifold.normal();
      const sign = flipped ? 1 : -1;
      for (let c = 0; c < manifold.numSolverContacts(); c++) {
        const force = (sign * manifold.contactImpulse(c)) / dt;
        const at = force && manifold.solverContactPoint(c);
        if (at) visit(at, force * normal.x, force * normal.y, other);
      }
    });
  });
}
