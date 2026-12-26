'use strict';
(() => {
  const E=Anhui, $=id=>document.getElementById(id), root=$('root'), overlay=$('overlay');
  const desc={
    hf:['斩幺九 · 84 张','只用万筒条的二至八。任一门至少八张才能胡，缺一门另加 2 分。','仅暗杠','可七对'],
    que:['自定桌规 · 84 张','沿用八支计分，另须至少缺一门才能胡。不用预选，清一色也可以。','仅暗杠','可七对'],
    bb:['带字牌 · 136 张','万筒条加东南西北中发白。凑齐四组一对就能胡，最后十四张不摸。','可碰杠','庄家加分'],
    wh:['单风通用 · 112 张','东南西北各一张，统一记为「风」，可以互相配对碰杠。万筒条任一门须够八张。','可碰杠','压档加分']
  };
  const instructions={
    hf:'只可暗杠。七对也得够八支，四张相同可当两对。放过可胡的牌后，下次自己摸牌前不可再接同一张。最后四张各摸一次，只自摸，不出牌、不开杠。每局轮庄。',
    bb:'字牌只能配对或成刻、杠。首轮四家连续打出同样的牌且无人碰杠，算抬庄，庄给每家 1 分，流局也记。庄胡或流局连庄，闲胡轮庄。尾十四张不摸。',
    wh:'风牌不算支，不能接成顺子。最后一张照常摸打。每局轮庄。压档要只听一种牌，且能用它补齐顺子的中间一张。'
  };
  const scoring={
    hf:'底 15，最多一门超八每张 +1，缺一门 +2，清一色改加 100，双八支 +50。暗杠 +4，刻子 +1，刻子与顺子共用同种四张为活 +4，两个一样的顺子 +4。同点数超四每张 +1，达到十张改加 100。七对 +10，含一或多组四张改加 50 或 100。杠上开花总分翻倍。',
    bb:'接炮 1，自摸 2。胡家每明杠或补杠 +1，暗杠 +2。付款双方中有庄再 +1。杠上花、杠后第一打放炮均整份翻倍。',
    wh:'接炮底 4，自摸底 8，压档底再 +2。支分取最多一门张数，压档加所听点数，接炮时支分减半向上取整。明杠或补杠 +2，暗杠 +4，涉及庄家再加一份底。对对胡、通天（同门 123、456、789）、四核（同牌入刻又入顺）、混一色各 20，自摸加倍。杠开另加 20。三嘴以上、双四核、清一色、双八支、天胡统一按一交 100 代替嘴子。'
  };
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:E.names,label:name}));
  let id='hf',s=null,timer,modal='',selected=-1,sorted=true,hint='',ctx,fast=false,sound=true;
  let memoryOnly=false, damaged=false;
  const slots={};
  function read(k){
    try{return localStorage.getItem('hefei.'+k)}catch{memoryOnly=true;return null}
  }
  function write(k,x){
    try{localStorage.setItem('hefei.'+k,x)}catch{memoryOnly=true}
  }
  for(const n of [1,8]){
    const raw=read(n);
    slots[n]=E.restore(raw);
    if(raw && !slots[n])damaged=true;
  }
  sound=read('sound')!=='0';
  function persist(){slots[s.length]=s;write(s.length,E.save(s))}
  function tone(notes){
    if(!sound || !window.AudioContext)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      notes.forEach((f,i)=>{
        const o=ctx.createOscillator(),g=ctx.createGain(),start=ctx.currentTime+i*.105;
        o.type='triangle';o.frequency.setValueAtTime(f,start);
        o.frequency.exponentialRampToValueAtTime(f*.84,start+.09);
        g.gain.setValueAtTime(.001,start);g.gain.linearRampToValueAtTime(.085,start+.005);
        g.gain.exponentialRampToValueAtTime(.0001,start+.19);
        o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+.2);
      });
    }catch{}
  }
  const num=n=>n>0?'+'+n:String(n);
  const btn=(cmd,text,cls='')=>'<button class="'+cls+'" data-cmd="'+cmd+'">'+text+'</button>';
  const title=k=>E.rules[k].city+' · '+E.rules[k].title;
  const name=t=>E.label(id,t);
  const current=()=>s.history.length+Number(!s.result);
  const myTurn=()=>s && !s.result && s.turn===0 && !modal;
  const display=a=>a.replace(/\d+$/,n=>' '+name(+n));
  function tile(t,cls='',index=-1){
    const tag=index<0?'span':'button';
    const face=window.MJTiles.face(name(t));
    return '<'+tag+' class="tile mj-stone '+cls+'" title="'+name(t)+'" aria-label="'+name(t)+'" '+
      (index<0?'':'data-cmd="tile'+index+'" aria-pressed="'+(index===selected)+'"')+'>'+face+'</'+tag+'>';
  }
  function menu(){
    const d=desc[id];
    const resume=[8,1].map(n=>{
      const st=slots[n];
      if(!st || st.history.length===n)return '';
      return btn('resume'+n,'续玩 · '+title(st.id)+'　'+(n===1?'短局':'第 '+(st.history.length+1)+' / 8 局')+' ›','resume');
    }).join('');
    return `<div class="home">
      <div class="art"><div><small>三城牌谱　 /　 四人一桌</small><h1>安徽麻将</h1></div></div>
      <section class="paper">
       <div class="eyebrow">选一张桌 <span>单人对战三位电脑</span></div>
       <div class="tabs">${['hf','bb','wh'].map(k=>btn('city'+k,E.rules[k].city,k===id||k==='hf'&&id==='que'?'chosen':'')).join('')}</div>
       <h2>${E.rules[id].title}<small>${d[0]}</small></h2>
       <p>${d[1]}</p>
       <div class="tags"><span>不吃</span><span>${d[2]}</span><span>${d[3]}</span></div>
       <div class="custom">${E.rules[id].closed?btn('strict',(id==='que'?'☑':'☐')+' 必缺一门（自定）'):''}${btn('help','教学与计分 ›')}</div>
       <div class="starts">${btn('new1','单局开打','main')}${btn('new8','八局联赛','outline')}</div>
       ${resume}
       <footer>家庭娱乐积分 · 两种赛程分别自动保存</footer>
      </section></div>`;
  }
  function rack(){
    const h=s.hands[0].slice();
    if(sorted){
      const drawn=s.turn===0 && s.drawn!==null && !s.pending;
      const t=drawn?h.pop():null;
      h.sort((a,b)=>a-b);
      if(drawn)h.push(t);
    }
    return h;
  }
  function seat(p){
    const river=s.rivers[p], hot=s.last?.p===p;
    return `<section class="seat seat${p} ${s.turn===p?'turn':''}">
     <div class="who"><b>${E.names[p]}</b>${p===s.dealer?'<em>庄</em>':''}<strong>${num(s.scores[p])}</strong>
     <small>${p?s.hands[p].length+' 张':'牌河'}</small></div>
     ${p?'<div class="backs" aria-hidden="true">'+'<i class="mj-stone back"></i>'.repeat(s.hands[p].length)+'</div>':''}
     <div class="river">${(s.lastOut[p]?.length?'<span class="seat-discard" data-front="'+p+'" aria-label="最近出牌">'+ s.lastOut[p].map(t=>tile(t)).join('')+'</span>':'')}${river.map((t,i)=>tile(t,hot && i===river.length-1?'hot':'')).join('')}</div>
     <div class="melds">${s.melds[p].map(x=>'<span>'+x.kind+(p!==0 && x.kind==='暗杠'?'':' '+name(x.t))+'</span>').join('')}</div>
     </section>`;
  }
  function stats(){
    const h=rack(),m=s.melds[0],a=E.suits(h.concat(E.groups(m)));
    const r=E.rules[id];
    let str=['万','筒','条'].map((k,i)=>k+' '+a[i]).join('　');
    if(r.gate)str+='　'+(Math.max(...a.slice(0,3))>=8?'已够八支':'须够八支');
    if(r.strict)str+=' · '+(a.includes(0,0)&&a.slice(0,3).includes(0)?'已缺门':'还须缺门');
    if(!r.gate)str+='　字 '+a[3]+' · 留十四';
    return str;
  }
  function guidance(){
    if(hint)return hint;
    const h=rack(),m=s.melds[0];
    if(selected>=0)h.splice(selected,1);
    if(h.length+3*m.length===13){
      const ts=E.waits(id,h,m);
      if(ts.length){
        const seen=E.counts(s.hands[0].concat(E.visibleTiles(s,0)));
        return (selected>=0?'打出后':'')+'听 '+ts.map(t=>name(t)+'×'+(4-seen[t])).join('、')+'（未见）';
      }
    }
    return s.turn!==0?'观察牌河，等你摸牌':s.pending?'有人出牌，选择响应或过':s.phase==='sea'?'海底只摸不打':'点牌选中，再点同一张打出';
  }
  function panel(){
    const h=rack(),active=s.turn===0,canPlay=active && s.phase==='turn';
    const ops=active?E.actions(s).filter(a=>!a.startsWith('打')):[];
    const q=s.pending;
    return `<div class="board">
      <div class="ribbon"><b>${title(id)}</b><span>第 ${current()} / ${s.length} 局</span>
       ${btn('record','牌谱')}${btn('speed',fast?'快放':'常速')}</div>
      <div class="felt">
       ${[2,3,1,0].map(seat).join('')}
       <div class="hub"><small>${q?E.names[q.from]+(q.rob?' 补杠':' 打出'):active?'轮到你':E.names[s.turn]+' 思考中'}</small>
       ${q?tile(q.t,'offer'):'<strong>'+E.left(s)+'</strong>'}
       <small>${q?'余 '+E.left(s)+' 张':'可摸张数'}</small></div>
      </div>
      <div class="tray">
       <div class="strip"><span>${stats()}</span><span>${s.events[0]||'庄家先出'}</span></div>
       <div class="hand ${canPlay?'':'watch'}">${h.map((t,i)=>tile(t,(selected===i?'pick ':'')+
          (canPlay && s.drawn!==null && i===h.length-1?'drawn':''),canPlay?i:-1)).join('')}</div>
       <div class="assist" role="status">${guidance()}</div>
       <div class="tools">${btn('sort',sorted?'摸牌序':'理牌')}
       ${active?btn('hint','提示'):''}
       ${ops.map(a=>btn('act'+a,display(a),a==='胡'?'main':a==='过'?'':'gold')).join('')}
       ${canPlay?selected<0?'<button disabled>出牌</button>':btn('clear','取消选牌')+btn('play','打 '+name(h[selected]),'main'):''}
       </div>
      </div></div>`;
  }

  function ledger(){
    return '<table><thead><tr><th>本局（分）</th>'+E.names.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
      s.history.map((x,i)=>'<tr><td>'+(i+1)+' '+x.reason+'</td>'+x.delta.map(y=>'<td>'+num(y)+'</td>').join('')+'</tr>').join('')+
      '<tr><th>累计（分）</th>'+s.scores.map(y=>'<th>'+num(y)+'</th>').join('')+'</tr></tbody></table>';
  }
  function result(){
    const {w,delta,from,bill,reason,tiles,t}=s.result;
    const final=current()===s.length,won=w>=0;
    const outcome=won?E.names[w]+' · '+reason:reason;
    globalThis.ArcadeShowdown?.solo(s,E,E.names,{tiles:true,label:name,title:outcome});
    const top=Math.max(...s.scores);
    return `<section class="paper end"><div class="eyebrow">${title(id)}<span>第 ${current()} / ${s.length} 局</span></div>
      <h2>${outcome}<small>本局你 ${num(delta[0])} 分</small></h2>
      ${won?`<div class="winning">${E.without(tiles,t).sort((a,b)=>a-b).map(x=>tile(x)).join('')}${tile(t,'drawn')}</div>
      <p>${from===null?'自摸，三家各付一份':E.names[from]+' 出 '+name(t)+'，仅此家付分'}　${s.melds[w].map(x=>x.kind+name(x.t)).join(' ')}</p>
      <div class="tags">${bill.lines.map(x=>'<span>'+x[0]+' +'+x[1]+'</span>').join('')}</div>
      <p>每份 ${bill.sum} 分${bill.dealer?'，与庄家（'+E.names[s.dealer]+'）结算另加 '+bill.dealer+' 分':''}。</p>`:'<p>可摸牌已尽，本局不计杠分。</p>'}
      ${s.raised?'<p>抬庄另计，庄家给其余三家各 1 分。</p>':''}
      ${ledger()}
      ${final && s.length===8?'<h3>联赛第一 · '+E.names.filter((_,i)=>s.scores[i]===top).join('、')+'　'+num(top)+' 分</h3>':''}
      <div class="starts">${final?btn('new'+s.length,s.length===1?'再来一局':'再赛八局','main'):btn('next','下一局','main')}${btn('menu','返回选桌','outline')}</div>
    </section>`;
  }
  function dialog(){
    if(modal==='help')return `<h2>${title(id)}<small>家庭桌规则</small></h2>
     <p>四人轮流，庄家先打。自动摸牌后选一张弃掉。凑齐四组加一对就能按本桌门槛胡牌。一组可以是同门连续三张（如三四五筒），也可以是三张相同。</p>
     <p>${desc[id][1]} ${instructions[id]||instructions.hf}</p>
     <h3>有人出牌时</h3>
     <p>所有桌都可接炮，都不能吃。多人能胡时从出牌人的下家起，先胡优先。先问胡，再问碰杠。选「过」放弃当前机会。</p>
     <p>${E.rules[id].closed?'四张一样的牌可在自己摸牌后暗杠，补摸一张。':'手里有两张一样的可碰第三张，碰后直接打牌。有三张可明杠第四张。自己摸齐四张可暗杠；已有碰可补杠，别人可抢补杠胡。杠后补摸。最后一打只问胡。'}</p>
     <h3>本桌积分</h3><p>${scoring[id]||scoring.hf}</p>
     <p>自摸三家各给一份，接炮或抢杠只收出牌人一份。杠计四支，仅胡家计杠分。八局联赛累计积分最高获胜，允许并列。</p>
     <h3>操作</h3><p>点牌选中，再点同一张出牌，或点「取消选牌」重选，或用左右键选牌、回车打出。H 提示，Esc 暂停。未见数包含别人手牌与尾牌。提示只参考自己和公开的牌。</p>
     ${btn('close','知道了','main')}`;
    if(modal==='record')return '<h2>牌谱</h2>'+ledger()+'<h3>最近动作</h3><p>'+([...s.events].reverse().join('　/　')||'刚刚发牌')+'</p>'+btn('close','继续对局','main');
    if(modal==='leave')return '<h2>返回选桌？</h2><p>将离开当前牌桌，'+(memoryOnly?'本页内可续玩，关闭页面后进度丢失。':'进度已自动保存，可从选桌页续玩。')+'</p><div class="starts">'+btn('cancel','取消','outline')+btn('leave','确认离开','main')+'</div>';
    if(modal==='pause')return '<h2>暂歇片刻</h2><p>'+title(id)+' · 第 '+current()+' 局　'+(memoryOnly?'进度仅留在本页':'进度已自动保存')+'</p><div class="options">'+
      btn('close','继续对局','main')+btn('restart',s.length===8?'重开联赛':'重新开局','outline')+btn('menu','返回选桌')+'</div>';
    return '<h2>重新开局？</h2><p>将替换之前的'+(modal.endsWith('8')?'八局联赛':'单局')+'进度，另一种赛程保留。</p><div class="starts">'+btn('yes','确认重开','main')+btn('cancel','取消','outline')+'</div>';
  }
  function render(){
    clearTimeout(timer);
    const live=!!(s&&!s.result&&!modal);
    window.ArcadeSolo?.active(live);
    $('sound').textContent=sound?'音效开':'音效关';
    $('brand').textContent=s?'安徽麻将':'徽州夜话';
    $('stop').hidden=!s||!!s.result;
    $('notice').textContent=memoryOnly?'本机存储不可用，进度仅留在本页':damaged?'已忽略损坏存档':'';
    root.innerHTML=!s?menu():s.result?result():panel();
    overlay.hidden=!modal;
    root.inert=!!modal;
    document.querySelector('header').inert=!!modal;
    if(modal){
      $('sheet').innerHTML=dialog();$('sheet').scrollTop=0;$('sheet').focus({preventScroll:true});
      if(modal==='help')window.ArcadeSolo?.guide?.('#sheet>h2');
    }
    if(live && s.turn!==0)timer=setTimeout(()=>{
      if(document.hidden)return pause();
      move(E.advise(E.view(s)).a);
    },fast?135:s.phase==='react'?490:580);
  }
  function resetChoice(){hint='';selected=-1}
  function enter(st){
    s=st;id=s.id;modal='';resetChoice();persist();tone([392,523,659]);render();
  }
  function move(a){
    E.step(s,a);resetChoice();persist();
    tone(s.result?s.result.w===0?[523,659,784,1047]:[392,330,262]:a.startsWith('打')?[285]:[460,590]);
    render();
  }
  function pause(){
    if(s&&!s.result&&!modal){modal='pause';render()}
  }
  function command(c){
    if(c==='sound'){
      sound=!sound;write('sound',sound?'1':'0');tone([523]);
      $('sound').textContent=sound?'音效开':'音效关';return;
    }
    if(modal){
      if(c==='close')modal='';
      else if(c==='restart')modal='replace'+s.length;
      else if(c==='cancel')modal=s&&!s.result?'pause':'';
      else if(c==='yes')return enter(E.start(id,+modal.slice(-1)));
      else if(c==='menu' && modal==='pause')modal='leave';
      else if(c==='leave' && modal==='leave'){modal='';s=null}
      else return;
    }else if(c==='help'||c==='record')modal=c;
    else if(c==='pause')return pause();
    else if(c==='menu')s=null;
    else if(c.startsWith('city'))id=c.slice(4);
    else if(c==='strict')id=id==='que'?'hf':'que';
    else if(c.startsWith('new')){
      const n=+c.slice(-1);
      if(slots[n] && slots[n].history.length<n)modal='replace'+n;
      else return enter(E.start(id,n));
    }else if(c.startsWith('resume'))return enter(slots[+c.slice(-1)]);
    else if(c==='next')return move('下一局');
    else if(c==='sort'){sorted=!sorted;resetChoice()}
    else if(c==='speed')fast=!fast;
    else if(myTurn()){
      if(c==='clear')resetChoice();
      else if(c==='hint'){
        const x=E.advise(E.view(s));selected=x.t===undefined?-1:rack().indexOf(x.t);
        hint='建议'+display(x.a)+' · '+x.note;
      }else if(c.startsWith('tile')){
        const i=+c.slice(4);
        if(i===selected)return move('打'+rack()[i]);
        selected=i;hint='';tone([750]);
      }else if(c==='play' && selected>=0)return move('打'+rack()[selected]);
      else if(c.startsWith('act'))return move(c.slice(3));
    }
    render();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-cmd]');
    if(b && !b.disabled)command(b.dataset.cmd);
  });
  window.addEventListener('keydown',e=>{
    if(modal && modal!=='help' && e.key==='Escape' && !e.defaultPrevented && !e.repeat && !document.querySelector('dialog[open]')){
      e.preventDefault();return command(modal==='leave'||modal.startsWith('replace')?'cancel':'close');
    }
    if(!s||s.result||modal||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.repeat||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape')return pause();
    if(!myTurn())return;
    if(e.code==='KeyH')return command('hint');
    if(s.phase!=='turn')return;
    if(e.key==='Enter' && !e.target.closest?.('button,a')){
      e.preventDefault();
      if(selected>=0)return command('play');
      hint='请先点选手牌或用左右键选牌，再按回车出牌';render();
    }else if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();hint='';
      const n=rack().length;
      selected=selected<0?(e.key==='ArrowLeft'?n-1:0):(selected+n+(e.key==='ArrowLeft'?-1:1))%n;
      render();
    }
  });
  for(const ev of ['blur','arcade-pause','pagehide'])window.addEventListener(ev,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  render();
})();
