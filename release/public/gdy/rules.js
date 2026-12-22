'use strict';
// This small rules engine runs on both sides of the socket. A combination always
// records the physical cards and the values the two jokers represent separately.
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make();
  else root.Gdy=make();
})(globalThis,function(){
  const faces=['','','','3','4','5','6','7','8','9','10','J','Q','K','A','2','王'];
  const suits=['黑桃','红桃','梅花','方块'];
  // Identical faces in different packs keep distinct IDs for ownership, selection and play.
  const PACK_SIZE=54;
  const deckSize=seats=>seats>=5?2*PACK_SIZE:PACK_SIZE;
  const OK=id=>Number.isInteger(id)&&id>=0&&id<2*PACK_SIZE;
  const faceId=id=>id%PACK_SIZE;
  const rank=id=>3+(faceId(id)>>2);
  const isJoker=id=>rank(id)===16;
  function label(id){
    const face=faceId(id);
    return face===52?'小王':face===53?'大王':suits[face%4]+faces[rank(id)];
  }
  function unseen(size,known){
    const seen=new Set(known),counts=Array(17).fill(0);
    for(let id=0;id<size;id++)if(!seen.has(id))counts[rank(id)]++;
    return counts;
  }
  const bomb=m=>m.kind==='bomb'||m.kind==='rocket';
  const rules=(raw={})=>({
    all:raw.all!==false,
    forced:raw.forced===true,
    short:raw.short===true,
    wildTwo:raw.wildTwo!==false
  });
  const patterns=[];
  function add(kind,low,repeats,span=1){
    const ranks=Array.from({length:repeats*span},(_,i)=>low+Math.floor(i/repeats));
    patterns.push({kind,low,n:ranks.length,key:kind+'-'+low+'-'+ranks.length,ranks});
  }
  for(let r=3;r<=15;r++){
    add('single',r,1);add('pair',r,2);
    add('bomb',r,3);add('bomb',r,4);
    // Neither 2 nor a joker standing for 2 can appear in a run.
    for(let width=2;width<=15-r;width++){
      if(width>=3)add('run',r,1,width);
      add('chain',r,2,width);
    }
  }
  add('rocket',16,2);
  const byLength=Array.from({length:25},(_,n)=>patterns.filter(p=>p.n===n));
  function beats(a,b){
    if(!b)return true;
    if(b.kind==='rocket')return false;
    if(a.kind==='rocket')return true;
    if(a.kind==='bomb')return b.kind!=='bomb'||a.n>b.n||(a.n===b.n&&a.low>b.low);
    if(b.kind!==a.kind||b.n!==a.n)return false;
    return a.low===b.low+1||a.low===15&&b.low<15;
  }
  function permitted(p,opts){
    return !opts.short||!((p.kind==='run'&&p.n>3)||(p.kind==='chain'&&p.n>4));
  }
  function groups(ids){
    const result=Array.from({length:17},()=>[]);
    for(const id of ids)result[rank(id)].push(id);
    return result;
  }
  function fit(p,piles,opts){
    const cards=[];
    let wild=0,used=0;
    for(let i=0;i<p.n;i++){
      const r=p.ranks[i];
      used=p.ranks[i-1]===r?used+1:0;
      if(piles[r].length>used)cards.push(piles[r][used]);
      else if(p.kind!=='rocket'&&p.kind!=='single'&&(r!==15||opts.wildTwo!==false)&&piles[16].length>wild)cards.push(piles[16][wild++]);
      else return null;
    }
    if(wild===p.n)return null; // Jokers alone can only form a two-card rocket.
    return {key:p.key,kind:p.kind,n:p.n,low:p.low,cards,values:p.ranks};
  }
  // With equal lengths the candidate necessarily uses every selected card.
  // This accepts an intentional joker even if the hand also has a natural card.
  function forms(ids,top=null,opts={}){
    if(!Array.isArray(ids)||!ids.length||ids.length>24||!ids.every(OK)||ids.length!==new Set(ids).size)return [];
    const piles=groups(ids),out=[];
    for(const p of byLength[ids.length]){
      if(!permitted(p,opts)||!beats(p,top))continue;
      const m=fit(p,piles,opts);
      if(m)out.push(m);
    }
    return out.sort((a,b)=>Number(bomb(b))-Number(bomb(a))||b.low-a.low||
      Number(b.kind==='run')-Number(a.kind==='run'));
  }
  // One representative per meaning is enough for hints. No power set search
  // as hands grow in the variant where all seats draw.
  function moves(hand,top=null,opts={},limit=Infinity){
    const piles=groups(hand),out=[];
    for(const p of patterns){
      if(p.n>hand.length||!permitted(p,opts)||!beats(p,top))continue;
      const m=fit(p,piles,opts);
      if(m)out.push(m);
      if(out.length>=limit)break;
    }
    return out;
  }
  const hasMove=(hand,top,opts)=>moves(hand,top,opts,1).length!==0;
  function caption(m){
    const v=faces[m.low];
    if(m.kind==='single')return '单张 '+v;
    if(m.kind==='pair')return '对 '+v;
    if(m.kind==='rocket')return '王炸';
    if(m.kind==='bomb')return (m.n===4?'四炸':'三炸')+' '+v;
    return (m.kind==='run'?'顺子 ':'连对 ')+v+'–'+faces[m.values.at(-1)];
  }
  function wildText(m){
    return m.cards.flatMap((id,i)=>isJoker(id)&&m.kind!=='rocket'?[label(id)+'当'+faces[m.values[i]]]:[]).join('、');
  }
  function follow(top,available){
    if(!top)return '自由出牌';
    // The player can only see replies that are possible with their own cards.
    if(available){
      if(!available.length)return '要不起';
      const normal=available.filter(m=>!bomb(m)).sort((a,b)=>a.low-b.low);
      const names=normal.map(m=>m.kind==='single'?faces[m.low]:caption(m));
      const special=available.some(m=>m.kind==='bomb')?'炸弹':available.some(m=>m.kind==='rocket')?'王炸':'';
      return '可接 '+names.join('、')+(special&&names.length?' 或':'')+special;
    }
    if(top.kind==='rocket')return '王炸最大';
    if(bomb(top))return '只能接更大的炸弹';
    if(top.low===15||top.values.at(-1)===14&&!['single','pair'].includes(top.kind))return '只能接炸弹';
    const first=faces[top.low+1],end=faces[top.values.at(-1)+1];
    if(top.kind==='single')return '接 '+first+(first==='2'?'':'、2')+' 或炸弹';
    if(top.kind==='pair')return '接对 '+first+(first==='2'?'':'、对 2')+' 或炸弹';
    return '接 '+first+'–'+end+(top.kind==='run'?' 顺子':' 连对')+' 或炸弹';
  }
  function invalid(ids,top,opts,available){
    if(!ids.length)return follow(top,available);
    if(ids.length===1&&isJoker(ids[0]))return '大小王不能单出';
    if(forms(ids,null,opts).length)return follow(top,available);
    if(opts.short&&forms(ids,null,{...opts,short:false}).length)return '本桌限三张顺、两连对';
    if(ids.some(i=>rank(i)===15)&&ids.some(isJoker)&&opts.wildTwo===false)return '本桌的王不能当 2';
    if(ids.length>=3&&ids.some(i=>rank(i)===15))return '2 不参与顺子或连对';
    return '这些牌还凑不成牌型';
  }
  // Ordering is based entirely on the player's hand and visible hand sizes.
  function suggest(hand,top,opts,threat=false){
    const counts=groups(hand).map(list=>list.length);
    function value(m){
      if(m.n===hand.length)return 1000+(bomb(m)?100:0);
      const wild=m.cards.filter(isJoker).length;
      let score=11*m.n-m.low*.45-7*wild;
      if(bomb(m))score-=top?55:26;
      if(!bomb(m)&&m.low===15)score-=13;
      if(threat&&m.n===1)score+=m.low*1.7+(m.low===15?18:0);
      if(hand.length===m.n+1&&counts[16]===wild+1)score-=110;
      const used=Array(17).fill(0);
      for(const id of m.cards)used[rank(id)]++;
      for(let i=3;i<=15;i++){
        if(!used[i]||counts[i]===used[i])continue;
        score-=counts[i]>=3?18:5;
      }
      return score;
    }
    const ranked=moves(hand,top,opts).map(m=>({m,score:value(m)}))
      .sort((a,b)=>b.score-a.score).map(a=>a.m);
    // A reply has only one legal run height. On lead, keep the strategic
    // ranking of different card sets, but spend the same jokers high first.
    if(top||!counts[16])return ranked;
    const runs=new Map();
    ranked.forEach((m,i)=>{
      if(m.kind!=='run'||!m.cards.some(isJoker))return;
      const key=m.cards.slice().sort((a,b)=>a-b).join(',');
      if(!runs.has(key))runs.set(key,[]);
      runs.get(key).push(i);
    });
    for(const slots of runs.values()){
      if(slots.length<2)continue;
      const high=slots.map(i=>ranked[i]).sort((a,b)=>b.low-a.low);
      slots.forEach((i,n)=>ranked[i]=high[n]);
    }
    return ranked;
  }
  const bombMultiplier=count=>2**Math.min(3,count);
  return {bombMultiplier,PACK_SIZE,deckSize,faceId,isJoker,unseen,faces,suits,rank,label,bomb,rules,beats,forms,moves,hasMove,caption,wildText,follow,invalid,suggest};
});
