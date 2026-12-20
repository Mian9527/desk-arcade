'use strict';
(function (root, make) {
  const api = make();
  if (typeof module !== 'undefined') module.exports = api;
  else root.Cadence = api;
})(globalThis, () => {
  // Positions are twelfths of a quarter note. Pitch numbers are scale degrees.
  const songs = [
    ['檐下初晴','清脆木琴',96,48,'4/4',57,[0,2,4,7,9],[0,3,4,2,0,3,-1,0],
      '0 12 24 36|0 12 18 24 36|0 6 12 24 30 36|0 12 21 24 36 42',
      '0 2 3 5|6 5 3 2 1|2 3 5 7 6 5|3 2 1 0 -1 0'],
    ['蓝桥慢车','摇摆电钢',112,48,'4/4',53,[0,2,3,5,7,9,10],[0,3,5,4,0,2,3,-1],
      '0 8 12 20 24 36 44|0 12 20 28 32 36|0 8 16 24 32 36 44|0 8 12 24 28 36',
      '2 4 6 7 9 8 7|6 4 2 1 3 4|5 7 9 11 9 8 6|7 6 4 2 1 0'],
    ['纸舟汐','潮声拨弦',88,36,'6/8',60,[0,2,3,7,8],[0,-2,1,-1,0,2,3,-1],
      '0 6 12 18 30|0 12 18 24 30|0 6 9 18 24 27|0 6 12 18 24',
      '0 3 5 7 6|3 4 5 3 2|1 3 4 6 8 9|8 6 4 3 2'],
    ['五更钟','钟鸣贝斯',124,60,'5/4',50,[0,2,3,5,7,8,10],[0,1,-2,-1,0,4,3,1],
      '0 6 18 24 36 48 54|0 12 18 30 36 42 48|0 9 18 24 30 36 48|0 12 24 33 36 48 54',
      '0 4 5 7 9 6 4|3 2 4 7 8 7 5|4 7 9 11 12 9 7|6 4 2 0 1 3 2'],
    ['猫步穿街','碎拍琴键',108,42,'7/8',55,[0,1,4,5,7,8,10],[0,4,3,0,-2,1,3,4],
      '0 6 12 18 24 36|0 9 12 21 24 30 36|0 6 12 24 30 33|0 6 9 12 18 24 30',
      '7 8 7 4 6 5|4 6 8 9 11 9 8|7 4 3 5 6 4|3 4 5 7 8 6 4'],
    ['天台极光','霓虹合成器',142,48,'4/4',52,[0,2,4,6,7,9,11],[0,4,5,3,1,5,3,4],
      '0 6 9 18 24 30 36 42|0 6 12 21 24 33 36|0 6 12 18 24 27 30 36|0 9 12 18 24 30 36 42',
      '0 4 7 9 11 9 7 6|4 6 7 9 11 12 11|9 11 12 14 13 11 9 7|6 9 11 9 7 6 4 7']
  ].map(([name,style,bpm,size,meter,key,scale,chords,rhythm,tune],id) => ({
    id,name,style,bpm,size,meter,key,scale,chords,
    patterns:rhythm.split('|').map((s,i) => s.split(' ').map((p,j)=>[+p,+tune.split('|')[i].split(' ')[j]]))
  }));
  const mixes=['原奏','回声','摇摆','双灯','留白'];
  const levels=['入门','律动','急雨'];
  const colors=['#55f3e1','#a7bfff','#ff93ba','#ffb266'];
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const integer=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h;
  const freq=n=>440*2**((n-69)/12);
  function pitch(s,d) {
    const k=s.scale.length;
    return s.key+s.scale[(d%k+k)%k]+12*Math.floor(d/k);
  }
  function accents(s) {
    if(s.size===36) return [0,18];
    if(s.size===42) return [0,12,24];
    if(s.size===60) return [0,36];
    return [0,24];
  }
  // Hand-played reductions. In particular, dropping all the faster notes from a
  // swung melody loses the offbeat, and reducing 7/8 to quarters loses the turn.
  const easy=[
    [
      '0 12 24 36|0 12 24|0 12 24 36|0 12 18 24 36',
      '0 9 24 33|0 12 24 33|0 9 18 24|0 12 24 36',
      '0 8 24 32|0 16 24 40|0 8 24 40|0 16 24',
      '0 9 24 33|0 9 24|0 15 24 33|0 9 24 36',
      '0 24|0 24 36|0 12 24|0 24'
    ],[
      '0 8 24 36|0 12 24 32|0 8 16 24 36|0 12 24',
      '0 9 24 33|0 12 20 28 36|0 9 24 36|0 12 24 32',
      '0 16 24 40|0 8 24 32|0 8 16 24 40|0 16 24 32',
      '0 9 24 33|0 9 24 36|0 16 24 33|0 9 24',
      '0 24|0 12 24|0 24 36|0 12 24 32'
    ],[
      '0 12 18|0 18 24|0 9 18 27|0 18',
      '0 9 18|0 12 18 27|0 9 18 27|0 12 18',
      '0 12 18 30|0 6 18 24|0 12 18 24|0 6 18',
      '0 9 18 27|0 9 18|0 18 27|0 9 18 24',
      '0 18|0 18 24|0 9 18|0 18'
    ],[
      '0 15 24 36 48|0 12 24 36 48|0 9 18 36 48|0 12 24 36',
      '0 9 18 36 45|0 12 24 36 45|0 9 24 36 48|0 12 24 36 48',
      '0 8 24 36 44|0 16 24 36 52|0 8 24 36 52|0 16 24 36',
      '0 9 24 36 45|0 9 18 36 45|0 18 36 45|0 9 21 36 45',
      '0 18 36|0 12 36 48|0 24 36|0 18 36 48'
    ],[
      '0 12 24|0 12 24 33|0 12 24|0 9 24',
      '0 12 24 33|0 9 24|0 12 24 33|0 12 24',
      '0 8 24 32|0 16 24|0 8 24|0 12 24 32',
      '0 9 24 33|0 12 24 33|0 9 24|0 12 24',
      '0 24|0 12 24|0 24 33|0 12 24'
    ],[
      '0 9 24 36|0 12 24 33|0 12 24 36|0 9 24',
      '0 9 24 33|0 12 24 33|0 9 18 30 39|0 9 24',
      '0 8 24 32|0 16 24 40|0 8 16 24 32|0 16 24',
      '0 9 24 33|0 9 24|0 15 24 33|0 9 24 36',
      '0 24|0 12 24 36|0 12 24|0 24 36'
    ]
  ].map(row=>row.map(line=>line.split('|').map(p=>p.split(' ').map(Number))));
  const phrases=[[0,1,2,3],[0,2,1,3],[2,1,2,0],[1,2,0,3]];
  function pattern(s,bar,mix) {
    const part=bar>>2,index=phrases[part][bar%4];
    const a=accents(s);
    const events=new Map();
    const put=(t,p)=>{if(t>=0&&t<s.size && !events.has(t)) events.set(t,p)};
    s.patterns[index].forEach(([t,p],i)=>{
      const degree=part===1?7-p:part===2?p+2:p;
      if(mix===4 && !a.includes(t) && i%2) return;
      if(!a.includes(t)){
        if(mix===2) t=Math.round(t/12-.5)*12+8;
        if(mix===3 && t%12===0) t-=3;
      }
      put(t,degree);
      if(mix===1&&i%2===0) put(t+(a.includes(t)&&bar%2===0?9:6),degree-2);
    });
    a.forEach(t=>put(t,t?4:0));
    if(mix===2) put(4,2);
    if(part===2&&mix!==4) put(s.size-6,5);
    if(bar===15) { for(const t of events.keys()) if(t>a.at(-1)) events.delete(t); events.set(a.at(-1),0) }
    return [...events].sort((a,b)=>a[0]-b[0]);
  }
  function thumbs(notes) {
    // One thumb per half. Alternate short runs and put a held chord on the
    // hand that just played, leaving the other thumb free for the answer.
    const handUntil=[-Infinity,-Infinity],laneUntil=handUntil.concat(handUntil);
    let previous=-Infinity,hand=-1;
    for(let i=0;i<notes.length;i++){
      const n=notes[i],t=n.time;
      const free=[0,1,2,3].filter(l=>t>=laneUntil[l]&&t>=handUntil[l>>1]);
      const choices=n.chord?[free.filter(l=>l<2),free.filter(l=>l>=2)]:[free];
      if(n.chord&&n.length&&hand===1&&t-previous<300){
        notes[i+1].length=n.length;n.length=0;
      }
      choices.forEach((slots,j)=>{
        const x=notes[i+j];
        if(!n.chord&&t-previous<300&&hand!==-1&&slots.some(l=>(l>>1)!==hand))
          slots=slots.filter(l=>(l>>1)!==hand);
        if(!slots.includes(x.lane))x.lane=slots[0]??x.lane;
        laneUntil[x.lane]=t+Math.max(2*windows[1][2]+4,x.length+windows[1][2]+25);
        handUntil[x.lane>>1]=t+x.length+95;
      });
      previous=t;hand=n.chord?-1:n.lane>>1;
      if(n.chord)i++;
    }
  }
  function chart({song=0,level=0,mix:baseMix=0,start=0,count=16,speed=1,parts=null,legacy=false}={}) {
    if(!integer(song,0,5)||!integer(level,0,2)||!integer(baseMix,0,4)||!integer(start,0,15)||!integer(count,1,16-start)||![.65,.8,1].includes(speed)) throw RangeError('谱面参数');
    if(parts!==null&&(!Array.isArray(parts)||parts.length!==4||!Array.from(parts).every(v=>integer(v,0,4))))throw RangeError('串烧段落');
    const s=songs[song],tick=5000/s.bpm, barMs=s.size*tick;
    const notes=[],music=[],beats=[],strong=accents(s);
    const sound=(kind,t,d,n,gain)=>music.push({kind,time:t*tick,duration:d*tick,freq:freq(n),gain});
    for(let b=start;b<start+count;b++){
      const base=(b-start)*s.size,root=s.chords[b%8],mix=parts?.[b>>2]??baseMix;
      const row=pattern(s,b,mix);
      if(level===2&&mix!==4&&b%4!==3){
        // In the last difficulty, answer the first strong beat with a rapid fill.
        const p=mix===2?4:3;
        for(const t of [p,2*p,3*p]) if(row.every(a=>Math.abs(a[0]-t)>=3)) row.push([t,2+t/p]);
        row.sort((a,b)=>a[0]-b[0]);
      }
      const pulse=s.size===36?18:12;
      for(let t=0;t<s.size;t+=pulse){
        const heavy=strong.includes(t);
        beats.push({time:(base+t)*tick,heavy,bar:b,first:t===0});
        sound(heavy?'kick':'snare',base+t,4,40,heavy?.30:.12);
        sound('bass',base+t,Math.min(pulse-1,s.size-t),pitch(s,root+(heavy?0:2))-24,.16);
      }
      for(let t=0;t<s.size;t+=6) {
        const swung=mix===2&&t%12===6&&s.size!==36?t+2:t;
        sound('hat',base+swung,2,89,t%12?.055:.028);
      }
      for(const d of [0,2,4]) sound('pad',base,s.size-.5,pitch(s,root+d)-12,.055);
      const simple=level===0&&!legacy;
      const pick=simple?easy[song][mix][phrases[b>>2][b%4]].filter(t=>
        (b%4!==3||(s.size-t)*tick>=2*windows[level][2]+30)&&(b!==15||t<=strong.at(-1))):[];
      row.forEach(([t,p],i)=>{
        const gap=(row[i+1]?.[0]??s.size)-t;
        sound('lead',base+t,Math.min(15,gap+1),pitch(s,p+(b%4===3?0:root)),strong.includes(t)?.17:.125);
        if(simple)return;
        const min=[Math.max(9,Math.ceil(305/tick)),Math.ceil(154/tick),Math.ceil(102/tick)][level];
        // Reserve phrase boundaries for a safe retry and keep the next downbeat clear.
        if(b%4===3&& (s.size-t)*tick<2*windows[level][2]+30)return;
        const space=Math.min(s.size,...strong.filter(x=>x>t))-t;
        if(strong.includes(t)||((!pick.length||t-pick.at(-1)>=min)&&space>=min)) pick.push(t);
      });
      const path=[[0,1,2,3,1,0,3,2],[0,2,1,3,2,0,3,1],[1,2,3,2,1,0,2,0],[3,1,0,2,3,0,1,2]][(b+mix+song)%4];
      const together=(t,i)=>!!level&&strong.includes(t)&&(mix===3||(b+i)%(level===2?2:4)===1);
      pick.forEach((t,i)=>{
        const heavy=strong.includes(t),gap=(pick[i+1]??s.size)-t;
        const chord=together(t,i);
        const firstLong=simple&&b%4===2&&gap>=11&&!notes.slice(-6).some(n=>n.bar===b&&n.length);
        const sustain=mix===4?(legacy||(b+i)%2===0||gap>=18):
          (firstLong||b%3===2&&i===0||b%4===3&&i===pick.length-1||level&&b%3===1&&heavy);
        let end=sustain?Math.max(t+gap,Math.min(t+15,s.size)):t;
        if(level===0) end=Math.min(end,t+gap);
        // Leave two thumbs free for a chord in the middle difficulty.
        if(level===1) {
          const next=pick.find((v,k)=>k>i&&together(v,k));
          end=Math.min(end,next??s.size,pick[i+2]??s.size);
        }
        if(level===2)end=Math.min(end,pick[i+2]??s.size);
        end=Math.min(end-(simple&&gap>=12?4:3),s.size-(b%4===3?Math.ceil((windows[level][2]+100)/tick):4));
        const length=end-t>=8?(end-t)*tick:0;
        const headGap=legacy?256:windows[level][2]*2+4;
        const tailGap=legacy?135:windows[level][2]+25;
        const free=[0,1,2,3].filter(lane=>!notes.slice(-12).some(n=>n.lane===lane&&(n.bar>>2)===(b>>2)&&(base+t)*tick-n.time<Math.max(headGap,n.length+tailGap)));
        let lane=path[i%8];
        if(simple&&mix===4)lane=(b+song+2*i+(i>>1))%4;
        if(simple&&mix===3)lane=[0,3,1,2,0][i%5]^(b%2?3:0);
        const prev=notes.at(-1);
        if(simple&&prev?.length&&(base+t)*tick-prev.time-prev.length<180)
          lane=free.find(k=>Math.abs(k-prev.lane)===1)??lane;
        if(!free.includes(lane))lane=legacy?free[0]:path.find(k=>free.includes(k));
        if(lane===undefined) return;
        const pair=free.filter(k=>k!==lane).sort((a,b)=>Math.abs(b-lane)-Math.abs(a-lane))[0];
        const lanes=chord&&pair!==undefined?[lane,pair].sort():[lane];
        lanes.forEach((l,j)=>notes.push({lane:l,time:(base+t)*tick,length:j?0:length,heavy,chord:lanes.length>1,bar:b}));
        sound('cue',base+t,2,heavy?78:72,heavy?.115:.082);
      });
    }
    // Derive the fingering at performance speed before stretching the clock.
    if(level===1&&!legacy)thumbs(notes);
    for(const n of notes)n.tone=freq(pitch(s,s.chords[n.bar%8]+[0,2,4,s.scale.length][n.lane])+12);
    for(const event of [...notes,...beats,...music]){
      event.time/=speed;
      if(event.duration)event.duration/=speed;
      if(event.length)event.length/=speed;
    }
    const ticks=({36:[72,54,36,18],42:[54,42,30,18],60:[60,48,36,24,12]})[s.size]||[48,36,24,12];
    const countIn=ticks.map(t=>t*tick/speed);
    return {song,level,mix:baseMix,parts,start,count,speed,s,notes,beats,countIn,music:music.sort((a,b)=>a.time-b.time),barMs:barMs/speed,duration:barMs*count/speed};
  }
  const windows=[[86,155,215],[68,121,174],[52,98,145]];
  const fresh=()=>({points:0,combo:0,best:0,perfect:0,good:0,near:0,miss:0,early:0,late:0,accent:0,pairs:0,holds:0,stray:0,delta:0});
  const epsilon=.00001;
  const resolved=n=>n.status!=='wait'&&n.status!=='holding';
  const scoreOf=(x,total)=>Math.round(Math.max(0,x.points-250*x.stray)*1000/Math.max(1,total));
  class Round {
    constructor(c,checkpoint=null) {
      this.chart=c;
      this.range=windows[c.level];
      this.stats=fresh();
      this.notes=c.notes.map((n,i)=>({...n,status:'wait',i}));
      this.time=-Infinity;
      this.log=[];
      this.cursor=0;
      this.active=[null,null,null,null];
      this.breaks=new Set();
      this.mark={bar:0,stats:fresh()};
      this.totals=summary(c);
      this.lastEnd=Math.max(...c.notes.map(n=>n.time+Math.max(this.range[2],n.length)));
      if(checkpoint&&validMark(c,checkpoint)){
        this.stats={...checkpoint.stats};
        this.mark={bar:checkpoint.bar,stats:{...this.stats}};
        while(this.notes[this.cursor]?.bar<c.start+checkpoint.bar) this.notes[this.cursor++].status='past';
      }
    }
    // Accuracy and feedback are immediate. A combo only advances when all earlier
    // onsets, including both hands of a chord and any held tails, have settled.
    commit() {
      const x=this.stats;
      while(this.cursor<this.notes.length){
        const first=this.notes[this.cursor],count=first.chord?2:1;
        const second=count===2?this.notes[this.cursor+1]:null;
        if(!resolved(first)||second&&!resolved(second))break;
        if(first.status==='miss'||second?.status==='miss')x.combo=0;
        else { x.combo+=count;x.best=Math.max(x.best,x.combo) }
        this.cursor+=count;
        if(this.breaks.delete(this.cursor))x.combo=0;
      }
    }
    empty(lane,time) {
      if(time<this.mark.bar*this.chart.barMs-this.range[2]||time>this.lastEnd)return;
      // Place an empty tap at its score position, even if an earlier hold is pending.
      let cut=this.cursor;
      while(cut<this.notes.length&&this.notes[cut].time<=time)cut++;
      if(cut===this.cursor)this.stats.combo=0;
      else this.breaks.add(cut);
      this.stats.stray++;
      this.log.push({lane,grade:'stray',time});
    }
    finish(n,grade,time,cut=false) {
      const stats=this.stats;
      n.status=grade;
      stats[grade]++;
      let pair=false;
      if(grade!=='miss'){
        stats.points+=({perfect:1000,good:760,near:380})[grade];
        const ms=Math.round(n.err);
        if(ms!==0)stats[ms<0?'early':'late']++;
        stats.delta+=ms;
        if(n.heavy&&grade!=='near')stats.accent++;
        if(n.length)stats.holds++;
        if(n.chord){
          const peer=this.notes[this.notes[n.i-1]?.time===n.time?n.i-1:n.i+1];
          pair=resolved(peer)&&peer.status!=='miss'&&Math.abs(n.err-peer.err)<=104+epsilon;
          if(pair)stats.pairs++;
        }
      }
      if(this.active[n.lane]===n)this.active[n.lane]=null;
      this.log.push({lane:n.lane,grade,time,err:cut?time-n.time-n.length:n.err,cut,pair,held:!!n.length,heavy:n.heavy,tone:n.tone});
    }
    advance(time) {
      if(!Number.isFinite(time)||time<this.time)return;
      this.time=time;
      const c=this.chart,w=this.range[2];
      for(let i=this.cursor;i<this.notes.length;i++){
        const n=this.notes[i];
        if(time+w+epsilon<n.time)break;
        if(n.bar>=c.start+this.mark.bar+4){
          this.commit();
          if(this.cursor===i)this.mark={bar:this.mark.bar+4,stats:{...this.stats}};
        }
        if(n.status==='wait'&&time>n.time+w+epsilon)this.finish(n,'miss',n.time+w);
        if(n.status==='holding'&&time+epsilon>=n.time+n.length)this.finish(n,n.grade,n.time+n.length);
      }
      this.commit();
      if(this.log.length>30)this.log=this.log.slice(-20);
    }
    hit(lane,time) {
      if(!integer(lane,0,3)||!Number.isFinite(time)||time<this.time)return false;
      this.advance(time);
      if(this.active[lane])return false;
      const [a,b,w]=this.range;
      let n=null,dist=Infinity;
      for(let i=this.cursor;i<this.notes.length&&this.notes[i].time<=time+w+epsilon;i++){
        const x=this.notes[i],d=Math.abs(time-x.time);
        if(x.status==='wait'&&x.lane===lane&&d<=w+epsilon&&d<dist){n=x;dist=d}
      }
      if(!n){
        // A single near-miss shouldn't also be billed as a second, empty tap.
        const edge=this.notes.find(x=>x.lane===lane&&!x.edge&&(x.status==='wait'||x.status==='miss'&&x.err===undefined)
          &&Math.abs(x.time-time)<=w+45&&Math.abs(x.time-time)>w);
        if(edge){
          edge.edge=true;
          this.log.push({lane,grade:'outside',time,err:time-edge.time});
        }else this.empty(lane,time);
        return false;
      }
      n.err=time-n.time;
      n.grade=dist<=a+epsilon?'perfect':dist<=b+epsilon?'good':'near';
      if(n.length){
        this.active[lane]=n;n.status='holding';
        // Consistent early offsets still count for a full-length press. A late
        // head must be held for a real interval, even on the shortest tail.
        const tail=n.time+n.length;
        n.releaseAt=Math.min(tail,Math.max(time+65,tail-Math.max([100,86,72][this.chart.level],-n.err)));
        this.log.push({lane,grade:'holding',time,err:n.err,heavy:n.heavy});
      }else{
        this.finish(n,n.grade,time);
        this.commit();
      }
      return true;
    }
    release(lane,time) {
      if(!integer(lane,0,3)||!Number.isFinite(time)||time<this.time)return;
      this.advance(time);
      const n=this.active[lane];
      if(n){
        const cut=time+epsilon<n.releaseAt;
        this.finish(n,cut?'miss':n.grade,time,cut);
        this.commit();
      }
    }
    result() {
      const x=this.stats,c=this.chart,score=scoreOf(x,c.notes.length);
      const acc=Math.floor(score/10000);
      return {...x,...this.totals,combo:this.breaks.size?0:x.combo,acc,score,
        runningAcc:Math.floor(scoreOf(x,x.perfect+x.good+x.near+x.miss)/10000),
        done:this.time>=c.duration+300,
        grade:acc>=96?'S':acc>=87?'A':acc>=75?'B':acc>=60?'C':'D'};
    }
  }
  function summary(c) {
    return {total:c.notes.length,heavy:c.notes.filter(n=>n.heavy).length,
      long:c.notes.filter(n=>n.length).length,duets:c.notes.filter(n=>n.chord).length/2};
  }

  const stops=['巷口','渡桥','码头','钟楼','花市','天台'];
  const tasks={
    accent:{name:'重音',stat:'accent',total:'heavy',base:54},
    combo:{name:'连击',stat:'best',total:'total',base:12},
    perfect:{name:'正拍',stat:'perfect',total:'total',base:30},
    hold:{name:'长按',stat:'holds',total:'long',base:55},
    duet:{name:'合奏',stat:'pairs',total:'duets',base:45}
  };
  // Each of the first four stops contributes one distinct phrase. Resolve the
  // route from choices alone so a reload never needs a random seed or a chart.
  function program(cycle,path) {
    const first=[],offers=[];
    for(let i=0;i<4;i++){
      const choices=[];
      for(const seed of [[0,1],[2,4],[4,2],[1,3]][i]){
        let pick=(cycle+seed+(path[i-1]===1?1:0))%5;
        while(first.includes(pick)||choices.includes(pick))pick=(pick+1)%5;
        choices.push(pick);
      }
      offers.push(choices);
      if(!integer(path[i],0,1))break;
      first.push(choices[path[i]]);
    }
    if(path[4]===1)first.reverse();
    return {offers,first};
  }
  function options(stage,cycle=0,path=[],level=0,legacy=false) {
    if(!integer(stage,0,5)||!integer(cycle,0,9999)||!integer(level,0,2))throw RangeError('站次');
    const choices=Array.from({length:stage},(_,i)=>path[i]===1?1:0);
    const {offers,first}=program(cycle,choices);
    return [0,1].map(side=>{
      const song=side?[1,2,0,4,3,5][stage]:stage;
      const oldMix=(cycle+(choices.at(-1)===1?1:0)+[[0,2,4,1,0,3],[1,4,2,3,1,2]][side][stage])%5;
      const missing=mixes.findIndex((_,i)=>!first.includes(i));
      let parts=null,mix=oldMix;
      if(!legacy){
        if(stage<4)mix=offers[stage][side];
        else if(stage===4)mix=side?(missing+2)%5:missing;
        else{
          parts=side?[first[1],first[3],first[0],missing]:first;
          mix=parts[0];
        }
      }
      let goal=['accent','combo','perfect'][(stage+side+cycle)%3];
      if(!legacy){
        if(stage===5)goal=side?(level?'duet':'perfect'):'combo';
        else if(mix===4)goal='hold';
        else if(mix===3&&level)goal='duet';
      }
      return {song,mix,parts,goal,target:58+stage*3+side*6,ratio:tasks[goal].base+stage*2+side*6,reward:1+side};
    });
  }
  function mission(o,shield) {
    return {...o,target:o.target-(shield?10:0),ratio:Math.max(5,o.ratio-(shield?10:0)),reward:shield?1:o.reward};
  }
  function entry(d,side,level,shield=false,legacy=false) {
    if(!integer(side,0,1)||typeof shield!=='boolean'||shield&&d.bank<2)throw RangeError('路线或灯火');
    const {song,mix,parts}=options(d.path.length,d.cycle,d.path,level,legacy)[side];
    return {song,mix,level,parts,side,shield,legacy};
  }
  function objective(r,o) {
    const task=tasks[o.goal],total=r[task.total];
    const need=Math.max(1,Math.ceil(total*o.ratio/100));
    return {name:task.name,actual:r[task.stat]??0,need,total};
  }
  function passed(r,o) {
    const {actual,need}=objective(r,o);
    return r.done&&r.acc>=o.target&&actual>=need;
  }
  function weakPart(g,goal) {
    let weakest=null;
    for(let part=0;part<4;part++){
      const notes=g.notes.filter(n=>(n.bar>>2)===part&&n.status!=='past'&&resolved(n));
      if(!notes.length)continue;
      let loss=0,miss=0;
      for(const n of notes){
        loss+=({perfect:0,good:.24,near:.62,miss:1})[n.status];
        if(n.status==='miss')miss++;
        if(goal==='accent'&&n.heavy&&['near','miss'].includes(n.status))loss++;
        if(goal==='hold'&&n.length&&n.status==='miss')loss++;
        if(goal==='perfect'&&n.status!=='perfect')loss+=.5;
        if(goal==='duet'&&n.chord){
          const other=g.notes[g.notes[n.i-1]?.time===n.time?n.i-1:n.i+1];
          if(n.status==='miss'||other.status==='miss'||Math.abs(n.err-other.err)>104+epsilon)loss++;
        }
      }
      const rate=loss/notes.length;
      if(!weakest||rate>weakest.rate)weakest={part,rate,miss};
    }
    return weakest;
  }
  function validMark(c,m) {
    if(!m||![0,4,8,12].includes(m.bar)||m.bar>=c.count||!m.stats) return false;
    const n=c.notes.filter(v=>v.bar<c.start+m.bar).length,x=m.stats;
    return Object.keys(fresh()).every(k=>integer(x[k],k==='delta'?-n*220:0,
      k==='stray'?10000:k==='points'?1000*n:k==='delta'?220*n:n))&&
      x.perfect+x.good+x.near+x.miss===n&&x.points===x.perfect*1000+x.good*760+x.near*380&&
      x.combo<=x.best&&x.best<=n-x.miss&&x.early+x.late<=n-x.miss&&
      x.accent<=c.notes.filter(v=>v.bar<c.start+m.bar&&v.heavy).length;
  }
  const defaults=()=>({version:1,open:3,cycle:0,path:[],bank:1,offset:0,scroll:1,mute:false,bests:{},save:null,
    runStars:[],badges:Array(12).fill(0),bestTour:0});
  function read(raw) {
    const d=defaults();
    try {
      const v=JSON.parse(raw);
      if(v?.version!==1)return d;
      if([.85,1,1.2].includes(v.scroll))d.scroll=v.scroll;
      for(const [k,a,b] of [['open',3,6],['cycle',0,9999],['bank',0,9],['offset',-240,240],['bestTour',0,18]])if(integer(v[k],a,b))d[k]=v[k];
      d.mute=v.mute===true;
      if(Array.isArray(v.path)&&v.path.length<=5&&v.path.every(p=>integer(p,0,1)))d.path=v.path;
      d.runStars=d.path.map((_,i)=>integer(v.runStars?.[i],1,3)?v.runStars[i]:1);
      d.badges=d.badges.map((_,i)=>integer(v.badges?.[i],0,3)?v.badges[i]:0);
      for(const [key,val] of Object.entries(v.bests||{}))if(/^[0-5]-[0-2]-[0-4]$/.test(key)&&integer(val,0,1e6))d.bests[key]=val;
      const a=v.save;
      if(a&&integer(a.level,0,2)&&integer(a.song,0,5)&&integer(a.mix,0,4)&&typeof a.shield==='boolean'){
        const legacy=a.legacy===true||!Array.isArray(v.runStars);
        const spec=a.side===-1&&a.song<d.open&&!a.shield?
          {song:a.song,mix:a.mix,level:a.level,side:-1,shield:false,legacy}:
          entry(d,a.side,a.level,a.shield,legacy);
        if(a.song===spec.song&&a.mix===spec.mix&&validMark(chart(spec),a.mark))
          d.save={...spec,mark:{bar:a.mark.bar,stats:Object.fromEntries(Object.keys(fresh()).map(k=>[k,a.mark.stats[k]]))}};
      }
    }catch{}
    return d;
  }
  function settle(d,a,r) {
    if(!r.done||a.study||!integer(a.level,0,2)||!integer(a.side,-1,1))return null;
    const tour=a.side!==-1,stage=d.path.length;
    const pick=tour?options(stage,d.cycle,d.path,a.level,a.legacy)[a.side]:null;
    if(tour&&(pick.song!==a.song||pick.mix!==a.mix||String(pick.parts??'')!==String(a.parts??'')||a.shield&&d.bank<2))return null;
    const o=tour?mission(pick,a.shield):null;
    const win=tour?passed(r,o):r.acc>=60;
    // A medley is not comparable to the full single of its opening phrase.
    const key=[a.song,a.level,a.mix].join('-'),prior=a.parts?null:d.bests[key]||0;
    if(prior!==null)d.bests[key]=Math.max(prior,r.score);
    d.save=null;
    const opened=d.open,final=tour&&win&&stage===5;
    let stars=0,totalStars=d.runStars.reduce((a,b)=>a+b,0);
    if(win){
      if(tour){
        stars=1+Number(!a.shield)+Number(r.acc>=88);
        totalStars+=stars;
        d.badges[stage*2+a.side]=Math.max(stars,d.badges[stage*2+a.side]);
        d.runStars.push(stars);
        d.bank=clamp(d.bank+o.reward-(a.shield?2:0),0,9);
        d.path.push(a.side);
        d.open=Math.max(d.open,Math.min(6,stage+4));
        if(final){
          d.bestTour=Math.max(d.bestTour,totalStars);
          d.path=[];d.runStars=[];d.cycle=Math.min(d.cycle+1,9999);d.bank=1;
        }
      }else if(a.song===d.open-1&&d.open<6)d.open++;
    }
    return {win,prior,opened:d.open>opened,final,stars,totalStars};
  }
  return {songs,levels,mixes,colors,windows,chart,Round,stops,options,mission,objective,passed,entry,program,summary,weakPart,defaults,read,settle,clamp};
});
