'use strict'
// The room only sends the hidden chart to its setter.
function mountProbeChart(host,{online=false,send,notice,tone=()=>{},next}){
  host.innerHTML=`  <div class="layout">
      <div id="map" aria-label="推理盘">
        <svg id="beam" viewBox="-1.5 -1.5 7 7" aria-hidden="true"></svg>
      </div>
      <div class="panel console">
        <div class="modeBar">
          <h2 id="mode"></h2>
          <button class="btn" id="answer">查看答案</button>
        </div>
        <div id="tools"></div>
        <p id="tip" role="status"></p>
        <div id="fixes" hidden></div>
        <button class="primary" id="submit">提交星图</button>
        <ul id="mix" aria-label="光色合成"></ul>
        <h3 id="logTitle">探测记录</h3>
        <div class="columns muted"><span>入口</span><span>实测出口</span><span>模拟出口</span><span>比对</span></div>
        <div id="log"></div>
      </div>
    </div>`
  const $=id=>host.querySelector('#'+id)
  let game,tool,current,preview
  const colors=['#b0d5e7','#ff788e','#68adff','#e39aff','#66f7af','#ffdd72','#68f6ff','#fff']
  const symbols=['◆','●','▲']
  const hues=['无色','红','蓝','紫','绿','黄','青','白']
  for(const mask of [3,5,6,7]){
    const formula=document.createElement('li')
    formula.dataset.mask=mask
    const components=symbols.flatMap((symbol,i)=>{
      const bit=1<<i
      return mask&bit ? ['<b style="color:'+colors[bit]+'">'+symbol+hues[bit]+'</b>'] : []
    })
    formula.innerHTML=components.join(' + ')+' = <b style="color:'+colors[mask]+'">'+hues[mask]+'</b>'
    $('mix').append(formula)
  }
  const names=['绯星','澜星','翠星']
  const coord=cell=>(Math.floor(cell/5)+1)+'行'+(cell%5+1)+'列'
  const slope=flip=>flip?'＼':'／'
  function starName(id){
    return names[id%3]+(game.board.length>id%3+3?(id<3?'Ⅰ':'Ⅱ'):'')
  }
  function showFixes(){
    const box=$('fixes')
    box.replaceChildren()
    box.hidden=game.interrupted||!(game.suggestions||game.canUndo)
    if(box.hidden)return
    if(game.canUndo){
      $('tip').textContent='已调整为唯一解，确认后开始竞速。'
      button('fixes','撤销调整',()=>send(['undo']))
      return
    }
    $('tip').textContent='这张星图有多解。以下改法都能得到唯一解。'
    $('submit').hidden=true
    game.suggestions.forEach((changes,index)=>{
      const el=button('fixes','',()=>send(['apply',index]))
      const list=document.createElement('span')
      for(const {id,cell,flip} of changes){
        const from=game.board[id]
        const line=document.createElement('span')
        const label=document.createElement('b')
        label.style.color=colors[1<<(id%3)]
        label.textContent=symbols[id%3]+starName(id)+' '
        const action=cell===from.cell?' 转为 '+slope(flip):' → '+coord(cell)+(from.flip===flip?'':' '+slope(flip))
        line.append(label,coord(from.cell)+action)
        list.append(line)
      }
      const apply=document.createElement('strong')
      apply.textContent='应用'
      el.append(list,apply)
    })
  }
  function button(parent,label,act){
    const el=document.createElement('button')
    el.textContent=label
    el.onclick=act
    $(parent).append(el)
    return el
  }

  function reset(){
    tool=game.inventory?.[0]??0
    preview=null
    $('log').replaceChildren()
    $('tools').replaceChildren()
    for(const id of [...(game.inventory??game.board.keys()),-1]){
      const el=button('tools',id<0?'移除':symbols[id%3]+' '+starName(id),()=>{
        tool=tool===id?null:id
        draw()
      })
      el.style.color=id<0?'#ddd':colors[1<<(id%3)]
      el.dataset.tool=id
    }
  }
  function update(state,fresh=false){
    const previous=current
    game=state
    current=state.current
    if(fresh)reset()
    for(const n of game.log.keys()) addRecord(n)
    draw()
    if(current&&current!==previous)scrollRecord(current)
  }
  function addRecord(n){
    if($('record'+n))return
    const row=button('log','',()=>inspect(n))
    row.className='columns'
    row.id='record'+n
    $('log').prepend(row)
  }
  function scrollRecord(n){
    const row=$('record'+n), list=$('log')
    if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top
  }
  $('answer').onclick=()=>{
    preview=preview?null:{board:game.answer(),port:current}
    draw()
  }
  $('submit').onclick=()=>{
    if(preview)return
    if(online)return send([game.role==='set'?'lock':'submit'])
    if(game.won)return next()
    if(!game.submit()){
      tone(160)
      $('tip').textContent='星图尚未吻合，试试从另一侧发射。'
      return
    }
    tone(880)
    next(true)
    inspect(current??3)
  }
  function inspect(n){
    if(game.role==='waiting'||game.role==='set')return
    if(game.role==='watch'&&!preview){
      if(game.log.has(n)){current=n;draw();scrollRecord(n)}
      return
    }
    if(preview){
      preview.port=n
      draw()
      return
    }
    if(online&&!game.won)return send(['fire',n])
    current=n
    if(!game.log.has(n)){
      if(online){
        const {exit,mask}=Optics.trace(n,game.board)
        game.log.set(n,{exit,mask})
      }else game.fire(n)
      addRecord(n)
    }
    draw()
    scrollRecord(n)
    tone(480+n*15)
  }
  function place(cell){
    if(game.won||preview||game.role==='watch'||game.role==='waiting')return
    const i=game.board.findIndex(s=>s?.cell===cell)
    if(i<0&&(tool===null||tool===-1))return notice('先选择一颗镜星')
    const id=tool!==-1&&i>=0?i:tool
    if(i<0) {
      const free=game.board.findIndex((v,j)=>!v&&j!==id&&(!game.inventory||game.inventory.includes(j)))
      if(free>=0)tool=free
    }
    if(online)return send(['edit',cell,id])
    game.edit(cell,id)
    draw()
    tone(330)
  }
  function tile(x,y,label,act){
    const el=button('map',label,act)
    el.style.gridArea=(y+2)+' / '+(x+2)
    return el
  }
  const ports=Array.from({length:20},(_,i)=>{
    const n=i+1,[x,y]=Optics.port(n)
    const el=tile(x,y,n,()=>inspect(n))
    el.className='port'
    el.setAttribute('aria-label','发射 '+n)
    return el
  })
  const cells=Array.from({length:25},(_,i)=>tile(i%5,Math.floor(i/5),'',()=>place(i)))
  function signal({exit,mask}){
    const glyph=symbols.filter((_,i)=>mask&(1<<i)).join('')||'○'
    return '<span>'+exit+' <b style="color:'+colors[mask]+'">'+glyph+'</b></span>'
  }
  function draw(){
    const {won,log,role}=game
    const setting=role==='set',waiting=role==='waiting',watch=role==='watch'
    const readOnly=waiting||watch||won||!!preview||game.interrupted
    const board=preview?.board??game.board
    const active=preview?.port??current
    const ready=setting?board.some(Boolean):game.inventory?game.inventory.every(i=>board[i]):board.every(Boolean)
    if(!online)document.getElementById('count').textContent=log.size+' / 20 端口'
    $('mode').textContent=won?(online?'答案复盘 · 真实光路':'星图已还原 · 真实光路'):current?'假设光路 · '+current+' 号':'推理盘'
    $('answer').hidden=won||(online&&!watch)
    $('answer').textContent=watch?(preview?'返回旁观':'查看原图'):(preview?'返回推理':'查看答案')
    $('submit').hidden=!!preview||(online&&readOnly)
    $('tools').hidden=readOnly
    $('logTitle').hidden=$('log').hidden=host.querySelector('.columns.muted').hidden=setting||waiting
    $('logTitle').textContent=preview?'原星图的探测记录':'探测记录'
    for(const el of $('tools').children){
      const id=Number(el.dataset.tool)
      el.classList.toggle('placed',!!board[id])
      el.setAttribute('aria-pressed',id===tool)
    }
    $('tip').textContent=won?'点任意编号，复盘真实光路。':
      !current?'点击边缘编号发射第一枚探针。':
      !board.some(Boolean)?'点击空格放置镜星，对照下方记录。':'点星旋转，选星后点空格移动。'
    $('submit').disabled=!ready
    if(preview){
      $('mode').textContent=active?'答案 · '+active+' 号':'本关答案'
      $('tip').textContent='点编号查看真实光路，下方保留你的模拟结果。'
    }
    $('submit').textContent=setting?'确认出题':won&&!online?game.nextLabel:'提交星图'
    if(setting){
      $('mode').textContent='秘密摆星 · 已摆 '+board.filter(Boolean).length+' 颗'
      $('tip').textContent='任选 1–6 颗，点空格摆星，点星旋转。'
    }else if(waiting){
      $('mode').textContent='等待出题人摆星'
      $('tip').textContent='星图锁定后，点边缘编号开始探测。'
    }else if(watch){
      $('mode').textContent=preview?'出题原图':'解题者的推理盘'
      $('tip').textContent=preview?'点编号查看真实光路，仅自己可见。':'点记录查看该玩家的模拟光路。'
      $('logTitle').textContent='解题记录'
    }
    showFixes()
    if(game.interrupted){
      $('mode').textContent='竞速已结束'
      $('tip').textContent='请返回房间重新开局。'
      $('tools').hidden=$('submit').hidden=true
    }
    cells.forEach((el,i)=>{
      const id=board.findIndex(s=>s?.cell===i)
      el.className='cell'
      el.classList.toggle('selected',!readOnly&&id>=0&&id===tool)
      el.setAttribute('aria-disabled',String(readOnly))
      el.tabIndex=readOnly?-1:0
      el.style.color=id<0?'':colors[1<<(id%3)]
      el.innerHTML=id<0?'':('<i class="'+(board[id].flip?'tilt':'')+'"></i><b>'+symbols[id%3]+'</b>')
      el.setAttribute('aria-label',coord(i)+' '+(id<0?'空':starName(id)+(board[id].flip?'反斜线':'斜线')))
    })
    const echo=active?Optics.trace(active,board):null
    const measured=preview?echo:log.get(active)
    if(measured) host.style.setProperty('--echo-color',colors[measured.mask])
    for(const formula of $('mix').children){
      if(Number(formula.dataset.mask)===measured?.mask) formula.setAttribute('aria-current','true')
      else formula.removeAttribute('aria-current')
    }
    ports.forEach((el,i)=>{
      el.disabled=setting||waiting||(watch&&!preview&&!log.has(i+1))
      el.classList.toggle('used',log.has(i+1))
      el.classList.toggle('source',i+1===active)
      el.classList.toggle('echo',i+1===measured?.exit)
    })
    $('beam').replaceChildren()
    for(const [n,hit] of log){
      const sim=Optics.trace(n,game.board)
      const ok=sim.mask===hit.mask&&sim.exit===hit.exit
      const row=$('record'+n)
      row.innerHTML='<span>'+n+'</span>'+signal(hit)+signal(sim)+'<strong class="'+(ok?'good':'bad')+'">'+(ok?'✓':'×')+'</strong>'
      row.setAttribute('aria-pressed',n===active)
    }
    if(echo){
      $('beam').innerHTML=echo.path.slice(1).map(([x,y,mask],i)=>{
        const [a,b]=echo.path[i]
        return '<line x1="'+a+'" y1="'+b+'" x2="'+x+'" y2="'+y+'" stroke="'+colors[mask]+'"/>'
      }).join('')
    }
  }
  return update
}
