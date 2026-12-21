'use strict';
(function(root) {
  // 存储被拒绝或写满时，本页仍可继续玩。
  function open(engine, storage, warn) {
    const slots=new Map();
    const key=t=>'target'+t;
    function read(k) {
      try { return storage().getItem('hexland.'+k); }
      catch { warn('无法读取本地存档，本页仍可玩'); return null; }
    }
    function write(k,v) {
      try { storage().setItem('hexland.'+k,v); }
      catch { warn('本地保存失败，最新进度仅在本页有效'); }
    }
    for (const t of [8,10,12]) {
      const raw=read(key(t));
      if (raw===null) continue;
      const state=engine.restore(raw);
      if (state?.target===t) slots.set(t,state);
      else warn(t+' 分局存档损坏，可重新开局');
    }
    function save(s) {
      slots.set(s.target,s);
      write(key(s.target),engine.encode(s));
      write('last',String(s.target));
    }
    return {get:t=>slots.get(t),has:t=>slots.has(t),save,read,write};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports=open;
  else root.HexlandStore=open;
})(globalThis);
