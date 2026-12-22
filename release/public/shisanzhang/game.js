'use strict';
(() => {
  const E=Thirteen, $=s=>document.querySelector(s);
  const app=$('#game'), sheet=$('#sheet'), pauseButton=$('#pause');
  const seats=['你','阿岚','南叔','小满'], styles=['','重头墩','守尾墩','求均衡'];
  const parts=['头墩','中墩','尾墩'], modes={coast:'闽粤十三水',hk:'港式十三张'};
  const tables={off:'关闭',classic:'经典五型',full:'扩展十三型'};
  const prefix='shisanzhang.';
  let memory={}, muted=false, context, timer;
  function storage(key,value) {
    try {
      if(value===undefined) return localStorage.getItem(prefix+key);
      localStorage.setItem(prefix+key,value);
    } catch {
      warn('浏览器未允许本地保存，本次进度可能在关闭后丢失。');
      return memory[key];
    } finally { if(value!==undefined) memory[key]=value; }
  }
  function warn(s) { $('#warning').hidden=false; $('#warning').textContent=s; }
  function say(s) {
    const el=$('#notice');
    el.textContent=s; el.classList.add('show');
    clearTimeout(timer); timer=setTimeout(()=>el.classList.remove('show'),2450);
  }
  function sound(type='tap') {
    if(muted) return;
    try {
      context ||= new (window.AudioContext||window.webkitAudioContext)();
      if(context.state==='suspended') context.resume().catch(()=>{});
      const notes={tap:[494],put:[392,587],deal:[294,440,587,740],win:[523,659,784,1047],lose:[440,392,294],bad:[220,196]};
      notes[type].forEach((f,i)=>{
        const t=context.currentTime+i*.074, o=context.createOscillator(), g=context.createGain();
        o.type='triangle'; o.frequency.value=f;
        g.gain.setValueAtTime(.001,t); g.gain.exponentialRampToValueAtTime(.075,t+.012);
        g.gain.exponentialRampToValueAtTime(.0001,t+.22);
        o.connect(g); g.connect(context.destination); o.start(t); o.stop(t+.24);
      });
    } catch {}
  }
  const old=storage('table'), loaded=E.restore(old);
  if(old && !loaded) warn('旧牌局数据损坏，已略过，可重新开桌。');
  muted=storage('mute')==='1';
  const updateSound=()=>$('#audio').textContent=muted?'音效关':'音效开';
  updateSound();
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>game);
  let game=loaded, options={...(game?.rules||E.presets.coast)}, view='menu', popup='', outcome, pair=0;
  let picked=[], undo=[], order=false, possible, hints;
  const active=on=>window.ArcadeSolo?.active(on);
  const save=()=>storage('table',JSON.stringify(game));
  const ongoing=()=>game && game.history.length<game.limit;
  const total=()=>seats.map((_,i)=>game.history.reduce((n,d)=>n+d[i],0));
  const num=n=>n>0?'+'+n:String(n);
  const signed=n=>'<b class="'+(n>0?'positive':n<0?'negative':'')+'">'+num(n)+'</b>';
  const button=(action,label,cls='',extra='')=>`<button data-act="${action}" class="${cls}" ${extra}>${label}</button>`;
  const toggle=(key,title,checked,disabled=false)=>button('toggle-'+key,title+' <b>'+(checked?'开':'关')+'</b>',checked?'lit':'',
    'aria-pressed="'+checked+'"'+(disabled?' disabled':''));
  const summary=r=>(r.mode==='hk'?'轮庄 · '+(r.edge?'食夹棍':'逐点比'):'四家互比')+' · '+
    (r.gun?'打枪 ×2'+(r.slam?' / 全垒打 ×4':''):'不翻倍')+' · '+(r.specials==='off'?'不报到':tables[r.specials]);
  function menu() {
    view='menu'; active(false); pauseButton.hidden=true;
    const r=options, hk=r.mode==='hk';
    app.innerHTML=`<section class="lobby enter">
      <div class="poster">
        <img src="cover.webp" alt="">
        <div class="caption"><small>海 上 牌 社　 /　 夜 航</small><h1>十三张</h1><p>三墩定高下，一席会四方。</p></div>
      </div>
      <div class="choose">
        <div class="line"><h2>今晚开哪桌</h2><span>你 ＋ 3 位电脑</span></div>
        <div class="tabs">${Object.entries(modes).map(([k,v])=>button('mode-'+k,v,k===r.mode?'current':'','aria-pressed="'+(k===r.mode)+'"')).join('')}</div>
        <p class="describe">${hk?'你先坐庄，每局顺移。闲家只与庄家比，双报闲胜。'+(r.edge?'同型主点相同庄胜。':'同型逐点比，可平。'):'每人和其余三家逐一比牌，共算六笔。同型逐点比，可平。'}${r.gun?'三墩全胜 ×2。'+(r.slam?(hk?'庄家':'')+'横扫三家改为 ×4。':''):'不翻倍。'}</p>
        <div class="line"><h3>自定桌规</h3>${button('teach','查看分表 ›','link')}</div>
        <div class="switches">${toggle('gun','打枪',r.gun)}${toggle('slam','全垒打',r.slam,!r.gun)}${hk?toggle('edge','食夹棍',r.edge):''}</div>
        <div class="line special"><span>特殊牌型</span><div class="tabs">${Object.entries(tables).map(([k,v])=>button('table-'+k,v,r.specials===k?'current':'','aria-pressed="'+(k===r.specials)+'"')).join('')}</div></div>
        <div class="starts">${button('new-1','快速开局 <small>一局</small>','gold')}${button('new-8','八局巡航','outline')}</div>
        ${ongoing()?button('resume','继续上次 · '+modes[game.rules.mode]+'　'+game.history.length+'/'+game.limit+' 局已结算','continue'):game?button('resume','回看上局 · '+modes[game.rules.mode]+'　'+num(total()[0])+' 分','continue'):''}
        <footer>家庭娱乐积分　/　自动保存本桌进度</footer>
      </div>
    </section>`;
  }
  function close() {
    popup=''; sheet.close(); sheet.innerHTML='';
    document.body.classList.remove('paused'); app.inert=false; $('.mast').inert=false;
  }
  function dialog(kind,title,body,buttons) {
    popup=kind;
    sheet.innerHTML=`<article><h2 id="sheettitle">${title}</h2>${body}</article><div class="foot">${buttons}</div>`;
    if(kind==='pause' || (kind==='confirm' && view==='play')) {
      sheet.close();
      app.inert=true; $('.mast').inert=true;
      document.body.classList.add('paused');
      sheet.show();
    } else if(!sheet.open) sheet.showModal();
    sheet.scrollTop=0;
  }
  function teach() {
    const r=view==='menu'?options:game.rules;
    if(view==='play') active(false);
    dialog('teach','摆牌入门',`
      <p class="highlight">${modes[r.mode]}　${summary(r)}</p>
      <h3>01　摆成三墩</h3>
      <p>一副去掉大小王的牌，四人各 13 张，同时暗摆。选手牌，再点目标墩放入。点已摆牌可收回，选一张再点已摆牌可换牌。先试「提示」看几种思路，选方案后还能调整。</p>
      <p>头墩 3 张 ≤ 中墩 5 张 ≤ 尾墩 5 张。头墩只算散牌、一对、三条。比如把两对放中墩、顺子放尾墩，头墩便可以留一对。逆序叫倒水，向所有应比的正常对手输三墩，照计奖励及翻倍。双方倒水为平。</p>
      <h3>02　同墩比大小</h3>
      <p>${E.names.slice().reverse().join(' ＞ ')}。A 最大，2 最小。A2345 是最小顺，10 至 A 最大，不可跨 K 到 2。按牌型、主体点数、余牌依次比，两对先看大对，葫芦先看三条。同点平手，花色不分大小。</p>
      <p>闽粤桌四家互比。港式桌只与庄家比，首局你坐庄，随后阿岚、南叔、小满轮流坐庄。可选「食夹棍」仅在对战中同型只比主点，主点相同庄赢。摆牌仍按完整大小检查。</p>
      <h3>03　每赢一墩通常得 1 分</h3>
      <div class="gridpay"><span>头墩</span><b>三条 3</b><span>中墩</span><b>葫芦 2　铁支 8　同花顺 10</b><span>尾墩</span><b>铁支 4　同花顺 5</b></div>
      <p>分表列的是该墩总分。打枪开启时，三墩全胜对一家合计翻倍，有平墩便不算。全垒打开启时，对三家都打枪则每笔改为四倍，港式仅庄家有机会。例：头赢 1、中葫芦赢 2、尾赢 1，打枪共 8 分。八局结束总分最高者胜，可并列。</p>
      <h3>04　特殊报到 · ${tables[r.specials]}</h3>
      <p>${r.specials==='off'?'本桌只按三墩计分。':'整手符合时可直接报到，自动取表中最靠前的一型，免摆牌，胜普通手或倒水，固定计分不翻倍。两家都报时闽粤按表序比，同型平；港式闲家赢。短顺可用 A23 或 QKA。'}</p>
      <div class="reports">${E.book[r.specials].map(([name,n,s])=>`<div><b>${name}</b><span>${s}</span><em>${n} 分</em></div>`).join('')}</div>
      <p>各地约定有别。互比与轮庄是两种民间玩法。特殊分表、青龙分值、倒水赔分和八局轮换采用本桌约定，可在开桌前选择。</p>
      <h3>快捷键</h3><p>1 / 2 / 3 放入对应牌墩，H 提示，Z 撤销，Esc 取消选牌或暂停。B 随手记。</p>`,
      button('close',view==='play'?'继续摆牌':'知道了','gold'));
    window.ArcadeSolo?.guide?.('#sheettitle',()=>sheet.querySelector('.foot button').click());
  }
  function pause() {
    if(view!=='play'||popup==='pause') return;
    active(false);
    dialog('pause','已暂停','<p>本局牌面已遮住。准备好后手动继续。</p>',
      button('menu','回到菜单')+button('restart','重开')+button('close','继续游戏','gold'));
  }
  function enter() {
    picked=[]; undo=[]; order=false; hints=null;
    if(game.phase==='result') {
      outcome=E.result(game,game.report); pair=0; showResult();
    } else {
      view='play'; pauseButton.hidden=false;
      possible=E.special(game.cards[0],game.rules.specials);
      render(true); active(true);
      if(document.hidden) pause();
    }
    window.scrollTo(0,0);
  }
  function newGame(limit,rules) {
    game=E.start(rules,limit); save(); enter(); sound('deal');
  }
  function card(c,action='',extra='') {
    const s=E.suits[E.suit(c)], f=E.face(c);
    const cls='card '+(E.suit(c)%2?'red ':'')+extra;
    const label=['黑桃','红桃','梅花','方块'][E.suit(c)]+f;
    const html=`<span>${f}</span><i>${s}</i><u>${s}</u>`;
    return action?button(action,html,cls,`aria-label="${label}" aria-pressed="${picked.includes(c)}"`):
      `<span class="${cls}" aria-label="${label}">${html}</span>`;
  }
  function topbar() {
    const n=game.history.length+(game.phase==='play'?1:0);
    return `<div class="line ribbon"><div><strong>${modes[game.rules.mode]}</strong>　${summary(game.rules)}</div><b>第 ${n} / ${game.limit} 局</b></div>`;
  }
  function render(fresh=false) {
    const {rows,cards,rules,history}=game;
    const pool=cards[0].filter(c=>!rows.flat().includes(c)).sort(order?E.bySuit:E.desc);
    const {line,bad,full}=E.inspect(rows), scores=total();
    const desc=bad.length?bad.map(i=>parts[i]+'强于'+parts[i+1]).join('，')+'，会倒水':
      full?'顺序正确，可以亮牌':picked.length?'已选 '+picked.length+' 张，点亮起的墩放入':'先选下方手牌，再点目标墩。点已摆牌可收回。';
    app.innerHTML=`<section class="desk ${fresh?'enter':''}">${topbar()}
      <div class="field">
        <aside><small>同 桌 牌 友</small>${seats.map((s,i)=>`
          <div class="seat"><div class="seal s${i}">${s.slice(-1)}</div><div>${s}${rules.mode==='hk'&&history.length%4===i?'<em>庄</em>':''}<small>${styles[i]||'摆牌中'}</small></div>${signed(scores[i])}</div>`).join('')}
          <p>头墩 ≤ 中墩 ≤ 尾墩<br>先稳尾，再分配头中。</p>
        </aside>
        <div class="lanes">${rows.map((row,i)=>{
          const room=E.size[i]-row.length, ok=picked.length && room>=picked.length, hand=line[i];
          const reward=hand?E.pay(i,hand.type):1;
          return `<div class="lane ${bad.some(k=>k===i||k+1===i)?'danger':''} ${ok?'ready':''}" data-lane="${i}">
            ${button('put-'+i,`<small>0${i+1}</small>${parts[i]}<small>${row.length} / ${E.size[i]}</small>`,'target')}
            <div class="run">${row.map(c=>card(c,'return-'+c)).join('')}${Array.from({length:room},()=>button('put-'+i,'＋','empty','aria-label="放入'+parts[i]+'"')).join('')}</div>
            <div class="analysis">${hand?hand.name:ok?'放入':'缺 '+room+' 张'}${reward>1?'<small>赢 '+reward+' 分</small>':''}</div>
          </div>`;
        }).join('')}</div>
      </div>
      <div class="line feedback"><span class="${bad.length?'negative':''}" role="status">${desc}</span>${possible?button('report','报到 · '+possible.name,'coral'):''}</div>
      <div class="hand ${fresh?'dealt':''}">${pool.map(c=>card(c,'pick-'+c,picked.includes(c)?'selected':'')).join('')||'<div class="complete">◇　十三张已就位　◇</div>'}</div>
      <div class="tools">${button('sort',order?'按点数':'按花色')}${button('undo','撤销','',''+(undo.length?'':'disabled'))}${button('reset','收回全部','',rows.flat().length?'':'disabled')}${button('hint','提示','outline')}${button('show',bad.length?'倒水亮牌':'亮牌比大小',bad.length?'coral':'gold',full?'':'disabled')}</div>
    </section>`;
  }
  function change(rows) {
    undo.push(game.rows);
    if(undo.length>60) undo.shift();
    game.rows=rows; picked=[]; save(); render(); sound('put');
  }
  const rowCopy=()=>game.rows.map(r=>r.slice());
  function put(i) {
    if(!picked.length) return say('请先点选手牌');
    const rows=rowCopy();
    if(rows[i].length+picked.length>E.size[i]) return say(parts[i]+'放不下，可选一张换牌');
    rows[i].push(...picked); rows[i].sort(E.desc); change(rows);
  }
  function take(c) {
    if(picked.length>1) return say('换牌只需选一张，请先取消多选');
    const rows=rowCopy(), row=rows.find(r=>r.includes(c));
    row.splice(row.indexOf(c),1,...picked); row.sort(E.desc);
    change(rows);
  }
  function offer() {
    active(false);
    const filled=game.rows.flat().length;
    const fixed=filled>0 && filled<13?E.plans(game.cards[0],game.rows):[];
    const all=E.plans(game.cards[0]);
    const list=[], seen=new Set();
    function add(title,rows) {
      if(!rows) return;
      const key=rows.map(r=>E.evaluate(r).value).join();
      if(!seen.has(key)) { seen.add(key); list.push({title,rows}); }
    }
    add('保留已摆',fixed[0]);
    all.forEach((r,i)=>add(['均衡','重头墩','强尾墩'][i],r));
    hints=list;
    let text='只根据你的 13 张牌估算。点一种方案填入，仍可换牌或撤销。';
    if(filled && filled<13 && !fixed.length) {
      const bad=E.inspect(game.rows).bad;
      text=(bad.length?'先收回'+parts[bad[0]]+'的强牌。':'当前摆法无法接完，请先撤销或收回强牌。')+'以下方案会重排全手。';
    }
    dialog('hint','摆牌提示',`<p>${text}</p>`+list.map(({title,rows},i)=>
      button('plan-'+i,`<b>${title}　›</b>`+rows.map((r,k)=>`<span>${parts[k]} · ${E.evaluate(r).name} <strong>${r.map(E.face).join(' ')}</strong></span>`).join(''),'plan')).join(''),
      button('close','自己摆'));
  }
  function reveal(report) {
    outcome=E.finish(game,report); save(); pair=0;
    showResult(); window.scrollTo(0,0);
    sound(outcome.delta[0]>0?'win':outcome.delta[0]<0?'lose':'deal');
  }
  function showResult() {
    globalThis.ArcadeShowdown?.solo(game,E,seats,{hands:game.cards,label:c=>E.suits[E.suit(c)]+E.face(c),scores:outcome.delta});
    view='result'; active(false); pauseButton.hidden=true;
    const {pairs,delta,dealer,seats:all}=outcome, p=pairs[pair], totals=total();
    const end=game.history.length===game.limit, values=end?totals:delta;
    const best=Math.max(...values), winners=seats.filter((_,i)=>values[i]===best);
    const title=winners.length===4?'全桌平局':winners.join('、')+(winners.length>1?'并列第一':'胜出');
    const label=i=>seats[i]+(game.rules.mode==='hk'&&i===dealer?' · 庄':'');
    const status=i=>all[i].report?.name || (all[i].foul?'倒水':'');
    const lineLabel=(i,k)=>all[i].report?'报到':all[i].line[k].name;
    const reason=q=>[q.reason,q.mult===4?'全垒打 ×4':q.mult===2?'打枪 ×2':''].filter(Boolean).join(' · ')||'逐墩计分';
    const rowView=(i,k)=>`<div class="compare"><small>${lineLabel(i,k)}</small><div class="run">${all[i].rows[k].map(c=>card(c)).join('')}</div></div>`;
    app.innerHTML=`<section class="result">${topbar()}
      <div class="line win"><h2>${end&&game.limit>1?'巡航结束':'本局结算'} · ${title}</h2><span>你本局 ${signed(delta[0])} 分</span></div>
      <div class="totals">${seats.map((s,i)=>`<div class="${values[i]===best?'first':''}"><strong>${label(i)}</strong> ${signed(delta[i])}<small>累计 ${num(totals[i])}　${status(i)}</small></div>`).join('')}</div>
      <div class="review">
        <div class="picks"><small>点选任意一笔复盘 · 按左方计分</small>${pairs.map((q,i)=>button('pair-'+i,`<span>${seats[q.a]} 对 ${seats[q.b]}<small>${reason(q)}</small></span>${signed(q.net)}`,i===pair?'on':'')).join('')}</div>
        <section class="showdown enter">
          <div class="duo"><strong>${label(p.a)}　${status(p.a)}</strong><em>对</em><strong>${label(p.b)}　${status(p.b)}</strong></div>
          ${parts.map((part,k)=>`<div class="duo">${rowView(p.a,k)}<div>${part}<br>${p.parts?signed(p.parts[k]):'—'}</div>${rowView(p.b,k)}</div>`).join('')}
          <div class="formula">${reason(p)}　${p.parts?'小计 '+num(p.sum)+' × '+p.mult: '固定分'} ＝ ${signed(p.net)}</div>
        </section>
      </div>
      <div class="tools">${button('menu','回到菜单')}${button('log','积分记录','outline')}${end?button('again',game.limit===1?'再来一局':'再航八局','gold'):button('next','下一局','gold')}</div>
    </section>`;
  }
  function handle(action) {
    const [key,arg]=action.split('-'), i=Number(arg);
    if(key==='audio') {
      muted=!muted; updateSound(); storage('mute',muted?'1':'0'); sound(); return;
    }
    if(key==='pause') return pause();
    if(key==='teach') return teach();
    if(key==='close') { close(); active(view==='play'); return; }
    if(key==='menu') { close(); menu(); window.scrollTo(0,0); return; }
    if(key==='restart' || key==='new') {
      const again=key==='restart';
      if(!ongoing()) return newGame(i,options);
      dialog('confirm','重新开桌？','<p>新牌局会覆盖本桌的手牌和累计积分。</p>',
        button(again?'pause':'close','取消')+button(again?'again':'replace-'+arg,'确认重开','coral'));
      return;
    }
    if(key==='replace') { close(); newGame(i,options); return; }
    if(key==='again') { close(); newGame(game.limit,game.rules); return; }
    if(view==='menu') {
      if(key==='resume') return enter();
      if(key==='mode') options={...E.presets[arg]};
      if(key==='table') options.specials=arg;
      if(key==='toggle') {
        options[arg]=!options[arg];
        if(!options.gun) options.slam=false;
      }
      sound(); menu(); return;
    }
    if(view==='result') {
      if(key==='pair') { pair=i; sound(); showResult(); }
      if(key==='next') { E.next(game); save(); enter(); sound('deal'); }
      if(key==='log') dialog('log','本桌积分',`<table><thead><tr><th>局</th>${seats.map(s=>'<th>'+s+'</th>').join('')}</tr></thead>
        <tbody>${game.history.concat([total()]).map((d,j)=>'<tr><th>'+(j===game.history.length?'合计':j+1)+'</th>'+d.map(n=>'<td>'+signed(n)+'</td>').join('')+'</tr>').join('')}</tbody></table>`,button('close','返回','gold'));
      return;
    }
    if(key==='pick') {
      if(picked.includes(i)) picked=picked.filter(c=>c!==i);
      else if(picked.length>=Math.max(1,...E.size.map((n,k)=>n-game.rows[k].length))) return say('已选够一墩，请先放牌');
      else picked.push(i);
      sound(); render();
    }
    if(key==='put') put(i);
    if(key==='return') take(i);
    if(key==='sort') { order=!order; render(); sound(); }
    if(key==='reset') change([[],[],[]]);
    if(key==='undo' && undo.length) { game.rows=undo.pop(); picked=[]; save(); render(); sound(); }
    if(key==='hint') offer();
    if(key==='plan') { close(); change(hints[i].rows); active(true); }
    if(key==='report') {
      active(false);
      dialog('special','报到 · '+possible.name,`<p>将按整手牌报到，不再比较三墩。对普通手每家得 ${possible.score} 分。遇到其他报到按本桌规则结算。</p>`,
        button('close','继续摆牌')+button('announce','确认报到','gold'));
    }
    if(key==='show') {
      const check=E.inspect(game.rows);
      if(!check.full) return;
      if(!check.bad.length) return reveal(false);
      active(false); sound('bad');
      dialog('foul','确认倒水？','<p>当前顺序不合法，对每位正常比牌的对手都将输三墩，并按桌规结算翻倍。可以返回调整或使用提示。</p>',
        button('foul','仍然倒水','coral')+button('close','返回调整','gold'));
    }
    if(key==='announce'||key==='foul') { close(); reveal(key==='announce'); }
  }
  for(const root of [app,sheet,$('.mast')]) root.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-act]'), lane=ev.target.closest('[data-lane]');
    if(b && !b.disabled) {
      const keyboard=ev.detail===0, action=b.dataset.act;
      handle(action);
      if(keyboard&&!sheet.open&&!b.isConnected) app.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true});
    } else if(lane) put(+lane.dataset.lane);
  });
  sheet.addEventListener('cancel',ev=>{
    ev.preventDefault();
    if(popup==='pause') return;
    if(popup==='confirm' && view==='play') return pause();
    handle('close');
  });
  window.addEventListener('keydown',ev=>{
    if(view!=='play'||ev.defaultPrevented||ev.repeat||ev.isComposing||ev.metaKey||ev.altKey||ev.ctrlKey||
       document.querySelector('dialog[open]')||ev.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]')) return;
    const k=ev.key.toLowerCase();
    if(!['1','2','3','h','z','escape'].includes(k)) return;
    ev.preventDefault();
    if(k==='escape') {
      if(!picked.length) return pause();
      picked=[]; render(); return;
    }
    handle(k==='h'?'hint':k==='z'?'undo':'put-'+(Number(k)-1));
  });
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
  menu();
})();
