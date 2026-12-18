(function () {
  'use strict';
  const lab = typeof module !== 'undefined' ? require('./lab.js') : Mill;
  // A blueprint is only data. Reject typos instead of silently ignoring settings.
  function keys(value,allowed) {
    if (!value || Array.isArray(value) || typeof value!=='object') throw Error('图纸需要 JSON 对象');
    for (const k of Object.keys(value)) if (!allowed.includes(k)) throw Error('未知字段 '+k);
  }
  function blocks(list) {
    if (!Array.isArray(list)) throw Error('parts 必须是数组');
    for (const b of list) keys(b,['at','size']);
  }
  lab.parseEntry=function parseEntry(source) {
    if (typeof source!=='string' || source.length>16000) throw Error('图纸上限 16000 字符');
    const entry=JSON.parse(source);
    keys(entry,['version','speed','design']);
    if (entry.version!==1) throw Error('需要 version 1');
    if (![14,28].includes(entry.speed)) throw Error('轮速只接受 14 或 28');
    const d=entry.design;
    keys(d,['name','parts','arm']);
    if (typeof d.name!=='string' || !d.name.trim() || d.name.length>20) throw Error('请用 1 至 20 个字符给车取名');
    blocks(d.parts);
    if (Object.hasOwn(d,'arm')) {
      keys(d.arm,['pivot','length','rate','limit','parts']);
      if (Object.hasOwn(d.arm,'parts')) blocks(d.arm.parts);
    }
    lab.validate(d);
    return entry;
  };
  if (typeof module !== 'undefined') module.exports=lab;
})();
