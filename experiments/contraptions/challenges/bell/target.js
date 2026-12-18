(function(){
  'use strict';
  // One solid bell, pinned to the fixed crossbeam. Positive and negative
  // swings count equally. The frame cannot move or trigger the strike.
  function build(e) {
    for (const z of [-4.5,4.5]) e.item('post',[16,5,z],[0.6,10,0.6],{fixed:true});
    const beam=e.item('lintel',[16,10.2,0],[0.8,0.6,9.6],{fixed:true});
    const bell=e.item('bell',[16,7.9,0],[1.6,1.8,1.8],{mass:1.2,friction:0.45});
    e.pin(beam,bell,[16,9.9,0]).setContactsEnabled(false);
    let touch=null, angle=0, peak=0, reach=0;
    return {
      check() {
        const q=bell.b.rotation();
        angle=Math.acos(Math.min(1,Math.max(-1,1-2*(q.x*q.x+q.z*q.z))))*180/Math.PI;
        peak=Math.max(peak,angle);
        for(const o of e.all)if(o.own){
          const p=o.b.translation();
          if(Math.abs(p.x-16)<2&&Math.abs(p.z)<2)reach=Math.max(reach,p.y);
        }
        if(touch===null&&e.touched(bell)){
          touch=e.index;
          e.event('touch','碰到钟体');
        }
        if(touch!==null&&angle>=15)e.win('大钟鸣响');
      },
      meter:()=>({hit:touch!==null,angle:+angle.toFixed(2)}),
      result:()=>({touch,peakAngle:+peak.toFixed(3),reach:+reach.toFixed(2)})
    };
  }
  const target={id:'bell',goal:{x:16,z:0},build};
  if(typeof module!=='undefined')module.exports=target;
  else Bay.bell=target;
})();
