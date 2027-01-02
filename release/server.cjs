'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const chessPilots=['xiangqi','weiqi','chess','shogi','draughts','gomoku','morris','oware'];
const classicCards=['klondike','hearts','cribbage','gin'];
const roomPilots=[...chessPilots,...classicCards,'reversi','fourline','matchthree','zhajinhua','douniu','snake','rainbow'];
const classicGames=['minesweeper','sokoban','huarong','merge','jigsaw','spider','freecell','pingpong','breakout',...roomPilots];
const {games:puzzleGames}=require('./public/tatham/frames.js');
const {createHash}=require('node:crypto');
const {compression,encode,selectEncoding}=require('./transport.cjs');
const {WebSocketServer}=require('./vendor/ws');
const protocol=require('./online-protocol.cjs');
const {ChatHub}=require('./chat.cjs');
const {Tables}=require('./table.cjs');
const port=Number(process.argv[3]??8000);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('无效的端口号');
const root=path.join(__dirname,'public');
function interfaces(){
  return Object.entries(os.networkInterfaces()).flatMap(([name,list])=>list.map(dev=>({...dev,name})))
    .filter(x=>x.family==='IPv4'&&!x.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))
    .sort((a,b)=>priority(b)-priority(a));
}
function priority(x){
  return /本机网卡|^(以太网|Ethernet|WLAN|Wi-Fi)/i.test(x.name)?3:
    /virtualbox|VMware|WSL|Default Switch|VPN|TUN|loopback/i.test(x.name)?0:1;
}
const all=interfaces(),loopback={address:'127.0.0.1',netmask:'255.255.255.255'};
const nic=process.argv[2]?[...all,loopback].find(x=>x.address===process.argv[2]):all[0]||loopback;
if(!nic)throw Error('请指定本机当前局域网 IPv4 地址，或使用 127.0.0.1 仅在本机游玩');
const ip=nic.address;
const {host,origin,socketOrigin}=require('./origin.cjs')(ip,port,process.env.ARCADE_PUBLIC_ORIGIN);
const gate=process.env.ARCADE_PUBLIC_ORIGIN?require('./invites.cjs').gate(origin):null;
// A production launch must never inherit another test instance's storage.
const data=path.join(__dirname,port===8000?'data':'data-'+port);
fs.mkdirSync(data,{recursive:true});
const {Tables:Auction}=require('./auction/table.cjs');
const {Profiles}=require('./island/profile.cjs');
const {League}=require('./island/league.cjs');
const profiles=new Profiles(path.join(data,'island.sqlite'));
const {MahjongRooms}=require('./mahjong-room.cjs');
const {GdyRooms}=require('./gdy-room.cjs');
const {BannerRooms}=require('./banner-room.cjs');
const {PufferRooms}=require('./puffer-room.cjs');
const {EchoRooms}=require('./echo-room.cjs');
const {ParcelRooms}=require('./parcel-room.cjs');
const {CartRooms}=require('./cart-room.cjs');
const {OfficeRooms}=require('./office-room.cjs');
const {TankRooms}=require('./tank-room.cjs');
// Single-player saves stay on the device. Each game reports presence independently.
function soloPresence(){return {
  rooms:new Map(),
  message(ws,msg){
    if(msg?.op!=='state'||typeof msg.active!=='boolean'||msg.active===this.rooms.has(ws))return;
    if(msg.active)this.rooms.set(ws,{solo:true,game:{phase:'play'}});
    else this.rooms.delete(ws);
    this.onActivity();
  },
  logout(ws){this.rooms.delete(ws)},
  close(){this.rooms.clear()}
};
}
const catalog=require('./cabinets.cjs'),cabinets=catalog.map(game=>game.id);
const {OnlineRooms}=require('./online-room.cjs');
const onlineGames=require('./online-games.cjs');
const services={
  relay:soloPresence(),
  fog:soloPresence(),
  ...Object.fromEntries(cabinets.map(name=>[name,onlineGames[name]?new OnlineRooms(name,onlineGames[name]):soloPresence()])),
  mahjong:new MahjongRooms(),
  bigtwo:new (require('./bigtwo-room.cjs').BigTwoRooms)(),
  gdy:new GdyRooms(),
  banner:new BannerRooms(),
  puffer:new PufferRooms(),
  echo:new EchoRooms(),
  parcel:new ParcelRooms(),
  cart:new CartRooms(),
  office:new OfficeRooms(),
  dungeon:new OnlineRooms('dungeon',onlineGames.dungeon),
  tanks:new TankRooms(),
  arena:new Tables(path.join(data,'arena.sqlite')),
  auction:new Auction(path.join(data,'auction.sqlite')),
  island:new League(profiles)
};
const codeTaken=code=>Object.values(services).some(s=>s.rooms.has(code));
for(const svc of Object.values(services)){
  if(typeof svc.busy==='function')svc.busy=codeTaken;
  else svc.codeTaken=codeTaken;
}
const live=new WebSocketServer({noServer:true,maxPayload:420000,perMessageDeflate:compression,clientTracking:true});
const chat=new ChatHub(services,live.clients);
function activity(){
  const games={};
  for(const [name,svc] of Object.entries(services)){
    const active=[...svc.rooms.values()].filter(r=>name==='island'?['racing','countdown'].includes(r.state):r.game&&r.game.phase!=='end').length;
    games[name]={active,online:0,rooms:svc.rooms.size};
  }
  for(const c of live.clients)if(c.readyState===1&&games[c.service])games[c.service].online++;
  return games;
}
const mime={'.wav':'audio/wav','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png'};
const assets=new Map();
function addAsset(pathName,buf,ext){
  const etag='"'+createHash('sha256').update(buf).digest('hex').slice(0,24)+'"';
  const zip=/^\.(css|js|svg|html|wasm)$/.test(ext)?encode(buf):null;
  assets.set(pathName,{buf,zip,etag,ext});
}
function loadAssets(dir,prefix){
  for(const f of fs.readdirSync(dir,{withFileTypes:true})){
    if(!/^[\w.-]+$/.test(f.name)||f.name.startsWith('.'))continue;
    if(f.isDirectory()&&['thumbs','art','material',...Object.keys(services)].includes(f.name)){loadAssets(path.join(dir,f.name),prefix+f.name+'/');continue;}
    const ext=path.extname(f.name);if(!mime[ext]||!f.isFile())continue;
    addAsset(prefix+f.name,fs.readFileSync(path.join(dir,f.name)),ext);
  }
}
loadAssets(root,'/');
// Shared local-only puzzle engines, kept once outside individual game folders.
loadAssets(path.join(root,'tatham'),'/tatham/');
loadAssets(path.join(root,'tatham','vendor'),'/tatham/vendor/');
// Standalone demo, outside the cabinet registry. Only expose browser assets.
const practice=path.join(__dirname,'practice');
const practiceRoot=fs.existsSync(practice)?practice:path.resolve(__dirname,'../standalone/practice');
if(fs.existsSync(path.join(practiceRoot,'index.html'))){
  const files=JSON.parse(fs.readFileSync(path.join(practiceRoot,'manifest.json'),'utf8'));
  const {readAssets}=require(path.join(practiceRoot,'assets.cjs'));
  const three=assets.get('/office/three.js');
  const shared=name=>name==='three.js'?three.buf:fs.readFileSync(path.join(root,'office','THREE-LICENSE'));
  mime['.practice-license']='text/plain; charset=utf-8';
  for(const [name,bytes] of readAssets(files,shared)){
    if(name==='showcase3d/three.js')assets.set('/practice/'+name,three);
    else addAsset('/practice/'+name,bytes,name.endsWith('.mjs')?'.js':path.extname(name)||'.practice-license');
  }
}
// Keep local pages and their saves independent. Invitation URLs load only
// the network client and the public renderer for the selected game.
const roomPage=assets.get('/online.html').buf.toString();
assets.delete('/online.html');
for(const {id,title,category} of [...catalog,{id:"dungeon",title:"小小地下城"}]){
  const spec=onlineGames[id];
  if(!spec)continue;
  const url='/'+id+'/',local=assets.get(url+'index.html').buf.toString();
  if(!['highrise','rail'].includes(id))addAsset(url+'index.html',Buffer.from(local.replace('src="/solo.js"','src="/solo.js" data-online')),'.html');
  if(spec.kind==='shared'||spec.frameScript){
    const bootstrap=spec.frameScript||'/online-clock.js';
    const embedded=local.replace(/<script[^>]+src="\/(?:chat|solo)\.js"[^>]*><\/script>/g,'')
      .replace('<head>','<head><script src="'+bootstrap+'"></script><script defer src="/solo.js" data-shared></script>');
    addAsset(url+'shared.html',Buffer.from(embedded),'.html');
  }
  const cover=['/art/'+id+'-cover.webp',url+'cover.webp',url+'cover.svg',url+'art/keyart.jpg'].find(p=>assets.has(p));
  const scripts=spec.kind==='flight'?['engine.js','map.js']:spec.kind==='tiles'?['/mahjong/tiles.js','/online-table.js']:spec.scripts||[];
  const guide=spec.guide?local.match(/<dialog id="guide"[\s\S]*?<\/dialog>/)?.[0]:'';
  const template=category==='table'?roomPage.replace('<body>','<body data-table-entry>'):roomPage;
  const page=(spec.onlineOnly?template.replace(/<a class="gold" href="\.\/\?solo=1">[\s\S]*?<\/a>/,''):template).replaceAll('{{title}}',title).replaceAll('{{cover}}',cover)
    .replace(/<dialog id="guide"[\s\S]*?<\/dialog>/,fallback=>guide||fallback)
    .replace('<!-- canvas -->',spec.canvas?`<canvas id="sheet" width="${spec.canvas[0]}" height="${spec.canvas[1]}" aria-label="${title}"></canvas>`:'')
    .replace('<!-- renderer -->',(['captain','spy','pawpark','highrise','rail'].includes(id)?'<link rel="stylesheet" href="style.css">':'')+scripts.map(s=>`<script defer src="${s}"></script>`).join(''));
  addAsset(url+'online.html',Buffer.from(page),'.html');
}
// Match real deck families, including the classics listed outside the regional catalog.
const pokerTables=new Set(['gdy','klondike','hearts','cribbage','gin','whist','eights','spider','freecell','zhajinhua','douniu','accord',
  ...catalog.filter(g=>g.family==='cards').map(g=>g.id)]);
