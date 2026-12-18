(function () {
  'use strict';
  const node=typeof module!=='undefined';
  const I=node?require('./yard.js'):Workshop;
  if (node) {
    require('./water.js');require('./mill.js');require('./road.js');
    require('./boats.js');require('./fliers.js');require('./rigs.js');require('./rovers.js');
    require('./signal.js');require('./automata.js');
    require('./breeze.js');require('./kites.js');
    require('./magnetic.js');require('./coils.js');
    require('./station.js');require('./porters.js');
    require('./garden.js');require('./jumpers.js');
    require('./loom.js');require('./spindles.js');
  }
  const {tile:t,newTrack:course}=I.yard;
  // Templates have course data only. The drawing catalogue and optional
  // demonstration settings live separately and are never exported with a task.
  const patterns={
    blank:()=>course('空白陆地','road','reach'),
    bay:()=>course('空白水域','water','reach'),
    lock:()=>course('留尾闯四关','road','reach',[
      t('gate',3),t('seesaw',4),t('swing',3,1.5),t('beam',3)
    ],{hold:true,kit:I.sites.plate.kit}),
    dive:()=>course('潜入漂木港','water','reach',[t('sluice',2.5),t('pier',2.4)],{kit:I.sites.dive.kit}),
    bell:()=>course('云间终铃','road','chime',[t('ring',3.6,5.5),t('gap',2.1)],{bell:3.5,kit:I.sites.rings.kit}),
    sorting:()=>course('自动卸货站','road','unload',[t('step',3,0.66)],{kit:I.sites.drop.kit}),
    post:()=>course('侧风运单','road','ship',[
      t('wind',4.5,2),t('buoy',3,0.5),t('step',3,0.14)
    ],{kit:I.sites.glass.kit}),
    park:()=>course('断崖落脚点','road','park',[t('gap',6)],{kit:I.sites.land.kit}),
    harbor:()=>course('风帆推桥','water','reach',[t('beam',3,1.7),t('pier',3)],{breeze:4,kit:I.sites.sail.kit}),
    loop:()=>course('蓝红慢车','road','reach',[-24,24,-24].map(n=>t('magnet',5.5,n)),{kit:I.sites.tram.kit}),
    ridge:()=>course('山背快线','road','hitch',[t('ramp',4,0.8),t('beam',3,1.26)],{seconds:14,kit:I.sites.ride.kit}),
    express:()=>course('摆门支线','road','hitch',[t('swing',3,1.2),t('magnet',3,7)],{seconds:14,kit:I.sites.ride.kit}),
    order:()=>course('磁柱与坡','road','hitch',[t('ramp',4,0.55),t('magnet',3,10)],{seconds:14,kit:I.sites.ride.kit}),
    boost:()=>course('一臂之力','road','push',[t('beam',3,1.25),t('ramp',4,0.4)],
      {kit:I.field.budget(I.field.machine,{boards:9,motors:4})})
  };
  const demos={
    blank:['ferry',0.4],bay:['raft',1],lock:['plate',0.4],dive:['dive',2],bell:['rings',0.48],
    sorting:['drop',13],post:['glass',9],park:['land',0.47],harbor:['sail',1.1],loop:['tram',2],
    ridge:['ride',3.75],express:['ride',3.05,1],order:['ride',3.75],boost:['split',2.45,1]
  };
  function catalog() {
    return I.levels.flatMap(site=>I.presets[site.id].map((o,i)=>({
      ...o,from:site.id,index:i,title:o.title+' · '+site.title
    })));
  }
  function install(raw) {
    const site=I.yard.compile(raw);
    I.sites.studio=site;
    I.presets.studio=catalog();
    return site;
  }
  Object.assign(I.yard,{patterns,demos,catalog,install});
  if (typeof module!=='undefined') module.exports=I;
})();
