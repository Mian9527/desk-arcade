#pragma once
#include "play.hpp"
#include "scoring.hpp"
namespace tide {
using namespace ink;
inline void Game::utilities(bool cash,bool audioOn){
  float x=u.w-54,y=52;
  u.circleBtn(x,y,I::Pause,[this]{pause(true);},50);x-=60;
  if(audioOn){
    u.circleBtn(x,y,eco.a.audio?I::Audio:I::Mute,[this]{audio();},50);x-=60;
  }
  if(cash){
    float width=77+u.measure(str(eco.a.cash),21);
    Rect q={x-width+22,y-25,width,50};
    u.card(q,0x0d2431,.88f,25,.19f);
    u.coins(q.x+17,y,eco.a.cash,21);
    if(place==Place::Home){
      auto width=clamp(u.measure(nickname,18,600)+63.f,100.f,245.f);
      u.button({q.x-width-12,y-25,width,50},nickname,[]{control(1);},Style::Dark,I::Leaf,true,18);
    }
  }
}
inline void Game::title(const wstring& text,I glyph,float length,Tap go){
  u.circleBtn(55,52,I::Back,[this]{leave();},50);
  Rect q{91,27,length,50};
  bool hot=u.hot(q)&&go;
  u.card(q,hot?lake:navy,.89f,25,.17f);
  u.icon(glyph,q.x+27,q.cy(),24,mint);
  u.text({q.x+48,q.y,q.w-70,50},text,19,snow,600);
  if(go){u.icon(I::Down,q.right()-24,q.cy(),19,mist);u.target(q,std::move(go));}
}
inline void Game::hint(float x,float y,const wstring& key,const wstring& label,float width){
  float k=key.size()>1?51:28;
  u.key(x+k*.5f,y,key,k);
  u.text({x+k+8,y-16,width-k-8,32},label,16,mist);
}
inline void Game::homeUI(){
  using namespace coast;
  float w=u.w,h=u.h,m=w*.5f;
  u.gradient({0,0,w,158},0x071b27,.52f,0x071b27,0);
  u.gradient({0,h-204,w,204},0x021622,0,0x021420,.849f);
  overlay(13,22,12,258,86);
  u.card({292,29,132,46},deep,.82f,19,.30f);
  u.icon(I::Sun,317,52,23,lemon);
  u.text({340,29,79,46},L"第 "+str(eco.a.day)+L" 天",18,snow,700);
  utilities();
  struct Site {V p;const wchar_t* word;I mark;int key;float dy;};
  const Site sites[]={
    {shop+V{0,3.83f,-2.36f},L"鱼铺",I::Market,1,43},
    {nursery+V{-.6f,.54f,-.71f},L"鱼塘",I::Wave,0,42},
    {museum+V{1.44f,5.75f,-2.14f},L"水族馆",I::Reef,3,46},
    {mill+V{-.4f,6.9f,-1.26f},L"配饵",I::Windmill,2,58},
    {beacon+V{-.18f,7.f,-.69f},L"灯塔",I::Tower,4,39}
  };
  auto navigate=[this](int i){
    if(i==0)open(Panel::Pond);
    if(i==1)open(Panel::Shop);
    if(i==2)open(Panel::Baits);
    if(i==3)go(Place::Gallery);
    if(i==4)open(Panel::Expand);
  };
  struct Label {V peg;Rect box;const Site* site;};
  vector<Label> boxes;
  for(auto& site:sites){
    auto pin=world.s.cam.project(site.p,w,h);
    if(pin.z<=0)continue;
    float width=site.key==3?138:111;
    float x=clamp(pin.x,width*.5f+20,w-width*.5f-20);
    float y=clamp(pin.y-site.dy,131.f,h-183.f);
    float best=1.e9f;Rect q{};
    for(int j=0;j<49;j++){
      int dy=j%7-3,dx=j/7-3;
      auto tryBox=mid(clamp(x+dx*79,width*.5f+20,w-width*.5f-20),clamp(y+dy*64,131.f,h-183.f),width,45);
      float score=dx*dx*1.66f+dy*dy+(dy>0?.57f:0);
      for(auto& old:boxes){
        if(abs(tryBox.cx()-old.box.cx())<(tryBox.w+old.box.w)*.5f+10&&abs(tryBox.cy()-old.box.cy())<56)score+=100;
      }
      if(score<best){best=score;q=tryBox;}
    }
    boxes.push_back({pin,q,&site});
    if(pin.x>=0&&pin.x<=w&&pin.y>=105&&pin.y<=h-155)
      u.target(mid(pin.x,pin.y+34,site.key==1||site.key==3?140.f:93.f,121),[navigate,key=site.key]{navigate(key);},false,true,true);
  }
  for(auto& entry:boxes){
    auto q=entry.box;V p=entry.peg;
    if(dist2(q.cx()-p.x,q.cy()-p.y)<204){
      u.ln(q.cx(),q.cy(),p.x,p.y,shadow,3,.38f);u.ln(q.cx(),q.cy(),p.x,p.y,snow,1.4f,.83f);
      u.dot(p.x,p.y,5,shadow,.41f);u.dot(p.x,p.y,3.6f,snow);
    }
  }
  for(auto& entry:boxes){
    int key=entry.site->key;auto q=entry.box;bool hot=u.hot(q);
    if(hot)q=q.shift(0,-2);
    u.card(q,hot?0x226b71:0x0d2b3c,.945f,14,hot?.84f:.46f,true);
    u.icon(entry.site->mark,q.x+25,q.cy(),23,key==4?gold:mint);
    u.center({q.x+38,q.y,q.w-49,45},entry.site->word,19,snow,700);
    u.target(entry.box,[navigate,key]{navigate(key);});
    bool ready=(key==3&&eco.a.ticketBalance)||(key==4&&!eco.a.gear[4]&&eco.upgrades()>=4&&eco.a.cash>=475);
    if(ready){u.dot(q.right()-7,q.y+5,6,gold);u.ring(q.right()-7,q.y+5,6,navy,2);}
  }
  float y=h-76;
  Rect bar{29,y-40,401,81};
  u.card(bar,deep,.83f,21,.158f,true);
  const wchar_t* menus[]={L"鱼篓",L"图鉴",L"委托",L"渔具",L"扩建"};
  constexpr I marks[]={I::Pack,I::Book,I::Scroll,I::Spanner,I::Upgrade};
  constexpr Panel tabs[]={Panel::Collection,Panel::Atlas,Panel::Tasks,Panel::Gear,Panel::Expand};
  for(int j=0;j<5;j++){
    Rect q={bar.x+7+78.f*j,y-35,75,70};
    bool hot=u.hot(q);
    if(hot)u.rect(q,snow,.105f,14);
    float x=q.cx();
    u.icon(marks[j],x,y-11,25,hot?mint:snow);
    u.center({q.x,y+3,q.w,29},menus[j],16,hot?mint:mist,600);
    if(j==0)u.badge(x+19,y-24,eco.count(Basket));
    if(j==2)u.badge(x+19,y-24,eco.ready(0)+eco.ready(1)+eco.ready(2));
    u.target(q,[this,p=tabs[j]]{open(p);});
  }
  u.button(mid(m+115,y,188,68),L"钓鱼竞赛",[]{control(2);},Style::Sea,I::Cup,true,22);
  u.button(mid(m-101,y,214,73),L"去钓鱼",[this]{go(Place::Jetty);},Style::Prime,I::Hook,true,26);
  const auto dog=world.s.cam.project(Dahuang::seat+Y*1.54f,w,h);
  if(dog.z>0 && dog.y>117 && dog.y<y-35)
    u.target(mid(dog.x,dog.y,142,126),[this]{go(Place::Jetty);},false,true,true);
  u.card({w-282,y-30,251,60},deep,.74f,24,.15f);
  hint(w-263,y,L"B",L"收起",85);u.target({w-282,y-30,107,60},[this]{pause(true);minimize=true;});
  u.ln(w-175,y-13,w-175,y+13,snow,1,.2f);
  u.circleBtn(w-142,y,I::Center,[this]{world.orbit.reset();},43,true,Style::Ghost);
  u.circleBtn(w-87,y,I::Help,[this]{open(Panel::Help);},44,true,Style::Ghost);
  if(eco.a.bait>=0){
    Rect bait=mid(m-141,y-67,183,37);
    u.card(bait,navy,.86f,18,.21f);u.icon(I::Hook,bait.x+24,bait.cy(),18,mint);
    u.center({bait.x+33,bait.y,bait.w-43,37},recipes[eco.a.bait].name,16,mint);
    u.target(bait,[this]{open(Panel::Baits);});
  }
}
inline void Game::tankUI(){
  auto& school=world.aquarium;
  if(smallTank){
    if(showRestore>0)u.button({u.w-244,34,208,73},L"还原   F8",[this]{toggleTank=true;},Style::Dark,I::Full,true,33);
    return;
  }
  if(school.quiet)return;
  float w=u.w,h=u.h,y=h-67;
  u.gradient({0,0,w,125},deep,.6f,deep,0);
  u.gradient({0,h-188,w,188},deep,0,deep,.84f);
  title(L"珊瑚水族馆",I::Reef,200,[this]{open(Panel::Exhibits);});
  utilities();
  Rect stats{307,28,126,48};u.card(stats,navy,.79f,24,.11f);
  u.icon(I::Fish,stats.x+23,stats.cy(),24,mint);
  u.center({stats.x+38,stats.y,80,48},str(eco.count(Tank))+L" / "+str(eco.cap(Tank)),18);
  u.target(stats,[this]{open(Panel::Exhibits);});
  u.button({445,27,181,50},L"观赏小窗  F8",[this]{toggleTank=true;},Style::Dark,I::Rest,true,17);
  if(eco.a.ticketBalance){
    Rect box{w-218,94,189,48};
    u.button(box,L"领门票  +"+str(eco.a.ticketBalance),[this]{ticket();},Style::Sea,I::Coin,true,16);
  }
  u.button(mid(117,y,174,58),L"管理馆藏",[this]{open(Panel::Exhibits);},Style::Dark,I::Book,true,19);
  u.circleBtn(245,y,eco.a.night?I::Moon:I::Sun,[this]{modeNight();},54);
  u.circleBtn(310,y,I::Center,[this]{world.aquarium.resetView();},54);
  u.card(mid(w-129,y,201,57),navy,.84f,22,.18f);
  u.icon(I::Eye,w-199,y,23,mint);u.center({w-178,y-19,91,38},L"纯观赏",18);
  u.key(w-64,y,L"H");u.target(mid(w-129,y,201,57),[this]{world.aquarium.quiet=true;});
  auto* f=eco.get(school.selected);
  if(f){
    Rect q=mid(w*.5f,y-8,523,86);
    u.card(q,deep,.872f,24,.23f,true);
    u.circleBtn(q.x+33,q.cy(),I::Back,[this]{world.aquarium.cycle(-1);},42,true,Style::Ghost);
    u.circleBtn(q.right()-33,q.cy(),I::Next,[this]{world.aquarium.cycle(1);},42,true,Style::Ghost);
    u.photo(f->id,{q.x+56,q.y+6,102,75});
    u.text({q.x+172,q.y+7,192,39},wstring(f->shine?L"闪光 ":L"")+species[f->id].name,21,snow,600);
    u.text({q.x+172,q.y+44,197,34},kg(f->grams)+L"   "+maturity[f->age],16,mist);
    u.button({q.x+363,q.cy()-21,98,42},school.follow?L"全景":L"跟拍",[this]{world.aquarium.follow=!world.aquarium.follow;},
      school.follow?Style::Pick:Style::Sea,I::Camera,true,16);
  }else{
    u.shadowText(mid(w*.5f,y,514,56),eco.count(Tank)?L"点鱼跟拍　·　点水投喂　·　滚轮缩放":L"打开馆藏，把鱼从鱼篓移入水族馆",18,snow,400,0);
  }
}
inline void Game::anglerUI(){
  float w=u.w,h=u.h,m=w*.5f;
  auto& cam=world.s.cam;
  bool aim=b.phase==Phase::Aim,power=b.phase==Phase::Charge;
  bool settled=b.phase==Phase::Lost||b.phase==Phase::Caught;
  u.gradient({0,0,w,138},0x051726,.45f,0x051726,0);
  u.gradient({0,h-213,w,213},deep,0,deep,.74f);
  if(!competing){
    title(places[b.site],I::Ship,181,aim||settled?Tap([this]{open(Panel::Travel);}):Tap{});
    utilities(!b.live(),true);
  }
  if(aim||power){
    if(aim&&!competing){
      u.button({286,27,194,50},b.bait<0?L"配饵":recipes[b.bait].name,[this]{open(Panel::Baits);},Style::Dark,I::Hook,true,18);
      u.button({491,27,119,50},L"渔具",[this]{open(Panel::Gear);},Style::Dark,I::Spanner,true,18);
    }
    V hit=cam.project(b.prediction(),w,h);
    for(int j=2;j>=0;j--){
      float rr=b.radius(j);
      bool active=b.school==j;
      auto spot=b.spot(j);
      auto p=cam.project(spot,w,h);
      float radius=clamp(rr*h/(2*cam.sy*p.z),36.f,105.f);
      u32 c=active?lemon:snow;
      float a=active?1:.62f;
      float thickness=active?2.45f:1.8f;
      for(int k=0;k<58;k++){
        float t=k*tau/58.f;
        if(!active&&(k/3)%2==0)continue;
        V v=cam.project(spot+dir(t)*rr,w,h),prev=cam.project(spot+dir(t+.12f)*rr,w,h);
        u.ln(prev.x,prev.y,v.x,v.y,deep,thickness+1.86f,a*.37f);
        u.ln(prev.x,prev.y,v.x,v.y,c,thickness,a*.887f);
      }
      float labelY=p.y-47-(j==0?22.f:0);
      Rect q=mid(p.x,labelY,competing?216.f:146.f,42);bool hot=u.hot(q);
      if(aim||active){
        u.card(q,active?0x173440:hot?lake:deep,active?.97f:.796f,19.8f,.16f);
        if(active)u.strokeRect(q.inset(.7f),gold,.92f,20,1.9f);
        u.center({q.x+2,q.y,35,q.h},str(j+1),16,active?lemon:mist,600);
        u.text({q.x+37,q.y,105,q.h},wstring(shoals[j])+L"  "+fixed(b.distance(j))+L" m",16,active?lemon:snow,600);
        if(competing)u.right({q.right()-72,q.y,59,q.h},str(scoring::zonePoints[j])+L" 分",16,active?lemon:mint,600);
        u.ln(p.x,q.bottom(),p.x,p.y-3,c,1.28f,.81f);
        u.dot(p.x,p.y,3.87f,c);
      }
      if(aim){
        auto selectArea=[this,j]{aimAt(j);};
        u.target({q.x-5,q.y-3,q.w+10,p.y-q.y+24},selectArea);
        u.target(mid(p.x,p.y,radius*2,46),selectArea);
      }
    }
    if(power&&hit.z>0){
      u.ring(hit.x,hit.y,10,deep,4);u.ring(hit.x,hit.y,10,mint,2);
      u.dot(hit.x,hit.y,3,lemon);
    }else if(aim){
      V dot=cam.project(Angler::at(b.heading+b.drift(b.distance(b.school)),b.distance(b.school)),w,h);
      u.ring(dot.x,dot.y,8,lemon,1.7f,.98f);
    }
    if(aim){
      if(!competing){
      u.button({30,h-95,133,58},L"鱼篓 "+str(eco.count(Basket)),[this]{open(Panel::Collection);},Style::Dark,I::Pack);
      u.circleBtn(202,h-66,I::Help,[this]{open(Panel::Help);},54);
      }
      u.card(mid(m,h-95,492,139),deep,.876f,25,.19f,true);
      u.center(mid(m,h-133,460,35),L"选水域　·　按住蓄力　·　松开抛竿",18,mist,400);
      Rect q=mid(m,h-76,452,63);
      u.button(q,L"按住抛竿　 空格 / 左键",[this]{press(true);},Style::Prime,I::Rod,true,21,true);
      u.card({w-240,h-91,210,49},navy,.85f,18,.16f);
      u.center({w-240,h-91,210,49},wstring(b.wind<0?L"←  ":L"→  ")+fixed(abs(b.wind)*4.12f)+L" m/s   A D 微调",16,mist);
    }else{
      Rect q=mid(m,h-99,590,142);
      u.card(q,deep,.898f,25,.21f,true);
      u.text({q.x+29,q.y+12,305,36},wstring(L"松开抛竿   ")+fixed(b.strength())+L" m",21,snow,600);
      u.right({q.right()-232,q.y+15,206,31},wstring(shoals[b.school])+L"  "+fixed(b.distance(b.school))+L" m",18,lemon);
      Rect bar={q.x+30,q.y+67,q.w-60,17};
      u.bar(bar,b.charge,0x69869c);
      float target=bar.x+b.recommended()*bar.w,reach=b.radius(b.school)*bar.w/(b.hi-b.lo);
      u.rect({target-reach,bar.y,reach*2,bar.h},mint,.69f,6);
      u.ln(target,bar.y-5,target,bar.bottom()+5,lemon,3);
      float xf=bar.x+b.charge*bar.w;
      u.rect(mid(xf,bar.cy(),7,34),snow,1,3);
      float quality=b.quality(b.heading+b.drift(b.strength()),b.strength(),b.school);
      u.center({q.x,q.y+94,q.w,37},quality>.72f?L"落点很准，现在松开":L"指针到达绿色区域时松开",17,quality>.72f?mint:mist);
    }
  }else if(b.phase==Phase::Wait||b.phase==Phase::Strike||b.phase==Phase::Cast){
    if(b.phase==Phase::Cast)return;
    bool hooked=b.phase==Phase::Strike;
    V p=cam.project(b.bob(),w,h);float d=clamp(615.f/p.z,35.f,76.f);
    u.arc(p.x,p.y,d,0,tau,hooked?gold:mist,1.75f,.89f,d*.265f);
    bool twitch=b.nibble()>.04f;
    if(hooked){
      u.icon(I::Down,p.x,p.y-47+4*sinf(b.t*13),34,gold);
      u.shadowText(mid(p.x,p.y-95,226,44),L"咬钩了！",26,lemon,700,0);
    }
    Rect q=mid(m,h-92,490,126);
    u.card(q,deep,.898f,25,.18f,true);
    if(hooked){
      u.button({q.x+21,q.y+18,q.w-42,60},L"立即提竿　 空格 / 左键",[this]{press(true);},Style::Prime,I::Hook,true,21,true);
      u.bar({q.x+31,q.bottom()-28,q.w-62,8},(!competing&&eco.a.slow)?1.f:1-b.t/b.biteWindow,gold);
    }else{
      u.center({q.x,q.y+12,q.w,52},twitch?L"浮漂在动，先别提竿":L"等浮漂沉下去",24,twitch?lemon:snow);
      wstring spot=wstring(shoals[b.depth()])+(b.accuracy>=.72f?L"精准入水":L"落水")+L"   "+fixed(b.castMeters)+L" m";
      if(competing)spot+=L"   ·   水域 "+str(scoring::zonePoints[b.depth()])+L" 分";
      u.center({q.x,q.y+65,q.w,39},spot+L"   ·   咬钩后按空格",17,mist,400);
    }
  }else if(b.fighting())duelUI();else if(settled)catchUI();
}
inline void Game::duelUI(){
  float m=u.w*.5f,h=u.h;
  bool danger=b.strain>=.793f,slack=b.strain<.175f;
  u32 c=danger?red:slack?lemon:mint;
  Rect meter=mid(m,72,488,91);
  u.card(meter,navy,.91f,19,.16f,true);
  u.text({meter.x+22,meter.y+10,216,34},b.relic?L"水下暗流":wstring(habit[b.kind])+L"   ·   "+shoals[b.depth()],18,snow,600);
  u.right({meter.x+210,meter.y+8,254,36},L"剩余 "+fixed(b.left)+L" m",21,lemon,600);
  u.bar({meter.x+22,meter.y+58,meter.w-44,9},1-b.left/b.fight,mint);
  Rect q=mid(m,h-126,602,199);
  u.card(q,deep,.93f,26,.18f,true);
  u.text({q.x+25,q.y+12,213,36},L"张力   "+str(integer(b.strain*100))+L"%",21,c,600);
  wstring cue=danger?L"快松线！":slack?L"快收线！":b.tired()?L"鱼已疲劳，趁机抢收":b.pressed?L"收线中　·　松开降张力":L"放线中　·　按住收线";
  if(b.relic&&b.tired()&&!danger&&!slack)cue=L"水流减弱，趁机抢收";
  if(b.over>0||b.slack>0)cue=b.over>0?L"要断线了！":L"即将脱钩！";
  u.right({q.x+207,q.y+12,q.w-234,35},cue,18,c,600);
  Rect strip={q.x+30,q.y+63,q.w-60,16};
  u.rect(strip,0x68859a,.67f,8);
  u.rect({strip.x,strip.y,strip.w*.094f,16},lemon,.69f,8);
  u.rect({strip.x+strip.w*.245f,strip.y,strip.w*.525f,16},mint,.936f,6);
  u.rect({strip.x+strip.w*.848f,strip.y,strip.w*.152f,16},red,.9f,7);
  float xt=strip.x+strip.w*sat(b.strain);
  u.rect(mid(xt,strip.cy(),11,35),shadow,.807f,4);u.rect(mid(xt,strip.cy(),6,32),snow,1,3);
  u.center({q.x,q.y+86,q.w,33},b.impact>0?L"抢收！":L"让指针留在绿色区间",16,b.impact>0?lemon:mist,400);
  u.button({q.x+21,q.bottom()-72,323,55},b.pressed?L"松开可放线":L"按住收线　 空格",[this]{press(true);},b.pressed?Style::Pick:Style::Prime,I::Loop,true,19,true);
  u.button({q.x+358,q.bottom()-72,223,55},b.cool>0?L"冷却  "+fixed(b.cool)+L" 秒":L"抢收　右键 / S",[this]{pump();},Style::Soft,I::Rod,b.cool<=0,18);
  if(b.running()||b.anticipates()||b.tired()){
    Rect move=mid(m,h-266,372,52);
    bool right=b.sign>0;
    u.card(move,b.tired()?0x175758:navy,.94f,22,.26f,true);
    wstring label;
    if(b.tired())label=L"冲刺结束，抓紧收线";
    else if(b.opposing)label=L"压竿成功，继续控线";
    else label=wstring(right?L"向右冲！   按 A 向左压竿":L"向左冲！   按 D 向右压竿");
    if(b.relic&&!b.opposing)label=b.tired()?L"水流减弱，抓紧收线":right?L"右侧暗流　按 A 向左压竿":L"左侧暗流　按 D 向右压竿";
    u.center(move,label,19,b.tired()||b.opposing?mint:gold);
  }else u.shadowText(mid(m,h-266,574,48),b.relic?L"留意暗流，按 A / D 或移动鼠标反向压竿":L"鱼冲刺时，按 A / D 或移动鼠标反向压竿",17,snow,400,0);
  if(b.running()&&b.strain>.63f){
    float pulse=.16f+.059f*sinf(u.clock*11);
    u.gradient({0,0,94,h},red,pulse,red,0,false);
    u.gradient({u.w-94,0,94,h},red,0,red,pulse,false);
  }
}
inline void Game::catchUI(){
  float w=u.w,h=u.h,m=w*.5f;
  if(competing){
    bool lost=b.phase==Phase::Lost;
    if(lost){
      Rect box=mid(m,h*.54f,555,155);
      u.card(box,deep,.935f,21,.2f,true);
        u.center({box.x,box.y+18,box.w,46},b.relic?L"滑脱了":L"跑鱼了",26,red,700);
      u.text({box.x+26,box.y+64,box.w-52,78},(b.relic?currentFailure:failure)[int(b.loss)],18,mist,400,0,1,true);
    }else{
        const auto points=scoring::score(b);
        Rect prize=mid(m,96,524,122);u.card(prize,deep,.92f,23,.17f,true);
        u.text({prize.x+27,prize.y+14,334,47},b.relic?relicNames[b.relic]:wstring(species[b.id].name)+L"  "+kg(b.grams),25,snow,700);
        u.right({prize.right()-166,prize.y+14,139,47},L"+"+str(points.total())+L" 分",27,lemon,700);
        wstring details=wstring(shoals[points.zone])+L" "+str(points.base())+
          (b.relic?L"   ·   奇遇 +"+str(points.relicPoints):L"   ·   重量 +"+str(points.weightPoints));
        if(points.rarityPoints)details+=L"   ·   稀有 +"+str(points.rarityPoints);
        if(points.perfectPoints)details+=L"   ·   完美 +"+str(points.perfectPoints);
        u.center({prize.x+10,prize.y+62,prize.w-20,43},details,18,mint,600);
    }
    u.button(mid(m,h-88,365,68),L"再来一竿　 空格",[]{control(16);},Style::Prime,I::Loop,true,21);
    return;
  }
  if(b.relic&&b.phase==Phase::Caught){
    Rect title=mid(m,89,454,117);
    u.card(title,deep,.91f,24,.18f,true);
    u.center({title.x,title.y+8,title.w,54},relicNames[b.relic],28,snow,700);
    wstring gift=b.relic==1?wstring(ingredient[b.fortune%2])+L" ×2":L"星砂 ×"+str(b.relic-1);
    u.center({title.x,title.y+61,title.w,41},L"金币 +"+str(b.coinFind())+L"    ·    "+gift,20,lemon,700);
    Rect q=mid(m,h-92,554,136);
    u.card(q,deep,.93f,24,.19f,true);
    const wchar_t* note=b.relic==1?relicNotes[(b.fortune/2)%4]:b.relic==2?L"贝壳张开，一颗珍珠映出整片星空。":L"锈锁弹开，沉船的金币重见天日。";
    u.center({q.x+15,q.y+9,q.w-30,41},note,18,mint,500);
    u.button({q.x+18,q.y+62,173,56},L"回小岛",[this]{go(Place::Home);},Style::Dark,I::Home);
    u.button({q.x+205,q.y+62,331,56},L"再来一竿　 空格",[this]{nextCast();},Style::Prime,I::Rod,true,20);
    return;
  }
  if(b.phase==Phase::Lost){
    Rect box=mid(m,h*.545f,610,322);
    u.card(box,deep,.947f,27,.19f,true);
    u.icon(I::Hook,m,box.y+53,42,red);
    u.center({box.x,box.y+89,box.w,47},b.loss==Loss::Tight?L"鱼线断了":b.loss==Loss::TooSoon?L"提竿早了":b.loss==Loss::Late?L"错过咬钩":b.relic?L"滑脱了":L"鱼脱钩了",28,snow,700);
    u.text({box.x+36,box.y+142,box.w-72,61},(b.relic?currentFailure:failure)[int(b.loss)],18,mist,400,0,1,true);
    if(b.bait>=0)u.center({box.x,box.y+205,box.w,27},L"鱼饵已保留",16,mint);
    u.button({box.x+35,box.bottom()-77,189,55},L"回小岛",[this]{go(Place::Home);},Style::Soft,I::Home);
    u.button({box.x+238,box.bottom()-77,337,55},L"再来一竿　 空格",[this]{nextCast();},Style::Prime,I::Loop,true,20);
    return;
  }
  const Fish* f=eco.get(b.caught);
  Rect banner=mid(m,88,440,121);
  u.card(banner,deep,.862f,23,.17f,true);
  int rank=rarity(b.id);
  u.center({banner.x,banner.y+12,banner.w,54},wstring(b.shiny?L"闪光  ":L"")+species[b.id].name,31,b.shiny?gold:snow,700);
  u.center({banner.x,banner.y+64,banner.w,40},wstring(rarityName[rank])+L"    ·    "+kg(b.grams)+(b.newCatch?L"    ·    新图鉴":b.record?L"    ·    新纪录":L""),19,rarityColors[rank]);
  Rect q=mid(m,h-137,770,223);
  u.card(q,deep,.943f,27,.18f,true);
  wstring performance=b.perfect?L"完美收竿  ×1.5":L"成功上岸";
  if(b.shiny)performance+=L"   闪光 ×2";
  if(b.bait==2)performance+=L"   双生 +1";
  u.text({q.x+28,q.y+10,416,43},performance,21,b.perfect||b.shiny?lemon:mint,600);
  u.right({q.right()-309,q.y+12,282,39},L"命中 "+str(integer(b.accuracy*100))+L"%   ·   用时 "+fixed(b.duelTime)+L" 秒",17,mist);
  if(f&&f->zone==Basket){
    auto to=[this](int z){relocate(b.caught,z);};
    u.button({q.x+24,q.y+62,157,52},L"养殖",[to]{to(PondZone);},Style::Soft,I::Wave,eco.count(PondZone)<eco.cap(PondZone));
    u.button({q.x+191,q.y+62,148,52},L"上架",[to]{to(Shelf);},Style::Soft,I::Market,eco.a.bid<0&&eco.count(Shelf)<eco.cap(Shelf));
    u.button({q.x+349,q.y+62,181,52},L"放入水族馆",[to]{to(Tank);},Style::Soft,I::Reef,eco.count(Tank)<eco.cap(Tank));
    u.button({q.x+540,q.y+62,206,52},L"卖出  +"+str(f->value()),[this]{sale(b.caught);},Style::Soft,I::Coin);
  }else{
    if(f&&f->zone==Tank)u.button({q.x+24,q.y+62,q.w-48,52},L"已入馆，去跟拍",[this]{go(Place::Gallery);world.aquarium.focusOn(b.caught);},Style::Pick,I::Camera);
    else u.center({q.x,q.y+63,q.w,52},f?wstring(L"已放入")+zoneName[f->zone]:L"已售出",20,mint);
  }
  u.ln(q.x+24,q.y+132,q.right()-24,q.y+132,mist,1,.17f);
  u.button({q.x+24,q.bottom()-74,172,55},L"回小岛",[this]{go(Place::Home);},Style::Dark,I::Home);
  u.button({q.x+207,q.bottom()-74,228,55},L"查看鱼篓",[this]{open(Panel::Collection);},Style::Dark,I::Pack);
  u.button({q.x+446,q.bottom()-74,300,55},L"再来一竿　 空格",[this]{nextCast();},Style::Prime,I::Loop,true,19);
}
} // namespace tide

