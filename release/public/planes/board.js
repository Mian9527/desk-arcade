'use strict'
const PlaneGrid=(()=>{
  const labels={miss:'未命中',hit:'命中机身',head:'击毁机头'}
  const marks={miss:'•',hit:'×',head:'★'}
  const arrows='▲▶▼◀'
  const colors=['蓝色','橙色','紫色']
  function palette(selected,onChange){
    const group=document.createElement('div')
    group.className='planePalette'
    group.setAttribute('role','group')
    group.setAttribute('aria-label','标记颜色')
    colors.forEach((color,index)=>{
      const button=document.createElement('button')
      button.type='button'
      button.dataset.ink=index
      button.title=color
      button.setAttribute('aria-label',color)
      button.setAttribute('aria-pressed',index===selected)
      button.onclick=()=>{
        for(const item of group.children)item.setAttribute('aria-pressed',item===button)
        onChange(index)
      }
      group.append(button)
    })
    return group
  }
  const coord=i=>'ABCDEFGHIJ'[i%10]+(1+Math.floor(i/10))
  const dirOf=p=>[10,-1,-10,1].indexOf(p[3]-p[0])
  function create(el,click){
    el.classList.add('planeGrid')
    const cells=[]
    for(let y=-1;y<10;y++)for(let x=-1;x<10;x++){
      const i=y*10+x
      if(x<0||y<0){
        const label=document.createElement('span')
        label.textContent=x<0?(y<0?'':y+1):'ABCDEFGHIJ'[x]
        el.append(label)
        continue
      }
      const b=document.createElement('button')
      b.onclick=()=>click(i)
      cells.push(b)
      el.append(b)
    }
    return function paint(fleet,shots=[],last=-1,notes,enabled=true,locked=false){
      el.parentElement.querySelector('.markReview')?.remove()
      const result=fleet.length&&notes?.size?Planes.review(fleet,notes.keys()):null
      const order=new Map(Array.from(notes?.keys()||[],(cell,index)=>[cell,index+1]))
      if(result){
        const summary=document.createElement('div')
        summary.className='markReview'
        summary.setAttribute('role','status')
        summary.textContent='机身标记　✓ 正确 '+result.correct.size+'　✕ 错误 '+result.wrong.size
        el.before(summary)
      }
      cells.forEach((b,i)=>{
        const p=fleet.find(a=>a.includes(i)),r=shots[i]
        const nose=p?.[0]===i,marked=!result&&!r&&notes?.has(i)
        b.className=[p?'plane color'+fleet.indexOf(p):'',r||'',last===i?'last':''].join(' ')
        b.classList.toggle('marked',!!marked)
        if(marked||result&&order.has(i)){
          b.dataset.order=order.get(i)
          b.dataset.ink=notes.get(i)
        }else{
          delete b.dataset.order
          delete b.dataset.ink
        }
        b.textContent=marks[r]||(nose?arrows[dirOf(p)]:'')
        b.setAttribute('aria-label',coord(i)+' '+(labels[r]||(marked?'已标记机身':nose?'机头':p?'机身':'空格')))
        if(b.dataset.order)b.setAttribute('aria-label',b.getAttribute('aria-label')+' 第'+b.dataset.order+'个标记 '+colors[notes.get(i)])
        if(result&&notes.has(i)){
          const correct=result.correct.has(i)
          b.classList.add(correct?'markRight':'markWrong')
          b.setAttribute('aria-label',b.getAttribute('aria-label')+(correct?' 标记正确':' 标记错误'))
        }
        b.disabled=!enabled||!!r
        b.setAttribute('aria-disabled',b.disabled||locked)
      })
    }
  }
  function countdown(el,deadline){
    const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000))
    const text=seconds+' 秒'
    if(el.textContent!==text)el.textContent=text
    el.classList.toggle('urgent',seconds<=10)
  }
  return {labels,coord,dirOf,create,arrows,palette,countdown}
})()
