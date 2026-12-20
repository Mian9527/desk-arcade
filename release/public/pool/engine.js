'use strict';
(function (root) {
  const W=1000,H=500,R=12,D=24,DT=1/300;
  const pockets=[[0,0],[500,0],[1000,0],[0,500],[500,500],[1000,500]];
  const cloths=[
    {name:'青玉台',detail:'标准袋口 · 均衡台速',drag:226,bounce:.81,size:1,color:'#117966'},
    {name:'深海台',detail:'窄袋 · 快台呢 · 强反弹',drag:178,bounce:.88,size:.91,color:'#136387'},
    {name:'赤霞台',detail:'宽袋 · 慢台呢 · 弱反弹',drag:277,bounce:.74,size:1.09,color:'#93394c'}
  ];
  // Coordinates are ball centres in cloth units. A short drill owns the solids.
  const drills=[
    ['最后一颗','白球、黑八、右上底袋在同一直线上。中杆轻推。',1,[[0,500,300],[8,770,138]]],
    ['留在原地','先送黄球进右上袋，用中杆停球，再切黑八。',2,[[0,280,360],[1,560,220],[8,533,120],[11,770,374]]],
    ['绕过蓝墙','切蓝球进上方中袋。用满高杆跟进，避开花色。',3,[[0,184,338],[2,427,153],[8,764,240],[10,540,218],[13,670,349]]],
    ['借力过桥','对准红球中心，用 45% 力度借红球送黄球进右上袋。',4,[[0,240,380],[3,520,240],[1,760,120],[8,693,359],[14,362,146]]],
    ['窄门','深海台上连续清掉三颗全色。先看落点，再选球序。',5,[[0,277,305],[5,423,145],[6,754,375],[7,839,137],[8,289,181],[13,586,256],[12,145,240]]]
  ];
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const group=n=>n===8||!n?0:n<8?1:2;
  const get=(balls,n)=>balls.find(b=>b.n===n);
  const cap=(i,t)=>(i%3===1?23:27)*cloths[t].size;
  const copy=o=>JSON.parse(JSON.stringify(o));
  function rack(seed=1) {
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const a=[1,2,3,4,5,6,7,9,10,11,12,13,14,15];
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];
    }
    const left=a.pop(),right=a.splice(a.findIndex(n=>group(n)!==group(left)),1)[0];
    const balls=[{n:0,x:250,y:250}];
    for(let i=0;i<5;i++) for(let j=0;j<=i;j++){
      const n=i===2&&j===1?8:i===4&&j===0?left:i===4&&j===4?right:a.pop();
      balls.push({n,x:750+i*20.84,y:250+(j-i/2)*24.06});
    }
    return balls;
  }
  function create(mode='match',level=1,idx=0,seed=Date.now()>>>0){
    const puzzle=mode==='drill';
    return {v:1,mode,level,idx,seed,t:puzzle&&idx===4?1:0,turn:0,
      groups:puzzle?[1,2]:[0,0],score:[0,0],shots:0,run:0,best:0,
      breaking:!puzzle&&mode!=='practice',hand:false,winner:-1,reason:'',
      balls:puzzle?drills[idx][3].map(([n,x,y])=>({n,x,y})):rack(seed)};
  }
  function next(s,t){
    if(s.mode!=='tour'||s.winner<0||Math.max(...s.score)>=3||![1,2].includes(t))return null;
    const round=s.score[0]+s.score[1];
    return {...create('tour',Math.min(2,Math.floor(round/2)+1),0,(s.seed+1)>>>0),
      score:s.score.slice(),turn:round%2,t};
  }
  function targets(s){
    const g=s.groups[s.turn];
    const normal=s.balls.filter(b=>group(b.n)&&(!g||group(b.n)===g));
    return normal.length?normal:s.balls.filter(b=>b.n===8);
  }
  function validSpot(balls,n,x,y,t=0){
    return x>=R&&x<=W-R&&y>=R&&y<=H-R&&
      pockets.every(([a,b],i)=>Math.hypot(x-a,y-b)>cap(i,t)+1)&&
      balls.every(b=>b.n===n||Math.hypot(b.x-x,b.y-y)>=D+.02);
  }
  function free(balls,n,t,x=250,y=250){
    for(let k=0;k<45;k++){
      for(let i=0;i<=k*8;i++){
        const a=i*Math.PI/Math.max(1,4*k),p=x+k*13*Math.cos(a),q=y+k*13*Math.sin(a);
        if(validSpot(balls,n,p,q,t))return {n,x:p,y:q};
      }
    }
  }
  function place(s,n,x,y){
    const b=get(s.balls,n);
    if(!b||!(s.mode==='practice'||n===0&&(s.hand||s.breaking&&x<=250))||
      s.winner!==-1||!validSpot(s.balls,n,x,y,s.t))return false;
    Object.assign(b,{x,y});return true;
  }
  // Four horizontal and two vertical cushion segments, rounded noses at the jaws.
  function rails(t){
    const c=31*cloths[t].size,m=27*cloths[t].size;
    const result=[];
    for(const y of [0,H])for(const [l,h] of [[c,500-m],[500+m,W-c]])
      result.push([l,y,h,y]);
    for(const x of [0,W])result.push([x,c,x,H-c]);
    return result;
  }
  const boundaries=cloths.map((_,i)=>rails(i));
  function pocketAt(x,y,t){
    if(x<36||x>W-36||y<36||y>H-36){
      for(let i=0;i<6;i++){
        const [a,b]=pockets[i];
        if((x-a)**2+(y-b)**2<=cap(i,t)**2)return i;
      }
    }
    return -1;
  }
  function wall(x,y,t){
    if(x>=R&&x<=W-R&&y>=R&&y<=H-R)return null;
    for(const [l,u,h,v] of boundaries[t]){
      const dx=x-clamp(x,l,h),dy=y-clamp(y,u,v),d=Math.hypot(dx,dy);
      if(d<R&&d>0)return {nx:dx/d,ny:dy/d,depth:R-d};
    }
    return null;
  }
  function start(s,input){
    const balls=s.balls.map(b=>({...b,vx:0,vy:0}));
    const cue=get(balls,0),a=Number.isFinite(input.a)?input.a:0;
    const power=clamp(Number(input.p)||.5,.035,1),speed=85+2130*power;
    cue.vx=Math.cos(a)*speed;cue.vy=Math.sin(a)*speed;
    return {balls,t:s.t,first:-1,down:[],cushion:false,rails:new Set(),age:0,done:false,
      follow:clamp(Number(input.y)||0,-1,1),side:clamp(Number(input.x)||0,-1,1)};
  }
  function step(m,sound){
    if(m.done)return;
    const table=cloths[m.t],balls=m.balls;
    m.age++;let moving=false;
    for(const b of balls){
      if(b.out||!(b.vx||b.vy))continue;
      b.x+=b.vx*DT;b.y+=b.vy*DT;
      const hole=pocketAt(b.x,b.y,m.t);
      if(hole!==-1||b.x<0||b.y<0||b.x>W||b.y>H){
        b.out=true;m.down.push({n:b.n,hole});sound?.('drop',1,b);continue;
      }
      const w=wall(b.x,b.y,m.t);
      if(w){
        const {nx,ny,depth}=w,vin=-(nx*b.vx+ny*b.vy);
        b.x+=nx*depth;b.y+=ny*depth;
        if(vin>0){
          const spin=b.n===0?-m.side*vin*.31:0;
          b.vx+=nx*(1+table.bounce)*vin-ny*spin;
          b.vy+=ny*(1+table.bounce)*vin+nx*spin;
          if(!b.n)m.side*=.48;
          if(m.first>=0){m.cushion=true;if(b.n)m.rails.add(b.n)}
          if(vin>35)sound?.('rail',vin/1500,b);
        }
      }
    }
    for(let i=0;i<balls.length;i++){
      const a=balls[i];if(a.out)continue;
      for(let j=i+1;j<balls.length;j++){
        const b=balls[j];if(b.out)continue;
        const dx=b.x-a.x,dy=b.y-a.y;
        if(dx>D||dx<-D||dy>D||dy<-D)continue;
        const d2=dx*dx+dy*dy;if(d2>=D*D||!d2)continue;
        const d=Math.sqrt(d2),nx=dx/d,ny=dy/d;
        const dv=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
        const shift=(D-d)*.50001;
        a.x-=nx*shift;a.y-=ny*shift;b.x+=nx*shift;b.y+=ny*shift;
        if(dv<=0)continue;
        const impulse=dv*.982;
        a.vx-=nx*impulse;a.vy-=ny*impulse;b.vx+=nx*impulse;b.vy+=ny*impulse;
        if(m.first<0&&(!a.n||!b.n)){
          m.first=a.n||b.n;
          const cue=a.n?b:a;
          const english=(a.n?-1:1)*dv*m.follow*.52*Math.exp(-m.age*DT*.48);
          cue.vx+=nx*english;cue.vy+=ny*english;
        }
        if(dv>30)sound?.('hit',dv/1700,b);
      }
    }
    for(const b of balls){
      if(b.out)continue;
      const speed=Math.hypot(b.vx,b.vy);
      if(speed<=table.drag*DT){b.vx=b.vy=0;continue}
      const drag=1-DT*(table.drag/speed+.09);
      b.vx*=drag;b.vy*=drag;moving=true;
    }
    m.done=!moving||m.age>3300;
    if(m.done){
      // Resolve residual overlap after a tightly packed break or frozen rail contact.
      for(let pass=0;pass<12;pass++)for(const b of balls){
        if(b.out)continue;
        b.x=clamp(b.x,R,W-R);b.y=clamp(b.y,R,H-R);
        for(const other of balls){
          if(other===b||other.out)continue;
          const d=distance(b,other);
          if(d<D&&d>0){
            const k=(D-d+.0001)/d*.5;
            b.x+=(b.x-other.x)*k;b.y+=(b.y-other.y)*k;
          }
        }
      }
    }
  }
  function simulate(s,input){
    const m=start(s,input);while(!m.done)step(m);return m;
  }
  // Practice only. Sample the same solver as a real shot, including secondary contacts.
  function trace(s,input){
    const m=start(s,input),cue=get(m.balls,0);
    const path=[{x:cue.x,y:cue.y}];
    let wasHit=false;
    while(!m.done&&!cue.out){
      step(m);
      if(m.age%6===0||m.done||cue.out||(!wasHit&&m.first>=0)){
        path.push({x:cue.x,y:cue.y});wasHit=m.first>=0;
      }
    }
    return {path,scratch:!!cue.out};
  }
  function settle(s,m){
    const a=s.turn,other=1-a,legal=targets(s).map(b=>b.n),g=s.groups[a];
    const sunk=m.down.map(b=>b.n),score=s.score.slice(),groups=s.groups.slice();
    const balls=m.balls.filter(b=>!b.out).map(({n,x,y})=>({n,x,y}));
    const black=sunk.includes(8),scratch=sunk.includes(0);
    let foul=scratch?'白球落袋':m.first<0?'没有碰到球':
      !s.breaking&&!legal.includes(m.first)?'首碰目标错误':
      !sunk.length&&(s.breaking?m.rails.size<4:!m.cushion)?
        (s.breaking?'开球未达四球碰库':'碰球后未碰库或进球'):'';
    let winner=-1,turn=a,reason='',hand=false;
    if(s.mode==='practice'){
      foul='';for(const n of [8,0])if(sunk.includes(n))balls.push(free(balls,n,s.t,n?750:250));
      reason=black?'黑八已复位':scratch?'白球已复位':'可自由摆球';
    }else if(black&&!s.breaking){
      winner=!foul&&legal[0]===8?a:other;
      reason=winner===a?'合法打进黑八':(foul||'未单独清台')+'，黑八判负';
    }else{
      if(black)balls.push(free(balls,8,s.t,750));
      if(!foul&&!g&&!s.breaking){
        const set=group(sunk.find(n=>group(n)));
        if(set){groups[a]=set;groups[other]=3-set}
      }
      const keep=!foul&&sunk.some(n=>n&&(s.breaking||group(n)===groups[a]));
      if(foul){
        turn=other;hand=true;reason=foul+'，对方自由球';
      }else{
        if(!keep)turn=other;
        reason=(black?'黑八复位 · ':'')+(keep?'进球，继续击球':'交换球权');
      }
      if(s.mode==='drill'&&(foul||s.shots+1>=drills[s.idx][2])){
        winner=1;reason=foul||'杆数用尽';
      }
      if(s.mode==='drill')turn=0;
    }
    if(!get(balls,0))balls.unshift(free(balls,0,s.t));
    if(s.mode==='drill'||winner!==-1)hand=false;
    if(winner!==-1)score[winner]++;
    const count=sunk.filter(n=>n&&(s.breaking||group(n)===groups[a]||n===8&&winner===a)).length;
    const streak=foul||winner===other?0:s.run+count;
    return {...s,shots:s.shots+1,breaking:false,score,groups,balls,turn,hand,winner,reason,
      run:turn===a&&count?streak:0,best:Math.max(s.best,streak)};
  }
  // Project a centre ray to the first contact, then a single reflected/deflected path.
  function ray(s,origin,ux,uy,skip,limit=1300){
    let hit=null,len=limit;
    for(const b of s.balls){
      if(skip.includes(b.n))continue;
      const x=b.x-origin.x,y=b.y-origin.y,d=x*ux+y*uy,c=x*uy-y*ux;
      if(d<0||Math.abs(c)>=D)continue;
      const t=Math.max(0,d-Math.sqrt(D*D-c*c));
      if(t<len){hit=b;len=t}
    }
    for(let i=0;i<len;i+=2){
      const x=origin.x+ux*i,y=origin.y+uy*i;
      if(pocketAt(x,y,s.t)!==-1||x<0||y<0||x>W||y>H)return {x,y};
      const w=wall(x,y,s.t);
      if(w)return {x,y,w};
    }
    return {x:origin.x+ux*len,y:origin.y+uy*len,hit};
  }
  function preview(s,input){
    const cue=get(s.balls,0),u=Math.cos(input.a),v=Math.sin(input.a);
    const end=ray(s,cue,u,v,[0]),b=end.hit,w=end.w;
    let target,after,dx,dy;
    if(b){
      const nx=(b.x-end.x)/D,ny=(b.y-end.y)/D,dot=u*nx+v*ny;
      target=ray(s,b,nx,ny,[0,b.n]);
      dx=u-dot*nx*(.982-input.y*.47);dy=v-dot*ny*(.982-input.y*.47);
    }else if(w){
      const dot=-(w.nx*u+w.ny*v);
      dx=u+dot*(w.nx*(1+cloths[s.t].bounce)+w.ny*input.x*.31);
      dy=v+dot*(w.ny*(1+cloths[s.t].bounce)-w.nx*input.x*.31);
    }
    const d=Math.hypot(dx,dy);
    if(d>.025)after=ray(s,{x:end.x+dx/d*3,y:end.y+dy/d*3},dx/d,dy/d,[0,b?.n],Math.min(520,2100*input.p*d));
    return {end,target,after};
  }
  function clear(s,a,b,skip){
    const l=distance(a,b),u=(b.x-a.x)/l,v=(b.y-a.y)/l;
    return s.balls.every(c=>{
      if(skip.includes(c.n))return true;
      const d=clamp((c.x-a.x)*u+(c.y-a.y)*v,0,l);
      return Math.hypot(c.x-a.x-u*d,c.y-a.y-v*d)>=D-.04;
    });
  }
  function options(s,relocate=false){
    const cue=get(s.balls,0),plans=[];
    for(const b of targets(s)){
      for(const [x,y] of pockets){
        const h={x,y},l=distance(b,h),dx=(x-b.x)/l,dy=(y-b.y)/l;
        if(!clear(s,b,h,[0,b.n]))continue;
        const ghost={x:b.x-D*dx,y:b.y-D*dy};
        if(!validSpot(s.balls.filter(c=>c.n!==b.n),0,ghost.x,ghost.y,s.t))continue;
        let c=cue;
        if(relocate&&s.hand){
          for(const r of [135,75,30]){
            const a={x:ghost.x-r*dx,y:ghost.y-r*dy};
            if(validSpot(s.balls,0,a.x,a.y,s.t)&&clear(s,a,ghost,[0,b.n])){c=a;break}
          }
        }
        const d=distance(c,ghost),cos=((ghost.x-c.x)*dx+(ghost.y-c.y)*dy)/d;
        if(!(cos>.29)||!clear(s,c,ghost,[0,b.n]))continue;
        const speed=Math.sqrt(2*cloths[s.t].drag*(d+(l+105)/(cos*cos)));
        if(speed>1980)continue;
        plans.push({a:Math.atan2(ghost.y-c.y,ghost.x-c.x),p:clamp((speed*1.13-85)/2130,.145,.92),
          x:0,y:0,n:b.n,c,quality:cos*1.7-d/1080-l/1700});
      }
    }
    return plans.sort((a,b)=>b.quality-a.quality);
  }
  function hint(s){
    const c=get(s.balls,0);
    if(!s.breaking){
      const plan=options(s)[0];if(plan)return plan;
    }
    const list=targets(s).sort((a,b)=>distance(a,c)-distance(b,c));
    const b=list.find(b=>clear(s,c,b,[0,b.n]))||list[0];
    return {a:Math.atan2(b.y-c.y,b.x-c.x),p:s.breaking ? 0.94 : .36,x:0,y:0,n:b.n,c};
  }
  function bot(s,rng=Math.random){
    const level=s.level,noise=()=>((rng()+rng())-1)*[.055,.023,.007][level];
    if(s.breaking){
      const plan=hint(s);plan.a+=noise()*.34;return plan;
    }
    const plans=options(s,true).slice(0,[1,3,5][level]),c=get(s.balls,0);
    const possible=targets(s).sort((a,b)=>distance(a,c)-distance(b,c));
    // Safety play and kick shots off a long or short cushion.
    if(!plans.length||level>0){
      for(const b of possible){
        for(const [x,y] of [[b.x,b.y],[b.x,D-b.y],[b.x,2*H-D-b.y],[D-b.x,b.y],[2*W-D-b.x,b.y]]){
          const a=Math.atan2(y-c.y,x-c.x),v=preview(s,{a,p:.6,x:0,y:0});
          if((v.end.hit||v.after?.hit)?.n!==b.n)continue;
          plans.push({a,p:clamp(.21+Math.hypot(x-c.x,y-c.y)/2650,.31,.76),x:0,y:0,c,n:b.n,quality:-2});
          if(level===0||plans.length>7)break;
        }
        if(plans.length>=[1,5,8][level])break;
      }
    }
    if(!plans.length)plans.push(hint(s));
    let best=-Infinity,choice=plans[0];
    for(const p of plans){
      const temp=copy(s);Object.assign(get(temp.balls,0),p.c);
      for(const y of level===2&&p.quality>0?[0,-.45,.5]:[0]){
        const m=simulate(temp,{...p,y}),u=settle(temp,m);
        const still=u.turn===s.turn;
        const potential=level?options(u)[0]?.quality:0;
        const val=u.winner!==-1?(u.winner===s.turn?200:-200):
          (u.hand?-30:still?35:-3)+(still?1:-1)*((potential??-1)*2)+rng()*.7;
        if(val>best){best=val;choice={...p,y}}
        if(level===0||best>=200)break;
      }
      if(level===0||best>=200)break;
    }
    return {...choice,a:choice.a+noise()};
  }
  function validState(s){
    if(!s||s.v!==1||!['drill','match','tour','duo','practice'].includes(s.mode)||
       ![0,1,2].includes(s.level)||![0,1,2].includes(s.t)||![0,1].includes(s.turn)||
       ![-1,0,1].includes(s.winner)||!Number.isInteger(s.idx)||!drills[s.idx]||
       typeof s.reason!=='string'||s.reason.length>90||typeof s.hand!=='boolean'||typeof s.breaking!=='boolean'||
       ![s.run,s.best,s.shots,s.seed].every(i=>Number.isSafeInteger(i)&&i>=0&&i<=4294967295)||
       !Array.isArray(s.groups)||s.groups.length!==2||!['00','12','21'].includes(s.groups.join(''))||
       !s.groups.every(Number.isInteger)||!Array.isArray(s.score)||s.score.length!==2||
       !s.score.every(i=>Number.isInteger(i)&&i>=0&&i<=3)||!Array.isArray(s.balls)||s.balls.length>16||
       new Set(s.balls.map(b=>b?.n)).size!==s.balls.length||!get(s.balls,0)||
       (!get(s.balls,8)&&s.winner===-1))return false;
    if(s.mode==='drill'&&(s.turn!==0||s.groups[0]!==1||s.breaking||s.hand||
       s.shots>drills[s.idx][2]||!s.shots&&!get(s.balls,drills[s.idx][3][1][0])))return false;
    if(s.mode==='practice'&&(s.turn||s.winner!==-1||s.hand||s.breaking))return false;
    if(s.breaking&&(s.shots||s.hand||s.balls.length!==16||s.balls[0].n!==0))return false;
    if(s.mode!=='tour'&&s.score[0]+s.score[1]!==Number(s.winner>=0))return false;
    if(s.winner===-1&&s.score.includes(3)||s.winner!==-1&&!s.score[s.winner])return false;
    return s.balls.every(b=>b&&Object.keys(b).length===3&&Number.isInteger(b.n)&&b.n>=0&&b.n<=15&&
      Number.isFinite(b.x)&&b.x>=R-.2&&b.x<=W-R+.2&&Number.isFinite(b.y)&&b.y>=R-.2&&b.y<=H-R+.2&&
      s.balls.every(c=>c===b||distance(b,c)>=D-.3));
  }
  function restore(json){
    try{
      if(typeof json!=='string'||json.length>16000)return null;
      const s=JSON.parse(json);return validState(s)?s:null;
    }catch{return null}
  }
  const api={W,H,R,DT,cloths,drills,pockets,cap,rails,group,get,copy,validSpot,place,free,
    create,next,targets,start,step,simulate,trace,settle,preview,options,hint,bot,restore};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Pool=api;
})(globalThis);
