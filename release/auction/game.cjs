'use strict';
const {randomInt}=require('node:crypto');
const START=3000, ROUNDS=5, BONUS=100;
const TYPES=['古玩','电器','潮牌','珍玩'];
const GOODS=[
  ['搪瓷壶',110],['青花瓷',390],['鎏金龙',720],['翡翠白菜',1100],
  ['显像管电视',160],['双卡录音机',290],['胶片相机',560],['黄铜留声机',880],
  ['旧皮靴',90],['签名球鞋',420],['蓝盘金表',1040],['祖母绿手袋',670],
  ['发条机器人',190],['限量车模',350],['招财猫',590],['极光蓝钻',1260],
];
const STATES=[['有损',0.48],['旧款',0.8],['完好',1],['典藏',1.34]];
const PACKS=[[0,2,3,7],[1,5,8,0],[4,6,2,1],[2,8,7,6]];
// The season and the category mix are public. The server samples items only from
// the displayed interval. Inspection is private and never rerolls a crate.
const WAREHOUSES=[
  ['老街典当行',0,'古玩',35],['电台库房',1,'电器',35],['潮流买手店',2,'潮牌',35],
  ['玩具博物馆',3,'珍玩',35],['雨夜货场',-1,'有损',80],['收藏家阁楼',-2,'典藏',40],
  ['免税仓库',-3,'全场',15],['世纪拍卖行',-2,'典藏',60],
];
function ten(n){return Math.round(n/10)*10;}
function random(){return randomInt(0x1000000)/0x1000000;}
function pick(rng,arr){return arr[Math.floor(rng()*arr.length)];}
function shuffle(rng,items){
  const a=[...items];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
const sum=(a,fn)=>a.reduce((s,x,i)=>s+fn(x,i),0);
function plan(rng){
  const cities=shuffle(rng,[0,1,2,3]);
  return [cities.pop(), ...shuffle(rng,[cities.pop(),cities.pop(),pick(rng,[4,5,6])]),7];
}
function makeLot(rng,idx,round){
  const [title,hot,label,extra]=WAREHOUSES[idx];
  const cats=shuffle(rng,[0,1,2,3]);
  if(hot>=0&&cats[3]===hot)[cats[0],cats[3]]=[cats[3],cats[0]];
  const allBoxes=shuffle(rng,[0,1,2,3,4,5,6,7,8]);
  const tiers=shuffle(rng,round===5?[1,2,2]:round===1?[0,1,1]:[0,1,2]);
  const crates=cats.slice(0,3).map((cat,i)=>{
    const box=pick(rng,allBoxes.filter(x=>PACKS[cat].includes(x)));
    allBoxes.splice(allBoxes.indexOf(box),1);
    const tier=tiers[i],goods=[0,1,2,3].map(j=>cat*4+j).sort((a,b)=>GOODS[a][1]-GOODS[b][1]);
    const pool=[];
    for(const id of goods.slice(tier,tier+2)){
      for(let s=0;s<STATES.length;s++){
        const premium=hot===cat||hot===-3||(hot===-1&&s===0)||(hot===-2&&s===3);
        const price=ten(GOODS[id][1]*STATES[s][1]*(premium?1+extra/100:1));
        const [name]=GOODS[id];
        for(let n=0;n<[2,3,4,1][s];n++)pool.push({id,name,condition:STATES[s][0],premium,price});
      }
    }
    const prices=pool.map(g=>g.price),avg=ten(sum(pool,g=>g.price)/pool.length);
    return {info:{box,type:TYPES[cat],grade:['杂货','精选','珍藏'][tier],low:Math.min(...prices),high:Math.max(...prices),avg},
      possible:goods.slice(tier,tier+2),item:pick(rng,pool)};
  });
  const total=sum(crates,c=>c.item.price);
  const avg=sum(crates,c=>c.info.avg);
  const reserve=ten(avg*(.36+rng()*.16));
  const odds=pick(rng,[45,55,65,70]);
  return {title,market:label+'收购价 +'+extra+'%',crates,total,reserve,odds,
    high:ten(total*1.38),low:ten(total*.58)};
}
function extraFor(lot,p,open){
  if(!p?.order)return 0;
  const o=p.order;
  if(!open&&!p.look.includes(o.box))return 0;
  return lot.crates[o.box].item.id===o.id?o.bonus:0;
}
function estimate(lot,p){
  // Only a confirmed order counts towards the estimate. An unopened box
  // never affects its owner's appraisal through its hidden identity.
  return sum(lot.crates,(c,i)=>p.look.includes(i)?c.item.price:c.info.avg)+extraFor(lot,p,false);
}
const AI=[
  ['柴老板',1,.78,.9],['猫头鹰叔',2,.7,.82],['阿狐',4,.86,1.02],['熊掌柜',5,.74,.96],
  ['白手套',6,.8,.89],['鳄总',7,.89,1.04],['熊师傅',8,.68,.87],['小兔快跑',3,.77,.94],
];
class Match{
  constructor(members,solo=false,rng=random){
    if(!members.length||members.length>4)throw Error('人数不合适');
    this.rng=rng;this.solo=solo;this.sites=plan(rng);this.history=[];this.round=0;
    this.players=members.map(a=>({name:a.name,portrait:a.portrait,face:a.face,bot:false}));
    for(const [name,face,open,limit] of shuffle(rng,AI).sort((a,b)=>Number(members.some(p=>p.face===a[1]))-Number(members.some(p=>p.face===b[1])))){
      if(this.players.length===4)break;
      if(!members.some(p=>p.name===name))this.players.push({bot:true,name,face,open,limit});
    }
    this.players.forEach((p,i)=>Object.assign(p,{i,cash:START,lenses:2,won:0,guessed:0,quit:false}));
    this.begin();
  }
  begin(){
    this.round++;this.lot=makeLot(this.rng,this.sites[this.round-1],this.round);
    this.leaders=[];this.winner=null;this.result=null;
    this.ties=shuffle(this.rng,[0,1,2,3]);
    // Every bidder gets a different lead, sampled from six *possible* goods,
    // never from the actual contents. Each is equally likely to be fulfilled.
    const orders=shuffle(this.rng,this.lot.crates.flatMap((c,box)=>c.possible.map(id=>({box,id,name:GOODS[id][0],bonus:this.round===5?460:280}))));
    for(const p of this.players)p.order=orders[p.i];
    for(const p of this.players){
      Object.assign(p,{look:[],bid:null,raise:null,guess:null,ready:false,delta:0});
      if(p.quit){p.bid=0;continue;}
      if(!p.bot)continue;
      // Bots know only values they actually inspected, exactly like a player.
      const priority=[0,1,2].map(i=>{
        const c=this.lot.crates[i].info;
        return [i,(c.high-c.low+(i===p.order.box?p.order.bonus:0))*(.32+this.rng())];
      }).sort((a,b)=>b[1]-a[1]);
      p.look.push(priority[0][0]);
      if(p.lenses>0&&(this.rng()<.22||p.lenses>ROUNDS-this.round)){p.lenses--;p.look.push(priority[1][0]);}
      const expected=estimate(this.lot,p)*(this.round===1?.90:.97);
      p.ceiling=Math.min(p.cash,ten(expected*(p.limit+this.rng()*.18-.13)));
      p.bid=Math.min(p.ceiling,ten(expected*(p.open+this.rng()*.22-.17)));
      if(p.bid<this.lot.reserve||this.rng()<.08)p.bid=0;
    }
    this.stage('bid',26);
  }
  stage(phase,seconds){
    this.phase=phase;
    this.until=this.solo||phase==='end'?0:Date.now()+seconds*1000;
  }
  validateBid(n,min,max){
    if(!Number.isSafeInteger(n)||n%10||n<min||n>max)throw Error('请按 10 的倍数在可用范围内出价');
  }
  act(i,action,value){
    const p=this.players[i];
    if(!p||p.bot||p.quit)throw Error('不在本局中');
    if(this.phase==='bid'&&p.bid===null){
      if(action==='inspect'){
        if(!Number.isInteger(value)||value<0||value>2||p.look.includes(value))throw Error('请选择未验的货箱');
        if(p.look.length){
          if(p.look.length>1||p.lenses<1)throw Error('本仓验货机会已用完');
          p.lenses--;
        }
        p.look.push(value);return;
      }
      if(action!=='bid')throw Error('请先投标');
      if(value!==0)this.validateBid(value,this.lot.reserve,p.cash);
      p.bid=value;
    }else if(this.phase==='duel'&&this.leaders.includes(i)&&p.raise===null&&action==='raise'){
      if(value!==0)this.validateBid(value,this.players[this.leaders[0]].bid+10,p.cash);
      p.raise=value||p.bid;
    }else if(this.phase==='duel'&&!this.leaders.includes(i)&&p.guess===null&&action==='guess'){
      if(!Number.isInteger(value)||value<0||value>2)throw Error('请选一个货箱');
      p.guess=value;
    }else if(this.phase==='sale'&&i===this.winner&&!this.result&&action==='sell'){
      if(!['safe','risk'].includes(value))throw Error('请选择出售方式');
      this.sell(value==='risk');
    }else if(this.phase==='settle'&&!p.ready&&action==='next'){
      p.ready=true;
    }else throw Error('本阶段已结束或你已提交');
    this.advance();
  }
  advance(auto=false){
    const people=this.players.filter(p=>!p.bot&&!p.quit);
    if(this.phase==='bid'&&(auto||people.every(p=>p.bid!==null))){
      for(const p of this.players)if(p.bid===null)p.bid=0;
      this.leaders=this.ties.filter(i=>this.players[i].bid>0).sort((a,b)=>this.players[b].bid-this.players[a].bid).slice(0,2);
      const top=this.players[this.leaders[0]]?.bid||0;
      for(const p of this.players){
        if(this.leaders.includes(p.i)){
          if(this.leaders.length===1||p.cash<=top||p.quit){p.raise=p.bid;continue;}
          if(!p.bot)continue;
          const isFirst=p.i===this.leaders[0];
          p.raise=p.ceiling<=top||(isFirst&&this.rng()<.54)?p.bid:
            Math.min(p.ceiling,top+ten(10+(p.ceiling-top)*this.rng()*.8));
        }else if(p.bot){
          p.guess=[0,1,2].map(j=>[j,p.look.includes(j)?this.lot.crates[j].item.price:this.lot.crates[j].info.avg])
            .sort((a,b)=>b[1]-a[1])[0][0];
        }
      }
      this.stage('duel',13);auto=false;
    }
    if(this.phase==='duel'&&(auto||people.every(p=>this.leaders.includes(p.i)?p.raise!==null:p.guess!==null))){
      for(const p of this.players)if(p.raise===null)p.raise=p.bid;
      this.winner=[...this.leaders].sort((a,b)=>this.players[b].raise-this.players[a].raise)[0]??null;
      const prize=Math.max(...this.lot.crates.map(c=>c.item.price));
      for(const p of this.players){
        if(!p.quit&&p.guess!==null&&this.lot.crates[p.guess].item.price===prize){
          p.cash+=BONUS;p.delta=BONUS;p.guessed++;
        }
      }
      this.stage('sale',14);auto=false;
    }
    if(this.phase==='sale'){
      const w=this.players[this.winner];
      if(!w||w.bot||w.quit||auto)this.sell(!!w?.bot&&(this.lot.odds>=65||this.lot.odds>=55&&this.rng()<.45));
    }
    if(this.phase==='settle'&&(auto&&this.until<=Date.now()||people.every(p=>p.ready))){
      if(this.round===ROUNDS){this.stage('end',0);return;}
      this.begin();
    }
  }
  sell(risk){
    const w=this.players[this.winner],lot=this.lot;
    const hit=risk&&this.rng()*100<lot.odds;
    const bonus=extraFor(lot,w,true);
    const sold=!w?0:(risk?hit?lot.high:lot.low:lot.total)+bonus;
    if(w){w.won++;w.delta=sold-w.raise;w.cash+=w.delta;}
    this.result={title:lot.title,who:this.winner,bid:w?.raise||0,total:lot.total,sold,risk,hit,bonus,order:bonus?w.order.name:null,
      delta:this.players.map(p=>p.delta),goods:lot.crates.map(c=>c.item.id)};
    this.history.push(this.result);
    this.stage('settle',9);
  }
  quit(i){
    const p=this.players[i];if(!p||p.quit||p.bot||this.phase==='end')return;
    p.quit=true;
    if(this.phase==='bid')p.bid=0;
    this.advance();
  }
  ranked(){
    return this.players.filter(p=>!p.quit).sort((a,b)=>b.cash-a.cash).map((p,i,all)=>({i:p.i,place:all.findIndex(k=>k.cash===p.cash)+1}));
  }
  view(i){
    const self=this.players[i],lot=this.lot;
    const o=self.order;
    const revealed=['sale','settle','end'].includes(this.phase);
    const players=this.players.map(p=>{
      const info={i:p.i,name:p.name,portrait:p.portrait,face:p.face,bot:p.bot,quit:p.quit,cash:p.cash,won:p.won,guessed:p.guessed};
      if(this.phase!=='bid'||p===self)info.bid=p.bid;
      if(revealed||p===self){info.raise=p.raise;info.guess=p.guess;}
      if(revealed)info.delta=p.delta;
      info.done=this.phase==='bid'?p.bid!==null:this.phase==='duel'?
        (this.leaders.includes(p.i)?p.raise!==null:p.guess!==null):this.phase==='sale'?p.i!==this.winner:p.ready;
      return info;
    });
    const crates=lot.crates.map((c,j)=>({
      ...c.info,...(revealed||self.look.includes(j)?{item:c.item}:{})}));
    const bonus=revealed?extraFor(lot,this.players[this.winner],true):0;
    const order={...o,hit:revealed||self.look.includes(o.box)?!!extraFor(lot,self,true):null};
    return {order,phase:this.phase,round:this.round,rounds:ROUNDS,start:START,bonus:BONUS,until:this.until,solo:this.solo,
      you:i,players,lenses:self.lenses,look:self.look,leaders:this.leaders,winner:this.winner,
      title:lot.title,market:lot.market,reserve:lot.reserve,odds:lot.odds,crates,
      estimate:revealed?lot.total:estimate(lot,self),...(revealed?{total:lot.total,high:lot.high+bonus,low:lot.low+bonus,safe:lot.total+bonus,extra:bonus}:{}),
      result:this.result,history:this.history,ranked:this.ranked()};
  }
}
module.exports={Match,START,ROUNDS,GOODS,makeLot,estimate};
