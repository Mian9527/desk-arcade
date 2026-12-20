'use strict';

// Motion is sampled in grid units, relative to each body's bottom centre.
// A single clock drives the crane, moving contact points, sound and salvage.
// Nothing in the solver depends on frame rate or on how often we draw.
const StackMotion=(()=>{
  const E=typeof module!=='undefined'?require('./engine.js'):StackEngine;
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const ease=t=>t*t*(3-2*t);
  const fallTime=h=>clamp(Math.sqrt(2*Math.max(0,h)/76),.16,.55);
  const mass=b=>E.woods[b.k].mass*b.cells.length;
  const still=()=>({dx:0,dy:0,angle:0,alpha:1});
  function pivot(p,b,x,y,a){
    const dx=b.x+b.w/2-x,dy=b.y-y;
    p.dx+=(Math.cos(a)-1)*dx+Math.sin(a)*dy;
    p.dy-=Math.sin(a)*dx+(1-Math.cos(a))*dy;
    p.angle+=a;
  }
  // Compute a small elastic response about real contact points. The kick
  // travels down the loaded branch. Displacement travels back up, so two
  // separate islands don't bounce together when only one takes a hit.
  function flex(blocks,report,t,hit=null){
    const poses=[],energy=blocks.map(()=>0);
    if(hit&&hit.dt>=0&&hit.dt<.85){
      energy[hit.i]=hit.power;
      for(let i=blocks.length-1;i>=0;i--){
        for(const [foot,fraction] of report.checks?.[i]?.pairs||[]){
          if(foot.id>=0)energy[foot.id]+=energy[i]*fraction*.78;
        }
      }
    }
    for(const [i,b] of blocks.entries()){
      const p=still(),check=report.checks?.[i];
      poses.push(p);
      if(!check)continue;
      const span=b.feet.at(-1).x-b.feet[0].x;
      let inherited=0;
      for(const foot of b.feet){
        if(foot.id<0)continue;
        const parent=blocks[foot.id],q=poses[foot.id];
        const arm=foot.x-parent.x-parent.w/2;
        const a=q.angle/b.feet.length;
        p.dx+=q.dx/b.feet.length+a*(foot.y-parent.y);
        p.dy+=q.dy/b.feet.length-a*arm;
        inherited+=a;
      }
      const lean=clamp((check.line-check.mid)/check.radius,-1,1);
      const softness=(b.pin?.44:1)/(1+.5*span);
      const breeze=(report.wind||0)/12;
      const load=clamp(check.risk);
      const sway=breeze*(.004+.007*Math.sin(3.5*t-b.y*.16))*(.3+load);
      const age=hit?.dt??0;
      const freq=(b.pin?40:31)/Math.sqrt(.65+check.v/25);
      const kick=energy[i]*Math.exp(-age*(b.pin?13:8))*Math.sin(age*freq);
      const angular=softness*(lean*(.012+.018*load)+sway+kick*(lean*.09+(hit?.side||0)*.045));
      const angle=clamp(angular+inherited*.8,-.12,.12);
      pivot(p,b,check.mid,check.y,angle);
      p.dy-=kick*.056*(b.pin?.48:1);
      p.dx=clamp(p.dx,-.26,.26);
      p.dy=clamp(p.dy,-.14,.14);
    }
    return poses;
  }
  // Each wave removes exactly one broken member, followed by any pieces
  // which have no ground under them. Caught members settle on a real foot.
  function wavePlan(wave){
    let duration=0;
    const tracks=wave.tracks.map(({to},i)=>{
      const b=wave.before[i],broken=wave.report.i===i;
      if(to&&to.y===b.y)return null;
      const delay=broken?0:.09+Math.min(.11,(i-wave.report.i)*.02);
      const height=to?b.y-to.y:Math.max(1,b.y+b.h+1);
      const kind=broken?wave.report.reason:to?'接住':'坠落';
      const span=kind==='落空'?.12:kind==='接住'?fallTime(height):clamp(.43+height*.022,.45,.74);
      duration=Math.max(duration,span+delay+(to?.08:0));
      return {delay,height,kind,span};
    });
    return {...wave,tracks,duration};
  }
  function plan(s,type,opts={}){
    const damage=s.damage,blocks=damage?.waves[0].before||s.blocks;
    const report=damage?.report||s.report;
    const b=blocks.at(-1);
    const drop=type==='fall',load=type==='test'?report:opts.test;
    const hand=drop?Math.max(b.y+.35,opts.from?.hand??(b.y+3)):0;
    const height=drop?hand-b.y:0;
    const impact=drop?fallTime(height):type==='lift'?.26:type==='pin'?.075:0;
    const startTest=load?impact+(drop?.13:0):null;
    const breakAt=load?startTest+.76:impact+(b?.lost?0:.085);
    const waves=(damage?.waves||[]).map(wavePlan);
    const total=waves.reduce((n,w)=>n+w.duration,0);
    const speed=Math.max(1,total/1.45);
    const end=damage?breakAt+total/speed+.075:load?startTest+1.04:impact+(drop?.165:.13);
    const power=drop?clamp(Math.sqrt(height)*mass(b)/9,.28,1.5):.68;
    const side=drop?Math.sign(b.cx-(b.feet[0]?.x??b.cx))||Math.sign(opts.wind||0):0;
    return {...opts,type,blocks,report,impact,hand,height,load,startTest,breakAt,
      waves,speed,end,power,side,wind:opts.wind??report.wind??0};
  }
  function topple(p,b,track,report,t){
    const u=clamp((t-track.delay)/track.span);
    if(!u)return;
    const dir=report.dir||1;
    if(track.kind==='接住'){
      const age=t-track.delay-track.span;
      p.dy-=track.height*u*u;
      if(age>0)p.dy+=Math.sin(Math.PI*clamp(age/.08))*.055;
      p.angle*=1-u;
      return;
    }
    const foot=dir>0?b.feet.at(-1):b.feet[0];
    if(track.kind==='倾覆'){
      // Roll around the outer corner until the centre passes the edge.
      const a=dir*(2.6*u*u+.22*u);
      pivot(p,b,foot.x+dir*.46,foot.y,Math.min(1,Math.abs(a))*dir);
      p.angle+=a-clamp(a,-1,1);
      p.dx+=dir*u*u*2.8;
      p.dy-=track.height*clamp((u-.28)/.72)**2;
    }else if(track.kind==='打滑'){
      p.dx+=dir*(u+u*u*3);p.angle+=dir*clamp((u-.4)/.6)**2*1.35;
      p.dy-=track.height*clamp((u-.29)/.71)**2;
    }else{
      p.dx+=dir*(track.kind==='压裂'?.36:1)*u;
      p.dy-=track.height*u*u;
      p.angle+=dir*(track.kind==='压裂'?.65:1.25)*u;
    }
    p.alpha=1-ease(clamp((u-.58)/.42));
  }
  function sample(s,t,a){
    if(!a)return {blocks:s.blocks,report:s.report,poses:flex(s.blocks,s.report,t)};
    const dt=t-a.at;
    let blocks=a.blocks,report=a.impactReport||a.report,hit=null,wave=null;
    let age=dt-a.breakAt;
    if(a.type==='fall'&&dt>=a.impact){
      hit={dt:dt-a.impact,i:blocks.length-1,power:a.power,side:a.side};
    }
    if(a.load&&dt>=a.startTest){
      report=a.load;
      if(dt>=a.startTest+.2){
        hit={dt:dt-a.startTest-.2,i:a.load.load.i,power:1.12,side:Math.sign(report.wind)};
      }
    }
    if(age>=0&&a.waves.length){
      age*=a.speed;
      for(const w of a.waves){
        if(age<w.duration){wave=w;break}
        age-=w.duration;
      }
      if(!wave)return {blocks:s.blocks,report:s.report,poses:flex(s.blocks,s.report,t)};
      blocks=wave.before;report=wave.report;
      if(wave!==a.waves[0])hit=null;
    }
    const poses=flex(blocks,dt<a.impact&&a.type==='fall'?a.previous||report:report,t,hit);
    const frame={poses,blocks,report,wave,age};
    if(a.type==='fall'&&dt<a.impact){
      const u=clamp(dt/a.impact),last=poses.at(-1);
      last.dy=a.height*(1-u*u);
      last.dx=(a.from?.dx||0)*(1-ease(u));
      last.angle=(a.from?.angle||0)*(1-u);
      frame.hook={x:blocks.at(-1).cx,y:a.hand+blocks.at(-1).h+.6+u*4,alpha:1-u};
    }
    if(a.load&&dt>=a.startTest){
      const u=dt-a.startTest;
      const lift=clamp((u-.72)/.27);
      if(lift<1)frame.cargo={...a.load.load,dy:2*(1-ease(clamp(u/.2)))+3*lift*lift,alpha:1-lift};
    }
    if(wave){
      wave.tracks.forEach((track,i)=>{
        if(track)topple(poses[i],blocks[i],track,report,age);
      });
    }
    return frame;
  }
  return {fallTime,flex,plan,sample};
})();
if(typeof module!=='undefined')module.exports=StackMotion;
