'use strict';
(() => {
  const R=Changma, $=id=>document.getElementById(id), stage=$('stage');
  const seats=[0,1,2,3], names=['一席','二席','三席','四席'];
  const modeName=n=>n===1?'一局速战':'八局茶会';
  const sign=n=>n>0?'+'+n:String(n);
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:R,names:names,me:viewer}));
  let mode='double', humans=1, s, screen='home', back='home', timer, sound=true, fast=false;
  let selected=-1, sorted=false, hint='', viewer=0, context, warned=false, replace=0;
  const slots={};
  const key=n=>'changma.v1.'+n;
  function warning(msg){
    warned=true;
    $('notice').textContent=msg;
  }
  for(const n of [1,8]){
    try{
      const raw=localStorage.getItem(key(n));
      if(raw){
        const loaded=R.load(raw);
        if(loaded?.rounds===n) slots[n]=loaded;
        else warning('旧牌谱损坏，已忽略。可重新开桌。');
      }
    }catch{ warning('无法读取本机存档，本次可在页面内续玩。'); }
  }
  function store(){
    slots[s.rounds]=s;
    try{
      localStorage.setItem(key(s.rounds),R.save(s));
      if(warned) $('notice').textContent='';
    }catch{warning('存档写入失败，请保留此页面，仍可继续打牌。');}
  }
  function tone(seq){
    if(!sound) return;
    try{
      context??=new (window.AudioContext||window.webkitAudioContext)();
      if(context.state==='suspended') context.resume().catch(()=>{});
      seq.forEach((f,i)=>{
        const t=context.currentTime+.085*i,o=context.createOscillator(),g=context.createGain();
        o.type='sine';o.frequency.setValueAtTime(f,t);
        o.frequency.exponentialRampToValueAtTime(f*.83,t+.075);
        g.gain.setValueAtTime(.0001,t);
        g.gain.exponentialRampToValueAtTime(.085,t+.006);
        g.gain.exponentialRampToValueAtTime(.0001,t+.145);
        o.connect(g);g.connect(context.destination);o.start(t);o.stop(t+.16);
      });
    }catch{}
  }
  const button=(cmd,label,cl='',other='')=>'<button data-cmd="'+cmd+'" class="'+cl+'" '+other+'>'+label+'</button>';
  const label=i=>[s.humans===1?'你':'玩家甲',s.humans===1?'阿柚':'玩家乙','小满','江舟'][i];
  const news=x=>x.replace(/@(\d)/g,(_,i)=>label(+i));
  const modeTag=()=>R.tables[s.mode].name+' · 第 '+s.round+' / '+s.rounds+' 局';
  const tile=t=>'<span class="tile mj-stone suit'+R.suit(t)+(R.rank(t)%3===2?' eye':'')+'" role="img" aria-label="'+R.name(t)+'" title="'+R.name(t)+'">'+window.MJTiles.face(R.name(t))+'</span>';
  const tiles=ts=>ts.map(tile).join('');
  const concealed='<span class="tile mj-stone back"></span>';
  function home(){
    const dbl=mode==='double';
    const resumes=[8,1].map(n=>{
      const saved=slots[n];
      if(!saved) return '';
      const ended=saved.phase==='end'&&n===saved.round;
      return button('load'+n,(ended?'查看战报':'继续'+modeName(n))+'　'+R.tables[saved.mode].name+' · '+saved.round+'/'+n+' 局','resume');
    }).join('');
    return '<div class="hero"><div class="scene"><img alt="" src="cover.webp"></div><article class="intro">'+
      '<div class="eyebrow">湘 江 夜 牌　 /　 四 人 桌</div><h1>长沙麻将</h1>'+
      '<p>二五八将 · 起手见喜 · 海底漫游</p><div class="switch">'+
      button('double','长沙双鸟',dbl?'on':'','aria-pressed="'+dbl+'"')+button('single','长沙单鸟',dbl?'':'on','aria-pressed="'+!dbl+'"')+'</div>'+
      '<div class="choice">'+(dbl?'四种起手胡，跟两鸟翻分。墙尾补，杠开两张。':'多算三同，起手不跟鸟。墙头补，杠开一张，胡后扎一鸟。')+'</div>'+
      '<div class="switch players">'+button('one','单人 · 对三家电脑',humans===1?'on':'')+button('two','同屏 · 两人轮流',humans===2?'on':'')+'</div>'+
      '<div class="start">'+button('new1','一局速战','gold')+button('new8','八局茶会')+'</div>'+resumes+
      '<small>家庭积分　·　各存一桌　·　'+button('guide','新手教学','text')+'</small></article></div>';
  }
  function rack(){
    const h=s.hands[viewer].slice();
    if(sorted) R.sort(h);
    return h;
  }
  function groupLine(i){
    return s.melds[i].map(g=>'<span class="group">'+(g.kind==='dark'&&viewer!==i?concealed.repeat(4):tiles(g.tiles))+'</span>').join('');
  }
  function seat(i){
    const active=i===s.actor;
    const pond=s.pond[i],count=s.hands[i].length;
    const facing=(i-viewer+4)%4;
    return '<section class="seat pos'+facing+(active?' lit':'')+'"><div class="person"><em>'+names[i]+'</em><strong>'+label(i)+'</strong>'+
      (s.dealer===i?'<b class="dealer">庄</b>':'')+'<span>'+sign(s.scores[i])+'</span>'+
      (s.locked[i]?'<b>锁</b>':'')+'</div>'+
      (i===viewer?'':'<div class="backs">'+concealed.repeat(count)+'<small>'+count+'</small></div>')+
      '<div class="groups">'+groupLine(i)+'</div>'+
      (s.bonuses[i].length?'<small class="bonus">'+s.bonuses[i].join(' · ')+'</small>':'')+
      '<div class="river">'+(s.lastOut[i]?.length?'<span class="seat-discard" data-front="'+facing+'" aria-label="最近出牌">'+ s.lastOut[i].map(t=>tile(t)).join('')+'</span>':'')+''+(pond.length?pond.map((t,j)=>s.pending?.from===i&&s.pending.reason!=='rob'&&j>=pond.length-s.pending.tiles.length?'<span class="hot">'+tile(t)+'</span>':tile(t)).join(''):'<small>牌河</small>')+'</div></section>';
  }
  function center(){
    const p=s.pending;
    const msg=s.phase==='sea'?'海底 · '+label(s.actor)+' 选择':
      p?label(p.from)+({out:' 打出',flip:' 开杠',rob:' 加杠',sea:' 海底'})[p.reason]:
      label(s.actor)+(s.draw==='claim'?' 待出牌':' 摸牌');
    return '<div class="heart"><div class="wall">余 <b>'+s.wall.length+'</b> 张</div><div class="focus">'+
      (p?tiles(p.tiles):'<span class="seal">'+(s.phase==='sea'?'海':'湘')+'</span>')+'</div><div><strong>'+msg+
      '</strong><small>'+news(s.news[0])+'</small></div></div>';
  }
  function actionLabel(a){
    const n=a.t==null?'':R.name(a.t);
    return {pass:'过',take:'要海底',win:s.phase==='turn'?'自摸胡':'胡牌',supply:'补 '+n,kong:'开杠 '+n,
      out:'打 '+n,chi:'吃 '+(a.pair?R.sort(a.pair.concat(a.t)).map(R.rank).join('')+n[1]:''),pong:'碰 '+n}[a.type];
  }
  function waiting(h){
    if(h.length%3!==1) return '';
    const list=R.waits(h,s.melds[viewer]);
    if(!list.length) return '';
    const known=[...s.pond.flat(),...s.hands[viewer]];
    s.melds.forEach((groups,i)=>groups.forEach(g=>{if(i===viewer||g.kind!=='dark') known.push(...g.tiles);}));
    const live=list.reduce((n,t)=>n+4-known.filter(v=>v===t).length,0);
    return '听 '+list.map(R.name).join('、')+' · 未见 '+live+' 张';
  }
  function controls(){
    const h=rack(), mine=s.actor===viewer, acts=mine?R.options(s):[];
    const legal=acts.filter(a=>a.type==='out').map(a=>a.t);
    const sel=h[selected];
    const wait=waiting(h.filter((_,i)=>i!==selected));
    const cue=!mine?'等待其他牌手':s.phase==='sea'?'要牌若没胡，可能点海底炮':s.phase==='react'?'可接 '+s.pending.tiles.map(R.name).join(' / '):
      s.locked[viewer]?'已锁手，只能打摸牌或再杠':selected<0?'点牌选中，再点打出':'已选 '+R.name(sel);
    return '<div class="tools"><div class="prompt" role="status">'+(hint||cue)+(wait?'　<strong>'+wait+'</strong>':'')+'</div><div class="actions">'+
      acts.map((a,k)=>a.type==='out'?'':button('act'+k,actionLabel(a),a.type==='win'?'red':a.type==='pass'?'':'gold')).join('')+
      (legal.length?button('discard','出牌','gold',selected<0?'disabled':''):'')+
      (mine?button('hint','提示'):'')+button('sort',sorted?'分开摸牌':'理牌')+'</div></div>'+
      '<div class="rack">'+h.map((t,j)=>button('tile'+j,tile(t),(selected===j?'chosen ':'')+
        (!sorted&&j===h.length-1&&h.length%3===2&&s.draw!=='claim'?'drawn':''),
        'aria-label="'+R.name(t)+'" aria-pressed="'+(selected===j)+'" '+(legal.includes(t)?'':'disabled'))).join('')+'</div>';
  }
  function table(){
    return '<div class="desk"><div class="strip"><strong>'+modeTag()+'</strong><span>'+news(s.news[0])+'</span>'+
      button('journal','牌记')+button('speed',fast?'快打':'常速')+'</div><div class="felt">'+seats.map(seat).join('')+center()+'</div><div class="bottom">'+controls()+'</div></div>';
  }
  function result(){
    globalThis.ArcadeShowdown?.solo(s,R,names,{tiles:true,me:Math.max(0,viewer)});
    const r=s.result,done=s.round===s.rounds;
    const rank=seats.slice().sort((a,b)=>s.scores[b]-s.scores[a]);
    const best=rank.filter(i=>s.scores[i]===s.scores[rank[0]]);
    const title=r.awards.length?r.awards.map(a=>label(a.i)).join('、')+(r.from===null?'自摸':'胡牌'):'流局';
    return '<article class="result"><div class="eyebrow">'+modeTag()+'</div><h2>'+title+'</h2>'+
      (done?'<p>本桌第一　'+best.map(label).join('、')+'　'+sign(s.scores[best[0]])+' 分</p>':'<p>下局坐庄　'+label(r.dealer)+'</p>')+
      '<div class="scores">'+rank.map(i=>'<div class="'+(best.includes(i)?'lead':'')+'"><small>'+label(i)+(s.dealer===i?' · 庄':'')+'</small><b>'+sign(s.scores[i])+'</b>本局 '+sign(r.delta[i])+'</div>').join('')+'</div>'+
      '<div class="actions">'+button(done?'again':'next',done?'再来一桌':'下一局','gold')+button('home','回到菜单')+'</div>'+
      r.awards.map(a=>'<h3>'+label(a.i)+' · '+a.tags.join(' / ')+'　'+(a.big?a.big+' 项大胡':'小胡')+(r.from===null?'':' · '+label(r.from)+' 放炮')+'</h3>'+
        '<div class="showcase">'+s.melds[a.i].map(g=>'<span class="group">'+tiles(g.tiles)+'</span>').join('')+tiles(s.hands[a.i])+'<span class="hot">'+tile(a.t)+'</span></div>').join('')+
      '<div class="birds">扎鸟　'+(r.hits.map((i,j)=>tile(r.birds[j])+' → '+label(i)).join('　')||'流局无鸟')+'</div>'+
      '<h3>本局收支</h3><small>（基础分 + 庄家分）× 中鸟倍率</small>'+
      (r.rows.map(l=>'<div class="bill"><span>'+label(l.by)+' → '+label(l.to)+'</span><span>'+l.label+'</span><span>('+l.base+' + '+l.bonus+') × '+l.factor+' = <b>'+l.amount+'</b></span></div>').join('')||'<p>无人起手得分</p>')+
      (s.rounds>1?'<h3>每局成绩</h3><table><thead><tr><th>局</th>'+seats.map(i=>'<th>'+label(i)+'</th>').join('')+'</tr></thead><tbody>'+
        s.history.map((d,j)=>'<tr><td>'+(j+1)+'</td>'+d.map(n=>'<td>'+sign(n)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')+
      '<details><summary>最后十二条牌记</summary>'+journal()+'</details></article>';
  }
  const journal=()=>s.news.map(msg=>'<p>'+news(msg)+'</p>').join('');
  function panel(title,body,actions){
    return '<article class="panel"><div class="eyebrow">湘 江 夜 牌</div><h2>'+title+'</h2>'+body+'<div class="actions">'+actions+'</div></article>';
  }
  function render(){
    clearTimeout(timer);
    const playing=screen==='play';
    window.ArcadeSolo?.active(playing);
    $('bar').innerHTML=button('audio',sound?'音效开':'音效关')+
      (screen==='guide'||screen==='journal'?button('back','返回','gold'):
        (['home','play','paused'].includes(screen)?button('guide','玩法'):'')+(playing?button('pause','暂停'):''));
    stage.className=screen;
    if(screen==='home') stage.innerHTML=home();
    if(screen==='play'){
      stage.innerHTML=table();
      for(const river of stage.querySelectorAll('.river')) river.scrollTop=river.scrollHeight;
      if(s.actor>=s.humans){
        const bot=s.actor;
        timer=setTimeout(()=>{
          if(screen==='play'&&s.actor===bot&&!document.hidden) move(R.advise(R.view(s)));
        },fast?190:s.phase==='react'?440:730);
      }
    }
    if(screen==='pass') stage.innerHTML=panel('请交给 '+label(s.actor<2?s.actor:viewer),'<p>手牌已遮挡，请另一位玩家暂时移开视线。</p>',button('reveal','查看手牌','gold')+button('home','回到菜单'));
    if(screen==='paused') stage.innerHTML=panel('牌局暂停','<p>'+modeTag()+' · 进度已保留</p>',button('resume','继续对局','gold')+button('restart','重新开桌')+button('home','回到菜单'));
    if(screen==='confirm') stage.innerHTML=panel('重新开桌？','<p>将替换「'+modeName(replace)+'」的存档，另一桌不受影响。</p>',button('yes','确定开桌','gold')+button('cancel','取消'));
    if(screen==='guide'){
      stage.innerHTML=$('guide').innerHTML;
      stage.querySelector('.example').innerHTML=tiles([0,1,2,11,12,13,18,19,20,6,6,6,22,22]);
    }
    if(screen==='journal') stage.innerHTML=panel('最近牌记',journal(),button('back','返回牌桌','gold'));
    if(screen==='end') stage.innerHTML=result();
  }
  function go(page){
    screen=page;render();window.scrollTo(0,0);
  }
  function reset(){selected=-1;hint='';sorted=false;}
  function enter(protect=false){
    reset();
    if(s.phase==='end') return go('end');
    if(s.humans===2&&(protect||(s.actor<2&&s.actor!==viewer))) return go('pass');
    if(s.humans===1) viewer=0;
    if(screen==='play') render();else go('play');
  }
  function move(index){
    const before=R.options(s)[index];
    if(!before) return;
    R.step(s,index);
    store();
    tone(s.phase==='end'?[587,740,880,1175]:before.type==='out'?[400,230]:before.type==='pass'?[260]:[520,740]);
    enter(before.type==='next');
  }
  function begin(n){
    s=R.start(mode,n,humans,Math.floor(Math.random()*4294967296));
    viewer=0;store();tone([440,660,880]);enter(true);
  }
  function pause(){
    if(screen==='play'||screen==='pass'||screen==='journal') go('paused');
  }
  function refreshRack(){ stage.querySelector('.bottom').innerHTML=controls(); }
  function choose(j){
    const t=rack()[j];
    if(!R.options(s).some(a=>a.type==='out'&&a.t===t)) return;
    if(j===selected) discard();
    else{selected=j;hint='';tone([580]);refreshRack();}
  }
  function discard(){
    if(selected>=0) move(R.options(s).findIndex(a=>a.type==='out'&&a.t===rack()[selected]));
  }
  function assist(){
    const v=R.view(s),a=v.acts[R.advise(v)];
    if(!a) return;
    hint='建议'+actionLabel(a);
    if(a.type==='out'){
      selected=rack().indexOf(a.t);
      if(!waiting(rack().filter((_,i)=>i!==selected))) hint+=' · 兼顾搭子与将牌';
    }
    if(a.type==='kong') hint+=' · 会锁手';
    refreshRack();
  }
  // The shared table guards play. These panels replace the table entirely.
  function guardPanelExit(e){
    if(!['pass','paused','journal'].includes(screen)&&
       !(['guide','confirm'].includes(screen)&&back==='paused')) return;
    if(!s||s.phase==='end'||e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey) return;
    const link=e.target.closest?.('header a[href="./"]');
    if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self')) return;
    e.preventDefault();
    if(document.getElementById('arc-table-leave')) return;
    const dialog=document.createElement('dialog');
    dialog.id='arc-table-leave';
    dialog.setAttribute('aria-labelledby','arc-leave-title');
    dialog.innerHTML='<h2 id="arc-leave-title">离开牌桌？</h2><p>本局尚未结束。返回上一级会离开当前牌桌。</p>'+
      '<div><button autofocus>取消</button><button>确认离开</button></div>';
    const [cancel,exit]=dialog.querySelectorAll('button');
    cancel.onclick=()=>dialog.close();
    exit.onclick=()=>{exit.disabled=true;location.assign(link.href);};
    dialog.onclose=()=>{dialog.remove();link.focus({preventScroll:true});};
    document.body.append(dialog);
    dialog.showModal();
  }
  document.addEventListener('click',e=>{
    guardPanelExit(e);
    const el=e.target.closest?.('[data-cmd]');
    if(!el||el.disabled||(!stage.contains(el)&&!$('bar').contains(el))) return;
    const cmd=el.dataset.cmd, n=Number(cmd.at(-1));
    if(cmd==='audio'){
      sound=!sound;el.textContent=sound?'音效开':'音效关';tone([660,880]);return;
    }
    if(cmd==='guide'||cmd==='journal'){
      back=screen==='play'&&cmd==='guide'?'paused':screen;
      go(cmd);return;
    }
    if(cmd==='back') return go(back);
    if(cmd==='home') return go('home');
    if(cmd==='pause') return pause();
    if(cmd==='resume') return enter(true);
    if(cmd==='reveal'){if(s.actor<2) viewer=s.actor;return enter();}
    if(cmd==='one'||cmd==='two'){humans=cmd==='one'?1:2;return render();}
    if(cmd==='double'||cmd==='single'){mode=cmd;return render();}
    if(cmd.startsWith('load')){
      s=slots[n];mode=s.mode;humans=s.humans;viewer=0;return enter(true);
    }
    if(cmd==='restart'||cmd.startsWith('new')){
      replace=cmd==='restart'?s.rounds:n;
      const old=slots[replace];
      if(old&&!(old.phase==='end'&&old.round===replace)){back=screen;return go('confirm');}
      return begin(replace);
    }
    if(cmd==='cancel') return go(back);
    if(cmd==='yes') return begin(replace);
    if(cmd==='again') return begin(s.rounds);
    if(cmd==='next') return move(0);
    if(screen!=='play') return;
    if(cmd==='speed'){fast=!fast;return render();}
    if(cmd==='sort'){sorted=!sorted;selected=-1;hint='';return refreshRack();}
    if(s.actor!==viewer) return;
    if(cmd.startsWith('tile')) return choose(+cmd.slice(4));
    if(cmd.startsWith('act')) return move(+cmd.slice(3));
    if(cmd==='discard') discard();
    if(cmd==='hint') assist();
  });
  window.addEventListener('keydown',e=>{
    if(screen!=='play'||e.isComposing||e.repeat||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||
       e.target.closest?.('#arcade-chat,input,select,textarea,dialog,[contenteditable]')||document.querySelector('dialog[open]')) return;
    if(e.key==='Escape') return pause();
    if(s.actor!==viewer) return;
    if(e.key==='Enter'&&e.target.closest?.('button')) return;
    if(e.code==='Space'&&e.target.closest?.('button')) return;
    if(e.code==='KeyH') return assist();
    if(e.code==='Space'){
      const index=R.options(s).findIndex(a=>a.type==='pass');
      if(index>=0){e.preventDefault();move(index);}
    }
    if(e.key==='Enter'){e.preventDefault();discard();}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      const h=rack(),d=e.key==='ArrowLeft'?-1:1;
      const allowed=R.options(s).filter(a=>a.type==='out').map(a=>a.t);
      if(!allowed.length) return;
      for(let k=1;k<=h.length;k++){
        const j=((selected<0&&d<0?0:selected)+k*d+h.length)%h.length;
        if(allowed.includes(h[j])){
          selected=j;hint='';refreshRack();break;
        }
      }
    }
  });
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  render();
})();
