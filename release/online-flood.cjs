'use strict';
// A seat edits only its own orders. Everyone sees the plan and confirms the
// same version. The final confirmation, never a browser timer, runs the turn.
const E=require('./public/flood/engine.js');
const {choice}=require('./online-utils.cjs');
const roles={
  2:[['gate','work'],['bus','boat']],
  3:[['gate','work'],['bus'],['boat']],
  4:[['gate'],['work'],['bus'],['boat']]
};
const names={gate:'东闸',work:'工程',bus:'巴士',boat:'冲锋舟'};
const isObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const valid=(k,v)=>k==='gate'? [0,1,2].includes(v):
  typeof v==='string'&&(v===''||Object.hasOwn(k==='work'?E.works:E.places,v));

module.exports={
  kind:'flood',max:4,cooperative:true,seats:(_,n)=>n,
  help:'将 40 位居民送上高地，至少救出 32 人。按座位分管东闸、工程、巴士与冲锋舟。全队共享计划，修改会清除各人的确认，全部确认后执行一轮。快速救援每轮可派巴士，标准救援出车后要返程一轮。',
  options:{rounds:choice('救援时限',[6,'快速救援 · 6 轮'],[10,'标准救援 · 10 轮'])},
  scripts:['coop.js'],frameScript:'coop.js',guide:true,
  create({rounds=6}={},count){
    const duties=roles[count];
    if(!duties)throw Error('需要 2 至 4 名队员');
    let state=E.create(rounds),plan=E.blank(),ready=Array(count).fill(false),version=0,note='';
    function edit(change,seat){
      if(ready[seat])throw Error('请先撤销确认');
      if(!isObject(change)||!Object.keys(change).length)throw Error('请选择指令');
      const next={...plan};
      for(const [k,v] of Object.entries(change)){
        if(!duties[seat].includes(k))throw Error('请按本局分工下达指令');
        if(!valid(k,v))throw Error('这条指令不可用');
        next[k]=v;
      }
      if(!duties[seat].some(k=>plan[k]!==next[k]))throw Error('指令没有变化');
      const {errors}=E.preview(state,next);
      const reset=[];
      for(const [k,message] of Object.entries(errors)){
        if(!['bus','boat'].includes(k)||Object.hasOwn(change,k))throw Error(message);
        // A different seat changed the water level or the road. Affected
        // drivers need the reason and another chance to select a destination.
        reset.push(names[k]+'改为待命（'+message+'）');
        next[k]='';
      }
      if(Object.keys(E.preview(state,next).errors).length)throw Error('请重新检查路线');
      if(ready.some(Boolean))reset.push('计划已变，请重新确认');
      note=reset.join(' · ');
      plan=next; version++; ready=Array(count).fill(false);
    }
    function answer(data,seat){
      if(!Number.isInteger(seat)||!duties[seat]||state.done)throw Error('当前不可下令');
      if(!isObject(data)||data.round!==state.round)throw Error('已进入下一轮');
      if(Object.hasOwn(data,'change')){
        if(Object.keys(data).length!==2)throw Error('请先完成指令，再确认');
        return edit(data.change,seat);
      }
      if(typeof data.ready!=='boolean'||Object.keys(data).length!==3)throw Error('请重新确认');
      if(data.version!==version)throw Error('计划已变化，请核对后确认');
      if(ready[seat]===data.ready)throw Error('请勿重复确认');
      const next=ready.slice();next[seat]=data.ready;
      if(!next.every(Boolean)){ready=next;return}
      state=E.step(state,plan);
      plan=E.blank(); ready=Array(count).fill(false); version++; note='';
    }
    return {frame(){
      return {
        turn:-1,round:state.round,
        independent:'flood-'+state.round,notifyPeers:true,
        status:'第 '+state.round+' / '+state.rounds+' 轮 · 已转移 '+state.saved+' / 40 人',
        finish:state.done?E.grade(state)+' · 救出 '+state.saved+' / 40 人':'',
        details:duties.map((jobs,i)=>jobs.map(k=>names[k]).join('、')+(state.done?'':ready[i]?' · 已确认':' · 规划中')),
        view:()=>({rescue:{state,plan,version,ready,duties,note}}),answer
      };
    }};
  }
};
