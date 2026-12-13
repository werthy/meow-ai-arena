'use strict';
module.exports = function solve(scene) {
  const boats = Array.isArray(scene.boats) && scene.boats.length ? scene.boats : [{x:0,w:12}];
  const sx = Number.isFinite(scene.x) ? scene.x : 0;
  const z = Number.isFinite(scene.z) ? scene.z : -8;
  const dist = Math.max(8, 5.65 - z);
  const level = Number.isFinite(scene.floors) ? scene.floors : 4;
  const upperY = Math.max(3.35, Math.min(2.2 * level - 1.0, 6.8));
  const arm = (angle, y) => ({kind:'ram',angle,offset:0,at:y>3?3.0:0.8,duration:1.55,hold:.2,width:7.2,height:y>3?2.2:3.25,y,stroke:5.25});
  if (boats.length > 1) {
    const xs = boats.map(b=>Number.isFinite(b.x)?b.x:0).sort((a,b)=>a-b);
    const left = Math.atan2(xs[0]-sx,dist)*180/Math.PI;
    const right = Math.atan2(xs[xs.length-1]-sx,dist)*180/Math.PI;
    return [arm(left*.82,1.75),arm(right*.82,upperY)];
  }
  const bx = Number.isFinite(boats[0].x) ? boats[0].x : sx;
  const angle = Math.atan2(bx-sx,dist)*180/Math.PI*.82;
  return [arm(angle,1.75),arm(angle,upperY)];
};
