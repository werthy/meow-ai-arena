// Shared format for the nine handwritten examples and custom designs.
(function(){
  const plate=(w,h,path,yaw=0,pitch=0)=>({kind:'plate',size:[w,h,.44],path,yaw,pitch});
  const rail=(w,h,x,z,yaw=0,pitch=0,kind='rail')=>({
    kind,size:[w,h,.3],path:[[0,x,h/2+.18,z]],yaw,pitch});
  const wall=(h,start,finish,seconds,y=h/2+.04,w=7.4,x=0)=>plate(w,h,[
    [1,x,y,start],[seconds,x,y,finish],[seconds+.45,x,y,finish],[7.9,x,y,start]]);
  const spin=(at,level)=>({at,level});
  const design=(devices,pulse)=>pulse?{devices,pulse}:{devices};
  const examples=[
    [
      ['回字围场',design([wall(2.5,-7,1,3.8),rail(12,3,0,9),rail(10,2.4,-5.5,4,90),rail(10,2.4,5.5,4,90)])],
      ['斜角转弯',design([plate(7,2.8,[[.7,-7,1.46,-3.5],[2,5,1.46,-1],[4,1,1.46,5],[7,-7,1.46,5]],70),
        rail(10,2,0,9,0,0,'pad')])],
      ['高低接力',design([plate(7.5,5,[[0,0,7.75,-7],[2.6,0,7.75,-1],[4,0,7.75,-7]]),
        wall(5,-7,1.2,5.4),rail(11,2.6,0,8.8)])]
    ],[
      ['双向分流',design([wall(5,-6,4,3.8),wall(5.8,6,-4,3.8,8.1)])],
      ['扫过屋脊',design([wall(3,-8,5,4,2.3)],spin(1.2,1))],
      ['贴地平移',design([wall(11,-7,4,4,5.55,7)])]
    ],[
      ['港口漏斗',design([wall(9,-7,.2,4.3),rail(7,3,-4.8,-3.6,-76),rail(7,3,4.8,-3.6,76)],spin(1.4,3))],
      ['两段装船',design([plate(8,5.4,[[.5,0,7.98,-7],[2.7,0,7.98,.5],[4.5,0,7.98,-7]]),
        plate(8,5,[[3,0,2.56,-7],[5.5,0,2.56,.9],[7.6,0,2.56,-7]])])],
      ['偏心快推',design([wall(3,-7,1,2.3,1.6,8,2.4)])]
    ]
  ];
  Object.assign(Yard,{plate,rail,wall,spin,design,examples});
})();
