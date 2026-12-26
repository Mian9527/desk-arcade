'use strict'
;(()=>{
 const H=Highrise,$=id=>document.getElementById(id)
 let timer,robot,sound=true,n=1,keys=null,save,game
 function guide(){
  const d=$('guide')||document.body.appendChild(document.createElement('dialog'))
  d.id='guide';d.setAttribute('aria-labelledby','manual')
  d.innerHTML=`<h2 id="manual">危楼承包商 · 玩法</h2>
  <h3>交楼</h3><p>一局共吊装 24 次。单人拿到 320 分就过关。对战时轮流施工，最后总分最高者获胜，同分并列。</p>
  <h3>找落点</h3><p>点左右箭头相对楼顶移动，最多偏 6 格。每次旋转 90°，白点是模块重心。虚线框是横风吹偏后的落点，越高越轻越容易偏。按住场地可左右拖动。键盘用 ← →、↑ 和空格放置。点复位撤回调整。</p>
  <h3>留个难题</h3><p>每层接缝都要托住上方所有重量。右上受力尺标出最危险的一层。菱形是上方合重心，金线是支撑范围。碰到边缘或越界就倒楼。试着把吊车重的一头转回来，或把广告牌竖起来，给下家留个窄顶。</p>
  <h3>算账</h3><p>放稳得 10 分，实际落点偏移每格加 2 分，转到 90° 或 270° 再加 3 分。倒楼只扣本次操作者 15 分，下一位从地基重建。好友房需 2～4 人各用自己的设备，掉线后 30 秒内可回座。</p>
  <h3>倒楼复盘</h3><p>放置前可看放稳收益或失稳层。单人倒楼后可回退练习，改前一手再试同一块，不记分也不写回放。终局列出让下一块 52 种落法全部失稳的操作。</p>
  <button id="got">知道了</button>`
  $('got').onclick=()=>d.close()
  d.showModal();ArcadeSolo.guide('#manual',()=>d.close());d.scrollTop=0
 }
 // Follow the roof, with a separate overview for lower joints.
 function scene(site,trial,fall,dropping=false){
  const built=fall?site.last.fallen:site.tower
  const floors=trial?[...built,trial.block]:built
  const height=floors.reduce((h,b)=>h+b.h,0)
  const reach=Math.max(13,...floors.map(b=>Math.abs(b.x)+b.w/2+1))
  const scale=trial?Math.min(24,420/(trial.block.h+7),320/(Math.abs(trial.block.x-(built.at(-1)?.x||0))+trial.block.w/2)):Math.min(330/reach,470/(height+2))
  const anchor=trial?(built.at(-1)?.x||0):0
  const baseY=trial?Math.max(515,98+(height+2)*scale):515
  const lift=trial?Math.max(2,(baseY-height*scale-98)/scale):0
  const a=trial?.weak||(fall&&site.last.weak)
  let y=0,joint=0
  const pieces=floors.map((b,i)=>{
   const [,w,h,,,color]=H.types[b.type],air=trial&&i===built.length
   if(a?.floor===i+1)joint=y
   y-=b.h
   const art=[
    '<path d="M1 1.5H7" stroke-dasharray=".85 .45" stroke-width="1.5" stroke="#fff0ae"/>',
    '<path d="M.5 1.5q.75 -1 1.5 0t1.5 0t1.5 0t1.5 0t1.5 0t1.5 0" fill="none" stroke="white" stroke-width=".28"/>',
    '<path d="M1 2.8V1.9L2 1.6 3 .7H6L7 1.7 8 2V2.8Z" fill="#ff7052"/><circle cx="2.5" cy="2.8" r=".6"/><circle cx="6.5" cy="2.8" r=".6"/>',
    '<path d="M0 2L1 0 2 2 3 0 4 2 5 0 6 2 7 0 8 2" fill="none" stroke="#673929" stroke-width=".25"/><rect x="8" width="2" height="2" fill="#513d40"/>',
    '<text x="6" y="2.3" text-anchor="middle" font-size="2.3" font-weight="900" fill="white">★ SALE ★</text>',
    '<circle cx="2" cy="2" r="1.5" fill="#fff7cc"/><path d="M2 1V2L3 2.5" stroke="#132c48" stroke-width=".25" fill="none"/>'
   ][b.type]
   return `<g transform="translate(${b.x-(air?trial.drift:0)} ${y+b.h/2-(air?lift:0)})">
    <g class="${fall?'crash':air&&dropping?'drop':''}" style="--dx:${(trial?.drift||0)}px;--dy:${lift}px">
    <g transform="rotate(${90*b.r}) translate(${-w/2} ${-h/2})">
    <rect width="${w}" height="${h}" rx=".22" fill="${color}" stroke="#162640" stroke-width=".16"/>
    <path d="M.2 .24H${w-.2}" stroke="#ffffffaa" stroke-width=".18"/>
    <rect x=".42" y=".45" width="${w-.84}" height="${h-.85}" fill="#1c3658" opacity=".35"/>${art}</g>
    ${air&&!dropping?`<path d="M-.35 -40V${-b.h/2-2}L${-b.w*.36} ${-b.h/2}M.35 -40V${-b.h/2-2}L${b.w*.36} ${-b.h/2}" stroke="#ffd06d" stroke-width=".16" fill="none"/>
    <g transform="translate(0 ${-b.h/2-2})"><rect x="-.72" y="-.55" width="1.44" height="1.1" rx=".18" fill="#ffc03b" stroke="#39283a" stroke-width=".12"/><path d="M-.6 .44L-.16 -.44M-.05 .44L.39 -.44" stroke="#4a3140" stroke-width=".26"/></g>
    <circle cx="${b.b}" r=".42" fill="white" stroke="#162640" stroke-width=".18"/>
    <path d="M0 ${b.h/2}l${trial.drift} ${lift}" stroke="white" stroke-width=".08" stroke-dasharray=".25 .25"/>
    <rect x="${trial.drift-b.w/2}" y="${lift-b.h/2}" width="${b.w}" height="${b.h}" stroke="white" stroke-dasharray=".35 .25" stroke-width=".09" fill="none"/>`:''}</g></g>`
  }).join('')
  const gust=site.gust??site.wind?.[site.step]??0
  const mini=Math.min(104/(height+1),42/reach)
  let level=0
  const overview=baseY>515?`<g transform="translate(64 523)"><rect x="-52" y="-128" width="104" height="144" rx="13" fill="#0b1e35c9"/>
  ${built.map((b,i)=>{
   level-=b.h*mini
   return '<rect x="'+((b.x-b.w/2)*mini)+'" y="'+level+'" width="'+b.w*mini+'" height="'+b.h*mini+'" fill="'+(i+1===a?.floor?'white':H.types[b.type][5])+'" stroke="#14233c" stroke-width=".5"/>'
  }).join('')}<path stroke="#ffdc9b" stroke-width="3" d="M-30 2h60"/></g>`:''
  const windFlag=trial?`<g transform="translate(26 28)"><rect width="148" height="49" rx="12" fill="#142945"/>
   <text fill="#fff2c8" font-size="23" font-weight="bold" text-anchor="middle" x="74" y="33">${gust?(gust>0?'→':'←').repeat(Math.abs(gust))+' '+Math.abs(gust)+' 级':'无风'}</text></g>`:''
  const ruler=a?`<g transform="translate(557 52)"><rect x="-143" y="-45" width="286" height="82" rx="14" fill="#11253ef2"/>
   <text x="0" y="-14" fill="white" font-size="21" text-anchor="middle">第 ${a.floor} 层 · 合重心</text>
   <path d="M-116 10H116" stroke="#ff8888" stroke-width="5"/>
   <path d="M-58 10H58" opacity="${a.right>a.left?1:0}" stroke="#ffcf5c" stroke-width="10"/>
   <path transform="translate(${Math.max(-114,Math.min(114,(a.center-(a.left+a.right)/2)*116/Math.max(.1,a.right-a.left)))} 10)" d="M0 -12L10 0 0 12 -10 0Z" fill="${(trial||site.last).points<0?'#ff7777':'#8bffda'}" stroke="#14263a" stroke-width="2"/></g>`:''

  return `<svg viewBox="0 0 720 560" aria-label="吊装现场" role="img">
  <path d="M-800 512H1520V1100H-800Z" fill="#1c2c49"/>
  <circle cx="546" cy="165" r="65" fill="#ffe3a8"/>
  <path fill="#fff7ea50" d="M-500 148H124l45 12H-500M453 185H1260v12H490M76 267h209l-58 -9H110"/>
  ${[0,1,2].map(k=>Array.from({length:49},(_,index)=>{
    const i=index-15
    const top=300+k*75+Math.sin(i*37+k*22)*66
    return `<g transform="translate(${i*42-k*13} ${top})"><path fill="${['#83648b88','#47456cbb','#1c2c49'][k]}" d="M0 500V0H12V-9H29V0H40V500Z"/><path stroke="#ffcf8a99" stroke-width="5" stroke-dasharray="4 9" d="M8 9v97M18 22v55M28 12v100"/></g>`
  }).join('')).join('')}
  <g stroke="#1a2643" stroke-width="5" fill="none" opacity=".76">
   <path d="M-65 570V131H-30V570M-189 151H111V134H-189ZM-182 134L-50 76 111 134M-65 134L-50 76 -30 134"/>
   <path d="M-65 155l35 48 -35 48 35 48 -35 48 35 48 -35 48 35 48M-30 155l-35 48 35 48 -35 48 35 48 -35 48 35 48 -35 48"/>
   <path d="M86 151V227" stroke-width="2"/><rect x="78" y="227" width="16" height="12" fill="#f5a740"/>
  </g>
  <g transform="translate(${360-anchor*scale} ${baseY}) scale(${scale})">
  <rect x="-5" width="10" height="30" fill="#112138"/><path stroke="#ffc456" stroke-width=".6" stroke-dasharray=".7 .45" d="M-5 .35H5"/>
  <g class="${trial&&!dropping&&trial.gap<.6?'sway':''}">${pieces}</g><g class="chips"></g>
  ${a?`<g transform="translate(0 ${joint})" stroke="#1a2135" stroke-width=".08"><path d="M${a.left} 0H${Math.max(a.left,a.right)}" stroke="#ffda50" stroke-width=".34"/><path fill="white" d="M${a.center} -.5l.4 .5-.4 .5-.4-.5Z"/></g>`:''}</g>${overview}${windFlag}${ruler}</svg>`
 }
 let frame
 function impact(yard,last){
  const {pose,dir,pivot,y,mass}=H.collapse(last)
  const blocks=yard.querySelectorAll('.crash'),chips=yard.querySelector('.chips')
  const count=Math.min(30,6+mass)
  chips.innerHTML=Array.from({length:count},(_,i)=>`<rect width=".22" height=".18" fill="${i%2?'#ffe3a0':'#fe8857'}"/>`).join('')
  const start=performance.now()
  let hit=false
  function tick(now){
   const t=(now-start)/1000
   blocks.forEach((el,i)=>{
    const [x,y,a]=pose(i,t)
    el.setAttribute('transform',`translate(${x} ${y}) rotate(${a})`)
   })
   Array.from(chips.children).forEach((el,i)=>{
    const u=Math.max(0,t-.12-i*.005)
    el.setAttribute('transform',`translate(${pivot+dir*(i%11-2)*u} ${Math.min(0,y-(i%7+3)*u+19*u*u)}) rotate(${i*79*u})`)
    el.setAttribute('opacity',Math.max(0,1-u))
   })
   if(t>.8&&!hit){
    hit=true
    if(sound)ArcadeKit.beep(Math.max(42,100-mass*2),.36,'triangle',.09)
   }
   if(t<1.15)frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }
 function stop(){cancelAnimationFrame(frame);clearTimeout(timer);clearTimeout(robot);keys=null}
 function paint(root,s,can,send,again,animate=true){
  stop()
  let x=0,r=0
  const practice=s.practice
  const last=s.last,done=!!s.finish
  root.classList.add('site')
  root.innerHTML=`<div class="ledger hud panel">${s.scores.map((v,i)=>`<b class="${!done&&i===s.turn?'lit':''}">${$('home')?(i?'电脑'+i:'我'):i+1+' 号'}　${v}</b>`).join('')}</div>
  <div class="yard"></div><div class="deck">
  <div class="bill">${done?'已交楼':'第 '+(s.step+1)+' / 24 次'}　${s.tower.length} 层　${last?(last.seat+1)+' 号 '+(last.points<0?'第 '+last.weak.floor+' 层倒楼 −15':'+'+last.points):s.scores.length===1?'目标 320 分':'轮流施工'}</div>
  <strong aria-live="polite"></strong>
  <div class="crane">${done?(again?'<button>再来一局</button>':''):['←','旋转','→','复位','放置'].map((v,i)=>'<button aria-label="'+(['左移','旋转','右移','复位','放置'][i])+'">'+v+'</button>').join('')}</div></div>`
  const yard=root.querySelector('.yard'),label=root.querySelector('strong'),buttons=[...root.querySelectorAll('.crane button')]
  const deck=root.querySelector('.deck'),bill=root.querySelector('.bill')
  function extra(text,fn){
   const btn=document.createElement('button')
   btn.textContent=text;btn.className='retry';btn.onclick=fn;deck.append(btn)
  }
  if(!$('home'))extra(sound?'音效开':'音效关',e=>{
   sound=!sound;e.target.textContent=sound?'音效开':'音效关'
  })
  if(done&&s.review){
   const review=document.createElement('details')
   review.innerHTML='<summary>封路复盘 · '+s.review.length+' 次</summary>'+s.review.map(m=>
    `<p>第 ${m.step} 手 · ${m.seat+1} 号将${H.types[m.type][0]}转到 ${m.r*90}°、${offset(m.x)}。下一块${H.types[m.next][0]}（${m.wind? (m.wind>0?'→':'←')+Math.abs(m.wind)+' 级':'无风'}）52 种落法全倒。</p>`).join('')
   if(!s.review.length)review.append('没有人封死下一手。')
   deck.append(review)
  }
  function offset(v){return v?(v>0?'右移':'左移')+Math.abs(v)+' 格':'居中'}
  if(practice){
   extra('退出练习 · 返回原局',practice.back)
   if(practice.switch)extra(practice.switchLabel,practice.switch)
   buttons[4].textContent=practice.previous?'试放并继续':'试放'
   buttons[4].setAttribute('aria-label',buttons[4].textContent)
  }
  function ready(){
   if(done&&again)buttons[0].disabled=false
   // Mount once per turn. Drag and rotation only redraw the projection.
   if(!practice&&again&&last?.fallen&&s.scores.length===1){
    const back=()=>paint(root,s,true,send,again,false)
    function train(previous=false,modified=null){
     const trial=H.retry(s,previous),original=H.retry(s)
     if(modified)trial.tower=modified
     const count=H.options(original).length
     const note=previous?'改前一手 · 原局下一块 '+count+'/52 可稳':
      '原局失稳于第 '+last.weak.floor+' 层（−15） · '+count+' → '+H.options(trial).length+'/52 可稳'
     const mode={back,previous,note}
     if(last.fallen.length>1){
      mode.switchLabel=previous?'重试倒楼手':'改前一手'
      mode.switch=()=>train(!previous)
     }
     paint(root,{...trial,practice:mode,scores:s.scores,step:s.step-(previous?2:1),turn:0},true,move=>{
      const t=H.check(trial,move)
      if(previous&&t.points>0)return train(false,[...trial.tower,t.block])
      root.querySelector('.bill').textContent='练习 · '+(t.points>0?'放稳 +'+t.points:'第 '+t.weak.floor+' 层失稳 −15')+' · 正式得分不变'
     },null,false)
    }
    extra('回退一手练习',()=>train())
   }
   show()
  }
  function show(){
   const t=done?null:H.check(s,{x,r})
   yard.innerHTML=scene(s,t,false)
   if(done){label.textContent=s.finish;if(again)buttons[0].onclick=again;return}
   const {block:b,points,weak,gap}=t
   if(practice)bill.textContent='练习不计分 · '+practice.note
   label.classList.toggle('danger',points<0)
   label.textContent=H.types[b.type][0]+' '+b.m+'t　'+r*90+'°　'+(x>0?'+':'')+x+' 格　'+(points<0?'第 '+weak.floor+' 层失稳 −15':'放稳 +'+points)+' · '+(weak.left>=weak.right?'无重叠':gap===0?'压线':(gap<0?'越界 ':'余量 ')+(Math.abs(gap)<.01?'<0.01':Math.abs(gap).toFixed(2))+' 格')
   yard.onpointerdown=e=>{
    if(!can||e.button!==0)return
    yard.setPointerCapture(e.pointerId)
    const start=e.clientX,origin=x
    yard.onpointermove=move=>{
     if(!yard.hasPointerCapture(move.pointerId))return
     const next=Math.max(-6,Math.min(6,origin+Math.round((move.clientX-start)/Math.max(10,yard.clientWidth/32))))
     if(next!==x){x=next;show()}
    }
   }
   buttons.forEach((btn,i)=>{
    btn.disabled=!can||i===0&&x===-6||i===2&&x===6
    btn.onclick=()=>{
     if(i===4)return send({x,r})
     if(i===3)x=r=0
     else if(i===1)r=(r+1)%4
     else x+=i-1
     show()
    }
   })
   if(can)keys=buttons
  }
  if(animate&&last&&sound)ArcadeKit.beep(last.fallen?132:440-last.block.m*12,.13,'triangle')
  if(!animate||!last||matchMedia('(prefers-reduced-motion: reduce)').matches){ready();return}
  // Replay the actual drop from its pre-action roof, including wind displacement.
  const before={...s,tower:(last.fallen||s.tower).slice(0,-1),step:s.step-1,gust:last.wind}
  yard.innerHTML=scene(before,last,false,true)
  label.textContent=H.types[last.block.type][0]+' · 吊装中'
  buttons.forEach(b=>b.disabled=true)
  timer=setTimeout(()=>{
   if(!last.fallen)return ready()
   yard.innerHTML=scene(s,null,true);label.textContent='第 '+last.weak.floor+' 层失稳 · 倒楼 −15'
   impact(yard,last);timer=setTimeout(ready,1200)
  },460)
 }
 document.addEventListener('keydown',e=>{
  if(!keys||document.querySelector('dialog[open]')||e.target.closest('input,textarea,[contenteditable]')||!keys[0].isConnected||e.altKey||e.ctrlKey)return
  const i={ArrowLeft:0,ArrowUp:1,ArrowRight:2,' ':4}[e.key]
  if(i===undefined||i===4&&e.target.closest('button')&&!e.target.closest('.crane'))return
  e.preventDefault();if(!e.repeat||i!==4)keys[i].click()
 })
 if(!$('home')){
  window.ArcadeRender=({g,can,submit,prev})=>{
   $('console').hidden=true;$('field').hidden=false
   paint($('field'),{...g.site,finish:g.finish},can,data=>submit('answer',{data}),null,prev?.game?.step!==g.step)
  }
  Object.assign(window.ArcadeRender,{guide,stop,waitingLabel:'等待其他承包商加入'})
  return
 }
 const entry=ArcadeRoomEntry
 entry.decorate();entry.facePicker(document.querySelector('.faceBtn'))
 $('nick').value=entry.nickname()
 $('multiplayer').onclick=()=>{const name=$('nick').value.trim();if(name)entry.launch(name);else $('nick').reportValidity()}
 $('join').onclick=()=>entry.join({name:$('nick').value,submit:entry.launch})
 $('rules').onclick=guide
 $('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'音效开':'音效关';$('sound').setAttribute('aria-pressed',sound)}
 const choices=document.querySelectorAll('[data-n]')
 choices.forEach(btn=>btn.onclick=()=>{n=+btn.dataset.n;choices.forEach(b=>b.setAttribute('aria-pressed',b===btn))})
 function start(){
  stop()
  const s=game=H.start(n)
  save=MatchSteps.local('highrise',n===1?'solo':'bot')
  $('home').hidden=true;$('play').hidden=false
  $('return').textContent='‹ 菜单'
  ArcadeSolo.active(true)
  ArcadeSolo.track('board',()=>({index:s.id,step:s.step,scores:s.scores,over:!!s.finish,winner:s.winner,won:s.winner===0}))
  function next(move){
   if(move)H.place(s,move)
   H.record(s,save)
   paint($('site'),s,!s.turn,next,start)
   if(!s.finish&&s.turn)robot=setTimeout(()=>next(H.bot(s)),s.last.fallen?2250:1500)
  }
  next()
 }
 $('start').onclick=start
 $('return').onclick=e=>{
  if(!game)return
  e.preventDefault();stop();ArcadeSolo.active(false)
  game=null;$('play').hidden=true;$('home').hidden=false;$('return').textContent='‹ 返回街机厅'
 }
 $('records').onclick=async()=>{
  const d=document.body.appendChild(document.createElement('dialog'))
  d.className='films';d.setAttribute('aria-label','本机回放')
  d.innerHTML='<form method="dialog"><button>关闭</button> <select aria-label="选择对局"></select></form><div></div><input type="range" min="0" aria-label="步骤"><output></output>'
  d.onclose=()=>d.remove();d.showModal()
  const list=d.querySelector('select'),slider=d.querySelector('input'),body=d.querySelector('div'),out=d.querySelector('output')
  try{
   for(const row of (await MatchSteps.list('highrise')).reverse())list.add(new Option(new Date(row.at).toLocaleString()+(row.mode==='solo'?' 单人':' 人机'),row.id))
   if(!list.length){slider.hidden=list.hidden=true;out.textContent='还没有本机记录';return}
   list.onchange=async()=>{
    try{
     const f=await MatchSteps.read(list.value)
     slider.max=f.last.seq;slider.value=0;slider.hidden=false
     slider.oninput=()=>{
      const s=f.frames[+slider.value].state.site
      paint(body,s,false,null,null,false)
      out.textContent=s.step+' / '+f.last.seq+(f.complete?'':' · 中断于第 '+f.last.seq+' 步')
     }
     slider.oninput()
    }catch{slider.hidden=true;body.replaceChildren();out.textContent='记录缺失或版本不符'}
   }
   list.onchange()
  }catch{out.textContent='无法读取本机记录'}
 }
})()
