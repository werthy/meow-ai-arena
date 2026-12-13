// Spectator fixtures are deliberately absent from the player pack.
(function () {
  'use strict';
  const lab = typeof module !== 'undefined' ? require('./lab.js') : Mill;
  function folding(length, rate, pivot = 1) {
    return { name: length===3.2 ? '短折尺' : '长折尺', parts:[],
      arm:{ length, rate, pivot, limit:2.1 } };
  }
  const beam = { at: [1.08, 2.25, 0], size: [0.4, 4, 0.6] };
  const cap = x => ({ at: [x, 4.1, 0], size: [0.8, 0.3, 0.6] });
  // All coordinates are relative to the chassis centre. Flush faces are welded.
  const designs = {
    plain: { name: '小方块', parts: [] },
    low: { name: '矮脚凳', parts: [{ at: [0, 0.48, 0], size: [2.4, 0.46, 1] }] },
    tall: { name: '回头鹅', parts: [beam, cap(0.48)] },
    hook: { name: '长颈鹿', parts: [beam, cap(1.68)] },
    short: folding(3.2,2.5), long: folding(4.4,2.5)
  };
  function lowerTip(drop) {
    if (!Number.isFinite(drop) || drop < 0 || drop > 3.7) throw Error('横块下移量超界');
    const design = structuredClone(designs.hook);
    design.parts[1].at[1] -= drop;
    if (drop) design.name = '长颈鹿 · 下移 ' + drop;
    return design;
  }
  Object.assign(lab,{ designs,lowerTip,folding });
  if (typeof module !== 'undefined') module.exports=lab;
})();
