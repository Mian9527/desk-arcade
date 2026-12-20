'use strict';
const Brass = (() => {
  const clans=['铜炉','潮汐','星炬','风巢'], jobs=['铁卫','铳手','潜刃','技师'];
  // 型号、价格、耐久、火力、射程、攻击间隔(十分之一秒)、技能、说明
  const units=[
    ['炉门',2,530,32,1,12,'淬火','自修 130，震击周围敌人 170%'],
    ['焊枪',2,265,46,4,10,'熔流','目标与邻敌受到 210% 伤害'],
    ['钻蜂',3,325,48,1,8,'破甲','重击 300%，永久破甲 25%'],
    ['汽笛',3,330,31,3,11,'鼓风','全队修 48，并推进一格充能'],
    ['鲸壳',3,605,31,1,13,'逆潮','周围友军获 125 护盾'],
    ['冰锚',3,290,52,4,11,'冷凝','打击 260%，冻结目标 1.8 秒'],
    ['飞鳍',2,295,42,1,8,'回浪','吸取目标 265% 火力的耐久'],
    ['灯塔',2,290,31,3,10,'缝合','修复残血友军 205，附送 60 盾'],
    ['日冕',3,495,40,1,11,'耀斑','邻敌受到 180% 震荡并晕 1 秒'],
    ['彗尾',4,255,72,5,13,'坠星','狙杀最虚弱的敌人，造成 390% 伤害'],
    ['赤镰',4,350,56,1,9,'环斩','对自身邻敌造成 275% 伤害'],
    ['脉冲',2,280,35,3,10,'电弧','电击最近三敌，各 180%'],
    ['铁鸢',2,445,39,1,10,'俯冲','猛击 240%，获 105 护盾'],
    ['雀翎',3,260,35,4,7,'连珠','连射三次，每发 115%，可转火'],
    ['折翼',2,255,48,1,8,'断弦','打击 240%，清空目标充能'],
    ['云梭',4,355,42,3,10,'发条','修复最伤两机各 130，提速全队 2 秒']
  ].map(([name,cost,hp,atk,range,cd,skill,desc],id)=>({id,name,cost,hp,atk,range,cd,skill,desc,clan:id>>2,job:id%4}));
  const traits=[...clans,...jobs];
  const perks=['全队耐久 +14/28%','全队开场盾 70/140','全队火力 +12/24%','全队攻速 +14/28%','铁卫额外减伤 20/35%','铳手射程 +1/2，火力 +10/20%','潜刃吸血 25/45%','技师开场充能 +2/3'];
  const parts=[['飞轮','攻速 +40%'],['甲板','耐久 +45%'],['镜片','射程 +1，火力 +20%'],['蓄电','开场充能 +3'],['虹吸','吸血 30%'],['爆芯','火力 +38%']];
  const plans=[['重工铸造','全队耐久 +22%'],['精准校准','全队火力 +18%'],['同步启动','全队开场充能 +2'],['废料回收','每场额外收入 3 金，即得 3 金'],['应急舱','补 2 格船体，全队开场盾 65'],['猎杀协议','集火目标额外承伤 45%，击毁后全队加速 3 秒'],['连锁反应','己方机体阵亡时，邻敌受其耐久上限 35% 伤害'],['并联电机','全队攻速 +22%']];
  const bosses=[['熔城巨像','每 5 秒轰击敌军最密集区'],['雪线女王','每 5 秒冻结最远两机 1.4 秒'],['时轮主宰','每 5 秒全军加盾并加速 2 秒']];
  const routes=[['巡航','常规编队'],['拆船坞','敌方有额外装甲，胜得 4 金'],['风暴眼','敌军提速，胜得配件'],['急救港','敌方火力增强，胜修 1 格船体']];
  const terrain=['云港 · 顺风格攻速 +20%','霜环 · 凝霜格开场盾 +110','日冕 · 聚光格开场充能 +2'];
  function sockets(g){
    if(g.mode!=='league')return null;
    const stage=Math.floor((g.round-1)/5);
    const rival=g.foes[g.route].team,enemy=rival[(g.round+g.variant+g.route)%rival.length].p;
    return {stage,enemy,home:(enemy>>3)*8+7-enemy%8}
  }
  const names=['灰钟巡队','钴蓝快线','旧港守夜人','断轨猎团','高塔仪仗队','斜阳列车','铜羽私掠团','蜂巢纵队'];
  const scale=s=>[0,1,1.68,2.86][s], int=Number.isInteger;
  function draw(g,n){g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return Math.floor(g.seed/4294967296*n)}
  function sample(g,arr,n){const a=arr.slice();return Array.from({length:n},()=>a.splice(draw(g,a.length),1)[0])}
  const ids=n=>Array.from({length:n},(_,i)=>i);
  const on=g=>g.team.filter(u=>u.p<32);
  const slot=p=>int(p)&&p>=0&&p<38&&(p>=32||p%8<4);
  const at=(g,p)=>g.team.find(u=>u.p===p);
  const income=g=>5+Math.min(4,Math.floor(g.cash/5))+(g.mods.includes(3)?3:0);
  const limit=g=>g.mode==='cup'?6:15;
  const cost=g=>[0,0,0,5,8,12,16][g.cap];
  const strength=t=>t>=3?2:t>=2?1:0;
  function counts(team){
    const c=Array(8).fill(0);
    for(const id of new Set(team.map(u=>u.id))){c[id>>2]++;c[4+id%4]++}
    return c
  }
  function roll(g){
    const owned=g.team.filter(u=>u.s<3);
    g.shop=ids(4).map(i=>i===0&&owned.length&&draw(g,100)<60?owned[draw(g,owned.length)].id:draw(g,16));
    g.lock=false;
  }
  function rival(g,path){
    const cup=g.mode==='cup',r=g.round;
    const boss=cup?(r===6?g.variant:-1):(r%5===0?(r/5-1+g.variant)%3:-1);
    const n=(cup?[0,2,3,3,4,4,5]:[0,2,3,3,4,4,4,5,5,5,5,6,6,6,7,7])[r];
    const stars=(cup?[0,0,0,1,1,2,2]:[0,0,0,1,1,1,2,1,2,3,3,3,4,5,5,5])[r];
    const band=draw(g,4),rows=sample(g,ids(4),4);
    const team=[];
    for(let i=0;i<n;i++){
      const job=i===0?0:i===1?1:i===2?(r>3&&draw(g,2)?2:3):i===3?0:draw(g,4);
      let id=(i<2&&r>=3?band:draw(g,4))*4+job;
      if(i===0&&boss>=0)id=[8,5,15][boss];
      if(r===1&&i===1)id=1;
      let p=rows[i%4]*8+(i===0?4:job===0?5:job===1?7:6);
      while(team.some(u=>u.p===p))p=(p+8)%32;
      team.push({id,p,s:i<stars?2:1,part:-1,boss:i===0?boss:-1})
    }
    return {path,boss,team,name:boss>=0?bosses[boss][0]:names[draw(g,names.length)],factor:(cup?[0,.78,.85,.93,.95,1,1.04][r]:.76+.034*r)};
  }
  function prepare(g){
    g.phase='prep';g.focus=-1;g.report=null;g.route=0;g.options=[];
    if(!g.lock)roll(g);
    g.lock=false;
    g.foes=[rival(g,0)];
    if(g.mode==='league'&&g.round>1&&g.foes[0].boss<0)g.foes.push(rival(g,1+draw(g,3)))
  }
  function create(mode='cup',seed=1){
    if(!['cup','league'].includes(mode)||!int(seed)||seed<0||seed>4294967295)throw Error('参数错误');
    const g={mode,seed,initial:seed,round:1,cap:3,cash:8,life:mode==='cup'?3:5,wins:0,mods:[],bag:[1],team:[{id:0,s:1,p:11,part:-1}],log:[]};
    g.variant=draw(g,3);prepare(g);g.shop=[1,7,6,[9,13,11,12][draw(g,4)]];return g
  }
  function buy(g,i){
    const id=g.shop[i],u=units[id];if(!u||g.cash<u.cost)return false;
    const pos=[9,17,19,1,25,27,8,16,0,24,2,10,18,26,3,11].find(p=>!at(g,p));
    let p=on(g).length<g.cap?pos:ids(6).map(j=>32+j).find(p=>!at(g,p));
    if(p==null&&g.team.filter(x=>x.id===id&&x.s===1).length<2)return false;
    g.cash-=u.cost;g.shop[i]=-1;g.team.push({id,p,s:1,part:-1});
    for(let s=1;s<=2;s++){
      const a=g.team.filter(x=>x.id===id&&x.s===s).sort((a,b)=>(a.p??40)-(b.p??40));
      if(a.length<3)break;
      a[0].s++;
      for(const b of a.slice(1,3)){
        if(b.part>=0){if(a[0].part<0)a[0].part=b.part;else g.bag.push(b.part)}
        g.team.splice(g.team.indexOf(b),1)
      }
    }
    return true
  }
  const refund=u=>units[u.id].cost*3**(u.s-1)-1;
  function perform(g,action,a,b){
    if(![a,b].every(v=>v==null||int(v)&&v>=0&&v<=100))return false;
    if(g.phase==='report'&&action==='next'){
      if(g.report.end){g.phase='end';return true}
      if(g.report.win||g.round<limit(g)){
        const r=g.round++;
        const plan=g.mode==='cup'?r===2:[2,5,8,10,13].includes(r);
        if(plan||r%2===1){
          g.phase=plan?'plan':'part';
          g.options=sample(g,plan?ids(plans.length).filter(i=>!g.mods.includes(i)):ids(6),3);return true
        }
      }
      prepare(g);return true
    }
    if(['plan','part'].includes(g.phase)&&action==='pick'&&g.options[a]!=null){
      const i=g.options[a];
      if(g.phase==='plan'){g.mods.push(i);if(i===3)g.cash+=3;if(i===4)g.life=Math.min(g.life+2,g.mode==='cup'?3:5)}
      else g.bag.push(i);
      prepare(g);return true
    }
    if(g.phase!=='prep')return false;
    const x=at(g,a),y=at(g,b);
    switch(action){
      case 'buy':return buy(g,a);
      case 'roll':if(g.cash<2)return false;g.cash-=2;roll(g);break;
      case 'lock':g.lock=!g.lock;break;
      case 'level':if(!cost(g)||g.cash<cost(g))return false;g.cash-=cost(g);g.cap++;break;
      case 'move':
        if(!x||!slot(b)||a===b||(!y&&a>=32&&b<32&&on(g).length>=g.cap))return false;
        if(y)y.p=a;x.p=b;break;
      case 'sell':
        if(!x||g.team.length===1)return false;
        g.cash+=refund(x);if(x.part>=0)g.bag.push(x.part);g.team.splice(g.team.indexOf(x),1);break;
      case 'fit':
        if(!x||g.bag[b]==null)return false;
        if(x.part>=0)g.bag.push(x.part);x.part=g.bag.splice(b,1)[0];break;
      case 'strip':if(!x||x.part<0)return false;g.bag.push(x.part);x.part=-1;break;
      case 'route':if(!g.foes[a]||a===g.route)return false;g.route=a;g.focus=-1;break;
      case 'focus':if(!g.foes[g.route].team.some(u=>u.p===a))return false;g.focus=g.focus===a?-1:a;break;
      case 'fight':
        if(!on(g).length)return false;
        g.phase='battle';break;
      default:return false
    }
    return true
  }
  function act(g,action,a,b){
    if(!perform(g,action,a,b))return false;
    g.log.push([action,a??null,b??null]);return true
  }
  const distance=(a,b)=>Math.max(Math.abs(a%8-b%8),Math.abs((a>>3)-(b>>3)));
  const near=p=>ids(32).filter(j=>j!==p&&distance(j,p)===1);
  function roster(g){
    const foe=g.foes[g.route],list=[],pad=sockets(g);
    [on(g),foe.team].forEach((team,side)=>{
      const c=counts(team).map(strength),mod=i=>!side&&g.mods.includes(i);
      for(const u of team){
        const t=units[u.id],job=t.job,boss=u.boss??-1,part=i=>u.part===i;
        const boost=i=>Number(pad?.stage===i&&u.p===(side?pad.enemy:pad.home));
        const k=scale(u.s)*(side?foe.factor:1);
        const max=Math.round(t.hp*k*(boss>=0?1.47:1)*(1+.14*c[0]+.45*part(1)+.22*mod(0)+(side&&foe.path===1?.2:0)));
        const atk=Math.round(t.atk*k*(1+.12*c[2]+.2*part(2)+.38*part(5)+.18*mod(1)+(job===1?.1*c[5]:0)+(side&&foe.path===3?.19:0)));
        const speed=1+.2*boost(0)+.14*c[3]+.4*part(0)+.22*mod(7)+(side&&foe.path===2?.23:0);
        const energy=Math.min(3,2*boost(2)+3*part(3)+2*mod(2)+(job===3?[0,2,3][c[7]]:0));
        list.push({...u,boss,k,side,job,key:list.length,home:u.p,max,hp:max,atk,speed,energy,
          range:t.range+Number(part(2))+(job===1?c[5]:0),armor:job===0?[.12,.32,.47][c[4]]:0,
          drain:.3*part(4)+(job===2?[0,.25,.45][c[6]]:0),shield:Math.round((70*c[1]+65*mod(4)+110*boost(1))*k),
          wait:0,stun:0,haste:0,damage:0,heal:0,taken:0,kills:0,casts:0,mark:!!side&&g.focus===u.p})
      }
    });
    return list
  }

  function battle(g){
    const all=roster(g);
    if(!all.some(x=>!x.side))throw Error('未部署');
    const events=[],frames=[],mod=i=>g.mods.includes(i);
    let tick=0;
    const live=side=>all.filter(x=>x.side===side&&x.hp>0);
    const foes=u=>live(1-u.side),friends=u=>live(u.side);
    const event=(type,u,v=u,value=0)=>events.push({tick,type,from:u.key,to:v.key,p:v.p,start:u.p,value});
    const weakest=team=>team.sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
    const empty=p=>!all.some(x=>x.hp>0&&x.p===p);
    function heal(u,v,n,shield=false){
      if(!v||v.hp<=0||!n)return;
      const val=Math.round(shield?Math.min(n,v.max-v.shield):Math.min(n,v.max-v.hp));
      if(val<=0)return;
      if(shield)v.shield+=val;else v.hp+=val;
      u.heal+=val;event(shield?'shield':'heal',u,v,val)
    }
    function hit(u,v,n,kind='cast'){
      if(!v||v.hp<=0)return;
      const guard=friends(v).find(x=>x.job===0&&v.job!==0&&distance(x.p,v.p)<=1);
      let raw=Math.max(1,Math.round(n*(1-v.armor)*(guard?.76:1)*(v.mark&&mod(5)?1.45:1)*(tick>240?2:1)));
      if(guard&&v.taken===0)event('guard',guard,v,'护卫');
      const damage=Math.min(v.hp+v.shield,raw),absorb=Math.min(damage,v.shield);
      v.shield-=absorb;v.hp-=damage-absorb;u.damage+=damage;v.taken+=damage;
      event(kind,u,v,damage);heal(u,u,damage*u.drain);
      if(v.hp<=0){
        u.kills++;event('down',u,v);
        if(v.mark&&mod(5))for(const f of live(0))f.haste=tick+30;
        if(!v.side&&mod(6))for(const e of foes(v))if(distance(v.p,e.p)<=1)hit(v,e,v.max*.35)
      }
    }
    const stun=(u,v,d)=>{if(v&&v.hp>0){v.stun=tick+d;event('stun',u,v,'停机')}};
    const sorted=u=>foes(u).sort((a,b)=>distance(u.p,a.p)-distance(u.p,b.p)||a.hp-b.hp);
    function target(u){
      const available=sorted(u).filter(x=>distance(u.p,x.p)<=u.range);
      return available.find(x=>x.mark)||available[0]
    }
    function move(u){
      // Search for the closest free firing position, even around an occupied front.
      const queue=[[u.p,null]],seen=new Set([u.p]),enemies=sorted(u);
      for(let i=0;i<queue.length;i++){
        const [p,first]=queue[i];
        if(first!=null&&enemies.some(x=>distance(x.p,p)<=u.range)){u.p=first;u.wait=4;return}
        const cells=near(p).filter(x=>!seen.has(x)&&empty(x));
        cells.sort((a,b)=>Math.abs((a>>3)-(enemies[0].p>>3))-Math.abs((b>>3)-(enemies[0].p>>3)));
        for(const x of cells){seen.add(x);queue.push([x,first??x])}
      }
      u.wait=3
    }
    function skill(u,v){
      const {atk:a,k}=u;
      event('skill',u,u,units[u.id].skill);u.casts++;
      const splash=(center,power,d=0)=>{for(const x of foes(u))if(distance(center.p,x.p)<=1){hit(u,x,a*power);if(d)stun(u,x,d)}};
      switch(u.id){
        case 0:heal(u,u,130*k);splash(u,1.7);break;
        case 1:splash(v,2.1);break;
        case 2:v.armor=Math.max(-.25,v.armor-.25);hit(u,v,a*3);break;
        case 3:for(const x of friends(u)){heal(u,x,48*k);if(x!==u)x.energy=Math.min(3,x.energy+1)}break;
        case 4:for(const x of friends(u))if(distance(u.p,x.p)<=1)heal(u,x,125*k,true);break;
        case 5:hit(u,v,a*2.6);stun(u,v,18);break;
        case 6:hit(u,v,a*2.65);heal(u,u,a*2.65);break;
        case 7:{const f=weakest(friends(u));heal(u,f,205*k);heal(u,f,60*k,true);break}
        case 8:splash(u,1.8,10);break;
        case 9:hit(u,weakest(foes(u)),a*3.9);break;
        case 10:splash(u,2.75);break;
        case 11:for(const x of sorted(u).slice(0,3))hit(u,x,a*1.8);break;
        case 12:hit(u,v,a*2.4);heal(u,u,105*k,true);break;
        case 13:for(let i=0;i<3;i++)hit(u,target(u),a*1.15);break;
        case 14:hit(u,v,a*2.4);v.energy=0;break;
        case 15:for(const x of friends(u).sort((a,b)=>a.hp/a.max-b.hp/b.max).slice(0,2))heal(u,x,130*k);
          for(const x of friends(u))x.haste=tick+20;break
      }
    }
    function ultimate(u){
      event('skill',u,u,['陨铁','寒潮','时停轮'][u.boss]);
      const team=sorted(u);
      if(u.boss===0){
        const density=v=>team.filter(x=>distance(x.p,v.p)<=1).length;
        const center=team.sort((a,b)=>density(b)-density(a))[0];
        for(const x of team)if(distance(center.p,x.p)<=1)hit(u,x,u.atk*1.9)
      }else if(u.boss===1){for(const x of team.slice(-2))stun(u,x,14)}
      else for(const x of friends(u)){heal(u,x,60*u.k,true);x.haste=tick+20}
    }
    const snap=()=>frames.push(all.map(({p,hp,shield,energy,stun})=>({p,hp,shield,energy,frozen:stun>tick})));
    snap();
    for(tick=1;tick<=360;tick++){
      for(let i=0;i<all.length;i++){
        const u=all[(tick+i+g.round)%all.length];
        if(!u.hp||!foes(u).length)continue;
        if(u.job===2&&tick===1){
          const v=foes(u).sort((a,b)=>(u.side?1:-1)*(a.p%8-b.p%8)||a.hp-b.hp)[0];
          const landing=near(v.p).filter(empty).sort((a,b)=>(u.side?1:-1)*(a%8-b%8))[0];
          if(landing!=null){event('skill',u,u,'跃袭');u.p=landing;u.wait=4;continue}
        }
        if(u.boss>=0&&tick%50===0)ultimate(u);
        if(u.stun>tick||--u.wait>0)continue;
        const v=target(u);if(!v){if(foes(u).length)move(u);continue}
        u.wait=Math.max(3,Math.round(units[u.id].cd/(u.speed+(u.haste>tick?.55:0))));
        if(++u.energy>=4){u.energy=0;skill(u,v)}
        else hit(u,v,u.atk,'hit')
      }
      snap();if(!live(0).length||!live(1).length)break
    }
    const remaining=[live(0).length,live(1).length];
    return {all,events,frames,remaining,win:remaining[0]>0&&!remaining[1],ticks:frames.length-1}
  }
  function finish(g){
    if(g.phase!=='battle')return false;
    const {all,win,ticks,remaining,events}=battle(g),path=g.foes[g.route].path;
    const bonus=win&&path===2?draw(g,6):-1;
    const gain=income(g)+(win?1:0)+(win&&path===1?4:0);
    if(win){g.wins++;if(path===3)g.life=Math.min(5,g.life+1);if(bonus>=0)g.bag.push(bonus)}
    else g.life--;
    const end=g.life===0||win&&g.round===limit(g);
    g.cash+=gain;
    const fallen=events.filter(e=>e.type==='down');
    g.report={all,win,ticks,remaining,gain,bonus,end,fallen};
    g.phase='report';g.log.push(['finish',null,null]);return true
  }
  // Replay validated commands from the initial seed. Never trust saved unit or reward fields.
  function save(g){return JSON.stringify([1,g.mode,g.initial,g.log])}
  function restore(str){
    try{
      if(typeof str!=='string'||str.length>250000)return null;
      const data=JSON.parse(str);
      if(!Array.isArray(data)||data.length!==4||data[0]!==1||!Array.isArray(data[3])||data[3].length>10000)return null;
      const g=create(data[1],data[2]);
      for(const row of data[3]){
        if(!Array.isArray(row)||row.length!==3||typeof row[0]!=='string')return null;
        if(row[0]==='finish'?!finish(g):!act(g,...row))return null
      }
      return g
    }catch{return null}
  }
  return {terrain,sockets,units,traits,perks,parts,plans,bosses,routes,scale,counts,on,at,income,cost,refund,limit,create,act,battle,finish,save,restore,roster,distance}
})();
if(typeof module!=='undefined')module.exports=Brass;
