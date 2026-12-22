'use strict'
const {randomInt}=require('node:crypto')
const Yacht=require('./public/yacht/engine.js')
module.exports={
  guide:true,max:4,min:2,kind:'yacht',seats:(_,n)=>n,
  scripts:['/arcade-new.js','engine.js','roll.js','table.js'],
  help:'2～4 人各自掷骰，全员锁分后揭晓，12 轮比总分。',
  create(_,n){
    if(n<2)throw Error('至少两人')
    return Yacht.create(n,()=>randomInt(1,7))
  }
}
