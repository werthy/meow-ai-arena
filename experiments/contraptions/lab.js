// The same model runs under file:// and Node. No DOM, network or playback clock.
(function () {
  'use strict';
  if (typeof module !== 'undefined') require('../demolition/street3d/kit.min.js');

  const courses = {
    thin: { name: '薄塔', x: 6, width: 0.7 },
    thick: { name: '厚塔', x: 6, width: 1.4 }
  };
  const beam = { at: [1.08, 2.25, 0], size: [0.4, 4, 0.6] };
  const cap = x => ({ at: [x, 4.1, 0], size: [0.8, 0.3, 0.6] });
  // All coordinates are relative to the chassis centre. Flush faces are welded.
  const designs = {
    plain: { name: '小方块', parts: [] },
    low: { name: '矮脚凳', parts: [{ at: [0, 0.48, 0], size: [2.4, 0.46, 1] }] },
    tall: { name: '回头鹅', parts: [beam, cap(0.48)] },
    hook: { name: '长颈鹿', parts: [beam, cap(1.68)] }
  };
  const chassis = { at: [0, 0, 0], size: [2.6, 0.5, 1.2] };
  function lowerTip(drop) {
    if (!Number.isFinite(drop) || drop < 0 || drop > 3.7) throw Error('横块下移量超界');
    const design = structuredClone(designs.hook);
    design.parts[1].at[1] -= drop;
    if (drop) design.name = '长颈鹿 · 下移 ' + drop;
    return design;
  }
  const vec = (x, y, z) => ({ x, y, z });
  const zeros = vec(0, 0, 0);
  const axis = vec(0, 0, 1);
  const volume = p => p.size.reduce((a, b) => a * b);
  const eps = 1e-6;

  function validate(design) {
    const { parts } = design;
    if (!Array.isArray(parts) || parts.length > 24) throw Error('最多 24 个附加块');
    const all = [chassis, ...parts];
    for (const [i, p] of parts.entries()) {
      if (![p.at, p.size].every(a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite))
          || p.size.some(s => s < 0.08)) throw Error('块 ' + (i + 1) + ' 的坐标或尺寸不合法');
      const [x, y, z] = p.at, [w, h, d] = p.size;
      if (x + w/2 > 2.5 + eps || x - w/2 < -5 || Math.abs(z) + d/2 > 0.6 + eps
          || y - h/2 < -0.25 - eps || y + h/2 > 6) throw Error('块 ' + (i + 1) + ' 超出装配区');
    }
    const links = all.map(() => []);
    for (let i = 1; i < all.length; i++) for (let j = 0; j < i; j++) {
      const a = all[i], b = all[j];
      const overlap = a.at.map((v, k) => (a.size[k] + b.size[k])/2 - Math.abs(v - b.at[k]));
      if (overlap.every(n => n > eps)) throw Error('块 ' + i + ' 与 ' + j + ' 重叠');
      if (Math.min(...overlap) >= -eps && overlap.filter(n => n > eps).length === 2) {
        links[i].push(j);
        links[j].push(i);
      }
    }
    const joined = new Set([0]);
    for (const i of joined) for (const j of links[i]) joined.add(j);
    if (joined.size !== all.length) throw Error('存在没有接到车身的块');
    return parts.reduce((s, p) => s + volume(p), 0);
  }

  // Require an actual contact point, not just an overlapping broad-phase pair.
  function touching(world, a, b) {
    let yes = false;
    world.contactPair(a, b, manifold => {
      for (let k = 0; k < manifold.numContacts(); k++) {
        if (manifold.contactDist(k) <= 0) yes = true;
      }
    });
    return yes;
  }

  async function simulate({ course = 'thin', design = designs.low, speed = 14,
                            hz = 90, shift = 0, record = true, powered = true } = {}) {
    const site = courses[course];
    if (!Object.hasOwn(courses,course) || ![60,90,120].includes(hz)
        || !Number.isFinite(speed) || !(speed >= 0 && speed <= 28)
        || !Number.isFinite(shift) || Math.abs(shift) > 1) throw Error('试跑参数不合法');
    const extra = design === null ? 0 : validate(design);
    const R = StreetKit.freshPhysics();
    await R.init();
    const world = new R.World(vec(0, -9.81, 0));
    try {
      world.timestep = 1/hz;
      const shapes = [], bodies = [], drives = [];
      function body(x, y, z, fixed = false) {
        const b = world.createRigidBody((fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic())
          .setTranslation(x, y, z));
        bodies.push(b);
        return b;
      }
      function shape(b, kind, at, size, desc) {
        const index = bodies.indexOf(b);
        shapes.push({ index, kind, at, size });
        return world.createCollider(desc, b);
      }
      function box(b, kind, { at = [0,0,0], size }, density = 1) {
        return shape(b, kind, at, size, R.ColliderDesc.cuboid(...size.map(d => d/2))
          .setDensity(density).setFriction(0.7).setTranslation(...at));
      }
      const ground = box(body(0,-0.25,0,true), 'floor', { size: [100,0.5,100] });
      const tower = [], dist = site.x + shift;
      for (let i = 0; i < 5; i++) {
        tower.push(box(body(dist,i+0.5,0), 'tower', { size: [site.width,1,1.6] }));
      }
      const ball = body(dist,5.41,0);
      const gold = shape(ball,'gold',[0,0,0],[0.8,0.8,0.8],R.ColliderDesc.ball(0.4).setFriction(0.6));
      const carParts = [];
      let base;
      if (design) {
        base = body(0,0.62,0);
        carParts.push(box(base,'base',chassis,2));
        for (const p of design.parts) carParts.push(box(base,'block',p));
        for (const x of [-0.85,0.85]) for (const z of [-0.8,0.8]) {
          const wheel = body(x,0.41,z);
          carParts.push(shape(wheel, 'wheel', [0,0,0], [0.8,0.8,0.28],
            R.ColliderDesc.cylinder(0.14,0.4)
              .setRotation({x:Math.SQRT1_2,y:0,z:0,w:Math.SQRT1_2}).setFriction(1.2)));
          const axle = R.JointData.revolute(vec(x,-0.22,z),zeros,axis);
          drives.push([world.createImpulseJoint(axle,base,wheel,true),-speed,10]);
        }
      }

      const steps = 10*hz, stride = bodies.length*7;
      const frames = record ? new Float32Array((steps+1)*stride) : null;
      const holding = record ? new Uint16Array(steps+1) : null;
      const result = {
        hit: null, first: null, layers: [], contacts: [], minY: Infinity,
        drift: 0, extra, carX: 0, held: 0, longest: 0
      };
      const id = b => bodies.indexOf(b);
      const last = new Map();
      for (let tick = 1-hz; tick <= steps; tick++) {
        if (tick === 1 && powered) {
          for (const [joint, v, factor] of drives) joint.configureMotorVelocity(v, factor);
        }
        world.step();
        if (tick < 0) continue;
        if (frames) {
          let offset = tick*stride;
          for (const b of bodies) {
            const p = b.translation(), q = b.rotation();
            frames.set([p.x,p.y,p.z,q.x,q.y,q.z,q.w],offset);
            offset += 7;
          }
        }
        const g = ball.translation();
        if (!Number.isFinite(g.x+g.y+g.z)) throw Error('无效物理状态');
        result.minY = Math.min(result.minY,g.y);
        result.drift = Math.max(result.drift,Math.hypot(g.x-dist,g.z));
        if (result.hit === null && g.y < 0.45 && touching(world,gold,ground)) result.hit = tick;
        if (!base) continue;
        result.carX = Math.max(result.carX,base.translation().x);
        if (result.first === null && base.translation().x > dist-3.5) {
          for (let i = 0; i < tower.length; i++) {
            const c = tower[i];
            world.contactPairsWith(c, other => {
              if (carParts.includes(other) && touching(world,c,other)) result.layers.push(i+1);
            });
          }
          if (result.layers.length) {
            result.first = tick;
            result.layers = [...new Set(result.layers)];
          }
        }
        if (result.hit !== null) {
          result.held = 0;
          continue;
        }
        let onCar = false, onTower = false;
        world.contactPairsWith(gold, other => {
          if (!touching(world,gold,other)) return;
          if (tower.includes(other)) onTower = true;
          const part = carParts.indexOf(other);
          if (part < 0) return;
          onCar = true;
          let e = last.get(part);
          if (!e || e.end < tick-1) {
            e = { part, start: tick, end: tick, minY: g.y };
            last.set(part,e);
            result.contacts.push(e);
          }
          e.end = tick;
          e.minY = Math.min(e.minY,g.y);
        });
        result.held = onCar && !onTower && g.y >= 3 ? result.held + 1 : 0;
        result.longest = Math.max(result.held,result.longest);
        if (holding) holding[tick] = result.held;
      }
      return { course, design, speed, hz, steps, shapes, stride, frames, holding,
        ball: id(ball), base: id(base), result };
    } finally {
      world.free();
    }
  }

  const lab = { courses, designs, validate, lowerTip, simulate };
  if (typeof module !== 'undefined') module.exports = lab;
  else globalThis.Mill = lab;
})();
