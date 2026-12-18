'use strict';
const ip=process.env.AUCTION_VERIFY_IP,port=Number(process.env.HALL_TEST_PORT||18001);
if(require('node:net').isIPv4(ip)!==true||![18001,18002].includes(port))
  throw Error('Set AUCTION_VERIFY_IP and use an isolated server on 18001 or 18002');
module.exports='http://'+ip+':'+port;
