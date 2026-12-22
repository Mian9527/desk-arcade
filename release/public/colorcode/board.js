'use strict';
const ColorBoard=(()=>{
  const colors=['红','金','绿','蓝','紫','橙'],marks=['♥','★','▲','◆','✚','●'];
  const ball=c=>c==null?'<i></i>':'<i class="c'+c+'" aria-label="'+colors[c]+'">'+marks[c]+'</i>';
  let previous,draft,selected;
  return (root,g,send,paused=false)=>{
    const reset=()=>{draft=Array(4).fill(null);selected=-1};
    const changed=previous!==g.revision;
    if(changed||paused)reset();
    previous=g.revision;
    root.className='cipher';
    const active=!paused&&g.acting!==false&&!g.finish&&g.history.length<g.limit;
    const rows=g.history.map(({balls,exact,other,player},i)=>
      '<button data-copy="'+i+'" '+(active?'':'disabled')+' aria-label="复制第 '+(i+1)+' 次猜测">'+
      '<small>'+(player==null?'#'+(i+1):(player+1)+'号')+'</small><span>'+balls.map(ball).join('')+'</span><b>'+exact+'</b><b>'+other+'</b></button>');
    const scroll=changed?null:root.querySelector('.ledger')?.scrollTop;
    const focused=root.contains(document.activeElement)?document.activeElement:null;
    root.innerHTML='<div class="vault">'+(g.solution?g.solution.map(ball).join(''):'<i class="secret">?</i>'.repeat(4))+'</div>'+
      '<div class="recordHead">猜测记录 <em>'+g.history.length+' / '+g.limit+'</em><small>'+(g.repeat?'允许重复':'不可重复')+'</small></div>'+
      '<div class="legend"><small>#</small><span>组合</span><b>同位</b><b>异位</b></div>'+
      '<div class="ledger">'+(rows.join('')||'<div class="empty"><span aria-hidden="true">'+[3,4,0,1].map(ball).join('')+'</span>'+(active?'选出四颗彩球，开始推理':'等待首次猜测')+'</div>')+'</div>'+
      (active?'<div class="slots">'+draft.map((c,i)=>'<button data-slot="'+i+'" aria-label="第 '+(i+1)+' 位 '+(colors[c]||'空')+'" aria-pressed="'+(selected===i)+'">'+ball(c)+'</button>').join('')+'</div>'+
      '<div class="palette">'+colors.map((name,i)=>'<button data-color="'+i+'" aria-label="'+name+'" '+((!g.repeat&&draft.includes(i))||(selected<0&&!draft.includes(null))?'disabled':'')+'>'+ball(i)+'</button>').join('')+'</div>'+
      '<div class="commit"><button data-clear>清空</button><button data-submit '+(draft.includes(null)?'disabled':'')+'>提交猜测</button></div>':
      '<strong role="status">'+(g.finish||(paused?'等待重连':'等待下一次猜测'))+'</strong>');
    const ledger=root.querySelector('.ledger');
    if(g.users){
      root.querySelector('.legend small').textContent='回合 · 玩家';
      ledger.querySelectorAll('[data-copy]').forEach((row,i)=>{
        const {player,balls,exact,other}=g.history[i];
        const user=g.users.find(u=>u.seat===player);
        const nickname=user?.name??(player+1)+' 号';
        const label=document.createElement('span');
        label.textContent=nickname;
        row.querySelector('small').replaceChildren(String(i+1),ArcadeRoomEntry.avatar(user?.face??0),label);
        row.setAttribute('aria-label', '第 '+(i+1)+' 回合，'+nickname+'，'+balls.map(c=>colors[c]).join('')+'，同位 '+exact+'，异位 '+other);
      });
    }
    ledger.scrollTop=scroll??ledger.scrollHeight;
    if(focused&&!changed){
      const key=Object.keys(focused.dataset)[0];
      if(key)root.querySelector('[data-'+key+'="'+focused.dataset[key]+'"]')?.focus({preventScroll:true});
    }
    root.onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn||btn.disabled||!active)return;
      const d=btn.dataset;
      if('copy' in d){draft=g.history[d.copy].balls.slice();selected=-1}
      if('clear' in d)reset();
      if('slot' in d){
        const i=+d.slot;
        if(selected<0)selected=i;
        else{[draft[i],draft[selected]]=[draft[selected],draft[i]];selected=-1}
      }
      if('color' in d){draft[selected<0?draft.indexOf(null):selected]=+d.color;selected=-1}
      if('submit' in d){btn.disabled=true;send({balls:draft,revision:g.revision});return}
      const key=Object.keys(d)[0];
      ColorBoard(root,g,send,paused);
      if(root.querySelector('[data-'+key+'="'+d[key]+'"]')?.disabled)
        (root.querySelector('[data-submit]:enabled')||root.querySelector('[data-color]:enabled,[data-slot]'))?.focus({preventScroll:true});
    };
  };
})();
