#pragma once
#include "hud.hpp"
#include "save.hpp"
#include "sound.hpp"
#include "playback.hpp"

namespace tide {
enum class Panel {None,Collection,Pond,Shop,Exhibits,Baits,Expand,Gear,Atlas,Tasks,Travel,Report,Help,Leave,Confirm};
struct Game {
  Renderer& r;World world;Hud u;Audio sound;
  Economy eco;Saves saves;Angler b;
  Place place=Place::Home;Panel panel=Panel::None;
  bool paused=false,ending=false,minimize=false,fullscreen=false,toggleFull=false,busyResize=false;
  bool smallTank=false,toggleTank=false;
  Place beforeTank=Place::Home;
  float showRestore=0;
  bool mouseHeld=false,spaceHeld=false,touching=false,dragging=false,mouseSteer=false,moveLeft=false,moveRight=false;
  bool testing=false,competing=false;
  wstring nickname;
  Economy league;
  CastPlayback playback;
  int lastSteer=0;
  void aimAt(int n){if(competing)control(13,n);else b.aim(area=n);}
  void match(bool enabled,int site=0){
    if(enabled==competing)return;
    stopKeys();paused=false;competing=enabled;lastSteer=0;quiet();area=0;playback.reset();
    if(enabled){
      league.start(1);
      league.a.place=clamp(site,0,2);
      league.a.gear[5]=league.a.gear[6]=league.a.gear[7]=1;
      open(Panel::None);place=Place::Jetty;b.reset(league);
      pageFade=.21f;r.haveShadow=false;
    }else{go(Place::Home);b.reset(eco);}
  }
  void snapshot(const Angler& value){
    if(!competing)return;
    auto old=b.phase;
    bool wasRunning=b.running();float twitch=b.nibble();
    b=value;
    if(old!=b.phase){
      playback.reset();
      u.hits.clear();
      if(b.phase==Phase::Aim){mouseHeld=spaceHeld=mouseSteer=false;lastSteer=0;}
      if(b.phase==Phase::Cast)sound.play(Tone::Cast);
      if(b.phase==Phase::Strike)sound.play(Tone::Bite);
      if(b.phase==Phase::Scoop)sound.play(Tone::Catch);
      if(b.phase==Phase::Lost)sound.play(Tone::Miss);
      if(b.phase==Phase::Wait||b.phase==Phase::Duel)sound.play(Tone::Splash);
    }
    if(!wasRunning&&b.running())sound.play(Tone::Splash);
    if(twitch<=.1f&&b.nibble()>.1f)sound.play(Tone::Tick);
  }
  bool shiftHeld=false,orbitDrag=false;
  Tap surfaceClick;
  float simTime=0,px=0,py=0,startX=0,startY=0,noticeTime=0,pageFade=0,sec=0;
  wstring notice;
  u32 noticeColor=ink::mint;
  int area=0,activeUid=0,page=0,journal=0,chosen=-1,order=0,guide=0,recipeA=-1,recipeB=-1;
  Panel previous=Panel::None;
  int prevSelected=0;
  explicit Game(Renderer& ren):r(ren){}
  void setup(u32 seed,bool test=false){
    testing=test;
    bool loaded=saves.open(eco);
    if(!loaded){eco.start(test?45054u:seed);}
    else eco.tick();
    if(saves.recovered)toast(L"已从备份恢复进度",ink::gold);
    if(saves.damaged)toast(L"原存档已留副本，本次从新岛开始",ink::gold);
    if(r.warp)eco.a.quality=0;
    if(r.quality!=eco.a.quality){r.quality=eco.a.quality;r.resize(r.width,r.height);}
    world.init(r);u.init(r,world.thumbnails);world.aquarium.sync(eco);
    b.reset(eco);save();
  }
  void toast(wstring message,u32 color=ink::mint,float seconds=2.6f){
    notice=std::move(message);noticeColor=color;noticeTime=seconds;
  }
  void save(){
    if(!saves.write(eco))toast(L"未能写入存档，请允许浏览器本地存储",ink::red,5);
  }
  void change(Tone t=Tone::Move){sound.play(t);save();}
  void quiet(){notice.clear();noticeTime=0;}
  bool openView()const{return !paused&&panel==Panel::None;}
  bool jetty()const{return openView()&&place==Place::Jetty;}
  bool gallery()const{return openView()&&place==Place::Gallery;}
  int viewZone(Panel p)const{return p==Panel::Pond?PondZone:p==Panel::Shop?Shelf:p==Panel::Exhibits?Tank:Basket;}
  bool list(Panel p)const{return p==Panel::Collection||p==Panel::Pond||p==Panel::Shop||p==Panel::Exhibits;}
  vector<int> sorted(int z){
    vector<int> rows;for(auto& f:eco.fish)if(f.zone==z)rows.push_back(f.uid);
    if(z==Basket&&order==0)std::reverse(rows.begin(),rows.end());
    if(z==Basket&&order>0){
      vector<std::pair<int,int>> data;
      for(auto& f:eco.fish)if(f.zone==z)data.emplace_back(order==1?-eco.price(f):f.id,f.uid);
      std::stable_sort(data.begin(),data.end());
      rows.clear();for(auto [key,uid]:data)rows.push_back(uid);
    }
    return rows;
  }
  static constexpr int pageSize=5;
  void select(int id,bool reveal=true){
    auto rows=sorted(viewZone(panel));
    page=clamp(page,0,max(0,(int(rows.size())-1)/pageSize));
    int index=-1;
    for(int j=0;j<int(rows.size());j++)if(rows[j]==id)index=j;
    if(index<0){activeUid=rows.empty()?0:rows[page*pageSize];return;}
    activeUid=rows[index];if(reveal)page=index/pageSize;
  }
  void turnPage(int delta){page+=delta;select(0);}
  void stopKeys(){
    shiftHeld=orbitDrag=false;surfaceClick={};
    moveLeft=moveRight=touching=dragging=mouseHeld=spaceHeld=mouseSteer=false;
    if(b.phase==Phase::Charge)b.cancel(eco);
    b.pressed=false;
  }
  void open(Panel p,bool nested=false){
    stopKeys();page=0;quiet();
    previous=nested?panel:Panel::None;prevSelected=activeUid;
    panel=p;activeUid=0;u.hits.clear();
    if(list(p)){
      int id=p==Panel::Exhibits?world.aquarium.selected:0;
      select(id);
    }
    if(p==Panel::Atlas){journal=eco.a.place;chosen=-1;}
    if(p==Panel::Baits){recipeA=recipeB=-1;}
    if(p==Panel::Help)guide=place==Place::Gallery?2:place==Place::Jetty?0:1;
  }
  void back(){
    auto before=previous;int uid=prevSelected;
    open(before);if(list(before))select(uid);
  }
  void go(Place p){
    open(Panel::None);place=p;pageFade=.257f;
    if(place==Place::Jetty){
      if(eco.a.bait==0||eco.a.bait==1)eco.a.place=(eco.a.bait?eco.a.next:eco.a.hot)/8;
      b.reset(eco,area);
    }else if(place==Place::Gallery){
      auto& tank=world.aquarium;tank.sync(eco);tank.resetView();
    }
    r.haveShadow=false;
  }
  void nextCast(){
    if(b.live())return;
    area=b.school;b.reset(eco,area);stopKeys();quiet();u.hits.clear();
  }
  void leave(){
    if(b.phase==Phase::Scoop){b.phase=Phase::Caught;b.t=0;return;}
    if(place==Place::Jetty&&b.phase>=Phase::Cast&&b.phase<=Phase::Duel){open(Panel::Leave);return;}
    go(Place::Home);
  }
  void pause(bool on){
    if(paused==on)return;
    paused=on;stopKeys();u.hits.clear();save();
    if(on)sound.stop();
  }
  void audio(){
    auto& a=eco.a;a.audio=1-a.audio;
    if(!a.audio)sound.stop();
    else if(!testing&&!paused){sound.failed=false;sound.start();if(sound.failed){a.audio=0;toast(L"无法打开声音设备",ink::red);}else sound.play(Tone::Move);}
    save();
  }
  void quality(){
    if(r.warp){toast(L"当前使用软件渲染，已启用省电画质",ink::gold);return;}
    eco.a.quality=(eco.a.quality+1)%3;r.quality=eco.a.quality;busyResize=true;save();
  }
  void escape(){
    if(paused)pause(false);
    else if(panel!=Panel::None)back();
    else if(place==Place::Gallery&&world.aquarium.quiet)world.aquarium.quiet=false;
    else if(place==Place::Gallery&&world.aquarium.follow){world.aquarium.follow=false;world.aquarium.selected=0;}
    else if(place!=Place::Home)leave();
    else pause(true);
  }
  void sale(int uid){
    int n=eco.sell(uid);
    if(n){
      toast(L"已售出　+"+str(n)+L" 金币",ink::gold);
      if(list(panel))select(0);change(Tone::Coin);
    }
  }
  void relocate(int uid,int z,bool showTank=false){
    if(!eco.move(uid,z)){
      bool locked=eco.a.bid>=0&&(z==Shelf||(eco.get(uid)&&eco.get(uid)->zone==Shelf));
      toast(locked?L"叫价中，成交后可调整摊位":wstring(zoneName[z])+L"已满",ink::gold);
      return;
    }
    world.aquarium.sync(eco);change();
    if(showTank){go(Place::Gallery);world.aquarium.focusOn(uid);}
    else{if(list(panel))select(0);toast(wstring(L"已移入")+zoneName[z]);}
  }
  void trade(){
    auto& a=eco.a;
    if(a.bid<0&&eco.count(Shelf)){if(eco.advance())change(Tone::Turn);return;}
    if(eco.closeDay()){
      if(a.bait==0||a.bait==1)a.place=(a.bait?a.next:a.hot)/8;
      open(Panel::Report);change(Tone::Coin);
    }else toast(L"请先清理鱼篓，给幼鱼留出位置",ink::gold);
  }
  void advance(){if(eco.advance())change(Tone::Turn);}
  void spend(int i){
    if(!eco.purchase(i))return;
    r.haveShadow=false;change(Tone::Build);
    toast(i==4?L"灯塔已点亮，门票翻倍":wstring(buildings[i].name)+L"已升级");
  }
  void ticket(){
    if(int n=eco.collect()){toast(L"门票收入　+"+str(n)+L" 金币",ink::gold);change(Tone::Coin);}
  }
  void recipe(int id){
    if(eco.craft(id)){
      change(Tone::Move);if(place==Place::Jetty)b.reset(eco,area);
      recipeA=recipeB=-1;toast(wstring(recipes[id].name)+L"已挂钩");
    }
  }
  int mixId()const{
    int x=min(recipeA,recipeB),y=max(recipeA,recipeB);
    for(int j=0;j<6;j++)if(x==recipes[j].a&&y==recipes[j].b)return j;return -1;
  }
  void ingredientClick(int i){
    if(recipeA<0||recipeB>=0){recipeA=i;recipeB=-1;}
    else recipeB=i;
  }
  void chooseArea(int j){
    if(eco.a.count<requirement[j])return;
    if((eco.a.bait==0||eco.a.bait==1)&&j!=eco.a.place){toast(L"热卖饵锁定钓场，可在配饵台拆回原料",ink::gold);return;}
    eco.a.place=j;area=0;change();go(Place::Jetty);
  }
  void modeNight(){
    if(!eco.a.unlocked){toast(L"同时展出 6 种鱼后，可开启夜间灯光",ink::gold);return;}
    eco.a.night=1-eco.a.night;change();
  }
  void compact(){
    if(!smallTank){
      beforeTank=place;
      go(Place::Gallery);smallTank=true;showRestore=2.65f;
      r.quality=0;
    }else{
      smallTank=false;go(beforeTank);r.quality=eco.a.quality;
    }
    busyResize=true;
  }
  void pump(){
    if(!jetty())return;
    if(competing){control(12);return;}
    if(b.pump())sound.play(Tone::Turn);
    else if(b.fighting())toast(L"抢收还需 "+fixed(b.cool)+L" 秒",ink::mist,.85f);
  }
  void observe(Phase old){
    if(b.phase==old)return;
    u.hits.clear();
    switch(b.phase){
      case Phase::Cast:sound.play(Tone::Cast);save();break;
      case Phase::Wait:sound.play(Tone::Splash);break;
      case Phase::Strike:sound.play(Tone::Bite);break;
      case Phase::Duel:sound.play(Tone::Splash);break;
      case Phase::Scoop:change(Tone::Catch);break;
      case Phase::Caught:break;
      case Phase::Lost:change(Tone::Miss);break;
      default:break;
    }
  }
  void press(bool mouse){
    if(!openView())return;
    if(competing){
      if(mouse)mouseHeld=true;else spaceHeld=true;
      control(10);return;
    }
    if(place==Place::Home){go(Place::Jetty);return;}
    if(place==Place::Gallery){world.aquarium.quiet=!world.aquarium.quiet;return;}
    if(b.phase==Phase::Caught||b.phase==Phase::Lost){nextCast();return;}
    auto before=b.phase;
    if(b.down(eco)){
      if(mouse)mouseHeld=true;else spaceHeld=true;
      observe(before);
    }else if(before==Phase::Aim)toast(L"鱼篓已满，请先出售或转移渔获",ink::gold);
  }
  void release(bool mouse){
    if(mouse)mouseHeld=false;else spaceHeld=false;
    if(!jetty()||mouseHeld||spaceHeld)return;
    if(competing){control(11);return;}
    auto before=b.phase;b.up(eco);observe(before);
  }
  void onKey(int key,bool down){
    if(key==VK_SHIFT){shiftHeld=down;return;}
    if(!down){
      if(key==VK_SPACE&&spaceHeld)release(false);
      if(key=='A'||key==VK_LEFT)moveLeft=false;
      if(key=='D'||key==VK_RIGHT)moveRight=false;
      return;
    }
    if(competing){
      if(key==VK_ESCAPE)control(3);
      if(key=='B'){minimize=true;return;}
      if(key=='M')audio();
      if(key=='P')toast(L"比赛计时中，无法暂停",ink::gold,1.4f);
      if(key==VK_SPACE)press(false);
      if(key=='A'||key==VK_LEFT)moveLeft=true;
      if(key=='D'||key==VK_RIGHT)moveRight=true;
      if(key=='S'||key==VK_DOWN)pump();
      if(key>='1'&&key<='3')aimAt(key-'1');
      if(key=='R')control(16);
      return;
    }
    if(key=='B'){if(!smallTank)pause(true);minimize=true;return;}
    if(smallTank){
      if(key==VK_F8||key==VK_ESCAPE||key==VK_F11)toggleTank=true;
      if(key=='N')modeNight();
      if(key=='R')world.aquarium.resetView();
      return;
    }
    if(key==VK_F8&&openView()&&place!=Place::Jetty){toggleTank=true;return;}
    if(key==VK_F11){toggleFull=true;return;}
    if(key==VK_ESCAPE){escape();return;}
    if(key=='P'){pause(!paused);return;}
    if(key=='M'){audio();return;}
    if(paused){if(key==VK_RETURN||key==VK_SPACE)pause(false);return;}
    if(panel!=Panel::None){
      if(key==VK_TAB||key=='I'){back();return;}
      int dir=(key==VK_RIGHT||key=='D')-(key==VK_LEFT||key=='A');
      if(list(panel)&&dir)turnPage(dir);
      if(panel==Panel::Atlas&&dir){journal=(journal+3+dir)%3;chosen=-1;}
      if(panel==Panel::Help&&dir)guide=(guide+3+dir)%3;
      if(key==VK_RETURN&&panel==Panel::Report)open(Panel::Shop);
      return;
    }
    if(key==VK_F1){open(Panel::Help);return;}
    if(key==VK_SPACE){press(false);return;}
    if(place==Place::Gallery){
      auto& school=world.aquarium;
      if(key=='H')school.quiet=!school.quiet;
      if(key=='R')school.resetView();
      if(key=='F'){if(!school.selected)school.cycle(1);if(school.selected)school.follow=!school.follow;}
      if(key=='A'||key==VK_LEFT)school.cycle(-1);if(key=='D'||key==VK_RIGHT)school.cycle(1);
      if(key=='N')modeNight();
      if(key=='I'||key==VK_TAB)open(Panel::Exhibits);
      return;
    }
    if(place==Place::Jetty){
      if(key=='A'||key==VK_LEFT)moveLeft=true;
      if(key=='D'||key==VK_RIGHT)moveRight=true;
      if(key=='S'||key==VK_DOWN)pump();
      if(b.live())return;
      if(key>='1'&&key<='3'&&b.phase==Phase::Aim)b.aim(area=key-'1');
      if(key=='R')nextCast();
      if(key=='L')open(Panel::Travel);
    }else{
      if(key=='R')world.orbit.reset();
      if(key=='F')go(Place::Jetty);
      if(key=='T')go(Place::Gallery);
      if(key=='D')open(Panel::Tasks);
      if(key=='S')open(Panel::Shop);
      if(key=='U')open(Panel::Expand);
    }
    if(key=='C')open(Panel::Baits);
    if(key=='I'||key==VK_TAB)open(Panel::Collection);
    if(key=='J')open(Panel::Atlas);
    if(key=='G')open(Panel::Gear);
  }
  void pointer(float x,float y){
    if(smallTank)showRestore=2.7f;
    float dx=x-u.mx,dy=y-u.my;
    u.mx=px=x;u.my=py=y;
    if(!openView())return;
    if(place==Place::Jetty&&(b.phase==Phase::Charge||b.phase==Phase::Duel)){
      if((mouseHeld||b.fighting())&&fabsf(x-startX)>17){
        mouseSteer=true;
        if(b.phase==Phase::Charge){
          if(competing)control(15,dx*.00105f);
          else b.heading=clamp(b.heading+dx*.00105f,-.5f,.5f);
        }
      }
    }
    if(!touching)return;
    if(!dragging&&dist2(x-startX,y-startY)>5){
      dragging=true;surfaceClick={};dx=x-startX;dy=y-startY;
    }
    if(dragging&&place==Place::Home){
      if(orbitDrag)world.orbit.orbit(dx,dy);
      else world.orbit.drag(dx,dy,u.h);
    }
    if(dragging&&place==Place::Gallery&&!orbitDrag)world.aquarium.drag(dx,dy,u.h);
    if(dragging&&place==Place::Gallery&&orbitDrag){
      auto& fish=world.aquarium;
      fish.bearing=clamp(fish.bearing-dx*.0022f,-.46f,.46f);
      fish.tilt=clamp(fish.tilt+dy*.00125f,-.18f,.26f);
    }
  }
  void click(bool down,bool secondary=false){
    if(secondary){if(down){if(competing&&!b.fighting())return;if(smallTank)toggleTank=true;else if(jetty()&&b.fighting())pump();else escape();}return;}
    if(down){
      startX=px;startY=py;dragging=false;orbitDrag=shiftHeld;surfaceClick={};
      int index=u.find(px,py);
      if(index>=0){
        auto item=u.hits[index];
        if(item.active&&item.go){
          if(item.body&&openView()&&place==Place::Home){
            touching=true;surfaceClick=item.go;return;
          }
          if(!item.press&&!item.body)sound.play(Tone::Tap);
          item.go();
        }return;
      }
      if(!openView())return;
      if(place==Place::Jetty){
        if(b.phase!=Phase::Caught&&b.phase!=Phase::Lost)press(true);
        return;
      }
      touching=true;
    }else{
      if(mouseHeld)release(true);
      if(touching&&!dragging&&openView()&&place==Place::Home&&surfaceClick){
        auto action=std::move(surfaceClick);touching=false;action();return;
      }
      if(touching&&!dragging&&gallery()){
        auto& group=world.aquarium;int uid=group.pick(world.s.cam,px,py,u.w,u.h);
        if(uid){if(group.selected==uid)group.follow=!group.follow;else group.focusOn(uid);sound.play(Tone::Move);}
        else{group.scatter(world.s.cam,px,py,u.w,u.h);sound.play(Tone::Tick);}
      }
      touching=dragging=false;
    }
  }
  void wheel(int ticks){
    if(paused||!ticks)return;
    if(competing){if(b.phase==Phase::Aim)aimAt(clamp(b.school-ticks,0,2));return;}
    if(list(panel)){turnPage(-ticks);return;}
    if(panel==Panel::Atlas){journal=(journal+3-clamp(ticks,-1,1))%3;chosen=-1;return;}
    if(!openView())return;
    if(place==Place::Home)world.orbit.zoom(float(ticks));
    if(place==Place::Jetty&&b.phase==Phase::Aim)b.aim(area=clamp(b.school-ticks,0,2));
    if(place==Place::Gallery){auto& q=world.aquarium;q.zoom=clamp(q.zoom+ticks*.067f,-.19f,.38f);}
  }
  void advanceTime(float dt){
    if(busyResize){busyResize=false;r.resize(r.width,r.height);u.resize();}
    sec+=dt;
    if(sec>1){sec=0;if(eco.tick())save();}
    if(!testing)sound.mix(eco.a.audio&&!paused&&!smallTank,place==Place::Gallery,jetty()&&b.fighting()&&b.pressed,jetty()&&b.running());
    showRestore=max(0.f,showRestore-dt);
    simTime+=dt;noticeTime=max(0.f,noticeTime-dt);
    if(paused)return;
    pageFade=max(0.f,pageFade-dt);
    if(openView())world.advance(place,dt);
    if(jetty()){
      auto old=b.phase;
      int dir=int(moveRight)-int(moveLeft);
      if(mouseSteer&&dir==0&&b.fighting()&&fabsf(px-startX)>29)dir=px<startX?-1:1;
      if(competing){
        playback.advance(b,dt);
        if(dir!=lastSteer){control(14,dir);lastSteer=dir;}
        return;
      }
      bool running=b.running();
      float twitch=b.nibble();
      b.update(eco,dt,dir);observe(old);
      if(twitch<=.1f&&b.nibble()>.1f)sound.play(Tone::Tick);
      if(!running&&b.running())sound.play(Tone::Splash);
    }
  }
  void draw(){
    if(!openView()&&r.staticPicture&&place==world.lastPlace&&r.haveShadow)r.recall();
    else{
      if(competing)world.prepare(place,league,playback.pose(b),float(r.width)/r.height);
      else world.prepare(place,eco,b,float(r.width)/r.height);
      r.paint(world.s);r.staticPicture=false;
      if(!openView())r.remember();
    }
    u.begin(simTime);
    u.interactive=panel==Panel::None&&!paused;
    if(openView()){
      if(place==Place::Home)homeUI();else if(place==Place::Jetty)anglerUI();else tankUI();
    }
    if(pageFade>0)u.rect({0,0,u.w,u.h},ink::navy,.33f*pageFade/.257f);
    if(panel!=Panel::None&&!paused){u.interactive=true;panels();}
    if(paused){u.interactive=true;pauseUI();}
    if(noticeTime>0&&!notice.empty()){
      float size=min(u.w-54,u.measure(notice,18)+52.f);
      Rect box=mid(u.w*.5f,panel==Panel::None&&!paused?114.f:49.f,size,48);
      u.card(box,0x081c2a,.976f,17,.18f,true);
      u.center(box,notice,18,noticeColor,600);
    }
    if(saves.pending)u.shadowText({28,u.h-31,338,28},L"存档写入失败",15,ink::red,600);
    u.end();
  }
  void homeUI();void anglerUI();void tankUI();void panels();void pauseUI();
  void utilities(bool cash=true,bool audioOn=true);
  void title(const wstring&,I glyph,float length,Tap go);
  void hint(float x,float y,const wstring& key,const wstring& label,float width);
  void listUI(Rect q,int z);void helpUI(Rect q);void inventory(Rect q,int z);
  void baitsUI(Rect q);void expansionUI(Rect q,bool gear);void atlasUI(Rect q);void ordersUI(Rect q);
  void spotsUI(Rect q);void summaryUI(Rect q);void sellingUI(Rect q);void catchUI();void duelUI();
  void guideLine(Rect q,I glyph,const wstring& title,const wstring& copy,u32 c=ink::mint);
};
} // namespace tide

