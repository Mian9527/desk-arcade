'use strict';
(function(root){
  const hz=60, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const hills=[
    {name:'晴松坡',rank:'初级',tip:'宽门缓坡，适合练习提前换刃',gap:35,width:3.25,amp:4.6},
    {name:'霞光岭',rank:'中级',tip:'连弯接冰带，留意同向门',gap:32,width:2.85,amp:5.1},
    {name:'极夜峰',rank:'高级',tip:'陡坡窄门，急弯前主动减速',gap:30,width:2.5,amp:5.4}
  ];
  const snow=[
    {name:'压雪',grip:1,drag:0},
    {name:'蓝冰',grip:.62,drag:2},
    {name:'粉雪',grip:1.23,drag:-4}
  ];
  // Round zero is the sprint. The two championship descents use different lines.
  function course(hill,round=0){
    if(!hills[hill]||![0,1,2].includes(round))throw Error('未知赛道');
    const spec=hills[hill], count=[12,30,32][round], gates=[], sections=[];
    let d=0,dir=round===2?1:-1;
    for(let i=0;i<count;i++){
      const j=i+round*5+hill*3;
      if(i && !(i>2 && (j%9===4 || hill>0&&j%11===2)))dir=-dir;
      d+=i===0?44:spec.gap+[1,-2,3,0,0,3,-1][j%7];
      const x=dir*(spec.amp+[0,.7,-.5,1,-.2,-.8][j%6])+1.1*Math.sin(j*1.34);
      gates.push({d,x,w:spec.width-(round===2?.2:0)});
      if(i%3===0){
        const k=Math.floor(i/3)+(round===2?2:0);
        sections.push({d:i?gates[i-1].d+6:0,
          slope:[14,22,17,20,12,23,18][k%7]+2*hill,
          type:[0,0,1,2,0,1,2,0,2,1,0][k%11]});
      }
    }
    const length=d+32;
    gates.forEach((g,i)=>g.side=Math.sign((gates[i+1]?.x??0)-g.x)||1);
    const gold=Math.round(length/[21.6,22,22.4][hill]+.6);
    return {hill,round,length,gates,sections,limits:[gold,Math.ceil(gold*1.15),Math.ceil(gold*1.32)]};
  }
  function start(track){
    return {track,tick:0,d:0,x:0,v:0,lean:0,speed:12,section:0,penalty:0,combo:0,
      boost:0,results:[],path:[{x:0,t:0}],inputs:'',done:false,raw:0};
  }
  function judge(g,x){
    const offset=(x-g.x)*g.side, gap=g.w-Math.abs(offset);
    if(gap<-.22)return {kind:'漏门',cost:3};
    if(gap<.22)return {kind:'碰杆',cost:1};
    if(offset>=g.w*.29)return {kind:'切弯',cost:0};
    return {kind:'通过',cost:0};
  }
  // One character per physics tick, ordered left/neutral/right within brake/glide/tuck.
  function step(s,steer=0,stance=0){
    if(s.done)return;
    steer=Math.sign(steer)||0;stance=Math.sign(stance)||0;
    s.inputs+=String(4+steer+3*stance);
    const {sections,gates,length}=s.track;
    const part=sections[s.section], surface=snow[part.type];
    const brake=stance<0, tuck=stance>0;
    s.lean+=(steer-s.lean)*(brake?.29:tuck?.145:.21);
    const grip=surface.grip*(brake?1.5:tuck?.74:1);
    const lateral=s.lean*(9.5+s.speed*.15)*(tuck?.86:1);
    s.v+=(lateral-s.v)*.145*grip;
    const goal=19+(part.slope-15)*.4+surface.drag+(brake?-10:tuck?5:0)
      -Math.abs(s.lean)*3.4-(Math.abs(s.x)>10?8:0);
    s.speed=clamp(s.speed+(goal-s.speed)*(brake?.056:.024)+(s.boost>0?.105:0),8,32);
    if(s.boost)s.boost--;
    const x=s.x,d=s.d;
    s.x=clamp(x+s.v/hz,-12,12);
    if(Math.abs(s.x)===12)s.v=0;
    s.d+=s.speed/hz;
    const fraction=z=>(z-d)/(s.d-d);
    const at=z=>x+fraction(z)*(s.x-x);
    const time=z=>(s.tick+fraction(z))/hz;
    const g=gates[s.results.length];
    let hit;
    if(g && s.d>=g.d){
      const cross=at(g.d), verdict=judge(g,cross);
      s.penalty+=verdict.cost;
      s.combo=verdict.kind==='切弯'?s.combo+1:0;
      if(s.combo)s.boost=22+Math.min(12,3*s.combo);
      if(verdict.cost){s.boost=0;s.speed*=verdict.cost===1?.76:.9}
      hit={...verdict,x:cross,t:time(g.d)+s.penalty};
      s.results.push(hit);
    }
    if(s.d>=s.path.length*2){
      const z=s.path.length*2;
      s.path.push({x:at(z),t:time(z)});
    }
    if(s.d>=sections[s.section+1]?.d)s.section++;
    s.raw=s.d>=length?time(length):(s.tick+1)/hz;
    s.tick++;
    if(s.d>=length){
      s.x=at(length);s.d=length;s.done=true;
      if(length%2)s.path.push({x:s.x,t:s.raw});
    }
    return hit;
  }
  function total(s){return Math.round(s.raw*100)/100+s.penalty}
  function score(runs){
    const t=Math.round(runs.reduce((n,s)=>n+total(s),0)*100)/100;
    const limits=[0,1,2].map(i=>runs.reduce((n,s)=>n+s.track.limits[i],0));
    const medal=limits.findIndex(limit=>t<=limit);
    return {t,limits,medal,won:medal>=0,title:['金牌','银牌','铜牌'][medal]||'未达标'};
  }
  function replay(track,inputs){
    if(typeof inputs!=='string'||inputs.length>Math.ceil(track.length*hz/8)+2||/[^0-8]/.test(inputs))return null;
    const s=start(track);
    for(const c of inputs){
      if(s.done)return null;
      const n=Number(c);
      step(s,n%3-1,Math.floor(n/3)-1);
    }
    return s;
  }
  const key=t=>''+t.hill+t.round;
  const storageKey='slalom.snow.v1';
  function openSave(provider){
    let disk,loaded;
    try{
      disk=provider();
      loaded=recover(disk.getItem(storageKey));
    }catch{
      // A read error may hide a valid profile. Never overwrite it from a blank session.
      disk=null;
      loaded={bad:false,save:empty()};
    }
    return {...loaded,readable:!!disk,write(){
      if(!disk)return false;
      try{disk.setItem(storageKey,JSON.stringify(loaded.save));return true}
      catch{return false}
    }};
  }
  function empty(){return {version:1,hill:0,sound:true,ghost:true,best:{},cups:{},tour:null}}
  function recover(text){
    const clean=empty();
    let bad=false;
    try{
      if(text==null)return {save:clean,bad};
      if(text.length>500000)throw Error();
      const data=JSON.parse(text);
      if(data?.version!==1)throw Error();
      if([0,1,2].includes(data.hill))clean.hill=data.hill;
      clean.sound=data.sound!==false;clean.ghost=data.ghost!==false;
      for(let h=0;h<3;h++){
        for(let r=0;r<3;r++){
          const track=course(h,r),id=key(track),v=data.best?.[id];
          if(v!==undefined){
            if(replay(track,v)?.done)clean.best[id]=v;else bad=true;
          }
        }
        const pair=data.cups?.[h];
        if(pair!==undefined){
          if(Array.isArray(pair)&&pair.length===2&&pair.every((v,i)=>replay(course(h,i+1),v)?.done))clean.cups[h]=pair;
          else bad=true;
        }
      }
      const tour=data.tour;
      if(tour!=null){
        if(![0,1,2].includes(tour.hill)||![1,2].includes(tour.round))throw Error();
        const {hill,round,first,current}=tour;
        if(round===2&&!replay(course(hill,1),first)?.done)throw Error();
        if(replay(course(hill,round),current)?.done!==false)throw Error();
        clean.tour={hill,round,first:round===2?first:null,current};
      }
    }catch{bad=true}
    return {save:clean,bad};
  }
  function record(save,s){
    if(!s.done)return false;
    const id=key(s.track),old=replay(s.track,save.best[id]);
    const faster=!old||total(s)<total(old);
    if(faster)save.best[id]=s.inputs;
    return faster;
  }
  function cupRuns(save,h){
    return save.cups[h]?.map((v,i)=>replay(course(h,i+1),v));
  }
  function finishCup(save,first,second){
    const h=first.track.hill;
    if(!first.done||!second.done||first.track.round!==1||second.track.round!==2||h!==second.track.hill)return false;
    const old=cupRuns(save,h);
    save.tour=null;
    if(old&&score(old).t<=score([first,second]).t)return false;
    save.cups[h]=[first.inputs,second.inputs];
    return true;
  }
  const api={hz,hills,snow,course,start,step,judge,total,score,replay,key,empty,recover,openSave,record,cupRuns,finishCup};
  if(typeof module!=='undefined')module.exports=api;
  else root.Slalom=api;
})(globalThis);
