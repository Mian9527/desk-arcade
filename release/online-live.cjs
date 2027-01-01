'use strict';
const {choice,seat,winner}=require('./online-utils.cjs');
const {seed}=require('./online-card-utils.cjs');
const games={};
const move=k=>({x:Number(!!(k&2))-Number(!!(k&1)),y:Number(!!(k&8))-Number(!!(k&4))});
const finish=i=>({winner:i,finish:winner(i)});
function live(id,canvas,art,help,options,setup,extra={}){
  games[id]={kind:'live',max:2,realtime:true,help,canvas,options,scripts:['engine.js',art+'.js','/online-live.js'],...extra,
    create(opts,count){
      const e=require('./public/'+id+'/engine.js'),match=setup(e,opts,count);
      let countdown=120,prev=Array(count).fill(0),elapsed=0;
      return {
        tick(keys){
          if(countdown>0){countdown--;return false}
          const done=match.step(keys,keys.map((k,i)=>k&~prev[i]),prev);
          elapsed++;prev=keys;
          return done;
        },
        frame(){
          const f=match.frame();
          if(countdown>0)f.status='准备 · '+Math.ceil(countdown/60)+'　'+f.status;
          return {turn:-1,...f,board:{kind:id,elapsed,s:match.state()}};
        }
      };
    }};
}
live('tennis',[1000,740],'court','方向键或 WASD 移动，按 J 平击、K 放短、L 挑高。按住击球可自动追球，左右控制落点。1 号在下方，2 号在上方。',{
  mode:choice('赛制',['duo','抢七决胜'],['set','短盘对决']),court:choice('场地',[0,'柳岸草场'],[1,'陶山红土'],[2,'海湾硬地'])
},(e,{mode,court})=>{
  const s=e.create(mode,court,1,seed());
  return {
    state(){const {seed,serveAt,...state}=s;return {...state,events:s.events.splice(0)}},
    step(keys){
      const controls=keys.map(k=>{
        const v=move(k);
        return {...v,aim:v.x,hit:k&16?'drive':k&32?'drop':k&64?'lob':null};
      });
      e.step(s,controls);e.step(s,controls);return s.phase==='end';
    },
    frame:()=>({status:e.situation(s)+(s.phase==='serve'?' · '+seat(s.server)+'发球':''),
      details:['下方','上方'].map((t,i)=>t+' · '+s.games[i]+' 局'),scores:e.label(s),
      ...(s.phase==='end'&&finish(s.winner))})
  };
});
live('volley',[1080,562],'court','1 号控制左队，2 号控制右队。方向键或 WASD 跑位，J 传球或轻发，K 进攻或强发，L 切换队员。先得 5 分获胜。',{},e=>{
  const s=e.start('duo',null,seed());
  return {
    state(){const {seed,serveDelay,...state}=s;return {...state,events:s.events.splice(0)}},
    step(keys,pressed){
      const controls=keys.map((k,i)=>({...move(k),pass:!!(k&16),attack:!!(k&32),swap:!!(pressed[i]&64)}));
      e.tick(s,controls);controls.forEach(c=>c.swap=false);e.tick(s,controls);
      return s.phase==='end';
    },
    frame:()=>({status:s.phase==='serve'?seat(s.server)+'发球':'先到 5 分 · 最长回合 '+s.longest+' 次',
      details:['浪花队 · 左','蓝鲸队 · 右'],scores:s.score,...(s.phase==='end'&&finish(s.winner))})
  };
});
live('lantern',[1120,630],'paint','两人并肩收灯。方向键或 WASD 移动，J 舞狮、K 腾跃、L 击鼓、I 抛球。靠近倒地的同伴击鼓可救援。',{},e=>{
  const s=e.create('short',2,seed());
  return {
    state(){const {seed,save,...state}=s;return state},
    step(keys){
      e.step(s,keys.map(k=>({...move(k),attack:!!(k&16),leap:!!(k&32),drum:!!(k&64),ball:!!(k&128)})));
      return ['won','lost'].includes(s.phase);
    },
    frame:()=>({status:`第 ${s.wave+1} 波 · ${s.lamps} 盏 · 合作得分 ${s.score}`,scores:s.players.map(p=>p.hp),
      details:['一号狮 · 体力','二号狮 · 体力'],finish:({won:'合作通关！',lost:'本次巡游结束'})[s.phase]})
  };
},{cooperative:true});
live('boxing',[1100,530],'ring','双方各 100 体力。左右移动，J 刺拳、K 摆拳、L 闪避、I 防守。击倒对手或在计时结束时取得更多点数。',{},e=>{
  const s=e.bout(0,false,e.fresh(),seed());
  s.pair=true;s.fighters[1].max=s.fighters[1].hp=100;
  return {
    state(){const {ai,seed,...state}=s;return state},
    step(keys){
      const [a,b]=keys.map(k=>({dir:move(k).x,guard:!!(k&128),move:k&16?'jab':k&32?'hook':k&64?'slip':null}));
      e.step(s,a,b);
      return s.phase==='end';
    },
    frame:()=>({status:`剩余 ${Math.ceil(s.time/60)} 秒 · 体力`,scores:s.fighters.map(p=>p.hp),
      details:s.fighters.map((p,i)=>(i?'右方':'左方')+` · 能量 ${Math.floor(p.energy)} · ${p.points} 分`),
      ...(s.phase==='end'&&finish(s.winner===2?-1:s.winner))})
  };
});
live('hoops',[1100,768],'court','每人控制一队。方向键或 WASD 跑位，按住 J 在绿区松手投篮，防守时 J 起跳。K 传球或换人，L 挡拆或抢断，I 加速。换权后先出弧线。',{
  target:choice('赛制',[7,'5 比 5 抢七'],[11,'十一分赛'])
},(e,{target})=>{
  const s=e.create({seed:seed()});
  s.duo=true;s.away=2;s.target=target;
  if(target===11)s.score=[0,0];
  for(let i=0;i<2;i++)for(const k of ['shot','speed','height'])s.players[i+2][k]=s.players[i][k];
  return {
    state(){
      const {seed,...state}=s;
      if(s.ball){const {good,...ball}=s.ball;state.ball=ball}
      state.announce=s.announce.replaceAll('我方','青队').replaceAll('对方','橙队').replaceAll('对手','橙队');
      return state;
    },
    step(keys,pressed,prev){
      keys.forEach((k,i)=>{
        if(pressed[i]&16)e.command(s,'shot',i);
        if(prev[i]&16&&!(k&16))e.command(s,'up',i);
        if(pressed[i]&32)e.command(s,'pass',i);
        if(pressed[i]&64)e.command(s,'pick',i);
        if(pressed[i]&128)e.command(s,'dash',i);
      });
      e.step(s,move(keys[0]),move(keys[1]));return s.winner>=0;
    },
    frame:()=>({status:`${seat(s.turn)}进攻 · ${Math.ceil(s.clock)} 秒 · 先到 ${s.target} 分`,
      scores:s.score,details:['青队','橙队'],...(s.winner>=0&&finish(s.winner))})
  };
});
live('rally',[920,720],'paint','同一条赛道同时发车，自动给油。左右转向，↓ 刹车，J 漂移、K 喷射。追车镜头跟随自己的赛车，一圈先冲线者胜。',{
  track:choice('赛道',[0,'蓝湾公路'],[1,'暮松山口'],[2,'雨港折返'],[3,'白夜冰湖'])
},(e,{track},count)=>{
  const s=e.race(track),t=e.tracks[track];
  s.online=true;
  s.cars=Array.from({length:count},(_,i)=>({...structuredClone(s.cars[0]),i,off:[-12,12,-36,36][i]}));
  return {
    state:()=>s,
    step(keys){
      e.step(s,keys.map(k=>({steer:move(k).x,gas:!(k&8),brake:!!(k&8),drift:!!(k&16),boost:!!(k&32)})));
      return s.done;
    },
    frame:()=>({status:`${t.name} · ${(s.tick/60).toFixed(1)} 秒`,scores:s.cars.map(c=>c.time?'冲线':Math.floor(c.s/t.L*100)+'%'),
      details:s.cars.map(c=>Math.round(Math.abs(c.v)*1.2)+' km/h · 能量 '+Math.floor(c.charge)),
      ...(s.done&&finish(e.positions(s)[0].i))})
  };
},{max:4,seats:(_,n)=>Math.max(n,2)});
live('baseball',[1000,660],'field','攻守轮换。投手用方向键调九宫格，J 直球、K 滑球、L 变速，I 切换坏球位置。打者在游标进入绿区时按 J 稳打或 K 强挥，坏球可不挥棒。额外进垒时 J 跑、K 留。',{
  innings:choice('赛程',[1,'决胜一局'],[3,'后三局'],[9,'完整九局'])
},(e,{innings})=>{
  const s=e.fresh('nine',seed());
  s.duo=true;s.round=10-innings;
  s.lines=[Array(s.round).fill(0),Array(s.round).fill(0)];
  let pitch=null,age=0,loc=4,delta=null,power=false,wait=0,last='';
  const events={ball:'坏球',walk:'保送',called:'好球',miss:'挥空',strikeout:'三振',single:'一垒打',double:'二垒打',
    triple:'三垒打',homer:'本垒打',dp:'双杀',sac:'牺牲飞球',fly:'高飞出局',ground:'滚地出局',foul:'界外',safe:'安全',hold:'留垒',tag:'触杀'};
  return {
    state(){
      const {side,stage,risk,bases,club}=s;
      let flight;
      if(pitch){
        const {seed,...p}=pitch;
        flight={p,age,delta};
      }
      return {side,stage,risk,bases,club,flight,power};
    },
    step(keys,pressed){
      if(wait>0){wait--;return}
      const batting=pressed[s.side],throwing=pressed[1-s.side];
      if(s.stage==='run'){
        if(batting&48)last=events[e.run(s,!!(batting&16))];
      }else if(!pitch){
        const {x,y}=move(throwing);
        if(throwing&128)loc=loc===9?10:loc===10?4:9;
        else if(x||y)loc=loc>8?4:Math.max(0,Math.min(2,loc%3+x))+3*Math.max(0,Math.min(2,Math.floor(loc/3)+y));
        if(throwing&112){
          pitch=e.pitch(s,throwing&16?0:throwing&32?1:2,loc);
          age=0;delta=null;power=false;last='';
        }
      }else{
        age+=1000/60;
        if(delta==null&&(batting&48)){delta=age-500-pitch.duration;power=!!(batting&32)}
        if(age>500+pitch.duration+230){
          last=events[e.resolve(s,pitch,delta,power)];pitch=null;wait=38;
        }
      }
      if(s.round>12)s.stage='done';
      return s.stage==='done';
    },
    frame(){
      return {status:`第 ${s.round} 局${s.side?'下':'上'} · ${s.balls} 坏 ${s.strikes} 好 ${s.outs} 出局 · ${last}`,
        details:[0,1].map(i=>s.side===i?'打击 · '+s.hits[i]+' 安打':'投手 · '+s.pitches[s.side]+' 球'),scores:s.score,
        view:i=>({aim:i!==s.side?loc:null}),
        ...(s.stage==='done'&&finish(s.score[0]===s.score[1]?-1:Number(s.score[1]>s.score[0])))};
    }
  };
});
module.exports=games;
