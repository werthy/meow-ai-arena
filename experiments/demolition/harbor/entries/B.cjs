'use strict';

module.exports = function solve(scene) {
  const { z, boats } = scene;
  const twin = boats.length === 2;
  // A wide berth better accommodates the heavy roof. Break a tie by crane reach.
  const sorted = boats.slice().sort((a, b) =>
    a.w - b.w || Math.abs(a.x) - Math.abs(b.x) || a.x - b.x);
  const craneBoat = sorted[sorted.length - 1];
  const ramBoat = sorted[0];
  const dest = 5.3;
  const pick = Math.min(5.88 + (twin ? .07 : 0), Math.max(1.5, 2.2 * (scene.floors - 1) - .6));
  const closed = twin ? 2.3 : 1.7;
  const x = craneBoat.x;
  const grabStart = Math.max(.45, (7.5 - pick) / 9.7);
  const raiseTime = grabStart === .45 ? 1.6 : grabStart + 1.15;
  const distance = Math.hypot(x, dest - z);
  const arrival = Math.min(7.34, raiseTime + Math.max(2.4, distance / 3.55));
  const grab = {
    kind: 'grab', angle: 90, depth: 6.8,
    path: [
      [0, 0, 7.5, z, 4.8],
      [grabStart, 0, pick, z, 4.8],
      [grabStart + .65, 0, pick, z, closed],
      [raiseTime, 0, pick + .55, z, closed],
      [arrival, x, pick + .55, dest, closed],
      [arrival + .85, x, .2, dest, closed],
      [arrival + 1.8, x, .2, dest, 8.4],
      [arrival + 2.65, x, 7.5, dest, 8.4]
    ]
  };
  const slope = ramBoat.x / (5.65 - z);
  const heading = Math.atan2(ramBoat.x, 5.65 - z) * 180 / Math.PI;
  const ram = {
    kind: 'ram', angle: Math.abs(heading) < 8 ? 0 : .75 * heading,
    height: Math.min(4.8, pick - .25), width: 7.4, at: grabStart === .45 ? 1.65 : raiseTime + .05,
    stroke: 5.4, duration: twin ? .75 : .77, hold: .3
  };
  const plan = [grab, ram];

  // A direct push reaches a close, broadside berth. A longer haul needs a belt.
  if (-z <= 5.65 && Math.abs(heading) < 8) return plan;
  const streams = Math.abs(heading) >= 8 ? 2 : 1;
  const width = 7.8 / streams;
  const dz = 1 / Math.hypot(slope, 1);
  const dx = Math.abs(slope / Math.hypot(slope, 1));
  const start = z + 2.31 + dx * width / 2;
  const end = Math.min(0, .67 - dx * width / 2, start + 15.99 * dz);
  if (end - start <= 1.26) return plan;

  // Parallel strips can both receive cargo close to the front edge of the building.
  for (let k = 0; k < streams; k++) {
    const offset = (k - (streams - 1) / 2) * width / dz;
    const shift = offset - slope * (streams === 2 ? 2.3 : 0);
    const from = [(start - z) * slope + shift, start];
    const to = [(end - z) * slope + shift, end];
    if (Math.max(Math.abs(from[0]), Math.abs(to[0])) > 18) continue;
    plan.push({kind: 'belt', from, to, width, speed: twin ? 6.8 : 7.3, at: 0, until: 9});
  }
  return plan;
};
