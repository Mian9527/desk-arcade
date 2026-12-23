'use strict';
(()=>{
  const $=id=>document.getElementById(id), C=Captain;
  const bearings=['西北','北','东北','西','停驻','东','西南','南','东南'];
  function guide(){
    let d=$('guide');
    if(!d){
      d=document.body.appendChild(document.createElement('dialog'));
      d.id='guide';d.setAttribute('aria-labelledby','manual');
    }
    d.innerHTML=`<h2 id="manual">迷雾舰长 · 玩法</h2>
      <h3>先找到对手</h3><p>你是青色潜艇。每轮选一个航向，再选声呐或鱼雷，最后锁定。全员锁定后先移动，再同时探测和攻击。双人 5×5、三人 6×6、四人 7×7。可停驻或向八个方向走一格，允许同格。</p>
      <h3>声呐与静默</h3><p>选声呐再点海图，探测中心和周围八格，越界部分不计。橙色圆点只向你显示本轮探到的敌舰位置，同格只显示一个点，不显示舰号。下一轮结算时清除旧点。第 3、6、9、12、15 轮全员静默，战报隐藏航向。仍可移动、探测和攻击，也会被发现或击中。</p>
      <h3>预判鱼雷落点</h3><p>点海图瞄准，再点取消。只有你能看到自己的鱼雷落点和命中结果。命中中心扣 2 点，上下左右相邻扣 1 点，射程不限，伤害叠加且不伤自己。敌舰若从 C3 斜移至 D4，射向 C3 的鱼雷就会落空。</p>
      <h3>胜负</h3><p>每舰耐久 4，归零沉没。最后幸存者胜，第 16 轮后比剩余耐久，最高并列或全部沉没算平局。</p>
      <h3>好友联机</h3><p>2～4 人，各自为战。房主开局。断线后 30 秒内刷新原标签页可回座，超时或主动离开后，存活的舰由电脑接手，已沉没的舰不会复活。</p>
      <button id="got">知道了</button>`;
    $('got').onclick=()=>d.close();
    d.showModal();
    ArcadeSolo.guide('#manual',()=>d.close());
    d.scrollTop=0;
  }
  let move=0,target=-1,scan=true;
  function reset(){move=0;target=-1;scan=true}
  function report(event,i,dirs,cell){
    if(event.move===undefined)return '';
    const prefix='<div>'+(i+1)+'号 '+dirs[event.move]+'　';
    if(event.scan){
      const result=event.echo?' '+cell(event.target)+' → '+(event.echo.map(cell).join('、')||'无回波'):'';
      return prefix+'声呐'+result+'</div>';
    }
    if(!event.hit)return prefix+'</div>';
    const hits=event.hit.map(([j,n])=>(j+1)+'号 −'+n).join('、');
    return prefix+'鱼雷 '+cell(event.target)+'　'+(hits||'落空')+'</div>';
  }
  function paint(root,v,send,again){
    const {me,hp,pos,round,locked,log,finish}=v;
    const own=pos[me],ready=!!send&&!finish&&hp[me]&&!locked[me];
    const w=v.size,moves=C.moves(w),known=C.track(v);
    const dirs=Object.fromEntries(moves.map((d,i)=>[d,bearings[i]]));
    dirs.null='航向隐藏';
    const cell=p=>'ABCDEFG'[p%w]+(1+Math.floor(p/w));
    const current=document.activeElement?.dataset.key;
    const map=Array.from({length:w*w},(_,p)=>{
      const marks=finish?pos.map((k,j)=>k===p&&j!==me?j+1:'').filter(Boolean).join('/'):
        known.includes(p)?'<span aria-label="匿名回波">●</span>':'';
      const sub=own===p?'<svg viewBox="0 0 60 28" aria-label="我舰"><path fill="currentColor" d="M4 6L16 13H24V7H30V2H39V5H34V7H38V13H46Q63 19 47 25H18L14 21L4 26Z"/></svg>':'';
      const glow=ready&&target>=0&&(scan?C.near(target,p,w):C.distance(target,p,w)<=1);
      return `<button data-key="p${p}" class="${glow?(scan?'pulse':'blast'):''}" aria-pressed="${!!ready&&target===p}" ${ready?'':'disabled'}><small>${cell(p)}</small>${sub}<b>${marks}</b></button>`;
    }).join('');
    const helm=moves.map(d=>`<button data-key="m${d}" aria-pressed="${move===d}" ${C.legal(own,d,w)?'':'disabled'}>${dirs[d]}</button>`).join('');
    root.innerHTML=`<div class="bridge"><div>
      <div class="radar" style="--size:${w}">${map}</div>
      <div class="legend">我舰 ${cell(own)}　<span>${finish?'终局舰位':'橙点为上轮匿名回波'}</span></div></div>
      <div class="orders">
      <h2 aria-live="polite">${finish||(!hp[me]?'我舰沉没 · 观战':locked[me]?'已锁定 · 等待其他舰长':round%3?'第 '+round+' 轮':'第 '+round+' 轮 · 静默（隐藏航向）')}</h2>
      ${ready?`<div class="helm">${helm}</div>
      <div class="fire"><button data-key="scan" aria-pressed="${scan}">声呐</button>
      <button data-key="fire" aria-pressed="${!scan}">鱼雷</button></div>
      <p>${scan?'点海图选择探测中心，覆盖周围九宫格':'点海图瞄准，中心 −2，十字邻格 −1'}</p>
      <button data-key="lock" ${target<0?'disabled':''}>锁定 · ${dirs[move]} + ${scan?'声呐':'鱼雷'} ${target<0?'':cell(target)}</button>`:''}
      ${finish&&again?'<button data-key="again">再来一局</button>':''}
      <div class="sonarLog">${log.map((row,i)=>'<section><b>第 '+(log.length-i)+' 轮战报</b>'+row.map((event,j)=>report(event,j,dirs,cell)).join('')+'</section>').join('')}</div>
      </div></div>`;
    root.onclick=e=>{
      const key=e.target.closest('button')?.dataset.key;
      if(!key)return;
      if(key==='again')return again();
      if(!ready)return;
      if(key==='lock')return send({move,target,round,scan});
      if(key==='scan'||key==='fire')scan=key==='scan';
      if(key[0]==='p')target=target===+key.slice(1)?-1:+key.slice(1);
      if(key[0]==='m')move=+key.slice(1);
      paint(root,v,send,again);
    };
    if(current)root.querySelector('[data-key="'+current+'"]')?.focus({preventScroll:true});
  }
  if(!$('home')){
    window.ArcadeRender=({g,prev,submit})=>{
      if(prev?.game?.round!==g.round||prev.game.phase!==g.phase)reset();
      $('field').hidden=false;
      $('console').hidden=true;
      $('turn').textContent='你是 '+(g.sea.me+1)+' 号舰';
      paint($('field'),{...g.sea,finish:g.finish},data=>submit('answer',{data}));
      if(g.order&&g.sea.locked[g.sea.me])showOrder($('field'),g.order.input,g.sea.size);
    };
    window.ArcadeRender.waitingLabel='等待其他舰长加入';
    window.ArcadeRender.guide=guide;
    return;
  }
  const entry=ArcadeRoomEntry;
  entry.decorate();entry.facePicker(document.querySelector('.faceBtn'));
  $('nick').value=entry.nickname();
  $('multiplayer').onclick=()=>{
    const n=$('nick').value.trim();
    if(n)entry.launch(n);
    else{$('nick').value='';$('nick').reportValidity()}
  };
  $('join').onclick=()=>entry.join({name:$('nick').value,submit:entry.launch});
  $('rules').onclick=guide;
  let sound=true;
  $('sound').onclick=()=>{
    sound=!sound;$('sound').textContent=sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',sound);
  };
  function screen(mode){
    const board=mode==='play'||mode==='review';
    $('home').hidden=board;$('play').hidden=!board;
    $('review').hidden=mode!=='review';
    if(mode==='modes')$('history').hidden=!archives().length;
    if(mode==='home'&&new URLSearchParams(location.search).has('solo')){location.replace('/captain/');return}
    $('rooms').hidden=$('solo').hidden=mode!=='home';
    $('modes').hidden=mode!=='modes';
    $('return').textContent=mode==='home'?'‹ 返回街机厅':mode==='play'?'‹ 菜单':'‹ 返回上一级';
    $('return').onclick=mode==='home'?back:e=>{e.preventDefault();screen(mode==='review'?'modes':'home')};
    ArcadeSolo.active(mode==='play');
  }
  let fromHall=false;
  try{
    fromHall=Date.now()-Number(sessionStorage.getItem('captain:fromHall'))<15000;
    sessionStorage.removeItem('captain:fromHall');
  }catch{}
  function back(e){
    if(fromHall&&history.length>1){
      e.preventDefault();history.back();
    }
  }
  $('return').onclick=back;
  $('solo').onclick=()=>screen('modes');
  function showOrder(root,input,w){
    const line=document.createElement('p');
    const dir=bearings[C.moves(w).indexOf(input.move)];
    line.textContent=dir+' · '+(input.scan?'声呐':'鱼雷')+' '+'ABCDEFG'[input.target%w]+(1+Math.floor(input.target/w));
    root.querySelector('.orders h2').after(line);
  }
  const prefix='captain:voyage:';
  function warning(text){
    $('saveWarning').textContent=text;
    $('saveWarning').hidden=!text;
  }
  function archives(){
    try{
      return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort().reverse();
    }catch{warning('无法读取本机回放');return []}
  }
  function fleet(s,me=0){
    $('fleet').textContent='';
    s.hp.forEach((h,i)=>{
      const label=document.createElement('span');
      label.classList.toggle('viewing',i===me);
      label.textContent=(i?i+1+'号电脑':'1号 · 玩家')+'　'+(h?'◆'.repeat(h)+'◇'.repeat(4-h):'沉没');
      $('fleet').append(label);
    });
  }
  $('history').onclick=()=>{
    screen('review');
    const select=$('voyage'),viewer=$('viewer'),seek=$('seek');
    const keys=archives(),archivesCount=keys.length;
    select.replaceChildren(...keys.map((k,i)=>{
      const time=Number(k.slice(prefix.length).split(':')[0]);
      return new Option('第 '+(archivesCount-i)+' 局 · '+new Date(time).toLocaleString(),k);
    }));
    function load(){
      warning('');
      $('sea').replaceChildren();$('fleet').replaceChildren();$('step').textContent='';
      const controls=[viewer,seek,$('prev'),$('next')];
      viewer.replaceChildren();
      controls.forEach(b=>b.disabled=true);
      try{
        const record=JSON.parse(localStorage.getItem(select.value));
        if(!record||select.value!==prefix+record.started+':'+record.id)throw Error('局号不匹配');
        const states=CaptainVoyage.restore(record);
        viewer.replaceChildren(...record.seats.map((_,i)=>new Option((i+1)+' 号舰视角',i)));
        controls.forEach(b=>b.disabled=false);
        seek.max=record.count;seek.value=0;
        function draw(){
          const i=Number(seek.value),s=states[i],me=Number(viewer.value);
          const step=record.steps[i-1];
          $('step').textContent=i+' / '+record.count+'　'+(step?(step.seat+1)+' 号锁定'+(step.phase==='resolve'?' · 同时结算':''):'开局')+
            (record.status==='partial'?' · 片段，最后记录到第 '+record.count+' 步':'');
          $('prev').disabled=i===0;$('next').disabled=i===record.count;
          fleet(s,me);
          paint($('sea'),C.view(s,me));
          if(!s.finish)$('sea').querySelector('.orders h2').textContent='第 '+s.round+' 轮 · '+(me+1)+' 号舰';
          const order=s.orders[me]||(step?.seat===me?step.input:null);
          if(order)showOrder($('sea'),order,s.size);
        }
        viewer.onchange=seek.oninput=draw;
        $('prev').onclick=()=>{seek.stepDown();draw()};
        $('next').onclick=()=>{seek.stepUp();draw()};
        draw();
      }catch(e){warning('回放不可用，'+(e instanceof SyntaxError?'记录损坏':e.message))}
    }
    select.onchange=load;load();
  };
  function start(n){
    const s=C.start(n),record=CaptainVoyage.begin(s,'solo');
    function save(){
      try{
        localStorage.setItem(prefix+record.started+':'+record.id,JSON.stringify(record));
        warning('');
      }catch{warning('本机存储不可用或已满，本局回放未完整保存')}
    }
    function submit(seat,input){
      CaptainVoyage.accept(record,s,seat,input);
      save();
    }
    save();
    window.ArcadeSolo?.track?.('board',()=>({round:s.round,scores:s.hp,over:!!s.finish}));
    screen('play');
    function render(){
      reset();
      fleet(s);
      paint($('sea'),C.view(s,0),data=>{
        submit(0,data);
        do{
          for(let i=1;i<n;i++)if(s.hp[i])submit(i,C.bot(C.view(s,i)));
        }while(!s.hp[0]&&!s.finish);
        if(sound)ArcadeKit.beep();
        render();
      },()=>start(n));
    }
    render();
  }
  if(new URLSearchParams(location.search).has('solo'))screen('modes');
  document.querySelectorAll('[data-count]').forEach(b=>b.onclick=()=>start(+b.dataset.count));
})();