// Attach the same guide controller to every game, including second-level pages.
for(const id of Object.keys(services)){
  for(const page of ['index','online','shared']){
    const url='/'+id+'/'+page+'.html',file=assets.get(url);
    if(!file)continue;
    const portraits=id!=='island'&&page!=='shared'
      ? '<link rel="stylesheet" href="/portraits.css"><script src="/portraits.js"></script>' : '';
    const html=file.buf.toString().replace('<head>','<head>'+portraits);
    const title=catalog.find(item=>item.id===id)?.title||html.match(/<title>([^<·]+)/)?.[1].trim();
    const launch=page==='index'&&id!=='island';
    const cover=['/art/'+id+'-cover.webp','/'+id+'/cover.webp','/'+id+'/cover.svg','/'+id+'/art/keyart.jpg',
      '/'+id+'/art/cover.webp','/'+id+'/art/hero.jpg','/art/launch.jpg'].find(p=>assets.has(p));
    const layout=launch?`<link rel="stylesheet" href="/cabinet.css"><script defer src="/cabinet.js" data-id="${id}" data-title="${title}" data-cover="${cover||''}"></script>`:'';
    const plays='doudizhu guandan shangyou chudi zhengfen qianfen shuangkou pdk paoyao wsk dgg baohuang gouji daban redten wakeng tractor pengyou zhaojia chao sandayi gongzhu hearts whist eights gin cribbage fiftyone rainbow'.split(' ').includes(id)
      ? '<link rel="stylesheet" href="/seat-plays.css"><script src="/seat-plays.js" data-game="'+id+'"></script>' : '';
    const rivers='wuhan hebei qilu jinma zhongyuan hainan guangxi hefei northwest ximah yunma guima ganma fuma dongma tianma beima nanjing shangma hangma changma hkmah mcr twmah guangma'.split(' ').includes(id)
      ? '<link rel="stylesheet" href="/seat-plays.css"><script defer src="/seat-rivers.js"></script>' : '';
    const showdown=plays||rivers||['mahjong','holdem','douniu','zhajinhua','shisanzhang','accord','twentyfour'].includes(id)
      ? (rivers||id==='mahjong'?'<script src="/meld-faces.js"></script>':'')+'<link rel="stylesheet" href="/showdown.css"><script src="/showdown.js" data-game="'+id+'"></script>' : '';
    const deck=pokerTables.has(id)?(html.includes('href="/gdy/cards.css"')?'':'<link rel="stylesheet" href="/gdy/cards.css">')+
      (id==='gdy'||html.includes('src="/gdy/cards.js"')?'':'<script src="/gdy/rules.js"></script><script src="/gdy/cards.js"></script>'):'';
    const cardBoard=plays&&pokerTables.has(id);
    const table=rivers||cardBoard?(rivers&&page==='online'?'<link rel="stylesheet" href="/mahjong/tiles.css">':'')+
      '<link rel="stylesheet" href="/game-table.css">'+(rivers?'<script src="/regional-tiles.js"></script>':'')+
      `<script src="/game-table.js" data-kind="${rivers?'tiles':'cards'}" data-game="${id}" data-online="${page==='online'?1:0}"></script>`:'';
    // Opt in only the selected cabinets. Keep shared/replay clients untouched.
    const pilot=(launch&&['mahjong','bridges','rummikub',...puzzleGames,...classicGames].includes(id))||((id==='rummikub'||roomPilots.includes(id))&&page==='online');
    const chessEntry=chessPilots.includes(id)||classicCards.includes(id);
    const reader={xiangqi:'records',chess:'match',shogi:'match',draughts:'match'}[id];
    const entry=pilot?(id==='matchthree'&&!launch?'<script defer src="engine.js"></script><script defer src="levels.js"></script>':'')+
      (id==='klondike'&&!launch?'<script defer src="deals.js"></script>':'')+
      (chessEntry&&!launch?'<script defer src="engine.js"></script>'+(reader?`<script defer src="${reader}.js"></script>`:''):'')+
      (id==='rainbow'&&!launch?'<script defer src="store.js"></script>':'')+
      (roomPilots.includes(id)&&!launch&&id!=='douniu'?'<script defer src="/arcade-new.js"></script>':'')+(launch?'':'<link rel="stylesheet" href="/cabinet.css" media="(min-width:768px) and (min-height:600px)">')+
      '<link rel="stylesheet" href="/gdy/entry-panel.css"><link rel="stylesheet" href="/gdy/entry.css">'+
      (id==='mahjong'?'':'<link rel="stylesheet" href="/gdy/choice.css"><script defer src="/gdy/choice.js"></script>')+
      (chessEntry?`<link rel="stylesheet" href="/gdy/board-entry.css"><script defer src="/gdy/board-entry.js" data-game="${id}"></script>`:'')+
      `<script defer src="/gdy/entry.js" data-game="${id}"></script>`:'';
    const settings=pilot||id==='gdy'?'<link rel="stylesheet" href="/gdy/settings.css"><script defer src="/gdy/settings.js"></script>':'';
    const pilotStyles=pilot||(id==='gdy'&&launch)?
      '<link rel="stylesheet" href="/gdy/entry-controls.css" media="(min-width:768px) and (min-height:600px)">'+
      '<link rel="stylesheet" href="/gdy/entry-bar.css" media="(min-width:768px) and (min-height:600px)">':'';
    const script=deck+showdown+plays+rivers+table+layout+settings+entry+pilotStyles+`<script defer src="/manual.js" data-title="${title}"></script>`;
    addAsset(url,Buffer.from(html.replace('</head>',script+'</head>')),'.html');
  }
}
// The historical viewer boots the original renderer with a local, receive-only socket.
for(const name of Object.keys(services)){
  const prefix='/'+name+'/';
  if(puzzleGames.includes(name)){
    const viewer=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>谜题复盘</title>
      <body data-game="${name}" style="margin:0;background:#062e35;color:#fff;display:flex;align-items:center;justify-content:space-around;height:100vh;overflow:hidden;font:32px system-ui">
      <div id="puzzle"><canvas id="puzzlecanvas" width="720" height="720"></canvas><div id="statusbar" hidden></div></div>
      <form id="gamemenu" hidden><button id="undo"></button><button id="redo"></button><ul id="gametype"><li></li></ul></form>
      <section style="width:480px;text-align:center"><h1 style="font-size:45px;color:#ffdc89"></h1><p></p><strong></strong></section>
      <script src="/tatham/config.js"></script><script src="/tatham/tiles.js"></script><script src="/tatham/frames.js"></script>
      <script src="/tatham/film.js"></script><script src="/tatham/vendor/${name}.js"></script></body></html>`;
    addAsset(prefix+'seat-replay.html',Buffer.from(viewer),'.html');
    continue;
  }
  if(name==='bridges'){
    const viewer='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>连桥复盘</title><body style="margin:0;overflow:hidden"><canvas width="1440" height="810"></canvas><script src="film.js"></script></body></html>';
    addAsset(prefix+'seat-replay.html',Buffer.from(viewer),'.html');
    continue;
  }
  const page=assets.get(prefix+'online.html')||assets.get(prefix+'index.html');
  const html=page.buf.toString().replace(/<head\b[^>]*>/i,'$&<script src="/seat-screen.js"></script>')
    .replace(/<script[^>]*src="\/chat.js"[^>]*><\/script>/g,'');
  addAsset(prefix+'seat-replay.html',Buffer.from(html),'.html');
}
const relayBook=require('./public/relay/book.js');
const gameAssets=[
  '/solo.js',
  ...cabinets.flatMap(name=>['/'+name+'/index.html','/'+name+'/cover.svg']),
  ...['inquiry.js','campaign.js','plates.js','tide.css','tide.js','lost-sounds.js','tape.js',
    ...require('./public/fog/book.js').landscapes.slice(1).map(name=>name+'.webp'),
    ...Array.from({length:9},(_,i)=>'voyage-'+String(i+2).padStart(2,'0')+'.js')
  ].map(name=>'/fog/'+name),
  ...['campaign.js','cases.js','inquiry.js','boards.js','boards.css',
      ...relayBook.chapters.map((_,i)=>'volume-'+String(i+1).padStart(2,'0')+'.js'),
      ...relayBook.callers.map(p=>p.image+'.webp'),...Object.keys(relayBook.illustrations).map(id=>'art/'+id+'.webp')
  ].map(name=>'/relay/'+name),
  ...["stage.css","lines.js","direction.js","cabin.webp","station.webp","apartment.webp","lamplight.webp","bazaar.webp","empty.webp","counter.webp","radio.webp","noodles.webp","shutter.webp","waterline.webp","switchboard.webp","pontoon.webp","openwater.webp","repair.webp","console.webp","yan.webp","xu.webp","xi.webp","gu.webp","he.webp","tao.webp","lu.webp","tang.webp"].map(name=>'/fog/'+name),
  ...["index.html","cover.webp","relay.css","portrait.webp","market.webp","devices.js","rescue.css","book.js","engine.js","controls.js","sound.js","stamp.svg","seo.webp","kang.webp","baek.webp","exchange.webp","news.webp","tower.webp","track.webp","arcade.webp","depot.webp","library.webp","under.webp","dawn.webp","hillside.webp"].map(name=>'/relay/'+name)
];
for(const item of ['/index.html',...gameAssets,'/shared-frame.js',...['index.html','cover.webp','title.webp','fog.css','engine.js','book.js','sound.js','puzzles.js','stamp.svg','app.js','pier.webp','home.webp','studio.webp','diner.webp','booth.webp','bay.webp','lane.webp','shed.webp'].map(f=>'/fog/'+f),...['index.html','mahjong.css','rules.js','tiles.js','motion.js','table.js','app.js','cover.webp','felt.webp','logo.svg'].map(f=>'/mahjong/'+f),...['index.html','gdy.css','rules.js','app.js','cards.js','table.js','cover.webp','avatars.webp','logo.svg'].map(f=>'/gdy/'+f),...['index.html','rules.js','art.js','battle.js','app.js','war.js','banner.css','cover.webp','logo.svg','portraits.webp','army.webp','tiles.webp'].map(f=>'/banner/'+f),'/puffer/index.html','/puffer/app.js','/puffer/table.css','/puffer/cover.webp','/puffer/logo.svg','/echo/index.html','/echo/engine.js','/echo/net.js','/echo/scene.js','/echo/app.js','/echo/echo.css','/echo/cover.webp','/echo/logo.webp','/parcel/index.html','/parcel/parcel.css','/parcel/engine.js','/parcel/app.js','/parcel/scene.js','/parcel/cover.webp','/parcel/logo.webp','/cart/index.html','/cart/cart.css','/cart/engine.js','/cart/app.js','/cart/scene.js','/cart/cover.webp','/cart/logo.webp','/office/index.html','/office/office.css','/office/logic.js','/office/app.js','/office/scene.js','/office/three.js','/office/cover.webp','/office/logo.webp','/art/dahuang.webp','/island/title.webp','/dungeon/index.html','/dungeon/art/keyart.jpg','/dungeon/art/weapons.webp','/dungeon/engine.js','/dungeon/app.js','/tanks/index.html','/tanks/art/cover.webp','/tanks/art/title.webp','/tanks/art/blocks.webp','/tanks/world.js','/island/index.html','/arena/index.html','/auction/index.html','/island/game.wasm','/art/pilots.webp'])
  if(!assets.has(item))throw Error('缺少资源 '+item);
const content=createHash('sha256');
content.update(fs.readFileSync(path.join(__dirname,'chat.cjs')));
for(const [name,file] of [...assets].sort(([a],[b])=>a<b?-1:a>b?1:0))content.update(name).update(file.etag);
for(const name of ['server.cjs','cabinets.cjs','transport.cjs','origin.cjs','mahjong-room.cjs','mahjong-game.cjs','gdy-room.cjs','gdy-game.cjs','banner-room.cjs','banner-ai.cjs','puffer-deck.cjs','puffer-extra.json','puffer-game.cjs','puffer-room.cjs','echo-room.cjs','parcel-room.cjs','cart-room.cjs','office-room.cjs','tank-game.cjs','tank-room.cjs','table.cjs','game.cjs','strategy.cjs','island/league.cjs','island/profile.cjs','island/race.wasm','auction/game.cjs','auction/table.cjs'])content.update(fs.readFileSync(path.join(__dirname,name)));
content.update(fs.readFileSync(path.join(__dirname,'journal.cjs')));
content.update(fs.readFileSync(path.join(__dirname,'admin.cjs')));
content.update(fs.readFileSync(path.join(__dirname,'seat-replay.cjs')));
for(const name of fs.readdirSync(__dirname).filter(n=>/^online-[a-z-]+\.cjs$/.test(n)).sort())
  content.update(fs.readFileSync(path.join(__dirname,name)));
const version=content.digest('hex').slice(0,12);
const allowed=remote=>{
  if(!remote)return false;
  const bits=v=>v.split('.').reduce((n,s)=>(n<<8)|Number(s),0);
  return (bits(remote)&bits(nic.netmask))===(bits(ip)&bits(nic.netmask));
};
const admin=require('./admin.cjs').createAdmin(data,origin,ip);
const httpServer=http.createServer({maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000},(req,res)=>{
  function reject(n){res.writeHead(n,{'Cache-Control':'no-store'});res.end();}
  if(req.headers.host!==host||!allowed(req.socket.remoteAddress))return reject(403);
  const pathname=req.url.split('?')[0];
  if(pathname==='/admin/api')return admin(req,res,journal);
  const adminPage=['/admin','/admin/','/admin.js','/admin.css','/seat-player.js'].includes(pathname);
  if(!adminPage&&gate&&!gate.authorized(req)){
    const renderer=assets.has(pathname)&&(!pathname.endsWith('.html')||/\/(seat-replay|shared)\.html$/.test(pathname));
    if(!renderer||!admin.canRender?.(req))return gate.login(req,res);
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return reject(405);
  if(pathname==='/admin')return redirect('/admin/');
  if(pathname==='/health'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({game:'arcade',version,ok:true,games:activity()}));return;
  }
  function redirect(target){res.writeHead(302,{'Location':target,'Cache-Control':'no-store'});res.end();}
  if(pathname[0]==='/'&&Object.hasOwn(services,pathname.slice(1)))return redirect(pathname+'/'+req.url.slice(pathname.length));
  if(pathname==='/'&&req.url.includes('?')){
    const code=new URL(req.url,origin).searchParams.get('room');
    if(code&&/^\d{4}$/.test(code)){
      const route=Object.keys(services).find(n=>services[n].rooms.has(code)&&!services[n].rooms.get(code).solo)||'auction';
      return redirect('/'+route+'/?room='+code);
    }
  }
  let resource=pathname==='/admin/'?'/admin.html':pathname.endsWith('/')?pathname+'index.html':pathname;
  // Unified launch screen. Local games and shared frames retain their own clients.
  if(resource.endsWith('/index.html')){
    const entry=resource.slice(0,-'index.html'.length)+'online.html';
    const query=new URLSearchParams(req.url.split('?')[1]);
    if(assets.has(entry)&&((!['/highrise/index.html','/rail/index.html'].includes(resource)&&!query.has('solo'))||query.has('room')||query.has('online')))resource=entry;
  }
  const file=assets.get(resource);
  if(!file)return reject(404);
  const encoding=file.zip&&selectEncoding(req.headers['accept-encoding']);
  const body=encoding?file.zip[encoding]:file.buf;
  const immutable=pathname.startsWith('/thumbs/')&&req.url===pathname+'?v='+file.etag.slice(1,17);
  const etag=encoding?file.etag.slice(0,-1)+'-'+encoding+'"':file.etag;
  res.setHeader('Content-Type',mime[file.ext]);
  res.setHeader('Cache-Control',immutable?'private, max-age=31536000, immutable':'private, no-cache');
  const replay=resource.endsWith('/seat-replay.html');
  const practiceMedia=resource==='/practice/index.html'?"media-src 'self' blob:; ":"";
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; "+practiceMedia+"connect-src 'self' "+(replay?'':socketOrigin)+"; object-src 'none'; base-uri 'none'; frame-ancestors "+(replay||resource.endsWith('/shared.html')?"'self'":"'none'")+"; form-action 'self'");
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('ETag',etag);
  if(file.zip)res.setHeader('Vary','Accept-Encoding');
  if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return;}
  if(encoding)res.setHeader('Content-Encoding',encoding);
  res.setHeader('Content-Length',body.length);
  res.writeHead(200);res.end(req.method==='HEAD'?undefined:body);
});
let journal;
const routes=new Map(Object.keys(services).map(id=>['/'+id+'/play',id]));
routes.set('/play','auction');
routes.set('/chat','hall');
httpServer.on('upgrade',(req,socket,head)=>{
  const name=routes.get(req.url);
  if(req.headers.host!==host||req.headers.origin!==origin||!name||(gate&&!gate.authorized(req))||!allowed(socket.remoteAddress)||live.clients.size>=150){
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
  }
  live.handleUpgrade(req,socket,head,ws=>{ws.service=name;live.emit('connection',ws,req);});
});
live.on('connection',ws=>{
  const league=services[ws.service],island=ws.service==='island';
  const unified=league&&ws.protocol==='arcade.v3';
  if(unified)protocol.attach(ws,services);
  if(league)journal?.observe(ws,league);
  ws.ok=true;let messages=0,bytes=0,authAttempts=0,epoch=Date.now();
  ws.on('pong',()=>{
    if(!ws.ok&&league)journal?.heartbeat(ws,league,performance.now()-ws.pingAt);
    ws.ok=true;
  });
  ws.on('message',(buf,binary)=>{
    if(binary)return;
    if(Date.now()-epoch>=1000){messages=bytes=authAttempts=0;epoch=Date.now();}
    bytes+=buf.length;
    if(++messages>(island?420:70)||bytes>(island?1500000:65536)||(!island&&buf.length>4096))return ws.close(1008,'limit');
    try{
      const msg=JSON.parse(buf.toString('utf8'));
      if(msg?.op==='chat:watch'||msg?.op==='chat:send'||(msg?.op==='kick'&&!ws.cabinet&&!unified)){
        chat.message(ws,msg);
        if(msg.op==='chat:watch'&&ws.service==='hall'&&msg.presence===true&&!ws.presence){
          ws.presence=true;sendPresence(ws,presence(activity()));
        }
        return;
      }
      if(!league)return;
      if((msg?.op==='bind'||island&&msg?.op==='resume')&&++authAttempts>5)return;
      if((ws.service==='bridges'&&msg?.op==='bridgeSteps')||((ws.service==='bridges'||puzzleGames.includes(ws.service))&&msg?.op==='puzzleSteps')){
        journal?.bridgeSteps(league.rooms.get(ws),msg.frames);
        return;
      }
      if(msg?.op==='journal'){
        journal?.sample(league.rooms.get(ws),msg.data);
        return;
      }
      if(unified)protocol.dispatch(ws,services,msg);
      else league.message(ws,msg);
      if(ws.arcadeChat&&msg?.op!=='input'&&msg?.op!=='control')chat.sync(ws);
    }catch(err){
      const expose=err.constructor===Error&&!err.code;
      if(!expose&&!(err instanceof SyntaxError))console.error(err.message);
      if(ws.readyState===1)ws.send(JSON.stringify({type:'error',message:expose?err.message:'本次操作未完成，请重试'}));
    }
  });
  ws.on('error',()=>ws.terminate());
  ws.on('close',()=>{league?.logout(ws);if(league)journal?.scan(ws.service,league);reportActivity();});
  reportActivity();
});
const pulse=setInterval(()=>{
  for(const ws of live.clients){
    if(!ws.ok){ws.terminate();continue;}ws.ok=false;ws.pingAt=performance.now();ws.ping();
  }
},12000);
pulse.unref();
function close(){
  clearInterval(pulse);journal?.close();
  for(const svc of Object.values(services))svc.close();
  for(const c of live.clients)c.terminate();
  httpServer.close();httpServer.closeAllConnections();
  profiles.close();process.exit(0);
}
process.once('SIGINT',close);process.once('SIGTERM',close);
httpServer.on('error',e=>{console.error(e.code==='EADDRINUSE'?port+' 端口已有服务运行':e.message);process.exit(1);});
// Reuse the lobby socket. Batch joins and leaves, never broadcast room IDs.
let lastService='',presenceTimer;
const presence=games=>JSON.stringify({type:'arcadeChat',event:'activity',games});
function sendPresence(ws,body){
  if(ws.presence&&ws.readyState===1&&ws.bufferedAmount<65536)ws.send(body);
}
function publishPresence(){
  presenceTimer=null;
  const body=presence(activity());
  for(const ws of live.clients)sendPresence(ws,body);
}
function reportActivity(){
  const games=activity(),sum=k=>Object.values(games).reduce((a,g)=>a+g[k],0);
  const report=JSON.stringify({pid:process.pid,ip,port,version,online:sum('online'),rooms:sum('rooms'),active:sum('active'),games});
  if(report===lastService){
    for(const ws of live.clients)if(ws.arcadeChat?.manage&&!ws.cabinet)chat.sync(ws);
    return;
  }
  presenceTimer??=setTimeout(publishPresence,350).unref();
  for(const ws of live.clients)if(ws.arcadeChat)chat.sync(ws);
  try{fs.writeFileSync(path.join(data,'service.json'),report);lastService=report;}
  catch(e){console.error('无法写入服务状态',e.message);}
}
httpServer.listen({host:ip,port,exclusive:true},()=>{
  journal=require('./journal.cjs').openJournal(path.join(data,'history.sqlite'),version);
  services.mahjong.record=journal?.mahjong;
  services.banner.record=journal?.banner;
  services.puffer.record=()=>journal?.scan('puffer',services.puffer);
  for(const [name,svc] of Object.entries(services))svc.onActivity=()=>{
    journal?.scan(name,svc);reportActivity();
  };
  setInterval(()=>{
    for(const ws of live.clients)if(ws.arcadeChat?.manage&&!ws.cabinet)chat.sync(ws);
    for(const [name,svc] of Object.entries(services))if(svc.rooms.size)journal?.scan(name,svc);
  },2000).unref();
  reportActivity();console.log('摸鱼街机厅  '+origin+'/');
});
