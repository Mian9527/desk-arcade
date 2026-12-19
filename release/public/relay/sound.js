'use strict';
window.FogSound=(()=>{
 let context,main,hiss,timer,enabled=false,part=0;
 function note(tone,length,level,lag=0,type='sine'){
   if(!context||!enabled)return;
   const t=context.currentTime+lag,voice=context.createOscillator(),gain=context.createGain();
   voice.type=type;voice.frequency.value=tone;
   gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(level,t+.012);
   gain.gain.exponentialRampToValueAtTime(.00001,t+length);
   voice.connect(gain).connect(main);voice.start(t);voice.stop(t+length+.02);
 }
 function wave(){
   const f=[110,98,82.41,87.31][part++%4];
   note(f,5.8,.07,0,'triangle');note(f*1.5,4.2,.05,.55);
   note(f*4.005,3,.022,1.2);note(f*3,2,.036,1.95);note(f*2,2.8,.029,2.6);
 }
 function enable(flag){
   try{
     clearInterval(timer);
     if(flag&&!context){
       context=new (window.AudioContext||window.webkitAudioContext)();
       main=context.createGain();main.gain.value=1.65;main.connect(context.destination);
       const buffer=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
       const samples=buffer.getChannelData(0);
       for(let i=0;i<samples.length;i++)samples[i]=Math.random()-.5;
       const noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;
       const filter=context.createBiquadFilter();filter.type='bandpass';filter.frequency.value=740;filter.Q.value=.48;
       hiss=context.createGain();hiss.gain.value=.014;
       noise.connect(filter).connect(hiss).connect(main);noise.start();
     }
     enabled=flag;
     if(flag){context.resume().catch(()=>{});wave();timer=setInterval(wave,5200)}
     else context?.suspend().catch(()=>{});
     return true;
   }catch{enabled=false;return false}
 }
 function fx(name){
   if(name==='switch'){
     for(const lag of [0,.19]){note(660,.19,.075,lag);note(799,.19,.055,lag)}
   }else if(name==='wrong')note(120,.3,.09,0,'triangle');
   else note(350,.08,.055,0,'triangle');
 }
 function pulse(values){
   if(!enabled)return false;
   let lag=0;
   for(const long of values){
     const width=long?.63:.24;
     note(740,width,.16,lag);note(1479,width*.73,.052,lag);
     lag+=width+.22;
   }
   return true;
 }
 function scene(outside){if(hiss)hiss.gain.setTargetAtTime(outside?.036:.012,context.currentTime,.14)}
 return {enable,scene,fx,pulse};
})();
