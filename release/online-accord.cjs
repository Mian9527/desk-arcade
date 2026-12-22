'use strict'
const {randomInt}=require('node:crypto')
const deal=require('./public/accord/engine.js')
module.exports={
  guide:true,max:6,min:3,kind:'accord',cooperative:true,seats:(_,n)=>n,
  scripts:['/klondike/art.js','/arcade-new.js','table.js'],
  help:'限 3～6 人。每人两张底牌，共享五张公共牌，七取五。只用筹码交流，1 最弱。点筹码拿取或抢走，再点放回。变动后全员重新确认。四轮依次看见 0、3、4、5 张公共牌。第二轮锁定 1、2 席强弱预测。最终全队从弱到强排序正确得 2 分，预测正确另得 1 分。平手顺序不限。',
  create(_,n){
    if(n<3||n>6)throw Error('需要 3～6 位特工')
    return deal(n,randomInt)
  }
}
