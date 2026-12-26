'use strict';
window.ArcadePortraits=(()=>{
  const groups=[
    ["国风牌友","瞪眼牌友猫","围巾熊猫","桃花白兔","藏牌红狐","算牌猫头鹰","常胜柴犬","冷面哈士奇","冲锋青蛙","福帽小熊猫"],
    ["麻将茶楼","红中小夏","一筒阿澈","白板知秋","二筒老徐","四筒阿梨","三筒子昂","一条兰姨","发财周哥","五筒冬晴"],
    ["霓虹牌局","夜场浣熊","白西装黑猫","金丝雪貂","毡帽公牛","银鬃灰狼","墨镜鳄鱼","红绒孔雀","紫衫黑豹","花衫鬣狗"],
    ["东方棋苑","棋士白鹤","楚河虎将","青衿竹鹿","雪山白猿","静思狸花","墨羽乌鸦","弈林熊猫","枫庭秋田","夜弈灵狐"],
    ["王庭战棋","白狮国王","绯羽鹰骑","蓝宝雪鸮","黑马统领","琥珀熊爵","蔷薇豹后","鹿角主教","银狼禁卫","金貂谋臣"],
    ["欢乐派对","鼓腮河豚","元气柯基","眩晕螃蟹","呆萌小鸭","捧脸仓鼠","得意章鱼","炸毛企鹅","懵圈牛蛙","偷笑松鼠"],
    ["奇幻远征","鹿角灵兽","星尘法师","焰尾幼龙","霜羽雪鸮","翠叶花灵","月光灵猫","海沫幻兽","桃花药兔","曜金雏凤"],
    ["深海舰队","声呐水獭","远洋海鹰","潜水海豹","瞭望海鸥","老舵手海象","灯塔守卫","破冰白熊","鲨鱼大副","领航海鹦"],
    ["潜行特工","潜行猫","赤面狐影","渡鸦密探","隐身壁虎","猎隼特勤","磁带獾","银狼突击","暗夜蝙蝠","灵敏耳兔"],
    ["星际机甲","星环机甲","深空独眼","苍隼机翼","熔核重犀","极夜球探","黑曜武士","翡翠螳螂","白鲸救援","荒星机犬"],
    ["极速先锋","赛车雪豹","翡翠蛙车手","冰川灰狼","飞行猎鹰","矿道鼹鼠","风火赤狐","粉帽小兔","金盔野猪","闪电边牧"],
    ["热血赛场","球场猎豹","重拳袋鼠","本垒雄鹰","门将牧羊犬","截击白兔","沙滩猩猩","冰壶企鹅","八球山猫","飞镖刺猬"],
    ["田园伙伴","草帽月兔","寿司小橘","溪边小獭","邮差松鼠","相机小鹿","点灯小狸","菜园小猪","花田小熊","集市白鹅"],
    ["工匠小队","工匠河狸","齿轮鼹鼠","列车长獾","蒸汽土拨鼠","建筑师长颈鹿","陶艺小浣熊","塔楼啄木鸟","铆工公羊","木匠柯基"],
    ["解谜侦探","侦探狐狸","单镜夜枭","红巾警犬","钥匙黑猫","蓝帽小熊猫","棋盘松鼠","侦察喜鹊","推理大象","灯下刺猬"]
  ];
  const valid=n=>Number.isInteger(n)&&n>=0&&n<groups.length*9;
  function style(n){
    if(!valid(n))n=0;
    const cell=n%9;
    return 'background-image:url(/art/avatars-'+(1+Math.floor(n/9))+'.webp);background-size:300% 300%;background-position:'+cell%3*50+'% '+Math.floor(cell/3)*50+'%';
  }
  const html=(n,cls='avatar')=>'<span aria-hidden="true" class="'+cls+'" style="'+style(n)+'"></span>';
  const key='arcade-online-face';
  function current(){
    try{const n=Number(localStorage.getItem(key));if(valid(n))return n}catch{}
    return 0;
  }
  function pick(selected,choose){
    if(document.getElementById('portraitLibrary'))return;
    const d=document.createElement('dialog');
    d.id='portraitLibrary';
    d.setAttribute('aria-label','选择头像');
    d.innerHTML='<div class="portraitTitle"><strong>选择头像</strong><small>15 套 · 135 张</small><button type="button" aria-label="关闭">×</button></div>'+
      '<div class="portraitNav"><button type="button" aria-label="上一套">‹</button><select aria-label="头像主题"></select><button type="button" aria-label="下一套">›</button></div>'+
      '<div class="portraitGrid"></div>';
    const [close,prev,next]=d.querySelectorAll('button'),select=d.querySelector('select'),grid=d.lastElementChild;
    groups.forEach(([name],i)=>select.add(new Option(name+'　'+(i+1)+' / '+groups.length,i)));
    function show(page){
      const group=(page+groups.length)%groups.length;
      select.selectedIndex=group;
      grid.replaceChildren();
      groups[group].slice(1).forEach((name,j)=>{
        const i=group*9+j,b=document.createElement('button');
        b.type='button';b.title=name;b.dataset.face=i;
        b.setAttribute('aria-label','头像 '+(i+1)+' '+name);
        b.setAttribute('aria-pressed',String(i===selected));
        b.innerHTML=html(i,'portraitThumb')+'<span>'+name+'</span>';
        b.onclick=()=>{d.close();choose(i)};
        grid.append(b);
      });
    }
    prev.onclick=()=>show(select.selectedIndex-1);
    next.onclick=()=>show(select.selectedIndex+1);
    select.onchange=()=>show(select.selectedIndex);
    close.onclick=()=>d.close();
    d.onkeydown=d.onclick=e=>e.stopPropagation();
    d.onclose=()=>d.remove();
    show(valid(selected)?Math.floor(selected/9):0);
    document.body.append(d);d.showModal();select.focus({preventScroll:true});
  }
  const pickers=new Set();
  function bind(button){
    let face=current();
    function paint(i){face=i;button.innerHTML=html(i,'roomAvatar')}
    paint(face);
    button.onclick=()=>pick(face,i=>{
      paint(i);
      try{localStorage.setItem(key,String(i))}catch{}
      for(const b of pickers)b.dispatchEvent(new CustomEvent('arcade-portrait',{detail:i}));
    });
    for(const b of pickers)if(!b.isConnected)pickers.delete(b);
    pickers.add(button);
    button.addEventListener('arcade-portrait',e=>paint(e.detail));
    return ()=>face;
  }
  return {style,html,valid,pick,bind,current};
})();
