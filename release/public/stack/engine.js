'use strict';

// All coordinates in cells, positive y upwards. Each placement records its
// downward contacts with older members, so the load graph is always acyclic.
const StackEngine = (() => {
  const width=16;
  // Rows from the sole upwards. Mass per cell, bearing per foot, friction.
  const woods=[
    ['榉墩',['11','11'],1.2,24,.44,'#e99040'],
    ['长杉',['1111'],.86,19,.35,'#279e99'],
    ['弯松',['111','100'],1,20,.38,'#e55e48'],
    ['翼木',['010','111'],.9,22,.36,'#4b89c9'],
    ['拱架',['1001','1111'],.76,23,.37,'#9365ac'],
    ['铁砂',['1'],5,38,.58,'#425776'],
    ['桅杆',['111111'],.68,15,.31,'#cf9440']
  ].map(([name,rows,mass,strength,grip,color])=>({name,rows,mass,strength,grip,color}));
  const islands=['白帆港','雨铃屿','双月礁','风暴眼'];
  const kits=['基础工具','铆钉箱','桐油浸木','镂空风帆'];
  const perks=['标准木料','铆钉 +2 · 铆接抗弯 +25% · 铆接承压 +20%','承压 +35% · 雨中防滑','风力降低 30%'];
  const needs=[0,2,6,10];
  // gap=0 means tower, otherwise target is headroom underneath the bridge.
  // Wind in hundredths of a weight unit per exposed course.
  const jobs=[
    ['港口灯标',0,6,'2211100',2,[0,2,-2],4,2,3,'晴'],
    ['浮舟栈桥',4,1,'2211011',2,[2,-3],5,3,3,'晴'],
    ['逆风瞭台',0,10,'1221111',3,[5,8,-7],9,3,4,'阵风'],
    ['浮鸥信台',0,8,'2221110',2,[1,3,-4],5,3,4,'晴'],
    ['水手渡口',4,2,'0222211',2,[-3,4],5,3,3,'晴'],
    ['钟楼修复',0,11,'1322210',3,[3,6,-4],6,4,5,'偏载'],
    ['雨巷烟囱',0,10,'2321221',2,[8,-6,9],9,4,5,'骤雨'],
    ['回声拱廊',6,1,'2222221',4,[5,-7],8,4,5,'骤雨'],
    ['避雷尖塔',0,13,'1322211',3,[4,-8,10,-5],10,4,5,'阵风'],
    ['双生栈道',6,3,'2431221',5,[-4,7,5],8,4,7,'偏载'],
    ['星图仪台',0,14,'1321222',4,[8,-11,5],11,4,5,'阵风'],
    ['货运天桥',8,2,'2332322',4,[6,-8,9],10,6,6,'骤雨'],
    ['风眼灯塔',0,16,'1422222',4,[10,-12,7,-6],12,4,6,'阵风'],
    ['云鲸船坞',8,4,'4432232',4,[8,11,-10],11,4,8,'偏载'],
    ['天空之冠',0,20,'2533323',5,[6,-10,12,-8],12,4,8,'骤雨'],
    ['云顶冲高',0,0,'2221211',3,[0,3,-3,4,-4],5,2,0,'晴']
  ].map(([name,gap,target,counts,pins,winds,gust,cargo,par,sky],id)=>
    ({name,gap,target,stock:Array.from(counts,Number),pins,winds,gust,cargo,par,sky,id}));
  const endless=jobs.length-1;
  const sockets={3:[[9,4]],5:[[6,6],[9,6]],6:[[5,5]],8:[[10,8]],
    10:[[6,6],[10,6]],12:[[5,6],[9,11]],14:[[5,7],[10,7],[7,17]]};
  for(const j of jobs)j.sockets=sockets[j.id]||[];
  function filled(s,x,y){
    return s.blocks.some(p=>p.cells.some(([u,v])=>u===x&&v===y));
  }
  const supplies=[
    ['重型补给','榉墩 ×2 · 铁砂 · 弯松 · 拱架',[2,0,1,0,1,1,0],2],
    ['轻型补给','长杉 ×2 · 翼木 · 桅杆 ×2',[0,2,0,1,0,0,2],3]
  ];
  function shape(k,r){
    let cells=[];
    woods[k].rows.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')cells.push([x,y])}));
    for(let i=0;i<r;i++){
      const max=Math.max(...cells.map(p=>p[0]));
      cells=cells.map(([x,y])=>[y,max-x]);
    }
    return {cells,w:1+Math.max(...cells.map(p=>p[0])),h:1+Math.max(...cells.map(p=>p[1]))};
  }
  const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
  function create(id=0,kit=0){
    if(!int(id,endless)||!int(kit,3))throw Error('无效工单');
    if(id<3||id===endless)kit=0;
    const job=jobs[id], half=job.gap/2;
    const bases=half?[[0,8-half],[8+half,16]]:id===endless?[[5,11]]:[[6,10]];
    return {id,kit,job,bases,stock:job.stock.slice(),pins:job.pins+(kit===1?2:0),
      blocks:[],moves:[],status:'build',height:0,altitude:0,level:0,report:{risk:0},
      damage:null,ready:false,stars:0,stages:[],anchor:null};
  }
  // Replacing beams lost below a cleared checkpoint must not pay it again.
  function nextTest(s){return s.level%2?10:5}
  function weather(s){
    const n=s.blocks.length, l=s.level;
    if(s.id!==endless)return {wind:s.job.winds[n%s.job.winds.length],...s.job};
    const gust=Math.min(11,4+l);
    return {...s.job,wind:[0,1,-1,.7,-.8][n%5]*gust,gust,cargo:2+Math.min(3,l),sky:['晴','阵风','骤雨'][l%3]};
  }
  function columns(s){
    const tops=Array(width).fill(-Infinity),ids=[];
    s.bases.forEach(([a,b],i)=>{for(let x=a;x<b;x++){tops[x]=0;ids[x]=-1-i}});
    s.blocks.forEach((p,i)=>p.cells.forEach(([x,y])=>{
      if(y+1>tops[x]){tops[x]=y+1;ids[x]=i}
    }));
    return {tops,ids};
  }
  function landing(s,k,r,x,pin=false){
    if(!int(k,woods.length-1)||!int(r,3)||!int(x,width-1))return null;
    const {cells,w,h}=shape(k,r);
    if(x+w>width)return null;
    const {tops,ids}=columns(s);
    let y=Math.max(...cells.map(([dx,dy])=>tops[x+dx]-dy));
    const lost=!Number.isFinite(y);
    if(lost)y=-h;
    const feet=[],abs=cells.map(([dx,dy])=>{
      if(!lost&&tops[x+dx]===y+dy)feet.push({x:x+dx+.5,y:y+dy,id:ids[x+dx]});
      return [x+dx,y+dy];
    });
    feet.sort((a,b)=>a.x-b.x);
    const cx=x+cells.reduce((acc,[dx])=>acc+dx+.5,0)/cells.length;
    return {k,r,x,y,w,h,cx,cells:abs,feet,pin,lost};
  }
  // Split a resultant between the two adjacent feet that bracket its line
  // of action. On a stepped sole the horizontal reaction acts at a different
  // height for each foot. Interpolate moments, not just column coordinates.
  function reactions(feet,f){
    const moment=foot=>foot.x*f.v+foot.y*f.h;
    let b=feet.findIndex(foot=>moment(foot)>=f.m);
    if(b<0)b=feet.length-1;
    const left=feet[Math.max(0,b-1)],right=feet[b];
    const span=moment(right)-moment(left);
    const share=span>0?Math.max(0,Math.min(1,(f.m-moment(left))/span)):0;
    const y=left.y+(right.y-left.y)*share;
    const line=(f.m-f.h*y)/f.v;
    const offset=line-(left.x+(right.x-left.x)*share);
    return {line,y,offset,pairs:[[left,1-share],[right,share]].filter(([,t])=>t>0)};
  }
  // Each rigid member carries weight, shear and a moment about the world
  // origin. The joints below it take any residual bending moment.
  function stress(s,wind,load=null){
    const forces=s.blocks.map(()=>({v:0,h:0,m:0}));
    const checks=[];
    if(load){
      const f=forces[load.i];
      f.v=load.weight;f.m=f.v*load.x;
    }
    const wet=weather(s).sky==='骤雨'&&s.kit!==2;
    let worst={risk:0,wind,load,i:-1,reason:''};
    for(let i=s.blocks.length-1;i>=0;i--){
      const p=s.blocks[i], wood=woods[p.k], f=forces[i], feet=p.feet;
      if(!feet.length)return {risk:10,wind,load,i,reason:'落空',dir:1,checks};
      const weight=p.cells.length*wood.mass;
      const push=wind*.01*p.h*(s.kit===3?.7:1);
      f.v+=weight;f.h+=push;f.m+=weight*p.cx+push*(p.y+p.h/2);
      const left=feet[0].x,right=feet.at(-1).x,mid=(left+right)/2;
      const {line,y,offset,pairs}=reactions(feet,f);
      // A rivet resists a finite bending moment, not an arbitrary overhang.
      const radius=(right-left)/2+.47+(p.pin?(s.kit===1?18.75:15)/f.v:0);
      const tip=Math.abs(line-mid)/radius;
      const slip=Math.abs(f.h)/(wood.grip*(wet?.48:1)*f.v+(p.pin?4:0));
      const cap=wood.strength*(s.kit===2?1.35:1)*(p.pin?1.45*(s.kit===1?1.2:1):1);
      const crush=f.v/(cap*feet.length);
      const risk=Math.max(tip,slip,crush);
      const reason=risk===tip?'倾覆':risk===slip?'打滑':'压裂';
      const dir=Math.sign(risk===slip?f.h:line-mid)||Math.sign(wind)||1;
      checks[i]={risk,reason,dir,line,mid,y,radius,v:f.v,tip,slip,crush,pairs};
      if(risk>worst.risk)worst={...checks[i],wind,load,i};
      for(const [foot,t] of pairs){
        const below=forces[foot.id];
        if(!below)continue;
        below.v+=t*f.v;below.h+=t*f.h;
        below.m+=t*((foot.x+offset)*f.v+foot.y*f.h);
      }
    }
    return {...worst,checks};
  }
  function meets(s){
    if(!s.job.gap)return s.height>=s.job.target&&s.height>0&&s.job.sockets.every(([x,y])=>filled(s,x,y));
    const mask=[];
    for(const p of s.blocks){
      if(p.cells.some(([x,y])=>x>=s.bases[0][1]&&x<s.bases[1][0]&&y<s.job.target))return false;
      mask.push(p.feet.reduce((acc,f)=>acc|(f.id<0?-f.id:mask[f.id]),0));
    }
    return mask.includes(3);
  }
  function payload(s,side=0){
    const {tops,ids}=columns(s);
    const xs=tops.map((t,x)=>x).filter(x=>s.job.gap?
      x>=s.bases[0][1]&&x<s.bases[1][0]:tops[x]===s.height);
    const x=xs[side<0?0:side>0?xs.length-1:Math.floor(xs.length/2)];
    const i=ids[x],p=s.blocks[i];
    if(!p)return null;
    const top=p.cells.filter(pair=>pair[1]+1===tops[x]).map(pair=>pair[0]+.5);
    const center=top.reduce((a,b)=>a+b,0)/top.length;
    return {x:side||s.job.gap?x+.5:center,y:tops[x],weight:weather(s).cargo,i};
  }
  function trial(s){
    if(!s.ready)return null;
    const w=weather(s);
    const tests=[-1,1].map(sign=>stress(s,w.gust*sign,payload(s,w.sky==='偏载'?sign:0)));
    return tests[0].risk>tests[1].risk?tests[0]:tests[1];
  }
  // Release one failed joint at a time. Since members were placed from
  // above, earlier survivors can only stay put or descend. Relanding in
  // that order rebuilds all contact indices and cannot lift a later beam.
  // The tracks are also the animation source; a renderer never decides
  // which bridge spans or upper floors survive.
  function settle(s,report){
    const damage={report,waves:[],recovered:0,caught:0,pins:0};
    let moving=new Set();
    while(report.risk>=1){
      const before=s.blocks,tracks=[],caught=new Set();
      s.blocks=[];s.height=0;
      for(const [i,p] of before.entries()){
        const q=i===report.i?null:landing(s,p.k,p.r,p.x,p.pin);
        if(!q||q.lost){
          s.stock[p.k]++;damage.recovered++;
          if(p.pin){
            if(p.lost)s.pins++; // In open air the riveter never fired.
            else damage.pins++;
          }
          tracks.push({to:null,index:-1});
          continue;
        }
        if(q.y<p.y){
          if(q.pin){q.pin=false;damage.pins++}
          caught.add(q);
        }else if(moving.has(p))caught.add(q);
        tracks.push({to:q,index:s.blocks.length});
        s.blocks.push(q);
        s.height=Math.max(s.height,q.y+q.h);
      }
      moving=caught;
      damage.waves.push({before,report,tracks});
      // The test hoist retracts its cargo on failure. Keep the same gust
      // while the remaining joints pick up their redistributed loads.
      report=stress(s,report.wind);
    }
    damage.caught=moving.size;
    s.damage=damage;
    s.report=report;
    s.ready=meets(s);
    s.status='build';
  }
  function proof(s){
    if(s.status!=='build'||!s.ready||s.id===endless)return false;
    s.damage=null;s.report=trial(s);
    if(s.report.risk>=1){
      record(s,['test']);
      settle(s,s.report);
    }else{
      s.status='won';
      s.stars=1+Number(s.blocks.length<=s.job.par)+Number(s.report.risk<=.80);
    }
    return true;
  }
  function preview(s,k,r,x,pin=false){
    if(s.status!=='build'||!int(k,woods.length-1)||!s.stock[k]||typeof pin!=='boolean'||(pin&&!s.pins))return null;
    const p=landing(s,k,r,x,pin);
    if(!p)return null;
    const {wind}=weather(s);
    const blocks=[...s.blocks,p],height=Math.max(s.height,p.y+p.h);
    const next={...s,blocks,height};
    next.ready=meets(next);
    const impact=stress(next,wind);
    const test=s.id===endless&&blocks.length===nextTest(s)&&impact.risk<1?trial(next):null;
    const report=test&&test.risk>impact.risk?test:impact;
    return {blocks,height,ready:next.ready,report,test,impact};
  }
  function place(s,k,r,x,pin=false){
    const plan=preview(s,k,r,x,pin);
    if(!plan)return false;
    record(s,[k,r,x,pin]);s.stock[k]--;if(pin)s.pins--;
    s.blocks=plan.blocks;s.height=plan.height;s.ready=plan.ready;
    s.damage=null;s.report=plan.report;
    if(s.report.risk>=1)settle(s,s.report);
    else if(plan.test)s.status=s.level===15?'won':'supply';
    return true;
  }
  function canLift(s,i){
    if(!int(i,s.blocks.length-1))return false;
    const b=s.blocks[i];
    // The crane needs a clear vertical path, even through an arch.
    return !s.blocks.slice(i+1).some(p=>p.x<b.x+b.w&&p.x+p.w>b.x);
  }
  function service(s,action,i){
    if(s.status!=='build'||!int(i,s.blocks.length-1))return false;
    const b=s.blocks[i],wind=s.report.wind??0;
    if(action==='pin'){
      if(b.pin||s.pins<1)return false;
      s.blocks=s.blocks.map((p,j)=>i===j?{...p,pin:true}:p);
      s.pins--;
    }else if(action==='lift'){
      if(!canLift(s,i))return false;
      s.stock[b.k]++;if(b.pin)s.pins++;
      s.blocks=s.blocks.filter((_,j)=>j!==i).map(p=>({...p,
        feet:p.feet.map(f=>({...f,id:f.id>i?f.id-1:f.id}))}));
      s.height=Math.max(0,...s.blocks.map(p=>p.y+p.h));
    }else return false;
    record(s,[action,i]);s.damage=null;
    s.report=stress(s,wind);s.ready=meets(s);
    // Removing a counterweight can actually destabilize a cantilever.
    if(s.report.risk>=1)settle(s,s.report);
    return true;
  }
  function previewService(s,action,i){
    const copy={...s,stock:s.stock.slice(),moves:s.moves.slice()};
    return service(copy,action,i)?copy:null;
  }
  function supply(s,choice){
    if(s.status!=='supply'||!int(choice,1))return false;
    const pack=supplies[choice];
    s.stages.push([choice,layout(s)]);
    s.stock=s.stock.map((v,i)=>v+pack[2][i]);
    s.pins+=pack[3];record(s,[choice]);s.level++;s.status='build';
    if(s.blocks.length===10){
      s.altitude+=s.height;s.height=0;s.blocks=[];s.report={risk:0};s.ready=false;
      if(s.level>=6)s.bases=[[6,10]];
    }else{
      // The new section starts in calm air after the proof weight lifts.
      s.report=stress(s,0);
    }
    return true;
  }
  // The salvage net makes a run unbounded in length. Keep a sliding undo
  // journal. Its anchor contains member recipes (never y or contact ids)
  // and the actual proof decks, so loading still checks geometry, cargo,
  // inventory and every awarded supply. Old command-only saves still load.
  function layout(s){return s.blocks.map(p=>[p.k,p.r,p.x,p.pin])}
  function record(s,move){
    s.moves.push(move);
    if(s.moves.length<256)return;
    let cut=160;
    let prefix=replay(s.id,s.kit,s.moves.slice(0,cut),s.anchor);
    if(prefix.status==='supply')prefix=replay(s.id,s.kit,s.moves.slice(0,--cut),s.anchor);
    s.anchor={stages:prefix.stages,layout:layout(prefix),pins:prefix.pins,wind:prefix.report.wind??0};
    s.moves=s.moves.slice(cut);
  }
  function rebuild(s,rows){
    if(!Array.isArray(rows)||rows.length>32)return false;
    // A five-piece platform can be reworked after taking its supply.
    for(const p of s.blocks){s.stock[p.k]++;if(p.pin)s.pins++}
    s.blocks=[];s.height=0;
    for(const m of rows){
      if(!Array.isArray(m)||m.length!==4||!int(m[0],woods.length-1)||typeof m[3]!=='boolean')return false;
      const p=landing(s,...m);
      if(!p||p.lost||!s.stock[p.k]||(p.pin&&!s.pins))return false;
      s.stock[p.k]--;if(p.pin)s.pins--;
      s.blocks.push(p);s.height=Math.max(s.height,p.y+p.h);
    }
    s.ready=meets(s);
    return true;
  }
  function restore(s,a){
    if(!Array.isArray(a.stages)||a.stages.length>(s.id===endless?15:0))return false;
    for(const stage of a.stages){
      if(!Array.isArray(stage)||stage.length!==2||!int(stage[0],1))return false;
      if(!rebuild(s,stage[1])||s.blocks.length!==nextTest(s)||!s.ready||trial(s).risk>=1)return false;
      s.status='supply';supply(s,stage[0]);
    }
    if(!rebuild(s,a.layout)||!int(a.pins,s.pins)||!Number.isFinite(a.wind)||Math.abs(a.wind)>weather(s).gust)return false;
    if(s.id===endless&&s.blocks.length>=nextTest(s))return false;
    s.pins=a.pins;s.moves=[];
    s.report=stress(s,a.wind);
    if(s.report.risk>=1)return false;
    s.anchor=a;
    return true;
  }
  function replay(id,kit,moves,anchor=null){
    if(!Array.isArray(moves)||moves.length>256)return null;
    const s=create(id,kit);
    if(anchor!==null&&!restore(s,anchor))return null;
    for(const m of moves){
      if(!Array.isArray(m))return null;
      if(m.length===1&&m[0]==='test'){
        if(!proof(s)||!s.damage)return null;
      }else if(m.length===2){
        if(!service(s,...m))return null;
      }else if(!(m.length===1?supply(s,m[0]):m.length===4&&place(s,...m)))return null;
    }
    return s;
  }
  function undo(s){
    const moves=s.moves.slice();
    if(moves.at(-1)?.length===1&&int(moves.at(-1)[0],1))moves.pop();
    if(!moves.length)return null;
    moves.pop();
    return replay(s.id,s.kit,moves,s.anchor);
  }
  const pack=s=>({id:s.id,kit:s.kit,moves:s.moves.map(m=>m.slice()),...(s.anchor?{anchor:s.anchor}:{})});
  function unpack(v){
    if(!v||!int(v.id,endless)||!int(v.kit,3))return null;
    return replay(v.id,v.kit,v.moves,v.anchor);
  }
  function progress(raw){
    const out={blueprints:{},runs:{},best:0,kit:0,mute:false};
    try{
      if(typeof raw!=='string'||raw.length>150000)return out;
      const src=JSON.parse(raw);
      if(!src||typeof src!=='object')return out;
      out.mute=src.mute===true;
      out.best=int(src.best,480)?src.best:0;
      for(let i=0;i<=endless;i++){
        const win=unpack(src.blueprints?.[i]);
        if(win?.id===i&&proof(win)&&win.status==='won')out.blueprints[i]={...pack(win),stars:win.stars,risk:win.report.risk};
        const run=unpack(src.runs?.[i]);
        if(run?.id===i&&['build','supply'].includes(run.status))out.runs[i]=pack(run);
      }
      if(int(src.kit,3)&&stars(out)>=needs[src.kit])out.kit=src.kit;
      if(int(src.recent,endless)&&out.runs[src.recent])out.recent=src.recent;
    }catch{}
    return out;
  }
  function stars(data){
    return Object.values(data.blueprints).reduce((a,v)=>a+(v.id>=3?v.stars:0),0);
  }
  function unlocked(data,i){
    if(i<6||i===endless)return true;
    const start=3*Math.floor(i/3)-3;
    return [0,1,2].filter(j=>data.blueprints[start+j]).length>=2;
  }
  return {width,woods,islands,kits,perks,needs,jobs,endless,supplies,shape,create,weather,landing,stress,filled,
    meets,payload,trial,proof,place,preview,canLift,service,previewService,nextTest,supply,replay,undo,pack,unpack,progress,stars,unlocked};
})();
if(typeof module!=='undefined')module.exports=StackEngine;
