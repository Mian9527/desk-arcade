'use strict';
(function(root){
  const X=typeof module!=='undefined'?require('./engine.js'):root.Xiangqi;
  const key='xiangqi.progress.v1', modes=['solo','pair','trail','puzzle'];
  const fresh=()=>({version:1,solved:[],path:[],tours:0,wins:0,slots:{},last:''});
  function read(storage){
    let data=fresh(),warning='';
    try{
      const raw=storage.getItem(key);
      if(!raw)return {data,warning};
      if(raw.length>50000)throw Error();
      const o=JSON.parse(raw);
      if(o?.version!==1||!Array.isArray(o.solved)||!Array.isArray(o.path))throw Error();
      for(const field of ['wins','tours'])if(Number.isSafeInteger(o[field])&&o[field]>=0)data[field]=o[field];
      data.solved=Array.from(new Set(o.solved.filter(i=>Number.isInteger(i)&&i>=0&&i<X.puzzles.length)));
      if(o.path.length<=5&&o.path.every((r,i)=>Number.isInteger(r)&&r>=0&&Math.floor(r/2)===i))data.path=o.path;
      for(const mode of modes){
        const slot=o.slots?.[mode];if(!slot)continue;
        try{
          const g=X.restore(slot);
          if(g.result||g.mode!==mode||mode==='trail'&&Math.floor(g.index/2)!==data.path.length)throw Error();
          data.slots[mode]=X.save(g);
        }catch{warning='已跳过损坏的棋谱。'}
      }
      if(modes.includes(o.last)&&data.slots[o.last])data.last=o.last;
    }catch{warning='无法读取本机记录，已使用新棋谱。'}
    return {data,warning};
  }
  function write(storage,data){
    try{storage.setItem(key,JSON.stringify(data));return true}catch{return false}
  }
  function record(data,g){
    if(!g.result){
      data.slots[g.mode]=X.save(g);data.last=g.mode;return;
    }
    delete data.slots[g.mode];
    data.last=Object.keys(data.slots).pop()||'';
    if(g.result.win!==g.human)return;
    if(g.mode==='solo')data.wins++;
    if(g.mode==='puzzle'&&!data.solved.includes(g.index))data.solved.push(g.index);
    if(g.mode==='trail'&&Math.floor(g.index/2)===data.path.length){
      data.path.push(g.index);
      if(data.path.length===5)data.tours++;
    }
  }
  const api={fresh,read,write,record};
  if(typeof module!=='undefined')module.exports=api;else root.XiangqiRecords=api;
})(globalThis);
