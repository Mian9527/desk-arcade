'use strict';
(() => {
  const E=Hainan, $=id=>document.getElementById(id), app=$('app'), panel=$('panel');
  const seats=[0,1,2,3], names=['你','阿榕','小满','海叔'], table={hai:'海口 · 有番桌',wen:'文昌 · 花台桌'};
  const rules={
    hai:'座花有番，花不加分。普通数牌杠不单独给番，保门清或留二五八做眼更稳。',
    wen:'座花有番，任何杠也有番。赢家每朵花加一台，首轮四家同打跟庄。'
  };
  const score=n=>n>0?'+'+n:String(n);
  const btn=(key,text,cls='',extra='')=>`<button class="${cls}" data-do="${key}" ${extra}>${text}</button>`;
  const key=limit=>'hainan.round.'+limit;
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>state);
  globalThis.ArcadeTable?.watch(()=>({state:state,engine:E,names:names}));
  let mode='hai',state=null,screen='menu',modal='',back='',timer,selected=-1,sorted=true,
      hint='',fast=false,audio,on=true,version=0;
  const slots={};
  function warning(msg) { $('warning').textContent=msg; }
  try {
    on=localStorage.getItem('hainan.sound')!=='off';
    for (const n of [1,16]) {
      const raw=localStorage.getItem(key(n));
      if(raw) try {
        const s=E.load(raw);
        if(s.limit!==n) throw Error();
        slots[n]=s;
      } catch { warning('有一份存档损坏，已跳过。仍可开新桌。'); }
    }
  } catch { warning('本机存储不可用，仅保留本页进度。'); }
  function write(k,v) {
    try {localStorage.setItem(k,v);}
    catch {warning('存储写入失败，仅保留本页进度。');}
  }
  function persist() {
    slots[state.limit]=state;
    write(key(state.limit),E.save(state));
  }
  function sound(kind='tap') {
    if(!on) return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const notes=kind==='win'?[523,659,784,1046]:kind==='end'?[392,294]:
        kind==='tile'?[690,430]:kind==='call'?[523,784]:[600];
      notes.forEach((f,i)=>{
        const o=audio.createOscillator(),g=audio.createGain();
        const start=audio.currentTime+i*(kind==='tile'?0.021:0.105);
        const length=kind==='tile'?0.05:0.23;
        o.type=kind==='tile'?'triangle':'sine';
        o.frequency.setValueAtTime(f,start);
        o.frequency.exponentialRampToValueAtTime(f*(kind==='tile'?.62:1),start+length);
        g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.075,start+.005);
        g.gain.exponentialRampToValueAtTime(.0001,start+length);
        o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+length);
      });
    } catch {}
  }
  function active() {
    clearTimeout(timer);
    window.ArcadeSolo?.active(screen==='play' && !modal);
    $('sound').textContent=on?'音效开':'音效关';
    $('pause').hidden=screen!=='play';
  }
  function menu() {
    screen='menu';modal='';$('shade').hidden=true;active();
    const resume=[16,1].filter(n=>slots[n]).map(n=>{
      const s=slots[n],finished=s.phase==='end';
      return btn('resume'+n,`<span>${finished?'查看结算':'继续对局'} · ${table[s.mode].split(' ')[0]}</span><small>${n===1?'短局':('第 '+(s.index+1)+' / 16 局')}　${score(s.scores[0])} 分 ›</small>`,'resume');
    }).join('');
    app.innerHTML=`<section class="menu">
      <div class="poster"><div><small>琼 岛 茶 座　 /　四 人 桌</small><h1>海南麻将</h1><span>有番接炮·无番自摸·三道互包</span></div></div>
      <div class="choices"><div class="kicker">一人对三家电脑</div><h2>选张茶桌</h2>
      ${['hai','wen'].map(m=>btn(m,`<strong>${table[m]}</strong><small>${m==='hai'?'海南通行玩法':'可选自定桌规'}</small><span>${rules[m]}</span>`,'option','aria-pressed="'+(mode===m)+'"')).join('')}
      <div class="start">${btn('new1','打一局','gold')}${btn('new16','十六局长桌')}</div>
      ${resume}<small>短局和长桌分开保存 · 仅家庭娱乐积分</small></div>
    </section>`;
  }
  function help() {
    return `<h2 id="heading">入座小册</h2>
    <h3>先试一手</h3><div class="example">${[2,3,4,9,10,11,21,22,23,31,31,31,7,7].map(t=>tile(t)).join('')}</div>
    <p>三组顺子、一组红中刻子和一对八万做眼，这手有中刻和二五八眼，可以接炮。顺子须同门连续，字牌只能凑同张。通常集齐四组和一对就能自摸。</p>
    <p>四家用 144 张牌。你先坐东庄，庄家 14 张，闲家 13 张。自动摸牌、亮花补尾。点一张牌看听口，再点同一张或按「出牌」。提示只看自己的牌和明牌，余量是未见数，可能在别人手里。</p>
    <p>按你、阿榕、小满、海叔的次序逆时针走。只能吃上家的牌，两张相同可碰，三张可明杠。摸牌后可暗杠四张或给碰牌补杠。杠后补尾，补杠可被抢。抢牌时先胡，后碰杠，再吃，多人胡取最近一家。过牌后照常接下一张。剩一张时只许接胡，最后一摸只能自摸或流局。</p>
    <h3>接炮至少有一番</h3>
    <p>门清（未吃碰杠）、二五八眼、碰碰胡、清一色、混一色、三元刻、座风刻、令风刻、座花均算。全顺的眼须避开中发白、座风和令风。刻含杠。七对可把四张算两对，十三幺需三门一九和七种字牌各一张，再重复其中一张。</p>
    <p>座花按东春梅、南夏兰、西秋菊、北冬竹。庄胡或流局连庄，闲胡转下家，换庄四次换令，东南西北依次走。长桌以 16 局总分排位。</p>
    <h3>两张桌的差别</h3><p>海口（通行玩法） · ${rules.hai}</p>
    <p>文昌（自定组合） · ${rules.wen} 首四次出牌相同且未吃碰杠时，庄家给每位闲家 1 分。两桌均采用家庭计分，地方细则各有不同。</p>
    <h3>一台一分，番不累乘</h3>
    <p>基本 1 台，自摸、七对、清一色、碰碰胡 2 台，豪华七对（含四张）、杠或花补尾自摸 3 台，十三幺 13 台，只取最高，再加本桌花台。另三家各付一份，点炮另加 1 分。</p>
    <p>同一家供给另一家至少三副吃碰杠（补杠沿用碰的来源），两人之间点炮由点炮者包三份。无番也能抢补杠，此时补杠者包三份。明杠、补杠另收每家 1 分，暗杠 2 分，流局仍结杠和跟庄。</p>
    <p>键盘 ← → 选牌，回车出牌，H 提示，空格过，Esc 暂停。按钮也可用 Tab 和回车操作。</p>`;
  }
  function dialog(type) {
    back=modal;modal=type;active();
    let content;
    if(type==='help') content=help()+btn('close','知道了','gold');
    if(type==='pause') content=`<h2 id="heading">歇一杯茶</h2><p>${table[state.mode]}　·　第 ${state.index+1} 局</p><div class="stack">${btn('continue','继续对局','gold')}${btn('help','玩法教学')}${btn('restart','重新开桌')}${btn('leave','返回选桌')}</div>`;
    if(type==='leave') content=`<h2 id="heading">返回选桌？</h2><p>将离开当前牌桌，可从「继续对局」回到本局。</p><div class="stack">${btn('close','取消','gold')}${btn('menu','确认返回选桌')}</div>`;
    if(type.startsWith('confirm')) content=`<h2 id="heading">重新开桌？</h2><p>将替换${type==='confirm1'?'短局':'十六局长桌'}进度，另一份存档不受影响。</p>${btn('close','保留进度')} ${btn('replace','确认重开','gold')}`;
    if(type==='record') content=`<h2 id="heading">本桌记分</h2>${matrix(state.history.map((r,i)=>({reason:(i+1)+' · '+(r.winner<0?'流局':names[r.winner]+'胡'),row:r.delta})).concat({reason:'累计',row:state.scores}))}${btn('close','返回','gold')}`;
    if(type==='log') content=`<h2 id="heading">牌局记录</h2><p>最新在前 · 共 ${state.events.length} 项</p>${btn('close','返回','gold')}<div class="events">${state.events.slice().reverse().map(e=>'<p>'+eventLabel(e)+'</p>').join('')}</div>`;
    panel.innerHTML=content; $('shade').hidden=false;panel.focus();panel.scrollTop=0;
    if(type==='help')window.ArcadeSolo?.guide?.('#heading');
  }
  function close() {
    if(back==='pause' && modal!=='pause') {dialog('pause');return;}
    modal='';$('shade').hidden=true;render();
  }
  function tile(t,cls='',pos=-1) {
    if(t<0) return '<span class="tile mj-stone back" role="img" aria-label="暗牌"></span>';
    const face=window.MJTiles.face(E.name(t));
    const tag=pos===-1?'span':'button';
    const attrs=pos===-1?' role="img"':' data-do="select'+pos+'" aria-pressed="'+(pos===selected)+'"';
    return `<${tag} class="tile mj-stone ${cls}" title="${E.name(t)}" aria-label="${E.name(t)}"${attrs}>${face}</${tag}>`;
  }
  function melds(p) {
    return p.melds.map(m=>`<span class="meld" title="${m.from<0?'暗杠':names[m.from]+'供牌'}">${m.tiles.map(x=>tile(x)).join('')}<small>${m.from<0?'暗':names[m.from][0]}</small></span>`).join('');
  }
  function bloom(p,i) {
    return p.flowers.map(t=>`<span class="bloom ${(t-34)%4===E.seat(state,i)?'match':''}">${E.name(t)}</span>`).join('');
  }
  function tag(i) {
    const wind=E.seat(state,i);
    return `<div class="tag"><b class="${wind===0?'dealer':''}">${E.winds[wind]}${wind===0?'庄':''}</b><strong>${names[i]}</strong><span>${score(state.scores[i])}</span>${i && E.linked(state.players,0,i)?'<em>互包</em>':''}</div>`;
  }
  function handOrder() {
    const hand=state.players[0].hand.slice();
    const draw=state.turn===0 && state.drawn!==null && !state.pending?hand.pop():null;
    if(sorted) hand.sort((a,b)=>a-b);
    if(draw!==null) hand.push(draw);
    return hand;
  }
  function eventLabel(e) {return e?names[e[0]]+' '+e[1]+(e[2]>=0?' '+E.name(e[2]):''):'庄家先打';}
  function label(cmd,v) {
    const t=Number(cmd.slice(1));
    if(cmd[0]==='c') return '吃 '+[t,t+1,t+2].map(x=>x%9+1).join('')+E.name(t).slice(-1);
    if(cmd==='w') return !v.pick?'自摸':v.pick.rob?'抢杠胡':'胡牌';
    if(cmd==='-') return v.pick?'过':'流局';
    return ({p:'碰',k:'明杠',a:'暗杠 ',b:'补杠 ',d:'打 '})[cmd[0]]+(cmd.length>1?E.name(t):'');
  }
  function controls(v,hand,my) {
    const options=my?E.legal(v):[],can=options.some(x=>x[0]==='d');
    const ready=selected>=0 && can;
    const rest=hand.slice();
    if(ready) rest.splice(selected,1);
    let advice=hint;
    if(!advice && my && v.pick) advice=names[v.pick.from]+(v.pick.rob?' 想补杠 ':' 打出 ')+E.name(v.pick.t)+'，请选择';
    if(!advice && can) advice=ready?'再点 '+E.name(hand[selected])+' 打出':'点牌选中，再点一次打出';
    if(!advice && my && !v.left) advice='最后一摸，不能出牌，请选择下方操作';
    if(!advice && !my) advice='等待其他家行动';
    const waits=rest.length%3===1?E.waits(v,rest):[];
    const listening=waits.length?'<span class="listening">听 '+waits.map(w=>E.name(w.t)+'×'+w.n+(w.ron?'':'(自摸)')).join('　')+'</span>':'';
    const multi=my && v.pick && options.length>3;
    return `<div class="advice" role="status">${advice} ${listening}</div>
      <div class="rack">${hand.map((t,j)=>tile(t,(selected===j?'lift ':'')+(j===hand.length-1 && v.drawn!==null && !v.pick?'drawn':''),can?j:-1)).join('')}</div>
      <div class="actions ${multi?'multi':''}">${btn('sort',sorted?'摸牌序':'理牌')}${my?btn('hint','提示'):''}
      ${options.filter(x=>x[0]!=='d').map(x=>btn('move'+x,label(x,v),x==='w'?'coral':x==='-'?'':'gold')).join('')}
      ${can?btn('out',ready?'出牌 · '+E.name(hand[selected]):'出牌','gold',ready?'':'disabled'):''}</div>`;
  }

  function board() {
    const s=state,v=E.view(s,0),i=E.actor(s),my=i===0;
    const river=j=>{
      const p=v.players[j];
      return `<div class="river r${j}"><small>${names[j]} · ${p.river.length}</small><div>${(p.lastOut?.length?'<span class="seat-discard" data-front="'+j+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')}${p.river.map((t,k)=>tile(t,s.last?.i===j && k===p.river.length-1?'fresh':'')).join('')}</div></div>`;
    };
    const focus=v.pick || s.last;
    const event=s.events.at(-1);
    const msg=v.pick?names[v.pick.from]+(v.pick.rob?' 补杠':' 打出'):eventLabel(event);
    const mark=(t)=>v.me.flowers.includes(t)?'✓':'';
    app.innerHTML=`<section class="play">
      <div class="line"><strong>${table[s.mode]}</strong><span>${E.winds[s.round]}令　${s.index+1} / ${s.limit} 局</span>
      ${btn('speed',fast?'快速':'常速')}${btn('log','牌谱')}${btn('record','积分')}</div>
      <div class="others">${[3,2,1].map(j=>{
        const p=v.players[j];
        return `<div class="seat ${j===i?'turn':''}">${tag(j)}<div class="show"><span class="concealed">${'▥'.repeat(p.size)}</span><small>${p.size} 张</small>${bloom(p,j)}</div><div class="groups">${melds(p)}</div></div>`;
      }).join('')}</div>
      <div class="felt">${river(3)}${river(2)}${river(1)}${river(0)}
        <div class="compass"><small>余 ${v.left} 张</small><div class="focus">${focus?tile(focus.t,'drop'):'<b>✤</b>'}<strong>${msg}</strong></div>
        <span>${my?(v.pick?'等你回应':'轮到你了'):names[i]+' 行动中'}</span></div>
      </div>
      <div class="bottom"><div class="own">${tag(0)}
        <small>座花 ${[34+v.wind,38+v.wind].map(t=>E.name(t)+mark(t)).join(' ')}</small>
        <div class="groups">${melds(v.me)}${bloom(v.me,0)}</div>
        ${!v.me.melds.length?'<small class="pure">门清</small>':''}
      </div>${controls(v,handOrder(),my)}</div>
    </section>`;
    for(const div of app.querySelectorAll('.river>div')) div.scrollTop=div.scrollHeight;
  }
  function matrix(rows) {
    return `<table><thead><tr><th>项目（分）</th>${names.map(n=>'<th>'+n+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>
      `<tr><td>${r.reason}</td>${r.row.map(n=>'<td class="'+(n>0?'plus':'')+'">'+score(n)+'</td>').join('')}</tr>`).join('')}</tbody></table>`;
  }
  function result() {
    const s=state,{winner:w,from,t,info,delta,ledger}=s.result,p=s.players[w],more=s.index+1<s.limit;
    const top=Math.max(...s.scores),leaders=seats.filter(j=>s.scores[j]===top);
    const title=w<0?'流局':names[w]+({self:'自摸',tail:'补尾开花',rob:'抢杠胡',ron:'胡牌'})[info.way];
    globalThis.ArcadeShowdown?.solo(state,E,names,{tiles:true,title});
    const win=p?.hand.slice()||[];
    if(p && from<0) win.pop();
    app.innerHTML=`<section class="results">
      <div class="kicker">${table[s.mode]}　·　第 ${s.index+1} / ${s.limit} 局</div>
      <h2>${title}<span>你 ${score(delta[0])} 分</span></h2>
      ${p?`<div class="reveal">${melds(p)}${win.sort((a,b)=>a-b).map(x=>tile(x)).join('')}${tile(t,'drawn')}</div>
      <p>${info.fan.join(' · ')||'无番'}　${from>=0?names[from]+'点炮':''}</p>
      <p>牌型 ${info.base} 台 ＋ 花 ${info.flower} 台 ${bloom(p,w)} ＝ 每份 ${info.unit} 分</p>`:'<p>牌墙已空，本局保留杠分和跟庄分。</p>'}
      ${matrix(ledger.concat([{reason:'本局',row:delta},{reason:'累计',row:s.scores}]))}
      <p>${more?(w<0||w===s.dealer?names[s.dealer]+'连庄':names[(s.dealer+1)%4]+'接庄'):'全桌结束 · '+leaders.map(j=>names[j]).join('、')+(leaders.length>1?' 并列第一':' 胜出')}</p>
      <div class="actions">${btn('menu','返回选桌')}${btn('record','记分册')}${btn('log','牌谱')}${more?btn('moven','下一局','gold'):btn('again','再来一桌','gold')}</div>
    </section>`;
  }
  function render() {
    version++;
    if(screen==='menu') return menu();
    screen=state.phase==='end'?'end':'play';
    active();
    if(screen==='end') return result();
    board();
    const i=E.actor(state),stamp=version;
    if(i!==0 && !modal) timer=setTimeout(()=>{
      if(stamp===version && !modal && screen==='play') play(E.advise(E.view(state,i)));
    },fast?140:state.pending?380:660);
  }
  function enter(s) {
    state=s;mode=s.mode;modal='';screen='play';$('shade').hidden=true;
    selected=-1;hint='';persist();render();
  }
  function play(cmd) {
    if(!E.choices(state).includes(cmd)) return;
    E.step(state,cmd);
    if(state.phase==='end') sound(state.result.winner===0?'win':'end');
    else if(cmd!=='-') sound(cmd.startsWith('d')?'tile':'call');
    selected=-1;hint='';persist();render();
  }
  function select(pos,confirm=true) {
    if(E.actor(state)!==0 || state.pending || !state.wall.length) return;
    const hand=handOrder();
    if(pos<0 || pos>=hand.length) return;
    if(pos===selected && confirm) return play('d'+hand[pos]);
    selected=pos;hint='';sound();board();
  }
  function act(key) {
    if(key==='sound') {
      on=!on; write('hainan.sound',on?'on':'off');$('sound').textContent=on?'音效开':'音效关';sound();return;
    }
    if(key==='menu') return menu();
    if(key==='close'||key==='continue') return close();
    if(key==='leave'||key==='help'||key==='pause'||key==='record'||key==='log') return dialog(key);
    if(key==='replace') return enter(E.create(mode,Number(modal.slice(7))));
    if(key==='restart') return dialog('confirm'+state.limit);
    if(key==='again') return enter(E.create(state.mode,state.limit));
    if(key==='hai'||key==='wen') {mode=key;return menu();}
    if(key.startsWith('new')) {
      const n=Number(key.slice(3)),s=slots[n];
      sound('call');
      if(s && !(s.phase==='end' && s.index+1===s.limit)) return dialog('confirm'+n);
      return enter(E.create(mode,n));
    }
    if(key.startsWith('resume')) return enter(slots[Number(key.slice(6))]);
    if(key.startsWith('move')) return play(key.slice(4));
    if(key.startsWith('select')) return select(Number(key.slice(6)));
    if(key==='out' && selected>=0) return select(selected);
    if(key==='sort') {sorted=!sorted;selected=-1;hint='';render();}
    if(key==='speed') {fast=!fast;render();}
    if(key==='hint' && E.actor(state)===0) {
      const v=E.view(state,0),cmd=E.advise(v);
      if(cmd.startsWith('d')) {
        selected=handOrder().indexOf(Number(cmd.slice(1)));
        const rest=handOrder(); rest.splice(selected,1);
        const d=E.distance(rest,v.me.melds.length);
        hint='建议'+label(cmd,v)+(d?' · '+d+' 向听':' · 听牌');
      } else hint='建议'+label(cmd,v)+(cmd==='-' && v.pick?'，保留手牌结构':'');
      board();
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-do]');
    if(!b || (modal && !panel.contains(b)) || (!modal && panel.contains(b))) return;
    act(b.dataset.do);
  });
  function pause() {
    if(screen==='play' && !modal) dialog('pause');
  }
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.repeat ||
      e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog') || document.querySelector('dialog[open]')) return;
    if(modal) {
      if(e.key==='Escape' && modal!=='pause') close();
      if(e.key==='Tab') {
        const list=[...panel.querySelectorAll('button')];
        if(e.shiftKey && (document.activeElement===list[0] || document.activeElement===panel)) {e.preventDefault();list.at(-1).focus();}
        else if(!e.shiftKey && document.activeElement===list.at(-1)) {e.preventDefault();list[0].focus();}
      }
      return;
    }
    if(screen!=='play') return;
    if(e.key==='Escape') return pause();
    if(E.actor(state)!==0) return;
    if(e.code==='KeyH') return act('hint');
    if(e.key==='ArrowRight'||e.key==='ArrowLeft') {
      e.preventDefault();
      const n=state.players[0].hand.length,r=e.key==='ArrowRight';
      select(selected<0?(r?0:n-1):(selected+(r?1:-1)+n)%n,false);
    }
    if(e.target.closest?.('button,a')) return;
    if(e.key==='Enter') {
      if(selected>=0) act('out');
      else if(!state.pending && state.wall.length) {hint='请先选择一张手牌，再按回车出牌';board();}
    }
    if(e.code==='Space' && E.choices(state).includes('-')) {e.preventDefault();play('-');}
  });
  menu();
})();
