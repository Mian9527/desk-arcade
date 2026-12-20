'use strict';
const Club = (() => {
  // Seven-a-side, with the same 30 possessions in every viewing mode.
  const names = ['海风镇','白塔钟声','南堤造船厂','果岭松鼠','铜瓦巷','石港灯塔','鹿鸣山','汽笛联队','青岚气象站','赤砂矿工','柳湾飞鱼','古桥铁骑','双峰雪线','北辰观星台','金湾虎鲸','火山竞技','长潮航海家','云顶王冠','夜鹰速递','月牙岛','远滩鹭队','北岸铸铁','茶岭春雷','林场十一号'];
  const levels = ['乡镇联赛','郡城联赛','海岸甲级','群山超级'];
  const motion=typeof module==='undefined'?ClubMotion:require('./motion.js');
  const {formations,slots}=motion;
  const roles = ['门','卫','中','锋'];
  const tactics = ['传控','反击','高压'];
  const weather = ['晴夜','骤雨','海风'];
  const traits = ['门神','铁壁','穿针','猎手','飞翼','长跑','重炮','制空'];
  const effects = ['减少失球','补强拦截','直塞与组织','直塞终结','边路突破','耗能减半','远射得分','争顶与解围'];
  const routes = ['肋部直塞','下底传中','外围远射'];
  const defense = ['切断直塞','保护落点','封堵远射'];
  const stories = [
    ['码头义赛','渔船队请全队参加表演赛。','赴约 · +10 万，全队 −10 体力','婉拒 · 全队 +6 体力'],
    ['旧仓库改造','镇里腾出了旧仓库。','建训练场 · −9 万，首发能力 +1','短期出租 · +6 万'],
    ['夜市签售','孩子们在球场外等你。','签售 · +8 万，首发 −8 体力','早点收队 · 替补能力 +1'],
    ['老教头归乡','退休的名帅愿意留镇执教。','聘为顾问 · −8 万，青训等级 +1','送别宴 · 全队 +10 体力'],
    ['山地集训','一周集训可以强化目前的战术。','出发 · −7 万，当前战术默契 +2','留镇 · 首发体力 +9'],
    ['码头巡演','本地品牌邀请球员异地宣传。','全员参加 · +12 万，全队 −15 体力','派教练参加 · +3 万'],
    ['加练邀请','给新人安排一次小灶，还是让老将多休息？','新人加练 · −6 万，22 岁以下能力 +2','轮休 · 27 岁以上体力 +18'],
    ['新球鞋到货','俱乐部收到定制鞋的报价。','购买 · −10 万，全员体力 +18','试穿 · 替补能力 +1']
  ];
  const clamp = (n,a,b) => Math.max(a,Math.min(n,b));
  const avg = a => a.reduce((x,y)=>x+y,0)/a.length;
  function dice(g,n) {
    g.seed = (Math.imul(1664525,g.seed)+1013904223)>>>0;
    return Math.floor(g.seed/4294967296*n);
  }
  const keyAt = i => [5,12,20,27].includes(i);
  const counter = t => (t+2)%3; // possession beats counter, counter beats press
  const edge = (a,b) => a===b ? 0 : counter(b)===a ? 1 : -1;
  function player(g,id,pos,skill,trait) {
    const a = '许沈姜程夏陆季陈苏卢姚王顾宋叶余林冯梁罗裴高唐吴楚江穆邓卓徐秦萧';
    const b = ['晨','知远','帆','越','云峰','山','凡','霄','劲松','冬','石','川','小北','野','嘉禾','小满','雷','舟','一鸣','向南','明','晓风','岩','岳','航','新','澄','海','非','元','竹','平'];
    return {id,name:a[dice(g,a.length)]+b[dice(g,b.length)],pos,skill:clamp(skill,35,97),
      trait:trait??(!pos?0:[[1,7,5],[2,4,6,5],[3,4,6,7]][pos-1][dice(g, pos===1?3:4)]),
      fit:100,goals:0};
  }
  function team(g,base,form,home=false) {
    const t = [...slots(form),1,2,3,2].map((p,i)=>player(g,i+1,p,base+(home?[1,3,0,2,0,1,4,-1,-3,-2,-3][i]:dice(g,9)-4),home?[0,1,7,4,2,5,3,5,6,7,4][i]:undefined));
    if(home) ['宋海','余铁山','江澄','沈飞','梁知远','秦川','林一鸣','顾平','罗小北','高岩','许帆'].forEach((n,i)=>t[i].name=n);
    return t;
  }
  const office=(typeof module==='undefined'?ClubCareer:require('./career.js'))({names,dice,clamp,standings,player,fixture});
  function standings(g,level=g.level) {
    return office.division(g,level).slice().sort((a,b)=>b.pts-a.pts||b.gf-b.ga-a.gf+a.ga||b.gf-a.gf||a.tie-b.tie);
  }
  const rank = g=>standings(g).findIndex(x=>!x.id)+1;
  function season(g) {
    const pool = Array.from({length:names.length-1},(_,i)=>i+1);
    g.round=0;
    g.table=[0,...Array.from({length:5},()=>pool.splice(dice(g,pool.length),1)[0])].map((id,i)=>({
      id,base:i?49+g.level*7+(i-1)*2+dice(g,3):54,pts:0,gf:0,ga:0,tie:dice(g,99999)
    }));
    for(let i=5;i>1;i--) {const j=1+dice(g,i); [g.table[i],g.table[j]]=[g.table[j],g.table[i]]}
  }
  function offer(g,pos,skill,youth=false) {
    const p=player(g,++g.serial,pos,skill);
    return office.recruit(g,p,youth);
  }
  function week(g) {
    const o=g.table[g.round+1];
    if(g.mode==='league'){
      g.rival={id:o.id,...office.identity(o.id)};
      if(g.year>1&&dice(g,4)===0)g.rival.plan=dice(g,3);
      g.away=team({seed:Math.imul(o.id+17,5729433)>>>0},o.base,g.rival.form)
    }else{
      g.rival={id:o.id,form:dice(g,4),plan:dice(g,3),route:dice(g,3)};
      g.away=team(g,o.base,g.rival.form)
    }
    g.sky=dice(g,3);
    g.work=false;
    g.signed=false;
    g.market=[];
    if(g.mode==='league'){
      const shift=dice(g,4);
      for(let i=0;i<3;i++)g.market.push(offer(g,(shift+i)%4,54+g.level*6+dice(g,9)+i*2));
      if(g.nursery && --g.nursery.left===0) {
        const p=offer(g,g.nursery.pos,55,true);
        g.market.unshift(p);g.nursery=null;
      }
      if(g.round===1||g.round===3){
        const s=dice(g,stories.length);
        g.story=s===3&&g.academy===5?4:s
      }
    }
    g.match=null;
    g.phase='prep';
  }
  function create(mode='friendly',seed=Date.now()) {
    const g={v:2,mode,seed:seed>>>0,level:0,year:1,form:0,plan:0,cash:28,serial:11,academy:0,nursery:null,story:-1,cups:0};
    g.home=team(g,54,0,true);
    season(g);
    if(mode==='league')office.initialise(g);
    week(g);
    return g;
  }
  function energy(p,d) {p.fit=clamp(p.fit+d,0,100)}
  function grow(p,d) {p.skill=clamp(p.skill+d,35,p.cap||97)}
  function manage(g,action,i,j) {
    if(g.phase!=='prep'||g.mode!=='league')return false;
    const p=g.home[i];
    switch(action){
      case 'sign': {
        const q=g.market[j];
        if(g.signed||!p||!q||q.pos!==p.pos||g.cash<q.cost)return false;
        g.cash-=q.cost;q.number=p.number;g.home[i]=q;g.market.splice(j,1);g.signed=true;
        break;
      }
      case 'train':
        if(!p||g.work||p.fit<25||!office.training(p))return false;
        grow(p,office.training(p)); energy(p,-17); g.work=true;
        break;
      case 'rest':
        if(g.work)return false;
        g.home.forEach(x=>energy(x,19));g.work=true;
        break;
      case 'youth':
        if(g.work||g.cash<12||g.nursery||!roles[i])return false;
        g.nursery={pos:i,left:2}; g.cash-=12;g.work=true;
        g.academy=Math.min(5,g.academy+1);
        break;
      case 'story': {
        const s=g.story,price=office.storyPrices[s];
        if(s<0||(!i&&g.cash<price)||![0,1].includes(i))return false;
        if(!i)g.cash-=price;
        else if(s===1)g.cash+=6;
        else if(s===5)g.cash+=3;
        if(s===3&&!i)g.academy=Math.min(5,g.academy+1);
        if(s===4&&!i)g.mastery[g.plan]=Math.min(6,g.mastery[g.plan]+2);
        g.home.forEach((x,k)=>{
          if(s===0)energy(x,i?6:-10);
          if(s===1&&!i&&k<7||s===2&&i&&k>=7)grow(x,1);
          if(s===2&&!i&&k<7)energy(x,-8);
          if(s===3&&i)energy(x,10);
          if(s===4&&i&&k<7)energy(x,9);
          if(s===5&&!i)energy(x,-15);
          if(s===6&&!i&&x.age<=22)grow(x,2);
          if(s===6&&i&&x.age>=27)energy(x,18);
          if(s===7&&!i)energy(x,18);
          if(s===7&&i&&k>=7)grow(x,1);
        });
        g.story=-1;
        break;
      }
      default:return false;
    }
    return true;
  }
  const playing=g=>g.phase==='play'||g.phase==='prep';
  function swap(g,i,j){
    const m=g.match;
    if(!playing(g)||!g.home[i]||!g.home[j]||i===j||!i||!j)return false;
    if(i>j)[i,j]=[j,i];
    if(m&&j>=7){
      if(i>=7||m.out.length>=3||m.out.includes(g.home[j].id))return false;
      m.out.push(g.home[i].id);
    }
    [g.home[i],g.home[j]]=[g.home[j],g.home[i]];
    return true;
  }
  function strategy(g,f,t){
    if(!playing(g)||!formations[f]||!tactics[t])return false;
    g.form=f;g.plan=t;
    // Line up natural positions first. Only exchange players already on the pitch.
    const pool=g.home.splice(1,6);
    const line=slots(f).slice(1).map(pos=>{
      const i=pool.findIndex(p=>p.pos===pos);
      return i===-1?null:pool.splice(i,1)[0];
    });
    g.home.splice(1,0,...line.map(x=>x||pool.shift()));
    return true;
  }
  const power=(p,pos)=>p.skill-(p.pos===pos?0:9)-Math.max(0,75-p.fit)*.27;
  function auto(g) {
    if(g.phase!=='prep')return;
    const pool=g.home.splice(1);
    for(const pos of slots(g.form).slice(1)){
      pool.sort((a,b)=>power(b,pos)-power(a,pos));
      g.home.push(pool.shift());
    }
    g.home.push(...pool);
  }
  function rates(players,f) {
    const r=slots(f), team=players.slice(0,7);
    const zone=p=>team.map((x,i)=>r[i]===p?power(x,p):null).filter(x=>x!==null);
    const count=t=>team.filter(p=>p.trait===t).length;
    const [d,c,a]=[1,2,3].map(p=>avg(zone(p)));
    return {atk:a*.6+c*.4+(zone(3).length-1)*5,
      mid:c*.6+(d+a)*.2+(zone(2).length-3)*5+count(2)*2,
      def:d*.55+power(players[0],0)*.3+c*.15+(zone(1).length-2)*5+count(1)*2+count(7),
      lanes:[count(2)+count(3),count(4)+count(7),count(6)*2]};
  }
  function start(g){
    if(g.phase!=='prep'||g.story!==-1)return false;
    if(g.mode==='league'&&g.deal===-1)office.deal(g,0);
    g.phase='play';
    g.match={step:0,score:[0,0],shots:[0,0],pos:[0,0],out:[],events:[],half:false,changed:false,order:0,until:0};
    return true;
  }
  // One committed spell of game management. Both teams' chances change.
  function shout(g,order){
    if(g.phase!=='play'||g.match.order||![-1,1].includes(order))return false;
    g.match.order=order;
    g.match.until=Math.min(30,g.match.step+6);
    return true;
  }
  function breakType(g){
    if(g.phase!=='play')return '';
    const m=g.match;
    if(m.step===15&&!m.half)return 'half';
    if(keyAt(m.step))return [5,20].includes(m.step)?'attack':'defend';
    return '';
  }
  function shape(g){
    const h=rates(g.home,g.form),a=rates(g.away,g.rival.form);
    const e=edge(g.plan,g.rival.plan);
    const learned=g.mastery?.[g.plan]||0;
    h.mid+=learned*.7;h.atk+=learned*.65;h.def+=learned*.65;
    return {h,a,e,share:clamp(.5+(h.mid-a.mid)*.006+e*.052,.29,.71)};
  }
  function halftime(g){
    if(breakType(g)!=='half')return false;
    const m=g.match;
    m.half=true;
    for(const list of [g.home,g.away])list.slice(0,7).forEach(p=>energy(p,8));
    if(m.score[0]>=m.score[1]&&dice(g,3)!==0){
      g.rival.plan=counter(g.plan); m.changed=true;
    }
    for(let i=7;i<=8;i++){
      const k=g.away.findIndex((x,j)=>j<7&&x.pos===g.away[i].pos&&x.fit<78);
      if(k>0)[g.away[k],g.away[i]]=[g.away[i],g.away[k]];
    }
    return true;
  }
  function watched(g){
    const seen=g.match?.events.filter(x=>!x.side).slice(-4)||[];
    if(seen.length<3)return -1;
    return routes.findIndex((_,k)=>seen.filter(x=>x.route===k).length>=3)
  }
  function next(g,decision=-1){
    if(g.phase!=='play'||![-1,0,1,2].includes(decision))return false;
    if(breakType(g)==='half')halftime(g);
    const m=g.match,i=m.step, key=breakType(g),{h,a,e,share}=shape(g);
    const prev=m.events.at(-1);
    const home=key?key==='attack':prev?.result==='goal'?!!prev.side:dice(g,1000)<share*1000;
    const side=home?0:1, att=home?h:a, def=home?a:h;
    const team=home?g.home:g.away, f=home?g.form:g.rival.form;
    const plan=home?g.plan:g.rival.plan;
    const restart=i===0||i===15||prev?.result==='goal'&&prev.side!==side;
    const corner=!restart&&!key&&prev?.side===side&&['save','block'].includes(prev.result)&&dice(g,10)<6;
    const free=!restart&&!corner&&!key&&dice(g,18)===0;
    const route=corner?1:free?2:key&&home&&decision>=0?decision:
      (!home&&dice(g,100)<54?g.rival.route:dice(g,100)<29?plan:dice(g,3));
    const read=home?Number(watched(g)===route):key&&decision>=0?(decision===route?1:-1):0;
    const boost=(key&&home&&decision>=0?6:0)-(read===1?(home?7:17):read*3);
    const r=slots(f);
    const strikers=r.flatMap((p,k)=>p===(route===2?2:3)?[k]:[]);
    const specialist=strikers.find(k=>team[k].trait===[3,7,6][route]);
    const shooter=specialist&&dice(g,100)<48?specialist:strikers[dice(g,strikers.length)];
    const scorer=team[shooter];
    const tempo=i<m.until?m.order:0;
    const risk=tempo*(home?15:11);
    const other=home?g.away:g.home;
    const line=team.slice(0,7).concat(other.slice(0,7));
    const forms=[f,home?g.rival.form:g.form],positions=r.concat(slots(forms[1]));
    const ev={i,side,key:!!key,route,shooter,name:scorer.name,wing:dice(g,2),minute:i*3+dice(g,3)+1,
      run:dice(g,4294967296),forms,plans:[plan,home?g.rival.plan:g.plan],sky:g.sky,order:tempo,read,
      origin:restart?1:corner?2:free?3:prev?.result==='miss'||prev?.result==='save'?4:0,
      ids:line.map(x=>x.id),pace:line.map((p,k)=>clamp(Math.round(power(p,positions[k])+(p.trait===4?8:0)),15,99))};
    const scene=motion.plan(ev);
    const feed=scene.links.at(-2).actor;
    const passer=team[feed],marker=line[scene.cut.j];
    const skill=att.atk-def.def+(home?e:-e)*5+boost+att.lanes[route]*2+risk
      +(plan===route?3:0)+(g.sky===1?[ -3,0,4 ][route]:g.sky===2?[3,-4,-2][route]:0);
    const passing=(power(passer,r[feed])-power(marker,positions[scene.cut.j]))*.26
      +(passer.trait===2?3:0)-(marker.trait===1?3:0);
    const space=clamp((scene.cut.gap-1.6)*3.5,-7,9);
    const shot=dice(g,1000)<clamp(407+(skill+passing+space)*8+(key?248:0)+(plan===2?25:0),155,948);
    const angle=Math.abs(scene.strike.y)/Math.max(2,68-scene.strike.x);
    const finishSkill=(power(scorer,r[shooter])-other[0].skill)*.27
      +(scorer.trait===[3,7,6][route]?4:0)+clamp((scene.pressure-2)*2,-5,6);
    const location=clamp((13-scene.distance)*8-38*Math.max(0,angle-.38),-96,66);
    const xg=clamp(Math.round(201+(skill+finishSkill)*4.7+location+(key?71:0)),49,580);
    const goal=dice(g,1000)<xg&&shot,roll=dice(g,100);
    const block=scene.blocker>=0&&roll<32;
    ev.result=goal?'goal':!shot?'cut':block?'block':roll<59?'save':roll<67?'post':'miss';
    ev.xg=shot?xg:0;
    ev.assist=passer.name;
    ev.passId=passer.id;
    ev.stopper=ev.result==='block'?line[scene.blocker].name:marker.name;
    ev.distance=Math.round(scene.distance);
    ev.pattern=scene.scheme.id;
    ev.passes=shot?scene.scheme.calls.length-1:(scene.cut.link-1)/2;
    m.step++; m.pos[side]++;
    if(shot)m.shots[side]++;
    if(goal){m.score[side]++;scorer.goals++;passer.assists=(passer.assists||0)+1}
    office.credit(g,ev,passer,scorer);
    m.events.push(ev);
    [g.home,g.away].forEach((list,k)=>{
      const t=k?g.rival.plan:g.plan;
      list.slice(0,7).forEach((x,j)=>energy(x,-(j?([1.58,1.4,2.02][t]+(!k&&tempo>0?1:0))*(x.trait===5?.5:1):.55)));
    });
    if(m.step===30)finish(g);
    return ev;
  }
  function fast(g,toKey=false){
    while(g.phase==='play'&&(!toKey||!breakType(g)))next(g);
  }
  function fixture(table,x,y,a,b){
    const p=table[x],q=table[y];
    p.gf+=a;p.ga+=b;q.gf+=b;q.ga+=a;
    p.pts+=a>b?3:a===b?1:0;q.pts+=b>a?3:a===b?1:0;
  }
  function finish(g){
    g.phase='result';
    if(g.mode==='friendly')return;
    const m=g.match,[a,b]=m.score,t=g.table;
    fixture(t,0,g.round+1,a,b);
    office.settle(g)
  }
  function advance(g){
    if(g.phase!=='result'||g.mode!=='league')return false;
    if(g.round===4)office.turnYear(g);
    else{g.round++;g.home.forEach(x=>energy(x,office.recovery(g)))}
    week(g);
    return true;
  }

  const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  const num=(n,max=1e9)=>int(n,0,max);
  const pair=a=>Array.isArray(a)&&a.length===2&&a.every(x=>num(x,30));
  const vector=(a,n,fn)=>Array.isArray(a)&&a.length===n&&a.every(fn);
  const safeName=s=>typeof s==='string'&&/^[\u4e00-\u9fff]{2,3}$/.test(s);
  function validPlayer(p){
    return int(p.id,1,1e9)&&safeName(p.name)&&
      num(p.pos,3)&&int(p.skill,35,97)&&num(p.trait,7)&&num(p.goals)&&
      Number.isFinite(p.fit)&&p.fit>=0&&p.fit<=100;
  }
  function validReplay(g,e){
    if(e.i<(g.match.legacy||0))return e.run===undefined&&e.assist===undefined&&e.stopper===undefined&&e.xg===undefined&&e.passes===undefined;
    return num(e.run,4294967295)&&vector(e.forms,2,n=>num(n,3))&&vector(e.plans,2,n=>num(n,2))&&
      int(e.read,-1,1)&&int(e.order,-1,1)&&e.sky===g.sky&&num(e.origin,4)&&
      (e.origin!==2||e.route===1)&&(e.origin!==3||e.route===2)&&
      slots(e.forms[0])[e.shooter]===(e.route===2?2:3)&&
      vector(e.pace,14,x=>int(x,15,99))&&vector(e.ids,14,(id,k)=>{
        const list=(k>=7)!==!!e.side?g.away:g.home;
        return list.some(p=>p.id===id&&(k%7===0)===(p.pos===0))
      })&&new Set(e.ids.slice(0,7)).size===7&&new Set(e.ids.slice(7)).size===7&&
      num(e.pattern,motion.labels.length-1)&&num(e.distance,74)&&num(e.passes,9)&&num(e.xg,1000)&&
      safeName(e.assist)&&safeName(e.stopper)&&num(e.passId)
  }
  const validRow=t=>num(t.id,names.length-1)&&num(t.pts,15)&&num(t.base,99)&&num(t.tie)&&num(t.gf,150)&&num(t.ga,150);
  const validStar=s=>s===null||safeName(s.name)&&num(s.goals);
  function validCareer(g){
    const m=g.match;
    if(!vector(g.others,4,(t,l)=>l===g.level?t===null:vector(t,6,validRow))||
      new Set(g.others.flat().filter(Boolean).concat(g.table).map(x=>x.id)).size!==names.length||
      !vector(g.sites,3,n=>num(n,3))||typeof g.built!=='boolean'||!int(g.deal,-1,3)||
      !vector(g.mastery,3,n=>num(n,6))||!num(g.stats.youth,3150)||!num(g.stats.clean,5)||
      !num(g.stats.win,5)||g.stats.played!==g.round+Number(g.phase==='result')||
      !vector(g.scores,g.stats.played,a=>a===null||pair(a))||!validStar(g.scorer)||!validStar(g.seasonLeader)||
      !vector(g.records,names.length,a=>vector(a,3,n=>num(n)))||
      new Set(g.home.map(p=>p.number)).size!==11||!g.home.concat(g.market).every((p,i)=>
        p.id<=g.serial&&int(p.age,17,35)&&int(p.cap,p.skill,97)&&typeof p.local==='boolean'&&
        int(p.number,i<11?1:0,11)&&int(p.term,1,4)&&num(p.minutes,450)&&num(p.starts,5)&&
        num(p.seasonGoals,150)&&num(p.assists)&&num(p.seasonAssists,150))||
      !Array.isArray(g.history)||g.history.length>12||!g.history.every(t=>
        int(t.year,1,g.year)&&num(t.level,3)&&int(t.rank,1,6)&&num(t.points,15)&&num(t.gf,150)&&num(t.ga,150)&&
        num(t.champion,names.length-1)&&validStar(t.leader)&&num(t.prize,26)))return false;
    if(m&&(m.legacy!==undefined&&!num(m.legacy,m.step)||!m.events.every(e=>validReplay(g,e))))return false;
    if(g.phase==='result'&&(!num(m.gate,6)||!num(m.learned,2)))return false;
    return !office.finalRound(g)||(num(m.prize,26)&&Array.isArray(m.keep)&&new Set(m.keep).size===m.keep.length&&
      m.keep.every(id=>g.home.some(p=>p.id===id&&p.term===1&&p.age<35))&&office.keepCost(g)<=g.cash)
  }
  function validTeam(a){
    return Array.isArray(a)&&a.length===11&&new Set(a.map(p=>p.id)).size===11&&
      a.every((p,i)=>validPlayer(p)&&(i===0)===(p.pos===0));
  }
  function validMatch(m,g){
    return int(m.step,g.phase==='play'?0:30,g.phase==='play'?29:30)&&
      typeof m.half==='boolean'&&typeof m.changed==='boolean'&&int(m.order,-1,1)&&num(m.until,30)&&
      (m.order?int(m.until,6,m.step+6):!m.until)&&
      pair(m.score)&&pair(m.pos)&&pair(m.shots)&&m.pos[0]+m.pos[1]===m.step&&
      Array.isArray(m.out)&&m.out.length<=3&&m.out.every(x=>g.home.slice(7).some(p=>p.id===x))&&
      Array.isArray(m.events)&&m.events.length===m.step&&m.events.every((e,i)=>
        e.i===i&&num(e.side,1)&&num(e.route,2)&&int(e.shooter,1,6)&&num(e.wing,1)&&
        int(e.minute,1,90)&&typeof e.name==='string'&&/^[\u4e00-\u9fff]{2,3}$/.test(e.name)&&
        ['goal','cut','save','miss','post','block'].includes(e.result))&&
      (m.step===15||m.half===(m.step>15))&&
      [0,1].every(k=>m.events.filter(e=>e.side===k&&e.result==='goal').length===m.score[k]&&
        m.events.filter(e=>e.side===k&&e.result!=='cut').length===m.shots[k]&&
        m.events.filter(e=>e.side===k).length===m.pos[k])&&
      (g.round===4&&g.phase==='result'?int(m.rank,1,6)&&m.rank===rank(g)&&m.bonus===24-3*m.rank:
        m.rank===undefined&&m.bonus===undefined)&&
      (g.phase!=='result'||g.mode==='friendly'||(num(m.income,20)&&
        Array.isArray(m.others)&&m.others.length===2&&m.others.every(a=>Array.isArray(a)&&a.length===4&&int(a[0],1,5)&&int(a[1],1,5)&&num(a[2],6)&&num(a[3],6))));
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>60000)return null;
      const g=JSON.parse(raw),r=g.rival;
      if(![1,2].includes(g.v)||g.mode!=='league'||!['prep','play','result'].includes(g.phase)||
        !num(g.seed,4294967295)||!num(g.level,3)||!int(g.year,1,1e6)||!num(g.round,4)||!num(g.cups)||
        !num(g.form,3)||!num(g.plan,2)||!num(g.sky,2)||!num(g.cash)||!num(g.serial)||!num(g.academy,5)||
        !int(g.story,-1,stories.length-1)||typeof g.signed!=='boolean'||typeof g.work!=='boolean'||
        !num(r.plan,2)||!num(r.form,3)||!num(r.route,2)||!validTeam(g.home)||!validTeam(g.away)||
        !Array.isArray(g.market)||g.market.length>4||!g.market.every(x=>validPlayer(x)&&num(x.cost,68))||
        new Set(g.market.concat(g.home).map(p=>p.id)).size!==g.market.length+11||
        (g.nursery!==null&&(!num(g.nursery.pos,3)||!int(g.nursery.left,1,2)))||
        !Array.isArray(g.table)||g.table.length!==6||g.table[0].id!==0||
        new Set(g.table.map(t=>t.id)).size!==6||r.id!==g.table[g.round+1].id||
        !g.table.every(validRow)||
        (g.phase==='prep'?g.match!==null:!validMatch(g.match,g)))return null;
      if(g.v===1)office.migrate(g);
      return validCareer(g)?g:null;
    }catch{return null}
  }
  return {names,levels,formations,roles,tactics,weather,traits,effects,routes,defense,stories,slots,rank,
    standings,counter,edge,power,create,manage,swap,strategy,auto,start,shout,shape,breakType,halftime,next,fast,advance,restore,motion,watched,office};
})();
if(typeof module!=='undefined')module.exports=Club;
