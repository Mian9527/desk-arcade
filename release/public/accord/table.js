'use strict'
;(()=>{
  // An online seat is reserved while offline, then removed on departure.
  // Only practice games (no room roster) have computer players.
  function seatInfo(b,room,i){
    const person=room.users?.find(u=>u.seat===i)
    if(room.users&&!person)return {name:room.finalNames?.[i]||'',state:'已离开'}
    const name=i===room.me?'你':person?person.name:['','灰狼','海燕','夜鹰','雪豹','赤狐'][i]
    const face=person?person.face:[0,6,5,7,2,8][i]
    const revealing=b.history.length===4
    const stopped=room.game?.phase==='end'&&!b.result
    const state=person?.online===false?'重连中':stopped?'本局结束':
      revealing?(b.shown.some(row=>row.seat===i)?'已亮牌':'待亮牌'):
      b.ready[i]?'已确认':b.chips[i]?'已选筹码':'待选'
    return {name,face,state,pending:!stopped&&!revealing&&!b.ready[i]&&person?.online!==false}
  }
  if(typeof module!=='undefined'){module.exports=seatInfo;return}

  const style=document.createElement('link')
  style.rel='stylesheet'
  style.href='style.css'
  document.head.append(style)
  document.body.classList.add('accord')

  const rounds=['底牌','翻牌','转牌','河牌']
  function card(c){
    const id=c==null?52:13*Math.floor(c/13)+(c+1)%13
    const label=c==null?'牌背':['黑桃','红心','梅花','方块'][Math.floor(c/13)]+('23456789TJQKA'[c%13].replace('T','10'))
    return '<span role="img" aria-label="'+label+'">'+Cards.legacy(id)+'</span>'
  }

  function seats(b,room){
    const n=b.chips.length,me=room.me
    const positions={3:['nw','ne'],4:['w','n','e'],5:['w','nw','ne','e'],6:['w','nw','n','ne','e']}
    return b.chips.map((chip,i)=>{
      const mine=i===me,relative=(i-me+n)%n
      const {name,face,state,pending}=seatInfo(b,room,i)
      const revealed=b.shown.find(row=>row.seat===i)
      const hand=mine?b.hand:revealed?.cards??[null,null]
      const seat=document.createElement('div')
      seat.className='agent '+(mine?'hero':positions[n][relative-1])
      if(pending)seat.classList.add('pending')
      seat.innerHTML=(face==null?'':Cards.avatar(face))+'<div class="hand">'+hand.map(card).join('')+'</div>'+
        '<div class="plate"><b></b><strong></strong><small></small></div>'
      seat.querySelector('b').textContent=(i+1)+'席'+(name?' · '+name:'')
      const label=mine?b.hint:revealed?.label
      seat.querySelector('strong').textContent=label||state
      seat.querySelector('small').textContent=label&&(!chip||b.ready[i]||room.game?.phase==='end'||state==='重连中')?state:''
      if(chip)seat.insertAdjacentHTML('beforeend','<span class="paid" data-rank="'+chip+'" aria-label="筹码 '+chip+'">'+chip+(b.ready[i]?' ✓':'')+'</span>')
      return seat
    })
  }

  window.ArcadeRender=({$,g,room,can,submit})=>{
    const b=g.board,me=room.me,r=b.history.length,ours=b.chips[me]
    const stopped=g.phase==='end'&&!b.result
    const line=stopped?'本局结束':r<1?'按牌力从弱到强选筹码':r===1?'本轮锁定 1 席和 2 席的强弱预测':
      '预测 · '+(b.history[1][0]>b.history[1][1]?'1 席强于 2 席':'2 席强于 1 席')
    const el=document.createElement('section')
    el.className='mission'
    const order=rounds.map((name,i)=>{
      const row=b.history[i]
      const text=row?row.map((_,k)=>(row.indexOf(k+1)+1)+'席').join(' ‹ '):i===r?(stopped?'已中止':'进行中'):'—'
      return '<div class="record"><b>'+name+'</b><span>'+text+'</span></div>'
    }).join('')
    el.innerHTML='<div class="felt count'+b.chips.length+'"><div class="rail"></div>'+
      '<div class="middle"><div class="intel">'+line+'</div><div class="spread">'+
      Array.from({length:5},(_,i)=>b.common[i]==null?'<i aria-label="未揭开"></i>':card(b.common[i])).join('')+
      '</div></div></div><aside><h3>行动记录</h3>'+order+'</aside>'
    const players=seats(b,room)
    const self=players.splice(me,1)[0]
    el.querySelector('.felt').append(...players)
    const log=el.querySelector('aside')
    for(const row of b.shown){
      const item=document.createElement('div')
      item.className='shown'
      item.innerHTML='<strong>'+(row.seat+1)+'席</strong>'+row.cards.map(card).join('')+'<span>'+row.label+'</span>'
      log.append(item)
    }
    const controls=document.createElement('div')
    controls.className='controls'
    function add(label,data,cls,disabled=false){
      const btn=document.createElement('button')
      btn.className=cls;btn.textContent=label;btn.disabled=disabled
      btn.onclick=()=>submit('answer',{data})
      controls.append(btn)
      return btn
    }
    if(can&&r<4){
      const tokens=document.createElement('div')
      tokens.className='tokens'
      controls.append(tokens)
      b.chips.forEach((_,i)=>{
        const owner=b.chips.indexOf(i+1)
        const btn=add(i+1,i+1,'chip')
        btn.dataset.rank=i+1
        btn.setAttribute('aria-pressed',owner===me)
        const caption=document.createElement('small')
        caption.textContent=owner===me?'我的':owner<0?'空闲':(owner+1)+'席'
        btn.append(caption)
        tokens.append(btn)
      })
      const waiting=!room.users&&ours&&b.chips.includes(0)
      add(!ours?'请先选筹码':waiting?'队友选筹中':b.ready[me]?'撤销确认':'确认排序','ok','primary',!ours||waiting)
    }else if(can)add('亮出第 '+(b.shown.length+1)+' 组底牌','show','primary')
    if(can)el.append(controls)
    if(b.result){
      const {groups,points,sorted,prediction}=b.result
      const actual=groups.map(group=>group.map(i=>(i+1)+'席').join(' = ')).join(' ‹ ')
      const chosen=b.shown.map(row=>(row.seat+1)+'席').join(' ‹ ')
      const outcome=document.createElement('section')
      outcome.className='outcome'
      outcome.setAttribute('role','status')
      outcome.innerHTML='<h3>'+['行动失败','预测命中','排序成功','完美行动'][points]+'　'+points+' / 3 分</h3>'+
        '<div>全队排序　'+chosen+'</div><div>实际牌力　'+actual+'</div>'+
        '<div>排序 '+(sorted?'正确 +2':'错误 +0')+'　预测 '+(prediction?'命中 +1':'落空 +0')+'</div>'
      el.append(outcome)
    }
    el.append(self)
    $('surface').replaceChildren($('board'),$('field'),$('table'),el)
  }
})()
