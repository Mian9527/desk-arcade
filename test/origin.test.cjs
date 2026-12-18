'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const endpoint=require('../release/origin.cjs');

test('LAN mode pins HTTP and WebSocket connections to the selected interface',()=>{
  assert.deepEqual(endpoint('192.168.1.9',8000),{
    host:'192.168.1.9:8000',origin:'http://192.168.1.9:8000',socketOrigin:'ws://192.168.1.9:8000'
  });
});
test('public mode pins the HTTPS Host, Origin and secure socket to one IP',()=>{
  assert.deepEqual(endpoint('127.0.0.1',8000,'https://192.0.2.1:8443'),{
    host:'192.0.2.1:8443',origin:'https://192.0.2.1:8443',socketOrigin:'wss://192.0.2.1:8443'
  });
  assert.throws(()=>endpoint('192.168.1.9',8000,'https://192.0.2.1'));
  for(const value of ['','http://192.0.2.1','https://user@192.0.2.1','https://192.0.2.1/path','https://192.0.2.1?x=1']){
    assert.throws(()=>endpoint('127.0.0.1',8000,value));
  }
});
