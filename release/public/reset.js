'use strict';
// Retire only save/profile keys from the previous game generation. Notes are private documents.
(()=>{
  for(const name of ['localStorage','sessionStorage']){
    try{
      const store=window[name];
      for(let i=store.length-1;i>=0;i--){
        const key=store.key(i);
        if(/^(?:arena-(?:link|ticket|effects|sound)|crate-(?:link|ticket|found|sound)|tiny-vault(?:-book)?-v1|vault-sound)$/.test(key)||key.startsWith('moyu3.web.'))store.removeItem(key);
      }
    }catch{}
  }
})();