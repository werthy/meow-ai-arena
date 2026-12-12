'use strict';

module.exports = function solve(scene) {
  const wings = scene.wings;
  const minZ = Math.min(...wings.map(w => w.z));
  const maxZ = Math.max(...wings.map(w => w.z));
  const centreZ = (minZ + maxZ) / 2;
  const spreadX = Math.max(...wings.map(w => w.x)) - Math.min(...wings.map(w => w.x));
  if (wings.length === 1 || spreadX < 3) {
    const end = Math.max(-15, minZ - 4);
    const finish = 40 + Math.ceil((12 - end) * 10 / 6);
    const path = [[40, 0, 3.6, 12], [finish, 0, 3.6, end]];
    let last = finish;
    if (wings.length > 1) {
      const forward = Math.min(15, maxZ + 4);
      last += Math.ceil(Math.hypot(forward - end, 0.7) * 10 / 9);
      path.push([last, 0, 2.9, forward]);
    }
    const p = path[path.length - 1];
    path.push([last + Math.ceil((17 - p[2]) / 1.2), 0, 17, p[3]]);
    return [{type: 'pulse', at: 1, power: 55}, {type: 'sweep', path}];
  }

  const tall = wings[0].floors >= wings[1].floors ? wings[0] : wings[1];
  const other = tall === wings[0] ? wings[1] : wings[0];
  const depth = tall.floors >= 4 ? 4 : 2;
  const end = Math.max(-14, Math.min(10, centreZ - depth));
  const finish = Math.ceil((12 - end) * 2);
  function device(type, x, y) {
    const path = [[0, x, y, 12], [finish, x, y, end],
      [finish + Math.ceil((17 - y) * 10 / 12), x, 17, end]];
    if (type === 'jaw') for (const point of path) point.push(2.76);
    return {type, path};
  }
  return [
    device('sweep', 0, 1.15),
    device('blade', tall.x, 4),
    device('jaw', other.x, 4),
    {type: 'pulse', at: finish, power: 30}
  ];
};
