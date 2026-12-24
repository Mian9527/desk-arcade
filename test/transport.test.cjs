'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),{createHash}=require('node:crypto');
const {encode,selectEncoding,sendRoom,sendSharedFrame}=require('../release/transport.cjs');
const Frame=require('../release/public/shared-frame.js');
const P=require('../release/public/parcel/engine.js'),C=require('../release/public/cart/engine.js');
const dir=path.join(__dirname,'../release/public');
const json=v=>JSON.parse(JSON.stringify(v));
test('Brotli and gzip decode to the original, including binary WASM',()=>{
  for(const item of ['hall.js','island/game.wasm']){
    const raw=fs.readFileSync(path.join(dir,item)),{gzip,br}=encode(raw);
    assert.deepEqual(zlib.gunzipSync(gzip),raw);
    assert.deepEqual(zlib.brotliDecompressSync(br),raw);
  }
  assert.equal(selectEncoding('gzip, deflate, br'),'br');
  assert.equal(selectEncoding('gzip; q=1, BR;q=0.8'),'gzip');
  assert.equal(selectEncoding('br;q=0,gzip;q=0'),'');
  assert.equal(selectEncoding('br;q=0,*;q=1'),'gzip');
  assert.equal(selectEncoding(),'');
});
test('hall thumbnail URLs are immutable only for the matching bytes and account for all covers',()=>{
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const css=fs.readFileSync(path.join(dir,'hall.css'),'utf8');
  const urls=[...(html+css).matchAll(/(thumbs\/[a-z-]+\.webp)\?v=([a-f0-9]{16})/g)];
  const used=[...new Set(urls.map(v=>v[1]))].sort();
  const files=fs.readdirSync(path.join(dir,'thumbs')).filter(name=>name.endsWith('.webp')).map(name=>'thumbs/'+name);
  assert.deepEqual(used,files.sort());
  let bytes=0;
  for(const [,name,version] of urls){
    const buf=fs.readFileSync(path.join(dir,name));
    assert.equal(createHash('sha256').update(buf).digest('hex').slice(0,16),version);
    bytes+=buf.length;
  }
  const games=[...html.matchAll(/<a class="game ([a-z]+)"/g)].map(m=>m[1]);
  const catalog=require('../release/cabinets.cjs');
  const cabinets=catalog.map(game=>game.id);
  assert.equal(games.length,15+cabinets.length);
  assert.equal(new Set(games).size,games.length);
  for(const key of cabinets)assert.ok(games.includes(key),key);
  for(const key of games){
    if(!cabinets.includes(key)){
      assert.ok(css.includes('url(thumbs/'+key+'.webp?v='),key);
      continue;
    }
    const {family,title}=catalog.find(row=>row.id===key);
    const webp=['tiles','cards'].includes(family)&&fs.existsSync(path.join(dir,key,'cover.webp'));
    const poker=webp&&family==='cards';
    const illustrated=fs.existsSync(path.join(dir,'art',key+'-thumb.webp'));
    assert.ok(illustrated||webp,key+' 缺少大厅插画，见游戏封面生成规范.md');
    if(illustrated){
      const small='art/'+key+'-thumb.webp';
      const full='art/'+key+'-cover.webp';
      assert.ok(html.includes('src="'+small+'"'),key);
      const thumb=fs.readFileSync(path.join(dir,small));
      const original=fs.readFileSync(path.join(dir,full));
      assert.equal(thumb.toString('ascii',8,12),'WEBP',key);
      assert.equal(original.toString('ascii',8,12),'WEBP',key);
      assert.ok(thumb.length<64000&&thumb.length<original.length,key);
    }
    const art=key+(poker?'/thumb.webp':webp?'/cover.webp':'/cover.svg');
    if(!illustrated)assert.ok(html.includes('src="'+art+'"'),key);
    if(webp)assert.equal(fs.readFileSync(path.join(dir,art)).toString('ascii',8,12),'WEBP');
    else assert.match(fs.readFileSync(path.join(dir,art),'utf8'),/<svg\b/);
    if(poker){
      const thumb=fs.statSync(path.join(dir,art));
      const full=fs.readFileSync(path.join(dir,key,'cover.webp'));
      assert.ok(thumb.size<full.length&&thumb.size<64000,key);
      assert.equal(full.toString('ascii',8,12),'WEBP',key);
      assert.ok(html.includes('src="'+key+'/logo.svg" alt="'+title+'"'),key);
      assert.match(fs.readFileSync(path.join(dir,key,'logo.svg'),'utf8'),/<svg\b/,key);
    }
    const entry=fs.readFileSync(path.join(dir,key,'index.html'),'utf8');
    const scripts=Array.from(entry.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/g));
    assert.deepEqual(scripts.slice(0,2).map(m=>m[1]),['/chat.js','/solo.js'],key);
    assert.ok(scripts.length>2&&scripts.every(m=>/\bdefer\b/.test(m[0])),key);
    if(key==='bigtwo')assert.doesNotMatch(scripts[0][0],/data-chat="public"/);
    else assert.match(scripts[0][0],/\bdata-chat="public"/);
    for(const [,ref] of entry.matchAll(/<(?:script|link|img|use)\b[^>]*\b(?:src|href)=["']([^"'#]+)(?:#[^"']*)?["']/g)){
      if(ref.startsWith('data:'))continue;
      assert.doesNotMatch(ref,/^(?:[a-z]+:|\/\/)/i,key);
      const file=ref.startsWith('/')?path.join(dir,ref):path.join(dir,key,ref);
      assert.ok(fs.existsSync(file),key+' missing '+ref);
    }
    assert.ok(html.includes('href="'+key+'/"'));
  }
  assert.ok(bytes<850000);
});
function client(seat,protocol='arcade.v2'){
  return {seat,protocol,readyState:1,bufferedAmount:0,out:[],send(data,options){this.out.push([JSON.parse(data),options])}};
}
test('seats keep credentials out of compression, including resume, ticket rotation and old clients',()=>{
  const a=client(0),b=client(1,''),reconnect=client(0);
  const msg={type:'room',ticket:'first',code:'2468',game:{turn:0}};
  for(const ws of [a,b,reconnect]){
    sendRoom(ws,msg);sendRoom(ws,msg);sendRoom(ws,{...msg,ticket:'next'});
    assert.deepEqual(ws.out[0],[msg,{compress:false}]);
    assert.equal(ws.out[1][0].ticket,ws.protocol?undefined:'first');
    assert.equal(ws.out[2][0].ticket,'next');
    for(const [data,opts] of ws.out)if(data.ticket)assert.equal(opts.compress,false);
  }
  assert.equal(msg.ticket,'first');
});
for(const [kind,game] of [['parcel',P],['cart',C]]){
  test(kind+' preserves every visible field and event across missed frames, slow peers and a new round',()=>{
    const clients=[client(0),client(1),client(2,'')],r={clients,turn:0};
    for(let turn=1;turn<=2;turn++){
      const g=game.make(217+turn,0,[],4,1);
      r.turn=turn;r.sentEvents=new WeakMap();
      let saved=0,full=0,deltas=0;
      for(let i=0;i<1500&&g.phase!=='end';i++){
        game.step(g);if(i%10!==0&&g.phase!=='end')continue;
        const view=game.view(g),expected=json(view);
        clients[1].bufferedAmount=(i%100<50&&g.phase!=='end')?200000:0;
        sendSharedFrame(r,view);
        for(const c of clients){
          if(c.bufferedAmount){assert.equal(c.out.length,0);continue}
          const [m]=c.out.shift();
          assert.equal(m.host,c.seat===0);assert.equal(m.me,c.seat);assert.equal(m.turn,turn);
          if(c.protocol){
            if(m.snap.keepFrom!=null)deltas++;
            c.prior=Frame.unpack(m.snap,c.prior);
            assert.deepEqual(c.prior,expected);
            if(c.seat===0)saved+=JSON.stringify(m.snap).length;
          }else{
            assert.deepEqual(m.view,expected);full+=JSON.stringify(m.view).length;
          }
        }
      }
      assert.ok(deltas>0);assert.ok(saved<full);
    }
  });
}
test('all lobby and game preload hints refer to existing same-origin resources',()=>{
  const base='https://arcade.example';
  for(const file of fs.readdirSync(dir,{recursive:true}).filter(f=>path.basename(f)==='index.html')){
    const html=fs.readFileSync(path.join(dir,file),'utf8');
    for(const [tag] of html.matchAll(/<link\s+[^>]*rel="preload"[^>]*>/g)){
      const link=tag.match(/href="([^"]+)"/)[1];
      const url=new URL(link,base+'/'+file.split(path.sep).join('/'));
      assert.equal(url.origin,base);
      assert.ok(fs.existsSync(path.join(dir,url.pathname)),file+' '+link);
    }
  }
});
