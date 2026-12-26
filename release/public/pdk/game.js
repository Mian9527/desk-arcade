'use strict';
(()=>{
  const E=window.PDK, $=id=>document.getElementById(id);
  const tables={short:'湖南十五张',classic:'湖南十六张',gate:'关牌桌'};
  let people,shared=false,viewer=0;
  function setSeats(on) {
    shared=on;
    people=shared?['青舟','赤鲤','白鹭']:['你','赤鲤','白鹭'];
    $('shared').setAttribute('aria-pressed',on);
    $('solo').setAttribute('aria-pressed',!on);
  }
  setSeats(false);
  $('solo').onclick=()=>setSeats(false);
  $('shared').onclick=()=>setSeats(true);
  const signs=n=>n>0?'+'+n:String(n);
  const labels={first:'首出',three:'三张',plane:'飞机',quad:'四张',score:'计分',bonus:'炸分',top:'下家报单时，单张必须顶大',force:'有牌必压（含炸弹）',aces:'三张 A 单出算最大炸弹'};
  const deckInfo={
    short:'45 张 · 留 ♠2、♥A，去 ♠K',
    classic:'48 张 · 留 ♠2，去 ♠A',
    gate:'48 张 · 留 ♠2，去 ♦A'
  };
  const slots={},prefix='pdk.v1.';
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
  globalThis.ArcadeTable?.watch(()=>({state:g,engine:E,names:people,me:viewer,humans:shared?3:1,scores:E.totals(series)}));
  let table='short',rule=E.rules(table),series,g,state='menu',timer,sorted=false;
  let selected=[],choices=[],hints=[],index=-1,v,audio;
  const dlg=$('dialog');
  function warning(msg) {
    $('storage').textContent=msg;
    $('storage').hidden=false;
  }
  function read(k) {
    try {return localStorage.getItem(prefix+k);}
    catch {warning('存储不可用，本次进度只在当前页面保留。');return null;}
  }
  function write(k,value) {
    try {localStorage.setItem(prefix+k,value);}
    catch {warning('未能写入存档，请保留当前页面，重新载入可能回到旧进度。');}
  }
  let sound=read('sound')!=='off';
  for(const limit of [1,6]) {
    const raw=read(limit);
    if(raw===null) continue;
    const saved=E.decode(raw);
    if(saved?.limit===limit) slots[limit]=saved;
    else warning('已忽略损坏的本机存档，仍可开新局。');
  }
  function save() {
    slots[series.limit]=series;
    write(series.limit,E.encode(series));
  }
  function chime(notes,beat=.085) {
    if(!sound) return;
    try {
      if(!audio) audio=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((hz,i)=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime+i*beat;
        osc.type='sine';osc.frequency.value=hz;
        gain.gain.setValueAtTime(.0001,start);
        gain.gain.exponentialRampToValueAtTime(.09,start+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,start+.25);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);osc.stop(start+.26);
      });
    } catch { /* Silent play remains available. */ }
  }
  function soundLabel() {
    $('sound').textContent=sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',sound);
  }
  $('sound').onclick=()=>{
    sound=!sound;write('sound',sound?'on':'off');soundLabel();chime([659,988]);
  };
  function custom() {return Object.keys(rule).some(k=>rule[k]!==E.presets[table][k]);}
  function intro() {
    const o=E.options;
    return [
      deckInfo[table]+' · '+(table==='gate'?'顺时针':'逆时针'),
      o.first[rule.first]+' · '+(rule.force?'有牌必压':'允许让牌')+' · '+(rule.top?'报单顶大':'免顶大'),
      [o.three[rule.three],o.plane[rule.plane],o.quad[rule.quad],rule.aces?'三尖炸':''].filter(Boolean).join(' · '),
      [o.score[rule.score],rule.bonus?o.bonus[rule.bonus]:''].filter(Boolean).join(' · ')
    ].join('<br>');
  }
  function menu() {
    changeState('menu');
    document.querySelectorAll('[data-table]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.table===table));
    $('brief').innerHTML=intro();
    $('change').textContent=custom()?'已自定 · 修改':'自定桌规';
    $('saves').innerHTML=Object.values(slots).map(s=>{
      const last=s.rounds.at(-1), finished=last.result&&s.rounds.length===s.limit;
      return '<button data-slot="'+s.limit+'">'+(finished?'查看战绩':s.limit===1?'继续短局':'继续联赛')+
        '　'+tables[last.table]+(s.shared?' · 同屏':'')+' · '+s.rounds.length+'/'+s.limit+'　›</button>';
    }).join('');
  }
  $('tables').onclick=e=>{
    const t=e.target.dataset.table;
    if(t && t!==table) {table=t;rule=E.rules(t);chime([494]);menu();}
  };
  function modal(title,html) {
    $('heading').textContent=title;
    $('content').innerHTML=html;
    if(!dlg.open) dlg.showModal();
    dlg.scrollTop=0;
  }
  $('close').onclick=()=>dlg.close();
  $('change').onclick=()=>{
    const fields=Object.entries(E.options).map(([k,map])=>'<label>'+labels[k]+'<select id="opt'+k+'">'+
      Object.entries(map).map(([value,text])=>'<option value="'+value+'"'+(String(rule[k])===value?' selected':'')+'>'+text+'</option>').join('')+'</select></label>').join('');
    const checks=['force','top','aces'].filter(k=>table!=='short'||k!=='aces').map(k=>
      '<label><input type="checkbox" id="opt'+k+'"'+(rule[k]?' checked':'')+'>'+labels[k]+'</label>').join('');
    modal('自定桌规 · '+tables[table],'<p>各地玩法有差别。这里可组合家规，炸分为自选加分。仅用于新开牌局。</p><div class="fields">'+fields+'</div>'+checks+
      '<footer><button id="defaults">还原本桌</button><button class="primary" id="apply">应用桌规</button></footer>');
    $('defaults').onclick=()=>{rule=E.rules(table);dlg.close();menu();};
    $('apply').onclick=()=>{
      const edit={};
      for(const [k,val] of Object.entries(rule)) {
        const input=$('opt'+k);
        if(input) edit[k]=typeof val==='boolean'?input.checked:typeof val==='number'?Number(input.value):input.value;
      }
      rule=E.rules(table,edit);dlg.close();menu();
    };
  };
  function help() {
    pause();
    modal('玩法 · '+tables[table]+(custom()?'（自定）':''),`
      <p class="callout">${intro()}</p>
      <p>本桌综合民间玩法与家庭计分。地区间有差异，选桌时可用「自定桌规」调整。</p>
      <h3 data-manual>先走完就赢</h3>
      <p>三人各发 ${E.deck(table).length/3} 张，去双王和 ♠2 以外的 2。${shared?'同屏请先分好青舟、赤鲤、白鹭三席。每次传给下一位，确认后才亮牌，当前玩家始终在下方。':'你在下方，'+people[table==='gate'?2:1]+'是下家。'}顺序轮流，连续两家过牌后，最后出牌的人重新领出。</p>
      <p>${rule.first==='spade'?'首手可组合出，但必须带上 ♠3。':'先手可出任意合法牌，明牌或定先牌无需打出。'}${rule.force?'能压就必须出，只有炸弹能压时也得出。':'跟牌时可主动过牌。'}余一张就报单，${rule.top?'如果下家报单，你出单张只能拿手里最大的，也可改出别的合法牌型。':'本桌不限制上家的单张。'}</p>
      <h3>同型、同张数，比主牌</h3>
      <p>3 最小，依次到 K、A、2，不比花色。单张、对子都能出。顺子五张起（34567），连对两对起（4455），所有连续主牌最多到 A。</p>
      <p>三张按本桌「${E.options.three[rule.three]}」出。${rule.three==='pair'?'带牌必须成对。':rule.three==='one'?'例如 5558。':'带二可用两散张或一对，例如 55578。'}只剩最后一手可裸三或三带一，跟牌仍要同张数。</p>
      <p>飞机设为「${E.options.plane[rule.plane]}」。飞机由至少两组连续三张组成，如 444555。每组带二需加足四张（两组时），例如 4445556789。带牌不能与主牌同点，选牌有多种解释时优先取可出的最高主牌。</p>
      <p>四张同点单出是炸弹，能压任何普通牌，炸弹之间比点数。${rule.aces?'AAA 单出是最大炸弹。':''}${rule.quad?'也可'+E.options.quad[rule.quad]+'，此时只算普通牌。':''}可拆炸弹。</p>
      <h3>家庭积分</h3>
      <p>输家每余一张扣 1 分，赢家收取这些分。${rule.score!=='plain'?'整手未出叫全关，该家扣分翻倍。':''}${rule.score==='free'?'只余一张免扣余牌分。':''}${rule.bonus?'每打出一炸另向其余两家各收 '+rule.bonus+' 分，被盖过也算。':'炸弹不另加分。'}六局联赛按总分排名，同分并列。</p>
      <h3>操作</h3>
      <p>点牌选中，再点取消。「提示」可反复切换组合，「理牌」切换点数与同点张数排序。键盘用 Tab 定位、空格选牌，H 提示、P 过牌、R 理牌、Esc 暂停。每步自动保存在本机。</p>
    `);
  }
  $('help').onclick=help;
  function changeState(next) {
    clearTimeout(timer);
    state=next;
    $('lobby').hidden=state!=='menu';
    $('match').hidden=state==='menu';
    $('match').inert=state!=='play';
    $('shade').hidden=state==='play'||state==='menu';
    $('pause').hidden=state!=='play';
    window.ArcadeSolo?.active(state==='play');
  }
  function confirmNew(limit,restart=false) {
    const old=slots[limit], mode=limit===1?'短局':'联赛';
    const begin=()=>{chime([392,494,587]);openSeries(E.start(table,rule,limit,undefined,shared));};
    if(!old || (!restart && old.rounds.at(-1).result && old.rounds.length===limit)) return begin();
    modal(restart?'重新开始'+mode:'新开'+mode,'<p>将替换这份'+mode+'存档（'+tables[old.rounds[0].table]+'，第 '+old.rounds.length+' 局），其他模式不受影响。</p><footer><button id="cancel">取消</button><button class="primary" id="replace">重新发牌</button></footer>');
    $('cancel').onclick=()=>dlg.close();
    $('replace').onclick=()=>{dlg.close();begin();};
  }
  $('quick').onclick=()=>confirmNew(1);
  $('tour').onclick=()=>confirmNew(6);
  $('saves').onclick=e=>{if(e.target.dataset.slot) openSeries(slots[e.target.dataset.slot]);};
  function openSeries(s) {
    series=s;g=s.rounds.at(-1);table=g.table;rule=g.rule;
    setSeats(s.shared);viewer=shared?g.turn:0;
    sorted=false;selected=[];index=-1;save();
    if(g.result) {render();result();}
    else if(shared) handoff();
    else resume();
  }
  function confirmMenu() {
    modal('返回选桌？','<p>本局尚未结束。返回后可从选桌页继续，当前选牌会清除。</p><footer><button id="cancel">取消</button><button id="leave">确认返回</button></footer>');
    $('cancel').onclick=()=>dlg.close();
    $('leave').onclick=()=>{dlg.close();menu();};
  }
  function handoff() {
    changeState('handoff');
    viewer=g.turn;sorted=false;
    $('hand').replaceChildren();
    $('feedback').textContent='';
    const last=g.history.at(-1);
    $('sheet').innerHTML='<div class="eyebrow">三人同屏 · 第 '+series.rounds.length+' 局</div>'+
      '<h2>请交给'+people[viewer]+'</h2><p>'+(last?people[last.seat]+' · '+last.name+' '+last.cards.map(E.face).join(' '):'三席为青舟、赤鲤、白鹭，请先各选一席。')+
      '</p><p>请其他人移开视线，再查看自己的手牌。</p>'+
      '<button class="primary wide" id="reveal">我是'+people[viewer]+'，查看手牌</button><footer><button id="back">返回选桌</button></footer>';
    $('reveal').onclick=resume;
    $('back').onclick=confirmMenu;
  }
  function resume() {
    if(document.hidden) return;
    changeState('play');render();schedule();
  }
  function pause() {
    if(state!=='play') return;
    changeState('paused');
    if(shared) $('hand').replaceChildren();
    $('sheet').innerHTML=`<div class="eyebrow">${tables[table]}　·　第 ${series.rounds.length} 局</div>
      <h2>已暂停</h2><p>牌局已停在${people[g.turn]}的回合</p>
      <button id="resume" class="primary wide">继续游戏</button>
      <footer><button id="again">重新开始</button><button id="back">返回选桌</button></footer>`;
    $('resume').onclick=resume;
    $('again').onclick=()=>confirmNew(series.limit,true);
    $('back').onclick=confirmMenu;
  }
  $('pause').onclick=pause;
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  function card(c,interactive) {
    const el=document.createElement(interactive?'button':'span');
    el.className='card'+(c%2?' red':'');
    el.innerHTML=window.SeatCard(E,c);
    if(interactive) {
      el.dataset.id=c;
      el.setAttribute('aria-label',E.face(c));
      el.disabled=g.turn!==viewer||!!g.result;
      el.onclick=()=>{
        if(!mine()) return;
        selected=selected.includes(c)?selected.filter(a=>a!==c):[...selected,c];
        index=-1;chime([selected.includes(c)?660:440]);feedback();
      };
    }
    return el;
  }
  function fan(id,cards,hand=false) {
    const el=$(id);
    el.style.setProperty('--n',cards.length);
    el.replaceChildren(...cards.map(c=>card(c,hand)));
  }
  function hand() {
    const h=g.hands[viewer].slice();
    if(sorted) {
      const count=E.ranks.map((_,i)=>h.filter(c=>E.rank(c)===i).length);
      h.sort((a,b)=>count[E.rank(b)]-count[E.rank(a)]||a-b);
    }
    fan('hand',h,true);
    $('sort').textContent=sorted?'按点数':'理牌';
    feedback();
  }
  function mine() {return state==='play'&&g.turn===viewer&&!g.result;}
  function feedback() {
    const ok=mine(),m=ok&&E.match(v,selected,choices),pass=ok&&E.mayPass(v,choices);
    for(const button of $('hand').children) button.setAttribute('aria-pressed',selected.includes(Number(button.dataset.id)));
    $('play').disabled=!m;$('pass').disabled=!pass;
    $('pass').classList.toggle('recommended',ok&&!choices.length);
    $('hint').disabled=!ok||!choices.length;
    $('reset').disabled=!selected.length;
    let text='';
    if(!ok) text=g.result?'本局结束':people[g.turn]+'正在选牌…';
    else if(!choices.length) text='没有能压的牌，请点「过牌」';
    else if(m) text=m.name+' · '+selected.length+' 张'+(selected.length===v.hand.length?' · 这手能跑完！':'')+(index>=0?'　提示 '+(index+1)+' / '+hints.length:'');
    else if(v.opening&&!selected.includes(0)) text='首手必须带 ♠3，可以搭配其他牌';
    else if(rule.top&&v.danger&&selected.length<=1) text='下家报单，出单张必须顶到 '+E.ranks[Math.max(...v.hand.map(E.rank))];
    else if(selected.length) text='已选 '+selected.length+' 张 · '+(g.target?'须同型同张数且更大，或用更大的炸弹':'组合不符合桌规，可点提示换牌');
    else if(g.target) text=(rule.force?'有牌必压':'本轮可让牌')+' · 跟 '+g.target.cards.length+' 张'+g.target.name+' 或出炸弹';
    else text='轮到你领出 · 点牌选择组合，或点提示';
    $('feedback').textContent=text;
    $('feedback').classList.toggle('warn',ok&&!m&&!!selected.length);
  }
  function render() {
    const scores=E.totals(series), history=g.history, latest=history.at(-1);
    v=E.view(g);
    choices=mine()?E.moves(v):[];hints=mine()?E.suggestions(v,choices):[];
    $('round').textContent=tables[table]+(custom()?' · 自定':'')+'　'+series.rounds.length+' / '+series.limit;
    $('marker').textContent=(g.marker===null?'上局赢家':E.face(g.marker))+' · '+people[g.starter]+'先出 '+(g.step===1?'↺':'↻');
    for(const relative of [2,1]) {
      const i=(viewer+relative)%3;
      const seat=$(relative===1?'right':'left'),n=g.hands[i].length;
      seat.classList.toggle('now',g.turn===i&&!g.result);
      seat.innerHTML=(window.SeatPlays?.(g,i,E,false)||'')+'<i class="crest"></i><div><b>'+people[i]+'</b>　'+signs(scores[i])+' 分<div class="backs">'+
        '<i></i>'.repeat(n)+'</div></div><strong class="'+(n<=2?'low':'')+'">'+(n===1?'报单':n+' 张')+'</strong>';
    }
    $('self').textContent=people[viewer]+'　'+signs(scores[viewer])+' 分　·　'+(g.hands[viewer].length===1?'已报单':g.hands[viewer].length+' 张')+'　下家 '+people[(viewer+g.step)%3];
    if(window.SeatPlays)$('self').insertAdjacentHTML('beforeend',window.SeatPlays?.(g,viewer,E,true)||'');
    const last=g.target||history.findLast(p=>p.cards.length);
    $('lead').textContent=last?people[last.seat]+' · '+last.name+'　'+E.ranks[last.high]+(g.target?'':'　已收牌'):'先出完手牌即胜';
    $('pile').classList.toggle('collected',!g.target);
    fan('pile',last?.cards||[]);
    $('action').textContent=g.result?'本局结束':(latest&&!latest.cards.length?people[latest.seat]+'过牌　':'')+
      (g.turn===viewer?'轮到你':people[g.turn])+(g.target?'跟牌':'领出');
    hand();
  }
  function schedule() {
    clearTimeout(timer);
    if(shared||state!=='play'||g.result||!g.turn) return;
    timer=setTimeout(()=>{
      if(state==='play'&&g.turn&&!document.hidden) act(E.bot(E.view(g)));
    },g.target?860:1020);
  }
  function act(cards) {
    if(!E.play(g,cards)) return;
    selected=[];index=-1;save();
    if(g.result) {render();chime(shared||g.result.winner===0?[523,659,784,1047]:[494,392,330],.13);result();return;}
    chime(!cards.length?[247]:g.target.type==='bomb'?[196,147,98]:[440,587]);
    if(shared) {handoff();return;}
    render();
    schedule();
  }
  $('sort').onclick=()=>{sorted=!sorted;hand();chime([392,523]);};
  $('reset').onclick=()=>{selected=[];index=-1;feedback();};
  $('hint').onclick=()=>{
    if(!mine()||!hints.length) return;
    index=(index+1)%hints.length;selected=hints[index].cards.slice();feedback();chime([587]);
  };
  $('play').onclick=()=>{if(mine()&&selected.length) act(selected);};
  $('pass').onclick=()=>{if(mine()) act([]);};
  function log() {
    pause();
    const rows=g.history.map(p=>'<li><b>'+people[p.seat]+'　'+p.name+'</b>　'+p.cards.map(E.face).join(' ')+'</li>');
    const left=E.ranks.map((r,i)=>{
      const n=E.deck(table).filter(c=>E.rank(c)===i&&!g.hands[viewer].includes(c)&&!g.history.some(p=>p.cards.includes(c))).length;
      return '<span>'+r+'<b>'+n+'</b></span>';
    }).join('');
    const finished=series.rounds.filter(round=>round.result);
    const league=series.limit===6 && finished.length?
      '<h3>联赛积分（分）</h3><table><thead><tr><th>局次</th>'+people.map(name=>'<th>'+name+'</th>').join('')+'</tr></thead><tbody>'+
      finished.map((round,i)=>'<tr><td>'+(i+1)+'</td>'+round.result.delta.map((n,j)=>
        '<td>'+signs(n)+(round.result.winner===j?' ★':'')+'</td>').join('')+'</tr>').join('')+
      '<tr><td>合计</td>'+E.totals(series).map(n=>'<td>'+signs(n)+'</td>').join('')+'</tr></tbody></table>':'';
    modal('本局牌谱','<p>两家合计余牌 · 按已出牌和你的手牌推算</p><div class="counter">'+left+'</div>'+league+'<h3>最近在前</h3><ol reversed>'+rows.reverse().join('')+'</ol>'+(rows.length?'':'还未出牌'));
  }
  $('log').onclick=log;
  function result() {
    const r=g.result,scores=E.totals(series),done=series.rounds.length===series.limit;
    globalThis.ArcadeShowdown?.solo(g,E,people,{me:viewer,totals:series.limit===6?scores:undefined});
    changeState('result');
    const winners=people.filter((_,i)=>scores[i]===Math.max(...scores));
    const final=series.limit===6&&done;
    const line=final?'联赛第一 · '+winners.join('、'):!shared&&r.winner===0?'你赢了！':people[r.winner]+'先跑完了';
    $('sheet').innerHTML=`<div class="eyebrow">${tables[table]} · 第 ${series.rounds.length} / ${series.limit} 局</div>
      <h2>${line}</h2>
      <p>${people[r.winner]}用${g.target.name}收尾　${g.target.cards.map(E.face).join(' ')}</p>
      <table><thead><tr><th>座位</th><th>余牌(张)</th><th>牌分</th><th>炸分</th><th>本局(分)</th><th>累计(分)</th></tr></thead>
      <tbody>${people.map((name,i)=>'<tr><td>'+name+'</td><td>'+r.left[i]+'</td><td>'+signs(r.base[i])+'</td><td>'+signs(r.extra[i])+'</td><td>'+signs(r.delta[i])+'</td><td>'+signs(scores[i])+'</td></tr>').join('')}</tbody></table>
      <p>${E.options.score[rule.score]} · ${E.options.bonus[rule.bonus]}<br>炸弹次数　${people.map((name,i)=>name+' '+r.bombs[i]).join('　')}</p>
      <button id="next" class="primary wide">${!done?'下一局':final?'再赛六局':'再来一局'}</button>
      <footer><button id="history">本局牌谱</button><button id="back">返回选桌</button></footer>`;
    $('history').onclick=log;
    $('back').onclick=menu;
    $('next').onclick=()=>{
      if(done) confirmNew(series.limit);
      else if(E.next(series)) openSeries(series);
    };
  }
  window.addEventListener('keydown',e=>{
    if(state!=='play'||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat||
      document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable]')) return;
    const id={KeyH:'hint',KeyP:'pass',KeyR:'sort',Escape:'pause'}[e.code];
    if(id) {e.preventDefault();$(id).click();}
  });
  soundLabel();menu();
})();
