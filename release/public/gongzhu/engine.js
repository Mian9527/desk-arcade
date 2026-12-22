'use strict';
(() => {
  const seats = [0,1,2,3], deck = Array.from({length:52},(_,i)=>i);
  const pig=10, heart=25, transformer=34, sheep=48;
  const keys=[pig,sheep,transformer,heart];
  const suit=c=>Math.floor(c/13), rank=c=>c%13+2;
  const red=c=>suit(c)===1, point=c=>red(c)||keys.includes(c);
  const face=c=>'♠♥♣♦'[suit(c)] + (['J','Q','K','A'][rank(c)-11] || rank(c));
  const tables={
    home:{name:'家常满圈',rule:'首副必出 ♣2，之后吃猪者先引。收齐 16 张分牌才把猪转正。'},
    go:{name:'棋友桌',rule:'首副持 ♠2 者任选首牌，之后吃猪者先引。全红者手里的猪就转正。'},
    pen:{name:'猪羊同圈',rule:'按棋友桌首引。全红者兼收猪和羊，猪才转正，无需变压器。'},
    swap:{name:'猪羊变色',rule:'棋友桌首引，不卖牌。小红按点扣，♥4 扣 10。有人全红，全桌猪羊换号。满圈固定 +1000，千分场恰好 −1000 翻成 +1000。'},
    team:{name:'对家双明',rule:'南北对东西，各人先算再合分。南先，逐副轮换。三亮带四亮，16 张满圈猪转正。千分场任一队到 ±1000 结束。'},
    first:{name:'头张亮',rule:'棋友桌首引与全红。仅看自己第一张时可立即亮 ×4，变压器乘 8。等看完手牌再卖仅 ×2。'},
    boulder:{name:'博尔德明暗卖',rule:'棋友桌首引与全红。暗卖 ×2 只报张数，明卖 ×4。两种都受首轮限制。'},
    sour:{name:'倒羊二百',rule:'棋友桌首引与全红。羊卖出改扣 200，满圈也不变回来。'},
    bitter:{name:'倒羊四百',rule:'棋友桌首引与全红。羊卖出改扣 400，满圈也不变回来。'}
  };
  function shuffled(random=Math.random){
    const d=deck.slice();
    for(let i=51;i;i--){
      const j=Math.floor(random()*(i+1));
      [d[i],d[j]]=[d[j],d[i]];
    }
    return d;
  }
  function check(ok){if(!ok)throw new Error('牌局数据有误')}
  function deal(g,d){
    g.front=[];
    check(Array.isArray(d)&&d.length===52&&new Set(d).size===52&&d.every(c=>deck.includes(c)));
    g.decks.push(d.slice());
    g.hands=seats.map(i=>d.filter((_,j)=>j%4===i));
    const prev=g.history.at(-1);
    g.first=g.mode==='team'?g.history.length%4:prev?prev.owner:g.hands.findIndex(h=>h.includes(g.mode==='home'?26:0));
    g.tricks=[];g.piles=seats.map(()=>[]);g.trick=[];g.sales=[];
    g.phase=g.mode==='swap'?'play':g.mode==='first'?'first':'sell';
    g.turn=g.phase==='play'?g.first:0;
  }
  function start(mode='home',long=false,humans=1,d=shuffled()){
    check(Object.hasOwn(tables,mode)&&typeof mode==='string'&&typeof long==='boolean'&&[1,2,3,4].includes(humans));
    const g={mode,long,humans,decks:[],actions:[],history:[],total:[0,0,0,0]};
    deal(g,d);
    return g;
  }
  const human=(g,i)=>g.humans===2?i%2===0:i<g.humans;
  function legal(g){
    const h=g.hands[g.turn];
    if(g.phase==='first')return keys.includes(h[0])?[h[0]]:[];
    if(g.phase==='sell')return h.filter(c=>keys.includes(c)&&!g.sales.some(s=>s.c===c));
    if(g.phase!=='play')return [];
    if(!g.trick.length&&!g.tricks.length&&!g.history.length&&g.mode==='home')return [26];
    const led=g.trick.length?suit(g.trick[0].c):-1;
    const follow=h.filter(c=>suit(c)===led);
    if(led>=0&&!follow.length)return h.slice();
    return (follow.length?follow:h).filter(c=>!g.sales.some(s=>s.c===c)||
      g.tricks.some(t=>suit(t.cards[0].c)===suit(c))||
      !h.some(x=>x!==c&&suit(x)===suit(c)));
  }
  function winner(cards){
    return cards.reduce((a,b)=>suit(b.c)===suit(a.c)&&b.c>a.c?b:a);
  }
  function values(mode,sales){
    const factor=c=>sales.find(s=>s.c===c)?.x||1;
    return {pig:-100*factor(pig),sheep:factor(sheep)>1&&['sour','bitter'].includes(mode)?
      (mode==='sour'?-200:-400):100*factor(sheep),red:factor(heart),
      times:2*factor(transformer),alone:50*factor(transformer)};
  }
  function hearts(c,mode){
    const n=rank(c);
    if(n>=11)return (n-9)*10;
    if(mode==='swap')return n===4?10:n;
    return n>=5?10:0;
  }
  function score(mode,sales,piles){
    const v=values(mode,sales);
    const swap=mode==='swap'&&piles.some(p=>p.filter(red).length===13);
    return piles.map(p=>{
      const reds=p.filter(red),all=reds.length===13,full=all&&p.includes(pig)&&p.includes(sheep)&&p.includes(transformer);
      const flip=full||swap||(all&&(mode==='pen'?p.includes(sheep):!['home','team'].includes(mode)));
      const h=reds.reduce((a,c)=>a+hearts(c,mode),0)*v.red*(all?1:-1);
      const q=p.includes(pig)?v.pig*(flip?-1:1):0;
      const j=p.includes(sheep)?v.sheep*(swap&&!full?-1:1):0;
      const t=p.includes(transformer),alone=t&&p.filter(point).length===1;
      const x=t&&!alone?v.times:1, bonus=alone?v.alone:0;
      const fixed=full&&mode==='swap';
      return {all,full,h,q,j,x,bonus,fixed,points:fixed?1000:(h+q+j)*x+bonus};
    });
  }
  function standings(mode,long,total,raw){
    const delta=raw.map((x,i)=>mode==='team'?x+raw[(i+2)%4]:x);
    const sums=total.map((x,i)=>x+delta[i]);
    const over=!long||sums.some(x=>x<=-1000||(mode==='team'&&x>=1000));
    const final=sums.map(x=>long&&mode==='swap'&&x===-1000?1000:x);
    return {delta,over,final};
  }
  function finish(g){
    const raw=score(g.mode,g.sales,g.piles).map(d=>d.points);
    const {delta,over,final}=standings(g.mode,g.long,g.total,raw);
    g.history.push({raw,delta,owner:g.piles.findIndex(p=>p.includes(pig)),total:final});
    g.total=final;
    g.phase=over?'end':'between';
  }
  // One sell action per seat, even for empty hands of saleable cards.
  function act(g,a){
    const i=g.turn, options=legal(g);
    if(g.phase==='sell'||g.phase==='first'){
      const early=g.phase==='first';
      check(Array.isArray(a)&&a.length<=4);
      const list=a.map(pair=>{
        check(Array.isArray(pair)&&pair.length===2);
        const [c,x]=pair;
        check(options.includes(c)&&(early?x===4:x===2||(x===4&&g.mode==='boulder')));
        return {c,x,i,dark:g.mode==='boulder'&&x===2};
      });
      check(new Set(list.map(s=>s.c)).size===list.length);
      g.sales.push(...list);
      if(++g.turn===4&&early){
        g.phase='sell';g.turn=0;
      }else if(g.turn===4){
        if(g.mode==='team'&&g.sales.length===3){
          const c=keys.find(k=>!g.sales.some(s=>s.c===k));
          g.sales.push({c,x:2,i:g.hands.findIndex(h=>h.includes(c)),auto:true});
        }
        g.turn=g.first;g.phase='play';
      }
      g.actions.push(list.map(s=>[s.c,s.x]));
    }else{
      check(g.phase==='play'&&options.includes(a));
      g.hands[i].splice(g.hands[i].indexOf(a),1);
      (g.front??=[])[i]=[a];
      g.trick.push({c:a,i});g.actions.push(a);
      g.turn=(i+1)%4;
      if(g.trick.length===4){
        const win=winner(g.trick).i;
        g.piles[win].push(...g.trick.map(p=>p.c).filter(point));
        g.tricks.push({win,cards:g.trick});g.trick=[];g.turn=win;
        if(g.tricks.length===13)finish(g);
      }
    }
    return g;
  }
  function next(g,d=shuffled()){
    check(g.phase==='between');deal(g,d);return g;
  }
  function save(g){
    const {mode,long,humans,decks,actions}=g;
    return JSON.stringify({v:1,mode,long,humans,decks,actions});
  }
  // Rebuild every derived field by legal replay. Never trust stored totals or HTML.
  function load(raw){
    try{
      const {v,mode,long,humans,decks,actions}=JSON.parse(raw);
      check(v===1&&Array.isArray(decks)&&Array.isArray(actions)&&decks.length>0&&decks[0]&&
        typeof mode==='string'&&long!==undefined&&humans!==undefined);
      const g=start(mode,long,humans,decks[0]);
      for(const a of actions){
        if(g.phase==='between')next(g,decks[g.decks.length]||null);
        act(g,a);
      }
      if(g.decks.length<decks.length)next(g,decks[g.decks.length]||null);
      check(g.decks.length===decks.length);
      return g;
    }catch{return null}
  }
  function view(g,i){
    const {mode,turn,phase,trick,tricks,piles,total}=g;
    const played=tricks.flatMap(t=>t.cards).concat(trick).map(p=>p.c);
    const sales=g.sales.filter(s=>!s.dark||s.i===i||played.includes(s.c));
    const hidden=seats.map(j=>g.sales.filter(s=>s.i===j&&!sales.includes(s)).length);
    return {mode,turn,phase,trick,tricks,piles,total,played,sales,hidden,
      hand:i<0?[]:g.hands[i].slice(0,phase==='first'?1:13),options:i===turn?legal(g):[]};
  }
  function offer({mode,options,hand}){
    return options.flatMap(c=>{
      const group=hand.filter(k=>suit(k)===suit(c)),n=group.length;
      const high=group.filter(k=>rank(k)>=12).length;
      let good;
      if(c===sheep)good=['sour','bitter'].includes(mode)?n>=4&&!high:high>=1&&n>=2;
      if(c===pig)good=n>=5||n===1;
      if(c===transformer)good=n>=4&&high===0;
      if(c===heart)good=n<=2||(n>=6&&high>=2);
      return good?[[c,mode==='boulder'&&(n>=5||high>=2)?4:2]]:[];
    });
  }
  // Only the acting seat's hand and public trick record enter the policy.
  function hint(v){
    if(v.phase==='first'){
      const c=v.options[0];
      // A blind risk only when behind, or for seats that like chasing the sheep.
      const behind=v.total[v.turn]<Math.max(...v.total);
      return c!==undefined&&(behind||c===sheep||v.turn===3)?[[c,4]]:[];
    }
    const {mode,hand,options,trick,piles,turn:i,played,sales,tricks}=v;
    if(v.phase==='sell')return offer(v);
    const team=j=>j===i||(mode==='team'&&i%2===j%2);
    const val=values(mode,sales),base=score(mode,sales,piles);
    const open=c=>!played.includes(c)&&!hand.includes(c);
    const chase=piles[i].filter(red).length>=5&&!piles.some((p,j)=>i!==j&&p.some(red));
    const absent=(j,s)=>tricks.some(t=>suit(t.cards[0].c)===s&&t.cards.some(p=>p.i===j&&suit(p.c)!==s));
    const led=trick.length?suit(trick[0].c):-1;
    function estimate(c){
      const s=suit(c),n=rank(c),count=hand.filter(k=>suit(k)===s).length;
      const higher=deck.filter(k=>open(k)&&suit(k)===s&&k>c).length;
      const cards=trick.concat({i,c}),win=winner(cards),ours=team(win.i);
      const added=cards.map(p=>p.c).filter(point);
      const future=score(mode,sales,piles.map((p,j)=>j===win.i?p.concat(added):p))[win.i];
      const swing=future.points-base[win.i].points;
      const risk=trick.length===3||!higher?1:Math.max(.25,1-higher*.13);
      let utility=(ours?1:-.72)*swing*(win.i===i?risk:.91);
      if(win.i!==i){
        utility+=n*1.9+(count===1?5:0);
        if(c===pig&&ours)utility-=80;
        if(c===sheep&&!ours&&val.sheep>0)utility-=85;
        if(s!==led&&s===0&&n>12&&open(pig))utility+=28;
        if(chase&&red(c))utility-=150;
      }else{
        utility+=trick.length===3?n*1.6:-n*1.4;
        if(c===sheep&&val.sheep>0&&higher&&trick.length<3)utility-=112;
        if(trick.length<3){
          if(s===0&&n>12&&open(pig))utility-=85;
          if(s===3&&n>=12&&open(sheep))utility+=val.sheep*.27*risk;
          if(s===2&&n>10&&open(transformer)&&base[i].points<0)utility-=32;
          for(let j=1;j<=3-trick.length;j++)if(!team((i+j)%4)&&absent((i+j)%4,s))utility-=18;
        }
        if(chase)utility+=added.filter(red).length*95+(!higher?36:0);
      }
      if(!trick.length){
        if(s===0&&open(pig)&&n<12)utility+=14;
        if(count===1)utility+=8;
        if(s===3&&hand.includes(sheep)&&n>11&&val.sheep>0)utility-=25;
        if(n<9&&sales.some(a=>suit(a.c)===s&&!team(a.i)&&a.c===pig))utility+=12;
      }
      return utility;
    }
    return options.map(c=>({c,u:estimate(c)})).sort((a,b)=>b.u-a.u)[0]?.c;
  }
  const api={seats,deck,pig,sheep,heart,transformer,keys,tables,face,red,suit,rank,point,hearts,values,
    start,next,human,act,legal,winner,score,standings,save,load,view,hint,shuffled};
  if(typeof module!=='undefined')module.exports=api;
  else window.Gongzhu=api;
})();
