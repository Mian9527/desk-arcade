#pragma once
#include "views.hpp"

namespace tide {
inline void Game::panels(){
  static constexpr const wchar_t* headings[]={
    L"",L"随身鱼篓",L"育苗鱼塘",L"海风鱼铺",L"水族馆藏",L"配饵风车",L"小岛扩建",L"渔具工坊",
    L"海鱼图鉴",L"今日委托",L"选择钓场",L"今日结算",L"岛主手册",L"收竿回岛",L"离开小岛"};
  constexpr I glyphs[]={
    I::None,I::Pack,I::Wave,I::Market,I::Reef,I::Windmill,I::Upgrade,I::Spanner,I::Book,I::Scroll,I::Ship,I::Coin,I::Help,I::Hook,I::Home};
  float wide=1072,tall=700;
  switch(panel){
    case Panel::Gear:wide=882;tall=568;break;
    case Panel::Expand:wide=928;tall=704;break;
    case Panel::Leave:case Panel::Confirm:wide=556;tall=264;break;
    case Panel::Report:wide=650;tall=573;break;
    case Panel::Help:wide=838;tall=646;break;
    case Panel::Travel:wide=987;tall=516;break;
    case Panel::Tasks:wide=872;tall=590;break;
    case Panel::Baits:wide=1015;tall=656;break;
    default:break;
  }
  auto q=mid(u.w*.5f,u.h*.5f,wide,tall);
  u.rect({0,0,u.w,u.h},0x031320,.57f);
  u.target({0,0,u.w,u.h},[this]{back();},false,true,true);
  u.target(q,{},false,false,true);
  u.silhouette(q,26);u.gradient(q,0x112d3f,.989f,0x0b1d2a,.995f,true,27);
  u.strokeRect(q.inset(.5f),0xa4cad7,.27f,26,1.25f);
  u.icon(glyphs[int(panel)],q.x+46,q.y+46,31,mint);
  u.text({q.x+76,q.y+13,328,64},headings[int(panel)],27,snow,700);
  if(wide>600){
    float x=q.right()-129-u.measure(str(eco.a.cash),20);
    u.coins(x,q.y+46,eco.a.cash);
    u.ln(q.right()-85,q.y+30,q.right()-85,q.y+62,mist,1,.22f);
  }
  u.circleBtn(q.right()-44,q.y+46,I::Close,[this]{back();},43,true,Style::Ghost);
  u.ln(q.x+31,q.y+89,q.right()-31,q.y+89,mist,1,.16f);
  if(list(panel))listUI(q,viewZone(panel));
  else switch(panel){
    case Panel::Baits:baitsUI(q);break;
    case Panel::Atlas:atlasUI(q);break;
    case Panel::Gear:case Panel::Expand:expansionUI(q,panel==Panel::Gear);break;
    case Panel::Travel:spotsUI(q);break;
    case Panel::Tasks:ordersUI(q);break;
    case Panel::Report:summaryUI(q);break;
    case Panel::Help:helpUI(q);break;
    case Panel::Leave:
      u.center({q.x,q.y+101,q.w,67},L"这次渔获会跑掉，鱼饵会保留。",19,mist,400);
      u.button({q.x+30,q.bottom()-83,235,54},L"继续钓鱼",[this]{back();},Style::Sea,I::Hook);
      u.button({q.right()-265,q.bottom()-83,235,54},L"收竿回岛",[this]{b.cancel(eco);go(Place::Home);save();},Style::Soft,I::Home);
      break;
    default:break;
  }
}
inline void Game::listUI(Rect q,int z){
  auto& a=eco.a;
  constexpr I glyphs[]={I::Pack,I::Wave,I::Market,I::Reef};
  Rect listRect={q.x+30,q.y+179,492,491};
  Rect right={q.x+544,q.y+177,q.w-574,494};
  for(int k=0;k<4;k++){
    auto label=wstring(zoneName[k])+L"   "+str(eco.count(k))+(k==0?L"":L"/"+str(eco.cap(k)));
    u.button({q.x+30+k*170.f,q.y+107,159,47},label,[this,k]{open(Panel(int(Panel::Collection)+k));},z==k?Style::Pick:Style::Ghost,glyphs[k],true,17);
  }
  if(z==Basket){
    constexpr const wchar_t* sort[]={L"最新入篓",L"售价从高到低",L"按鱼种"};
    u.button({q.right()-205,q.y+106,175,46},sort[order],[this]{order=(order+1)%3;page=0;select(0);},Style::Soft,I::Loop,true,16);
  }else{
    u.button({q.right()-214,q.y+106,184,46},L"从鱼篓移入",[this]{open(Panel::Collection);},Style::Soft,I::Add,true,17);
  }
  auto rows=sorted(z);int pages=max(1,(int(rows.size())+pageSize-1)/pageSize);
  page=clamp(page,0,pages-1);
  for(int i=0;i<pageSize&&page*pageSize+i<int(rows.size());i++){
    int uid=rows[page*pageSize+i];auto& f=*eco.get(uid);
    auto spec=species[f.id];bool active=uid==activeUid;
    Rect item={listRect.x,listRect.y+i*83.f,listRect.w,75};
    bool hot=u.hot(item);
    u.card(item,active?0x204c57:hot?lake:sea,active?.968f:hot?.89f:.657f,14,.063f);
    if(active)u.strokeRect(item.inset(.8f),mint,.73f,14,1.55f);
    u.photo(f.id,{item.x+10,item.y+4,102,67});
    u.text({item.x+126,item.y+6,241,37},spec.name,20,snow,600);
    u.text({item.x+126,item.y+38,252,30},kg(f.grams)+L"     "+maturity[f.age],16,mist);
    float n=item.x+134+u.measure(spec.name,20);
    if(f.shine){u.icon(I::Star,n+9,item.y+24,19,lemon);n+=24;}
    if(f.perfect){u.icon(I::Diamond,n+9,item.y+24,18,mint);n+=24;}
    if(a.hot==f.id)u.chip({n+2,item.y+12,51,25},L"热卖",gold,14);
    if(z==PondZone||z==Tank){
      u.chip({item.right()-89,item.y+22,69,31},rarityName[rarity(f.id)],rarityColors[rarity(f.id)]);
    }else{
      auto price=str(z==Shelf?eco.price(f):f.value());
      u.icon(I::Coin,item.right()-35-u.measure(price,19),item.cy(),21);
      u.right({item.right()-106,item.y,88,item.h},price,19,gold,600);
    }
    u.target(item,[this,uid]{select(uid);if(panel==Panel::Exhibits)world.aquarium.selected=uid;});
  }
  if(rows.empty()){
    u.card({listRect.x,listRect.y,listRect.w,404},deep,.32f,17,.06f);
    u.icon(glyphs[z],listRect.cx(),listRect.y+132,52,faint);
    u.center({listRect.x,listRect.y+173,listRect.w,50},wstring(zoneName[z])+L"里还没有鱼",20,mist);
    bool catchNow=z==Basket||!eco.count(Basket);
    u.button(mid(listRect.cx(),listRect.y+275,196,51),catchNow?L"去钓鱼":L"从鱼篓移入",[this,catchNow]{
      if(catchNow)go(Place::Jetty);else open(Panel::Collection);
    },Style::Sea,catchNow?I::Hook:I::Add);
  }
  float y=listRect.bottom()-30;
  if(pages>1){
    u.circleBtn(listRect.x+26,y,I::Back,[this]{turnPage(-1);},43,page>0,Style::Soft);
    u.center({listRect.x+48,y-22,103,44},str(page+1)+L" / "+str(pages),17,mist);
    u.circleBtn(listRect.x+173,y,I::Next,[this]{turnPage(1);},43,page+1<pages,Style::Soft);
  }else{
    u.text({listRect.x+2,y-22,221,44},L"共 "+str(eco.types(z))+L" 种  ·  "+str(int(rows.size()))+L" 尾",17,mist);
  }
  if(z==Basket)u.button({listRect.right()-183,y-24,183,48},L"去钓鱼",[this]{go(Place::Jetty);},Style::Soft,I::Rod);
  else u.button({listRect.right()-193,y-24,193,48},z==Shelf?L"撤下选中":L"放回鱼篓",[this]{relocate(activeUid,Basket);},Style::Soft,I::Pack,activeUid>0&&!(z==Shelf&&a.bid>=0),17);
  u.card(right,0x081a26,.764f,19,.099f);
  if(z==Shelf)sellingUI(right);else inventory(right,z);
}
inline void Game::inventory(Rect q,int z){
  auto& a=eco.a;auto* f=eco.get(activeUid);
  if(f){
    u.photo(f->id,{q.x+30,q.y+4,q.w-60,156});
    wstring name=wstring(f->shine?L"闪光 ":L"")+species[f->id].name;
    u.center({q.x,q.y+156,q.w,39},name,24,f->shine?lemon:snow,700);
    wstring data=wstring(rarityName[rarity(f->id)])+L"   ·   "+kg(f->grams)+L"   ·   "+maturity[f->age]+(f->perfect?L"   ·   完美":L"");
    u.center({q.x+6,q.y+195,q.w-12,36},data,17,mist,400);
  }else{
    u.icon(z==Tank?I::Reef:z==Basket?I::Pack:I::Fish,q.cx(),q.y+89,64,faint);
    u.center({q.x,q.y+136,q.w,40},L"暂无渔获",21,mist,600);
  }
  u.ln(q.x+23,q.y+242,q.right()-23,q.y+242,mist,1,.16f);
  if(z==Basket){
    if(f){
      wstring target=a.hot==f->id?L"今日热卖  ×2.25":a.next==f->id?L"明日热卖  ×2.25":L"今日鱼铺估价";
      u.text({q.x+25,q.y+258,280,47},target,19,mist);
      float width=u.measure(str(eco.price(*f)),22)+34;
      u.coins(q.right()-25-width,q.y+281,eco.price(*f),22);
      auto move=[this](int where){relocate(activeUid,where);};
      u.button({q.x+23,q.y+325,219,59},L"放入鱼塘",[move]{move(PondZone);},Style::Soft,I::Wave,eco.count(PondZone)<eco.cap(PondZone));
      u.button({q.x+255,q.y+325,219,59},L"上架鱼铺",[move]{move(Shelf);},Style::Sea,I::Market,a.bid<0&&eco.count(Shelf)<eco.cap(Shelf));
      u.button({q.x+23,q.y+398,219,59},L"放入水族馆",[move]{move(Tank);},Style::Soft,I::Reef,eco.count(Tank)<eco.cap(Tank));
      u.button({q.x+255,q.y+398,219,59},L"直接卖  +"+str(f->value()),[this]{sale(activeUid);},Style::Dark,I::Coin);
    }else{
      u.center({q.x+12,q.y+274,q.w-24,51},L"养大再卖可以增加身价",19,mist,400);
      u.button(mid(q.cx(),q.y+402,261,57),L"去鱼铺结算",[this]{open(Panel::Shop);},Style::Sea,I::Market);
    }
  }else if(z==Tank){
    u.text({q.x+22,q.y+254,295,38},L"展出 "+str(eco.types(Tank))+L" 种",18,mist);
    u.right({q.right()-254,q.y+254,229,38},L"+"+str(eco.rate())+L" 金币 / 5 分钟",18,gold,600);
    u.text({q.x+22,q.y+297,q.w-44,34},a.unlocked?L"已解锁夜景灯光":L"同时展出 6 种鱼，解锁夜景灯光",17,mist);
    u.bar({q.x+23,q.y+346,q.w-46,8},a.unlocked?1:eco.types(Tank)/6.f);
    u.button({q.x+22,q.bottom()-95,218,62},L"领门票  +"+str(a.ticketBalance),[this]{ticket();},Style::Soft,I::Coin,a.ticketBalance>0,17);
    u.button({q.x+253,q.bottom()-95,220,62},L"去观赏",[this]{int id=activeUid;go(Place::Gallery);if(id)world.aquarium.focusOn(id);},Style::Sea,I::Camera);
  }else{
    int pairs=eco.pairs();
    u.text({q.x+24,q.y+256,265,37},L"今晚预计繁育",18,mist);
    u.right({q.right()-207,q.y+256,182,37},str(pairs)+L" 尾"+(a.spark?L"  ·  闪光":L""),20,mint,600);
    u.text({q.x+24,q.y+302,q.w-48,63},L"收摊时全塘长大一阶段。同种成鱼两两配对，幼鱼自动进入鱼篓。",17,mist,400,-1,1,true);
    bool young=std::any_of(eco.fish.begin(),eco.fish.end(),[](auto& fish){return fish.zone==PondZone&&fish.age<2;});
    u.button({q.x+22,q.bottom()-94,218,59},a.boosted?L"今日已喂":L"加餐  海藻 −1",[this]{if(eco.feed()){change();toast(L"全塘提前长大一阶段");}},
      Style::Sea,I::Leaf,!a.boosted&&a.stock[0]&&young,17);
    u.button({q.x+255,q.bottom()-94,219,59},a.spark?L"已保闪光":L"保闪光  星砂 −1",[this]{if(eco.glow()){change();toast(L"下次繁育的幼鱼必定闪光");}},
      Style::Soft,I::Diamond,!a.spark&&a.stock[2]&&pairs,17);
  }
}
inline void Game::sellingUI(Rect q){
  auto& a=eco.a;
  int qty=eco.count(Shelf);
  for(int j=0;j<2;j++){
    int id=j?a.next:a.hot;float x=q.x+20+j*236.f;
    u.photo(id,{x,q.y+18,89,66});
    u.text({x+97,q.y+12,121,36},j?L"明日热卖":L"今日热卖",15,j?mist:gold);
    u.text({x+97,q.y+43,131,38},species[id].name,18,snow,600);
  }
  u.ln(q.x+25,q.y+101,q.right()-25,q.y+101,mist,1,.141f);
  int price=a.bid<0?eco.priceTag():eco.offer();
  if(a.bid<0){
    u.text({q.x+24,q.y+115,228,48},L"整摊底价",21,snow,600);
    u.coins(q.right()-60-u.measure(str(price),26),q.y+139,price,26);
    auto rule=[&](int j,const wstring& name,const wstring& value,bool hit){
      float y=q.y+172+j*39.f;
      u.icon(hit?I::Check:I::Add,q.x+35,y+17,17,hit?mint:faint);
      u.text({q.x+54,y,q.w-213,34},name,17,hit?snow:mist);
      u.right({q.right()-140,y,114,34},value,17,hit?mint:mist,600);
    };
    bool hot=std::any_of(eco.fish.begin(),eco.fish.end(),[&](auto& fish){return fish.zone==Shelf&&fish.id==a.hot;});
    rule(0,L"热卖鱼",L"×2.25",hot);
    rule(1,L"满摊加价",L"+10%",qty==eco.cap(Shelf));
    rule(2,L"同种成批上架",L"+15%",qty>=2&&eco.types(Shelf)==1);
    int wait=eco.waiting();
    wstring info=qty?L"开店后锁定整摊。三位客人依次出价，跳过后不能反悔。":L"空摊休息也会进入下一天，繁育、门票与原料一并结算。";
    if(wait)info=L"再钓一尾即可开店，或等客船靠岸  "+str(wait/60)+L" 分 "+str(wait%60)+L" 秒";
    u.text({q.x+23,q.y+317,q.w-46,56},info,17,wait?mint:mist,400,-1,1,true);
    u.button({q.x+22,q.bottom()-91,200,61},L"高价补满",[this]{if(eco.refill()){select(activeUid);change();}},Style::Soft,I::Add,qty<eco.cap(Shelf)&&eco.count(Basket));
    u.button({q.x+235,q.bottom()-91,239,61},wait?L"去钓一尾":qty?L"开店叫价":L"休息到明天",[this,wait]{if(wait)go(Place::Jetty);else trade();},Style::Prime,wait?I::Rod:qty?I::Market:I::Moon);
  }else{
    int pct=eco.percent(a.bid);
    u.center({q.x+14,q.y+115,q.w-28,36},L"第 "+str(a.bid+1)+L" / 3 位顾客",17,mist,400);
    u.center({q.x+14,q.y+161,q.w-28,53},visitors[a.bid],27,snow,700);
    float width=u.measure(str(price),37)+55;
    u.coins(q.cx()-width*.5f,q.y+245,price,37);
    u.chip(mid(q.cx(),q.y+301,231,37),L"底价 "+str(eco.priceTag())+L"   ·   "+str(pct)+L"%",pct>=100?mint:red,16);
    u.center({q.x,q.y+339,q.w,36},a.bid==0?L"下一位报价为底价的 84% 到 151%":a.bid==1?L"下一位报价为底价的 59% 到 186%":L"最后一位买家，成交后进入明天",16,mist,400);
    u.button({q.x+22,q.bottom()-91,200,61},a.bid==2?L"已是最后一位":L"放弃，听下位",[this]{advance();},Style::Soft,I::Next,a.bid<2,17);
    u.button({q.x+235,q.bottom()-91,239,61},L"成交并收摊",[this]{trade();},Style::Prime,I::Check);
  }
}
inline void Game::summaryUI(Rect q){
  auto& report=eco.receipt;
  int n=report.price+report.tickets;
  u.center({q.x,q.y+101,q.w,38},L"第 "+str(report.day)+L" 天　·　售出 "+str(report.sold)+L" 尾",17,mist,400);
  u.center({q.x,q.y+137,q.w,71},L"+"+str(n)+L" 金币",37,lemon,700);
  u.center({q.x,q.y+204,q.w,34},L"鱼铺 "+str(report.price)+L"     水族馆 "+str(report.tickets),18,mist,400);
  auto row=[&](int i,I glyph,const wstring& label,wstring value){
    float y=q.y+255+i*51;
    u.icon(glyph,q.x+55,y+20,22,mint);
    u.text({q.x+81,y,182,40},label,18,mist);
    u.right({q.x+252,y,q.w-297,40},value,18,snow,600);
  };
  row(0,I::Wave,L"鱼塘",L"成长 "+str(report.grew)+L" 尾　繁育 "+str(report.young)+L" 尾"+(report.rare?L"　含闪光 "+str(report.rare)+L" 尾":L""));
  row(1,I::Windmill,L"原料补给",L"海藻 +"+str(report.food)+L"　鲜虾 +"+str(report.food)+(report.dust?L"　星砂 +"+str(report.dust):L""));
  row(2,I::Market,L"新的热卖鱼",species[eco.a.hot].name);
  u.ln(q.x+31,q.bottom()-140,q.right()-31,q.bottom()-140,mist,1,.17f);
  u.button({q.x+33,q.bottom()-98,183,61},L"回小岛",[this]{go(Place::Home);},Style::Soft,I::Home);
  u.button({q.x+230,q.bottom()-98,179,61},L"配鱼饵",[this]{open(Panel::Baits);},Style::Soft,I::Windmill);
  u.button({q.x+424,q.bottom()-98,193,61},L"去钓鱼",[this]{go(Place::Jetty);},Style::Prime,I::Hook);
}
inline void Game::baitsUI(Rect q){
  auto& a=eco.a;
  constexpr I icons[]={I::Leaf,I::Shrimp,I::Diamond};
  constexpr u32 colors[]={mint,red,lemon};
  int chosen=mixId();
  for(int i=0;i<3;i++){
    Rect cell={q.x+31+i*182.f,q.y+113,171,74};
    bool active=recipeA==i||recipeB==i;
    u.card(cell,active?0x24575c:u.hot(cell)?lake:sea,.93f,15,active?.5f:.128f);
    u.icon(icons[i],cell.x+31,cell.cy(),29,colors[i]);
    u.text({cell.x+55,cell.y+6,104,35},ingredient[i],18,snow,600);
    u.text({cell.x+55,cell.y+36,104,30},L"× "+str(a.stock[i]),16,mist);
    if(active)u.badge(cell.right()-11,cell.y+4,int(recipeA==i)+int(recipeB==i));
    u.target(cell,[this,i]{ingredientClick(i);},false,a.bait<0);
  }
  u.text({q.x+32,q.y+198,546,43},L"选两份原料，或直接选择配方",17,mist);
  for(int i=0;i<6;i++){
    int l=recipes[i].a,h=recipes[i].b;
    Rect item={q.x+31+(i%2)*273.f,q.y+249+(i/2)*116.f,262,104};
    bool selected=chosen==i||a.bait==i;
    bool available=eco.canCraft(i);
    u.card(item,selected?0x1c5256:u.hot(item)&&a.bait<0?lake:sea,selected?.937f:.726f,15,selected?.36f:.079f);
    if(selected)u.strokeRect(item.inset(1),mint,.84f,15,1.58f);
    u.text({item.x+17,item.y+10,126,35},recipes[i].name,19,selected?mint:snow,600);
    u.icon(icons[l],item.right()-72,item.y+27,20,colors[l]);
    u.icon(I::Add,item.right()-49,item.y+27,13,mist);
    u.icon(icons[h],item.right()-26,item.y+27,20,colors[h]);
    u.text({item.x+17,item.y+44,item.w-24,47},recipes[i].effect,15,available||selected?mist:faint,400,-1,1,true);
    u.target(item,[this,l,h]{recipeA=l;recipeB=h;},false,a.bait<0);
  }
  u.text({q.x+34,q.bottom()-56,549,36},L"成功钓获才消耗鱼饵。收摊补给原料，每 4 尾加一份星砂。",15,faint);
  Rect p={q.x+596,q.y+113,388,511};
  u.card(p,deep,.73f,19,.097f);
  int i=a.bait>=0?a.bait:chosen;
  int target=i==0?a.hot:i==1?a.next:-1;
  if(i<0){
    u.center({p.x,p.y+22,p.w,41},L"鱼铺行情",21,snow);
    for(int j=0;j<2;j++){
      int id=j?a.next:a.hot;
      Rect row={p.x+22,p.y+79+j*107.f,p.w-44,96};
      u.card(row,sea,.64f,14,.068f);
      u.photo(id,{row.x+8,row.y+7,120,82});
      u.text({row.x+147,row.y+8,169,38},j?L"明日热卖":L"今日热卖",16,j?mist:gold);
      u.text({row.x+147,row.y+40,185,44},species[id].name,21,snow,600);
    }
    if(recipeA>=0){
      u.center({p.x,p.y+321,p.w,52},wstring(ingredient[recipeA])+L"    +    ？",24,mint);
      u.center({p.x,p.y+379,p.w,32},L"再选一份原料",16,mist);
    }else u.center({p.x,p.y+328,p.w,48},L"普通饵不限次数",18,mist);
    u.button({p.x+20,p.bottom()-81,p.w-40,57},L"使用普通饵去钓鱼",[this]{go(Place::Jetty);},Style::Soft,I::Hook);
  }else{
    auto& r=recipes[i];bool hooked=a.bait>=0;
    u.chip(mid(p.cx(),p.y+43,126,33),hooked?L"已挂钩":L"准备调配",hooked?mint:gold);
    if(target>=0)u.photo(target,{p.x+65,p.y+74,p.w-130,127});
    else{
      u.dot(p.cx(),p.y+138,67,teal,.244f);
      u.icon(icons[r.a],p.cx()-33,p.y+133,46,colors[r.a]);
      u.icon(icons[r.b],p.cx()+30,p.y+147,53,colors[r.b]);
    }
    u.center({p.x,p.y+203,p.w,43},r.name,24,snow,700);
    u.center({p.x+8,p.y+253,p.w-16,36},target>=0?wstring(L"吸引 ")+species[target].name+L"  ·  "+places[target/8]:r.effect,17,mist);
    u.center({p.x,p.y+296,p.w,39},wstring(ingredient[r.a])+L"   +   "+ingredient[r.b],19,mint);
    if(hooked){
      u.button({p.x+23,p.bottom()-148,p.w-46,53},L"拆回原料",[this]{if(eco.disassemble()){recipeA=recipeB=-1;if(place==Place::Jetty)b.reset(eco,area);change();}},Style::Soft,I::Loop);
      u.button({p.x+23,p.bottom()-83,p.w-46,58},L"去钓鱼",[this]{go(Place::Jetty);},Style::Prime,I::Hook);
    }else{
      bool ok=eco.canCraft(i);
      u.button({p.x+23,p.bottom()-87,p.w-46,61},ok?L"调配并挂钩":L"原料不足",[this,i]{recipe(i);},Style::Prime,I::Hook,ok);
      if(!ok)u.button({p.x+23,p.bottom()-151,p.w-46,52},L"去鱼铺收摊补给",[this]{open(Panel::Shop);},Style::Soft,I::Market);
    }
  }
}
inline void Game::expansionUI(Rect q,bool gear){
  auto& a=eco.a;
  constexpr I symbols[]={I::Wave,I::Market,I::Windmill,I::Reef,I::Tower,I::Rod,I::Loop,I::Hook};
  if(!gear){
    u.text({q.x+35,q.y+96,583,54},L"完成四次扩建即可修复灯塔",18,mist);
    u.right({q.right()-282,q.y+96,245,54},L"扩建进度  "+str(eco.upgrades())+L" / 8",18,mint,600);
  }else u.text({q.x+35,q.y+97,q.w-70,55},L"三件渔具独立升级，所有钓场通用。",18,mist);
  for(int i=gear?5:0;i<(gear?8:5);i++){
    bool lighthouse=i==4;
    int level=a.gear[i],maxLevel=lighthouse?1:gear?3:2;
    int cost=level<maxLevel?buildings[i].cost[level]:0;
    bool maxed=level>=maxLevel,locked=(lighthouse&&eco.upgrades()<4)||(i==1&&a.bid>=0);
    Rect row={q.x+31,q.y+158+(gear?i-5:i)*(gear?123.f:102.f),q.w-62,gear?111.f:91.f};
    u.card(row,lighthouse?0x344041:sea,.817f,16,.08f);
    u.dot(row.x+49,row.cy(),30,deep,.54f);u.icon(symbols[i],row.x+49,row.cy(),31,lighthouse?gold:mint);
    u.text({row.x+99,row.y+10,164,35},lighthouse&&maxed?L"灯塔已点亮":buildings[i].name,20,snow,600);
    for(int k=0;k<maxLevel;k++)u.rect({row.x+241+23.f*k,row.y+25,18,5},k<level?mint:faint,k<level?1:.44f,2);
    u.text({row.x+99,row.y+43,q.w-390,36},buildings[i].detail,16,mist);
    if(!lighthouse&&!gear){
      wstring info=maxed?L"已达 "+str(eco.slots(i)):str(eco.slots(i))+L"  →  "+str(buildings[i].slots[level+1]);
      u.right({row.right()-350,row.y+10,154,37},info+(i==2?L" 份":L" 位"),18,mint,600);
    }else if(gear){
      u.right({row.right()-360,row.y+10,165,36},L"等级  "+str(level)+L" / 3",17,mint,600);
      wstring effect=i==5?L"每级减少约 9% 的基础张力增幅":i==6?L"每级收线速度增加 0.31 m/s":L"每级增加 0.19 秒的提竿时间";
      u.text({row.x+99,row.y+75,475,29},effect,15,faint);
    }
    wstring label=maxed?L"已完成":locked?(i==4?L"需扩建 4 次":L"正在叫价"):str(cost)+(a.cash<cost?L"  金币":gear?L"  升级":i==4?L"  修复":L"  扩建");
    u.button(mid(row.right()-102,row.cy(),165,55),label,[this,i]{spend(i);},lighthouse?Style::Prime:Style::Sea,maxed?I::Check:locked?I::Lock:I::Coin,
      !maxed&&!locked&&a.cash>=cost,17);
  }
}
inline void Game::atlasUI(Rect q){
  auto& a=eco.a;
  for(int i=0;i<3;i++)u.button({q.x+30+i*176.f,q.y+108,161,46},places[i],[this,i]{journal=i;chosen=-1;},i==journal?Style::Pick:Style::Ghost,I::None,true,17);
  u.right({q.right()-324,q.y+106,287,46},L"亲手钓获  "+str(eco.discovered())+L" / 24",18,mint,600);
  if(chosen<0){
    chosen=journal*8;for(int j=0;j<8;j++)if(a.seen[journal*8+j]){chosen=journal*8+j;break;}
  }
  for(int i=0;i<8;i++){
    int id=journal*8+i;bool known=a.seen[id]!=0,active=chosen==id;
    Rect item={q.x+30+i%4*256.f,q.y+171+i/4*171.f,244,159};
    u.card(item,active?0x1f4a56:u.hot(item)?lake:sea,.856f,16,.108f);
    if(active)u.strokeRect(item.inset(.79f),mint,.828f,16,1.51f);
    if(known)u.photo(id,{item.x+20,item.y+6,item.w-40,114});
    else{u.photo(id,{item.x+20,item.y+6,item.w-40,114},.17f);u.center({item.x,item.y+28,item.w,66},L"?",34,mist,600);}
    if(known)u.icon(I::Check,item.right()-22,item.y+22,19,mint);
    u.dot(item.x+19,item.y+19,4.51f,rarityColors[rarity(id)]);
    u.center({item.x+4,item.bottom()-48,item.w-8,38},known?species[id].name:rarityName[rarity(id)],18,known?snow:mist);
    u.target(item,[this,id]{chosen=id;});
  }
  int id=chosen;
  Rect bottom={q.x+30,q.y+524,q.w-60,145};
  u.card(bottom,deep,.68f,16,.11f);
  bool found=a.seen[id]>0;
  u.text({bottom.x+25,bottom.y+10,369,43},found?species[id].name:L"尚未钓获",22,snow,600);
  u.text({bottom.x+25,bottom.y+55,700,36},species[id].note,17,mist);
  u.text({bottom.x+25,bottom.y+94,693,34},found?L"钓获 "+str(a.seen[id])+L" 尾    ·    最重 "+kg(a.best[id]):L"试试寻踪藻球，优先吸引这里未记录的鱼。",16,mint);
  bool unlocked=a.count>=requirement[journal];
  u.button({bottom.right()-244,bottom.y+41,215,60},unlocked?L"前往钓场":L"累计钓获 "+str(requirement[journal])+L" 尾",[this]{chooseArea(journal);},
    Style::Prime,unlocked?I::Rod:I::Lock,unlocked,17);
}
inline void Game::ordersUI(Rect q){
  auto& a=eco.a;
  u.text({q.x+34,q.y+96,362,54},L"每天零点更新",18,mist);
  u.right({q.right()-422,q.y+96,387,54},L"累计钓获 "+str(a.count)+L" 尾    ·    最高连胜 "+str(a.record),17,mint);
  for(int i=0;i<3;i++){
    Rect row={q.x+31,q.y+155+116.f*i,q.w-62,103};
    bool ready=eco.ready(i),taken=a.claimed[i];int n=min(goal[i],a.jobs[i]);
    u.card(row,sea,.79f,16,.068f);
    u.text({row.x+22,row.y+11,198,37},jobName[i],20,snow,600);
    u.text({row.x+22,row.y+48,212,41},jobDetail[i],16,mist);
    u.bar({row.x+264,row.y+59,213,9},n/float(goal[i]));
    u.text({row.x+264,row.y+16,134,35},str(n)+L" / "+str(goal[i]),17,mist);
    u.coins(row.x+404,row.y+33,reward[i],17);
    u.button({row.right()-214,row.y+25,190,54},taken?L"已领取":ready?L"领取金币":L"去钓鱼",[this,ready,i]{
      if(!ready){go(Place::Jetty);return;}
      if(eco.claim(i)){toast(L"委托完成  +"+str(reward[i])+L" 金币",gold);change(Tone::Coin);}
    },ready?Style::Prime:Style::Soft,taken?I::Check:ready?I::Coin:I::Hook,!taken);
  }
  u.center({q.x+30,q.bottom()-75,q.w-60,48},L"钓获传说鱼 "+str(a.trophies[0]+a.trophies[1]+a.trophies[2])+L" 尾     ·     完美收竿 "+str(a.perfect)+L" 次     ·     累计营业额 "+str(a.turnover)+L" 金币",17,mist,400);
}
inline void Game::spotsUI(Rect q){
  auto& a=eco.a;
  for(int j=0;j<3;j++){
    Rect item={q.x+29+314.f*j,q.y+117,299,365};
    int unique=0;for(int k=0;k<8;k++)unique+=a.seen[j*8+k]>0;
    bool available=a.count>=requirement[j];
    bool selected=a.place==j;
    constexpr u32 shades[]={0x236777,0x844d33,0x39395f};
    constexpr u32 details[]={mint,gold,lilac};
    u.gradient(item,shades[j],.9f,0x0b2131,.98f,true,21);
    u.strokeRect(item.inset(.8f),selected?details[j]:mist,selected?.928f:.194f,20,selected?1.51f:1);
    u.icon(j==2?I::Moon:I::Sun,item.x+34,item.y+34,27,details[j]);
    u.right({item.right()-183,item.y+16,159,36},str(unique)+L" / 8 种",16,mist,600);
    u.photo(j*8+7,{item.x+35,item.y+38,item.w-70,143},available?1:.472f);
    u.center({item.x,item.y+183,item.w,48},places[j],25,snow,700);
    u.center({item.x,item.y+230,item.w,39},j==0?L"顺风浅岸":j==1?L"夕照礁群":L"强风夜海",17,details[j],400);
    u.button({item.x+22,item.bottom()-79,item.w-44,56},available?selected?L"继续垂钓":L"出发":L"钓获 "+str(a.count)+L" / "+str(requirement[j])+L" 尾",
      [this,j]{chooseArea(j);},selected?Style::Sea:Style::Soft,available?I::Rod:I::Lock,available,18);
  }
}
inline void Game::guideLine(Rect q,I glyph,const wstring& heading,const wstring& copy,u32 c){
  u.dot(q.x+34,q.y+36,25,sea,.95f);u.icon(glyph,q.x+34,q.y+36,26,c);
  u.text({q.x+83,q.y+3,q.w-89,37},heading,20,snow,600);
  u.text({q.x+83,q.y+38,q.w-93,57},copy,17,mist,400,-1,1,true);
}
inline void Game::helpUI(Rect q){
  constexpr const wchar_t* labels[]={L"钓鱼",L"经营",L"水族馆与快捷键"};
  for(int j=0;j<3;j++)u.button({q.x+31+j*262.f,q.y+110,251,49},labels[j],[this,j]{guide=j;},j==guide?Style::Pick:Style::Soft);
  auto row=[&](int i,I glyph,const wstring& heading,const wstring& copy){guideLine({q.x+30,q.y+181+i*107.f,q.w-60,99},glyph,heading,copy);};
  if(guide==0){
    row(0,I::Rod,L"瞄准鱼群",L"用 1、2、3 选水域，A / D 微调。按住空格或左键蓄力，指针到金线时松开。投得准、更远，稀有鱼更容易出现。");
    row(1,I::Hook,L"看准咬钩",L"浮漂轻动时先等。看到“咬钩了”再按空格或左键。怕错过时，按 P 打开舒缓模式，咬钩会一直等你。");
    row(2,I::Loop,L"遛鱼讲究收放",L"按住收线，松开降张力。鱼冲刺时用 A / D 朝反方向压竿。张力偏低或鱼疲劳时，右键或 S 可以抢收一段。");
    row(3,I::Diamond,L"完美收竿能多卖一半",L"命中至少 72%，0.66 秒内提竿，至少 74% 时间在绿区，张力低于 92%。稀有、传说鱼还需压竿或抢收一次。");
  }else if(guide==1){
    row(0,I::Market,L"叫价卖鱼",L"鱼铺底价是直接卖价的 1.25 倍，热卖鱼是 2.25 倍。满摊加 10%，两尾以上同种加 15%。第二、三位买家有风险。");
    row(1,I::Wave,L"养大与繁育",L"每次收摊，鱼塘里的鱼长大一阶段，身价增加 35% 的基础价。同种成鱼两尾一对，幼鱼会进鱼篓。星砂能保证闪光。");
    row(2,I::Windmill,L"风车配饵",L"组合两份原料调配鱼饵。收摊会补给海藻和鲜虾。每三天、每钓四尾、修复灯塔后每天都能得到星砂。");
    row(3,I::Tower,L"扩建小岛",L"钓获 4 尾、12 尾解锁新钓场，扩建 4 次可重启灯塔。拖动画面平移，Shift 加拖动旋转，滚轮缩放，R 复位。");
  }else{
    row(0,I::Camera,L"观赏与投喂",L"点鱼跟拍，A / D 切换，F 退出。点空白处投食。H 隐藏界面，R 复位，N 切换夜景。F8 切换静音观赏模式。");
    row(1,I::Reef,L"收取门票",L"每种鱼增加 1 金币，闪光鱼额外加 2，稀有和传说鱼额外加 1。每 5 分钟结算，离线最多计 2 小时，灯塔翻倍。");
    row(2,I::Book,L"小岛快捷键",L"空格去钓鱼，I 打开鱼篓，J 图鉴，D 委托，G 渔具，U 扩建，C 配饵，S 鱼铺，T 水族馆。钓鱼时按 L 切换钓场。");
    row(3,I::Rest,L"随时收起",L"B 切换到便笺，P 暂停，M 开关声音，F11 切换全屏，Esc 返回。渔获和经营自动保存，未完成的钓竿进度不保留。");
  }
}
inline void Game::pauseUI(){
  Rect box=mid(u.w*.5f,u.h*.5f,537,604);
  auto& a=eco.a;
  u.rect({0,0,u.w,u.h},0x020e18,.69f);
  u.card(box,navy,.993f,26,.201f,true);
  u.icon(I::Pause,box.cx(),box.y+57,41,mint);
  u.center({box.x,box.y+88,box.w,50},L"已暂停",30,snow,700);
  auto row=[&](int j,I icon,const wstring& key,const wstring& name,const wstring& value,Tap change){
    Rect q={box.x+31,box.y+159+59.f*j,box.w-62,52};
    if(u.hot(q))u.rect(q,sea,.88f,11);
    u.icon(icon,q.x+26,q.cy(),22,mint);
    u.text({q.x+52,q.y,185,q.h},name,18,snow,600);
    if(!key.empty())u.key(q.x+187,q.cy(),key,key.size()>=2?47:30);
    u.right({q.right()-213,q.y,165,q.h},value,17,mist,600);
    u.icon(I::Next,q.right()-21,q.cy(),18,faint);
    u.target(q,std::move(change));
  };
  row(0,I::Clock,L"",L"舒缓模式",a.slow?L"慢速，不限提竿时间":L"标准",[this]{eco.a.slow=1-eco.a.slow;save();});
  row(1,a.audio?I::Audio:I::Mute,L"M",L"游戏音效",a.audio?L"开启":L"静音",[this]{audio();});
  constexpr const wchar_t* mode[]={L"省电",L"均衡",L"精细"};
  row(2,I::View,L"",L"画质",mode[a.quality],[this]{quality();});
  row(3,I::Full,L"F11",L"显示",fullscreen?L"全屏":L"窗口",[this]{toggleFull=true;});
  row(4,I::Rest,L"B",L"暂时收起",L"便笺",[this]{minimize=true;});
  u.ln(box.x+31,box.bottom()-141,box.right()-31,box.bottom()-141,mist,1,.21f);
  u.center({box.x,box.bottom()-129,box.w,33},saves.pending?L"进度保存失败":L"渔获与经营进度已自动保存",16,saves.pending?red:mist,400);
  u.button({box.x+30,box.bottom()-84,185,56},L"返回小岛",[this]{pause(false);if(place==Place::Jetty&&b.live())leave();else go(Place::Home);},Style::Soft,I::Home);
  u.button({box.x+228,box.bottom()-84,box.w-258,56},L"继续游戏",[this]{pause(false);},Style::Prime,I::Play);
}
} // namespace tide
