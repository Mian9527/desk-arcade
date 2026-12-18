'use strict';
// Exercise the actual renderer while the simulation is running. Checking the
// simulation alone would miss errors that stop the next animation frame.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const E=require('../release/public/dungeon/engine.js'),D=require('../release/public/dungeon/data.js');
const {travel,decision}=require('./expedition.cjs');
const dir=path.join(__dirname,'../release/public/dungeon');
const code=fs.readFileSync(path.join(dir,'paint.js'),'utf8');
function painter(){
 const stack=[];
 const coords=(...args)=>{for(const v of args)if(!Number.isFinite(v))throw Error('Non-finite geometry '+args)};
 const noop=()=>{};
 const ctx={
   globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
   arc(x,y,r,a,b){coords(x,y,r,a,b);if(r<0)throw Error('Negative radius')},
   createRadialGradient(...args){coords(...args);return {addColorStop(i,c){
     if(!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(c))throw Error('Invalid gradient '+c)
   }}},
   drawImage(img,...args){if(!img)throw Error('Missing sprite');coords(...args)},
   ellipse:coords,rotate:coords,translate:coords,scale:coords,beginPath:noop,stroke:noop,fill:noop,closePath:noop,
   fillText:noop,strokeText:noop,fillRect:coords,roundRect:coords,lineTo:coords,moveTo:coords,quadraticCurveTo:coords,setLineDash:noop
 };
 class Image{
   set src(url){
    const file=url.startsWith('/')?path.join(dir,'..',url):path.join(dir,url);
    assert.ok(fs.existsSync(file),file);
    this.naturalWidth=1536;this.naturalHeight=1024;this.onload();
   }
 }
 const canvas=()=>({getContext:()=>ctx,width:1500,height:900});
 const art=vm.runInNewContext(code+'\nDungeonPaint',{TinyVault:E,VaultData:D,document:{getElementById:canvas,createElement:canvas},Image,matchMedia:()=>({matches:false})},{filename:'paint.js'});
 return g=>{
  try{
   g.events.forEach(art.onEvent);g.events.length=0;
   art.draw(g,E.dt);assert.equal(stack.length,0);
  }catch(e){e.message+=' while painting '+[g.weapon,g.floor,g.area,g.time].join('/');throw e}
 };
}
test('all thirty weapons, six active arts and awakened attacks draw with valid resources and geometry',()=>{
 const draw=painter();
 for(const {id} of D.arms){
  const g=E.init(98123,3);E.begin(g,id);
  g.floor=3;g.energy=100;g.p.ifr=30;
  let attacked=false;
  for(let n=0;n<360;n++){
   if(g.phase!=='play'){assert.ok(E.choose(g,decision(g)));continue}
   E.step(g,travel(g));
   if(g.events.some(e=>e.type==='attack'&&e.id===id))attacked=true;
   if(n%7===0||g.events.some(e=>e.type==='attack'||e.type==='cast'))draw(g);
  }
  assert.ok(g.casts,id+' did not cast');
  assert.ok(attacked,id+' did not attack');
 }
});
test('all rooms, late boss phases, map hazards and skill effects survive repeated animation frames',()=>{
 const draw=painter();
 for(const area of [...D.stages,...D.bosses]){
  const boss=D.bosses.includes(area);
  const g=E.init(7311,3,true);E.begin(g,'sword');
  if(boss){
   g.boss=area;g.floor=4;g.mobs=[];g.spawned=g.target;g.floorKills=g.target;E.step(g);
   E.choose(g,-1);E.choose(g,0);
   g.mobs[0].hp=Math.floor(g.mobs[0].max*.28);
  }else g.area=area;
  assert.equal(g.area,area);
  g.p.ifr=99;g.cool.attack=99;
  for(let n=0;n<610;n++){
   if(g.phase==='play')E.step(g,{x:Math.cos(n/45),y:Math.sin(n/45)});
   else assert.ok(E.choose(g,decision(g)));
   if(n%20===0)draw(g);
  }
 }
 const g=E.init(48,3,true);E.begin(g,'void');
 for(const [k,v] of Object.entries(D.skills))g.ability[k]=v[4];
 const full=E.restore(E.save(g));
 for(let n=0;n<720;n++){
  if(full.phase==='play')E.step(full,{x:Math.sin(n/43),y:Math.cos(n/50),dash:n%40===0,cast:true});
  else E.choose(full,decision(full));
  if(n%7===1)draw(full);
 }
});
