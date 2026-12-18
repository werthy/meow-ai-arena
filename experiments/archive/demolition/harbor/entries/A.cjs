'use strict';

// 分两路发货。抓斗优先保住小屋，底层沿码头地面走。
module.exports = function solve(scene) {
  const {boats, z, floors} = scene;
  const roof = floors * 2.2;
  const clip = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const twin = boats.length === 2;
  const left = twin && boats[1].x < boats[0].x ? 1 : 0;
  const liftBoat = boats[left];
  const groundBoat = boats[twin ? 1-left : 0];
  const diagonal = twin || Math.abs(groundBoat.x) > 2.7;
  const rough = !diagonal && (scene.wave > 2.7 || groundBoat.w < 9.4);
  const tools = [];

  // 斜泊和双船把上层楼板当作托盘。底边插在倒数第二层楼板下，
  // 先抬高脱离下层，再一边过水一边缓降。
  if (diagonal) {
    const y = Math.round(100*(roof - 2.37))/100;
    const x = liftBoat.x, dest = twin ? 5.8 : 6.5;
    const start = Math.max(7.2, y);
    tools.push({kind:'grab', depth:5.2, angle:0, path:[
      [0,0,start,z,6.28], [.53,0,y,z,6.28],
      [1.6,0,y,z,2.78], [2.35,0,y+1.4,z,2.78],
      [6.35,x,2.6,dest,2.78], [6.8,x,.45,dest,2.78],
      [7.45,x,.45,dest,6.28], [8.4,x,7.5,dest,6.28]
    ]});
    const height = Math.min(4,y-.2);
    tools.push({kind:'ram', width:6.8, height, y:height/2+.1, at:floors<4 ? 4.8 : 3.5, duration:.9, stroke:5.4});

    // 斜带朝另一船或单船的近岸半舱。转角受起点楼角和码头边缘限制。
    const dir = Math.sign(groundBoat.x) || 1;
    const aim = Math.abs(groundBoat.x) - groundBoat.w * (twin ? .19 : .22);
    const degrees = clip(Math.round(Math.atan2(aim, -z) * 180/Math.PI), 10, twin ? 23 : 30);
    let angle = degrees*Math.PI/180;
    let fromZ, toZ;
    while (true) {
      const inset = 3*Math.sin(angle);
      fromZ = z + 2.27 + inset;
      toZ = Math.min(0,.68-inset);
      if (toZ-fromZ >= 1.25 || angle === 0) break;
      angle = Math.max(0,angle-.04);
    }
    const shift = twin ? 1 : 1.2;
    const dz = Math.min(15.99*Math.cos(angle),toZ-fromZ);
    if (dz>=1.25) tools.push({kind:'belt', from:[dir*shift,toZ-dz],
      to:[dir*(shift+dz*Math.tan(angle)),toZ], width:6, speed:7, until:8.6});

    // 在远离目标船的一边放斜挡板，把左、右两半的板件都引向带面。
    const startZ = Math.max(z+2.92,-9.95), endZ = -.09;
    if (endZ - startZ > 2.25) tools.push({kind:'guide',
      angle:-dir*Math.atan2(endZ-startZ,4.65)*180/Math.PI,
      x:-1.325*dir, z:(startZ+endZ)/2,
      width:Math.hypot(4.65,endZ-startZ), height:2.6});
    return tools;
  }

  // 正泊只取小屋。小船纵向开合，给两侧船舷留空，
  // 让小屋先落在迎浪一侧，随后再让墙板和楼板铺满船底。
  const {x:cx,w} = liftBoat;
  const x = rough ? cx + Math.sign(scene.slant ?? .52)*Math.min(1.45,Math.max(0,w/2-2.65)) : cx;
  const dest = rough ? 7.3 : 7.5;
  const gap = rough ? .05 : .93, open = rough ? 4 : 4.4;
  const y = roof+.02, down = rough ? .65 : .25;
  const drop = Math.max(3.8,1.3+Math.hypot(x,roof+1-2.6,dest-z)/9.98);
  const path = [[0,0,Math.max(7,y),z,open]];
  if (y<7) path.push([.24,0,y,z,open]);
  path.push([.75,0,y,z,gap], [1.3,0,roof+1,z,gap],
    [drop,x,2.6,dest,gap], [drop+.45,x,down,dest,gap],
    [drop+1.1,x,down,dest,open], [drop+2.1,x,7.5,dest,open]);
  tools.push({kind:'grab', depth:rough?4.65:3.6, angle:rough?90:0, path});

  // 两面同步推，留缝越过带面，尽量让楼体平移而非向前翻。
  const at = rough ? 4.2 : 2.2;
  const lower = {kind:'ram', height:4.8, at, duration:rough?1:1.08, stroke:5.4,
    width:6.8, y:2.505, hold:.05};
  const height = Math.min(4.8, Math.round(100*(roof-(rough ? 4.95 : 3.95)))/100);
  tools.push(lower, {...lower,height,y:(rough ? 4.925 : 4.94)+height/2});
  if (z<=-3.51) tools.push({kind:'belt', from:[0,Math.max(-16,z+2.26)],
    to:[0,0], width:8, speed:rough?6.2:6, until:at+5});
  const length = Math.min(-z,11);
  for (const k of [-1,1]) tools.push({kind:'guide', x:3.9*k, z:-length/2,
    width:length, height:3.5, angle:90});
  return tools;
};
