'use strict'
;(()=>{
  const $=id=>document.getElementById(id),R=Pottery,db=ArcadeKit.store('pottery')
  const canvas=$('wheel'),bookKey='collection-v1',motion=matchMedia('(prefers-reduced-motion: reduce)')
  let book=R.restore(db.get(bookKey,{})),sound=db.get('sound',true),id=0,s,row,undo,drag,phase,angle=0,frame=0
  const tone=(hz=380)=>ArcadeKit.beep(hz,.13,'sine',.046,sound)
  const order=()=>R.orders[id]
  function choice(parent,name,click){
    const b=document.createElement('button')
    b.className='btn';b.textContent=name;b.onclick=click;$(parent).append(b)
    return b
  }
  R.orders.forEach((o,i)=>choice('orders',o.name,()=>{id=i;select();tone()}))
  Wheel.colors.forEach(([name,color],i)=>{
    const b=choice('colors',name,()=>{
      s=R.dip(s,s.glaze===i?-1:i);tone(530);render()
    })
    const chip=document.createElement('i')
    chip.style.setProperty('--c',color);b.prepend(chip)
  })
  function select(){
    Array.from($('orders').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===id))
    $('start').textContent='开始拉坯 · '+order().name
    $('shelf').textContent='收藏图鉴 · '+Object.keys(book).length+' / 13'
  }
  function home(){
    stop();ArcadeSolo.active(false);select()
    $('play').hidden=$('returnHome').hidden=true
    $('home').hidden=document.querySelector('.hallReturn').hidden=false
    $('start').focus()
  }
  function start(){
    s=R.start(id);row=6;undo=[];drag=null;phase='shape'
    $('home').hidden=document.querySelector('.hallReturn').hidden=true
    $('play').hidden=$('returnHome').hidden=false
    ArcadeSolo.active(true);render();spin();canvas.focus({preventScroll:true});window.scrollTo(0,0)
  }
  function stop(){cancelAnimationFrame(frame);frame=0;drag=null}
  function spin(){
    if(frame||motion.matches||$('play').hidden||document.querySelector('dialog[open]')||s.fired)return
    let last=performance.now()
    function loop(t){
      if(t-last>=45&&!document.hidden&&!document.querySelector('dialog[open]')){
        angle+=Math.min(t-last,100)*.0016;last=t
        Wheel.draw(canvas,s,row,angle)
      }
      frame=requestAnimationFrame(loop)
    }
    frame=requestAnimationFrame(loop)
  }
  function render(){
    const o=order(),m=R.measure(s),shape=phase==='shape',dip=phase==='dip',done=s.fired
    const r=Math.round(s.r[row]),target=Math.round(o.r?.[row])
    $('title').textContent=o.name
    $('score').textContent=o.r?m.score+' 分 / 达标 '+o.goal:'自由创作'
    $('reading').textContent='第 '+(row+1)+' 层 · '+r+(o.r?' / '+target:'')
    $('shape').hidden=!shape;$('colors').hidden=!dip;$('again').hidden=!done
    $('back').hidden=!dip;$('pause').hidden=done
    $('up').disabled=row===0;$('down').disabled=row===12
    $('undo').disabled=!undo.length
    $('minus').disabled=s.r[row]<=16;$('plus').disabled=s.r[row]>=108
    $('go').hidden=done&&id===12
    $('go').disabled=dip&&s.glaze<0
    $('go').textContent=shape?'修整口沿':dip?'入窑烧制':s.win?(id===11?'自由创作':'下一张订单'):'重新拉坯'
    $('stage').textContent=shape?'壹 · 指尖拉坯':dip?'贰 · 试釉':!s.win?'出窑 · 未达标':'出窑 · '+Wheel.colors[s.glaze][0]
    let tip='沿器壁左右拖动，或点按选层后推收。'
    if(o.r)tip+=id===0&&!undo.length?'先在第 7 层放宽三次，对齐金线。':m.win?'已达标，可以修口。':r===target?'本层已合，试试第 '+(m.worst+1)+' 层。':'本层请'+(r>target?'收窄 ':'放宽 ')+Math.abs(target-r)+'。'
    else tip+='随心塑形，图鉴保留最新作品。'
    if(dip)tip='口沿已修平。'+(s.glaze<0?'选一色试釉，点同色可撤下。':'当前为'+Wheel.colors[s.glaze][0]+'釉，入窑后器型定格。')
    if(done)tip=(s.win?(book[id].score>s.score?'达标，图鉴保留更高分作品。':'已收入本机图鉴。'):'最大偏差在第 '+(m.worst+1)+' 层，试着'+(s.r[m.worst]>o.r[m.worst]?'收窄。':'放宽。'))+(o.r?' 口 / 腰 / 足实测半径 '+[0,6,12].map(i=>Math.round(s.r[i])).join(' · '):'')
    $('tip').textContent=tip
    Array.from($('colors').children).forEach((b,i)=>b.setAttribute('aria-pressed',s.glaze===i))
    Wheel.draw(canvas,s,row,angle)
  }
  function edit(delta){
    const next=R.push(s,row,delta)
    if(s===next)return
    if(!drag?.changed){
      if(undo.length>=100)undo.shift()
      undo.push(s);tone(275+row*12)
      if(drag)drag.changed=true
    }
    s=next;render()
  }
  function shift(d){row=Math.max(0,Math.min(12,row+d));render()}
  $('up').onclick=()=>shift(-1);$('down').onclick=()=>shift(1)
  $('plus').onclick=()=>edit(8);$('minus').onclick=()=>edit(-8)
  $('undo').onclick=()=>{if(undo.length){s=undo.pop();render()}}
  function point(e){
    const b=canvas.getBoundingClientRect()
    return {x:(e.clientX-b.left)*320/b.width-160,y:(e.clientY-b.top)*320/b.height}
  }
  function layer(y){return Math.max(0,Math.min(12,Math.round(12*(1+(y-261)/order().h))))}
  canvas.onpointerdown=e=>{
    if(e.button!==0||phase!=='shape'||drag)return
    const {x,y}=point(e)
    if(y<246-order().h||y>276)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x,side:x<0?-1:1};row=layer(y);render()
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const {x,y}=point(e)
    row=layer(y)
    if(x===drag.x)render()
    else edit((x-drag.x)*drag.side)
    drag.x=x
  }
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
  window.addEventListener('arcade-pause',()=>{drag=null})
  document.addEventListener('keydown',e=>{
    if($('play').hidden||document.querySelector('dialog[open]')||drag||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return
    if(e.key==='Escape'&&!s.fired){e.preventDefault();$('pause').click();return}
    if(phase!=='shape'||!e.key.startsWith('Arrow'))return
    e.preventDefault()
    const sign=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1
    if(['ArrowUp','ArrowDown'].includes(e.key))shift(sign)
    else edit(sign*(e.shiftKey?1:8))
  })
  $('back').onclick=()=>{s={...s,rim:false,glaze:-1};phase='shape';render();canvas.focus()}
  $('go').onclick=()=>{
    if(phase==='shape'){
      drag=null;s=R.trim(s);phase='dip';tone(520);render();$('colors').firstChild.focus()
    }else if(phase==='dip'){
      s=R.fire(s);phase='done';stop();tone(s.win?784:180)
      book=R.collect(book,s);db.set(bookKey,book);render();ArcadeSolo.active(false)
      if(!motion.matches)canvas.animate([{filter:'brightness(1)'},{filter:'sepia(.75) brightness(1.28)'},{filter:'none'}],850)
      $('retry').focus()
    }else{if(s.win)id++;start()}
  }
  $('shelf').onclick=()=>{
    $('pieces').replaceChildren()
    R.orders.forEach((o,i)=>{
      const f=document.createElement('figure'),v=book[i]
      if(v){
        const pic=document.createElement('canvas')
        pic.width=pic.height=300;Wheel.draw(pic,v,0,0,true);f.append(pic)
      }
      f.append(o.name+' · '+(v?Wheel.colors[v.glaze][0]+(v.score?' '+v.score+' 分':''):'未入藏'))
      $('pieces').append(f)
    })
    $('gallery').showModal()
  }
  $('pause').onclick=()=>{stop();$('break').showModal()}
  $('guideBtn').onclick=()=>{stop();$('guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')}
  $('guideClose').onclick=()=>$('guide').close()
  $('guide').onclose=$('break').onclose=spin
  $('start').onclick=$('retry').onclick=start
  $('restart').onclick=()=>{$('break').close();start()}
  $('exit').onclick=()=>{$('break').close();home()}
  $('returnHome').onclick=$('menu').onclick=home
  function audio(){ $('soundBtn').textContent=sound?'音效开':'音效关' }
  $('soundBtn').onclick=()=>{sound=!sound;db.set('sound',sound);audio();tone()}
  ArcadeSolo.track('board',()=>s&&({
    mode:order().r?'order':'free',level:id+1,phase,index:row,board:s.r.map(Math.round),
    score:R.measure(s).score,stage:s.glaze,over:s.fired,
    status:s.fired&&order().r?(s.win?'won':'lost'):phase
  }))
  select();audio()
})()
