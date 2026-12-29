export function createHud({root,controls}){
  root.innerHTML='<div class="basicBar">'+[['toggle','暂停'],['step','下一拍'],['slow','慢放'],['restart','重看'],['next','换一场'],['reset','复位']].map(([key,text])=>'<button data-key="'+key+'">'+text+'</button>').join('')+'</div>'
  const toggle=root.querySelector('[data-key=toggle]')
  let slow=false
  root.addEventListener('click',e=>{
    const key=e.target.dataset.key
    if(key==='slow'){slow=!slow;controls.speed(slow?.5:1);e.target.textContent=slow?'原速':'慢放'}
    else controls[key]?.()
  })
  return {update(ctx){
    const text=ctx.ended?'重看':ctx.paused?'继续':'暂停'
    if(toggle.textContent!==text)toggle.textContent=text
  },dispose(){}}
}
export function createVfx(){return {update(){},dispose(){}}}
