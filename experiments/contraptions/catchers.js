(function () {
  'use strict';
  const lab = typeof module !== 'undefined' ? require('./machines.js') : Mill;
  // Reuse the original cap's cross-sectional area (0.24). Moving material
  // to the rim makes the tray thinner; stock and mast stay unchanged.
  function tray(length, drop, rim) {
    const design = lab.lowerTip(drop);
    const height = (0.24 - 0.12*rim)/length;
    const y = 4.25 - drop;
    design.parts[1] = { at: [1.28+length/2,y-height/2,0], size: [length,height,0.6] };
    if (rim) design.parts.push({
      at: [1.28+length-0.06,y+rim/2,0], size: [0.12,rim,0.6]
    });
    design.name = rim ? '小饭勺' : '托盘手';
    return design;
  }
  lab.tray = tray;
  lab.designs.flat = tray(0.65,0.2,0);
  lab.designs.cup = tray(1.2,0.5,0.26);
  lab.designs.noRim = { ...tray(1.2,0.5,0), name:'平饭勺' };
  const down = structuredClone(lab.designs.cup);
  const lip = down.parts.at(-1);
  lip.at[1] -= lip.size[1] + down.parts[1].size[1];
  down.name = '倒边勺';
  lab.designs.down = down;
  if (typeof module !== 'undefined') module.exports = lab;
})();
