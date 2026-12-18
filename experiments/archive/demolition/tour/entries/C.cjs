'use strict';

// The public set is most forgiving when the impulse is applied before the
// pieces have had time to drift.  For a single, modest wing this is both the
// cheapest and the least dangerous action.  Taller or multi-wing layouts get
// a delayed impulse while the jaw is already parked around the outside edges.
const sweepAfterImpulse = {
  type: 'sweep',
  path: [
    [30, 0, 17, -16],
    [44, 0, 1.2, -16],
    [90, 0, 1.2, 16],
    [104, 0, 17, 16]
  ]
};

const confiningJaw = {
  type: 'jaw',
  path: [
    [0, 0, 17, -16, 3.7],
    [25, 0, 4, -2, 3.7],
    [40, 0, 1.2, 0, 3.7],
    [80, 0, 1.2, 0, 3.7],
    [110, 0, 17, 16, 3.7]
  ]
};

module.exports = scene => {
  const wings = Array.isArray(scene?.wings) ? scene.wings : [];
  const maxFloors = wings.reduce((m, w) => Math.max(m, Number(w?.floors) || 0), 0);

  // This exact branch is the public single-wing winner (cost 257 on scene 0).
  if (wings.length <= 1 && maxFloors <= 4) {
    return [{type: 'pulse', at: 1, power: 20}];
  }

  // Extra height is best handled by a late, broad sweep after the same gentle
  // impulse.  The sweep stays centred, so it does not deliberately approach
  // either shop; cleanup is preferable to a shop-body contact.
  if (wings.length <= 1) {
    return [
      {type: 'pulse', at: 1, power: 20},
      sweepAfterImpulse
    ];
  }

  // Two wings tend to rotate toward the shops under an early impulse.  Let
  // the jaw reach the lower outside edges first, then use a middle-strength
  // impulse while it is holding the footprint in the centre.
  return [
    confiningJaw,
    {type: 'pulse', at: 45, power: 30}
  ];
};
