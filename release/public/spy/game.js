'use strict';
(()=>{
  const $=id=>document.getElementById(id),S=Spy;
  const labels={U:'↑ 上',L:'← 左',R:'右 →',D:'↓ 下',W:'等待',T:'门控',G:'夺取',J:'干扰'};
  const colors=['#57ebdb','#ff8275','#a899ff','#9cd859'];
  function guide(){
    let d=$('guide');
    if(!d){
      d=document.body.appendChild(document.createElement('dialog'));
      d.id='guide';d.setAttribute('aria-labelledby','manual');
    }
    d.innerHTML=`<h2 id="manual">同步特工 · 玩法</h2>
    <h3>夺密撤离</h3><p>在中央夺取金色文件，带回自己编号的撤离点即胜。单人随机分配编号。双人和四人从角落出发，三人从上、下、右侧中点出发。每步结束检查撤离，12 轮无人撤离则平局。</p>
    <h3>秘密编排</h3><p>点选三步，锁定前可撤销。全员锁定后逐步同步执行，每步依次处理干扰、门控、移动、夺取。等待会消耗一步。编号脚印只预演你的指令，假定其他人不动。停步仍消耗一步，撤销会同步还原闸门。单机高难电脑会开门抄近路、关门阻截，在你编排前决定行动。</p>
    <h3>干扰与门控</h3><p>每轮最多一次干扰，让上下左右邻格的对手本步失效，施放者相互免疫。门控切换邻格闸门，多人操作只切一次，有人站在门上不能关。</p>
    <h3>移动与争抢</h3><p>沿箭头走一格。墙、红色关门、边界及本步开始时有人占据的格子不可进入。多人走向同格都停下。夺取可拿脚下或上下左右邻格的文件，也能从持有者手中夺走。持有者可用夺取防守。同一步有两人或以上够得着并夺取时，全部失败，文件留在原地或原持有者手中。</p>
    <h3>好友联机</h3><p>2～4 名特工各自为战，由房主开局。掉线后 30 秒内在原标签页刷新可回座，超时或主动离开中止本局。</p>
    <button id="got">知道了</button>`;
    $('got').onclick=()=>d.close();
    d.showModal();ArcadeSolo.guide('#manual',()=>d.close());d.scrollTop=0;
  }
  function map(v,me,path=[]){
    const gates=path.at(-1)?.closed||v.closed;
    return Array.from({length:49},(_,p)=>{
      const i=v.pos.indexOf(p),h=S.homes(v.pos.length).indexOf(p);
      const base=h>=0&&h<v.pos.length;
      const cls=S.walls.includes(p)?'wall':gates.includes(p)?'shut':S.doors.includes(p)?'open':base?'exit':'';
      const file=(v.pos[v.owner]??24)===p;
      const marks=path.filter(f=>f.pos[me]===p).map(f=>{
        const stopped=['受阻','相撞'].includes(f.notes[me]);
        return `<em class="${stopped?'blocked':''}">${f.step}</em>`;
      }).join('');
      const gate=path.filter(f=>f.notes[me].endsWith('门')&&S.dist(f.pos[me],p)===1&&S.doors.includes(p));
      const note=v.notes?.[i];
      return `<div class="${cls}" style="--base:${colors[h]||'transparent'}">
        ${base?'<small>撤 '+(h+1)+'</small>':''}
        ${i<0?'':`<b style="--ink:${colors[i]}">${i===me?'我':i+1}</b>`}
        ${file?'<i aria-label="文件"></i>':''}
        ${marks?'<span class="trail">'+marks+'</span>':''}
        ${gate.length?'<span class="switch">'+gate.at(-1).step+'·'+(gates.includes(p)?'关':'开')+'</span>':''}
        ${note?'<span class="event">'+(note==='移动'?labels[v.acts[i]]:note)+'</span>':''}</div>`;
    }).join('');
  }
  let plan='',timer,playing=false,latest;
  function stop(){clearTimeout(timer);playing=false;plan=''}
  function paint(root,v,send,again,animate){
    latest=[root,v,send,again];
    if(playing)return;
    const {me,round,locked,finish,frames}=v;
    if(animate&&frames.length){
      playing=true;plan='';
      if($('result'))$('result').hidden=true;
      let index=0;
      const manual=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      function next(){
        if(index===frames.length){
          playing=false;
          if($('result'))$('result').hidden=!latest[1].finish;
          return paint(...latest);
        }
        const f=frames[index++];
        root.innerHTML=layout(f,'第 '+f.round+' 轮 · 第 '+index+' 步',report(f,false)+
          '<button data-key="advance">'+(index===frames.length?'查看结果':'下一步')+'</button>');
        root.onclick=e=>{
          if(e.target.closest('button')?.dataset.key!=='advance')return;
          clearTimeout(timer);next();
        };
        if(!manual)timer=setTimeout(next,1450);
      }
      return next();
    }
    const current=document.activeElement?.dataset.key;
    const queue=finish?'':v.mine||plan;
    const path=S.preview(v,queue);
    const header=finish||(locked[me]?'已锁定 · 等待其他特工':'第 '+round+' / 12 轮');
    const slots=[0,1,2].map(i=>{
      const note=path[i]?.notes[me],stop=note==='相撞'||note==='受阻';
      const hint=stop?'停步':note==='得手'?'可夺取':note;
      return `<span class="${stop?'blocked':''}">${i+1} · ${labels[queue[i]]||'＋'}<small>${hint||(queue[i]?'已撤离':'')}</small></span>`;
    }).join('');
    const btn=(key,title,disabled=false)=>`<button data-key="${key}" ${disabled?'disabled':''}>${title}</button>`;
    const controls=finish?(again?btn('again','再来一局'):''):`<div class="queue">${slots}</div>
      <p class="hint" aria-live="polite">本方预演 · 假设对手原地等待，红色脚印表示停步</p>
      ${locked[me]?'':`<div class="keys">${Object.entries(labels).map(([key,title])=>btn(key,title,queue.length===3||key==='J'&&queue.includes('J'))).join('')}</div>
      <div class="commit">${btn('undo','撤销',!plan)}${btn('lock','锁定三步',plan.length!==3)}</div>`}`;
    root.innerHTML=layout(v,header,controls+(frames.length?'<details><summary>行动记录</summary>'+frames.map((f,i)=>'<h4>第 '+(i+1)+' 步</h4>'+report(f)).join('')+'</details>':''),path);
    root.onclick=e=>{
      const key=e.target.closest('button')?.dataset.key;
      if(!key||playing)return;
      if(key==='again')return again();
      if(key==='lock')return send({round,plan});
      plan=key==='undo'?plan.slice(0,-1):plan+key;
      paint(root,v,send,again);
    };
    if(current)root.querySelector('[data-key="'+current+'"]')?.focus({preventScroll:true});
    function report(f,history=true){
      const custody='<p class="custody">'+(f.owner<0?'文件在中央':'文件归属 · '+(f.owner+1)+' 号')+'</p>';
      return (history?custody:'')+f.notes.map((note,i)=>`<p style="color:${colors[i]}">${i+1} 号　${labels[f.acts[i]]}　·　${note}</p>`).join('');
    }
    function layout(f,h,content,path=[]){
      return `<div class="heist"><div class="floor">${map(f,me,path)}</div>
        <section><strong>我是 ${me+1} 号　/　${f.owner<0?'文件在中央':(f.owner+1)+' 号持有文件'}</strong>
        <h2 aria-live="polite">${h}</h2>${content}</section></div>`;
    }
  }
  if(!$('home')){
    window.ArcadeRender=({g,prev,submit,room})=>{
      if(window.seatScreen)stop();
      const v={...g.mission,finish:g.finish};
      if(g.finish&&room.users.length<room.count){
        $('wait').textContent='有特工已离开，'+($('lounge').hidden?'等待房主返回房间。':'请先返回房间。');
      }
      if(!prev?.game||prev.game.phase==='end'&&!g.finish)stop();
      $('field').hidden=false;$('console').hidden=true;
      $('turn').textContent='你是 '+(v.me+1)+' 号特工';
      paint($('field'),v,data=>submit('answer',{data}),null,!window.seatScreen&&prev?.game?.phase==='play'&&
        (prev.game.round!==g.round||!!v.finish&&!!g.mission.finish));
    };
    window.ArcadeRender.waitingLabel='等待其他特工加入';
    window.ArcadeRender.guide=guide;window.ArcadeRender.stop=stop;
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
  let currentGame;
  function save(s,reason){
    const r=s.record;
    try{
      localStorage.setItem('spy:record:'+r.id,JSON.stringify({...r,interruption:r.end?undefined:{reason,step:r.steps.length}}));
    }catch{ArcadeKit.toast('本机无法保存对局记录')}
  }
  function screen(mode){stop();
    if(mode!=='play'&&currentGame){
      if(!currentGame.finish){S.conclude(currentGame,'主动退出');save(currentGame)}
      currentGame=null;
    }
    $('home').hidden=mode==='play';$('play').hidden=mode!=='play';
    if(mode==='home'&&new URLSearchParams(location.search).has('solo')){location.replace('/spy/');return}
    $('rooms').hidden=$('solo').hidden=mode!=='home';
    $('modes').hidden=mode!=='modes';
    $('return').textContent=mode==='home'?'‹ 返回街机厅':mode==='play'?'‹ 菜单':'‹ 返回上一级';
    $('return').onclick=mode==='home'?null:e=>{e.preventDefault();screen('home')};
    ArcadeSolo.active(mode==='play');
  }

  $('solo').onclick=()=>screen('modes');
  $('records').onclick=()=>{
    const d=document.body.appendChild(document.createElement('dialog'));
    d.id='review';d.setAttribute('aria-label','单机记录');
    d.innerHTML='<button id="done">关闭</button><h2>单机记录</h2><select aria-label="选择对局"></select><div id="reviewBody"></div>';
    d.onclose=()=>d.remove();
    $('done').onclick=()=>d.close();
    const list=d.querySelector('select'),body=$('reviewBody');
    d.showModal();
    try{
      const keys=Object.keys(localStorage).filter(k=>k.startsWith('spy:record:')).sort().reverse();
      list.hidden=!keys.length;
      if(!keys.length){body.textContent='还没有单机记录';return}
      for(const key of keys){
        const time=parseInt(key.slice(11).split('-')[0],36);
        list.add(new Option(new Date(time).toLocaleString(),key));
      }
      list.onchange=()=>{
        try{
          const r=S.restore(JSON.parse(localStorage.getItem(list.value)));
          let index=0;
      const manual=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          body.innerHTML='<div class="floor"></div><div class="scrub"><button>上一步</button><span></span><button>下一步</button></div><div class="readout"></div>';
          const [back,next]=body.querySelectorAll('button');
          function show(){
            const f=r.steps[index-1]||r.initial;
            back.disabled=index===0;next.disabled=index===r.steps.length;
            body.querySelector('.floor').innerHTML=map(f,r.me);
            body.querySelector('.scrub span').textContent=index+' / '+r.steps.length;
            const result=r.end?.reason||'中断 · 仅恢复到第 '+r.steps.length+' 步';
            body.querySelector('.readout').textContent=(index?'第 '+f.round+' 轮 · 第 '+f.step+' 步':'开局')+
              '　'+(f.owner<0?'文件在中央':(f.owner+1)+' 号持密')+'\n'+
              (f.acts||[]).map((act,i)=>(i+1)+' 号 '+labels[act]+' · '+f.notes[i]).join('　')+
              '\n'+result;
          }
          back.onclick=()=>{index--;show()};next.onclick=()=>{index++;show()};show();
        }catch{body.textContent='记录不完整、版本不匹配或步骤校验失败'}
      };
      list.onchange();
    }catch{body.textContent='无法访问本机记录'}
  };
  function start(n){
    ArcadeSolo.active(false);
    const me=Math.floor(Math.random()*n),s=S.start(n,me);
    currentGame=s;
    const hard=$('difficulty').value==='hard';
    save(s,'中断');
    ArcadeSolo.track('board',()=>({round:s.round,seat:me,index:s.record.id,step:s.record.steps.length,
      board:S.pack(s.record),over:!!s.finish,winner:s.record.end?.winner,
      won:s.finish&&s.winner!=null?s.winner===me:undefined,scores:s.record.end?.scores}));
    screen('play');
    $('team').innerHTML=s.pos.map((_,i)=>'<span style="color:'+colors[i]+'">'+(i+1)+' 号 · '+(i===me?'我':hard?'高难电脑':'电脑')+'</span>').join('');
    function render(animate){
      const bots=s.pos.map((_,i)=>i!==me&&!s.finish?(hard?S.hardBot:S.bot)(S.view(s,i)):null);
      paint($('mission'),S.view(s,me),data=>{
        S.submit(s,me,data);
        bots.forEach((plan,i)=>{if(i!==me)S.submit(s,i,{round:data.round,plan})});
        save(s,'中断');
        if(sound)ArcadeKit.beep();
        render(true);
      },()=>start(n),animate);
    }
    render(false);
  }
  if(new URLSearchParams(location.search).has('solo'))screen('modes');
  document.querySelectorAll('[data-count]').forEach(b=>b.onclick=()=>start(+b.dataset.count));
})();
