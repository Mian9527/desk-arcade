'use strict';
const {randomInt}=require('node:crypto');
const ids='orbit glide ricochet harvest convoy beacon sushi switchyard abyss brass dice shadow grapple angler delta mill elixir colony club cadence safari fable slalom canopy cavern'.split(' ');
const pointer=['pointerdown','pointermove','pointerup','pointercancel','click','contextmenu','mousedown','mouseup','mousemove','dblclick'];
function valid(e){
 if(!Array.isArray(e))return false;
 const [type,path,x,y,buttons,button]=e;
 if(type==='keydown'||type==='keyup')return e.length===3&&typeof path==='string'&&/^(Key[A-Z]|Digit\d|Arrow(Up|Down|Left|Right)|Space|Enter|Escape|Shift(Left|Right)|Backspace|Tab|Numpad\d)$/.test(path)&&typeof x==='string'&&x.length<=12;
 if(!Array.isArray(path)||path.length>24||!path.every(n=>Number.isInteger(n)&&n>=0&&n<4096))return false;
 if(type==='input'||type==='change')return e.length===3&&typeof x==='string'&&x.length<=64;
 return pointer.includes(type)&&e.length===6&&[x,y].every(v=>Number.isFinite(v)&&Math.abs(v)<=16384)&&
  Number.isInteger(buttons)&&buttons>=0&&buttons<=31&&[-1,0,1,2].includes(button);
}
// A common clock and ordered inputs drive the original games on both seats.
// Only the initial join and a resumed seat need the nonempty frames for replay.
function create(){
 const seed=randomInt(1,2147483647),history=[],pending=[];
 let tick=0,bytes=0,finish='';
 return {
  frame:()=>({turn:-1,status:'双人协作',board:{kind:'shared',seed},finish}),
  replay:()=>({tick,history}),
  input(seat,events){
   if(!Array.isArray(events)||!events.length||events.length>16||!events.every(valid))throw Error('操作无效');
   if(pending.length+events.length>64)return;
   for(const e of events)pending.push([seat,...e]);
  },
  release(){
   pending.length=0;
   pending.push([0,'release'],[1,'release']);
  },
  pulse(){
   tick+=2;
   const batch=[tick,pending.splice(0)];
   if(batch[1].length){
    history.push(batch);bytes+=JSON.stringify(batch).length;
   }
   if(bytes>=4000000||tick>=60*60*3*60)finish='协作记录已满，请重新开局';
   return batch;
  },
  finish(){finish='本次协作已结束'}
 };
}
module.exports=Object.fromEntries(ids.map(id=>[id,{
 kind:'shared',cooperative:true,max:2,scripts:['/online-shared.js'],create,
 help:'两人共用同一局，都可以点击和操控。点击游戏区域后可用键盘。离开房间结束协作，进度不写入单机存档。'
}]));
