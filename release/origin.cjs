'use strict';

// Only a local TLS proxy may serve an external origin. Never trust forwarded headers.
module.exports=function endpoint(ip,port,external){
  const local='http://'+ip+':'+port;
  const url=new URL(external??local);
  if(external!==undefined&&(ip!=='127.0.0.1'||url.protocol!=='https:'||url.origin!==external)){
    throw Error('公网模式需要监听 127.0.0.1，并设置完整的 HTTPS 来源地址（不带路径）。');
  }
  return {host:url.host,origin:url.origin,socketOrigin:(external?'wss://':'ws://')+url.host};
};
