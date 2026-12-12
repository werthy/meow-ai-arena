'use strict';

// The narrow blade can enter at the wing's x centre. The wider sweep
// stays on the street centreline to clear both shop fronts.
module.exports = ({wings,bridge}) => {
  const front = Math.max(...wings.map(w => w.z));
  const back = Math.min(...wings.map(w => w.z));
  const span = front - back;
  const closeToShop = wings.some(w => Math.abs(w.x) > 2);

  if (wings.length === 1 && !closeToShop) {
    const [{x,z}] = wings;
    const sign = z < 0 ? -1 : 1;
    const entry = z + sign * 5;
    const park = sign * 12;
    const end = 16 + Math.max(17, Math.ceil(Math.abs(park-z)/1.2));
    return [{type:'blade', path:[
      [0,x,1.85,park],[6,x,1.85,entry],
      [16,x,1.85,z],[end,x,1.85,park]
    ]}];
  }

  // A gap wide enough for a vertical approach lets the devices work
  // outwards, keeping the two falling stacks apart.
  if (!bridge && span >= 5.12) {
    const mid = (front+back)/2;
    const height = w => w.floors*2.2 + (w.cap === null ? 0 : 1.96);
    const tall = height(wings[0]) >= height(wings[1]) ? wings[0] : wings[1];
    return wings.map(w => {
      const blade = w === tall;
      const x = blade ? Math.max(-5,Math.min(5,w.x)) : 0;
      const y = blade ? 1.85 : 1.2;
      const sign = w.z === front ? 1 : -1;
      const target = w.z + (blade ? 0 : 2*sign);
      const t = 15 + Math.ceil(Math.abs(target-mid)/(blade ? .5 : .4));
      const out = t + Math.ceil(Math.abs(target-mid)/1.15);
      return {type:blade ? 'blade' : 'sweep',path:[
        [0,x,17,mid],[15,x,y,mid],[t,x,y,target],[out,x,y,mid],[out+15,x,17,mid]
      ]};
    });
  }

  // Shift the stacks away from the shops slowly. Then accelerate and
  // lift the sweep to spread the decks before withdrawing.
  const approach = Math.max(5, front+2.55);
  const turn = Math.min(-1.5, back-0.5);
  const t = 6 + Math.ceil((approach-turn)/1.8*10);
  return [{type:'sweep',path:[
    [0,0,2.2,12],[6,0,2.2,approach],[t,0,2.2,turn],
    [t+4,0,3.6,turn-2],[t+24,0,3.6,12]
  ]}];
};
