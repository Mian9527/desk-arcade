'use strict'
const yachtTable=(()=>{
  const style=document.createElement('link')
  style.rel='stylesheet'
  style.href='style.css'
  if(!document.querySelector('link[href="style.css"]'))document.head.append(style)
  const local=document.querySelector('#entry a.gold')
  if(local){
    const modes=document.createElement('div')
    modes.className='row'
    const bot=local.cloneNode(false)
    bot.href='./?solo=bot'
    bot.textContent='人机对战'
    local.textContent='单人挑战'
    local.replaceWith(modes)
    modes.append(local,bot)
    const sound=document.createElement('button')
    sound.textContent='音效开'
    sound.onclick=()=>{audio=!audio;sound.textContent=audio?'音效开':'音效关'}
    document.querySelector('nav').prepend(sound)
  }
  let audio=true,previous=''
  const settings=ArcadeKit.store('yacht')
  const effects=()=>settings.get('effects',true)
  const pips=['','5','19','159','1379','13579','134679']
  function face(value,turn){
    const side=document.createElement('span')
    side.className='ivory'
    side.dataset.face=value
    side.style.setProperty('--turn',turn)
    for(const pos of pips[value]){
      const pip=document.createElement('i')
      pip.style.gridArea=(1+Math.floor((pos-1)/3))+' / '+(1+(pos-1)%3)
      side.append(pip)
    }
    return side
  }
  function cube(button,value,animate){
    const die=document.createElement('span')
    die.className='cube'
    die.setAttribute('aria-hidden','true')
    die.append(face(value,'rotateY(0deg)'))
    button.append(die)
    if(!animate)return
    // Opposite faces sum to seven. Keep the result on the front at rest.
    const [right,top]=[[2,3],[6,3],[2,6],[2,1],[1,3],[5,3]][value-1]
    die.append(face(7-value,'rotateY(180deg)'),face(right,'rotateY(90deg)'),
      face(7-right,'rotateY(-90deg)'),face(top,'rotateX(90deg)'),face(7-top,'rotateX(-90deg)'))
    // Back the six rounded faces with a solid, slightly inset cube.
    for(const side of [...die.children]){
      const core=document.createElement('span')
      core.className='core'
      core.style.setProperty('--turn',side.style.getPropertyValue('--turn'))
      die.append(core)
    }
    button.classList.add('toss')
  }
  function tumble(el,sound){
    const cup=el.querySelector('.cup')
    const buttons=[...cup.children]
    if(!cup.querySelector('.toss'))return
    const bounds=cup.getBoundingClientRect()
    const size=buttons[0].offsetWidth
    const spots=buttons.map(b=>{
      const rect=b.getBoundingClientRect()
      return {x:rect.left-bounds.left+rect.width/2,y:rect.top-bounds.top+rect.height/2,
        held:b.getAttribute('aria-pressed')==='true'}
    })
    const animations=[],timers=[]
    function finish(){
      for(const id of timers)clearTimeout(id)
      for(const a of animations)a.cancel()
      for(const b of buttons){
        if(!b.classList.contains('toss'))continue
        b.classList.remove('toss')
        const die=b.firstElementChild
        die.replaceChildren(die.firstChild)
      }
      el.classList.remove('rolling')
    }
    if(!size||!cup.animate||!CSS.supports('width','1cqw')){finish();return}
    const {frames,hits,rest}=yachtRoll(spots,bounds.width,bounds.height,size)
    el.classList.add('rolling')
    buttons.forEach((b,i)=>{
      if(spots[i].held)return
      const path=[],turns=[]
      frames.forEach((row,f)=>{
        const {x,y,rx,ry}=row[i]
        const scale=1-.27*Math.min(1,f/6,Math.max(0,(rest-f)/16))
        path.push({transform:'translate('+(x-spots[i].x)+'px,'+(y-spots[i].y)+'px)'})
        // Scale all three axes together so turning a side forward never stretches it.
        turns.push({transform:`translateZ(-50cqw) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(${scale},${scale},${scale})`})
      })
      animations.push(b.animate(path,1500),b.firstElementChild.animate(turns,1500))
    })
    animations[0].onfinish=finish
    if(sound){
      let last=-.1
      for(const hit of hits){
        if(hit.time-last<.09)continue
        last=hit.time
        timers.push(setTimeout(()=>{
          if(el.isConnected)ArcadeKit.beep(hit.kind==='dice'?396:236,.048,'triangle',.035)
        },hit.time*1000))
      }
    }
    return finish
  }
  const rivalStops=new WeakMap()
  function draw(root,p,move,names,enabled=true,sound=audio,session={}){
    if(!root.firstChild){
      root.innerHTML='<div class="personal"></div><div class="opponents"></div>'
    }
    root.dataset.count=p.opponents.length+1
    const mine=root.firstChild,others=root.lastChild
    const {opponents,...own}=p
    // A rival's roll must not reset a tentative score, keyboard focus or animation.
    const key=JSON.stringify([own,enabled])
    if(mine.dataset.state!==key){
      mine.dataset.state=key
      drawMine(mine,p,move,names[p.me],enabled,sound)
    }
    if(others.childElementCount!==opponents.length){
      others.replaceChildren(...opponents.map(()=>document.createElement('section')))
    }
    opponents.forEach((other,i)=>{
      const el=others.children[i],name=names[other.seat]
      const state=JSON.stringify([p.round,other.seat,other.rolls])
      const rolled=el.dataset.roll!==state
      const holds=other.held.join(',')
      if(!el.firstChild){
        el.className='yachtDesk rival'
        el.innerHTML='<button type="button" class="wake" aria-haspopup="dialog"></button><div class="cup"></div><div class="progress"></div><div class="logbook"></div><div class="bonus"></div>'
      }
      const cup=el.querySelector('.cup')
      if(rolled||el.dataset.holds!==holds){
        rivalStops.get(el)?.()
        rivalStops.delete(el)
        if(!other.rolls){
          cup.replaceChildren()
          emptyCup(cup)
        }
        el.dataset.roll=state
        el.dataset.holds=holds
        other.dice.forEach((v,index)=>{
          const held=other.held[index]
          let die=cup.children[index]
          if(!die?.matches('button')){
            const slot=die
            die=document.createElement('button')
            die.disabled=true
            if(slot)slot.replaceWith(die)
            else cup.append(die)
          }
          die.setAttribute('aria-pressed',held)
          die.setAttribute('aria-label',v+'点'+(held?'，已保留':''))
          if(rolled&&(!held||die.dataset.value!==String(v))){
            die.dataset.value=v
            die.replaceChildren()
            cube(die,v,!held&&effects())
          }
        })
        if(rolled&&other.rolls&&effects()){
          const stop=tumble(el,false)
          if(stop)rivalStops.set(el,stop)
        }
      }
      const who=document.createElement('span')
      who.textContent=name+' '+p.scores[other.seat]+' 分'
      const last=document.createElement('small')
      last.textContent=p.last[other.seat]||''
      who.append(last)
      const inspect=el.querySelector('.wake')
      inspect.replaceChildren(who)
      inspect.setAttribute('aria-label',name+' · 查看面板')
      inspect.onclick=()=>showSheet(other.seat)
      el.querySelector('.progress').textContent=p.finish?'已结算':other.locked?'已锁分':other.rolls?'已掷 '+other.rolls+' / 3 次':'等待掷骰'
      const book=el.querySelector('.logbook')
      if(!book.children.length){
        Yacht.labels.forEach((label,i)=>{
          const line=document.createElement('span'),value=document.createElement('b')
          line.append(label,value)
          book.append(line)
        })
      }
      other.card.forEach((score,i)=>{
        book.children[i].lastChild.textContent=score===null?'—':score
      })
      el.querySelector('.bonus').textContent=bonus(other.card)
    })
    syncSheet(root,p,names,session)
  }
  let sheet,reopen,current,viewSeat
  function syncSheet(root,p,names,session){
    current={root,p,names,...session}
    if(p.ranking&&!reopen){
      reopen=document.createElement('button')
      reopen.className='yachtResults'
      reopen.textContent=p.ranking.length===1?'查看成绩':'查看排名'
      reopen.onclick=()=>showSheet(null)
      root.before(reopen)
      showSheet(null)
    }else if(!p.ranking&&reopen){
      reopen.remove()
      reopen=null
      sheet.close()
    }else if(sheet?.open)showSheet(viewSeat)
  }
  function showSheet(seat){
    const {root,p,names,room,confirmKick}=current
    if(!sheet){
      sheet=document.createElement('dialog')
      sheet.className='yachtSheet'
      sheet.setAttribute('aria-labelledby','yachtTitle')
      sheet.innerHTML='<header><h2 id="yachtTitle"></h2><button aria-label="关闭" autofocus>×</button></header><div class="yachtRows"></div><footer><button>关闭</button><button></button></footer>'
      document.body.append(sheet)
      sheet.querySelector('header button').onclick=sheet.querySelector('footer button').onclick=()=>sheet.close()
    }
    if(sheet.open&&viewSeat!==seat)sheet.close()
    viewSeat=seat
    const title=sheet.querySelector('h2'),body=sheet.querySelector('.yachtRows')
    const action=sheet.querySelector('footer button:last-child')
    body.replaceChildren()
    action.hidden=true
    action.onclick=null
    if(seat===null){
      const solo=p.ranking.length===1
      title.textContent=solo?'挑战成绩':'本局排名'
      for(const {seat,rank,score} of p.ranking){
        const row=document.createElement('div')
        row.className='yachtRank'
        if(seat===p.me)row.classList.add('self')
        if(rank===1)row.classList.add('first')
        const place=document.createElement('strong'),points=document.createElement('b'),name=document.createElement('span')
        const tied=p.ranking.filter(r=>r.rank===rank).length>1
        place.textContent=solo?'总分':(tied?'并列':'')+'第 '+rank+' 名'
        const player=room?.users.find(u=>u.seat===seat)
        name.textContent=solo?'':player?player.name+(seat===p.me?'（我）':''):names[seat]
        points.textContent=score+' 分'
        row.append(place,name,points)
        body.append(row)
      }
      if(solo)body.append(document.getElementById('best').textContent)
      const again=document.getElementById('again')
      if(again&&!again.hidden&&!again.disabled){
        action.hidden=false
        action.textContent='再来一局'
        action.onclick=()=>{sheet.close();again.click()}
      }
    }else{
      const index=p.opponents.findIndex(o=>o.seat===seat)
      if(index<0)return sheet.close()
      const rival=root.lastChild.children[index]
      title.textContent=names[seat]+' · '+p.scores[seat]+' 分'
      body.className='yachtRows rival'
      for(const selector of ['.progress','.logbook','.bonus'])body.append(rival.querySelector(selector).cloneNode(true))
      const player=room?.users.find(u=>u.seat===seat)
      if(player&&room.host&&room.game.phase!=='end'){
        action.hidden=false
        action.textContent='移出房间'
        action.onclick=()=>{sheet.close();confirmKick(player)}
      }
    }
    if(seat===null)body.className='yachtRows'
    action.classList.toggle('removePlayer',seat!==null)
    if(!sheet.open)sheet.showModal()
  }
  function emptyCup(cup){
    for(let i=0;i<5;i++){
      const space=document.createElement('span')
      space.className='emptyDie'
      space.textContent='?'
      space.setAttribute('aria-hidden','true')
      cup.append(space)
    }
  }
  function bonus(card){
    const upper=Yacht.upper(card)
    return '上区 '+upper+' / 63　'+(upper>=63?'已奖励 +35':'满额奖励 +35')
  }
  function rollLabel(rolls,allHeld){
    if(!rolls)return '掷骰'
    if(rolls===3)return '已掷三次'
    return allHeld?'全保留 · 点骰取消':'重掷 · 余 '+(3-rolls)+' 次'
  }
  function drawMine(root,p,move,name,enabled,sound){
    const {dice,held,card,rolls,round,pick,finish}=p
    const locked=pick!==null||!enabled
    const fresh=rolls>0&&previous!==round+'-'+rolls
    previous=round+'-'+rolls
    const focused=root.contains(document.activeElement)?document.activeElement.id:''
    const el=document.createElement('section')
    el.className='yachtDesk'
    el.innerHTML='<div class="wake"></div><div class="cup"></div><div class="wheel"></div><div class="logbook"></div><div class="bonus"></div>'
    const find=s=>el.querySelector('.'+s)
    function button(parent,id,text,disabled,click){
      const b=document.createElement('button')
      b.id='y-'+id
      b.textContent=text
      b.disabled=disabled
      b.onclick=()=>{
        if(id==='effects'||!el.classList.contains('rolling'))click()
      }
      find(parent).append(b)
      return b
    }
    {
      const i=p.me
      const tag=document.createElement('span')
      tag.textContent=name+'　'+p.scores[i]+' 分'
      const last=document.createElement('small')
      last.textContent=p.last[i]||''
      tag.append(last)
      find('wake').append(tag)
    }
    if(!rolls)emptyCup(find('cup'))
    if(fresh&&sound)ArcadeKit.beep(174,.07,'triangle')
    dice.forEach((v,i)=>{
      const b=button('cup','die'+i,'',locked||rolls===3,()=>move({hold:i}))
      b.setAttribute('aria-pressed',held[i])
      b.setAttribute('aria-label','保留第'+(i+1)+'枚，'+v+'点')
      b.dataset.value=v
      cube(b,v,!held[i]&&fresh&&effects())
    })
    const allHeld=held.every(Boolean)
    button('wheel','roll',rollLabel(rolls,allHeld&&!locked),locked||rolls===3||allHeld,()=>move({roll:true}))
    let chosen=pick
    const lock=button('wheel','lock',finish?'已结算':locked?'已锁分 · 等待揭晓':'选一项计分',true,()=>move({pick:chosen}))
    const scores=Yacht.points(dice)
    Yacht.labels.forEach((label,i)=>{
      const used=card[i]!==null
      const b=button('logbook','slot'+i,label,!rolls||locked||used,()=>{
        chosen=chosen===i?null:i
        for(const item of find('logbook').children)item.setAttribute('aria-pressed',item===b&&chosen!==null)
        lock.disabled=chosen===null
        lock.textContent=chosen===null?'选一项计分':'锁定 '+label+' · '+scores[i]+' 分'
        if(sound)ArcadeKit.beep(520,.04)
      })
      b.setAttribute('aria-pressed',chosen===i&&!finish)
      const value=document.createElement('b')
      value.textContent=used?'✓ '+card[i]:rolls?'+'+scores[i]:'—'
      b.append(value)
      if(used)b.className='filled'
    })
    find('bonus').textContent=bonus(card)
    let stop
    const toggle=button('bonus','effects','',false,()=>{
      const on=toggle.getAttribute('aria-pressed')!=='true'
      settings.set('effects',on)
      stop?.()
      showMode(on)
      find('cup').querySelectorAll('button').forEach((b,i)=>{
        if(held[i])return
        b.classList.remove('toss')
        b.replaceChildren()
        cube(b,dice[i],on)
      })
      if(on)stop=tumble(el,sound)
    })
    function showMode(on){
      toggle.textContent=on?'特效开':'特效关'
      toggle.setAttribute('aria-pressed',on)
      toggle.setAttribute('aria-label','掷骰特效')
    }
    showMode(effects())
    root.replaceChildren(el)
    if(fresh)stop=tumble(el,sound)
    if(focused){
      const target=document.getElementById(focused)
      ;(target?.disabled?el.querySelector('button:enabled'):target)?.focus({preventScroll:true})
    }
  }
  window.ArcadeRender=({$,room,g,can,name,submit,confirmKick})=>{
    $('console').hidden=true
    $('match').classList.add('yachtMatch')
    $('panel').hidden=g.phase!=='end'
    let root=$('deck')
    if(!root){
      root=document.createElement('div')
      root.id='deck'
      $('surface').append(root)
    }
    draw(root,g.yacht,data=>submit('answer',{data}),g.scores.map((_,i)=>i===room.me?'我':name(i)+(room.users.find(u=>u.seat===i)?.online?'':' · 离线')),can,audio,{room,confirmKick})
  }
  window.ArcadeRender.stop=()=>{
    sheet?.close()
    reopen?.remove()
    reopen=null
    current=null
  }
  return draw
})()
