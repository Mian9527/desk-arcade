'use strict';
// This entry point belongs only in the Windows public archive.
const {mkdirSync}=require('node:fs');
const {join}=require('node:path');
const {spawn}=require('node:child_process');
const root=__dirname;
const {ip}=require('./invites.cjs').load();
const state=join(root,'state');
mkdirSync(state,{recursive:true});
const proxy=spawn(join(root,'runtime','caddy.exe'),['run','--config',join(root,'Caddyfile')],{
  cwd:root,stdio:'inherit',env:{...process.env,APPDATA:state,LOCALAPPDATA:state,ARCADE_IP:ip}
});
const game=spawn(process.execPath,['--no-warnings',join(root,'server.cjs'),'127.0.0.1','18080'],{
  cwd:root,stdio:'inherit',env:{...process.env,ARCADE_PUBLIC_ORIGIN:'https://'+ip}
});
let stopping=false;
function stop(code){
  if(stopping)return;
  stopping=true;
  process.exitCode=code;
  for(const child of [game,proxy])if(child.pid&&child.exitCode===null)child.kill();
}
for(const child of [game,proxy]){
  child.on('error',err=>{console.error(err.message);stop(1)});
  child.on('exit',()=>stop(1));
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>stop(0));
