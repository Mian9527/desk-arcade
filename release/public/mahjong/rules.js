'use strict';
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build();
  else root.Mahjong=build();
})(globalThis,()=>{
  // A physical tile has an id in [0,107], plus [108,111] when red dragons are enabled. The face is shared by its four copies.
  const suits=['万','筒','条'],numbers='一二三四五六七八九';
  const modes={battle:'血战到底',flow:'血流成河'};
  const directions=['','逆时针','对家','顺时针'];
  const face=id=>Math.floor(id/4),suit=t=>Math.floor(t/9),name=t=>t===27?'红中':numbers[t%9]+suits[suit(t)];
  const count=ids=>{
    const c=Array(28).fill(0);
    for(const id of ids)c[face(id)]++;
    return c;
  };
  const missing=(hand,lack)=>hand.some(id=>suit(face(id))===lack);
  function groups(c,i=0){
    while(i<27&&!c[i])i++;
    if(i===27)return true;
    if(c[i]>=3){
      c[i]-=3;
      const found=groups(c,i);
      c[i]+=3;
      if(found)return true;
    }
    if(i%9>6||!c[i+1]||!c[i+2])return false;
    c[i]--;c[i+1]--;c[i+2]--;
    const found=groups(c,i);
    c[i]++;c[i+1]++;c[i+2]++;
    return found;
  }
  function standard(c){
    for(let i=0;i<27;i++)if(c[i]>=2){
      c[i]-=2;
      const found=groups(c);
      c[i]+=2;
      if(found)return true;
    }
    return false;
  }
  // Try the first remaining natural tile in a triplet or in any of its three
  // positions in a run. A wildcard may supply the lower end of 8-9, too.
  function wildGroups(c,wild,i=0){
    while(i<27&&!c[i])i++;
    if(i===27)return wild%3===0;
    const use=Math.min(3,c[i]);
    if(3-use<=wild){
      c[i]-=use;
      const ok=wildGroups(c,wild-3+use,i);
      c[i]+=use;
      if(ok)return true;
    }
    const start=i-i%9;
    for(let first=Math.max(start,i-2);first<=Math.min(i,start+6);first++){
      const next=c.slice();
      let left=wild;
      for(let j=first;j<=first+2;j++){
        if(next[j])next[j]--;
        else left--;
      }
      if(left>=0&&wildGroups(next,left,i))return true;
    }
    return false;
  }
  function wildStandard(c,wild){
    if(wild>=2&&wildGroups(c,wild-2))return true;
    for(let i=0;i<27;i++)if(c[i]){
      const use=Math.min(2,c[i]);
      c[i]-=use;
      const ok=wildGroups(c,wild-2+use);
      c[i]+=use;
      if(ok)return true;
    }
    return false;
  }
  function triplets(c,wild){
    let cost=0;
    for(const n of c)cost+=(3-n%3)%3;
    // Choosing a pair in place of a triplet saves one joker if that
    // face has one or two tiles remaining, otherwise it costs two.
    return cost+(c.some(n=>n%3)?-1:2)<=wild;
  }
  function shape(counts,melds,lack){
    const wild=counts[27],c=counts.slice(0,27),all=c.slice();
    if(wild>4)return null;
    for(const m of melds)all[m.t]+=m.kind==='peng'?3:4;
    if(all.some((n,t)=>n>4||n&&suit(t)===lack))return null;
    const seven=!melds.length&&c.filter(n=>n%2).length<=wild;
    const trip=!seven&&triplets(c,wild);
    if(!seven&&!trip&&!(wild?wildStandard(c,wild):standard(c)))return null;
    const pure=new Set(all.map((n,t)=>n?suit(t):-1).filter(x=>x>=0)).size===1;
    let roots=all.filter(n=>n===4).length,fan=0;
    const labels=[];
    if(seven){
      if(roots){labels.push('龙七对');fan+=3;roots--}
      else{labels.push('七对');fan+=2}
    }else if(melds.length===4){
      labels.push('金钩钓');fan+=2;
    }else if(trip){
      labels.push('对对胡');fan++;
    }
    if(pure){labels.push('清一色');fan+=2}
    if(!labels.length)labels.push('平胡');
    if(roots){labels.push(roots===1?'带根':roots+'根');fan+=roots}
    return {labels,fan,points:2**Math.min(fan,4)};
  }
  function win(hand,melds,lack,add=null){
    if(hand.length+melds.length*3+(add===null?0:1)!==14)return null;
    const c=count(hand);
    if(add!==null)c[add]++;
    return shape(c,melds,lack);
  }
  function waits(hand,melds,lack,red=false){
    if(hand.length+melds.length*3!==13||missing(hand,lack))return [];
    const c=count(hand),list=[];
    for(let t=0;t<(red?28:27);t++){
      if(suit(t)===lack||c[t]===4)continue;
      c[t]++;
      const result=shape(c,melds,lack);
      if(result)list.push({t,...result});
      c[t]--;
    }
    return list;
  }
  function legal(hand,lack,locked,drawn){
    if(locked)return hand.filter(id=>id===drawn);
    const forced=hand.filter(id=>suit(face(id))===lack);
    return forced.length?forced:hand.slice();
  }
  function exchangeOK(hand,ids){
    return Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&face(ids[0])<27&&
      ids.every(id=>hand.includes(id)&&suit(face(id))===suit(face(ids[0])));
  }
  function bySuit(hand){
    return suits.map((_,n)=>hand.filter(id=>suit(face(id))===n));
  }
  // Preserve pairs, linked tiles and complete sequences when suggesting a discard.
  function use(c,t){
    const at=d=>suit(t+d)===suit(t)?c[t+d]:0;
    const run=at(-2)&&at(-1)||at(-1)&&at(1)||at(1)&&at(2);
    return (c[t]>1?6:0)+(c[t]>2?4:0)+
      (run?6:0)+2*Number(!!at(-1))+2*Number(!!at(1))+
      Number(!!at(-2))+Number(!!at(2))+Math.min(2,t%9,8-t%9)*.2;
  }
  function suggestLack(hand){
    const c=count(hand);
    const scores=bySuit(hand).map(ids=>ids.reduce((s,id)=>s+10+use(c,face(id)),0));
    return scores.indexOf(Math.min(...scores));
  }
  function suggestExchange(hand){
    const c=count(hand),weight=id=>use(c,face(id));
    const plans=bySuit(hand).filter(ids=>ids.length>=3).map(ids=>{
      const give=ids.sort((a,b)=>weight(a)-weight(b)||a-b).slice(0,3);
      return {give,cost:ids.length*5+give.reduce((s,id)=>s+weight(id),0)};
    });
    return plans.sort((a,b)=>a.cost-b.cost)[0].give;
  }
  function suggestDiscard(p,red=false){
    const {hand,melds,lack,drawn}=p,options=legal(hand,lack,p.hu>0,drawn);
    if(options.length<2)return options[0];
    const c=count(hand),tested=new Set();
    let pick,best=-Infinity;
    for(const id of options){
      const t=face(id);
      if(tested.has(t))continue;
      tested.add(t);
      const ready=waits(hand.filter(x=>x!==id),melds,lack,red);
      const rank=t===27?-1e5:ready.reduce((score,w)=>score+80+12*(4-c[w.t])+w.points,0)-use(c,t);
      if(rank>best){best=rank;pick=id}
    }
    return pick;
  }
  return {suits,modes,directions,face,suit,name,count,missing,win,waits,legal,exchangeOK,
    bySuit,suggestLack,suggestExchange,suggestDiscard};
});
