'use strict';
(() => {
  const H = Hearts, $ = s=>document.querySelector(s);
  const app = $('#app'), sheet = $('#sheet');
  const names = ['你','赤尾','青鹭','夜枭'], faces = ['swan','fox','heron','owl'];
  const levels = ['悠闲','认真','老练'];
  const modes = {quick:'快速一副',match:'百分整场'};
  const suits = ['梅花','方块','黑桃','红心'];
  const dirs = ['不传牌','向左传','向对面传','向右传'];
  const seats=[0,1,2,3], key='hearts.table.v1';
  const rank = c=>({11:'J',12:'Q',13:'K',14:'A'}[H.rank(c)] || H.rank(c));
  const label = c=>suits[H.suit(c)]+rank(c);
  const art = (name,cls='')=>`<svg class="${cls}" aria-hidden="true"><use href="art.svg#${name}"/></svg>`;
  const red = c=>H.suit(c)%2 ? 'red' : '';
  const mini = c=>`<span class="mini ${red(c)}" aria-label="${label(c)}">${window.SeatCard(H,c)}</span>`;
  const button = (id,text,cls='',extra='')=>`<button data-do="${id}" class="${cls}" ${extra}>${text}</button>`;
  const numbered = g=>g.history.length+Number(!['round','done'].includes(g.phase));
  const summary = g=>`${modes[g.mode]} · 第 ${numbered(g)} 副 · ${levels[g.level]}`;
  globalThis.window?.ArcadeSolo?.track?.('table',()=>g);
  // 本副收墩即时记罚分，累计等副末处理全收后才更新。
  const seatScore=i=>'本副 '+g.raw[i]+(g.mode==='match'?'\n累计 '+g.total[i]:'');
  globalThis.ArcadeTable?.watch(()=>({state:g,engine:H,names,scores:seatScore}));
  let g=null, playing=false, selected=[], suggestion=null, timer, modal='', audio, cursor, replayAt=0;
  let sound=true, fast=false, level=1, stats={}, damaged=false;
  const active = on=>window.ArcadeSolo?.active(on);
  function load() {
    let data;
    try { data = localStorage.getItem(key); }
    catch { $('#notice').hidden=false; }
    if(!data) return;
    try {
      if(data.length>64000) throw Error();
      const d=JSON.parse(data);
      sound=d.sound!==false;
      fast=d.fast===true;
      if([0,1,2].includes(d.level)) level=d.level;
      for(const m of Object.keys(modes)) for(const l of [0,1,2]){
        const s=d.stats?.[m+l];
        if(s && ['played','wins','moons','best'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)
          && s.wins<=s.played && s.best<=125)
          stats[m+l]={played:s.played,wins:s.wins,moons:s.moons,best:s.best};
      }
      if(d.slot) g=H.restore(d.slot);
    } catch { damaged=true; }
  }
  function persist() {
    try {
      localStorage.setItem(key,JSON.stringify({sound,fast,level,stats,slot:g ? H.save(g) : null}));
      $('#notice').hidden=true;
    } catch { $('#notice').hidden=false; }
  }
  function record() {
    const k=g.mode+g.level;
    const s=stats[k] ||= {played:0,wins:0,moons:0,best:Infinity};
    s.played++;
    s.wins+=Number(H.winners(g).includes(0));
    s.moons+=g.history.filter(h=>h.raw[0]===26).length;
    s.best=Math.min(s.best,g.total[0]);
  }
  function unlock() {
    if(!sound) return;
    try {
      audio ||= new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
    } catch {}
  }
  function chime(...tones) {
    if(!sound || !audio || audio.state!=='running') return;
    tones.forEach((hz,i)=>{
      const o=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+i*.083;
      o.type='sine';
      o.frequency.setValueAtTime(hz,t);
      o.frequency.exponentialRampToValueAtTime(hz*.987,t+.1);
      gain.gain.setValueAtTime(.001,t);
      gain.gain.exponentialRampToValueAtTime(.085,t+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.21);
      o.connect(gain).connect(audio.destination);
      o.start(t);o.stop(t+.23);
    });
  }
  function header() {
    $('#audio').textContent=sound ? '音效开':'音效关';
    $('#audio').setAttribute('aria-pressed',String(sound));
    $('#pause').hidden=!playing;
  }
  function menu() {
    clearTimeout(timer);
    playing=false;
    active(false);
    header();
    const previous=g && (g.phase==='done'
      ? button('resume','上场结果与牌谱','link')
      : button('resume',`继续牌局 <small>${summary(g)}</small>`,'gold resume','aria-label="继续牌局"'));
    app.innerHTML=`<section class="menu">
      <div class="hero"><img src="/art/hearts-cover.webp" alt="垂耳兔惊险避开迎面飞来的红心牌"></div>
      <div class="intro">
        <div class="eyebrow">月 湖 牌 社　 /　 四 人 桌</div>
        <h1>红心避分</h1>
        <p class="tag">红心一分，黑桃 Q 十三分。<b>分低者胜。</b></p>
        <div class="levels" role="group" aria-label="电脑难度">
          <small>牌搭</small>${levels.map((n,i)=>button('level',n,'',`data-id="${i}" aria-pressed="${level===i}"`)).join('')}
        </div>
        <div class="entries">${g&&g.phase!=='done' ? previous : ''}
          ${button('quick','快速一副 <small>13 墩定胜负</small>','gold','aria-label="快速一副"')}
          ${button('match','百分整场 <small>累计 100 分 · 可续玩</small>','line','aria-label="百分整场"')}
        </div>
        <div class="links">${button('stats','本机战绩','link')}${g?.phase==='done' ? previous : button('rules','新手教学','link')}</div>
        ${damaged ? '<p>本地记录损坏，已跳过无效牌局。</p>' : ''}
      </div>
    </section>`;
  }
  function begin(mode) {
    const n=new Uint32Array(1);
    crypto.getRandomValues(n);
    g=H.start(mode,level,n[0]);
    damaged=false;
    persist();
    chime(392,523,659);
    resume();
  }
  function resume() {
    selected=[];suggestion=null;cursor=null;
    render();
  }
  function card(c) {
    return '<span class="face '+red(c)+'">'+window.SeatCard(H,c)+
      (H.points(c)?'<b>+'+H.points(c)+'</b>':'')+'</span>';
  }
  function seat(i) {
    const now=g.turn===i;
    const voids=g.voids[i].map(s=>suits[s][0]).join('、');
    const n=g.hands[i].length;
    return `<div class="seat seat${i} ${now?'now':''}">
      ${art(faces[i],'avatar')}<div><strong>${names[i]}</strong>
      <small>${seatScore(i).replace('\n','　')}</small>
      ${voids ? `<small class="void">缺${voids}</small>`:''}</div>
      ${i&&n ? `<div class="fan" aria-hidden="true"><i class="gdy-back"></i><i class="gdy-back"></i><i class="gdy-back"></i><b>${n}</b></div>`:''}
    </div>`;
  }
  function moves() {
    if(g.phase==='pass') return g.hands[0];
    return g.phase==='play' && g.turn===0 ? H.legal(g.hands[0],g.table,!g.tricks.length,g.broken) : [];
  }
  function message() {
    const {phase,turn,dir,table,tricks,broken}=g;
    if(phase==='pass') return [`${dirs[dir]}给${names[dir]} · 已选 ${selected.length}/3`,'点三张要送出的牌，再确认传牌'];
    if(phase==='ready') return [`${names[4-dir]}传给你`,'新牌已用金色标出，梅花 2 先出'];
    if(phase==='take') {
      const val=table.reduce((n,p)=>n+H.points(p.card),0);
      return [`${names[turn]}收下 · +${val} 分`,label(H.high(table).card)+' 是领出花色中最大的牌'];
    }
    if(turn!==0) return [names[turn]+'出牌中',table.length?'跟'+suits[H.suit(table[0].card)]:'领出新一墩'];
    if(!table.length) return !tricks.length ? ['你先出梅花 2','首墩尽量不垫分牌'] :
      ['你领出',broken?'红心已破，可以领出任意花色':'未破心，除非只剩红心，否则不能领红心'];
    const s=H.suit(table[0].card), must=g.hands[0].some(c=>H.suit(c)===s);
    return [must ? '请跟'+suits[s] : '你缺'+suits[s],must ?
      '当前最大是'+label(H.high(table).card)+'，点亮牌打出' :
      !tricks.length ? '首墩须优先垫无分牌' : '可垫任意牌，分由收墩的人承担'];
  }
  function center() {
    if(g.phase==='pass' || g.phase==='ready'){
      const list=g.phase==='pass' ? selected : g.passed[4-g.dir];
      return `<div class="exchange">${[0,1,2].map(i=>list[i]===undefined ? '<span class="slot"></span>' :
        g.phase==='pass' ? button('card',card(list[i]),'tile',`data-id="${list[i]}" aria-label="撤回${label(list[i])}"`)
        : `<span class="tile">${card(list[i])}</span>`).join('')}</div>`;
    }
    const top=g.table.length ? H.high(g.table) : null;
    const previous=seats.filter(id=>g.front?.[id]&&!g.table.some(p=>p.id===id))
      .map(id=>({id,card:g.front[id][0]}));
    return `<div class="trick">${g.table.concat(previous).map((p,i)=>`<span class="tile place${p.id} ${i===g.table.length-1 && !suggestion ? 'fly':''} ${p===top?'high':i>=g.table.length?'previous-play':''}">
      ${card(p.card)}<em>${i===0&&g.table.length?'领 · ':''}${names[p.id]}</em></span>`).join('')}</div>`;
  }
  function desk() {
    const allowed=moves(), phase=g.phase, [prompt,sub]=message();
    const mark=phase==='ready' ? g.passed[4-g.dir] : selected;
    const tip=suggestion ? suggestion.why :
      phase==='pass' && selected.length===3 ? '点已选牌撤回，或确认传牌' : sub;
    const hint=allowed.length ? button('hint','提示') : '';
    const primary=phase==='pass' ? button('pass','确认传牌','gold',selected.length===3?'':'disabled') :
      phase==='ready' ? button('go','开始出牌','gold') :
      !allowed.length ? button('skip','跳到我','gold') : '';
    const last=g.tricks.at(-1);
    app.innerHTML=`<section class="desk${fast?' swift':''}">
      <div class="info">
        <div>${summary(g)}<span>　${dirs[g.dir]}</span></div>
        <div>第 ${g.tricks.length+1} / 13 墩　<b>${g.broken?'已破心':'未破心'}</b></div>
        <div>${button('review','牌谱')}${button('speed',fast?'极速':'常速','',`aria-label="切换速度，当前${fast?'极速':'常速'}"`)}</div>
      </div>
      <div class="felt">
        <div class="inlay">${art('hearts')}</div>
        ${seats.map(seat).join('')}${center()}
        <div class="last">${last ? '上墩 · '+names[last.winner]+' +'+last.value : '红心 +1　黑桃 Q +13'}</div>
      </div>
      <div class="guide">
        <div role="status"><strong>${suggestion && phase==='play'?'建议出'+label(suggestion.cards[0]):prompt}</strong><p>${tip}</p></div>
        <div>${hint}${primary}</div>
      </div>
      <div class="hand" aria-label="你的手牌">${g.hands[0].map(c=>{
        const sel=mark.includes(c), ok=allowed.includes(c);
        return `<div class="holder">${button('card',card(c),
          'tile'+(sel?' selected':'')+(suggestion?.cards.includes(c)?' suggested':'')+(!ok&&allowed.length?' dim':''),
          `aria-label="${label(c)}${H.points(c)?`，罚 ${H.points(c)} 分`:''}" ${phase==='pass'?`aria-pressed="${sel}"`:''} data-id="${c}" ${ok?'':'disabled'}`)}</div>`;
      }).join('')}</div>
    </section>`;
  }
  function result() {
    globalThis.ArcadeShowdown?.solo(g,H,names);
    const done=g.phase==='done', win=H.winners(g), h=g.history.at(-1), moon=h.raw.indexOf(26);
    const title=done ? win.includes(0) ? (win.length>1?'并列胜出':'你赢了') : win.map(i=>names[i]).join('、')+'胜出' : '第 '+numbered(g)+' 副结束';
    app.innerHTML=`<section class="results">
      <div class="eyebrow">${summary(g)}</div>
      <h2>${title}</h2>
      <p>${moon>=0 ? names[moon]+'全收！其他人各记 26 分' : done?'分数最低者获胜':'下一副 · '+dirs[[1,3,2,0][g.history.length%4]]}</p>
      <table><thead><tr><th>牌搭</th><th>收分</th><th>记分</th><th>累计</th></tr></thead>
      <tbody>${seats.slice().sort((a,b)=>g.total[a]-g.total[b]).map(i=>`<tr class="${i?'':'self'}"><th>${art(faces[i],'avatar')}${names[i]}</th><td>${h.raw[i]}</td><td>+${h.delta[i]}</td><td>${g.total[i]}</td></tr>`).join('')}</tbody></table>
      <div class="actions">${button('menu','主菜单')}${button('review','逐墩复盘')}${done?button('again','再来一局','gold'):button('next','下一副','gold')}</div>
    </section>`;
  }
  function automatic() { return g.phase==='take' || (g.phase==='play' && g.turn!==0); }
  function render() {
    clearTimeout(timer);
    playing=!['done','round'].includes(g.phase);
    active(playing && !modal);
    header();
    if(!playing) return result();
    desk();
    if(!modal && automatic()) {
      const delay=g.phase==='take' ? (fast?300:1240) : (fast?100:630);
      timer=setTimeout(()=>advance(),delay);
    }
  }
  function advance(skip=false) {
    if(!playing || modal || !automatic()) return;
    do {
      if(g.phase==='take') H.act(g,'take');
      else H.act(g,H.bot(g,g.turn).card);
    } while(skip && automatic());
    if(g.phase==='done') record();
    persist();
    if(!['done','round'].includes(g.phase)) {
      if(g.phase==='take') chime(294,370);
      else if(!fast || g.turn===0) chime(g.turn===0?659:330);
    } else if(H.winners(g).includes(0)) chime(392,494,587,784);
    else chime(440,392,330);
    render();
  }
  function commit(action) {
    H.act(g,action);
    persist();
    chime(523);
    resume();
  }
  function select(c) {
    if(!moves().includes(c)) return;
    if(g.phase==='play') return commit(c);
    if(selected.includes(c)) selected=selected.filter(x=>x!==c);
    else if(selected.length<3) selected.push(c);
    else {
      $('.guide p').textContent='已选满三张，点已选牌撤回后再换';
      chime(220);
      return;
    }
    chime(392+selected.length*50);
    suggestion=null;
    desk();
  }
  function show(kind,title,body,buttons=button('back',playing?'返回牌桌':'返回','gold')) {
    modal=kind;
    clearTimeout(timer);
    active(false);
    sheet.innerHTML=`<h2 id="sheettitle">${title}</h2>${body}<div class="actions">${buttons}</div>`;
    if(!sheet.open) sheet.showModal();
    sheet.scrollTop=0;
    sheet.querySelector('button.gold,button[data-do="back"]')?.focus({preventScroll:true});
  }
  function close() {
    sheet.close();
    modal='';
  }
  function pause() {
    if(!playing || modal) return;
    show('pause','牌局暂停',`<p>${summary(g)}</p><p>进度保留在本机，回来后从这一手继续。</p>`,
      button('menu','回主菜单')+button('back','继续游戏','gold'));
  }
  function insight(t) {
    const lead=H.suit(t.cards[0].card), top=label(H.high(t.cards).card);
    const queen=t.cards.find(p=>p.card===36);
    const mine=t.cards.find(p=>p.id===0).card;
    if(queen) {
      if(lead!==2) return names[queen.id]+'缺'+suits[lead]+'，垫黑桃 Q。'+top+'收走这一墩。';
      if(t.winner===queen.id) return '没有更大的黑桃压过 Q，'+names[t.winner]+'收下 13 分。';
      return top+'压过黑桃 Q，'+names[t.winner]+'接走 13 分。';
    }
    if(!t.value) return '';
    if(t.winner===0) return '你的'+top+'在领出花色中最大，收下 '+t.value+' 张红心。';
    if(H.suit(mine)!==lead) return '你缺'+suits[lead]+'，垫出的'+label(mine)+'不参与比大小。';
    return '你出了'+label(mine)+'，由更大的'+top+'收走红心。';
  }
  function review() {
    const hands=g.history.slice();
    if(playing) hands.push({tricks:g.tricks,dir:g.dir});
    const h=hands[replayAt];
    const nav=`<div class="pager">${button('prev','上一副','',replayAt?'':'disabled')}第 ${replayAt+1} 副 · ${dirs[h.dir]}${button('more','下一副','',replayAt<hands.length-1?'':'disabled')}</div>`;
    const rows=h.tricks.map((t,i)=>`<li><small>${i+1}</small>
      ${t.cards.map(p=>`<span class="${p.id===t.winner?'taker':''}">${names[p.id]}${mini(p.card)}</span>`).join('')}
      <strong>+${t.value}</strong>${t.value?`<small class="insight">${insight(t)}</small>`:''}</li>`).join('');
    const score=h.delta ? `<p>记分　${h.delta.map((v,i)=>names[i]+' '+v).join('　')}</p>` : '';
    const pass=playing && replayAt===hands.length-1 && g.dir && g.phase!=='pass'
      ? `<p>传给${names[g.dir]} ${g.passed[0].map(mini).join(' ')}　收到 ${g.passed[4-g.dir].map(mini).join(' ')}</p>` : '';
    show('review','逐墩复盘',nav+score+pass+'<p>按出牌先后排列，金色名字收墩。</p>'+
      (rows?`<ol class="review">${rows}</ol>`:'<p>还没收过一墩。</p>'));
  }
  function records() {
    const rows=Object.entries(modes).map(([m,title])=>`<h3>${title}</h3><table>
      <thead><tr><th>难度</th><th>场次</th><th>胜场</th><th>全收</th><th>最低分</th></tr></thead>
      <tbody>${levels.map((l,i)=>{
        const s=stats[m+i];
        return `<tr><th>${l}</th><td>${s?.played||0}</td><td>${s?.wins||0}</td><td>${s?.moons||0}</td><td>${s?.best??'—'}</td></tr>`;
      }).join('')}</tbody></table>`).join('');
    show('stats','本机战绩',rows+'<p>只统计已结束的牌局，并列第一计胜。</p>');
  }
  function action(id,n) {
    switch(id) {
      case 'level': level=n;persist();menu();break;
      case 'audio': sound=!sound;unlock();header();persist();chime(523,659);break;
      case 'speed': fast=!fast;persist();render();break;
      case 'pause': pause();break;
      case 'back': close();if(playing) render();break;
      case 'menu': close();menu();break;
      case 'rules': show('rules','怎么玩',$('#rules').innerHTML);window.ArcadeSolo?.guide?.('#sheettitle');break;
      case 'stats': records();break;
      case 'quick': case 'match':
        if(g && g.phase!=='done')
          show('replace','重新开桌？',`<p>开始「${modes[id]}」会替换原进度。</p><p>${summary(g)}</p>`,
            button('back','保留原局','gold')+button('replace','开始新局','',`data-id="${id==='match'?1:0}"`));
        else begin(id);
        break;
      case 'replace': close();begin(n?'match':'quick');break;
      case 'resume': resume();break;
      case 'again': level=g.level;begin(g.mode);break;
      case 'review': replayAt=numbered(g)-1;review();break;
      case 'prev': replayAt--;review();break;
      case 'more': replayAt++;review();break;
      case 'go': commit('go');break;
      case 'next': commit('next');break;
      case 'pass': if(selected.length===3) commit(selected);break;
      case 'card': select(n);break;
      case 'skip': advance(true);break;
      case 'hint': {
        const m=H.choose(H.view(g,0),2,()=>.5,g.phase==='pass');
        suggestion={cards:m.cards||[m.card],why:m.why};
        if(m.cards) selected=m.cards;
        desk();break;
      }
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-do]');
    if(!b || b.disabled || (modal && !sheet.contains(b))) return;
    unlock();
    action(b.dataset.do,Number(b.dataset.id));
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();action('back');});
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented || e.repeat || e.metaKey || e.altKey || e.ctrlKey || e.isComposing ||
      modal || !playing || e.target.closest?.('#arcade-chat,dialog,input,select,textarea,[contenteditable=true]') ||
      document.querySelector('dialog[open]')) return;
    if(e.key==='Escape') {e.preventDefault();pause();return;}
    const list=moves(), focused=e.target.closest?.('a,button');
    const enter=e.key==='Enter';
    const focusCard=()=>app.querySelector(`.hand [data-id="${cursor}"]`)?.focus({preventScroll:true});
    if(list.length && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const offset=e.key==='ArrowRight'?1:-1;
      const index=list.indexOf(cursor);
      cursor=list[index===-1 ? (offset===1?0:list.length-1) : (index+offset+list.length)%list.length];
      focusCard();
    } else if((enter||e.code==='Space') && (!focused || focused.closest('.hand'))) {
      e.preventDefault();
      unlock();
      if(g.phase==='ready') commit('go');
      else if(enter && g.phase==='pass' && selected.length===3) commit(selected);
      else if(automatic()) advance(true);
      else if(list.length) {
        cursor=focused ? Number(focused.dataset.id) : list.includes(cursor)?cursor:list[0];
        select(cursor);
        if(g.phase==='pass') focusCard();
      }
    }
  });
  window.BoardSolo={
    pending:()=>g&&g.phase!=='done',
    resume:()=>action('resume'),
    start:v=>{level=+v.level;action(v.mode)},
    learn:()=>{
      const example=$('#rules').content.querySelector('[data-example]');
      show('rules',example.textContent,'<div class="copy">'+example.nextElementSibling.outerHTML+'</div>');
      window.ArcadeSolo?.guide?.('#sheettitle');
    },
    setSound:on=>{sound=on;header()}
  };
  load();
  menu();
})();
