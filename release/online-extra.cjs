'use strict';
const {button,seat,winner,seats}=require('./online-utils.cjs');


function board(id,help){
  const flip=id==='reversi',w=flip?8:7,h=flip?8:6;
  return {kind:'board',max:2,scripts:['/online-boards.js'],help,create(){
    const e=require('./public/'+id+'/engine.js'),s=e.create();
    return {frame(){
      const a=s.board||s.cells,legal=e.legal(a,s.turn);
      const points=[1,2].map(p=>a.filter(v=>v===p).length);
      const win=flip?Math.sign(points[1]-points[0]):0;
      const result=flip?(win===0?-1:win>0?1:0):s.winner-1;
      return {turn:s.turn-1,status:flip?'夹住对方棋子即可翻面':'点击亮起的空格落子',
        details:flip?['黑方','白方']:['红方','黄方'],scores:flip?points:undefined,
        finish:s.over?winner(result):'',winner:s.over?result:undefined,
        board:{kind:'grid',style:flip?'go':'fourline',w,h,last:flip?[s.last]:s.line,
          cells:Array.from(a,(p,i)=>[i,i%w,Math.floor(i/w),p?'●':'',p-1])},
        actions:legal.map(i=>button(flip?String.fromCharCode(65+i%w)+(1+Math.floor(i/w)):'第 '+(i+1)+' 列',
          ()=>e.play(s,i),{to:flip?i:e.dropRow(a,i)*w+i,from:null}))};
    }};
  }};
}
function cards(id,help){
  const scripts=['/klondike/art.js','/arcade-new.js','engine.js','cards.js','online.js'];
  const table={seats,options:{fill:['联机桌人数',[[4,'电脑补至 4 人'],[3,'电脑补至 3 人'],[0,'仅真人']]]}};
  return {kind:'cards',max:4,help,scripts,...table,create(opts,count=4){
    const e=require('./public/'+id+'/engine.js'),s=e.create();
    s.players.length=count;
    e.deal(s);
    const players=s.players;
    players.forEach((p,i)=>{p.name=seat(i)});
    const show=p=>p.cards.map(e.cardText).join(' ');
    return {frame(){
      const done=s.phase==='over',turn=s.turn;
      const actions=[],p=players[turn];
      if(!done){
        const add=(label,type,target)=>actions.push(button(label,()=>{
          const r=e.act(s,{type,target});
          if(!r.ok)throw Error(r.error);
        }));
        const cost=e.costOf(s,turn);
        if(!p.seen)add('看牌','see');
        if(p.chips>=cost)add('跟 '+cost,'call');
        if(s.level<e.MAX_LEVEL&&p.chips>=(s.level+1)*(p.seen?2:1))add('加注','raise');
        if(s.turnCount>=players.length&&p.chips>=cost*2)
          for(const i of e.alive(s))if(i!==turn)add('比 '+seat(i),'compare',i);
        add('弃牌','fold');
      }
      return {turn,actions,scores:players.map(p=>p.chips),
        auto:!done?()=>{
          const result=e.act(s,e.aiAction(s,turn));
          if(!result.ok)throw Error(result.error);
        }:undefined,
        status:done?seat(s.winner)+' 赢得底池 '+s.wonPot:'底池 '+s.pot+' · 底注档位 '+s.level,
        board:done&&s.reveal?{kind:'showdown',winner:s.winner,
          hands:players.map(({cards,folded,last})=>({cards,folded,last}))}:undefined,
        details:players.map(p=>p.last),
        view(i){
          const mine=players[i];
          if(done)return {};
          return {privateCards:mine?.seen?mine.cards:undefined,
            table:mine?.seen?'手牌　'+show(mine):'闷牌'};
        },
        finish:done?winner(s.winner):'',winner:done?s.winner:undefined};
    }};
  }};
}
module.exports={
  reversi:board('reversi','黑先白后，夹住对手棋子即可翻面。无处可下时跳过，双方均无合法落点时子多者胜。'),
  fourline:board('fourline','红先黄后，选列落子，横、竖或斜向先连四子获胜。'),
  zhajinhua:cards('zhajinhua','2 至 4 人，房主可设置电脑补位。看牌后跟注翻倍，首轮后可比牌，平局发起方输。结算时亮出所有人的牌。仅用本局积分。'),
  douniu:require('./online-douniu.cjs')
};
