'use strict';

const C=require('../release/public/cart/engine.js');
const count=Number(process.argv[2]||40);
if(!Number.isSafeInteger(count)||count<=0)throw Error('场数必须是正整数');
const table=[];
for(let i=0;i<C.maps.length;i++){
 let changed=0,last=0,seconds=0,third=0;
 for(let j=0;j<count;j++){
  const g=C.make(j*15241+20,i,[]);let positions;
  while(g.phase!=='end'){
   C.step(g);
   if(!positions&&g.cars.some(c=>c.s>g.tr.total-200))positions=g.cars.map(c=>c.rank);
  }
  const winner=g.cars.find(c=>c.rank===1);
  if(!winner.finish||!positions)throw Error('无人冲线');
  const former=positions[winner.id];
  if(former!==1)changed++;
  if(former>=3)third++;
  seconds+=winner.finish;last+=g.cars.filter(c=>!c.finish).length;
 }
 table.push({赛道:C.maps[i].name,场数:count,末段易主:changed,第三或更后夺冠:third,冠军平均秒数:+(seconds/count).toFixed(2),未完赛车次:last});
}
console.table(table);
