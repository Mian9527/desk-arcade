'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),{deflateSync}=require('node:zlib');
const source=fs.readFileSync(require.resolve('../release/public/seat-player.js'),'utf8');
function player({delay,missing=false,mixed=false}={}){
  const nodes={},seen=[];
  let tick;
  const el=id=>nodes[id]??={value:id==='rate'?'1':'0',add(){},replaceChildren(){},querySelectorAll(){return []}};
  const bridge={ready:()=>true,init(){seen.length=0},receive(at,m){seen.push(m.id)},at(){}};
  const create=vm.runInNewContext(source+'\ncreateSeatPlayer',{
    // Advance the simulated clock only on an explicit frame. Host load during
    // decompression must not trigger an extra, unserviced animation frame.
    performance:{now:()=>0},Blob,Response,DecompressionStream,atob,Option:class{},
    document:{getElementById:el,createElement:()=>({setAttribute(){},contentWindow:{seatScreen:bridge},contentDocument:{readyState:'complete'}})},
    ResizeObserver:class{observe(){} disconnect(){}},
    requestAnimationFrame:fn=>{tick=fn},cancelAnimationFrame:()=>{tick=null}
  });
  const p=create(async(action,{seat,index,part})=>{
    if(seat===undefined)return {game:'gomoku',seats:[0,1],start:100,duration:100};
    if(index)return {index:[{part:0,first:0,last:0,count:2},{part:missing?2:1,first:100,last:100,count:1}]};
    if(part===1&&delay)await delay;
    const rows=(part?[2]:[0,1]).map(i=>[part*100,{type:mixed&&i?'live':'room',id:seat*10+i}]);
    return {blocks:[{part,data:deflateSync(JSON.stringify(rows)).toString('base64')}]};
  });
  return {p,seen,el,tick:()=>tick(200)};
}
test('same-millisecond moves remain individually visible from the opening frame',async()=>{
  const {p,seen,el}=player();
  await p.open('game');
  assert.deepEqual(seen,[0]);
  await el('forward').onclick();
  assert.deepEqual(seen,[0,1]);
  await el('backward').onclick();
  assert.deepEqual(seen,[0]);
  el('seek').value='100';await el('seek').onchange();
  assert.deepEqual(seen,[2]);
  el('viewpoint').value='1';await el('viewpoint').onchange();
  assert.deepEqual(seen,[12]);
});
test('seeking to a live update restores its room before applying the update',async()=>{
  const {p,seen,el}=player({mixed:true});
  await p.open('game');
  await el('seek').onchange();
  assert.deepEqual(seen,[0,1]);
  el('seek').value='100';await el('seek').onchange();
  assert.deepEqual(seen,[0,2]);
});
test('pause prevents a delayed block from advancing the screen',async()=>{
  const {promise,resolve}=Promise.withResolvers();
  const {p,el,seen,tick}=player({delay:promise});
  await p.open('game');await el('playback').onclick();
  const waiting=tick();
  await new Promise(done=>setImmediate(done));
  await el('playback').onclick();resolve();await waiting;
  assert.deepEqual(seen,[0,1]);
  await el('playback').onclick();await tick();
  assert.deepEqual(seen,[0,1,2]);
});
test('a gap in a seat recording cannot be silently skipped',async()=>{
  const {p,el,seen}=player({missing:true});
  await p.open('game');
  assert.match(el('loading').textContent,/不完整/);
  assert.equal(el('playback').disabled,true);
  assert.deepEqual(seen,[]);
});
