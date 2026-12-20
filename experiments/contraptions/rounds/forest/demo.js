// This module is only included in the organizer's standalone replay.
Bay.bench={
  choices:[['low','短栏 54 cm'],['high','高栏 74 cm'],['saw','侧锯'],['aim','先对准']],
  design:id=>id==='saw'?Bay.calibration.saw():id==='aim'?Bay.calibration.aim():Bay.calibration(id==='high'),
  moments:[
    ['侧锯贴根','saw','normal',3],['落地收铲','high','normal',1.45],
    ['短栏掉货','low','heavy',9.8],['高栏过弯','high','heavy',9.8],
    ['卸入驳船','high','normal',29],['上坡返场','high','normal',52],
    ['偏转后超时','high','turn',108]
  ],
  hint(id,scenario,tick){
    if(id==='aim'&&tick<75)return '先对准树，再向前开';
    if((id==='low'||id==='high')&&scenario==='heavy'&&tick>=540&&tick<=810){
      return id==='high'?'同一个弯，注意原木怎样被挡住':'约 11 秒，注意弯道外侧';
    }
    return '';
  }
};
