'use strict';
(() => {
  const E=Feiqi, M=AirMap, $=id=>document.getElementById(id);
  const saveKey='feiqi-v1', soundKey='feiqi-sound';
  globalThis.window?.ArcadeSolo?.track?.('board',()=>g);
  let g,mode='menu',timer,locked=false,auto=false,fast=false,sound=true,audio;
  let saved=null,records=[];
  const penalty={lead:'退回最前的在途机',all:'全队重飞（含已归航）',pass:'停掷换人',none:'不罚继续掷'};
  const air={chain:'同色跳，直飞后再跳',stop:'同色跳，飞抵即停',jump:'只跳不飞',off:'不跳不飞'};
  const launches={'6':'6','56':'5、6','246':'2、4、6','123456':'任意点'};
  const tableName=c=>E.presets[c.preset]?.name||'自定桌规';
  const summary=c=>`${launches[c.launch]} 起飞 · 叠机${c.group?'齐飞':'分走'} · ${air[c.air]} · 超点${c.exact?'禁走':'反弹'} · 三连六${penalty[c.three]} · 胜局加 ${E.bonus(c)} 分`;
  const team=i=>M.names[g.teams[i].color];
  const pilot=i=>i>=g.c.humans?'电脑':g.c.humans===1?'你':'玩家'+(i+1);
  const title=i=>team(i)+' · '+pilot(i);
  const human=()=>g.turn<g.c.humans;
  const canAct=()=>mode==='play'&&!locked&&human();
  function write(key,value) {
    try {localStorage.setItem(key,value);$('storage').textContent=''}
    catch {$('storage').textContent='无法写入存档，本次进度仅保留在当前页面。'}
  }
  function save() {
    saved=g;
    write(saveKey,JSON.stringify(g));
  }
  try {
    const raw=localStorage.getItem(saveKey);
    sound=localStorage.getItem(soundKey)!=='off';
    saved=E.restore(raw);
    if(raw!==null&&!saved) $('storage').textContent='存档损坏，已忽略。可重新开始。';
  } catch {$('storage').textContent='无法读取本机存档，请在当前页面游玩。'}
  function chime(...freq) {
    if(!sound) return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      freq.forEach((f,i)=>{
        const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+i*.075;
        o.type='sine';o.frequency.value=f;
        v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.09,t+.01);
        v.gain.exponentialRampToValueAtTime(.001,t+.17);
        o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+.2);
      });
    } catch {}
  }
  const syncSound=()=>$('sound').textContent=sound?'音效开':'音效关';
  $('sound').onclick=()=>{
    sound=!sound;syncSound();write(soundKey,sound?'on':'off');chime(622,830);
  };
  function seats() {
    const old=$('humans').value;
    $('humans').replaceChildren();
    for(let i=1;i<=+$('count').value;i++) {
      const bots=+$('count').value-i;
      $('humans').add(new Option(i===1?'单人对电脑':i+'人同屏'+(bots?' + '+bots+'电脑':''),i));
    }
    $('humans').value=Math.min(+old||1,+$('count').value);
  }
  function config() {
    const preset=$('preset').value;
    const opts=preset==='custom'?{
      launch:$('launch').value,group:$('group').value==='all',three:$('three').value,
      air:$('air').value,exact:$('exact').value==='wait'
    }:E.presets[preset];
    return {count:+$('count').value,humans:+$('humans').value,size:+$('size').value,
      rounds:+$('rounds').value,preset,...opts};
  }
  function settings() {
    $('custom').hidden=$('preset').value!=='custom';
    $('summary').textContent=summary(config());
  }
  $('count').onchange=seats;
  $('menu').onchange=settings;
  function setMode(next) {
    clearTimeout(timer);
    mode=next;
    window.ArcadeSolo?.active(next==='play');
    $('menu').hidden=mode!=='menu';
    $('game').hidden=mode==='menu';
    $('pause').hidden=mode!=='play';
    if($('sheet').open) $('sheet').close();
  }
  function menu() {
    setMode('menu');
    $('resume').hidden=!saved;
    if(saved) $('resume').textContent=(saved.winner<0?'继续飞行':'查看战报')+
      `　${tableName(saved.c)} · 第 ${saved.round}/${saved.c.rounds} 局`;
  }
  function begin(state) {
    g=state;
    records=[];auto=false;
    M.terrain(g);
    chime(440,660);
    save();
    if(g.winner>=0) finish();
    else resume();
  }
  function resume() {
    setMode('play');locked=false;
    render();schedule();
  }
  function modal(html,buttons) {
    const box=$('paper');
    box.innerHTML=html;
    const actions=document.createElement('footer');
    buttons.forEach(([text,fn],i)=>{
      const btn=document.createElement('button');
      btn.textContent=text;btn.onclick=fn;
      if(!i) btn.className='primary';
      actions.append(btn);
    });
    box.append(actions);
    if(!$('sheet').open) $('sheet').showModal();
    box.scrollTop=0;
    actions.firstChild.focus({preventScroll:true});
  }
  $('start').onclick=()=>{
    const go=()=>begin(E.create(config()));
    if(saved&&(saved.winner<0||saved.round<saved.c.rounds))
      modal('<h2>另开航班？</h2><p>新赛程将替换本机未完成的对局与本赛程积分。</p>',
        [['保留存档',menu],['替换并开始',go]]);
    else go();
  };
  $('resume').onclick=()=>begin(saved);
  function pause() {
    if(mode!=='play') return;
    setMode('paused');save();locked=false;render();pausePanel();
  }
  function confirmReturn() {
    modal('<h2>返回菜单？</h2><p>本局将暂停，可在设置页选择「继续飞行」回到当前对局。</p>',
      [['取消',pausePanel],['确认返回',menu]]);
  }
  function pausePanel() {
    modal(`<h2>航班暂停</h2><p>${tableName(g.c)} · 第 ${g.round} 局 · ${title(g.turn)}${g.die?'已掷出 '+g.die+' 点':'待掷骰'}</p><p>${summary(g.c)}</p>`,
     [['继续飞行',resume],['玩法',rules],['重开本局',()=>modal('<h2>重开本局？</h2><p>保留此前各局积分，本局从机库重新出发。</p>',[['取消',pausePanel],['确认重开',()=>begin(E.restart(g))]])],['返回菜单',confirmReturn]]);
  }
  function rules() {
    if(mode==='play') pause();
    const c=mode==='menu'?config():g.c;
    modal(`<h2>飞行指南</h2>
    <p class="chip">${tableName(c)}　${summary(c)}</p>
    <h3>① 选机出发</h3>
    <p>你执右上赤霞，同屏依顺时针排座。首局赤霞先行，此后轮换先手。点掷骰子，掷到 ${launches[c.launch]} 可以把一架机移到本色起飞坪，当次不再走格。已有飞机也可改走点数。</p>
    <p>点亮起的飞机或选项。叠机点棋盘默认选最小编号，选项可指定。没有合法走法自动跳过。掷 6 再掷，三连六${penalty[c.three]}。退领先机时同格取小号。</p>
    <h3>② 争夺航线</h3>
    <p>从起飞坪按箭头顺时针走。${c.air==='off'?'本桌关闭跳格和飞越。':'落本色环格自动前跳 4 格，每手最多跳一次，本色入口不跳。'}
    ${['chain','stop'].includes(c.air)?'落在或跳到本色四芒星，沿虚线飞 12 格。'+(c.air==='chain'?'直接落星飞后再跳 4 格，跳上星则飞后停。':'飞到对岸即停。')+'飞越可撞回虚线穿过的对家跑道第 4 格所有飞机。':''}</p>
    <p>每个实际落点（含跳飞前后）撞回全部敌机，普通路过不撞。己方同格叠机，不拦路，${c.group?'同格必须整队同行，含起飞坪。':'每次只动一架。'}</p>
    <h3>③ 收队归航</h3>
    <p>从本色入口转入中央跑道，正好到五角星便归航，机库亮勾。超点${c.exact?'该机不能走':'原路退回多出的步数'}。本方 ${c.size} 架全部归航立即获胜。</p>
    <h3>家庭积分</h3><p>每架归航 10 分，胜局再加 ${E.bonus(c)} 分（仅六 / 五六 / 偶数 / 任意分别加 12 / 10 / 8 / 6）。每撞回一架加 1，最多 5 分。每次飞越加 1，最多 3 分。每次受三六处罚扣 2 分。单局看归航，三局看总分，同分共享冠军。</p>
    <p>香港社赛参考储蓄互助社赛例，香港家庭参考乐晖中心教学及民间规则。其余为常见规则组合。自动跳飞、赛程、积分和自定选项为本作约定，不限时。</p>
    <p>空格掷骰，数字 1–4 按机号选机，H 提示，Esc 暂停。自动掷骰只代掷，仍需自己选机。</p>`,
    [[mode==='menu'?'知道了':'返回暂停',mode==='menu'?menu:pausePanel]]);
    window.ArcadeSolo?.guide?.('#paper>h2');
  }
  $('rules').onclick=rules;
  $('pause').onclick=pause;
  $('sheet').oncancel=e=>{
    e.preventDefault();
    if(mode==='paused') pausePanel();else menu();
  };
  for(const event of ['blur','arcade-pause','pagehide']) window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function log(s) {
    records.unshift(s);records.length=Math.min(3,records.length);
  }
  function describe(m) {
    const tags=[];
    if(m.launch) tags.push('起飞');
    if(m.jump) tags.push('跳4');
    if(m.fly) tags.push('飞12');
    if(m.back) tags.push('反弹'+m.back);
    if(m.victims.length) tags.push('撞回'+m.victims.length+'架');
    if(m.stack) tags.push('叠机');
    if(m.to===56) tags.push('归航');
    else if(!m.launch) tags.push('余'+(56-m.to)+'格');
    return tags.join(' · ');
  }
  const number=m=>m.ids.map(j=>j+1).join('+')+'号';
  function face(d) {
    $('die').innerHTML=d?Array.from({length:9},(_,i)=>
      '<i class="'+(['','4','08','048','0268','02468','023568'][d].includes(i)?'pip':'')+'"></i>').join(''):'✈';
    $('die').classList.toggle('blank',!d);
  }
  function render(motion=null) {
    const t=g.teams[g.turn],c=g.c;
    $('route').textContent=tableName(c)+'　'+g.round+'/'+c.rounds+' 局';
    $('counter').textContent='已掷 '+g.rolls+' 次';
    $('teams').innerHTML=g.teams.map((a,i)=>
      `<div class="seat${i===g.turn?' current':''}"><strong>${title(i)}</strong><span>${a.pos.map(p=>p<0?'库':p===0?'坪':p===56?'✓':56-p).join('　')}</span><b>${E.done(a)}/${c.size}</b></div>`).join('');
    Array.from($('teams').children).forEach((el,i)=>el.style.setProperty('--c',M.colors[g.teams[i].color]));
    $('teams').title='依机号显示机库、起飞坪、剩余格数或已归航';
    $('turn').textContent=title(g.turn)+(g.streak?'　连六 ×'+g.streak:'');
    $('prompt').textContent=locked?'航班调度中…':!human()?'电脑正在选航线…':
      g.die?g.die+' 点 · 选择亮起的飞机':'掷骰出发 · '+launches[c.launch]+' 起飞';
    face(g.die||motion?.d||0);
    const choosing=canAct()&&g.die;
    $('roll').hidden=!!choosing;
    $('roll').disabled=!canAct()||!!g.die;
    $('roll').textContent=locked?'飞行中…':!human()?'电脑回合':g.streak?'再掷一次':'掷骰子';
    $('choices').replaceChildren();
    if(choosing) for(const m of E.moves(g)) {
      const btn=document.createElement('button');
      btn.innerHTML=`<b>${number(m)}</b><span>${describe(m)}</span>`;
      btn.dataset.id=m.id;
      btn.onfocus=btn.onpointerenter=()=>M.preview(g,m);
      btn.onclick=()=>choose(m.id);
      $('choices').append(btn);
    }
    $('hint').disabled=!choosing;
    $('speed').textContent=fast?'快速':'常速';
    $('auto').textContent='自动掷骰'+(auto?'开':'关');
    $('auto').setAttribute('aria-pressed',auto);
    $('log').innerHTML=records.map(s=>'<div>'+s+'</div>').join('')||'按机号查看剩余格数，✓ 表示已归航。';
    $('table').textContent=summary(c);
    if(!motion) M.draw(g,!!choosing);
  }
  function schedule() {
    clearTimeout(timer);
    if(mode!=='play'||locked) return;
    if(!human()||auto&&!g.die)
      timer=setTimeout(()=>g.die?move(E.advice(g).id):toss(),fast?85:390);
  }
  function settle(ms) {
    timer=setTimeout(()=>{
      locked=false;
      if(g.winner>=0) finish();
      else {render();schedule()}
    },ms);
  }
  function toss() {
    if(mode!=='play'||locked||g.die) return;
    clearTimeout(timer);
    const r=E.roll(g);
    save();locked=true;
    const note=r.penalty?'三连六 · '+penalty[r.penalty]+(r.lost!==undefined?' '+(r.lost+1)+'号':''):r.pass?'无可走飞机':'';
    if(note) log(team(r.seat)+' 掷 '+r.d+' · '+note);
    render();face(r.d);
    $('turn').textContent=title(r.seat)+'　'+r.d+' 点';
    $('prompt').textContent=note||'准备选机';
    $('die').animate?.([{transform:'rotate(-45deg) scale(.75)'},{transform:'rotate(12deg)'},{transform:'none'}],fast?90:245);
    chime(355,490);
    settle(fast?110:note?720:305);
  }
  function move(id) {
    const m=E.play(g,id);
    if(!m) return;
    clearTimeout(timer);locked=true;save();
    log(`${team(m.seat)} ${m.d}点 · ${number(m)} ${describe(m)}`);
    render(m);
    $('turn').textContent=title(m.seat)+'　'+number(m);
    $('prompt').textContent=describe(m);
    const ms=fast?145:240+75*m.steps.length;
    M.animate(g,m,ms);
    if(m.to===56) chime(523,659,784,1047);
    else if(m.victims.length) chime(380,260,190);
    else if(m.fly||m.jump) chime(587,740,880);
    else chime(550);
    settle(ms+35);
  }
  function choose(id) {if(canAct()&&g.die) move(id)}
  $('roll').onclick=()=>{if(canAct()) toss()};
  $('board').onclick=e=>{
    const hit=e.target.closest('[data-id]');
    if(hit) choose(+hit.dataset.id);
  };
  $('hint').onclick=()=>{
    if(!canAct()||!g.die) return;
    const m=E.advice(g);
    for(const b of $('choices').children) b.classList.toggle('best',+b.dataset.id===m.id);
    M.preview(g,m);
    $('prompt').textContent='建议 '+number(m)+' · '+(m.to===56?'优先归航':m.victims.length?'拦截敌机':m.risk?'有被撞风险':'暂无直接威胁');
  };
  $('auto').onclick=()=>{
    auto=!auto;
    $('auto').textContent='自动掷骰'+(auto?'开':'关');
    $('auto').setAttribute('aria-pressed',auto);
    if(!locked)schedule();
  };
  $('speed').onclick=()=>{
    fast=!fast;$('speed').textContent=fast?'快速':'常速';
  };
  function finish() {
    setMode('end');render();
    chime(523,659,784,1047);
    const totals=E.totals(g),series=g.c.rounds>1,last=g.round===g.c.rounds;
    const champs=totals.flatMap((n,i)=>n===Math.max(...totals)?[title(i)]:[]);
    modal(`<small>第 ${g.round} 局　/　${g.rolls} 掷　/　${tableName(g.c)}</small>
      <h2>${title(g.winner)} 获胜</h2>
      ${series&&last?'<h3>积分冠军　'+champs.join('、')+'</h3>':''}
      <p>归航分 ＋ 胜局分 ＋ 撞机分 ＋ 飞越分 − 三六罚分</p>
      ${g.teams.map((a,i)=>{
        const {parts,total}=E.score(g,i);
        return `<div class="bill"><b>${title(i)}　${total} 分</b><p>${parts.slice(0,4).join(' + ')} − ${-parts[4]}　·　撞 ${a.hits} 架，飞越 ${a.flights} 次</p>
        ${series?'<strong>各局 '+[...g.history.map(row=>row[i]),total].join(' / ')+'　累计 '+totals[i]+' 分</strong>':''}</div>`;
      }).join('')}`,
      [[last?'再来一场':'下一局',()=>begin(last?E.create(g.c):E.next(g))],['返回菜单',menu]]);
  }
  window.addEventListener('keydown',e=>{
    if(mode!=='play'||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')||document.querySelector('dialog[open]')) return;
    if(e.key==='Escape') {e.preventDefault();pause();return}
    if(!canAct()) return;
    if(e.code==='Space'&&!e.target.closest?.('button')) {e.preventDefault();toss()}
    if(e.code==='KeyH') $('hint').click();
    if(/^[1-4]$/.test(e.key)) {
      const m=E.moves(g).find(x=>x.ids.includes(+e.key-1));
      if(m) choose(m.id);
    }
  });
  syncSound();seats();settings();menu();
})();
