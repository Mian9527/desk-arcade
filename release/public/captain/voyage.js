'use strict';
const CaptainVoyage=(()=>{
  const C=typeof module==='undefined'?Captain:require('./engine.js');
  const rules=1;
  // Older four-player voyages used a 7×7 chart.
  const validSize=(n,size)=>size===C.mapSize(n)||(n===4&&size===7);
  function begin(s,mode){
    const id=Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('');
    return {game:'captain',rules,id,mode,started:Date.now(),size:s.size,
      seats:s.pos.map((_,i)=>mode==='solo'&&i?'bot':'human'),
      initial:structuredClone(s),steps:[],count:0,status:'partial'};
  }
  function accept(v,s,seat,data){
    const {round,move,target,scan=false}=data||{};
    const input={round,move,target,scan};
    const before=s.log.length;
    C.submit(s,seat,input);
    const step={seq:++v.count,seat,input,phase:'lock'};
    if(before!==s.log.length){
      step.phase='resolve';
      step.result={pos:[...s.pos],hp:[...s.hp],events:s.log[0],finish:s.finish};
    }
    v.steps.push(step);
    if(s.finish){
      v.status='complete';
      v.end={reason:s.hp.filter(Boolean).length<=1?'survival':'limit',finish:s.finish,scores:[...s.hp]};
    }
    return step;
  }
  function restore(v){
    if(v?.game!=='captain'||v.rules!==rules)throw Error('无法读取此回放版本');
    const n=v.seats.length,s=structuredClone(v.initial);
    if(!Array.isArray(s.log)||!Array.isArray(v.steps)||!Array.isArray(s.orders)||!Array.isArray(s.hp)||!Array.isArray(s.pos)||
      !['online','solo'].includes(v.mode)||n<2||n>4||!validSize(n,v.size)||s.size!==v.size||
      s.pos.length!==n||new Set(s.pos).size!==n||s.pos.some(p=>!Number.isInteger(p)||p<0||p>=s.size*s.size)||
      s.hp.length!==n||s.hp.some(h=>h!==4)||s.round!==1||s.orders.length!==n||s.orders.some(o=>o!==null)||s.log.length||s.finish!==''||
      v.seats.some((role,i)=>role!==(v.mode==='solo'&&i?'bot':'human')))throw Error('开局记录损坏');
    const states=[structuredClone(s)],check={count:0,status:'partial',steps:[]};
    for(const step of v.steps){
      try{
        if(!Number.isInteger(step.seat)||step.seat<0||step.seat>=n)throw Error();
        const actual=accept(check,s,step.seat,step.input);
        if(JSON.stringify(actual)!==JSON.stringify(step))throw Error();
      }catch{throw Error('步骤缺失或不一致，最后可还原至第 '+(states.length-1)+' 步')}
      states.push(structuredClone(s));
    }
    if(v.count!==check.count||v.status!==check.status||JSON.stringify(v.end)!==JSON.stringify(check.end))
      throw Error('步骤或结算不完整，已还原 '+check.count+' 步');
    return states;
  }
  return {rules,begin,accept,restore,validSize};
})();
if(typeof module!=='undefined')module.exports=CaptainVoyage;
