'use strict';
(function(root) {
  // Keep both games available in this page when storage is denied or fills up.
  function open(engine, storage, warn) {
    const slots=new Map();
    const key=g=>g?'series':'quick';
    function read(k) {
      try { return storage().getItem('eights.'+k); }
      catch { warn('无法读取本地存档，本页仍可玩'); return null; }
    }
    function write(k,v) {
      try { storage().setItem('eights.'+k,v); }
      catch { warn('本地保存失败，最新进度仅在本页有效'); }
    }
    for (const g of [0,100]) {
      const raw=read(key(g));
      if (raw===null) continue;
      const state=engine.restore(raw);
      if (state?.goal===g) slots.set(g,state);
      else warn((g?'百积分赛':'一手快局')+'存档损坏，可重新开局');
    }
    function save(s) {
      slots.set(s.goal,s);
      write(key(s.goal),engine.encode(s));
      write('last',String(s.goal));
    }
    return {get:g=>slots.get(g),has:g=>slots.has(g),save,read,write};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports=open;
  else root.EightsStore=open;
})(globalThis);
