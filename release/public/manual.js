'use strict';
// Keep game-owned examples, listeners and return actions in place. Only legacy
// sheets need a native top layer. Native guides keep their original dialog.
(()=>{
  const title=document.currentScript.dataset.title+' · 玩法';
  const $=s=>document.querySelector(s);
  const marker='.arcade-guide-close,[data-manual],.guideTabs,.rulebook,.arcade-manual,dialog#guide[open]';
  const container='dialog,[role="dialog"],article.sheet,article.guide,section.page,section.dialog,#panel,#modal,#dialog,#sheet>article,#layer>article';
  let current,invoker;
  const reading=$('#readingRules');
  if(reading&&!('commandForElement' in reading))reading.onclick=()=>$('#guide').showModal();
  document.addEventListener('click',event=>{
    if(!current)invoker=event.target.closest('button,a,summary');
  },true);
  // A few games listen on window even when the board is inert.
  window.addEventListener('keydown',event=>{
    if(current && (event.key.startsWith('Arrow')||event.key==='Escape'))event.stopImmediatePropagation();
  },true);

  function finish(state){
    if(current!==state)return;
    current=null;
    const {panel,frame,heading,done,close,hidden,previous,trigger}=state;
    state.controller.abort();
    done.remove();
    if(state.added)close.remove();
    for(const button of hidden)button.removeAttribute('data-manual-action');
    panel.removeAttribute('data-manual-panel');
    if(heading.firstChild?.nodeValue===title)heading.firstChild.nodeValue=previous;
    if(state.label===null)state.modal.removeAttribute('aria-label');
    else state.modal.setAttribute('aria-label',state.label);
    if(frame){
      frame.close();
      if(panel.parentNode===frame&&frame.parentNode)frame.replaceWith(panel);
      else frame.remove();
    }
    // Legacy menus sometimes rebuild the original button on the way back.
    if(trigger)queueMicrotask(()=>{
      if(current||$('dialog:modal'))return;
      const next=trigger.isConnected?trigger:[...document.querySelectorAll('button,a')].find(b=>
        b.offsetWidth&&b.textContent.trim()===trigger.textContent.trim()&&b.getAttribute('aria-label')===trigger.getAttribute('aria-label'));
      next?.focus({preventScroll:true});
    });
  }

  function present(panel){
    if(!panel?.isConnected||!panel.offsetWidth||panel.closest('[hidden]'))return;
    const heading=panel.querySelector('h2,.modalTitle h3');
    if(!heading||current?.heading===heading&&current.done.isConnected)return;
    const buttons=[...panel.querySelectorAll('button')];
    const original=heading.querySelector('.arcade-guide-close');
    const bar=heading.parentElement===panel?heading:heading.parentElement;
    const back=original||bar.querySelector('button')||panel.querySelector('[aria-label="关闭"],button.close')||
      buttons.find(b=>/^(关闭|返回|知道了)/.test(b.textContent.trim()))||
      (panel.matches('article.guide')&&$('[data-cmd="back"]'));
    if(!back)return;
    if(current)finish(current);
    const dialog=panel.closest('dialog:modal');
    const frame=dialog?null:document.createElement('dialog');
    const close=original||document.createElement('button');
    const done=document.createElement('button');
    const hidden=buttons.filter(b=>b!==close&&(b===back||/^(我?知道了|明白了|关闭|返回|回到棋桌|返回菜单|返回选桌|回选桌)$/.test(b.textContent.trim())));
    const controller=new AbortController(), opts={signal:controller.signal};
    const state=current={panel,heading,frame,close,done,controller,hidden,trigger:invoker,added:!original,previous:heading.firstChild?.nodeValue};
    const leave=event=>{
      event.preventDefault();
      event.stopPropagation();
      finish(state);
      back.click();
    };
    if(heading.firstChild?.nodeType===Node.TEXT_NODE)heading.firstChild.nodeValue=title;
    else heading.prepend(title);
    panel.setAttribute('data-manual-panel','');
    hidden.forEach(b=>b.setAttribute('data-manual-action',''));
    if(!original){
      close.className='arcade-guide-close';
      close.type='button';
      close.setAttribute('aria-label','关闭');
      close.addEventListener('click',leave,opts);
      heading.append(close);
    }else close.addEventListener('click',()=>finish(state),{...opts,capture:true});
    done.type='button';
    done.className='arcade-manual-done';
    done.textContent='知道了';
    done.addEventListener('click',leave,opts);
    panel.append(done);
    if(frame){
      frame.className='arcade-manual-frame';
      frame.setAttribute('aria-label',title);
      panel.before(frame);
      frame.append(panel);
      frame.showModal();
    }
    const modal=frame||dialog;
    state.modal=modal;
    state.label=modal.getAttribute('aria-label');
    if(modal.hasAttribute('aria-labelledby'))modal.removeAttribute('aria-label');
    else modal.setAttribute('aria-label',title);
    modal.addEventListener('cancel',leave,{...opts,capture:true});
    modal.addEventListener('close',()=>finish(state),opts);
    close.focus({preventScroll:true});
    panel.scrollTop=0;
    modal.scrollTop=0;
  }

  function scan(){
    if(current&&(!current.done.isConnected||!current.heading.isConnected||!current.panel.offsetWidth||
       !current.close.isConnected||current.panel.closest('[hidden]')))finish(current);
    for(const el of document.querySelectorAll(marker)){
      if(!el.offsetWidth||el.closest('[hidden]'))continue;
      if(el.matches('.arcade-guide-close'))present(el.parentElement.parentElement);
      else present(el.closest('dialog:modal')||el.closest(container));
      if(current)return;
    }
  }
  const observer=new MutationObserver(records=>{
    if(current||records.some(r=>r.target.matches?.('dialog[open],.arcade-manual,.rulebook')||
      [...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(marker)||n.querySelector(marker)))))scan();
  });
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
  scan();
})();
