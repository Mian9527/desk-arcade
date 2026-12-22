'use strict';
// Regional tiles use different sizes. Reserve the actual exposed tile box and
// keep it at the inward edge even when the player scrolls a long river.
(()=>{
  const selector='.seat-discard[data-front]';
  const sizes=new ResizeObserver(entries=>{
    // Apply padding outside observer delivery so the game can remeasure its hand.
    requestAnimationFrame(()=>{
      for(const {target} of entries){
        if(!target.isConnected)continue;
        const river=target.parentElement,box=target.getBoundingClientRect();
        river.style.setProperty('--front-width',Math.ceil(box.width+5)+'px');
        river.style.setProperty('--front-height',Math.ceil(box.height+5)+'px');
      }
    });
  });
  const each=(root,fn)=>{
    if(root.nodeType!==1)return;
    if(root.matches(selector))fn(root);
    root.querySelectorAll(selector).forEach(fn);
  };
  const track=el=>sizes.observe(el);
  each(document.body,track);
  new MutationObserver(records=>{
    for(const record of records){
      for(const node of record.removedNodes)each(node,el=>sizes.unobserve(el));
      for(const node of record.addedNodes)each(node,track);
    }
  }).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('scroll',event=>{
    const river=event.target;
    const front=river.querySelector?.(':scope > .seat-discard[data-front]');
    if(front)front.style.translate='0 '+river.scrollTop/1.2+'px';
  },true);
})();
