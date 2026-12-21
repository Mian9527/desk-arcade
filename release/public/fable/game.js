'use strict';
(()=>{
  const game=window.Fable,{animal,scene,sparks,landmark}=window.FableArt;
  const {species:D,types:T,maxHP,zone,total,tales,duets,duetFor}=game;
  const el=document.getElementById('valley');
  const names={trial:'双战试炼',trek:'山谷远征'};
  const relics=['锋羽 · 全队伤害 +3','木心 · 前排减伤 3','丰收 · 持有 3 果时伤害 +5','火种 · 初始能量 +2'];
  const icons={
    crest:'M12 1 21 12 12 23 3 12Z M5 3 10 13 12 16 14 13 19 3M12 16V9',
    sound:'M3 9H7L13 4V20L7 15H3Z M16 8Q20 12 16 16M19 5Q26 12 19 19',
    mute:'M3 9H7L13 4V20L7 15H3Z M16 9 22 15M22 9 16 15',
    book:'M12 6Q7 2 2 4V19Q7 17 12 21Q17 17 22 19V4Q17 2 12 6V21',
    trial:'M2 3 7 4 18 16 16 18 4 7ZM22 3 17 4 13 8M10 15 4 21M13 20 20 13M17 17 21 21M4 13 11 20',
    trek:'M2 20 8 8 12 14 16 5 23 20ZM13 11 16 13 19 11M4 3 8 3 6 5Z',
    pause:'M8 4V20M16 4V20',
    attack:'M4 20 9 15M4 11 13 20M7 14 15 4 21 3 20 9 10 17',
    skill:'M12 1Q13 10 22 12Q13 14 12 23Q10 14 2 12Q10 10 12 1ZM4 2V7M1.5 4.5H6.5',
    guard:'M12 2 21 6 19 16 12 22 5 16 3 6ZM8 12 11 15 16 9',
    join:'M12 21 3 12C-2 4 8 1 12 7C16 1 26 4 21 12Z',
    duet:'M7 5 2 12 7 19 12 12ZM17 5 12 12 17 19 22 12ZM12 2V6M12 18V22',
    fruit:'M12 8C-1 3 2 21 12 21C22 21 25 3 12 8ZM12 8Q10 2 6 2M12 7Q12 1 19 2Q18 7 12 7',
    arrow:'M3 12H21M14 5 21 12 14 19',back:'M21 12H3M10 5 3 12 10 19',
    rules:'M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M9 9C9 4 19 7 13 12L12 14M12 17V17.4'
  };
  const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="ico"><path d="${icons[k]}"/></svg>`;
  const btn=(key,label,cls='',disabled=false)=>`<button type="button" data-key="${key}" ${key==='trial'||key==='trek'?`aria-label="${label.includes('<strong>')?names[key]:'再来一次'}"`:''} class="${cls}" ${disabled?'disabled':''}>${label}</button>`;
  const tag=t=>`<b class="type t${t}">${T[t]}</b>`;
  const title=u=>['','锐','岩'][u.evo]+D[u.id].name;
  globalThis.window?.ArcadeSolo?.track?.('strategy',()=>s);
  let bad=false,ctx,view='home',under='home',s,log='',fx=null,selection=[];
  const read=k=>{try{return localStorage.getItem('fable.'+k)}catch{bad=true;return null}};
  const write=(k,v)=>{try{if(v)localStorage.setItem('fable.'+k,JSON.stringify(v));else localStorage.removeItem('fable.'+k)}catch{bad=true}};
  const saved={trek:game.restore(read('trek')),trial:game.restore(read('trial'))};
  let stats={trek:0,trial:0,seen:[],friends:[],songs:[],tales:[],endings:[],seals:[],mute:false};
  try{
    const v=JSON.parse(read('record'));
    if(v){
      for(const k of ['trial','trek'])if(Number.isInteger(v[k])&&v[k]>0&&v[k]<5000)stats[k]=v[k];
      for(const [k,n] of Object.entries({seen:9,friends:6,songs:duets.length,tales:tales.length,endings:2,seals:6})){
        if(Array.isArray(v[k]))stats[k]=Array.from({length:n},(_,i)=>i).filter(i=>v[k].includes(i));
      }
      stats.mute=v.mute===true;
    }
  }catch{}
  const playing=()=>view==='play'&&!['won','lost'].includes(s.phase);
  function save(){
    saved[s.mode]=playing()?s:null;
    write(s.mode,saved[s.mode]);
    if(s.phase==='won')stats[s.mode]=Math.max(s.score,stats[s.mode]);
    const merge=(k,ids)=>{stats[k]=[...new Set([...stats[k],...ids])]};
    merge('seen',[...s.met,...s.friends]);
    merge('friends',s.friends);
    merge('songs',s.songs);
    merge('seals',s.seals);
    merge('tales',s.visits.map(v=>v.id));
    merge('endings',s.visits.filter(v=>v.pick>=0&&game.taleAt(v).ending).map(v=>v.id-10));
    write('record',stats);
  }
  function sound(kind){
    if(stats.mute)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended')ctx.resume();
      const notes={attack:[196,147],skill:[392,587,784],guard:[247,330],join:[440,554,659],
        duet:[330,494,659,740,988],relay:[440,880,1109],decide:[392,494,587],won:[330,440,554,659,880],lost:[330,294,220]};
      (notes[kind]||[523,659]).forEach((n,i)=>{
        const tone=ctx.createOscillator(),vol=ctx.createGain(),t=ctx.currentTime+i*.084;
        tone.type=kind==='attack'?'triangle':'sine';tone.frequency.value=n;
        vol.gain.setValueAtTime(.001,t);vol.gain.linearRampToValueAtTime(.07,t+.012);
        vol.gain.exponentialRampToValueAtTime(.001,t+.32);
        tone.connect(vol).connect(ctx.destination);tone.start(t);tone.stop(t+.33);
      });
    }catch{}
  }
  const top=()=>`<header><a href="/">${icon('back')}街机厅</a>
    <span class="mark">${icon('crest')}灵兽山谷</span>
    <nav>${btn('book',icon('book')+'图鉴','nav')}${btn('rules',icon('rules')+'玩法','nav')}
    ${btn('audio',icon(stats.mute?'mute':'sound')+(stats.mute?'静音':'音效'),'nav')}
    ${playing()?btn('pause',icon('pause')+'暂停','nav'):''}</nav></header>`;
  function home(){
    return `<div class="home"><div class="lead"><div class="kicker">山 海 异 闻 录 <i></i> 契 约 篇</div>
      <h1>灵兽<span>山谷</span><b>山<br>灵</b></h1>
      <p>听见林间的铃声了吗？<br>结伴寻访山谷奇遇，合力唤醒悬月神殿。</p>
      ${['trial','trek'].map(m=>`<div class="mode">${btn(m,icon(m)+`<span><strong>${names[m]}</strong><small>${m==='trial'?'即刻出发 · 2 场遭遇':'自选搭档 · 3 境 9 战'}</small></span>`+icon('arrow'),m==='trial'?'primary':'second')}
      ${saved[m]?btn('resume-'+m,`续玩<small>第 ${saved[m].step+1} 战</small>`,'resume'):''}</div>`).join('')}
      <div class="records">${icon('book')} 图鉴 ${stats.seen.length}/9　·　合技 ${stats.songs.length}/16　·　奇遇 ${stats.tales.length}/15</div>
      <small class="best">试炼最高 ${stats.trial||'—'}　·　远征最高 ${stats.trek||'—'}</small>
      </div></div>`;
  }
  function panel(head,sub,body,back=''){
    return `<section class="panel"><div class="orn">${icon('crest')}</div><h2>${head}</h2><div class="subtitle">${sub}</div>${body}${back?btn('back',back,'plain'):''}</section>`;
  }
  function choose(){
    return panel('选择同行者','三境九战，途中六次奇遇。选一对搭档出发，再寻找能接力的第三只。',
      `<div class="choices">${game.pairs.slice(0,3).map(([a,b],i)=>btn('pair-'+i,`<div class="duo">${animal(a)+animal(b)}</div>
      <strong>${D[a].name} · ${D[b].name}</strong>${songLine(a,b)}`,'card')).join('')}</div>
      ${btn('custom',icon('duet')+'自由组队','second')}<small>结交过的灵兽可以成为下次远征的初始伙伴。</small>`,'返回');
  }
  const songLine=(a,b)=>{
    const song=duetFor(a,b);
    return `<span class="songname">${song.name}</span><small>${song.text}</small>`;
  };
  const unlocked=id=>id<3||stats.friends.includes(id);
  function custom(){
    const index=selection.length===2?game.pairs.findIndex(p=>selection.every(i=>p.includes(i))):-1;
    return panel('自由组队','选两只伙伴，点击已选伙伴可取消。进入路线后可调换首位。',
      `<div class="picks">${D.slice(0,6).map(d=>btn('pickmate-'+d.id,animal(d.id)+
        `<span>${tag(d.type)} ${d.name}<small>${unlocked(d.id)?d.trait:'结交后解锁'}</small></span>`,
        selection.includes(d.id)?'selected':'',!unlocked(d.id))).join('')}</div>
      <div class="pairpreview">${index>=0?songLine(...selection):'已选择 '+selection.length+' / 2'}</div>
      <div class="row">${btn('choose','返回搭档','second')+btn('pair-'+index,'携手出发','primary',index<0)}</div>`);
  }
  const fruit=()=>`<span class="fruit">${icon('fruit')} 灵果 ${s.fruit}</span>`;
  const info=()=>`<div class="info"><b>${game.zones[zone(s)]}</b>
    <div class="track">${Array.from({length:total(s)},(_,i)=>`<i class="${i<s.step?'past':i===s.step?'now':''} ${(i+1)%3===0||i===total(s)-1?'boss':''}"></i>`).join('')}</div>
    第 ${s.step+1}/${total(s)} 战 ${fruit()}${btn('journal','旅记','journalLink')}</div>`;
  const health=(u,max)=>`<div class="health"><meter min="0" max="${max}" value="${u.hp}" low="${max*.3}" high="${max*.7}" optimum="${max}"></meter><b>${u.hp} / ${max}</b></div>`;
  const energy=u=>`<span class="energy" role="img" aria-label="能量 ${u.e} / 5">${[1,2,3,4,5].map(i=>`<i class="${u.e>=i?'on':''}"></i>`).join('')}</span>`;
  function bench(){
    const fight=s.phase==='fight',b=s.battle;
    return `<div class="bench">${s.team.map((u,i)=>{
      const active=(fight?b.front:0)===i;
      const plan=fight&&u.hp&&!active&&!b.changed?game.preview(s,i):null;
      const next=plan?.echo?'接力 +'+plan.relayPower:plan?.duet&&!plan.duet.reason?duets[plan.duet.id].name:'';
      return btn('swap-'+i,`${animal(u.id,u.evo)}<div>${tag(D[u.id].type)} ${title(u)}
        ${health(u,maxHP(u))}${fight?energy(u):''}</div><small>${!u.hp?'倒下':active?'首位':fight&&b.changed?'后排':(fight?'QWE'[i]+' ':'')+(next||'换上')}</small>`,'member '+(active?'current':next?'call':''),active||!u.hp||fight&&b.changed);
    }).join('')}</div>`;
  }
  const terrain=()=>`<p>${game.ground[zone(s)]}　${s.relics.map(i=>relics[i]).join('　')}</p>`;
  const scope=o=>o.quest?'挑战':o.once?'本战':o.power?'本境':'即刻';
  const ongoing=()=>s.visits.filter(v=>v.pick>=0&&game.powers(s).has(game.taleAt(v).power));
  const reunion=id=>game.choices(s,id).find(o=>o.needs!==undefined&&!o.locked);
  function benefits(o){
    const parts=[];
    if(o.effect)parts.push(o.effect);
    if(o.fruit)parts.push('灵果 +'+o.fruit);
    if(o.heal)parts.push('全队回复 '+o.heal);
    if(o.healLead)parts.push('首位回复 '+o.healLead);
    if(o.energy)parts.push(o.energy===5?'全队能量充满':'全队能量 +'+o.energy);
    return parts.join('，');
  }
  const outcome=v=>v.success===true?'挑战完成':v.success===false?'挑战未完成':'';
  const omen=()=>game.omens[s.battle?.omen];
  function omenHint(){
    const t=s.battle.turn;
    return ['每三轮加盾','敌方会自愈','普攻与普通绝技 −9','重击波及后排',
      t%2?'绝技减半':'普攻减半','每三轮清能'][s.battle.omen];
  }
  function notes(){
    const v=game.latest(s);
    const challenge=v&&v.pick>=0&&game.taleAt(v).quest;
    const items=ongoing().map(x=>game.taleAt(x).name);
    if(omen())items.unshift(omen().name+' · '+omenHint());
    if(challenge)items.unshift(challenge==='swift'?'快战 '+Math.min(s.battle.turn,4)+'/4'+(s.battle.turn>4?' 已超时':''):'合技挑战'+(s.battle.used.length?' 已达成':''));
    if(s.battle?.frost)items.push('凝霜 '+s.battle.frost+' 轮');
    if(s.battle?.wall)items.push('岩阵 '+s.battle.wall+' 轮');
    return items.length?btn('journal',items.join(' · ')+'　›','blessings'):'';
  }
  function route(){
    const events=game.paths(s),sky=game.skyType(s);
    return panel(s.options[0].id>=6?'首领现身':'选择路线',info(),`${terrain()}${notes()}
      <div class="choices">${s.options.map(({id,w,gift},i)=>{
        const eid=events[i],e=tales[eid],weather=sky??w,extra=game.omens[game.omenAt(s,i)];
        return btn('enter-'+i,`<small>${['西径','东径'][i]}　${game.weather[weather]} · ${T[weather]}伤害 +3</small>${animal(id)}
        <strong>${tag(D[id].type)} ${D[id].name}</strong><small>${game.gifts[gift]}</small>
        ${e?`<span class="rumor">${reunion(eid)?'重逢':'奇遇'} · ${e.title}</span>
          <small>可合技 · ${[...new Set(s.team.map(u=>duetFor(u.id,id).name))].join(' / ')}</small>`:
          extra?`<span class="rumor risk">异象 · ${extra.name}</span><small>${extra.text}</small><small class="prize">胜利额外 +120 分、1 灵果</small>`:
          s.mode==='trek'?`<span class="rumor">常规迎战</span><small>遵循本境地形和首领意图</small>`:''}`,'card route'+(extra?' danger':''));
      }).join('')}</div>
      ${bench()}<small>点击后排调整首位　·　木克潮，潮克焰，焰克木</small>`);
  }
  function eventPage(){
    const v=game.latest(s),e=tales[v.id],b=s.battle,o=s.options[v.side],again=reunion(v.id);
    const actions=game.choices(s,v.id).filter(x=>!x.locked);
    return panel(e.title,info(),`<div class="storyWindow">${scene(zone(s))}${animal(e.guide)}${landmark(e.art,zone(s))}${sparks()}
      <span>${again?'故人重逢':'路上奇遇'}　·　${['西径','东径'][v.side]}</span></div>
      <p class="storyText">${e.story}</p>
      <div class="arrived">已抵达${game.gifts[o.gift].split(' · ')[0]}　·　即将遭遇 ${tag(D[b.id].type)} ${D[b.id].name}　·　${game.weather[game.skyType(s)??b.w]}</div>
      <div class="offers">${actions.map((a,i)=>btn('decide-'+i,`<small>${scope(a)}${a.free?' · '+D[a.helper].name+' 相助':a.cost?' · 消耗 '+a.cost+' 果':''}</small>
        <strong>${a.name}</strong><span>${benefits(a)}</span>
        ${a.reason?`<em>${a.reason}</em>`:a.follow!==undefined?`<em>后续 · ${tales[a.follow].title}</em>`:a.ending?`<em>结局 · ${a.ending}</em>`:''}`,
        a.needs!==undefined?'storyChoice':'',!!a.reason)).join('')}</div>
      ${bench()}<small>可先调整首位，选定后进入战斗。标有「本境」的效果持续到本境首领战结束。</small>`);
  }
  function duetBar(p){
    const b=s.battle;
    if(p.duet){
      const plan=p.duet,d=duets[plan.id],lead=s.team[b.from];
      return btn('duet',`${icon('duet')}<b>${d.name} · ${plan.damage+p.burn}</b>
        <span>${d.text}</span><small>${plan.reason||title(lead)+' −'+plan.cost+' 能 · 出战者 −1 能'}</small><kbd>5</kbd>`,'duetBar lit',!!plan.reason);
    }
    const partners=s.team.map((u,i)=>({u,i})).filter(({u,i})=>u.hp&&i!==b.front);
    const usable=partners.filter(({u})=>!b.used.includes(duetFor(u.id,s.team[b.front].id).id));
    const prompt=b.echo>=0?'接力！本轮让'+title(s.team[b.echo])+'普攻，额外伤害 +'+game.preview(s,b.echo).relayPower:
      !partners.length?'需要两只存活的伙伴':!usable.length?'当前搭档的合技已用完':
      b.from===b.front?'换上搭档，再按 5 合技':'先普攻留印，再换上搭档';
    return `<div class="duetBar ${b.echo>=0?'relay':''}">${icon('duet')}<b>${b.echo>=0?'三兽接力':'合技'}</b><span>${prompt}</span>
      ${btn('journal','查看组合','guideLink')}</div>`;
  }
  function fight(){
    const b=s.battle,u=s.team[b.front],d=D[u.id],r=D[b.id],p=game.preview(s),a=p.act;
    const powers=game.powers(s);
    const intent=p.evade?'家书庇护 · 落空':a.kind==='c'?'下回合护盾 '+a.extra:
      a.kind==='s'||p.quake?powers.has('sail')?'后排蓄能 +1':b.wall?'后排受保护':'后排 −'+(p.quake?9:a.extra):
      a.kind==='d'?b.wall?'汲能无效':'能量 −1':'';
    const warning=p.drain?'格挡或合技保能':b.omen===0&&b.turn%3===0?'叶盾 +22':b.omen===1?'连携、合技或接力阻止回复':'';
    const join=p.canJoin?(p.low?'免费结交':'交出 1 灵果'):`信任 ${b.bond}/2 + 1 果，或血量 ≤ ${Math.floor(b.max*.35)}`;
    const hint=b.id>=6?'首领半血唤起同系天气 · 本战不可结交':s.mode==='trial'&&!s.area?'试试普攻 → 换云帆鳐 → 绝技 → 结交':'普攻留印，换异系用绝技触发连携';
    const move=(key,label,small,num,disabled=false,cls='')=>btn(key,`${icon(key)}<span><b>${label}</b><small>${small}</small></span><kbd>${num}</kbd>`,'move '+cls,disabled);
    const echo=fx?.source!==undefined;
    return `<section class="battle">${info()}${notes()}
    <div class="arena">${scene(zone(s))}${sparks()}
      <div class="status left"><strong>${tag(d.type)} ${title(u)}</strong> ${energy(u)} <small class="charge">${u.e}/5</small>
        ${health(u,maxHP(u))}<small>${d.temper} · ${d.trait}</small></div>
      <div class="status right"><strong>${tag(r.type)} ${r.name}</strong>　${b.id>=6?'首领':r.temper}
        ${health(b,b.max)}<small>${b.shield?'盾 '+b.shield+'　':''}${b.fire?'灼伤 6 × '+b.fire+'　':''}${b.id<6?'信任 '+b.bond+'/2':powers.has('sky')?'星盘锁定天气':b.hp*2>b.max?'半血转为'+game.weather[r.type]:'觉醒 · 同系天气'}</small></div>
      ${echo?`<div class="spirit">${animal(fx.source)}</div><div class="arc">${icon('duet')}</div>`:''}
      <div class="actor ally ${fx?.hurt?'hurt':''}">${animal(u.id,u.evo)}${fx?.hurt?`<em>−${fx.hurt}</em>`:''}</div>
      <div class="actor rival ${b.id>=6?'big':''} ${fx?.hit?'hurt':''}"><div>${animal(b.id)}</div>${fx?.hit?`<em>−${fx.hit}</em>`:''}</div>
      <div class="readout"><b>第 ${b.turn} / ${p.limit} 回合</b>
        <div class="intent">敌意图 · ${a.name} ${a.kind==='c'?'':p.incoming}<small>${intent}</small><small>${warning}</small></div>
        <span>${game.weather[b.w]} · ${T[b.w]}伤害 +3</span><small>${game.ground[zone(s)]}</small>
      </div>
    </div>
    <div class="console">
      <div class="report" role="status">${log||hint} <b>${b.link===-1?'无印记':T[b.link]+'印 · '+(p.combo?'连携就绪':'换异系连携')}</b></div>
      <div class="moves">
      ${move('attack',(p.echo?'接力 · ':'')+'普攻 '+(p.attack+p.burn),'留'+T[d.type]+'印 · 能量 +'+p.attackGain+(p.attackBlock?' · 减伤 '+p.attackBlock:''),1,false,p.echo?'ready':'')}
      ${move('skill',(p.combo?'连携 · ':'')+d.skill+' '+(p.special+p.burn),'耗 3 · '+d.effect+(p.combo?' · 减伤 6':''),2,u.e<3,p.combo?'ready':'')}
      ${move('guard','格挡 '+p.block,'能量 +2 · '+(b.guarded?'连续减效':a.kind==='c'?'敌方不攻击':b.id>=6?'抵挡来袭':'挡攻击加信任'),3)}
      ${move('join','结交',b.id>=6?'首领不可结交':join,4,!p.canJoin,p.canJoin?'ready':'')}
      </div>${duetBar(p)}${bench()}
    </div></section>`;
  }

  function camp(){
    const v=game.latest(s);
    return panel('篝火营地',info(),`<p>${log||'抵达营地'} · 全队已恢复 8（含倒下者）<br>
      ${v&&outcome(v)?`<b class="quest">${outcome(v)} · ${v.success?game.taleAt(v).effect:'本次未获得额外报酬'}</b>`:'任选一次培养或休整，随后继续旅程。'}</p>
      <div class="choices">${s.team.map((u,i)=>`<div class="card train">${animal(u.id,u.evo)}
        <strong>${tag(D[u.id].type)} ${title(u)}</strong>${health(u,maxHP(u))}
        ${u.evo?`<p>已进化 · ${u.evo===1?'锐角':'岩冠'}</p>`:
          btn('fang-'+i,'锐角 · 伤害 +4','minor',s.fruit<2)+btn('shell-'+i,'岩冠 · 生命 +20，格挡 +6','minor',s.fruit<2)}</div>`).join('')}</div>
      <small>进化消耗 2 灵果，额外恢复 12。岩冠同时补满新增生命。</small>
      <div class="row">${btn('rest','围炉 · 全队恢复 22','primary')}${btn('pick','采集 · 灵果 +2','second')}</div>`);
  }
  function join(){
    const id=s.battle.id;
    return panel('结下新契约',(game.powers(s).has('bud')?'岩冠 · ':'')+D[id].name+' 愿意同行。选择一只离队，或放新伙伴回山谷。',
      `<div class="choices">${s.team.map((u,i)=>btn('replace-'+i,animal(u.id,u.evo)+`<strong>送别${title(u)}</strong>${health(u,maxHP(u))}
      <small>入队后可配 · ${s.team.filter(other=>other!==u).map(v=>duetFor(v.id,id).name).join(' / ')}</small>`,'card')).join('')}</div>${btn('replace-3','放归新伙伴','plain')}`);
  }
  function reward(){
    const start=zone(s)*2;
    return panel('首领的传承',(omen()?omen().name+' 已破，额外获得 120 分和 1 灵果。':'')+'击败'+D[s.battle.id].name+'，选择一件信物，持续到本次旅程结束。',
      `<div class="row">${[start,start+1].map(i=>btn('relic-'+i,icon(i%2?'guard':'skill')+relics[i],'primary')).join('')}</div>`);
  }
  function end(){
    const win=s.phase==='won';
    return panel(win?'山谷回响':'旅途暂歇',win?'你赢得了'+D[s.battle.id].name+'的认可。':s.battle.front===-1?'全队倒下。留意重击，格挡后再反攻。':'回合耗尽。尝试换位连携，加快攻势。',
      `<div class="portraits">${s.team.map(u=>animal(u.id,u.evo)).join('')}</div>
      <h3>${names[s.mode]}　·　${s.score} 分</h3>
      <p>胜利 ${s.step+Number(win)}/${total(s)}　·　共 ${s.rounds} 回合　·　结识 ${s.friends.length} 种伙伴</p>
      ${s.seals.length?`<p class="prize">${s.seals.length===3?'三境平定':'破除异象'} · ${s.seals.map(id=>game.omens[id].name).join('、')}</p>`:''}
      ${btn('journal','旅记 · '+s.visits.length+' 次奇遇　'+s.songs.length+' 种合技　'+s.relays+' 次接力','plain')}
      <div class="row">${btn(s.mode==='trial'?'again':s.mode,'再来一次','primary')}${s.mode==='trial'?btn('next','换境 · '+game.zones[(s.area+1)%3],'second'):!s.startAt?btn('retry','同图再战','second'):''}${btn('home','返回主菜单','second')}</div>`);
  }
  const tabs=()=>`<div class="row tabs">${[['book','灵兽'],['songs','合技谱'],['tales','奇遇录']].map(([key,label])=>
    btn(key,label,key===view?'primary':'second',key===view)).join('')}</div>`;
  function book(){
    return panel('山谷图鉴','相遇 '+stats.seen.length+'/9　·　结契 '+stats.friends.length+'/6　·　图鉴跨旅程保留',
      `${tabs()}<div class="album">${D.map(d=>`<div class="entry ${stats.seen.includes(d.id)?'':'dim'}">${animal(d.id)}
      <div><strong>${tag(d.type)} ${d.name}</strong><small>${d.temper} · ${d.id>=6?'首领':stats.friends.includes(d.id)?'已结契':'可结交'}</small>
      <small>${d.trait}</small><small>${d.skill} · ${d.id===5?'额外伤害 8':d.effect}</small></div></div>`).join('')}</div>`,'返回');
  }
  function songEntry(d,caption,lit){
    return `<div class="songEntry ${lit?'known':''}"><small>${caption}</small><b>${d.name}</b><span>${d.text}</span></div>`;
  }
  function songBook(){
    return panel('合技谱','已施展 '+stats.songs.length+'/16　·　普攻留印 → 换上另一只 → 按 5 合技',
      `${tabs()}<div class="songs">${duets.map(d=>songEntry(d,d.a===null?'任意两只同种伙伴':D[d.a].name+' × '+D[d.b].name,
        stats.songs.includes(d.id))).join('')}</div>`,'返回');
  }
  function taleBook(){
    return panel('奇遇录','已遇 '+stats.tales.length+'/15　·　故事结局 '+stats.endings.length+'/2',
      `${tabs()}<div class="atlas">${game.zones.map((z,i)=>`<div><h3>${z}</h3>
      ${tales.slice(i*5,5+i*5).map((e,k)=>{
        const id=i*5+k,known=stats.tales.includes(id);
        return `<div class="atlasItem ${known?'':'unseen'}">${landmark(e.art,i)}<span>${e.title}
        <small>${known?e.options.slice(0,2).map(o=>o.name).join(' / '):'尚未遇见'}</small></span></div>`;
      }).join('')}</div>`).join('')}</div>
      <p>${[0,1].map(i=>stats.endings.includes(i)?tales[10+i].options[2].ending:'未完成 · '+tales[i].title).join('　/　')}</p>
      <p class="prize">已破异象 ${stats.seals.length}/6　${stats.seals.map(i=>game.omens[i].name).join(' · ')}</p>`,'返回');
  }
  function journal(){
    const list=[];
    s.team.forEach((u,i)=>s.team.slice(i+1).forEach(v=>{
      const d=duetFor(u.id,v.id);
      const used=s.phase==='fight'&&s.battle.used.includes(d.id);
      list.push(songEntry(d,title(u)+' × '+title(v)+(used?' · 本战已用':''),!used));
    }));
    return panel('同行旅记',game.zones[zone(s)]+'　·　第 '+(s.step+1)+' 战　·　'+s.relays+' 次接力',
      `<div class="squadSongs">${list.join('')}</div>
      <p>普攻留印，换伙伴按 5。留印者耗 2 能，出战者耗 1 能。每种合技每战限一次。<br>下轮让第三只普攻接力，伤害 +8。锐角再加 6，岩冠减伤 10。</p>
      ${s.relics.length?`<p class="quest">${s.relics.map(i=>relics[i]).join('　')}</p>`:''}
      ${omen()?`<p class="prize">${omen().name}　${omen().text}</p>`:''}
      <div class="timeline">${[...s.visits].reverse().map(v=>{
        const o=v.pick>=0?game.taleAt(v):null;
        const mark=!o?'待决定':outcome(v)||o.ending||(game.powers(s).has(o.power)?'生效中':'已完成');
        return `<div><b>第 ${v.step+1} 战 · ${tales[v.id].title}</b><span>${mark}</span>
        <small>${o?o.name+' · '+benefits(o)+(o.follow!==undefined?'　后续可遇「'+tales[o.follow].title+'」':''):tales[v.id].story}</small></div>`;
      }).join('')}</div>`,'返回');
  }
  function rules(){
    return panel('行旅手册','击败或结交每一处对手。征服最后的首领即为通关。',
      `<div class="rules">
      <p><b>先看敌意图</b>　每回合我方先动，数字已算入天气、克制、被动和护盾。击倒敌人可免反击。野兽限 14 回合，首领限 20 回合，全队倒下或超时即败。</p>
      <p><b>留印与连携</b>　普攻留本系印记，能量上限 5。点击后排每回合免费换位一次。异系用 3 能量施展绝技，消印追加 12 伤害、自身减伤 6、信任 +1。普通绝技也会清印。</p>
      <p><b>双兽合技</b>　普攻后换上另一只，按 5 合技。留印者耗 2 能，出战者耗 1 能，消印并加 1 信任。同系也可组合，每种合技每战限一次。图鉴里有全部配方。</p>
      <p><b>三兽接力</b>　合技后仅限下一回合，第三只伙伴普攻伤害 +8，锐角再加 6，岩冠可减伤 10。接力普攻也会留印。</p>
      <p><b>路上奇遇</b>　远征每境有两次奇遇。先领取路上物资，再选择行动。标有后续的选择会在下一境引来故人。点击旅记查看本局组合与效果。结交过的灵兽可以在下次远征自由组队。</p>
      <p><b>避险</b>　格挡加 2 能量，防横扫波及后排和汲能。非连续挡攻击加 1 信任。连续格挡降到 7，不能再加信任。倒下自动换位。灼伤在随后两次行动各扣 6。</p>
      <p><b>结交</b>　信任满 2 花 1 灵果，或血量 ≤35% 免费结交，立即胜利。满队可替换。击倒得 1 果。营地可进化一次或休整。首领仅能击败，半血时会从下一回合起唤起同系天气。</p>
      <p><b>环境</b>　木克潮、潮克焰、焰克木，克制 +5，天气同系 +3，双方生效。森林有效格挡回复 5，岩谷连携额外 +6，神殿普攻多蓄 1 能。</p>
      <p><b>操作</b>　1 普攻　2 绝技　3 格挡　4 结交　Q / W / E 换位　Esc 暂停或返回　B 随手记。每次行动自动保存在本机，两个模式各一份。战胜得 110 分（首领 300 分），每比 15 回合早一轮加 4 分，结交另加 45 分。</p></div>`,'返回');
  }
  const screens={home,choose,custom,book,rules,journal,songs:songBook,tales:taleBook,pause:()=>panel('山谷静止',bad?'本机存储不可用，离开页面会丢失进度。':'已在本机保存，主菜单可续玩。',`<div class="row">${btn('continue','继续游戏','primary')}${btn('home','返回主菜单','second')}</div>`),
    confirm:()=>panel('重新出发？','进入新旅程后将覆盖此模式的旧进度。',`<div class="row">${btn('new-'+s.mode,'开始新局','primary')}${btn('resume-'+s.mode,'续玩旧进度','second')}</div>`,'返回')};
  const phases={route,event:eventPage,fight,camp,join,relic:reward,lost:end,won:end};
  function render(){
    const key=view==='play'?s.phase:view;
    const changed=el.dataset.page!==key;
    el.dataset.page=key;
    el.innerHTML=top()+(view==='home'?sparks():'')+(view==='play'?phases[s.phase]():screens[view]())
      +(bad?'<aside>无法保存到本机，请勿刷新</aside>':'');
    if(view==='rules')window.ArcadeSolo?.guide?.('#valley .panel>h2');
    window.ArcadeSolo?.active(playing());
    if(changed)window.scrollTo(0,0);
    fx=null;
  }
  function pause(){if(playing()){view='pause';render()}}
  function start(mode,i=0,area=0,origin=Date.now()){
    s=game.create(mode,i,origin,area);view='play';log='';save();
  }
  const guides=['rules','book','songs','tales','journal'];
  function command(key){
    const [k,index]=key.split('-'),i=Number(index);
    if(k==='audio'){stats.mute=!stats.mute;write('record',stats)}
    else if(k==='pause'){pause();return}
    else if(guides.includes(k)){
      if(view===k)view=under;
      else{if(!guides.includes(view))under=view;view=k}
    }else if(k==='back')view=guides.includes(view)?under:view==='custom'?'choose':'home';
    else if(k==='choose')view='choose';
    else if(k==='custom'){selection=[];view='custom'}
    else if(k==='pickmate'){
      if(!Number.isInteger(i)||i<0||i>=6||!unlocked(i))return;
      if(selection.includes(i))selection=selection.filter(j=>j!==i);
      else selection=[...selection.slice(-1),i];
    }
    else if(k==='home')view='home';
    else if(k==='continue')view='play';
    else if(k==='trial'||k==='trek'){
      if(saved[k]){s=saved[k];view='confirm'}
      else if(k==='trial')start(k);
      else view='choose';
    }else if(k==='new'){
      if(index==='trial')start(index);else view='choose';
    }else if(k==='pair'){
      if(!game.pairs[i]?.every(unlocked))return;
      start('trek',i);
    }
    else if(k==='retry')start('trek',s.pair,0,s.origin);
    else if(k==='again'||k==='next'){
      const area=(s.area+Number(k==='next'))%3;
      start('trial',area,area);
    }
    else if(k==='resume'){s=saved[index];view='play';log=''}
    else if(playing()){
      let result;
      if(k==='enter'){result=game.enter(s,i);log=''}
      else if(k==='decide'){
        result=game.decide(s,i);
        if(result)log='奇遇 · '+game.taleAt(game.latest(s)).name;
      }
      else if(k==='swap'){
        result=game.swap(s,i);
        if(result&&s.phase==='fight')log='已换上'+title(s.team[s.battle.front])+' · 选择行动';
      }
      else if(k==='replace')result=game.recruit(s,i);
      else if(k==='relic')result=game.relic(s,i);
      else if(s.phase==='camp')result=game.camp(s,k,i||0);
      else{
        result=game.act(s,k);
        if(result){
          fx=result;
          const move=result.song!==undefined?duets[result.song].name+' · ':result.relay?'接力 · ':result.combo?'连携 · ':'';
          log=result.joined?'结交成功':move+(s.battle.hp===0?'胜利 · 灵果 +'+(omen()?2:1):
            '造成 '+result.hit+' · 承伤 '+result.hurt+(result.regen?' · 敌回复 '+result.regen:'')+
            (result.revived!==undefined?' · '+D[result.revived].name+' 复苏':''));
        }
      }
      if(!result)return;
      save();
    }
    sound(view==='play'&&!playing()?s.phase:fx?.relay?'relay':k);render();
  }
  el.addEventListener('click',e=>{
    const button=e.target.closest('button[data-key]');
    if(button&&!button.disabled)command(button.dataset.key);
  });
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
      e.target.closest?.('input,textarea,select,[contenteditable],#arcade-chat,dialog')||document.querySelector('dialog[open]'))return;
    if(e.code==='Escape'){
      if(playing())pause();
      else if(view==='pause')command('continue');
      else if(view!=='home')command('back');
      return;
    }
    if(!playing()||!['fight','route','event'].includes(s.phase))return;
    const swap={KeyQ:'swap-0',KeyW:'swap-1',KeyE:'swap-2'}[e.code];
    const key=swap||(s.phase==='fight'&&{Digit1:'attack',Digit2:'skill',Digit3:'guard',Digit4:'join',Digit5:'duet'}[e.code]);
    if(key){e.preventDefault();command(key)}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  render();
})();
