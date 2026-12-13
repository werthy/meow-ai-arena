'use strict';

// Keep the plan deliberately small: the pulse is the most reliable way to
// detach the upper bays while leaving the debris near the original footprint.
module.exports = scene => {
  const floors = Number.isInteger(scene.floors) ? scene.floors : 4;
  if (scene.mode === 'gallery') {
    // The gallery's cat is on the ground floor.  A high, closing jaw pass
    // catches the upper wing without sweeping across the cat.
    const x = Math.max(-8, Math.min(8, Number(scene.x) || 0));
    const z = Number(scene.z) || 0;
    const za = Math.max(-16, z - 12);
    const zb = Math.min(16, z + 12);
    const grabY = 2.2 * floors + 1.9;
    return [{
      type: 'jaw',
      path: [
        [0, x, 20, za, 2.5],
        [20, x, grabY, z, 2.5],
        [30, x, grabY, z, 0.8],
        [45, x, 17, zb, 0.8]
      ]
    }];
  }
  if (scene.mode === 'bell') {
    return [{type: 'pulse', at: Math.max(1, Math.min(110, 10 * (floors - 1))), power: 70}];
  }
  if (scene.mode === 'marbles') {
    return [{type: 'pulse', at: Math.max(1, Math.min(110, 10 * (floors - 1))), power: 70}];
  }
  // Duplex: a slightly earlier pulse is kinder to the retained wing.
  return [{type: 'pulse', at: 20, power: 70}];
};
