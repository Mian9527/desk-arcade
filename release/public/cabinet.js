'use strict';
// Only select launch surfaces. The original buttons, settings, event handlers
// and saved selections stay in their own game, including dynamically built menus.
(()=>{
  const {id,title,cover}=document.currentScript.dataset;
  if(id==='island')return;
  const panels={
    relay:'#home',fog:'#home',mahjong:'#home .launch',gdy:'#home .welcome',
    banner:'#home .hero',puffer:'#home .hero',parcel:'#counter',echo:'#lounge',
    cart:'#home .garage',office:'#home .menu',arena:'main.home .launch',
    auction:'main.home .menu',tanks:'#menu',
    orbit:'#home .intro',glide:'#home',ricochet:'#home',harvest:'.home .welcome',
    convoy:'.intro .opening',beacon:'#home>section:has(h1)',prism:'#menu',sushi:'#home .paper',
    switchyard:'#menu',abyss:'#home .intro',brass:'#menu .invitation',dice:'.home .intro',
    shadow:'#home .intro',grapple:'#menu .desk',rally:'#home',angler:'#home .welcome',
    delta:'#home .intro',mill:'#home .intro',elixir:'.home .intro',twins:'#home>section:has(h1)',
    curling:'#home .intro',sail:'#view .menu',colony:'#app .hero:has(h1)',club:'.hero .poster',
    cadence:'#menu .hero',bazaar:'.home .intro',signal:'#home .welcome',safari:'#menu .intro',
    fable:'.home .lead',stack:'#home #menu',xiangqi:'#home .intro',weiqi:'#menu .intro',
    chess:'#menu',shogi:'#home>article',draughts:'#panel:has(.route)',gomoku:'#menu .welcome',
    morris:'#panel:has(h1)',oware:'#home .poster',tavli:'#desk #menu',ur:'#home .splash',
    pegs:'#home',tangram:'#home .intro',fifteen:'#ticket #home',hanoi:'#home #menu',
    dots:'#menu',klondike:'#lobby>article',hearts:'.menu .intro',cribbage:'.home .intro',
    darts:'#panel:has(h1)',pool:'#home .welcome',tenpin:'#home>aside',golf:'#menu .ticket',
    baseball:'#menu .modes',volley:'#home .menu',tennis:'#home',hoops:'#home .menu',
    boxing:'#poster #bill',canopy:'#home',cavern:'#home',cascade:'#menu .intro',
    nonogram:'#home .intro',knight:'#home .intro',domino:'.poster .choices:has(button)',
    gin:'.poster .intro',whist:'.home .intro',eights:'.poster .ticket',holdem:'.lobby .setup',
    feiqi:'#menu .ticket',tiaoqi:'#menu',douqi:'#home .options',junqi:'#home .options',
    sihuse:'.welcome .intro',tianjiu:'.welcome .setup',dazi:'.menu .invite',zipai:'#game .hero',
    paohuzi:'.home .lobby',fiftyone:'.lobby .setup',shangyou:'.home .setup',zhengfen:'.lobby .ticket',
    qianfen:'.lobby .setup',zhaojia:'.home>aside',shisanzhang:'.lobby .choose',paoyao:'.poster .intro',
    wakeng:'#menu .lobby',sandayi:'.lobby .ticket',wsk:'.menu>article',redten:'.lodge',
    pengyou:'.landing .intro',chao:'#app.menu .lobby',gongzhu:'.menu .setup',chudi:'.lobby .booking',
    daban:'.hero .intro',dgg:'.lobby .setup',baohuang:'.hero .intro',gouji:'#app.menu .ticket',
    shuangkou:'#menu .welcome',pdk:'#lobby .ticket',tractor:'.home .lobby',guandan:'.lobby .setup',
    doudizhu:'.home>article',hebei:'.opening .lobby',qilu:'#home .welcome',jinma:'.home .lobby',
    zhongyuan:'#lobby .setup',hainan:'.menu .choices',guangxi:'.poster .copy',hefei:'.home .paper',
    northwest:'.lobby .setup',ximah:'#home .intro',yunma:'.welcome .intro',guima:'.hero .intro',
    ganma:'.lobby .book',fuma:'.lobby .choose',dongma:'.home .book',tianma:'.landing .setup',
    beima:'.home .lobby',nanjing:'.welcome .intro',shangma:'.welcome .intro',hangma:'.lobby .intro',
    wuhan:'#home .intro',changma:'.home .hero .intro',twmah:'.welcome .options',hkmah:'#home .welcome',
    guangma:'#menu .invite',mcr:'.intro .choose'
  };
  const selector=panels[id]||'#home .menu';
  const preview=['switchyard','chess','draughts','morris','tavli','fifteen','darts','tiaoqi'].includes(id);
  document.documentElement.dataset.cabinet=id;
  if(cover&&!preview)document.documentElement.style.setProperty('--cabinet-art','url("'+cover+'")');
  const table=!!window.ArcadeTable;
  let card,scene,frame=0;
  function showMenu(){
    frame=0;
    if(!card?.isConnected)return;
    if(preview){
      if(card?.offsetWidth)document.documentElement.dataset.preview=id;
      else delete document.documentElement.dataset.preview;
    }else scene?.toggleAttribute('data-launch-scene',!!card?.offsetWidth);
  }
  const visibility=new ResizeObserver(()=>{
    // On the card and tile pages a new backdrop can change the scrollbar
    // and header width. Never resize that header during observer delivery.
    if(!table)showMenu();
    else if(!frame)frame=requestAnimationFrame(showMenu);
  });
  function update(){
    const next=document.querySelector(selector);
    if(next===card)return;
    visibility.disconnect();
    if(frame){cancelAnimationFrame(frame);frame=0}
    if(preview)delete document.documentElement.dataset.preview;
    scene?.removeAttribute('data-launch-scene');
    if(card)card.removeAttribute('data-launch-title');
    card=next;
    if(!card)return;
    card.dataset.launchTitle=title;
    if(!preview&&cover){
      scene=card.parentElement;
    }
    if(table)showMenu();
    visibility.observe(card);
  }
  update();
  // Some clients swap the whole home screen on mode changes and on return.
  new MutationObserver(records=>{
    if(!card?.isConnected||!card.matches(selector))update();
    else if(table&&records.some(record=>record.type==='attributes'&&record.target.contains(card)))showMenu();
  }).observe(document.body,{childList:true,subtree:true,...(table?{attributeFilter:['hidden']}: {})});
})();
