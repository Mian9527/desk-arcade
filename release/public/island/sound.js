// All sounds are synthesized on the device. No microphone or audio downloads.
export function seashore(){
  let ac,master,noise,wash,water,line,desired=false;
  function unlock(){
    if(!desired)return;
    if(!ac){
      try{ac=new AudioContext({latencyHint:'interactive'});}catch{return;}
      master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
      noise=ac.createBuffer(1,4*ac.sampleRate,ac.sampleRate);
      let data=noise.getChannelData(0);
      for(let k=0;k<data.length;k++)data[k]=Math.random()*2-1;
      const src=ac.createBufferSource();src.buffer=noise;src.loop=true;
      water=ac.createBiquadFilter();water.type='lowpass';water.frequency.value=530;
      wash=ac.createGain();wash.gain.value=.13;src.connect(water).connect(wash).connect(master);
      const swell=ac.createOscillator(),strength=ac.createGain();
      strength.gain.value=.055;swell.frequency.value=.13;
      swell.connect(strength).connect(wash.gain);swell.start();src.start();
      line=ac.createGain();line.gain.value=0;
      const gear=ac.createOscillator(),pulse=ac.createOscillator(),amt=ac.createGain(),out=ac.createGain();
      gear.frequency.value=245;pulse.frequency.value=17;amt.gain.value=.52;out.gain.value=.51;
      pulse.connect(amt).connect(out.gain);gear.connect(out).connect(line).connect(master);gear.start();pulse.start();
    }
    if(ac.state==='suspended')ac.resume().catch(()=>{});
    master.gain.setTargetAtTime(1.6,ac.currentTime,.018);
  }
  let lastMode=-1;
  function sound(op,a,b,c,d,e,f){
    if(op===0){desired=false;if(master)master.gain.setTargetAtTime(0,ac.currentTime,.012);return;}
    if(op===1){desired=true;if(navigator.userActivation?.hasBeenActive)unlock();return;}
    if(!ac||!desired)return;
    const t=ac.currentTime;
    if(op===3){
      const mode=a+2*b+4*c;if(lastMode===mode)return;lastMode=mode;
      water.frequency.setTargetAtTime(a?234:725,t,.22);
      line.gain.setTargetAtTime(c?.031:b?.018:0,t,.02);return;
    }
    const at=t+d;
    const note=(wave,level)=>{
      if(level<.001)return;
      const env=ac.createGain();
      env.gain.setValueAtTime(.0001,at);env.gain.linearRampToValueAtTime(level,at+.004);
      env.gain.exponentialRampToValueAtTime(.0001,at+b);wave.connect(env).connect(master);wave.start(at);wave.stop(at+b+.03);
    };
    const osc=ac.createOscillator();osc.frequency.setValueAtTime(a,at);osc.frequency.linearRampToValueAtTime(Math.max(45,a+e*b),at+b);
    note(osc,c*(1-f));
    if(f>0){const src=ac.createBufferSource();src.buffer=noise;note(src,c*f*.88);}
  }
  return {sound,unlock};
}
