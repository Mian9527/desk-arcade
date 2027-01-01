'use strict';
(()=>{
  const C=Club,O=C.office,$=id=>document.getElementById(id),app=$('app'),sheet=$('sheet');
  const labels={friendly:'友谊赛',league:'开启联赛',continue:'继续联赛'};
  const btn=(a,t,cls='',off=false)=>'<button type="button" data-do="'+a+'" class="'+cls+'" '+
    (cls.includes('ticket')?'aria-label="'+labels[a]+'" ':'')+(off?'disabled':'')+'>'+t+'</button>';
  const kits=['#ed4936','#389ad2','#018c78','#d18330','#994e85','#da574e','#557eaa','#698536','#724dc9','#d47541'];
  const symbols=[
    'M8 20L20 8L16 18L32 12L23 24L12 26L23 21L16 31Z',
    'M13 29L16 13H14V10L20 6L26 10V13H24L27 29H22V22H18V29Z',
    'M7 20H33L26 28H14ZM12 18L19 8V18ZM21 7L29 18H21Z',
    'M19 29L9 27L7 18L11 10L18 9L15 16L19 22L23 13L29 9V15L33 19L27 21L25 28Z',
    'M9 26V12L15 16L20 8L25 16L31 12V26ZM12 28H28V30H12Z',
    'M7 27L16 11L21 19L25 9L34 27H27L24 21L21 28L15 22L13 27Z',
    'M8 10L17 14L20 20L23 14L32 10L29 20L23 23L20 31L17 23L11 20Z',
    'M20 6L23 15L33 16L25 22L28 31L20 25L12 31L15 22L7 16L17 15Z',
    'M12 8L30 9L21 17L29 17L14 32L17 22H10L17 14H12Z',
    'M6 20Q14 9 23 18L32 12V26L23 22Q14 31 6 20ZM13 18V21H16V18Z'
  ];
  function crest(i){
    const shield=i%3===1?'M20 2A18 18 0 1 1 19.99 2Z':i%3===2?'M20 2L37 10V27L20 39L3 27V10Z':'M3 5L20 2L37 5V19Q36 32 20 39Q4 32 3 19Z';
    return '<svg viewBox="0 0 40 42" class="crest" aria-hidden="true"><path d="'+shield+'" stroke="#ffe2a3" stroke-width="2" fill="'+kits[i%10]+'"/><path d="M5 18L34 8V15L7 25Z" fill="#10274466"/><path d="'+symbols[(i+Math.floor(i/10)*3)%10]+'" fill="#fff6dd" fill-rule="evenodd"/></svg>'
  }
  let blocked=false;
  function load(k){try{return localStorage.getItem('club.'+k)}catch{blocked=true;return null}}
  function write(k,v){try{localStorage.setItem('club.'+k,JSON.stringify(v));blocked=false}catch{blocked=true}}
  const old=load('season');
  globalThis.window?.ArcadeSolo?.track?.('sim',()=>career);
  let career=C.restore(old),corrupt=!!old&&!career;
  const rec={games:0,wins:0,goals:0,streak:0,best:0,tier:0};
  try{const data=JSON.parse(load('record'));for(const k of Object.keys(rec))if(Number.isSafeInteger(data[k])&&data[k]>=0&&data[k]<1e9)rec[k]=data[k]}catch{}
  let g=null,page='match',speed=1,hold=false,live=null,clock=0,last=0,frame=0,pick=0,selected=-1,toastId;
  let replay=null,division=0;
  const coach=()=>live?.queued?live.after:g;
  let sound=load('sound')!=='false',audio=null;
  function tone(kind){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const notes={goal:[392,523,659,784,1047],against:[294,247,196],whistle:[1300,1530],tap:[440],kick:[132],touch:[98],pause:[330,262]};
      notes[kind].forEach((freq,i)=>{
        const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+i*.099;
        const impact=kind==='kick'||kind==='touch';
        o.type=impact?'triangle':'sine';o.frequency.setValueAtTime(freq,t);
        o.frequency.exponentialRampToValueAtTime(freq*(impact?.31:1.04),t+.08);
        v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(kind==='tap'||kind==='touch'?.035:.088,t+.012);
        v.gain.exponentialRampToValueAtTime(.0001,t+(kind==='tap'||impact?.094:.24));o.connect(v).connect(audio.destination);o.start(t);o.stop(t+.26)
      })
      if(kind==='goal'||kind==='against'){
        const n=Math.floor(audio.sampleRate*1.3),buffer=audio.createBuffer(1,n,audio.sampleRate);
        const data=buffer.getChannelData(0);
        let rumble=0;
        for(let j=0;j<n;j++){
          rumble=rumble*.92+(Math.random()-.5)*.31;
          data[j]=rumble*(1-j/n)*Math.min(1,j/4500)*(.28+.06*Math.cos(j*.0008))
        }
        const cheer=audio.createBufferSource();
        cheer.buffer=buffer;cheer.connect(audio.destination);cheer.start()
      }
    }catch{}
  }
  function toast(t){
    $('toast').textContent=t;clearTimeout(toastId);toastId=setTimeout(()=>$('toast').textContent='',2400)
  }
  function save(){
    if(g?.mode==='league'){
      career=coach();write('season',career);if(!blocked)corrupt=false;
    }
    notice()
  }
  function notice(){
    $('save').textContent=blocked?'存储受限 · 请勿刷新，进度仅本页有效':corrupt?'联赛存档损坏 · 可新建联赛':g?.mode==='league'?'联赛自动保存 · 本机':'海风镇主场　/　七人制足球';
  }
  function active(){
    window.ArcadeSolo?.active(!!g&&!hold&&!sheet.open&&g.phase!=='result'&&!document.hidden)
  }
  const form=i=>C.formations[i].split('').join('–');
  const league=()=>g?.mode==='league';
  const scoreLine=(a,b)=>a>b?'胜利':a<b?'惜败':'平局';
  function header(){
    $('brand').innerHTML=crest(0)+'草根球会';
    $('tools').innerHTML=(g?btn('menu','主菜单'):'')+btn('help','玩法')+btn('sound',sound?'音效 开':'音效 关');
    notice()
  }
  function menu(){
    cancelAnimationFrame(frame);
    g=null;live=null;hold=false;page='match';header();active();
    const text=career?'第 '+career.year+' 季 · '+C.levels[career.level]+' · 第 '+(career.round+1)+' 轮'+(career.phase==='play'?' · 比赛中':''):'经营海风镇，从乡镇联赛冲上巅峰';
    app.innerHTML=`<section class="hero">
      <div class="poster">
        <div class="overline"><i></i>海 风 镇　·　七 人 制 足 球</div>
        <h1>草根<b>球会</b></h1>
        <p>在海边的小球场，带出一支冠军队。</p>
        <div class="tickets">
          ${btn('friendly','<small>01</small><span>友谊赛<em>即刻执教 · 单场热身</em></span><b>↗</b>','ticket sun')}
          ${btn(career?'continue':'league','<small>02</small><span>'+(career?'继续联赛':'开启联赛')+'<em>'+text+'</em></span><b>↗</b>','ticket')}
        </div>
        ${career?btn('reset','重新开启联赛','link'):''}
      </div>
      <div class="postmark">海风镇　/　滨海球场</div>
    </section>
    <section class="records"><strong>本机战绩</strong>${[['执教',rec.games],['胜场',rec.wins],['进球',rec.goals],['最长连胜',rec.best],['最高级别',C.levels[Math.min(3,rec.tier)]]].map(([k,v])=>'<span>'+k+' <b>'+v+'</b></span>').join('')}</section>`;
  }
  function tabs(){
    return league()&&g.phase!=='play'?`<section class="ribbon">
      <strong>${C.levels[g.level]} <small>第 ${g.year} 季 · ${g.round+1} / 5 轮</small></strong>
      <nav>${(g.phase==='prep'?[['match','比赛日'],['team','队务中心'],['club','球会经营'],['rank','积分榜']]:[['match','赛后'],['club','球会经营'],['rank','积分榜'],...(O.finalRound(g)?[['summer','夏窗续约']]:[])]).map(([k,v])=>btn('page-'+k,v,page===k?'on':'')).join('')}</nav>
      <b>第 ${C.rank(g)} 名　·　${g.cash} 万</b></section>`:''
  }
  function board(){
    const m=g.match;
    return `<section class="score">
      <strong>${crest(0)}${C.names[0]}</strong>
      <div>${m?m.score.join(' : '):'VS'}<small>${m?(m.step*3)+'′　'+(m.step===30?'全场结束':m.step<15||!m.half?'上半场':'下半场'):(league()?'联赛':'友谊赛')+' · '+C.weather[g.sky]}</small></div>
      <strong>${crest(g.rival.id)}${C.names[g.rival.id]}</strong>
    </section>`
  }
  const position=(x,i)=>C.roles[x.pos]+(i<7&&C.slots(coach().form)[i]!==x.pos?'→'+C.roles[C.slots(coach().form)[i]]:'');
  function person(x,i,act='',sel=false,off=false){
    const g=coach();
    const spent=g.match?.out.includes(x.id);
    return btn(act,'<i>'+(x.number||x.id)+'</i><span>'+x.name+' <small>'+position(x,i)+'</small></span><b>'+x.skill+'</b><em>'+C.traits[x.trait]+'</em><span class="fit '+(x.fit<48?'low':'')+'"><meter min="0" max="100" value="'+x.fit+'"></meter>'+Math.round(x.fit)+'</span>','player '+(sel?'chosen':''),off||spent||!act);
  }
  function lineup(all=false){
    const g=coach();
    return '<div class="players"><div class="captions"><span>号码　球员 / 位置</span><span>能力　　 特长　　 体力</span></div>'+g.home.slice(0,all?11:7).map((x,i)=>{
      const disabled=i===0&&all||i>=7&&g.match&&(g.match.out.length===3||selected>=7&&selected!==i);
      return (i===7?'<h4>替补席</h4>':'')+person(x,i,'pick-'+i,i===selected,disabled)
    }).join('')+'</div>'
  }
  function tactics(){
    const g=coach();
    const {e,h}=C.shape(g);
    const m=g.match;
    const orders=!m?'':m.order?'<p class="tip">'+(m.step>=m.until?'喊话已用完':(m.order===1?'全线压上':'拖慢节奏')+' · 持续到 '+m.until*3+'′')+'</p>':
      '<div class="actions">'+btn('slow','拖慢节奏')+btn('risk','全线压上')+'</div><p class="hint">每场喊话一次 · 18 分钟内双方威胁同步降低或提高，压上更耗体力。</p>';
    const row=(arr,k,index)=>'<div class="choose">'+arr.map((x,i)=>btn(k+'-'+i,x,i===index?'on':'')).join('')+'</div>';
    return `<h3>战术板 <small>攻 ${Math.round(h.atk)}　控 ${Math.round(h.mid)}　防 ${Math.round(h.def)}</small></h3>
      ${live?.queued?'<strong class="good">调整将在这次攻防结束后生效</strong>':''}
      ${row(C.formations.map((_,i)=>form(i)),'form',g.form)}
      ${row(C.tactics,'plan',g.plan)}
      <p class="tip ${e<0?'danger':e>0?'good':''}">对手 ${form(g.rival.form)} · ${C.tactics[g.rival.plan]}　${['受克制','势均力敌','我方克制'][1+e]}${g.mastery?' · 默契 '+g.mastery[g.plan]+'/6':''}<br>传控克反击，反击克高压，高压克传控</p>
      ${orders}
      <h3>首发七人 <small>${g.phase==='play'?'可换 '+(3-g.match.out.length)+' 人':'点球员调整'}</small></h3>
      ${lineup()}<div class="actions">${btn('bench','调整阵容')}${g.phase==='prep'?btn('auto','择优首发'):''}</div>`
  }
  function scout(){
    const r=g.rival;
    const past=league()?g.records[r.id]:null;
    return `<div class="scout"><strong>${C.weather[g.sky]}　·　${['场地良好，适合配合','湿滑利远射，直塞受限','顺风利直塞，长球易偏'][g.sky]}</strong>
      <span>对手偏爱${C.routes[r.route]} · 我方建议${C.tactics[C.counter(r.plan)]}</span>
      ${past?.some(Boolean)?'<span>交锋史　'+past[0]+' 胜 '+past[1]+' 平 '+past[2]+' 负</span>':''}</div>`
  }
  function controls(){
    const m=g.match,type=live?'':C.breakType(g);
    if(g.phase==='prep'){
      if(g.story>=0)return story();
      return `<div class="kickoff">${scout()}<div class="actions">
        ${league()&&!g.work?btn('page-team','赛前训练'):''}${btn('quick','快速结算')}${btn('start','开球　▶','sun')}</div></div>`
    }
    if(type==='half')return `<div class="kickoff"><div class="scout"><strong>中场休息 · 首发将恢复 8 体力</strong><span>对手可能变阵。可先换人，下半场注意观察战术板。</span></div>${btn('half','下半场开球','sun')}</div>`;
    if(type){
      const atk=type==='attack',h=C.shape(g).h;
      return `<div class="key"><strong>${m.step*3}′　关键${atk?'进攻':'防守'}</strong>
        <span>${atk?'特长加成 '+h.lanes.join(' / ')+'　·　'+C.weather[g.sky]+'，'+C.tactics[g.plan]+'适合'+C.routes[g.plan]+(C.watched(g)>=0?'　·　对手已盯防'+C.routes[C.watched(g)]:''):'球探提示 · 对手偏爱'+C.routes[g.rival.route]+'，预判错误会漏人'}</span>
        <div class="actions">${(atk?C.routes:C.defense).map((x,i)=>btn('decide-'+i,x,'sun')).join('')}${btn('decide','交给队长')}</div></div>`
    }
    return `<div class="actions bar">${btn('pause',hold?'继续比赛':'暂停','sun')}${btn('speed',speed+'×')}${btn('skip','跳到关键时刻')}${btn('quick','快速结算')}</div>`
  }
  const outcome={goal:'破门得分！',save:'射门被扑',miss:'射偏',cut:'断球',post:'击中门框',block:'封堵'};
  const playText=e=>{
    const info=e.result==='goal'&&e.assist?e.assist+' → '+e.name:
      ['cut','block'].includes(e.result)&&e.stopper?e.stopper:e.name;
    return e.minute+'′　'+info+' · '+C.routes[e.route]+'　'+outcome[e.result]
  };
  const keyReplay=m=>m.events.filter(e=>e.run!==undefined).sort((a,b)=>
    Number(b.result==='goal')-Number(a.result==='goal')||b.xg-a.xg)[0];
  function report(){
    const m=g.match;
    const goals=m.events.filter(e=>e.result==='goal');
    const total=field=>[0,1].map(k=>m.events.reduce((n,e)=>n+(e.side===k?e[field]||0:0),0));
    const xg=total('xg').map(n=>(n/1000).toFixed(2));
    const end=g.phase==='result',best=end&&keyReplay(m);
    return `<div class="stats">${['传球','射门','预期进球'].map((x,i)=>'<span>'+x+' <b>'+[total('passes'),m.shots,xg][i].join(' ∶ ')+'</b></span>').join('')}</div>
      <div class="events">${(end?goals:m.events.slice(-2)).slice().reverse().map(e=>end&&e.run!==undefined?
        btn('watch-'+e.i,'▶ '+playText(e),e.side?'blue':'red'):
        '<span class="'+(e.side?'blue':'red')+'">'+playText(e)+'</span>').join('')||(end?'双方均未破门':'海风镇身穿红衣，向右进攻。')}</div>
      ${best?btn('watch-'+best.i,'比赛回放　·　逐次攻防','replayBtn'):''}`
  }
  function result(){
    const m=g.match,[a,b]=m.score;
    const final=m.rank;
    let title=scoreLine(a,b);
    if(final)title=final===1&&g.level===3?'捧起总冠军奖杯':final<=2&&g.level<3?'成功晋级！':final>=5&&g.level>0?'降级，再战一季':'赛季结束';
    return `<div class="layout end"><section class="card">
      ${board()}<div class="summary"><p>${final?'赛季排名 · 第 '+final+' 名':league()?'联赛 · 第 '+(g.round+1)+' 轮':'友谊赛 · 全场结束'}</p>
      <h2>${title}</h2>
      ${league()?'<p>本场收入 +'+m.income+' 万'+(m.gate?'（含看台 '+m.gate+' 万）':'')+(final?'　赛季奖金 +'+m.bonus+' 万　赞助 +'+m.prize+' 万':'　下轮全员恢复 '+O.recovery(g)+' 体力')+'</p>':''}
      <div class="actions">${btn('menu','主菜单')}${league()?btn('page-rank','积分榜')+(final?btn('page-summer','夏窗续约','sun'):btn('advance','下一轮','sun')):btn('friendly','再来一场','sun')}</div></div>
      </section><aside class="card"><h3>终场战报</h3>${report()}
      ${league()?'<h3>同轮赛况</h3>'+m.others.map(([i,j,u,v])=>'<p>'+C.names[g.table[i].id]+'　'+u+' : '+v+'　'+C.names[g.table[j].id]+'</p>').join('')+
        '<p>'+C.tactics[m.learned]+'默契 '+g.mastery[m.learned]+'/6 · '+(final?'到期球员可续约，空位由新人补上。':'前两名升级，后两名降级。')+'</p>':''}</aside></div>`
  }
  function story(){
    const [title,text,a,b]=C.stories[g.story];
    return `<div class="key"><strong>小镇来信　·　${title}</strong> <span>${text}</span><div class="actions">${btn('story-0',a,'sun',g.cash<O.storyPrices[g.story])}${btn('story-1',b)}</div></div>`
  }
  const plus=n=>n>0?'+'+n:String(n);
  const positions=['门将','后卫','中场','前锋'];
  function rankings(){
    const table=C.standings(g,division);
    return `<section class="card ranking">
      <h3>联赛积分榜 <small>顶级冠军 ${g.cups} 次</small></h3>
      <div class="choose tiers">${C.levels.map((x,i)=>btn('tier-'+i,x+(i===g.level?' ★':''),division===i?'on':'')).join('')}</div>
      <table><thead><tr><th>名次</th><th>球队</th><th>进球</th><th>失球</th><th>净胜</th><th>积分</th></tr></thead>
      <tbody>${table.map((x,i)=>{
        const move=O.levelAfter(division,i+1)-division;
        return '<tr class="'+(x.id?'':'us')+'"><td>'+(i+1)+(move===1?'<i class="good"> ↑</i>':move===-1?'<i class="danger"> ↓</i>':'')+'</td><td>'+crest(x.id)+C.names[x.id]+'</td><td>'+x.gf+'</td><td>'+x.ga+'</td><td>'+plus(x.gf-x.ga)+'</td><td><b>'+x.pts+'</b></td></tr>'
      }).join('')}</tbody></table>
      <p>各级单循环 5 轮 · 胜 3 平 1 负 0 · 同分比净胜球、进球，再抽签。前二升级，末二降级，最高级不升、最低级不降。目标是夺得群山超级联赛冠军。</p>
      <h3>海风镇赛程 <small>第 ${g.year} 季</small></h3>
      <div class="schedule">${g.table.slice(1).map((t,i)=>{
        const score=g.scores[i];
        return '<div class="'+(i===g.round?'current':'')+'">'+crest(t.id)+'<span>'+C.names[t.id]+'</span><b>'+(score?score.join(' : '):i<g.scores.length?'已赛':'第 '+(i+1)+' 轮')+'</b></div>'
      }).join('')}</div>
      <div class="actions">${btn('page-match',g.phase==='prep'?'回到比赛日':'回到赛后','sun')}</div></section>`
  }
  function team(){
    const x=g.home[pick],n=g.nursery;
    const growth=O.forecast(g,x);
    return `<div class="layout staff"><section class="card"><h3>球队名单 <small>点球员查看履历与成长</small></h3>
      <div class="players">${g.home.map((p,i)=>(i===7?'<h4>替补席</h4>':'')+person(p,i,'trainpick-'+i,i===pick)).join('')}</div>
      <p>号码、姓名与位置、能力、特长、体力。体力低于 75 会影响表现。球员进入夏窗时根据年龄和实际出场时间成长或衰退。</p></section>
      <aside class="card"><div class="profile">
        <h3>${x.name} <small>${x.local?'本队青训 · ':''}${x.age} 岁 · 合同 ${x.term} 季</small></h3>
        <div class="metrics"><span>能力 / 潜力<b>${x.skill} / ${x.cap}</b></span><span>本季出场<b>${x.minutes}′</b></span><span>进球 / 助攻<b>${x.seasonGoals} / ${x.seasonAssists}</b></span></div>
        <p>${C.traits[x.trait]} · ${C.effects[x.trait]}　生涯 ${x.goals} 球 ${x.assists} 助攻</p>
        <p class="good">${growth.retire?'季末退役':'当前预计换季能力 '+growth.skill+'（'+plus(growth.change)+'）'+(growth.due?' · 到期续约约 '+growth.fee+' 万':'')}</p>
      </div>
      <h3>本周日程 <small>${g.work?'已安排':'三选一'}</small></h3>
      <div class="actions">${btn('train','个人特训 '+plus(O.training(x)), '',g.work||x.fit<25||!O.training(x))}${btn('rest','全队休整 +19','',g.work)}</div>
      <p>特训消耗 17 体力，需至少 25 体力。22 岁及以下本季上场 135 / 270 分钟，换季能力 +1 / +3，受潜力上限约束。</p>
      <h3>青训营 · ${g.academy} / 5</h3>
      ${n?'<p>正在培养'+positions[n.pos]+' · '+n.left+' 场后可免费签下</p>':'<p>投入 12 万升级青训并培养一人，两场后进入当周市场。满级仍可培养，青训球员签四季，续约有折扣。</p><div class="choose">'+positions.map((v,i)=>btn('youth-'+i,v,'',g.work||g.cash<12)).join('')+'</div>'}
      <h3>转会市场 <small>${g.signed?'已签约':'本周可签一人'} · ${g.cash} 万</small></h3>
      ${g.market.map((p,i)=>btn('buy-'+i,'<span>'+C.roles[p.pos]+'　'+p.name+'　<b>'+p.skill+' / '+p.cap+'</b><small>'+p.age+' 岁 · '+C.traits[p.trait]+' · 合同 '+p.term+' 季</small></span><strong>'+(p.cost?p.cost+' 万':'青训免费')+'</strong>','offer',g.signed||p.cost>g.cash)).join('')}
      <p>显示能力 / 潜力。签约替换同位置球员，新援体力全满。名单每轮刷新，青训也须当轮签约。</p>
      <div class="actions">${btn('page-match','回到比赛日','sun')}</div></aside></div>`
  }
  function objective(){
    const d=O.progress(g);
    if(g.deal===-1)return btn('page-club','赛季赞助可选　·　开球默认签约海风合作社　›','sponsorGuide');
    return btn('page-club',d.name+'　·　'+d.goal+' '+d.done+' / '+d.amount+'　·　季末 '+d.pay+' 万　›','sponsorGuide'+(d.met?' good':''))
  }
  function club(){
    const offers=g.deal<0?O.sponsors.map((_,i)=>i):[g.deal];
    const leader=g.seasonLeader,star=g.scorer;
    const returnPage=btn('page-match',g.phase==='prep'?'回到比赛日':'回到赛后','sun');
    return `<div class="layout office"><section class="card">
      <div class="town"><div>${crest(0)}<h2>海风镇</h2><span>第 ${g.year} 季　/　${g.cups} 座顶级奖杯</span></div></div>
      <div class="boardroom">
        <h3>球场建设 <small>${g.built?'本季已建设':g.phase==='result'?'赛前开放':'每季限建一次'} · ${g.cash} 万</small></h3>
        ${O.facilities.map((f,i)=>{
          const n=g.sites[i],cost=O.quote(g,i);
          return '<div class="site"><span><b>'+f.name+'</b>　'+[0,1,2].map(j=>'<i class="'+(j<n?'lit':'')+'"></i>').join('')+'<small>每级'+f.effect+'</small></span>'+
            btn('invest-'+i,n===3?'已满级':'升级 '+cost+' 万','',g.phase!=='prep'||n===3||g.built||g.cash<cost)+'</div>'
        }).join('')}
        <h3>战术默契 <small>换季保留一半，向下取整</small></h3>
        <div class="metrics">${C.tactics.map((x,i)=>'<span>'+x+'<b>'+g.mastery[i]+' / 6</b></span>').join('')}</div>
        <p>每场主用战术默契 +1，提升该战术下的组织和攻防。比赛中变阵会按实际使用次数统计。</p>
        <div class="actions">${returnPage}</div>
      </div>
      </section>
      <aside class="card">
        <h3>赛季赞助 <small>${g.deal<0?'选一份合约':'本季已签约'}</small></h3>
        <p>首轮开球前可选择赞助，默认签约海风合作社。达到目标后在第五轮结束时领取奖金。</p>
        ${offers.map(i=>{
          const d=O.progress(g,i);
          const detail='<b>'+d.name+'</b>　<strong>+'+d.pay+' 万</strong><small>'+d.goal+'　'+d.done+' / '+d.amount+'</small>';
          return g.deal<0?btn('deal-'+i,detail,'proposal'):'<div class="proposal">'+detail+'<meter min="0" max="'+d.amount+'" value="'+d.done+'"></meter></div>'
        }).join('')}
        <h3>球会档案 <small>最近 12 季</small></h3>
        <p>本季射手　${leader?leader.name+' · '+leader.goals+' 球':'等待首球'}<br>队史射手　${star?star.name+' · '+star.goals+' 球':'等待首球'}</p>
        <div class="history">${g.history.map(t=>'<div><b>第 '+t.year+' 季　'+C.levels[t.level]+' · 第 '+t.rank+' 名</b><small>'+t.points+' 分　进 '+t.gf+' 失 '+t.ga+'　赞助 '+t.prize+' 万</small><small>最佳射手 '+(t.leader?t.leader.name+' '+t.leader.goals+' 球':'无')+'　顶级冠军 '+C.names[t.champion]+'</small></div>').join('')||'<p>赛季结束后，这里会留下排名、最佳射手和冠军记录。</p>'}</div>
        <div class="actions">${btn('page-rank','四级积分榜')}${O.finalRound(g)?btn('page-summer','夏窗续约','sun'):returnPage}</div>
      </aside></div>`
  }
  function summer(){
    const spent=O.keepCost(g),fund=g.cash-spent;
    const due=g.home.map((p,i)=>({p,i,...O.forecast(g,p)})).filter(x=>x.due);
    const target=C.levels[O.levelAfter(g.level,g.match.rank)];
    return `<section class="card summer"><h3>夏窗续约 <small>下赛季 · ${target}</small></h3>
      <p>打勾表示续约，点选可更改。未续约或退役的球员将离队，由同位置新人免费接班。进入下一赛季后名单生效。</p>
      <div class="metrics"><span>现有预算<b>${g.cash} 万</b></span><span>续约费<b>${spent} 万</b></span><span>留给下季<b>${fund} 万</b></span></div>
      ${due.map(({p,i,skill,fee,retire})=>{
        const youth=O.apprentice(g,i),keep=g.match.keep.includes(p.id);
        const status=retire?'退役':keep?'✓ 续约 '+fee+' 万':fund<fee?'还差 '+(fee-fund)+' 万':'改为续约 '+fee+' 万';
        return '<div class="renew '+(keep?'kept':'')+'"><div><b>'+positions[p.pos]+' · '+p.name+'</b><small>'+p.age+' 岁 · '+C.traits[p.trait]+' · '+p.minutes+' 分钟</small><small>下季能力 '+skill+' / '+p.cap+'　生涯 '+p.goals+' 球</small></div>'+
          '<div><b>接班人 · '+youth.name+'</b><small>18 岁 · '+C.traits[youth.trait]+' · 合同 3 季</small><small>能力 '+youth.skill+' / '+youth.cap+'</small></div>'+
          btn('renew-'+i,status,keep?'on':'',retire||!keep&&fund<fee)+'</div>'
      }).join('')||'<p>本季无人到期，全员留队。</p>'}
      <p>续约通常签 3 季。22 岁及以下靠上场成长，23 至 26 岁踢满 330 分钟提升 1 点，31 岁起逐年衰退，35 岁赛季结束退役。换季体力全满。</p>
      <div class="actions">${btn('page-match','回到赛后')}${btn('advance','进入下一赛季','sun')}</div></section>`
  }
  function render(){
    cancelAnimationFrame(frame);
    header();active();
    if(!g)return menu();
    const match=g.phase==='play';
    app.innerHTML=tabs()+(page==='team'?team():page==='rank'?rankings():page==='club'?club():page==='summer'?summer():g.phase==='result'?result():`
      <div class="layout">
        <section class="card field">${board()}
          <canvas width="1280" height="770" id="ground" aria-label="七人制球场，海风镇红衣向右进攻"></canvas>
          <div class="touchline">${controls()}</div>
          ${match?report():league()?objective():'<div class="guide">红衣向右攻　·　开球实看，可随时变阵换人　·　快速结算自动指挥全场</div>'}
        </section><aside class="card">${tactics()}</aside>
      </div>`);
    const field=$('ground');
    if(field)Ground.draw(field,g,live?.scene,live?Math.min(1,clock/live.scene.ms):0,performance.now()/1000);
    if(match&&!hold&&!sheet.open&&(live||!C.breakType(g))){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  function record(){
    const [a,b]=g.match.score;
    rec.games++;rec.goals+=a;rec.wins+=Number(a>b);rec.streak=a>b?rec.streak+1:0;
    rec.best=Math.max(rec.best,rec.streak);rec.tier=Math.max(rec.tier,g.level);
    write('record',rec)
  }
  function committed(){
    if(g.phase==='result'){
      record();tone(g.match.score[0]>g.match.score[1]?'goal':'whistle')
    }
    save();render()
  }
  // Animate a preview. Only a complete possession becomes a save point.
  function prepare(choice=-1){
    const after=structuredClone(g);
    const ev=C.next(after,choice);
    live={after,ev,scene:C.motion.clip(ev),queued:false};clock=0
  }
  function tick(now){
    if(!g||hold||sheet.open||g.phase!=='play')return;
    if(!live)prepare();
    const before=clock;
    clock+=Math.min(80,now-last)*speed;last=now;
    const {ev,after,scene}=live;
    const passed=t=>before*scene.time/scene.ms<t&&clock*scene.time/scene.ms>=t;
    for(const link of scene.links){
      if(link.kind!=='control'&&passed(link.t0))tone(link.kind==='shot'||link.kind==='block'?'kick':'touch')
    }
    if(passed(scene.end)&&ev.result==='goal')tone(ev.side?'against':'goal');
    if(clock>=scene.ms){
      g=after;live=null;committed();return
    }
    Ground.draw($('ground'),g,scene,clock/scene.ms,now/1000);
    frame=requestAnimationFrame(tick)
  }
  function modal(title,body,close='关闭'){
    cancelAnimationFrame(frame);
    sheet.innerHTML='<div class="modalTitle"><h3>'+title+'</h3>'+btn('close',close)+'</div>'+body;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
    active()
  }
  function closeModal(){
    if(replay){cancelAnimationFrame(frame);replay=null;sheet.classList.remove('cinema')}
    if(sheet.open)sheet.close();
    selected=-1
  }
  // Build the original on-field lineup and trajectory from the event, so a
  // substitution made later in the match cannot change the replay.
  function watch(index){
    const e=g.match.events[index];
    if(!e||e.run===undefined||g.phase!=='result')return;
    const events=g.match.events.filter(x=>x.run!==undefined);
    replay={scene:C.motion.clip(e),ratio:0,paused:false,rate:replay?.rate||1,
      trace:replay?.trace??true,index:events.indexOf(e),events};
    sheet.classList.add('cinema');
    const actions=btn('prevclip','上一段')+btn('toggleclip','<span id="stateclip">暂停</span>','sun')+
      btn('nextclip','下一段')+btn('rateclip','<span id="speedclip"></span>')+btn('traceclip','<span id="traceclip"></span>');
    const reason=e.result==='cut'?e.stopper+' 预判传球，截断路线':
      e.distance+' 米 · 进球概率 '+(e.xg/10).toFixed(1)+'%';
    modal('比赛回放　'+(replay.index+1)+' / '+events.length,
      '<canvas width="1280" height="770" id="cinema" aria-label="攻防回放"></canvas>'+
      '<input id="seekclip" type="range" min="0" max="1000" step="1" value="0" aria-label="回放进度">'+
      '<div class="actions">'+actions+'</div><p>'+playText(e)+'　'+reason+'</p>'+
      '<div class="timeline">'+events.map(x=>btn('watch-'+x.i,x.minute+'′',x===e?'on':x.result==='goal'?'scored':x.side?'blue':'red')).join('')+'</div>','返回战报');
    $('seekclip').addEventListener('input',event=>{
      if(!replay)return;
      replay.paused=true;replay.ratio=Number(event.target.value)/1000;displayReplay()
    });
    displayReplay()
  }
  function showFrame(){
    $('seekclip').value=Math.round(replay.ratio*1000);
    Ground.draw($('cinema'),g,replay.scene,replay.ratio,0,replay.trace)
  }
  function displayReplay(){
    cancelAnimationFrame(frame);
    $('stateclip').textContent=replay.paused?(replay.ratio>=1?'重播':'继续'):'暂停';
    $('speedclip').textContent=replay.rate+'×';
    $('traceclip').textContent=replay.trace?'球路 开':'球路 关';
    showFrame();
    if(!replay.paused){last=performance.now();frame=requestAnimationFrame(replayTick)}
  }
  function replayTick(now){
    if(!replay||replay.paused)return;
    replay.ratio=Math.min(1,replay.ratio+Math.min(80,now-last)*replay.rate/replay.scene.ms);
    last=now;
    if(replay.ratio>=1){replay.paused=true;displayReplay();return}
    showFrame();frame=requestAnimationFrame(replayTick)
  }
  function controlReplay(a){
    const r=replay;
    if(a==='nextclip'||a==='prevclip'){
      const slot=(r.index+(a==='nextclip'?1:-1)+r.events.length)%r.events.length;
      watch(r.events[slot].i);return
    }
    if(a==='toggleclip'){if(r.ratio>=1)r.ratio=0;r.paused=!r.paused}
    if(a==='rateclip')r.rate=r.rate===1?.5:r.rate===.5?2:1;
    if(a==='traceclip')r.trace=!r.trace;
    displayReplay()
  }
  function help(){
    modal('场边手册',`<article>
      <h4 data-manual>第一场 · 红衣向右进攻</h4>
      <p>点友谊赛，看战术板选克制对方的战术，再点开球。空格暂停，调整阵容可换人。跳到关键时刻会停在下一次指挥机会或中场，快速结算则让队长踢完余下比赛。友谊赛允许平局。</p>
      <h4>七人制 · 门将 + 后卫 / 中场 / 前锋</h4>
      <p>多后卫重防守，多中场争球权，双锋加强射门。变阵只会重排场上球员，箭头表示客串位置，能力 −9。赛前可点择优首发。比赛中最多换三人，换下不可再上，门将固定。</p>
      <h4>临场指挥 · 15、36、60、81 分钟</h4>
      <p>传控克反击，反击克高压，高压克传控。高压体力消耗大，反击更省力。中场恢复 8 体力，对手可能改变战术。体力低于 75 会逐步削弱表现。</p>
      <p>每场可喊话一次，持续 18 分钟或至终场。领先可拖慢节奏，双方威胁同时降低。落后可全线压上，提升双方威胁，额外消耗体力。</p>
      <p>实看时换人、喊话和变阵会在当前片段结束后生效。每个片段压缩约三分钟比赛。近四次进攻里三次走同一路线，对手会加强盯防。</p>
      <p>预期进球是每脚射门的进球概率之和。赛后点「比赛回放」或进球记录，可拖动时间条、半速观看和显示传射轨迹，快结也能回看。</p>
      <p>进攻看特长加成，三个数字依次对应直塞、传中、远射。传控利直塞，反击利传中，高压利远射。雨天远射更强，海风天优先直塞。防守可预判对手偏好的路线，也可交给队长稳守。</p>
      <p>${C.traits.map((x,i)=>x+' · '+C.effects[i]).join('　')}</p>
      <h4>联赛 · 从海风镇出发</h4>
      <p>四级联赛共 24 队，每季五轮，前二晋级、末二降级，顶级不升、底级不降。每周队务可训练、休整或办青训，另可签约一人。两场后青训球员免费上市一轮。小镇来信必须在开球前处理。</p>
      <p>胜、平、负分别收入 14、10、7 万。每轮基础恢复 36 体力。首轮开球前可在球会经营选择一个赛季赞助，每季还可永久扩建一个设施。主动安排小将首发有利于成长，也可让替补在下半场积累分钟。</p>
      <h4>夏窗 · 预算与接班人</h4>
      <p>出场超过 135 / 270 分钟的 22 岁及以下球员，换季成长 1 / 3 点。23 至 26 岁踢满 330 分钟成长 1 点。31 岁开始每季 −1，34 岁起每季 −3，35 岁赛季结束退役。能力不超过个人潜力。夏窗选择续约名单，空位由同位置青训球员免费接班。</p>
      <p>联赛逐次攻防存档，友谊赛不占存档。打开随手记或离开页面自动暂停。</p></article>`)
  }
  function bench(){
    const g=coach(),p=g.home[selected];
    modal('调整阵容',`<p>${p?p.name+' · '+C.traits[p.trait]+' · '+C.effects[p.trait]+'。再点一人交换位置。':'先点一名首发，再点替补换人。也可交换场上位置。'}</p>
      ${lineup(true)}<p>箭头表示客串，能力 −9。门将固定。${g.match?'还可换 '+(3-g.match.out.length)+' 人，换下不可再上。':'可自由轮换。'}</p>`,'回到球场')
  }
  function stop(){
    if(replay){replay.paused=true;displayReplay();return}
    if(!g||g.phase!=='play'||hold){window.ArcadeSolo?.active(false);return}
    hold=true;cancelAnimationFrame(frame);active();
    if(!sheet.open)render()
  }
  function restart(mode){
    closeModal();g=C.create(mode);page='match';hold=false;speed=1;live=null;pick=0;
    save();render()
  }
  function refresh(){
    if(live)live.queued=true;
    save();render()
  }
  function action(command){
    const [a,k,j]=command.split('-'),i=k===undefined?-1:Number(k);
    if(a==='sound'){
      sound=!sound;write('sound',sound);header();if(sound)tone('tap');return
    }
    if(a==='help')return help();
    if(a==='close'){closeModal();render();return}
    if(a==='menu'&&g?.mode==='friendly'&&g.phase==='play')return modal('结束友谊赛？','<p>当前对局将结束，不计入本机战绩。</p>'+btn('leave','退出友谊赛','sun'),'继续执教');
    if(a==='menu'||a==='leave'){closeModal();menu();return}
    if(a==='friendly'||a==='league')return restart(a);
    if(a==='reset')return modal('重新开启联赛？','<p>这将覆盖本机的联赛进度，保留历史战绩。</p>'+btn('league','确认重开','sun'),'保留存档');
    if(a==='continue'&&career){
      g=career;hold=g.phase==='play'&&!C.breakType(g);speed=1;page='match';pick=0;render();return
    }
    if(!g)return;
    if(a==='watch'){watch(i);return}
    if(replay){controlReplay(a);return}
    if(a==='page'){
      if(k==='rank')division=g.level;
      page=k;render();window.scrollTo(0,0);return
    }
    if(a==='tier'){division=i;render();return}
    if(a==='deal'||a==='invest'){
      const ok=a==='deal'?O.deal(g,i):O.invest(g,i);
      if(ok){save();render();toast(a==='deal'?'已签约，奖金按季末成绩结算':'建设完成，本季起生效')}
      return
    }
    if(a==='renew'){if(O.renew(g,i)){save();render()}return}
    if(a==='trainpick'){pick=i;render();return}
    if(a==='advance'){
      C.advance(g);pick=0;page='match';hold=false;
      rec.tier=Math.max(rec.tier,g.level);write('record',rec);save();render();window.scrollTo(0,0);return
    }
    if(a==='buy'){
      const x=g.market[i];
      modal('签下'+x.name+' · '+x.cost+' 万','<p>'+positions[x.pos]+' · '+x.age+' 岁 · 能力 '+x.skill+' / '+x.cap+' · '+C.effects[x.trait]+'。请选一名同位置球员离队，点击即确认替换。</p><div class="players">'+g.home.map((p,id)=>p.pos===x.pos?person(p,id,'sign-'+id+'-'+i):'').join('')+'</div>','取消');return
    }
    if(['train','rest','youth','story','sign'].includes(a)){
      if(C.manage(g,a,a==='train'?pick:i,Number(j))){
        closeModal();save();render();toast(({train:'特训完成，能力提升',rest:'全员已休整',youth:'青训计划已启动',story:'小镇来信已处理',sign:'签约成功，已加入球队'})[a])
      }
      return
    }
    const change=live?.after||g;
    if(live&&change.phase==='result'&&['bench','pick','form','plan','slow','risk'].includes(a)){
      toast('最后一次攻防已开始，无法再调整');return
    }
    if(a==='bench'){selected=-1;bench();return}
    if(a==='pick'){
      if(i===0){toast('门将位置固定 · '+C.effects[g.home[0].trait]);return}
      if(selected<0||selected===i){selected=selected===i?-1:i;bench();return}
      if(!C.swap(change,i,selected)){toast('请选择一名可换的首发和一名替补');return}
      closeModal();refresh();return
    }
    if(a==='auto'){C.auto(g);refresh();toast('已按位置与体力挑选首发');return}
    if(a==='plan'||a==='form'){
      if(a==='form')C.strategy(change,i,change.plan);else change.plan=i;
      refresh();return
    }
    if(a==='start'||a==='quick'){
      if(g.phase==='prep'&&!C.start(g))return;
      if(a==='quick'){
        if(live){g=live.after;live=null}
        C.fast(g);hold=false;committed()
      }else{tone('whistle');save();render()}
      return
    }
    if(g.phase!=='play')return;
    if(a==='slow'||a==='risk'){
      if(C.shout(change,a==='risk'?1:-1))refresh();
      return
    }
    if(a==='speed'){speed=speed===1?2:speed===2?4:1;render();return}
    if(a==='pause'&&(live||!C.breakType(g))){
      hold=!hold;tone(hold?'pause':'whistle');render();return
    }
    if(a==='skip'){
      if(live){g=live.after;live=null}
      hold=false;C.fast(g,true);committed();return
    }
    if(a==='half'){C.halftime(g);hold=false;save();render();toast(g.match.changed?'对手中场调整为'+C.tactics[g.rival.plan]:'下半场开始');return}
    if(a==='decide'){
      prepare(i);hold=false;render()
    }
  }
  document.addEventListener('click',e=>{
    const target=e.target.closest?.('button[data-do]');
    if(!target||target.disabled||!$('shell').contains(target)&&!sheet.contains(target))return;
    tone('tap');action(target.dataset.do)
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();action('close')});
  window.addEventListener('arcade-pause',stop);
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||sheet.open||e.target.closest?.('#arcade-chat,input,select,textarea,dialog,[contenteditable=true]'))return;
    if(e.code==='Space'&&g?.phase==='play'&&(live||!C.breakType(g))&&!e.target.closest('button,a')){
      e.preventDefault();action('pause')
    }
  });
  menu()
})();
