'use strict';
// Direct choices live beside the relevant action. The game supplies the
// selected value, including server-confirmed room settings.
window.CabinetChoice=(()=>{
  const viewport=matchMedia('(min-width:768px) and (min-height:600px)');
  function mount(before,{label,summary='',choices,value,choose}){
    const previous=before.previousElementSibling;
    const old=previous?.classList.contains('cabinetChoice')?previous:null;
    if(!viewport.matches||choices.length<2){old?.remove();return}
    const group=old||document.createElement('div');
    if(!old){
      group.className='cabinetChoice';
      group.innerHTML='<div class="choiceCaption"><span></span><span></span></div><div class="choiceItems" role="group"></div>';
      before.before(group);
    }
    const caption=group.firstElementChild,items=group.lastElementChild;
    caption.firstChild.textContent=label;
    caption.lastChild.textContent=summary;
    items.setAttribute('aria-label',label);
    while(items.children.length>choices.length)items.lastChild.remove();
    choices.forEach(([key,text],index)=>{
      let button=items.children[index];
      if(!button){button=document.createElement('button');button.type='button';items.append(button)}
      button.textContent=text;
      button.dataset.choice=key;
      button.setAttribute('aria-pressed',String(key===value));
      button.onclick=()=>{if(key!==value)choose(key)};
    });
  }
  return {viewport,mount};
})();
