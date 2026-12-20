'use strict';
window.RainBand=class {
  constructor(){ this.mute=false;this.epoch=0 }
  open(){
    try{
      if(!this.ctx){
        const a=new AudioContext({latencyHint:'interactive'});
        const limiter=a.createDynamicsCompressor();
        limiter.threshold.value=-14;
        limiter.ratio.value=5;
        limiter.connect(a.destination);
        const noise=a.createBuffer(1,a.sampleRate*.3,a.sampleRate);
        const channel=noise.getChannelData(0);
        for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
        this.noise=noise;this.limiter=limiter;this.ctx=a;
      }
      if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
    }catch{}
    this.stop();
    if(this.ctx){
      this.bus=this.ctx.createGain();
      this.bus.gain.value=this.mute?0:.72;
      this.bus.connect(this.limiter);
    }
  }
  stop(){
    if(this.bus){this.bus.disconnect();this.bus=null}
    this.queue=[];this.index=0;this.anchor=null;
  }
  quiet(mute){
    this.mute=mute;
    if(this.bus)this.bus.gain.setTargetAtTime(mute?0:.72,this.ctx.currentTime,.01);
  }
  now(stamp=performance.now()){return stamp-this.epoch}
  start(c,from,lead){
    this.open();
    this.song=c.song;
    this.epoch=performance.now()-from+lead;
    this.queue=c.music.filter(e=>e.time>=from-.01);
    for(const offset of c.countIn.slice(1))if(offset<=lead+.01)
      this.queue.unshift({time:from-offset,kind:'cue',freq:offset===c.countIn.at(-1)?1150:820,duration:92,gain:.18});
    this.queue.sort((a,b)=>a.time-b.time);
    this.schedule(this.now());
  }
  schedule(time){
    if(!this.ctx||!this.bus||this.mute||this.ctx.state!=='running')return;
    // Use a single audio-clock origin. Looking ahead from the animation frame
    // independently for each note would introduce timing jitter into the beat.
    const observed=this.ctx.currentTime-time/1000;
    if(this.anchor===null||Math.abs(observed-this.anchor)>.026)this.anchor=observed;
    while(this.index<this.queue.length&&this.queue[this.index].time<=time+300){
      const e=this.queue[this.index++];
      if(e.time>=time-54)this.note(e.kind,e.freq,e.duration,e.gain,0,this.anchor+e.time/1000);
    }
  }
  strike(lane,hit,accent=false){
    this.note('drum',[124,171,220,291][lane],hit?(accent?245:175):60,hit?(accent?.39:.3):.065);
    if(hit)this.note('snare',200,accent?110:65,accent?.10:.06);
  }
  chime(tone,pair){
    const f=tone>1250?tone/2:tone;
    this.note('bell',f,pair?300:195,.075);
    if(pair)this.note('bell',f*1.5,220,.055,23);
  }
  note(kind,freq,ms,gain,delay=0,absolute=null) {
    const a=this.ctx;
    if(!a||!this.bus||this.mute||a.state!=='running')return;
    const start=Math.max(a.currentTime+.001,absolute??a.currentTime+delay/1000);
    const end=start+Math.max(.04,ms/1000);
    const env=a.createGain();
    env.connect(this.bus);
    env.gain.setValueAtTime(.0001,start);
    const attack=kind==='pad'?.084:kind==='drum'||kind==='snare'?.002:.005;
    env.gain.exponentialRampToValueAtTime(gain,start+attack);
    if(kind==='lead'||kind==='bass'||kind==='pad')
      env.gain.exponentialRampToValueAtTime(gain*.46,start+(end-start)*.48);
    env.gain.exponentialRampToValueAtTime(.0001,end);
    const osc=(type,hz,tail,dest=env)=>{
      const src=a.createOscillator();
      src.type=type;src.frequency.setValueAtTime(hz,start);
      if(tail)src.frequency.exponentialRampToValueAtTime(tail,start+(end-start)*.62);
      src.connect(dest);src.start(start);src.stop(end+.005);
    };
    switch(kind){
      case 'kick':osc('sine',143,44);break;
      case 'drum':osc('sine',freq*1.75,freq*.68);break;
      case 'cue':osc('triangle',freq*1.5,freq);break;
      case 'bell':osc('sine',freq);break;
      case 'bass':osc('triangle',freq);break;
      case 'hat':case 'snare':{
        const src=a.createBufferSource(),filter=a.createBiquadFilter();
        filter.type=kind==='hat'?'highpass':'bandpass';
        filter.frequency.value=kind==='hat'?6800:1800;
        src.buffer=this.noise;src.connect(filter);filter.connect(env);
        src.start(start);src.stop(end);
        if(kind==='snare')osc('sine',205,124);
        break;
      }
      case 'pad':osc('sine',freq);osc('sine',freq*1.004);break;
      case 'lead':{
        osc(['sine','sine','triangle','sine','triangle','triangle'][this.song],freq);
        const overtone=a.createGain();
        overtone.gain.value=[.33,.22,.36,.47,.29,.38][this.song];
        overtone.connect(env);
        osc('sine',freq*[3.01,2,2.01,2.72,4.01,1.005][this.song],null,overtone);
        break;
      }
    }
  }
};
