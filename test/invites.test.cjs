'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {replace,gate,codes}=require('../cloud/invites.cjs');
const ip='192.0.2.1',origin='https://'+ip;
function attempt(g,value,source='example'){
  const body='invite='+value;
  const req=Object.assign(new EventEmitter(),{
    method:'POST',url:'/gdy/?room=1234',setEncoding(){},
    headers:{origin,'content-type':'application/x-www-form-urlencoded','content-length':body.length,'x-arcade-client':source}
  });
  const res={setHeader(){},writeHead(status,headers){this.status=status;this.headers=headers},end(){}};
  g.login(req,res);
  req.emit('data',body);
  req.emit('end');
  return res;
}
test('custom codes, reuse on two devices, signed sessions and rotation',()=>{
  const cfg=replace({ip,enabled:true},['0012345678','9876543210']);
  const g=gate(origin,cfg);
  assert.equal(g.authorized({headers:{}}),false);
  for(const source of ['one','two']){
    const res=attempt(g,'0012345678',source);
    assert.equal(res.status,303);
    assert.equal(res.headers.Location,'/gdy/?room=1234');
    const cookie=res.headers['Set-Cookie'].split(';')[0];
    assert.ok(g.authorized({headers:{cookie}}));
    assert.ok(!g.authorized({headers:{cookie:cookie+'0'}}));
    const next=gate(origin,replace({...cfg},['9876543210']));
    assert.ok(!next.authorized({headers:{cookie}}));
    assert.equal(attempt(next,'0012345678').status,401);
  }
  assert.equal(gate(origin,{...cfg,enabled:false}),null);
});
test('generated codes are unique and attempts are throttled per source',()=>{
  const values=codes(10);
  assert.equal(new Set(values).size,10);
  assert.ok(values.every(v=>/^\d{10}$/.test(v)));
  for(const list of [[],['123456'],['abcdefghij'],[values[0],values[0]]])assert.throws(()=>replace({},list));
  const g=gate(origin,replace({ip,enabled:true},values));
  for(let i=0;i<6;i++)assert.equal(attempt(g,'bad').status,401);
  assert.equal(attempt(g,values[0]).status,429);
  assert.equal(attempt(g,values[0],'other').status,303);
});
