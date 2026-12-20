'use strict';
// Desk sounds, tide and a sparse original six-note motif. Silence never conceals evidence.
window.FogSound=(()=>{
 let ctx,out,wind,storm,active=false,timer=0,phrase=0;
 const samples=new Map();
 let playing;
 function stopCue(){
   if(!playing)return;
   const {clip,level}=playing;
   playing=null;
   level.gain.setTargetAtTime(0,ctx.currentTime,.008);
   clip.stop(ctx.currentTime+.04);
 }
 function cue(name){
   if(!ctx||!active)return;
   stopCue();
   if(!samples.has(name)){
     const wave=HarborTape.synth(name);
     const buffer=ctx.createBuffer(1,wave.length,HarborTape.rate);
     buffer.getChannelData(0).set(wave);
     samples.set(name,buffer);
   }
   const clip=ctx.createBufferSource(),level=ctx.createGain();
   clip.buffer=samples.get(name);
   clip.connect(level).connect(out);
   playing={clip,level};
   clip.onended=()=>{if(playing?.clip===clip)playing=null;level.disconnect()};
   clip.start();
 }
 function tone(hz,time,seconds,volume,type='sine',end=hz){
   if(!ctx||!active)return;
   const amp=ctx.createGain(),osc=ctx.createOscillator();
   osc.type=type;osc.frequency.setValueAtTime(hz,time);
   osc.frequency.exponentialRampToValueAtTime(end,time+seconds);
   amp.gain.setValueAtTime(0,time);
   amp.gain.linearRampToValueAtTime(volume,time+Math.min(.025,seconds*.15));
   amp.gain.exponentialRampToValueAtTime(.00001,time+seconds);
   osc.connect(amp).connect(out);osc.start(time);osc.stop(time+seconds+.025);
 }
 function swell(){
   if(!active||ctx.state!=='running')return;
   const t=ctx.currentTime;
   const lines=[[146.83,220,293.66,329.63,440,369.99],[123.47,185,246.94,293.66,369.99,329.63],[98,146.83,220,246.94,293.66,220],[110,164.81,220,293.66,329.63,277.18]];
   const line=lines[phrase++%lines.length];
   for(let i=0;i<line.length;i++){
     const at=t+[0,.48,1.25,3.25,4.25,5.2][i];
     tone(line[i],at,5.1,i<2?.054:.033);
     tone(line[i]*2.001,at,2.95,.008);
   }
 }
 function init(){
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)return false;
   ctx=new Audio();out=ctx.createGain();out.gain.value=1.6;out.connect(ctx.destination);
   const hiss=ctx.createBuffer(1,3*ctx.sampleRate,ctx.sampleRate);
   const samples=hiss.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   const source=ctx.createBufferSource();source.buffer=hiss;source.loop=true;
   const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=580;
   storm=ctx.createGain();storm.gain.value=.12;
   const sea=ctx.createOscillator(),tide=ctx.createGain();sea.frequency.value=.085;tide.gain.value=240;
   sea.connect(tide).connect(filter.frequency);sea.start();
   source.connect(filter).connect(storm).connect(out);
   wind=ctx.createGain();wind.gain.value=.009;
   source.connect(wind).connect(out);source.start();
   return true;
 }
 function scene(outside){
   if(!ctx)return;
   storm.gain.setTargetAtTime(outside?.14:.042,ctx.currentTime,.45);
   wind.gain.setTargetAtTime(outside?.009:.002,ctx.currentTime,.45);
 }
 function enable(on){
   try{
     clearInterval(timer);active=on;
     if(!on){ctx?.suspend().catch(()=>{});return false}
     if(!ctx&&!init()){active=false;return false}
     ctx.resume().then(()=>{if(active)swell()}).catch(()=>{});
     timer=setInterval(swell,11800);return true;
   }catch{active=false;return false}
 }
 function fx(kind){
   if(!ctx||!active)return;
   const t=ctx.currentTime;
   if(kind==='wrong'){tone(132,t,.3,.08,'triangle',110);tone(98,t+.1,.24,.04);return}
   if(kind==='open'){[293.66,440,587.33].forEach((f,i)=>tone(f,t+i*.115,1.1,.057));return}
   if(kind==='click'){tone(390,t,.06,.042,'triangle',230);tone(540,t+.01,.05,.025);return}
   tone(285,t,.09,.02,'triangle',198);
 }
 return {enable,scene,fx,cue,stopCue};
})();
