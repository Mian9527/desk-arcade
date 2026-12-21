'use strict';
const {randomInt}=require('node:crypto');
const {button,choice,seat}=require('./online-utils.cjs');
const {seed,result}=require('./online-card-utils.cjs');
const games={};
games.bazaar={
  kind:'strategy',max:3,scripts:['engine.js','/online-strategy.js'],
  help:'三家轮流选丝盘和工坊，再决定织锦或留料。相邻同色或同纹、三色三纹巧配、订单和节庆都能加分。六轮后按总分排名，空位由电脑补齐。',
  create(){
    const e=require('./public/bazaar/engine.js'),s=e.create(seed());
    let last='';
    function use(a){
      if(!Array.isArray(a)||a.length!==5||!a.every(Number.isInteger))throw Error('请检查织造方案');
      const i=e.actor(s),q=e.play(s,a);
      last=seat(i)+' · '+(a[3]<0?'留料':'织出 '+e.face(a[3]))+' · +'+q.score+' 分';
    }
    return {frame(){
      const done=s.phase==='over',turn=done?0:e.actor(s),scores=s.players.map(p=>p.total);
      const {rng,seed,history,log,...state}=s;
      const suggested=!done&&e.suggest(s);
      return {turn,scores,details:s.players.map(p=>'丝 '+p.silk.join('/')+' · '+p.votes+' 票'),
        status:`第 ${s.round+1}/6 轮 · ${e.festivals[e.event(s)]?.join(' · ')||'行会结算'}`,table:last,
        board:{kind:'bazaar',state,suggested},answer:use,actions:[button('采用推荐方案',()=>use(suggested))],
        ...(done&&result(scores,e.winners(s)))};
    }};
  }
};
games.sail={
  kind:'coop',max:2,cooperative:true,canvas:[1920,1280],scripts:['engine.js','chart.js','/online-strategy.js'],
  options:{map:choice('海图',...['风铃湾','双塔海峡','鸥心礁','刀锋浅滩','鲸落环岛','逐日水道','沉星暗道','熔金王座'].map((s,i)=>[i,s]))},
  help:'两人各掌一舰。各自选择转向、帆速与战术，双方确认后同时行动。航迹终点以侧舷开火，集火伤害更高。长风必须存活。突围让长风进金圈，占领需独占三轮。',
  create({map}){
    const e=require('./public/sail/engine.js'),s=e.create(true,randomInt(100000),undefined,map);
    let orders=[null,null];
    function commit(data,i){
      if(!Array.isArray(data)||data.length!==3||!e.legal(s,s.b.ships[i],data))throw Error('舰令无效，请检查转向与冷却');
      orders[i]=data.slice();
      if(orders.every((a,k)=>a||!s.b.ships[k].hp)){
        e.command(s,orders.map(a=>a||[0,0,0]));orders=[null,null];
      }
    }
    return {frame(){
      const b=s.b;
      return {turn:-1,status:`${b.name} · ${e.types[b.type]} · ${b.turn}/${b.limit} 轮`,
        details:b.ships.slice(0,2).map((p,i)=>p.name+(orders[i]?' · 已下令':'')),
        scores:b.ships.slice(0,2).map(p=>p.hp+'/'+p.max),
        board:{kind:'sail',state:{b,mods:s.mods},orders},answer:commit,
        finish:s.phase==='won'?'合作胜利！':s.phase==='lost'?'任务失败':undefined};
    }};
  }
};
module.exports=games;
