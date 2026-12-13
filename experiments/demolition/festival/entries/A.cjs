'use strict';

module.exports = function solve({mode, x = 0, z, floors}) {
  // Push towards the roomier end of the green square.
  const direction = z > 0 ? -1 : 1;
  const start = -12 * direction;
  const offset = dz => z + direction * dz;
  const pulse = (power, at = 2) => ({type: 'pulse', power, at});

  if (mode === 'gallery') {
    // Move the loft clear before flipping the walls. Return above the cat.
    const roof = 2.2 * floors + 0.2 + 1.81;
    const high = Math.max(9, roof);
    const skim = 3.15 + 1.81;
    return [pulse(36, 42), {type: 'blade', path: [
      [0, x, roof, start],
      [10, x, roof, offset(-2)],
      [31, x, roof, offset(3.6)],
      [39, x, high, offset(4.5)],
      [58, x, skim, offset(4.5)],
      [88, x, skim, offset(-3)],
      [104, x, skim, start]
    ]}];
  }

  // Let the flipped pieces drop, then skim the remaining high pile.
  const bell = mode === 'bell';
  const duplex = mode === 'duplex';
  const type = bell ? 'sweep' : 'blade';
  const y = bell ? 2.3 + 1.15 : (duplex ? 3.25 : 3.15) + 1.81;
  const power = bell ? 40 : duplex ? 56 : 25;
  const plan = [pulse(power), {type, path: [
    [0, x, y, start],
    [30, x, y, offset(-4)],
    [58, x, y, offset(bell || duplex ? 3 : 2.8)],
    [90, x, y, start]
  ]}];

  if (duplex) {
    // Catch the falling loft at the far edge, well beyond the kept wing.
    const end = 6.75 * direction;
    plan.push({type: 'sweep', path: [
      [0, 0, 2.95, -start],
      [8, 0, 2.95, end],
      [66, 0, 2.95, end],
      [100, 0, 2.95, -start]
    ]});
  }
  return plan;
};
