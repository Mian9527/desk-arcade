'use strict';
const C=require('./public/captain/engine.js');
const V=require('./public/captain/voyage.js');
const {inflateSync}=require('node:zlib');
const {isDeepStrictEqual}=require('node:util');

// Only the sealed, administrator-only archive can combine these private tracks.
// Every seat contributes its spawn and its own most recent accepted command.
function restore(journal,id){
  const film=journal.replay({id});
  if(film?.game!=='captain')throw Error('对局未归档或不存在');
  const n=film.seats.length,frames=[],pos=[],orders=new Map(),presence=[];
  let count=0,reason='',winner;
  for(const seat of film.seats){
    let part=0,more=true,last=-1;
    while(more){
      const page=journal.replay({id,seat,part});
      if(!page?.blocks.length)throw Error('回放分段缺失');
      more=page.more;
      for(const block of page.blocks){
        if(block.part!==part++)throw Error('回放分段乱序');
        for(const [ms,m] of JSON.parse(inflateSync(Buffer.from(block.data,'base64')).toString())){
          const g=m.game;
          if(!g||m.type!=='room')continue;
          if(g.rules!==V.rules)throw Error('不支持的迷雾舰长规则版本');
          if(m.me!==seat||m.count!==n||g.step<last||last===-1&&g.step!==0)throw Error('座位或步骤不完整');
          if(last===-1)pos[seat]=g.sea.pos[seat];
          last=g.step;
          count=Math.max(count,last);
          if(g.order&&g.order.seat!==seat)throw Error('指令座位不一致');
          if(g.order?.seq===last){
            if(orders.has(last)&&!isDeepStrictEqual(orders.get(last),g.order))throw Error('指令冲突');
            orders.set(last,g.order);
          }
          if(g.phase==='end'){
            if(reason&&reason!==g.finish)throw Error('结算不一致');
            reason=g.finish;
          }
          frames.push({ms,seat,g,users:m.users});
        }
      }
    }
  }
  const size=frames[0]?.g.sea.size;
  if(n<2||n>4||!V.validSize(n,size)||pos.length!==n||new Set(pos).size!==n||pos.some(p=>!Number.isInteger(p)||p<0||p>=size**2))
    throw Error('开局座位不完整');
  const s={size,pos,hp:pos.map(()=>4),orders:pos.map(()=>null),round:1,log:[],finish:''};
  const states=[structuredClone(s)];
  for(let seq=1;seq<=count;seq++){
    const order=orders.get(seq);
    if(!order)throw Error('缺少第 '+seq+' 步');
    C.submit(s,order.seat,order.input);
    states.push(structuredClone(s));
  }
  const online=pos.map(()=>true);
  let delivery=0;
  for(const {ms,seat,g,users} of frames.sort((a,b)=>a.g.delivery-b.g.delivery)){
    if(g.delivery!==++delivery)throw Error('座位回放断步');
    const state=states[g.step],expected=C.view(state,seat);
    // Older archives included public torpedoes. Check those against the original orders.
    if(!isDeepStrictEqual(expected,g.sea)){
      expected.log.forEach((row,k)=>row.forEach((e,i)=>{
        if(state.log[k][i].hit)row[i]=state.log[k][i];
      }));
      if(!isDeepStrictEqual(expected,g.sea))throw Error('第 '+g.step+' 步座位视角不一致');
    }
    for(const u of users)if(online[u.seat]!==u.online){
      online[u.seat]=u.online;
      presence.push({ms,step:g.step,seat:u.seat,online:u.online});
    }
  }
  if(film.complete&&(!reason||s.finish&&s.finish!==reason))throw Error('结算缺失或不一致');
  const exit=/^(\d+) 号位已离开/.exec(reason);
  if(exit&&online[Number(exit[1])-1]===false)reason=exit[1]+' 号位重连超时，本局结束';
  if(s.finish.endsWith('获胜'))winner=s.hp.indexOf(Math.max(...s.hp));
  else if(!s.finish&&n===2&&reason)winner=1-(Number(reason[0])-1);
  return {id,rules:V.rules,mode:'online',seats:pos.map(()=>'human'),size,states,presence,
    steps:Array.from({length:count},(_,i)=>orders.get(i+1)),scores:s.hp,winner,
    complete:film.complete&&!!s.finish,reason:reason||'中断，最后可还原至第 '+count+' 步'};
}
module.exports={
  restore,
  max:4,kind:'captain',seats:(_,n)=>n,scripts:['engine.js','game.js'],
  help:'2～4 人混战。秘密选航向，再用声呐或鱼雷。最后幸存或 16 轮后耐久最高者胜。',
  create(_,n){
    const s=C.start(n),orders=[];
    let seq=0,delivery=0;
    return {
      nextBot(users){
        return s.hp.findIndex((hp,i)=>hp&&!s.orders[i]&&!users.some(u=>u.seat===i));
      },
      frame:()=>({
      turn:-1,round:s.round,status:'第 '+s.round+' / 16 轮',scores:s.hp,
      details:s.hp.map((h,i)=>i+1+' 号舰 · '+(!h?'沉没':s.orders[i]?'已锁定':'耐久 '+h)),
      finish:s.finish,winner:s.finish.endsWith('获胜')?s.hp.indexOf(Math.max(...s.hp)):undefined,
      view:i=>({rules:V.rules,delivery:++delivery,sea:C.view(s,i),order:orders[i]}),
      bot(i){
        this.answer(C.bot(C.view(s,i)),i);
        orders[i].bot=true;
      },
      answer(data,i){
        C.submit(s,i,data);
        const {round,move,target,scan=false}=data;
        orders[i]={seq:++seq,seat:i,input:{round,move,target,scan}};
      }
    })};
  }
};
