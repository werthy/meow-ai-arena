'use strict';

module.exports = function solve(scene) {
  if (scene.mode === 'marbles' || scene.mode === 'bell') {
    return [{ type: 'pulse', at: 1, power: 70 }];
  }

  // Move along the street toward the center of the scoring square.
  const direction = scene.z > 0 ? -1 : 1;
  const along = offset => scene.z + direction * offset;
  const gallery = scene.mode === 'gallery';
  const height = gallery ? 5.75 : 3.81;
  const park = -direction * (gallery ? 12 : 13);
  const blade = {
    type: 'blade',
    path: [
      [0, scene.x, height, park],
      [11, scene.x, height, along(-3)],
      [32, scene.x, height, along(3.3)],
      [42, scene.x, height, along(3.3)],
      [56, scene.x, height, along(-3.4)],
      [69, scene.x, height, park],
    ],
  };
  if (!gallery) return [blade];

  const sweep = {
    type: 'sweep',
    path: [
      [0, 0, 1.82, direction * 12],
      [12, 0, 1.82, along(6.8)],
      [49, 0, 1.82, along(6.8)],
      [64, 0, 1.82, along(4.7)],
      [79, 0, 1.82, along(4.7)],
      [94, 0, 1.82, direction * 12],
    ],
  };
  return [blade, sweep];
};
