'use strict';
// Pure, immutable rules. The planner only receives the acting rack and public table.
const Rummikub=(()=>{
 const VERSION=1,COLORS=['红','蓝','橙','黑'];
 const copy=x=>JSON.parse(JSON.stringify(x));
 const valid=id=>Number.isInteger(id)&&id>=0&&id<106;
 function tile(id){if(!valid(id))throw Error('无效牌号');return id>=104?{id,joker:true,n:0,c:-1}:{id,joker:false,n:Math.floor(id%26/2)+1,c:Math.floor(id/26)};}
 const penalty=ids=>ids.reduce((sum,id)=>sum+(tile(id).joker?30:tile(id).n),0);
 function meld(ids){
  if(!Array.isArray(ids)||ids.length<3||ids.length>13||!ids.every(valid)||new Set(ids).size!==ids.length)return null;
  const ts=ids.map(tile),natural=ts.filter(t=>!t.joker),js=ts.filter(t=>t.joker);
  if(!natural.length)return null;
  if(ids.length<=4&&natural.every(t=>t.n===natural[0].n)&&new Set(natural.map(t=>t.c)).size===natural.length){
   const free=[0,1,2,3].filter(c=>!natural.some(t=>t.c===c));
   const shown=[...natural,...js.map((t,i)=>({...t,c:free[i],n:natural[0].n}))].sort((a,b)=>a.c-b.c);
   return {kind:'set',points:natural[0].n*ids.length,ordered:shown.map(t=>t.id),shown};
  }
  if(!natural.every(t=>t.c===natural[0].c)||new Set(natural.map(t=>t.n)).size!==natural.length)return null;
  if(!js.length){
   const shown=natural.slice().sort((a,b)=>a.n-b.n);
   if(shown.every((t,i)=>t.n===shown[0].n+2*i))return {kind:'bridge',points:penalty(ids),ordered:shown.map(t=>t.id),shown};
  }
  for(let start=1;start+ids.length-1<=13;start++){
   if(natural.some(t=>t.n<start||t.n>=start+ids.length))continue;
   let j=0;const shown=Array.from({length:ids.length},(_,i)=>natural.find(t=>t.n===start+i)||{...js[j++],c:natural[0].c,n:start+i});
   return {kind:'run',points:shown.reduce((n,t)=>n+t.n,0),ordered:shown.map(t=>t.id),shown};
  }
  return null;
 }
 function create(seed,{players=2}={},id='local'){
  if(!Number.isInteger(players)||players<2||players>4)throw Error('人数须为2至4人');
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('无效种子');
  let x=seed>>>0;const random=()=>{x=(x+0x6d2b79f5)>>>0;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
  const pool=Array.from({length:106},(_,i)=>i);
  for(let i=105;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  return {version:VERSION,id,seed,rng:'mulberry32-fy-v1',players,hands:Array.from({length:players},()=>pool.splice(0,14)),pool,groups:[],opened:Array(players).fill(false),turn:0,round:1,step:0,passes:0,phase:'play',result:null};
 }
 const key=g=>[...g].sort((a,b)=>a-b).join(',');
 function checkPlay(s,groups){
  if(!Array.isArray(groups)||groups.length>35||groups.some(g=>!Array.isArray(g)))throw Error('牌组格式无效');
  const flat=groups.flat();if(flat.length>106||!flat.every(valid))throw Error('牌号无效');
  if(new Set(flat).size!==flat.length)throw Error('同一张牌不能出现两次');
  const before=s.groups.flat(),hand=s.hands[s.turn],allowed=new Set([...before,...hand]),present=new Set(flat);
  if(before.some(id=>!present.has(id)))throw Error('公共桌面牌必须全部留在桌上，不能收进手牌');
  if(flat.some(id=>!allowed.has(id)))throw Error('不能使用其他座位或牌库中的牌');
  const added=hand.filter(id=>present.has(id));if(!added.length)throw Error('至少打出一张本轮手牌');
  const infos=groups.map(meld);const invalid=infos.findIndex(m=>!m);
  if(invalid>=0)throw Error('第'+(invalid+1)+'组不合法：须同色连续、同色隔一或同数异色，至少三张');
  if(!s.opened[s.turn]){
   const old=new Set(s.groups.map(key));
   if([...old].some(k=>!groups.some(g=>key(g)===k))||groups.some(g=>!old.has(key(g))&&g.some(id=>!hand.includes(id))))throw Error('首次出牌只能用手牌组成新组，不可借用或改动公共牌');
   const points=infos.reduce((n,m,i)=>n+(old.has(key(groups[i]))?0:m.points),0);
   if(points<30)throw Error('首次出牌至少30点，当前只有'+points+'点');
  }
  return {added,groups:infos.map(m=>m.ordered)};
 }
 function finish(s,reason,winner){
  const penalties=s.hands.map(penalty),low=Math.min(...penalties);
  const winners=reason==='empty'?[winner]:penalties.flatMap((p,i)=>p===low?[i]:[]);
  const scores=penalties.map((p,i)=>winners.includes(i)?0:-(p-(reason==='blocked'?low:0)));
  const gain=-scores.reduce((a,b)=>a+b,0)/winners.length;
  for(const i of winners)scores[i]=gain;
  s.phase='end';s.result={reason,winners,penalties,scores};
 }
 function apply(state,action){
  if(!state||state.phase!=='play')throw Error('本局已经结束');
  if(!action||!['play','draw'].includes(action.type))throw Error('无效操作');
  const s=copy(state),seat=s.turn;
  if(action.type==='play'){
   const {added,groups}=checkPlay(s,action.groups);s.groups=groups;
   s.hands[seat]=s.hands[seat].filter(id=>!added.includes(id));s.opened[seat]=true;s.passes=0;
   if(!s.hands[seat].length)finish(s,'empty',seat);
  }else if(s.pool.length){s.hands[seat].push(s.pool.shift());s.passes=0;}
  else if(++s.passes>=s.players)finish(s,'blocked');
  s.step++;
  if(s.phase==='play'){s.turn=(seat+1)%s.players;if(s.turn===0)s.round++;}
  return s;
 }
 function candidates(hand){
  const out=[],seen=new Set(),ts=hand.map(tile),jokers=ts.filter(t=>t.joker).map(t=>t.id);
  const by=Array.from({length:4},()=>Array(14).fill(null));
  for(const t of ts)if(!t.joker&&by[t.c][t.n]===null)by[t.c][t.n]=t.id;
  function add(g){const m=meld(g),k=key(g);if(!m||seen.has(k))return;seen.add(k);out.push({g:m.ordered,points:m.points,mask:g.reduce((b,id)=>b|(1n<<BigInt(id)),0n)});}
  for(let n=1;n<=13;n++)for(let mask=1;mask<16;mask++){
   const g=[];let ok=true;for(let c=0;c<4;c++)if(mask&(1<<c)){if(by[c][n]===null){ok=false;break;}g.push(by[c][n]);}
   if(!ok)continue;
   for(let j=0;j<=jokers.length&&g.length+j<=4;j++)if(g.length+j>=3){add([...g,...jokers.slice(0,j)]);if(j===1&&jokers.length===2)add([...g,jokers[1]]);}
  }
  for(let c=0;c<4;c++)for(let start=1;start<=11;start++){
   const g=[];let j=0;
   for(let n=start;n<=13;n++){
    if(by[c][n]!==null)g.push(by[c][n]);else if(j<jokers.length)g.push(jokers[j++]);else break;
    if(g.length>=3){add([...g]);if(j===1&&jokers.length===2)add(g.map(id=>id===jokers[0]?jokers[1]:id));}
   }
  }
  for(const row of by)for(let start=1;start<=9;start++){
   const g=[];
   for(let n=start;n<=13&&row[n]!==null;n+=2){
    g.push(row[n]);if(g.length>=3)add([...g]);
   }
  }
  return out.sort((a,b)=>b.g.length-a.g.length||b.points-a.points||key(a.g).localeCompare(key(b.g)));
 }
 function bestMelds(hand,opening){
  const choices=candidates(hand);let best=[],bestCount=0,bestPoints=0,budget=2400;
  function dfs(index,used,picked,count,points){
   if(--budget<0)return;
   if((!opening||points>=30)&&(count>bestCount||count===bestCount&&points>bestPoints)){best=[...picked];bestCount=count;bestPoints=points;}
   if(count===hand.length)return;
   for(let i=index;i<choices.length&&budget>0;i++){
    const c=choices[i];if(c.mask&used)continue;
    dfs(i+1,used|c.mask,[...picked,c.g],count+c.g.length,points+c.points);
   }
  }
  dfs(0,0n,[],0,0);return best;
 }
 function plan(state){
  if(state.phase!=='play')throw Error('本局已经结束');
  // Deliberately copy only visible information; no opponent hands or future draw order.
  const seat=state.turn,opened=state.opened[seat];let hand=[...state.hands[seat]],groups=copy(state.groups),played=false;
  const fresh=bestMelds(hand,!opened);
  if(fresh.length){groups.push(...fresh);const ids=new Set(fresh.flat());hand=hand.filter(id=>!ids.has(id));played=true;}
  if(opened){
   let changed=true;
   while(changed){
    changed=false;
    // Borrow one tile only if the rest of its source group stays legal.
    if(hand.length>=2){
     borrow:for(let gi=0;gi<groups.length;gi++){
      const source=groups[gi];if(source.length<4)continue;
      for(const id of source){
       const rest=meld(source.filter(x=>x!==id));if(!rest)continue;
       for(let i=0;i<hand.length-1;i++)for(let j=i+1;j<hand.length;j++){
        const made=meld([id,hand[i],hand[j]]);if(!made)continue;
        groups[gi]=rest.ordered;groups.push(made.ordered);
        hand.splice(j,1);hand.splice(i,1);changed=played=true;break borrow;
       }
      }
     }
    }
    // Natural replacement frees a joker, which must be reused on this same turn.
    outer:for(let gi=0;gi<groups.length;gi++)for(const joker of groups[gi].filter(id=>id>=104))for(const id of hand){
     const replaced=groups[gi].map(t=>t===joker?id:t);if(!meld(replaced))continue;
     const newGroups=bestMelds([...hand.filter(t=>t!==id),joker],false);
     if(!newGroups.some(g=>g.includes(joker)))continue;
     const used=new Set(newGroups.flat());groups[gi]=meld(replaced).ordered;groups.push(...newGroups);
     hand=hand.filter(t=>t!==id&&!used.has(t));played=true;changed=true;break outer;
    }
    for(let h=0;h<hand.length;h++){
     const id=hand[h];let found=false;
     for(let g=0;g<groups.length;g++){
      const m=meld([...groups[g],id]);if(m){groups[g]=m.ordered;hand.splice(h--,1);found=true;break;}
      // A long run may be split at a duplicate value to start a second legal run.
      const old=meld(groups[g]);if(old?.kind!=='run')continue;
      for(let split=3;split<=old.ordered.length-3;split++){
       const left=old.ordered.slice(0,split),right=old.ordered.slice(split);
       const a=meld([...left,id]),b=meld([...right,id]);
       if(a||b){groups[g]=a?a.ordered:left;groups.push(a?right:b.ordered);hand.splice(h--,1);found=true;break;}
      }
      if(found)break;
     }
     if(found){played=true;changed=true;}
    }
   }
  }
  const action=played?{type:'play',groups}:{type:'draw'};
  // Guard the planner's output through the same rules used for human submissions.
  if(played)checkPlay(state,groups);
  return action;
 }
 return {VERSION,COLORS,tile,meld,create,apply,plan,penalty,checkPlay,copy};
})();
if(typeof module!=='undefined')module.exports=Rummikub;else window.Rummikub=Rummikub;
