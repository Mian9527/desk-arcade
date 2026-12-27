'use strict'
const Pottery=(()=>{
  // Radius samples run from lip to foot. Heights determine the wheel's vertical scale.
  const orders=[
    ['鼓腰杯',152,[60,60,60,60,63.36,73.2,84,73.2,63.36,60,60,60,60]],
    ['春茶盏',108,[93,92,90,87,83,78,72,66,58,51,43,37,37]],
    ['束腰筒',210,[74,70,64,57,50,46,44,46,50,57,64,70,74]],
    ['石榴罐',178,[45,40,51,72,84,91,94,93,88,81,71,57,54]],
    ['玉兰觚',219,[91,76,61,49,40,34,31,32,36,42,49,60,71]],
    ['雨滴瓶',218,[28,25,25,28,36,47,60,73,80,82,77,65,47]],
    ['月白钵',120,[76,83,91,97,100,100,97,92,84,73,61,46,44]],
    ['梅子瓶',220,[34,25,33,65,80,81,75,65,54,45,41,42,46]],
    ['莲座尊',205,[72,63,53,50,57,69,77,74,60,39,32,43,64]],
    ['蒜头瓶',224,[24,40,36,23,21,23,36,62,79,85,81,65,48]],
    ['葫芦瓶',221,[23,29,47,51,45,33,37,59,76,82,78,66,49]],
    ['叠云尊',220,[61,40,49,72,68,45,48,77,85,74,49,41,54]]
  ].map(([name,h,r],i)=>({name,h,r,goal:80+Math.floor(i/3)*4}))
  orders.push({name:'自由拉坯',h:206})
  function start(id){
    if(!Number.isInteger(id)||!orders[id])throw RangeError('未知器型')
    return {id,r:Array(13).fill(60),rim:false,glaze:-1,fired:false}
  }
  function push(s,row,delta){
    if(s.fired||s.glaze!==-1||!Number.isInteger(row)||row<0||row>12||!Number.isFinite(delta))return s
    const r=s.r.map((x,i)=>Math.max(16,Math.min(108,x+delta*([1,.55,.14][Math.abs(i-row)]||0))))
    return r.every((x,i)=>x===s.r[i])?s:{...s,r,rim:s.rim&&row>2}
  }
  function trim(s){
    return s.fired||s.rim?s:{...s,rim:true}
  }
  function dip(s,g){
    return s.fired||!s.rim||!Number.isInteger(g)||g< -1||g>5?s:{...s,glaze:g}
  }
  function measure(s){
    const o=orders[s.id]
    if(!o.r)return {score:null,win:true}
    const errors=s.r.map((r,i)=>Math.abs(r-o.r[i]))
    const peak=Math.max(...errors),mean=errors.reduce((a,b)=>a+b)/13
    const score=Math.max(0,Math.round(100-2*mean-.7*peak))
    return {score,win:score>=o.goal,worst:errors.indexOf(peak)}
  }
  function fire(s){
    return s.fired||!s.rim||s.glaze<0?s:{...s,...measure(s),fired:true}
  }
  function collect(book,s){
    if(!s.fired||!s.win||book[s.id]?.score>s.score)return book
    return {...book,[s.id]:s}
  }
  function restore(raw){
    let book={}
    orders.forEach((o,id)=>{
      const s=raw?.[id]
      if(Array.isArray(s?.r)&&s.r.length===13&&s.r.every(x=>Number.isFinite(x)&&x>=16&&x<=108))
        book=collect(book,fire(dip(trim({...start(id),r:s.r}),s.glaze)))
    })
    return book
  }
  return {orders,start,push,trim,dip,measure,fire,collect,restore}
})()
if(typeof module!=='undefined')module.exports=Pottery
