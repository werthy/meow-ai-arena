// A finite-range two-colour toy field. Every pair is sampled once, then
// equal and opposite impulses are applied at the two centres of mass.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./forces.js'):Workshop;
  const V=StreetKit.Vector3;
  const radius=5;
  function magnetic(a,b,metalA,metalB) {
    if (a&&b) return (a*b>0?-1:1)*Math.sqrt(Math.abs(a*b));
    if (a&&metalB) return Math.abs(a);
    if (b&&metalA) return Math.abs(b);
    return 0;
  }
  function field(all,dt) {
    if (!all.some(o=>o.part?.coil||o.pole)) return null;
    const nodes=all.filter(o=>o.part?.coil||o.pole||o.metal);
    const list=nodes.map(({b})=>({pos:new V(),vel:new V(),load:new V(),inv:b.invMass()}));
    const pairs=[],d=new V(),relative=new V();
    for (const [i,a] of nodes.entries()) for (let j=i+1;j<nodes.length;j++) {
      const b=nodes[j],inv=list[i].inv+list[j].inv;
      if (inv&&(a.part?.coil||a.pole||b.part?.coil||b.pole)) {
        pairs.push({i,j,cap:80/inv});
      }
    }
    function apply() {
      for (const [i,n] of list.entries()) {
        const b=nodes[i].b;
        n.pos.copy(b.worldCom());n.vel.copy(b.linvel());n.load.set(0,0,0);
      }
      for (const {i,j,cap} of pairs) {
        const a=nodes[i],b=nodes[j];
        const gain=magnetic(a.pole,b.pole,a.metal,b.metal);
        if (!gain) continue;
        const p=list[i],q=list[j];
        const distance=d.subVectors(q.pos,p.pos).length();
        if (distance<1e-6||distance>=radius) continue;
        d.multiplyScalar(1/distance);
        const speed=relative.subVectors(q.vel,p.vel).dot(d);
        // Velocity damping never reverses a force. Bound relative acceleration
        // for a light splinter near a very strong pole, including after a break.
        const damp=Math.max(0,Math.min(1.85,1+Math.sign(gain)*speed*0.45));
        const f=gain*(1-distance/radius)**2*damp;
        d.multiplyScalar(Math.min(cap,Math.max(-cap,f)));
        p.load.add(d);q.load.sub(d);
      }
      list.forEach(({inv,load},i)=>{
        if (inv&&load.lengthSq()) nodes[i].b.applyImpulse(d.copy(load).multiplyScalar(dt),true);
      });
    }
    function record(buffer,t) {
      for (const [i,o] of nodes.entries()) {
        const k=(t*nodes.length+i)*4;
        buffer[k]=o.pole;
        list[i].load.toArray(buffer,k+1);
      }
    }
    return {apply,record,ids:nodes.map(o=>o.id)};
  }
  I.fields={radius,magnetic,field};
  if (typeof module!=='undefined') module.exports=I;
})();
