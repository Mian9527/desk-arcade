'use strict';
const fs=require('node:fs');
const {join}=require('node:path');
const {isIPv4}=require('node:net');
const {randomBytes,randomInt,createHmac,timingSafeEqual}=require('node:crypto');
const file=join(__dirname,'access.json');
const lifetime=7*86400;
function load(){
  const cfg=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  if(!isIPv4(cfg.ip)||typeof cfg.enabled!=='boolean'||!/^[a-f0-9]{64}$/.test(cfg.secret)||
      !Array.isArray(cfg.hashes)||!cfg.hashes.length||!cfg.hashes.every(h=>/^[a-f0-9]{64}$/.test(h))){
    throw Error('Invalid access.json');
  }
  return cfg;
}
function mac(cfg,text){
  return createHmac('sha256',Buffer.from(cfg.secret,'hex')).update(text).digest('hex');
}
function codes(n){
  if(!Number.isInteger(n)||n<1||n>10000)throw Error('请输入 1 到 10000 之间的数量');
  const result=new Set();
  while(result.size<n)result.add(String(randomInt(1000000000,10000000000)));
  return [...result];
}
function replace(cfg,values){
  if(!values.length||values.length>10000||new Set(values).size!==values.length||
     !values.every(v=>/^\d{10}$/.test(v)))throw Error('请提供不重复的十位数字邀请码');
  cfg.secret=randomBytes(32).toString('hex');
  cfg.hashes=values.map(v=>mac(cfg,'invite:'+v));
  return cfg;
}
function manage([action,arg,count]){
  if(action==='init'&&(fs.existsSync(file)||!isIPv4(arg)))throw Error('请指定公网 IPv4，且不要覆盖已有配置');
  const cfg=action==='init'?{ip:arg,enabled:true}:load();
  let generated;
  if(action==='init'||action==='generate'){
    generated=codes(Number((action==='init'?count:arg)??10));
    replace(cfg,generated);
  }else if(action==='set'){
    replace(cfg,fs.readFileSync(0,'utf8').trim().split(/\s+/));
  }else if(action==='on'||action==='off'){
    cfg.enabled=action==='on';
  }else if(action!=='status'){
    throw Error('init IP [数量] | generate [数量] | set | on | off | status');
  }
  if(action!=='status'){
    const tmp=file+'.'+process.pid;
    fs.writeFileSync(tmp,JSON.stringify(cfg,null,2)+'\n',{mode:0o600,flag:'wx'});
    fs.renameSync(tmp,file);
  }
  if(generated)console.log(generated.join('\n'));
  console.error('邀请码验证'+(cfg.enabled?'已开启':'已关闭')+'，共 '+cfg.hashes.length+' 个。');
}
function gate(origin,cfg=load()){
  if(origin!=='https://'+cfg.ip)throw Error('Unexpected public origin');
  if(!cfg.enabled)return null;
  const html=fs.readFileSync(join(__dirname,'login.html'),'utf8');
  const failures=new Map();
  const hashes=new Set(cfg.hashes);
  function authorized(req){
    const match=/(?:^|;\s*)__Host-arcade=(\d{10,13})\.([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'');
    if(!match||Number(match[1])<=Date.now())return false;
    return timingSafeEqual(Buffer.from(match[2]),Buffer.from(mac(cfg,'session:'+match[1])));
  }
  function login(req,res){
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
    const show=(status,message='')=>{
      res.writeHead(status,{'Content-Type':'text/html; charset=utf-8'});
      res.end(html.replace('<!--error-->',message));
    };
    if(req.method!=='POST')return show(req.headers.accept?.includes('text/html')?200:401);
    if(req.headers.origin!==origin||req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded')return show(403);
    const size=Number(req.headers['content-length']);
    if(!Number.isInteger(size)||size<1||size>256)return show(400);
    const ip=req.headers['x-arcade-client']||req.socket.remoteAddress;
    const now=Date.now();
    for(const [key,v] of failures)if(v.until<=now)failures.delete(key);
    if(failures.size>=5000||failures.get(ip)?.count>=6)return show(429,'请稍后再试');
    const slot=failures.get(ip)||{until:now+60000,count:0};
    slot.count++;
    failures.set(ip,slot);
    let body='';
    req.setEncoding('utf8');
    req.on('data',chunk=>body+=chunk);
    req.on('end',()=>{
      const value=new URLSearchParams(body).get('invite')?.trim();
      if(!/^\d{10}$/.test(value)||!hashes.has(mac(cfg,'invite:'+value)))return show(401,'邀请码无效');
      failures.delete(ip);
      const expiry=Date.now()+lifetime*1000;
      const cookie='__Host-arcade='+expiry+'.'+mac(cfg,'session:'+expiry);
      const target=/^\/(?:[a-z]+\/?)?(?:\?room=\d{4})?$/.test(req.url)?req.url:'/';
      res.writeHead(303,{'Set-Cookie':cookie+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+lifetime,Location:target});
      res.end();
    });
  }
  return {authorized,login};
}
if(require.main===module)manage(process.argv.slice(2));
module.exports={load,gate,codes,replace};
