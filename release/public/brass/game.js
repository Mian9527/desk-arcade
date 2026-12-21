'use strict';
(()=>{
  const E=Brass,$=id=>document.getElementById(id),field=$('field'),ctx=field.getContext('2d');
  const title={cup:'短局锦标赛',league:'工坊联赛'};
  const fallback=new Map();
  const store={
    get(k){if(fallback.has(k))return fallback.get(k);try{return localStorage.getItem('brass-'+k)}catch{return null}},
    set(k,v){try{localStorage.setItem('brass-'+k,v);fallback.delete(k);return true}catch{fallback.set(k,v);return false}}
  };
  globalThis.window?.ArcadeSolo?.track?.('strategy',()=>g);
  let g=null,selected=-1,hover=-1,cursor=11,modal='',sim=null,now=0,speed=1,clock=0,last=0,nextEvent=0,drag=null;
  let sound=store.get('sound')!=='off',audio,timeout,issue=false;
  const stats=mode=>Math.max(0,Math.min(1e6,parseInt(store.get('record-'+mode),10)||0));
  const live=()=>g&&['battle','prep','part','plan'].includes(g.phase);
  function reportActive(){window.ArcadeSolo?.active(!!live()&&!modal&&!document.hidden)}
  function beep(hz=440,duration=.08,type='sine',end=hz*.72,vol=.035,delay=0){
    if(!sound||!audio||audio.state!=='running')return;
    const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+delay;
    o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration+.02)
  }
  function unlock(){
    try{if(!audio&&sound&&typeof AudioContext!=='undefined')audio=new AudioContext();if(audio?.state==='suspended')audio.resume().catch(()=>{})}catch{}
  }
  function toast(msg){
    $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>$('toast').hidden=true,2500)
  }
  function persist(){
    const saved=store.set(g.mode,E.save(g));
    if(!saved&&!issue)toast('本机存储不可用，本次进度仅在当前页面保留');
    issue=!saved
  }
  const btn=(action,text,a='',cls='',disabled=false)=>'<button data-do="'+action+'" data-i="'+a+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  const coin=n=>'<b class="coin">'+n+'</b>';
  const icon=id=>'<canvas class="mini" width="120" height="104" data-icon="'+id+'"></canvas>';
  const stars=n=>'<b class="star">'+'★'.repeat(n)+'</b>';
  const tag=s=>'<span class="tag">'+s+'</span>';
  const name=u=>u.boss>=0?E.bosses[u.boss][0]:E.units[u.id].name;
  const foe=()=>g.foes[g.route];
  function icons(){
    for(const el of document.querySelectorAll('canvas[data-icon]')){Foundry.icon(el,+el.dataset.icon);el.removeAttribute('data-icon')}
  }
  function read(mode){
    const s=E.restore(store.get(mode));return s?.mode===mode&&s.phase!=='end'&&!(s.phase==='report'&&s.report.end)?s:null
  }
  function home(){
    g=null;modal='';sim=null;document.body.dataset.zone='';$('shade').hidden=true;
    const cards=['cup','league'].map((mode,i)=>{
      const s=read(mode);
      return '<article class="entry"><div>'+btn('start',title[mode],mode,'launch')+'<span>'+(i?'15 轮 · 三段航路':'6 轮 · 快速开赛')+'</span></div>'+
        '<div><small>通关 '+stats(mode)+' 次</small>'+(s?btn('continue','续玩 · 第 '+s.round+' 轮',mode,'resume'):'')+'</div></article>'
    }).join('');
    $('menu').innerHTML='<div class="invitation"><div class="eyebrow">浮空工坊　／　自动战棋</div><h1>百械斗场</h1><p>招募机械，排兵布阵。击破最后的守擂首领。</p>'+cards+
      '<footer>'+btn('help','新手指南')+'<small>两种赛制分别自动存档</small></footer></div>';
    render()
  }
  function start(mode,save){
    g=save||E.create(mode,(Date.now()^Math.floor(Math.random()*4294967296))>>>0);
    modal='';$('shade').hidden=true;selected=-1;hover=-1;speed=1;cursor=11;sim=null;
    if(g.phase==='battle')loadFight();
    persist();render();beep(523,.18,'sine',990)
  }
  function show(which){
    drag=null;modal=which;$('shade').hidden=false;
    const help='<h2>斗场手册</h2><div class="manual">'+
      '<h3>第一轮这样打</h3><p>点商店「焊枪」「灯塔」自动上阵。点左侧的炉门，再点甲板装备。右侧选一个敌人标记集火，点「开战」。</p>'+
      '<h3>先站稳，再开火</h3><p>左蓝右红。点自己的机体再点目标格换位，也可拖动。铁卫替相邻非铁卫友军减伤 24%，护卫不叠加。潜刃开场跳到敌方后排，留一台铁卫在家防守。距离按横、纵中较大格数计算，斜角也相邻。</p>'+
      '<p>点敌机标记或取消集火。射程内优先集火，否则攻击最近者，同距优先残血。每第 4 次攻击释放技能，蓝条为充能。24 秒后伤害翻倍，36 秒未全歼判负。每轮修复全队。</p>'+
      '<h3>攒钱还是升星</h3><p>每战 5 金，胜利多 1 金。每存 5 金加 1 金利息，上限 4。扩编增加上阵位，上限 7。商店每轮免费刷新，可锁定保留一轮。三台同名同星自动合成，二星属性 ×1.68，三星 ×2.86。出售返还总价减 1 金。</p>'+
      '<p>同阵营或职业的不同型号上阵 2 / 3 种解锁两档羁绊。配件可免费拆换，每台一件，出售或合成多余件退回。隔轮挑选配件或蓝图，蓝图持续至当局结束。</p>'+
      '<h3>赛制与存档</h3><p>锦标赛 6 轮 3 格船体。联赛 15 轮 5 格船体，每 5 轮遇首领，部分轮次可改道挑战精英悬赏。双方各有一处金框动力格，上阵时占据即获得本段加成，移动后保持。云港提速，霜环加盾，日冕充能。失败损失一格，归零出局。末轮失败有船体可重试，夺冠必须赢下末轮。两条进度本机独立保存，战中退出会从开战时重放。</p>'+
      '<p>快捷键　1–4 买入，R 刷新，L 锁定，F 扩编，空格开战或变速，Esc 暂停。聚焦棋盘用方向键与回车。B 随手记。</p></div>';
    $('modal').innerHTML=which==='help'?help+btn('close','知道了','','gold'):
      which==='pause'?'<h2>斗场已暂停</h2><p>'+(issue?'无法写入本机存档':title[g.mode]+' · 第 '+g.round+' 轮 · 进度已保存')+'</p>'+btn('close','继续游戏','','gold')+btn('help','斗场手册')+btn('home','返回主菜单'):
      '<h2>重新开赛？</h2><p>将覆盖'+title[which]+'现有的本机进度。</p>'+btn('new','重新开赛',which,'gold')+btn('close','取消');
    $('modal').scrollTop=0;reportActive();
    if(which!=='pause')$('modal').querySelector('button').focus({preventScroll:true})
    if(which==='help')window.ArcadeSolo?.guide?.('#modal>h2');
  }
  function close(){
    modal='';$('shade').hidden=true;last=0;reportActive()
  }
  function pause(){if(live()&&!modal)show('pause')}
  function render(){
    $('menu').hidden=!!g;$('play').hidden=!g||!['prep','battle'].includes(g.phase);
    $('page').hidden=!g||!$('play').hidden;$('pause').hidden=!live();
    $('sound').textContent=sound?'音效 开':'音效 关';
    reportActive();
    if(!g)return;
    document.body.dataset.zone=String(Math.ceil(g.round/5));
    if(!$('play').hidden){
      const prep=g.phase==='prep',pop=E.on(g).length;
      $('strip').innerHTML='<div><small>'+title[g.mode]+(g.mode==='league'?' · '+['云港','霜环','日冕'][Math.floor((g.round-1)/5)]:'')+'</small><strong>第 '+g.round+' / '+E.limit(g)+' 轮</strong></div>'+
        '<div><small>船体 '+g.life+'</small><b class="life">'+'◆'.repeat(g.life)+'</b></div>'+
        '<div><small>上阵机位</small><strong>'+pop+' / '+g.cap+'</strong></div>'+
        '<div><small>保底收入 +'+E.income(g)+'</small>'+coin(g.cash)+'</div>'+
        (prep?btn('level',E.cost(g)?'扩编 '+coin(E.cost(g)):'满编','','',!E.cost(g)||g.cash<E.cost(g))+btn('fight','开战','','gold',!pop):
          btn('speed','速度 ×'+speed,'','gold')+btn('skip','跳至战报'));
      $('ribbon').innerHTML='<b>我方工坊</b><span>'+(prep?'点击换位 · 点敌集火':'<strong id="time">0.0 秒</strong>')+'</span><b>'+foe().name+'</b>';
      if(prep)prepare();else battleUI()
    }else page();
    icons()
  }
  function details(u){
    const t=E.units[u.id],enemy=u.side;
    return '<div class="unit">'+icon(t.id)+'<div><h3>'+name(u)+' '+stars(u.s)+'</h3>'+tag(E.traits[t.clan])+tag(E.traits[4+t.job])+'</div></div>'+
      '<p>耐久 '+(u.max??Math.round(t.hp*E.scale(u.s)))+'　火力 '+(u.atk??Math.round(t.atk*E.scale(u.s)))+'　射程 '+(u.range??t.range)+'</p>'+
      '<small>攻击间隔 '+(Math.max(3,Math.round(t.cd/(u.speed||1)))/10).toFixed(1)+' 秒'+(u.armor?'　减伤 '+Math.round(u.armor*100)+'%':'')+(u.shield?'　护盾 '+u.shield:'')+'</small>'+
      '<p><b>'+t.skill+'</b>　'+t.desc+'</p>'+
      (enemy?'<p class="accent">已标记集火 · 再点取消</p>':'<div class="row">'+
        (u.part>=0?btn('strip','拆下'+E.parts[u.part][0]):'<small>空配件槽</small>')+btn('sell','出售 +'+coin(E.refund(u)),'','warn',g.team.length===1)+btn('cancel','取消')+'</div>')
  }
  function prepare(){
    $('bench').innerHTML='<small>替补</small>'+Array.from({length:6},(_,i)=>{
      const u=E.at(g,32+i);
      return btn('bench',u?icon(u.id)+'<span>'+E.units[u.id].name+stars(u.s)+'</span>':'＋',32+i,selected===32+i?'sel':'')
    }).join('');
    $('shop').innerHTML='<div class="row"><h3>零件市场</h3><small>同星三合一</small>'+btn('lock',g.lock?'已锁定':'锁定','',g.lock?'sel':'')+btn('roll','刷新 '+coin(2),'','',g.cash<2)+'</div><div class="goods">'+g.shop.map((id,i)=>{
      const u=E.units[id],cnt=g.team.filter(x=>x.id===id&&x.s===1).length;
      return u?'<div class="card">'+btn('buy',icon(id)+'<div><strong>'+u.name+'</strong>'+coin(u.cost)+'<small>'+E.traits[u.clan]+' · '+E.traits[u.job+4]+'</small></div>'+(cnt?'<em>'+(cnt===2?'可升星':'已有 1')+'</em>':''),i,'purchase',g.cash<u.cost)+
      btn('inspect',u.skill+'　›',id,'hint')+'</div>':'<div class="sold">已招募</div>'
    }).join('')+'</div>';
    const team=E.roster(g),u=team.find(x=>x.p===selected)||E.at(g,selected);
    $('callout').textContent=u?(u.side?'集火 ':'已选 ')+name(u)+' · '+E.traits[u.id%4+4]+' · '+E.units[u.id].skill+' · '+E.units[u.id].desc:
      g.round===1&&g.team.length<3?'先点焊枪和灯塔招募，再点炉门装甲板。':'点己方换位，点敌机集火。下方可装配与查看情报。';
    const counts=E.counts(E.on(g)),active=counts.map((n,i)=>({n,i})).filter(t=>t.n).sort((a,b)=>b.n-a.n);
    const routes=g.foes.length===2?'<div class="route">'+g.foes.map((f,i)=>btn('route',(i?'精英 · ':'')+E.routes[f.path][0],i,i===g.route?'sel':'')).join('')+'<small>'+E.routes[foe().path][1]+'</small>':'';
    const enemy=foe().team,pad=E.sockets(g);
    const floor=pad?'<div class="socket"><b>'+E.terrain[pad.stage]+'</b><small>双方金框生效 · 我方'+(E.at(g,pad.home)?E.units[E.at(g,pad.home).id].name:'空置')+'</small></div>':'';
    const advice=foe().boss>=0?'首领 · '+E.bosses[foe().boss][1]:
      enemy.some(x=>x.id%4===2)?'敌方潜刃会突袭后排，可留铁卫护住铳手。':
      enemy.some(x=>x.id===1||x.id===10)?'敌方擅长范围打击，分散站位可减少损失。':'铁卫护住相邻友军。试试用潜刃切入敌方后排。';
    $('side').innerHTML=floor+routes+'<div class="intel"><b>'+foe().name+'</b><p>'+advice+'</p></div>'+
      '<section id="info">'+(u?details(u):'<h3>部署指令</h3><p>'+(g.round===1&&g.team.length<3?'先买焊枪、灯塔自动上阵，再点炉门装甲板。':'点己方查看技能、装配或换位。点右侧敌机标记集火。')+'</p>')+'</section>'+
      '<section><h3>配件箱 <small>'+(u&&!u.side?'点击装配':'先选己方机体')+'</small></h3><div class="parts">'+(g.bag.length?g.bag.map((id,i)=>btn('fit',E.parts[id][0]+' <small>'+E.parts[id][1]+'</small>',i)).join(''):'<small>所有配件已装配，可随时拆下</small>')+'</div></section>'+
      '<section><h3>上阵羁绊 <small>不同型号 2 / 3 台</small></h3><div class="traits">'+active.map(({n,i})=>btn('trait',E.traits[i]+' '+n,i,n>=2?'sel':'')).join('')+'</div>'+
      active.filter(t=>t.n>=2).map(({i})=>'<small>'+E.traits[i]+' · '+E.perks[i]+'</small>').join('')+'</section>'+
      (g.mods.length?'<section><h3>技术蓝图</h3>'+g.mods.map(id=>btn('planinfo',E.plans[id][0],id,'hint')).join('')+'</section>':'');
    idleTeam=team
  }
  let idleTeam=[];
  function battleUI(){
    $('bench').innerHTML='';$('callout').textContent='';
    $('shop').innerHTML='<div class="row"><h3>战场电讯</h3><small>第 4 击释放技能 · 24 秒后伤害翻倍</small></div><div id="feed">发条已就绪</div>';
    $('side').innerHTML='<h3>实时火力</h3><p>累计造成伤害</p><div id="meters"></div>';meters()
  }
  function meters(){
    const damage=sim.all.map(()=>0);
    for(let i=0;i<nextEvent;i++){
      const e=sim.events[i];if(e.type==='hit'||e.type==='cast')damage[e.from]+=e.value
    }
    const max=Math.max(...damage,1);
    $('meters').innerHTML=sim.all.map((u,i)=>'<div class="meter '+(u.side?'red':'')+'"><b>'+name(u)+'</b><progress max="'+max+'" value="'+damage[i]+'"></progress><span>'+damage[i]+'</span></div>').join('')
  }
  function loadFight(){sim=E.battle(g);now=0;nextEvent=0;last=0}
  function finish(){
    if(!E.finish(g))return;
    if(g.report.win&&g.report.end)store.set('record-'+g.mode,String(stats(g.mode)+1));
    sim=null;persist();render();window.scrollTo(0,0);
    (g.report.win?[392,523,659,784]:[330,247,196]).forEach((f,i)=>beep(f,.28,'triangle',f,.07,i*.11))
  }
  function page(){
    const el=$('page'),r=g.report;
    const head='<div class="eyebrow">'+title[g.mode]+'　／　第 '+g.round+' 轮</div>';
    if(g.phase==='end'){
      el.innerHTML=head+'<h2>'+(r.win?'加冕斗场冠军':'船体耗尽')+'</h2><p>赢下 '+g.wins+' 场　·　剩余船体 '+g.life+'　·　本机累计通关 '+stats(g.mode)+' 次</p><div class="finalteam">'+E.on(g).map(u=>'<div>'+icon(u.id)+E.units[u.id].name+stars(u.s)+'</div>').join('')+'</div>'+
        btn('new','再来一局',g.mode,'gold')+btn('home','返回主菜单');return
    }
    if(g.phase==='plan'||g.phase==='part'){
      const plan=g.phase==='plan';
      el.innerHTML=head+'<h2>'+(plan?'选取技术蓝图':'打捞一件配件')+'</h2><p>'+(plan?'本局持续生效，选择后进入下一场布阵。':'加入配件箱，点选机体后即可安装。')+'</p><div class="choices">'+g.options.map((id,i)=>{
        const [n,d]=(plan?E.plans:E.parts)[id];
        return btn('pick','<i class="cog"></i><strong>'+n+'</strong><span>'+d+'</span>',i)
      }).join('')+'</div>';return
    }
    const mvp=r.all.slice().sort((a,b)=>b.damage-a.damage)[0],first=r.fallen[0];
    let lesson=r.ticks>=360?'到达 36 秒时限，优先增强火力。':first?name(r.all[first.from])+' 在 '+(first.tick/10).toFixed(1)+' 秒击毁了'+(r.all[first.to].side?'敌方':'我方')+name(r.all[first.to])+'。':'';
    if(!r.win)lesson+=mvp.job===2?'在最后一列放铁卫拦截潜刃。':mvp.job===1?'试试潜刃绕后，或让铳手集火敌方主炮。':'可以拆换配件、扩编或凑齐不同型号的羁绊。';
    const table=side=>'<div><h3>'+(side?foe().name:'我方工坊')+' · 存活 '+r.remaining[side]+'</h3><table><thead><tr><th>机体</th><th>伤害</th><th>承伤</th><th>修盾</th><th>击毁</th><th>施技</th></tr></thead><tbody>'+r.all.filter(x=>x.side===side).sort((a,b)=>b.damage-a.damage).map(u=>'<tr><td>'+name(u)+stars(u.s)+'</td>'+[u.damage,u.taken,u.heal,u.kills,u.casts].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    el.innerHTML=head+'<h2>'+(r.win?'胜利':'败北')+' · '+(r.ticks/10).toFixed(1)+' 秒</h2><p>船体 '+g.life+'　收入 '+coin('+'+r.gain)+(r.bonus>=0?'　获得'+E.parts[r.bonus][0]:'')+(r.win&&foe().path===3?'　停靠急救港':'')+'</p><div class="tables">'+table(0)+table(1)+'</div><p>火力最高为'+(mvp.side?'敌方':'我方')+name(mvp)+'，造成 '+mvp.damage+' 伤害。'+lesson+'</p>'+
      btn('next',r.end?'查看结算':g.round===E.limit(g)?'再战首领':'下一轮','','gold')+btn('home','返回主菜单')
  }

  function cellClick(p){
    if(modal||g?.phase!=='prep'||p<0)return;
    if(p<32&&p%8>=4){
      if(!E.act(g,'focus',p))return;
      selected=g.focus
    }else if(selected===p)selected=-1;
    else if(E.at(g,selected)){
      if(!E.act(g,'move',selected,p)){toast('上阵位已满，请扩编或与场上机体交换');return}
      selected=-1
    }else selected=E.at(g,p)?p:-1;
    beep(475);persist();render()
  }
  function command(key,i){
    unlock();
    switch(key){
      case 'sound':sound=!sound;store.set('sound',sound?'on':'off');unlock();beep(659);$('sound').textContent=sound?'音效 开':'音效 关';return;
      case 'help':show('help');return;
      case 'pause':pause();return;
      case 'home':home();window.scrollTo(0,0);return;
      case 'close':close();return;
      case 'start':if(read(i)){show(i);return}start(i);window.scrollTo(0,0);return;
      case 'new':start(i);window.scrollTo(0,0);return;
      case 'continue':start(i,read(i));window.scrollTo(0,0);return
    }
    if(modal||!g)return;
    if(g.phase==='battle'){
      if(key==='speed'){speed=speed===1?2:speed===2?4:1;$('strip').querySelector('.gold').textContent='速度 ×'+speed}
      if(key==='skip')finish();return
    }
    if(key==='inspect'){
      const t=E.units[i];toast(t.name+' · 耐久 '+t.hp+' / 火力 '+t.atk+' / 射程 '+t.range+' · '+t.desc);return
    }
    if(key==='planinfo'){toast(E.plans[i].join(' · '));return}
    if(key==='trait'){toast(E.traits[i]+' · 两档效果　'+E.perks[i]);return}
    if(key==='bench'){cellClick(i);return}
    if(key==='cancel'){selected=-1;render();return}
    if(key==='fit'&&!E.at(g,selected)){toast('请先点选左侧或替补机体');return}
    const item=['sell','fit','strip'].includes(key),before=g.team.length;
    if(!E.act(g,key,item?selected:i,item?i:null)){
      toast(key==='buy'?'金币不足或替补已满':key==='fight'?'请先部署机体':'当前无法执行，检查金币与机位');return
    }
    if(key==='buy'&&g.team.length<before){
      toast('三机合成 · 升星成功');beep(988,.25,'triangle',1440)
    }else beep(key==='fight'?200:620,.16,'triangle',key==='fight'?65:850);
    if(!['fit','strip','lock'].includes(key))selected=-1;
    if(g.phase==='battle')loadFight();
    persist();render();
    if(['fight','next','pick'].includes(key))window.scrollTo(0,0)
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-do]');
    if(!b||b.disabled||modal&&!$('modal').contains(b))return;
    command(b.dataset.do,['cup','league'].includes(b.dataset.i)?b.dataset.i:b.dataset.i===''?null:Number(b.dataset.i))
  });
  function locate(e){
    const r=field.getBoundingClientRect();
    return Foundry.cell((e.clientX-r.left)*1152/r.width,(e.clientY-r.top)*528/r.height)
  }
  field.addEventListener('pointerdown',e=>{
    if(modal||g?.phase!=='prep'||e.button!==0)return;
    unlock();field.setPointerCapture(e.pointerId);drag=locate(e)
  });
  field.addEventListener('pointermove',e=>{if(!modal&&g?.phase==='prep'){hover=locate(e);if(hover>=0)cursor=hover}});
  field.addEventListener('pointerleave',()=>hover=-1);
  field.addEventListener('pointercancel',()=>drag=null);
  field.addEventListener('pointerup',e=>{
    if(drag==null)return;
    const p=locate(e);
    if(p!==drag&&E.at(g,drag)&&p>=0&&p%8<4)selected=drag;
    if(p>=0)cursor=p;
    drag=null;cellClick(p);hover=-1
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.target.closest?.('#arcade-chat,input,textarea,select,dialog,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
    if(e.code==='Escape'){if(modal)close();else pause();return}
    if(modal||!live())return;
    if(e.target===field&&g.phase==='prep'){
      const delta={ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.code];
      if(delta){e.preventDefault();cursor=hover=Math.min(31,Math.max(0,cursor+delta));return}
      if(e.code==='Enter'){e.preventDefault();cellClick(cursor);return}
    }
    if(e.code==='Space'&&!e.target.closest?.('button,a')&&['prep','battle'].includes(g.phase)){
      e.preventDefault();command(g.phase==='prep'?'fight':'speed');return
    }
    if(g.phase!=='prep')return;
    if(/^Digit[1-4]$/.test(e.code))command('buy',Number(e.key)-1);
    const key={KeyR:'roll',KeyL:'lock',KeyF:'level'}[e.code];if(key)command(key,null)
  });
  window.addEventListener('arcade-pause',pause);window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function animate(ms){
    requestAnimationFrame(animate);
    if(!g||modal||document.hidden||!['prep','battle'].includes(g.phase)){last=0;return}
    if(ms-last<(sim?15:32))return;
    const dt=last?Math.min(.1,(ms-last)/1000):0;last=ms;clock+=dt;
    if(sim){
      now+=dt*10*speed;
      if(now>=sim.ticks+7){finish();return}
      $('time').textContent=(Math.min(now,sim.ticks)/10).toFixed(1)+' 秒';
      let changed=false,sounded=false;
      while(nextEvent<sim.events.length&&sim.events[nextEvent].tick<=now){
        const e=sim.events[nextEvent++];changed=true;
        if(e.type==='skill'||e.type==='down'){
          const u=sim.all[e.from],v=sim.all[e.to];
          const line=document.createElement('p');line.className=u.side?'enemy':'ally';
          line.textContent=(e.tick/10).toFixed(1)+'　'+(u.side?'敌':'我')+' · '+name(u)+(e.type==='skill'?' 开启 '+e.value:' 击毁 '+name(v));
          if(!$('feed').children.length)$('feed').textContent='';
          $('feed').prepend(line);if($('feed').children.length>4)$('feed').lastChild.remove();
          beep(e.type==='skill'?530:130,.2,'triangle',e.type==='skill'?1070:35,.052)
        }else if(e.type==='hit'&&!sounded){beep(150+e.from*26,.1,'triangle',45,.05);sounded=true}
      }
      if(changed)meters()
    }
    Foundry.board(ctx,sim?.all||idleTeam,selected,clock,sim,sim?Math.min(now,sim.ticks):0,hover,E.sockets(g))
  }
  home();requestAnimationFrame(animate)
})();
