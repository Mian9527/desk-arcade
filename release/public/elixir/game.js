'use strict';
(() => {
  const E=Elixir,A=Atelier;
  const $=id=>document.getElementById(id), shell=$('shell'), overlay=$('overlay');
  const cache=new Map(), key='elixir.v1.';
  let volatile=false;
  function read(name) {
    if(!cache.has(name)) {
      try {cache.set(name,localStorage.getItem(key+name))}
      catch {volatile=true;$('warning').hidden=false}
    }
    return cache.get(name);
  }
  function write(name,v) {
    cache.set(name,v);
    if(!volatile) try {localStorage.setItem(key+name,v)}
    catch {volatile=true;$('warning').hidden=false}
  }
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>game);
  let sound=read('sound')!=='off', ctx, game=null, popup='', timer, prevFocus, status;
  const best=name=>Math.min(99999,Math.max(0,parseInt(read('best.'+name),10)||0));
  const slot=mode=>mode==='lesson'?'quick':mode;
  const story=()=>game?.mode==='story';
  const running=()=>game?.stage==='play'||game?.stage==='lab';
  const saved=name=>{
    const s=E.load(read(name));
    return s&&slot(s.mode)===name?s:null;
  };
  const seed=()=>Math.floor(Math.random()*4294967296);
  function audio(type='tap') {
    if(!sound) return;
    try {
      ctx??=new AudioContext();
      if(ctx.state==='suspended') ctx.resume().catch(()=>{});
      const notes={tap:[590],pour:[392,588,784],ok:[523,659,784,1046],no:[330,277,196],scan:[740,988]}[type];
      notes.forEach((f,i)=>{
        const osc=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+.095*i;
        osc.type='sine';osc.frequency.setValueAtTime(f,t);
        g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.064,t+.012);
        g.gain.exponentialRampToValueAtTime(.0001,t+.38);
        osc.connect(g);g.connect(ctx.destination);osc.start(t);osc.stop(t+.4);
      });
    } catch {}
  }
  function say(t) {
    clearTimeout(timer);$('notice').textContent=t;
    timer=setTimeout(()=>$('notice').textContent='',3200);
  }
  function persist() {
    if(!game)return;
    const k=slot(game.mode);
    write(k,E.save(game));
    if(game.stage==='end'&&game.score>best(k)) write('best.'+k,String(game.score));
  }
  const btn=(act,label,cls='',disabled=false,tip='')=>`<button type="button" data-act="${act}" class="${cls}" ${disabled?'disabled':''} ${tip?'title="'+tip+'" aria-label="'+tip+'"':''}>${label}</button>`;
  const mark='✦';
  const modes={story:'九日工坊',quick:'随机委托',lesson:'初见委托',cipher:'星城密函'};
  const sign=v=>`<span class="rune r${v}"><b>${E.signs[v]}</b><small>${v}</small></span>`;
  const mat=(p,i)=>E.mats[p.ids[i]];
  const icon=(p,i)=>A.item(p.ids[i]);
  const heatLabel=t=>t+' · '+E.heatNames[t];
  const title=t=>`<h2><i>✧</i> ${t}</h2>`;
  const noteList=(p,ids)=>ids.map(i=>mat(p,i)).join(' → ');
  function nav() {
    return `<header><a href="/">‹ 回街机厅</a><span class="brand">✧ 星砂炼金术</span>
      <nav>${btn('help','手册') + btn('audio','音效'+(sound?'开':'关')) + (game?btn(running()?'pause':'home',running()?'暂停':'主菜单'):'')}</nav></header>`;
  }
  function menu() {
    const long=saved('story'), short=saved('quick'), cipher=saved('cipher');
    const resume=long&&long.stage!=='end', active=short?.stage==='play';
    return `<main class="home"><div class="intro">
      <div class="eyebrow">☽　雾 港 · 第 七 号 橱 窗　☾</div>
      <h1>星砂炼金术</h1>
      <p>辨认星砂，读懂天象。<br>在日出之前，酿好一瓶星光。</p>
      <div class="choices">
      ${btn('short',`<strong>快速委托</strong><small>${active?'继续上次短局':read('learned')?'随机星象 · 单局':'初见教学 · 单局'}</small><b>›</b>`,'gold')}
      ${btn('long',`<strong>${resume?'继续工坊':'九日工坊'}</strong><small>${resume?'第 '+long.day+' 日 · 声誉 '+long.rep:'三章故事 · 经营与研究'}</small><b>›</b>`,'ocean')}
      </div>
      ${btn('letter','<strong>星城密函</strong><small>'+(cipher?.stage==='play'?'继续密函':'直达双星难题 · 单局')+'</small><b>›</b>','cipher')}
      <div class="under">${btn('quick','随机新单')+btn('lesson','重温教学')+(resume?btn('story','重开工坊'):'')}</div>
      ${resume&&long.version===1?'<small>旧工坊按原规则续玩。重开后可体验商约与新仪器。</small>':''}
      <div class="records">本机最佳　短局 <b>${best('quick')}</b>　工坊 <b>${best('story')}</b>　密函 <b>${best('cipher')}</b></div>
      </div><div class="motes" aria-hidden="true">${'<i>✦</i>'.repeat(8)}</div></main>`;
  }
  function bar() {
    const s=game;
    return `<div class="bar"><strong>${story()?'第 '+s.day+' 日　·　'+E.chapters[Math.floor((s.day-1)/3)]:modes[s.mode]}</strong>
      ${story()?`<span>声誉 <b>${s.rep}/6</b></span><span>金币 <b>${s.gold}</b></span><span>银露 ${s.dew}　逆时砂 ${s.sand}</span>`:''}
      ${story()&&s.version===2?`<span>港灯 ${s.lights}/3　灯火 <b>${s.flame}</b></span>`:''}
      <span>积分 ${s.score}</span><small>${volatile?'本页暂存':'进度自动保存'}</small></div>`;
  }
  const pactName=s=>E.guilds[s.pact.id][0];
  function pactText(s) {
    const {id,hits}=s.pact;
    if(hits.length===2)return '商约已兑现 · 福利保留至章末';
    if(id===4&&hits.length)return hits[0]?'还需一单常规':'还需一单急件';
    return E.guilds[id][1]+'（'+hits.length+'/2）';
  }
  function bargain(s) {
    if(s.version===1)return '';
    const remaining=3-(s.day-1)%3;
    if(s.pact) {
      const guild=E.guilds[s.pact.id];
      return `<div class="bargain"><div><b>${guild[0]}　${pactText(s)}</b>
        <small>${guild[2]}　·　本章余 ${remaining} 日</small></div>${btn('terms','查看商约','slim')}</div>`;
    }
    if(remaining===1)return '<small>章末结算日 · 本章签约已截止</small>';
    return `<div class="bargain"><div><b>${E.partners(s).map(i=>E.guilds[i][0]).join('　或　')}</b>
      <small>签约付 4 金，章内履约两次领取赏金 · ${remaining===2?'今日截止':'也可明日签约'}</small></div>
      ${btn('terms','洽谈商约','ocean')}</div>`;
  }
  function paperwork(s) {
    const ids=s.pact?[s.pact.id]:E.partners(s);
    const until=Math.ceil(s.day/3)*3;
    return `<h2>雾港商约　·　第 ${until} 日截止</h2>
      <p>${s.pact?'已签约，完成进度按当日成功交付结算。':'每章只签一家，签约后立即享受福利。签约前的交付不追溯。'}章末未达标，已付的 4 金不退，不扣声誉。</p>
      ${ids.map(i=>{
        const [name,goal,perk,gold,points]=E.guilds[i];
        return `<article class="promise"><h3>${name}　·　${goal}</h3>
          <p>本章福利　${perk}<br>达成奖励　${gold} 金及 ${points} 分</p>
          ${s.pact?pactText(s):btn('sign-'+i,'与'+name+'签约 · 4 金','gold',s.gold<4)}</article>`;
      }).join('')}
      ${!s.pact&&s.gold<4?'<p>金币不足，仍可正常接单。</p>':''}${btn('close','返回工坊')}`;
  }
  function lamps(s) {
    const choices=[];
    for(let a=0;a<3;a++)for(let b=0;b<3;b++) {
      if(a!==b&&s.gear[a]&&s.gear[b]<2)choices.push(
        btn('transfer-'+a+'-'+b,E.schools[a][0]+' → '+E.schools[b][0],'',!s.flame));
    }
    return `<h2>雾港灯塔　·　余 ${s.flame} 束灯火</h2>
      <p>点亮一盏港灯可得一束灯火。每次使用消耗一束，已点亮的港灯和通关奖励保留。</p>
      <h3>迎船归港</h3><p>声誉 +2，上限为 6。</p>${btn('relight','引航 · 1 灯火','ocean',s.rep===6||!s.flame)}
      <h3>改装设备</h3><p>把左侧设备的一阶转给右侧，接单后不可改装。</p>
      <div class="transfer">${choices.join('')||'<small>有设备后即可改装。</small>'}</div>
      <h3>照明星象</h3><p>也可留到第三章，在实验台上消耗一束，查明双星中的哪一颗生效。</p>
      ${btn('close','返回工坊','gold')}`;
  }
  function lab() {
    const s=game, ev=E.events[E.offer(s,0).event];
    const offers=[0,1].map(r=>{
      const o=E.offer(s,r),c=E.clients[o.client];
      const sky=E.skies[o.sky][0]+(o.other>=0?' / '+E.skies[o.other][0]:'夜');
      return `<article class="order ${r?'rare':''}"><div class="eyebrow">${r?'急 件':'常 规'}　·　${sky}</div>
        <h2>${c[1]}${r?' · 凝萃':''}</h2>
        <p>${c[0]}　「${c[2]}」</p>
        <div>${o.n} 种材料　/　取 ${o.size} 味　/　经费 ${o.funds}</div>
        <p class="muted">${o.lock>=0?'一味封印，无法直接取样':'材料均可直接检测'}</p>
        <div class="optics">${E.lenses[o.lens][0]}　·　${E.instruments(o).map(k=>E.names[k]).join(' / ')}</div>
        ${btn('accept-'+r,o.repair?'付 10 金换芯接急件':(r?'接下急件':'接下常规')+'　+'+o.reward+' 金',r?'ocean':'gold',s.gold<o.repair)}
        ${o.repair?`<small>成功获 ${o.reward} 金及节余款${s.gold<o.repair?' · 金币不足':''}</small>`:''}</article>`;
    }).join('');
    const prices=E.prices(s);
    const gear=s.version===2?[
      ['折光镜','每日免费鉴定或辨影一次','每日免费两次，辨影额度也增至两次'],
      ['观星台','多一条观测线索','再多一条观测线索'],
      ['沙漏炉','每日首次试制免费','每日再补一份逆时砂，最多存三份']
    ]:E.schools;
    const goods=[...gear,['银露','鉴定真值。新仪器中占一次辨影额度。'],['逆时砂','首次错交自动补救。'],
      ['港灯 · '+s.lights+'/3',(s.version===2?'送一束灯火，':'')+'每盏通关加 100 分，三盏解锁结局。']];
    return `<main class="wrap">${bar()}<section class="lab">
      <div class="panel"><div class="heading">${title('今日来信')}<small>二选一 · 第九日须成功</small></div>
      <p class="event">☽　${ev[0]}　${ev[1]}</p>
      ${bargain(s)}
      ${s.version===2?`<div class="wear w${s.wear}"><b>炉芯 ${s.wear}/2</b><i></i><i></i>连赶两单急件后，再赶工需 10 金换芯。接常规免费复原。</div>`:''}
      <div class="offers">${offers}</div>
      <p class="muted">成功声誉 +1，余款每点换 ${E.offer(s,0).event===3?2:1} 金。失败声誉 −2，获 2 金补助。声誉耗尽即关店。</p>
      </div>
      <aside class="panel"><div class="heading">${title('雾市工坊')}${s.version===2?btn('lamps','使用灯火 ×'+s.flame,'slim'):'<small>先采购，再接单</small>'}</div>
      ${goods.map(([name,one,two],i)=>{
        const tier=s.gear[i]||0, price=prices[i],full=i===3?s.dew>=3:i===4?s.sand>=3:!price;
        const desc=tier===2&&i===0?two:tier?one+(tier===1?'，升阶后':'，')+two:one;
        return `<div class="good">${A.item([0,8,2,5,11,8][i])}<div><strong>${name} ${i<3?'· '+tier+' 阶':''}</strong>
          <small>${desc}</small></div>
          ${btn('buy-'+i,full?'已满':price+' 金','',full||price>s.gold,'购买'+name)}</div>`;
      }).join('')}<small>接单前采购 · 设备共 ${s.gear.reduce((a,b)=>a+b,0)}/3 阶 · 稀有品各限购至 3 份</small></aside>
      </section></main>`;
  }
  function route(p,d) {
    const phrase=i=>E.skies[i][0]+' · '+E.skies[i][1]+'，'+E.skies[i][2];
    if(!p.fork)return E.skies[p.sky][1];
    return d.sky<0?'双星待辨':phrase(d.sky);
  }
  function skyCard(p,d) {
    const sky=E.skies[p.sky];
    if(!p.fork)return `<div class="sky"><b>☽ ${sky[0]}　${sky[1]}</b><br>火候取入瓶后${sky[2]}</div>`;
    const line=(id,i)=>`<div class="${d.sky<0?'':d.sky===i?'proven':'ruled'}"><b>${id} · ${E.skies[i][0]}</b>　${E.skies[i][1]}<br>火候取${E.skies[i][2]}</div>`;
    return `<div class="sky fork"><strong>若${E.condition(p)}，用甲，否则用乙</strong>
      ${line('甲',p.sky)+line('乙',p.other)}</div>`;
  }
  function dossier(p) {
    const worlds=E.possible(p),d=E.deductions(p,worlds),n=p.n;
    const example=[
      '若甲为 2，乙为 5，测和得 7，测差得 3。差值没有方向。',
      '若测差得 2，比高得甲小于乙，则乙比甲大 2。再用一条奇偶证词排除不可能的组合。',
      '若离潮得 2，两数之和可能是 '+(n-1)+' 或 '+(n+3)+'。数岸得 0 表示两数都不超过 '+Math.floor(n/2)+'，就可以排除较大的和。',
      '若一味是 1，环距为 1，则另一味是 2 或 '+n+'。称衡得两数之和为 '+(n+1)+' 时，另一味就是 '+n+'。',
      '例如三数为 1、3、5，跨度为 4，居中者为 3。居中指大小次序，未必等于另外两数的平均值。'
    ][p.lens];
    return `<h2>${E.lenses[p.lens][0]} · 实验笔记</h2><p>${E.instrumentText(p)}</p>
      ${p.lens?`<p>辨影把真值与镜像值一起给出。镜像两数之和为 ${n+1}，例如 1 和 ${n}。若二者重合，可直接确定。银露可查真值，每单最多用一次，与辨影共用额度。</p>`:''}
      <p class="sky">${example}</p>${p.lens?'<p>口供中两句话若同真或同假，只要证实一句，另一句的真假也就确定了。「恰有一句为真」则两句真假相反。</p>':''}
      ${p.fork?'<p>先从证据判断星象，再按该条规则调整委托顺序和火候。总表、假设甲和假设乙的标记互相独立。切页只改变笔记，不替你选择答案。</p>':''}
      <h3>按时间回看　·　剩 ${d.count} 种交付</h3><div class="archive">${p.logs.map(c=>`<p><b>${c.source}</b>　${E.describe(p,c)}</p>`).join('')}</div>
      ${btn('close','返回实验台','gold')}`;
  }
  function contract(p,worlds,d) {
    const c=E.clients[p.client];
    return `<article class="panel request">
      <div class="heading">${title(c[1]+(p.risk?' · 凝萃':''))}<small>${c[0]}</small></div>
      ${p.fork?'':`<p>「${c[2]}」</p>`}
      <div class="needs">${p.need.map(sign).join('<i>›</i>')}</div>
      ${skyCard(p,d)}
      ${game.mode==='lesson'?`<p class="lesson">${worlds.length===1?'用下方日志推算。点材料名依次入瓶，再按第一味的刻度调火。':'先点露珀、雪翎旁的圆钮，再点「测和」。用和数减露珀，就知道雪翎的值。'}</p>`:''}
      <div class="heading loghead">${title('实验日志')}${btn('dossier','原理与记录','slim')}</div>
      <div class="logs">${p.logs.slice().reverse().map(c=>`<div><small>${c.source}</small><span>${E.describe(p,c)}</span></div>`).join('')}</div>
      <small class="counts">${worlds.length} 种星纹分布　·　${d.count===1?'交付方案已唯一':'余 '+d.count+' 种交付方案'}</small>
      ${p.hints?`<p class="hint">${hintText(p,worlds)}</p>`:''}
      ${btn('hint',['提示一 · 推荐实验','提示二 · 自动排除（减星）','提示三 · 解析顺序（减星）','已启用全部提示'][p.hints],'wide',p.hints===3)}
    </article>`;
  }
  function hintText(p,worlds) {
    const {fixed,pick,flame,count}=E.advice(p,worlds);
    if(p.hints===3)return '入瓶顺序　'+fixed.map(i=>i<0?'？':mat(p,i)).join(' → ')+
      (flame?'，用'+heatLabel(flame)+'。':'，火候待定。')+(count===1?'':'仍需实验。');
    if(count===1)return '交付方案已唯一，按星象调整委托顺序和火候。';
    if(pick)return '建议'+E.names[pick.kind]+'　'+pick.ids.map(i=>mat(p,i)).join('与')+'。';
    return '可结合试制反馈、剩余道具或现有证据推断。';
  }
  function brew(p,d) {
    const full=p.seq.length===p.size, fee=E.cost(p,'test');
    return `<section class="panel brew">
      <div class="heading">${title('星砂瓶')}${btn('clear','清空','slim',!p.seq.length)}</div>
      <div class="window">${A.flask(p)}</div>
      <small>从左至右入瓶 · 点瓶槽移出</small>
      <div class="slots">${E.range(p.size).map(j=>{
        const i=p.seq[j];
        return btn('remove-'+j,i==null?'＋':icon(p,i)+mat(p,i),'slot',i==null);
      }).join('')}</div>
      <div class="heat">${[1,2,3].map(t=>btn('heat-'+t,heatLabel(t),p.temp===t?'lit':'')).join('')}</div>
      <div class="actions">${btn('test',fee?'试制 −1':'免费试制','',!full||p.funds<fee)+btn('deliver','确认交付','gold',!full)}</div>
      <small>${p.revived?'本单已逆时，本次错交将失败':game.sand?'逆时砂可自动挽回一次错交':'交付定成败，试制可先查对错'}</small>
      ${p.fork&&game.flame&&d.sky<0?btn('illuminate','照明星象 · 1 灯火','ocean'):''}
      ${game.pact?`<small class="obligation">${pactName(game)} · ${pactText(game)}${game.pact.hits.length===2?'':E.eligible(game)?' · 交付可盖章':' · 本单不符'}</small>`:''}
    </section>`;
  }
  const notes=p=>p.sheet?p.pages[p.sheet-1]:p.marks;
  function board(p,worlds) {
    const rows=E.range(p.n), f=p.funds, kind=E.single(p),price=E.cost(p,kind);
    const yes=p.fork?worlds.filter(w=>E.skyFor(p,w)===p.sky):[];
    const page=p.sheet===1?yes:p.sheet===2?worlds.filter(w=>E.skyFor(p,w)===p.other):worlds;
    const tabs=p.fork?`<div class="tabs">${['总表','假设甲','假设乙'].map((label,j)=>{
      const count=[worlds.length,yes.length,worlds.length-yes.length][j];
      return btn('page-'+j,count?label+' '+count:label+' 已排除',p.sheet===j?'chosen':'',!count);
    }).join('')}</div>`:'';
    const body=rows.map(i=>{
      const pin=p.pins.indexOf(i),lock=p.lock===i;
      const pick=btn('pin-'+i,lock?'封':pin<0?'○':pin+1,'pin '+(pin>=0?'chosen':''),lock,lock?'封印材料仅可入瓶':'取样'+mat(p,i));
      const item=btn('add-'+i,icon(p,i)+`<span>${mat(p,i)}<small>刻度 ${p.pips[i]}</small></span>`,'material '+(p.seq.includes(i)?'selected':''),false,'入瓶或移出'+mat(p,i));
      const cells=rows.map(j=>{
        const k=i*p.n+j, m=notes(p)[k];
        const auto=p.hints<2||!page.length?0:page.every(w=>w[i]===j+1)?2:page.every(w=>w[i]!==j+1)?1:0;
        return btn('mark-'+k,['·','×','✓'][auto||m],'cell m'+(auto||m)+(auto?' auto':''),!!auto,mat(p,i)+' · '+E.signs[j+1]+[' 未记',' 排除',' 确定'][auto||m]);
      }).join('');
      return `<div class="row">${pick+item+cells}</div>`;
    }).join('');
    return `<article class="panel board">
      <div class="heading">${title('材料匣')}<strong>经费 ${f}</strong></div>
      <small>${p.fork?'三页独立笔记 · 点名称入瓶 · 点格标 × / ✓':'点名称入瓶 · 点格子标 × / ✓ · 每个数只出现一次'}</small>
      ${tabs}
      <div class="grid n${p.n}"><div class="row"><small>样</small><small>材料 / 刻度</small>${rows.map(j=>sign(j+1)).join('')}</div>${body}</div>
      <div class="heading"><b>${E.lenses[p.lens][0]}　${p.pins.map(i=>mat(p,i)).join(' + ')||'点圆钮取样'}</b>${btn('erase','擦除本页','slim')}</div>
      ${p.lens?`<small class="instrument">${E.instrumentText(p)}</small>`:''}
      <div class="assays">${E.instruments(p).map(k=>btn(k,E.names[k]+' −1','',p.pins.length!==2||!f)).join('')+btn(kind,p.direct===0?'额度用尽':price?E.names[kind]+' −'+price:'免费'+E.names[kind],'',!p.pins.length||f<price||p.direct===0)}</div>
      <small>${p.lens?'辨影取末样的镜像两值 · 余 '+p.direct+' 次':'测差取绝对值 · 只鉴定末样'}${p.lock>=0?' · 封印禁取样':''}</small>
      ${story()?`<div class="assays">${btn('dew',p.usedDew?'本单已用银露':'银露鉴定 ×'+game.dew,'',!p.pins.length||!game.dew||p.direct===0||p.usedDew)+btn('fund','3 金换 1 经费','',game.gold<3||p.bought>=3)}</div>`:''}
    </article>`;
  }
  function play() {
    const p=game.p,worlds=E.possible(p),d=E.deductions(p,worlds);
    if(p.sheet&&d.sky>=0&&d.sky!==(p.sheet===1?p.sky:p.other))p.sheet=0;
    const mobile=`<div class="guide"><div><b>${p.need.map(v=>E.signs[v]).join(' › ')}　${route(p,d)}</b>
      <small>${p.seq.length?noteList(p,p.seq):'瓶中尚无材料'}</small></div>
      ${btn('jump-request','日志')+btn('jump-board','材料')+btn('jump-brew','调火')}</div>`;
    return `<main class="wrap">${bar()}<div class="desk ${p.lens?'mystery':''}">${mobile+contract(p,worlds,d)+brew(p,d)+board(p,worlds)}</div><footer>数字 1–7 入瓶　·　Q / W / E 调火　·　T 试制　·　Esc 暂停　·　B 随手记</footer></main>`;
  }
  function result() {
    const s=game,p=s.p,ans=E.recipe(p),fire=E.heat(p,ans);
    const end=s.stage==='end',won=p.won;
    const sky=E.skyFor(p),next=story()?'story':s.mode==='cipher'?'cipher':'quick';
    const name=story()&&end?(won?s.lights===3?'万家灯火':'初阳重临':s.rep<=0?'橱窗熄灯':'黎明未至'):won?'交付成功':'调制失误';
    const text=story()&&end?(won?(s.lights===3?'三盏港灯同时点亮，海上每一艘归舟都找到了家。':'初阳升起，雾港迎来了新的清晨。')+' 港灯奖励 +'+100*s.lights+' 分。':s.rep<=0?'声誉已耗尽，工坊暂时歇业。':'最后一单失手，星城仍在等待日出。'):won?E.clients[p.client][0]+'收藏了这瓶星光。':'星光逸散了，核对下方配方再出发。';
    return `<main class="wrap">${bar()}<section class="panel result">
      <div class="stars">${mark.repeat(p.stars)+'✧'.repeat(3-p.stars)}</div>
      <h2>${name}</h2><p>${text}</p>
      <div class="sky">本单 +${p.points} 分${story()?'　+'+p.payout+' 金　累计交付 '+s.wins+' 瓶':''}</div>
      ${s.pact?`<small>${pactName(s)} · ${p.bonus?'履约成功！已计入 '+p.bonus+' 金、'+E.guilds[s.pact.id][4]+' 分':s.pact.hits.length===2?'已兑现':s.day%3===0||end?'未达成，保证金不退':(p.stamp?'已盖章 · ':'本单未盖章 · ')+pactText(s)}</small>`:''}
      ${story()&&end&&s.version===2?`<small>已履约 ${s.completed.length}/3　·　港灯 ${s.lights}/3　·　余款 ${s.gold} 金</small>`:''}
      <p>你的配方　${noteList(p,p.seq)}　${heatLabel(p.temp)}</p>
      <p class="answer">正确配方　${noteList(p,ans)}　${heatLabel(fire)}</p>
      <div class="truth">${p.truth.map((v,i)=>`<span>${icon(p,i)}${mat(p,i)} <b>${v+E.signs[v]}</b></span>`).join('')}</div>
      <small>${p.fork?E.condition(p)+(sky===p.sky?' 成立，甲生效':' 不成立，乙生效')+'　·　':''}${E.skies[sky].join('　')}<br>提示二扣一星，提示三、逆时或经费用尽合计再扣一星</small>
      <div class="actions">${btn('home','主菜单')+btn(end?next:'next',end?story()?'新开工坊':s.mode==='cipher'?'再拆一封':'再来一单':'前往第 '+(s.day+1)+' 日','gold')}</div>
      </section></main>`;
  }
  const help=`<h2>炼金师手册</h2>
    <h3>一　读懂来信</h3>
    <p>每味材料藏有一个星纹。看材料匣表头，月是 1，潮是 2，依此类推，所有数字各用一次。刻度是公开的火候参数，与隐藏数字无关。</p>
    <h3>二　推断星纹</h3>
    <p>点圆钮取两样，测和或测差花 1 经费。鉴定花 3 直接查最后一味。例如已知甲是 2，甲乙测和得 5，则乙是 3。点表格的格子循环标记排除、确定、留白。笔记不影响推理结果。</p>
    <p>星秤允许三样两两测和。甲乙加甲丙再减乙丙，除二就是甲。封印不能直接取样，但可以入瓶试制。</p>
    <p>第二章起，镜庭、潮盘、星环、三棱镜轮值。每种仪器只有两种配对实验，点「原理与记录」可看本单示例与证词。辨影给出一对镜像值。每单有一次辨影额度，二阶折光镜有两次。银露占用一次额度查真值，每单限用一次。</p>
    <p>第三章和「星城密函」会遇到双星。先判断条件成立与否，再用甲或乙的整套规则。切换假设页可分别记下自己的推断，数字是与该假设相符的星纹分布数。手写标记不会改变证据。</p>
    <h3>三　依星象入瓶</h3>
    <p>先按委托找出各味，再看下方星象变换顺序。点材料名依次入瓶，点已选材料即可移出。按调整后顺序读刻度选火。试制花 1，日志给出命中的材料数、其中位置也对的数量和当前火候是否等于标准答案。</p>
    <h3>四　守住橱窗</h3>
    <p>三项全对即成功。每星 100 分，每种材料 20 分，急件多 50 分，结余原始经费每点 10 分。二级提示自动排除扣一星，三级解析、用逆时砂或经费用尽合计另扣一星。一级推荐免费。</p>
    <p>工坊有三章九日。每日任选一单，成功加一点声誉，失败扣两点，声誉归零或第九日失败即关店。常规经费较宽裕，急件报酬更高。设备共用三个升阶名额，港灯每盏通关加 100 分，集齐三盏有特别结局。银露替代鉴定，逆时砂自动挽回首次错交并给出试制反馈。每单至多加购三点经费。</p>
    <h3>五　雾港商约</h3>
    <p>每章前两天，接单前可付 4 金签约一家行会。福利维持到本章末，完成两笔符合条件的交付立即获得赏金。未达成不退保证金，也可不签。加购经费不计入原始节余。</p>
    <p>急件令炉芯损耗一格。损耗两格后再接急件要先付 10 金换芯，换完接单后损耗一格。接常规可免费清空损耗。</p>
    <p>三盏港灯依次为 18、24、30 金。每盏赠一束灯火，可引航恢复声誉、转移一阶设备，或在双星实验中辨明星象。用掉灯火不影响结局。旧版存档按原规则继续。</p>
    <p>短局与经营分别自动保存。数字键按行入瓶，Q W E 调火，T 试制，Esc 暂停。B 呼出随手记。</p>`;
  function report() {
    const active=!!running()&&!popup&&!document.hidden;
    if(active!==status) window.ArcadeSolo?.active(active);
    status=active;
  }
  function open(kind) {
    if(!popup)prevFocus=document.activeElement?.dataset?.act;
    popup=kind;
    const back=btn('close','返回','gold');
    let html;
    if(kind==='help')html=help+back;
    else if(kind==='pause')html=`<h2>炉火已暂停</h2><p>${volatile?'进度仅在本页保留。':'本局进度已保存。'}</p>${btn('close','继续调制','gold')+btn('home','主菜单')+(game.mode==='cipher'?btn('cipher','换封密函'):'')}`;
    else if(kind==='terms')html=paperwork(game);
    else if(kind==='lamps')html=lamps(game);
    else if(kind==='dossier')html=dossier(game.p);
    else if(kind==='illuminate')html=`<h2>借灯火观星？</h2><p>消耗一束灯火，只揭示本单生效的星象，不扣星。</p>${btn('close','保留')+btn('shine','确认照明','gold')}`;
    else if(kind==='deliver') {
      const p=game.p;
      html=`<h2>交给委托人？</h2><p>${noteList(p,p.seq)}　${heatLabel(p.temp)}</p>
      <p>${game.sand&&!p.revived?'若有错误，将消耗一份逆时砂。':'本次交付将直接结算。'}</p>${btn('close','再检查')+btn('finish','封瓶交付','gold')}`;
    } else html=`<h2>重开${kind==='story'?'工坊':kind==='cipher'?'密函':'短局'}？</h2><p>将替换该模式尚未完成的存档。</p>${btn('close','保留')+btn('replace-'+kind,'确认重开','gold')}`;
    shell.inert=true;overlay.hidden=false;
    overlay.innerHTML=`<section class="panel modal" role="dialog" aria-modal="true" aria-label="炼金手札">${html}</section>`;
    if(!document.querySelector('dialog[open]')) overlay.querySelector('button').focus({preventScroll:true});
    if(kind==='help')window.ArcadeSolo?.guide?.('#overlay .modal>h2');
    report();
  }
  function close(resume=true) {
    popup='';overlay.hidden=true;overlay.innerHTML='';shell.inert=false;
    if(prevFocus)shell.querySelector('[data-act="'+prevFocus+'"]')?.focus({preventScroll:true});
    if(resume)report();
  }
  function draw(reset=false) {
    const focus=document.activeElement?.dataset?.act;
    const scroll=shell.querySelector('.logs')?.scrollTop||0;
    shell.innerHTML=nav()+(!game?menu():game.stage==='lab'?lab():game.stage==='play'?play():result());
    document.body.classList.toggle('atdesk',game?.stage==='play');
    if(reset) window.scrollTo(0,0);
    else {
      if(scroll&&shell.querySelector('.logs'))shell.querySelector('.logs').scrollTop=scroll;
      if(focus)shell.querySelector('[data-act="'+focus+'"]:not(:disabled)')?.focus({preventScroll:true});
    }
    report();
  }
  function launch(s) {
    game=s;persist();draw(true);
  }
  function handle(action) {
    const [key,value,to]=action.split('-'), i=Number(value);
    let tone='tap', reset=false, info='';
    if(key==='close'){close();return}
    if(key==='home'){close(false);game=null;draw(true);say('');return}
    if(key==='jump'){shell.querySelector('.'+value).scrollIntoView({block:'start'});return}
    if(key==='audio'){sound=!sound;write('sound',sound?'on':'off');draw();audio();return}
    if(['pause','help','deliver','terms','lamps','dossier','illuminate'].includes(key)){open(key);return}
    if(key==='letter') {
      const s=saved('cipher');
      launch(s?.stage==='play'?s:E.create('cipher',seed()));audio('scan');return;
    }
    if(key==='short'||key==='long') {
      const long=key==='long',s=saved(long?'story':'quick');
      launch(s&&s.stage!=='end'?s:E.create(long?'story':read('learned')?'quick':'lesson',seed()));
      audio('pour');return;
    }
    if(modes[key]) {
      const old=saved(slot(key));
      if(old&&old.stage!=='end')return open(key);
      launch(E.create(key,seed()));audio('pour');return;
    }
    if(key==='replace'){close();launch(E.create(value,seed()));return}
    if(!game)return;
    const p=game.p;
    let cmd;
    if(['transfer','relight','sign','shine'].includes(key)) {
      close(false);tone='scan';
      if(key==='transfer'){cmd=[key,i,Number(to)];info='设备改装完成'}
      if(key==='relight'){cmd=[key];info='归船带来新的声誉'}
      if(key==='sign'){cmd=[key,i];info='已签约 · '+E.guilds[i][0]}
      if(key==='shine')cmd=['illuminate'];
    } else if(key==='buy'||key==='accept') {
      cmd=[key,i];reset=key==='accept';tone='scan';
    } else if(key==='next'){cmd=[key];reset=true}
    else if(game.stage!=='play')return;
    else if(key==='add') {
      if(p.seq.includes(i))p.seq.splice(p.seq.indexOf(i),1);
      else if(p.seq.length===p.size)return say('瓶槽已满，先点一味移出');
      else {p.seq.push(i);tone='pour'}
      info='入瓶　'+(noteList(p,p.seq)||'已清空');
    } else if(key==='clear')p.seq=[];
    else if(key==='remove')p.seq.splice(i,1);
    else if(key==='heat')p.temp=i;
    else if(key==='pin') {
      if(p.pins.includes(i))p.pins.splice(p.pins.indexOf(i),1);
      else p.pins=[...p.pins.slice(-1),i];
    } else if(key==='page')p.sheet=i;
    else if(key==='mark')notes(p)[i]=(notes(p)[i]+1)%3;
    else if(key==='erase')notes(p).fill(0);
    else if([...E.instruments(p),E.single(p),'dew'].includes(key))cmd=[key,...(key===E.single(p)||key==='dew'?p.pins.slice(-1):p.pins)];
    else if(key==='hint'||key==='fund')cmd=[key];
    else if(key==='test'||key==='finish') {
      if(key==='finish')close(false);
      cmd=[key==='test'?'test':'deliver',p.temp,...p.seq];
    } else return;
    if(cmd) {
      const len=p?.logs.length;
      if(!E.apply(game,cmd)){report();return say('该实验已记录，或条件不足')}
      if(key==='finish'&&game.stage!=='play') {
        reset=true;tone=p.won?'ok':'no';
        if(game.mode==='lesson')write('learned','yes');
      } else if(p&&p.logs.length>len) {
        info=(key==='finish'?'逆时砂生效！':'')+E.describe(p,p.logs.at(-1));
        tone=key==='finish'?'no':'scan';
        shell.querySelector('.logs').scrollTop=0;
      }
    }
    persist();draw(reset);audio(tone);
    if(info)say(info);
    else if(reset)say('');
  }
  for(const area of [shell,overlay])area.addEventListener('click',e=>{
    const button=e.target.closest('button[data-act]');
    if(button&&!button.disabled&&!!popup===(area===overlay))handle(button.dataset.act);
  });
  function pause() {
    if(!running())return;
    if(popup&&popup!=='deliver')return;
    open('pause');
  }
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true],dialog')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape') {
      if(popup)close();else pause();
      return;
    }
    if(popup||game?.stage!=='play')return;
    const row=Number(e.key)-1;
    const action=row>=0&&row<game.p.n?'add-'+row:({KeyQ:'heat-1',KeyW:'heat-2',KeyE:'heat-3',KeyT:'test'})[e.code];
    if(action) {e.preventDefault();handle(action)}
  });
  draw();
})();
