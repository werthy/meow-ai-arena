// All distances are in toy pixels. Only the accepted plan reaches the physics engine.
(function (root) {
  'use strict';
  const { Engine, Bodies, Composite, Events } =
    typeof module === 'object' ? require('./vendor/matter.min.js') : root.Matter;
  const floor = 390, center = 320, fps = 120, ticks = 6 * fps;
  const shops = [{name:'便利店', x:48}, {name:'蛋糕店', x:592}];
  const shopWidth = 116, shopHeight = 116;
  function scene(rows=6, pitch=44, offset=0) {
    const blocks = [];
    for (let r=0; r<rows; r++) {
      for (let c=0; c<4; c++) {
        blocks.push({id:blocks.length+1, x:center+(c-1.5)*pitch,
          y:floor-17-r*40, w:40, h:32, r, c});
      }
    }
    blocks.push({id:blocks.length+1, x:center+offset, y:floor-40*rows-23,
      w:184, h:44, sign:true});
    return {blocks, center, floor, left:114, right:526, line:floor-152,
      shops, shopWidth, shopHeight, budget:160, unitCost:10};
  }

  // A toy magnetic rack holds every tile until release. Each shift selects a final
  // horizontal slot. All placements happen together, without modelling travel.
  function prepare(s, plan) {
    if (!Array.isArray(plan) || plan.length*s.unitCost>s.budget)
      throw Error('需要预算内的操作数组');
    const moves = new Map();
    for (const move of plan) {
      if (!move || !Number.isInteger(move.id) || !s.blocks.some(b=>b.id===move.id) ||
          moves.has(move.id) || !Number.isInteger(move.x))
        throw Error('操作需要唯一有效编号 id 和整数横坐标 x');
      moves.set(move.id,move.x);
    }
    const placed = [];
    for (const b of s.blocks) {
      const x = moves.get(b.id) ?? b.x;
      if (x-b.w/2<s.left || x+b.w/2>s.right) throw Error('摆放超出绿框 #'+b.id);
      if (placed.some(p=>Math.abs(x-p.x)<(p.w+b.w)/2 && Math.abs(b.y-p.y)<(p.h+b.h)/2))
        throw Error('摆放重叠 #'+b.id);
      placed.push({...b,x});
    }
    return placed;
  }

  function run(s, plan, record=true) {
    const placed=prepare(s,plan);
    const engine=Engine.create({positionIterations:10, velocityIterations:8,
      gravity:{x:0,y:1,scale:0.0015}});
    const rect=Bodies.rectangle;
    const fixed={isStatic:true};
    const ground=rect(center,floor+25,2000,50,fixed);
    const stores=shops.map(shop=>rect(shop.x,floor-shopHeight/2,shopWidth,shopHeight,
      {...fixed,label:shop.name}));
    const bodies=placed.map(b=>rect(b.x,b.y,b.w,b.h,
      {label:b.id,friction:0.65,restitution:0.05,frictionAir:0.008}));
    Composite.add(engine.world,[ground,...stores,...bodies]);
    const frames=[], events=[];
    let tick, hit=null, outside=null, quiet=0;
    Events.on(engine,'collisionStart',({pairs})=>{
      for (const {bodyA:a,bodyB:b} of pairs) {
        const shop=stores.includes(a)?a:stores.includes(b)?b:null;
        if (!shop || hit) continue;
        hit={tick,kind:'shop',id:(shop===a?b:a).label,shop:shop.label};
        events.push(hit);
      }
    });
    for (tick=0;tick<=ticks;tick++) {
      if (tick) Engine.update(engine,1000/fps);
      if (record) frames.push(bodies.map(b=>[b.position.x,b.position.y,b.angle]));
      if (!outside) {
        const out=bodies.find(b=>b.vertices.some(v=>v.x<s.left || v.x>s.right));
        if (out) {
          outside={tick,kind:'edge',id:out.label};
          events.push(outside);
        }
      }
      quiet=bodies.every(b=>b.speed<0.12 && b.angularSpeed<0.004)?quiet+1:0;
    }
    const topY=b=>Math.min(...b.vertices.map(v=>v.y));
    const top=bodies.reduce((a,b)=>topY(a)<topY(b)?a:b);
    const high=topY(top)<s.line;
    const out=bodies.find(b=>b.vertices.some(v=>v.x<s.left || v.x>s.right));
    const reason=hit ? '#'+hit.id+' 碰到'+hit.shop :
      quiet<fps/2 ? '结束前未静止半秒' : out ? '#'+out.label+' 留在框外' :
      high ? '#'+top.label+' 高出黄线' : '全部收好';
    const result={ok:!hit && quiet>=fps/2 && !out && !high,reason,
      cost:plan.length*s.unitCost, height:Math.round(floor-topY(top)),
      quiet,hit,outside};
    return {version:1,scene:s,plan,fps,ticks,frames,events,result};
  }
  const api={scene,prepare,run};
  if (typeof module==='object') module.exports=api;
  else root.Lab=api;
})(globalThis);
