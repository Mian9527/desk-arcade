'use strict';
const Baseball = (() => {
  const clubs = [
    {name:'西堤快艇', mix:[57,24,19], eye:-.06, skill:-.04, tip:'爱投直球，打者容易追坏球'},
    {name:'赤岭火狐', mix:[30,48,22], eye:0, skill:.01, tip:'滑球多，中心打线长打强'},
    {name:'雾岛信鸥', mix:[28,21,51], eye:.09, skill:-.01, tip:'主打变速，选球很谨慎'},
    {name:'北辰雷团', mix:[37,32,31], eye:.05, skill:.05, tip:'三球种均衡，擅抓重复配球'}
  ];
  const types = ['直球','滑球','变速'];
  const names = ['左上','正上','右上','左中','正中','右中','左下','正下','右下','外角坏球','低位坏球'];
  const modes = ['quick','nine','season'];
  const lengths = [1050,1290,1510];
  const clamp = (x,a,b)=>Math.max(a, Math.min(b,x));
  function roll(s) {
    s.seed = (Math.imul(s.seed,1664525)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function fresh(mode='quick', seed=Date.now(), club=1) {
    if(!modes.includes(mode)) throw Error('模式无效');
    const q=mode==='quick';
    return {v:1,mode,seed:seed>>>0,club:mode==='season'?0:clamp(club|0,0,3),
      stage:'ready',round:q?9:1,side:q?1:0,balls:q?2:0,strikes:q?1:0,outs:+q,
      bases:q?7:0,order:q?[0,3]:[0,0],score:q?[4,2]:[0,0],
      lines:q?[[1,0,0,2,0,0,1,0,0],[0,0,1,0,1,0,0,0,0]]:[[0],[0]],
      hits:[0,0],homers:[0,0],pitches:[0,0],history:[],risk:null,results:[]};
  }
  function restart(s) {
    const n=fresh(s.mode,s.seed,s.club);
    n.club=s.club;
    n.results=s.results.slice();
    return n;
  }
  function next(s) {
    if(s.stage!=='next')return s;
    const n=restart(s);
    n.club++;
    return n;
  }
  const wins=s=>s.results.filter(r=>r[1]>r[0]).length;
  function finish(s){
    s.stage='done';
    if(s.mode==='season'){
      s.results.push([...s.score]);
      if(s.club<2 || (s.club===2 && wins(s)>=2))s.stage='next';
    }
  }
  function add(s,n,full=false){
    if(!full && s.side && s.round>=9)n=Math.min(n,s.score[0]-s.score[1]+1);
    s.score[s.side]+=n;
    s.lines[s.side][s.round-1]+=n;
    if(s.side && s.round>=9 && s.score[1]>s.score[0])finish(s);
  }
  function out(s){
    if(++s.outs<3)return;
    s.bases=0;
    if(s.round>=9 && (s.score[1]>s.score[0] || (s.side && s.score[0]>s.score[1]))){
      finish(s);
      return;
    }
    s.outs=0;
    s.history=[];
    if(s.side){
      s.round++;
      for(const l of s.lines)l.push(0);
    }
    s.side=1-s.side;
    if(s.round>9)s.bases=2;
  }
  function advance(s,d){
    let mask=0,runs=0;
    for(let pos=0;pos<=3;pos++){
      if(pos && !(s.bases & (1<<(pos-1))))continue;
      if(pos+d>=4)runs++;
      else mask|=1<<(pos+d-1);
    }
    s.bases=mask;
    add(s,runs,d===4);
  }
  function run(s,go){
    if(s.stage!=='run')return;
    const {base,chance}=s.risk;
    s.stage='ready';
    s.risk=null;
    if(!go)return 'hold';
    const bit=1<<(base-1);
    s.bases^=bit;
    if(roll(s)*100>=chance){out(s);return 'tag'}
    if(base===3)add(s,1);
    else s.bases|=bit<<1;
    return 'safe';
  }
  // Resolve one pitch, then offer only the lead runner an unforced extra base.
  function apply(s,event){
    if(s.stage!=='ready')return;
    let result=event;
    const side=s.side;
    if(event==='ball') {
      if(++s.balls<4)return event;
      result='walk';
    }
    if(event==='foul'){
      s.strikes=Math.min(2,s.strikes+1);
      return event;
    }
    if(event==='miss'||event==='called'){
      if(++s.strikes<3)return event;
      result='strikeout';
    }
    s.balls=s.strikes=0;
    s.order[side]=(s.order[side]+1)%9;
    if(result==='walk'){
      const forced=((s.bases+1)&~s.bases);
      if(forced===8)add(s,1);
      else s.bases|=forced;
    } else if(['single','double','triple','homer'].includes(result)){
      const d=['','single','double','triple','homer'].indexOf(result);
      s.hits[side]++;
      if(d===4)s.homers[side]++;
      advance(s,d);
      if(s.stage==='ready' && d<=2){
        const base=s.bases>=4?3:s.bases>=2?2:1;
        const chance=Math.floor(roll(s)*39)+33+(base===3?10:0);
        s.risk={base,chance};
        s.stage='run';
        if(!side&&!s.duo) result+='+'+run(s,chance>=(base===3?57:74));
      }
    } else if(result==='ground' && s.outs<2 && (s.bases&1)){
      result='dp';
      s.bases^=1;
      out(s);out(s);
    } else if(result==='fly' && s.outs<2 && (s.bases&4)){
      result='sac';
      s.bases^=4;
      out(s);add(s,1);
    } else out(s);
    return result;
  }
  function batter(s) {
    const i=s.order[s.side];
    return {hot:(i*2+s.club)%3,weak:(i+1+s.club)%3,slug:i>=2&&i<=4};
  }
  function repetition(s,type,loc){
    const last=s.history.at(-1);
    return (last?.[0]===type ? .1 : 0)
      +(last?.[1]===loc ? .13 : 0)
      +(s.history.at(-2)?.[0]===type && last?.[0]===type ? .13:0);
  }
  function pitch(s,type=0,loc=0){
    if(s.stage!=='ready')return;
    // Preview without consuming the sequence until a pitch has finished.
    const rng={seed:s.seed};
    if(s.side&&!s.duo){
      const [f,g]=clubs[s.club].mix;
      const r=roll(rng)*100;
      type=r<f?0:r<f+g?1:2;
      const waste=.32+(s.strikes===2 ? 0.17:0)-(s.balls===3 ? 0.22:0);
      loc=roll(rng)<waste ? 9+Math.floor(roll(rng)*2) : Math.floor(roll(rng)*9);
    }
    if(!Number.isInteger(type)||!Number.isInteger(loc)||!types[type]||!names[loc])return;
    const x=loc===9?1.42:loc===10?-.26:(loc%3-1)*.72;
    const y=loc===10?1.43:loc===9 ? 0.14:(Math.floor(loc/3)-1)*.72;
    const speed=Math.floor(roll(rng)*9)-4;
    return {type,loc,x:x+(roll(rng)-.5)*.23,y:y+(roll(rng)-.5)*.23,
      duration:lengths[type]+speed*12-s.club*19,seed:rng.seed};
  }
  function hit(s,p,quality,power){
    const r=roll(s);
    const hr=power?clamp((quality-.69)*1.23,0,.41):Math.max(0,(quality-.93)*.48);
    if(r<hr)return 'homer';
    const rate=s.side||s.duo ? .56+.18*quality**8 : .91;
    if(r<quality*rate){
      const d=roll(s);
      return d<.025*quality?'triple':d<quality*(power ? 0.49:.26)?'double':'single';
    }
    if(quality<.46 && roll(s)<.26)return 'foul';
    return roll(s)<(power ? 0.39:.60)?'ground':'fly';
  }
  function human(s,p,delta,power){
    const zone=p.loc<9;
    if(delta==null)return zone?'called':'ball';
    const off=Math.abs(delta)/(power?125:195);
    if(off>1||(!zone&&off>.55))return 'miss';
    if(off>.76||!zone)return 'foul';
    return hit(s,p,clamp(1-off*1.04+(p.loc===4 ? 0.08:0),.05,1),power);
  }
  function cpu(s,p){
    const club=clubs[s.club],b=batter(s),zone=p.loc<9;
    const rep=repetition(s,p.type,p.loc)*(s.club===3?1.35:1);
    const protect=s.strikes===2 ? 0.15:0;
    const chase=zone ? 0.74+protect:(.31+protect-club.eye+(.06*p.type)-rep-(s.balls===3 ? 0.14:0));
    if(roll(s)>clamp(chase,.04,.97))return zone?'called':'ball';
    const q=clamp(.46+club.skill+rep+(p.loc===4 ? 0.21:0)+(Math.floor(p.loc/3)===b.hot ? 0.12:0)
      -(p.type===b.weak ? 0.11:0)-(zone?0:.38),.06,.98);
    if(roll(s)<.38-q*.33)return 'miss';
    if(roll(s)<.21)return 'foul';
    return hit(s,p,clamp(q+(roll(s)-.5)*.43,.03,1),b.slug);
  }
  function resolve(s,p,delta=null,power=false){
    if(s.stage!=='ready'||!p)return;
    const check=pitch(s,p.type,p.loc);
    if(!check||check.seed!==p.seed||check.type!==p.type||check.loc!==p.loc)return;
    s.seed=p.seed;
    const event=s.side||s.duo?human(s,p,delta,power):cpu(s,p);
    s.history=[...s.history.slice(-2),[p.type,p.loc]];
    s.pitches[s.side]++;
    return apply(s,event);
  }
  const num=(x,max=1000000)=>Number.isInteger(x)&&x>=0&&x<=max;
  const pair=(xs,max)=>Array.isArray(xs)&&xs.length===2&&xs.every(x=>num(x,max));
  function load(raw,mode){
    try{
      const s=JSON.parse(raw);
      if(s.v!==1||!modes.includes(s.mode)||s.mode!==mode||!num(s.seed,4294967295)||
        !num(s.club,3)||!num(s.round,10000)||!s.round||!num(s.side,1)||!num(s.bases,7)||
        !num(s.balls,3)||!num(s.strikes,2)||!num(s.outs,s.stage==='next'?3:2)||
        !['ready','run','next'].includes(s.stage)||!pair(s.order,8)||
        ![s.score,s.hits,s.homers,s.pitches].every(x=>pair(x))||
        !Array.isArray(s.lines)||s.lines.length!==2||!s.lines.every((l,i)=>Array.isArray(l)&&l.length===s.round&&l.every(x=>num(x))&&l.reduce((a,b)=>a+b,0)===s.score[i])||
        !Array.isArray(s.history)||s.history.length>3||!s.history.every(x=>pair(x,10)&&x[0]<3)||
        !Array.isArray(s.results)||!s.results.every(x=>pair(x)&&x[0]!==x[1])||
        s.results.length!==(mode==='season'?s.club+Number(s.stage==='next'):0))return null;
      if(s.stage==='run'){
        if(!s.side||!s.bases||s.risk.base!==Math.floor(Math.log2(s.bases))+1||!num(s.risk.chance,81)||s.risk.chance<33)return null;
      }else if(s.risk!==null)return null;
      if(s.stage==='next'){
        if(mode!=='season'||s.club>2||(s.club===2&&wins(s)<2)||s.round<9||s.results.at(-1).some((x,i)=>x!==s.score[i]))return null;
      }else if(s.round>=9&&s.side&&s.score[1]>s.score[0])return null;
      return s;
    }catch{return null}
  }
  return {clubs,types,names,modes,fresh,restart,next,wins,apply,run,pitch,resolve,batter,repetition,load};
})();
if(typeof module!=='undefined')module.exports=Baseball;
