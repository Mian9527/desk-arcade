'use strict'
;(()=>{
  for(const href of ['board.css','online.css']){
    const link=document.createElement('link')
    link.rel='stylesheet'
    link.href=href
    document.head.append(link)
  }
  const key='planes:private'
  const {coord,labels,dirOf,arrows}=PlaneGrid
  let local,ticker
  function save(){
    try{sessionStorage.setItem(key,JSON.stringify(local))}catch{}
  }
  function reset(){
    local=null
    try{sessionStorage.removeItem(key)}catch{}
  }
  function load(id){
    if(local?.id===id)return
    try{local=JSON.parse(sessionStorage.getItem(key))}catch{}
    if(local?.id!==id){
      local={id,draft:Planes.random(),dir:0,marks:[],marking:false}
      save()
    }
  }
  function report(index,shots){
    return index>=0?coord(index)+' '+labels[shots[index]]:''
  }
  function render({$,node,button,g,room,can,submit,notice,send}){
    clearInterval(ticker)
    const b=g.board,ended=g.phase==='end',placing=!b.outgoing,editing=placing&&!b.mine&&!ended
    load(b.id+':'+room.me)
    if(window.seatScreen&&!b.mine)local.draft=[]
    if(b.marks)local.marks=b.marks
    const field=$('field'),tools=node('div',undefined,'planeTools'),maps=node('div',undefined,'planeMaps')
    field.hidden=false
    field.className='airspace'
    field.replaceChildren(tools,maps)
    function map(title,detail,click){
      const panel=node('section'),heading=node('h3',title),grid=node('div')
      heading.append(node('small',detail))
      grid.setAttribute('aria-label',title)
      panel.append(heading,grid)
      maps.append(panel)
      return PlaneGrid.create(grid,click)
    }
    if(placing){
      $('turn').textContent=ended?'本局结束':editing?'布置机群':'等待对方布阵'
      $('prompt').textContent=editing?'点格子放机头，点飞机收回。':'已确认，双方就绪后自动开战。'
      const draw=map('我方空域','',place)
      const rotate=button('',()=>{local.dir=(local.dir+1)%4;update()})
      const clear=button('清空',()=>{local.draft=[];update()})
      const shuffle=button('随机布阵',()=>{local.draft=Planes.random();update()})
      const confirm=button('确认布阵',()=>submit('answer',{data:local.draft}),'gold')
      if(editing)tools.append(rotate,clear,shuffle,confirm)
      function update(){
        const fleet=b.mine||local.draft
        rotate.disabled=fleet.length===3
        rotate.textContent='旋转 '+arrows[local.dir]
        clear.disabled=!fleet.length
        confirm.disabled=fleet.length!==3
        $('status').textContent=ended?'布阵结束':editing?'已布阵 '+fleet.length+' / 3':'布阵已确认'
        draw(fleet,[],-1,null,editing)
        save()
      }
      function place(i){
        if(!editing)return
        const f=local.draft,index=f.findIndex(p=>p.includes(i))
        if(index>=0)local.dir=dirOf(f.splice(index,1)[0])
        else{
          if(f.length===3)return notice('先点一架飞机收回')
          const p=Planes.plane(i,local.dir)
          if(!p||!Planes.valid([...f,p]))return notice(p?'飞机不能重叠':'飞机超出边界')
          f.push(p)
        }
        update()
      }
      update()
    }else{
      local.draft=[]
      const notes=new Map(local.marks.map(item=>Array.isArray(item)?item:[item,0]))
      const palette=PlaneGrid.palette(local.ink??0,color=>{local.ink=color;save()})
      const bomb=button('攻击',()=>{local.marking=false;update()})
      const mark=button('标记机身',()=>{local.marking=true;update()})
      if(!ended)tools.append(bomb,mark,palette)
      const enemy=map('敌方空域',(b.randomSide===room.me?'随机 ':'')+report(b.last,b.outgoing),i=>{
        if(ended||b.outgoing[i])return
        if(local.marking){
          send('mark',{id:b.id,index:i,color:local.ink??0})
        }else if(can)submit('answer',{data:i})
      })
      map('我方空域',(b.randomSide===1-room.me?'随机 ':'')+report(b.received,b.incoming),()=>{})(b.mine,b.incoming,b.received,null,false)
      if(!ended){
        const clock=node('time',undefined,'planeClock')
        clock.setAttribute('role','timer')
        maps.querySelector('h3 small').before(clock)
        const deadline=Date.now()+b.ms
        const tick=()=>PlaneGrid.countdown(clock,deadline)
        tick()
        ticker=setInterval(tick,200)
      }
      function update(){
        bomb.setAttribute('aria-pressed',!local.marking)
        mark.setAttribute('aria-pressed',local.marking)
        palette.hidden=!local.marking
        $('status').textContent=ended?g.finish:local.marking?$('turn').textContent+' · 标记中':$('turn').textContent
        $('prompt').textContent='● 未命中　× 命中机身　★ 击毁机头'
        enemy(b.enemy||[],b.outgoing,b.last,notes,!ended&&(can||local.marking))
        save()
      }
      update()
    }
  }
  render.stop=()=>{
    clearInterval(ticker)
    if(document.getElementById('match').hidden)reset()
  }
  window.ArcadeRender=render
})()
