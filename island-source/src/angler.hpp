#pragma once
#include "economy.hpp"
namespace tide {
enum class Phase {Aim,Charge,Cast,Wait,Strike,Duel,Scoop,Caught,Lost};
enum class Loss {None,TooSoon,Late,Tight,Loose,Abort};
constexpr const wchar_t* failure[]={
 L"",L"鱼只是在试探，等浮漂完全没入水中再提竿。",L"咬钩后要尽快提竿，可在暂停里开启舒缓模式。",
 L"张力过大。鱼冲刺时松开收线，朝反方向压竿。",L"线松太久，鱼脱钩了。按住收线，让张力回到绿色区间。",L"已收回鱼竿。"
};
constexpr const wchar_t* currentFailure[]={
 L"",L"浮漂还没沉稳，等它完全没入水面再提竿。",L"错过了提竿时机。浮漂沉下去时马上提竿。",
 L"水流把线绷断了。暗流涌起时松开收线，朝反方向压竿。",L"线松太久，钩上的东西滑脱了。让张力留在绿色区间。",L"已收回鱼竿。"
};
constexpr const wchar_t* shoals[]={L"近滩",L"礁边",L"深水"};
constexpr const wchar_t* habit[]={L"缓游",L"摆尾",L"急冲",L"跃水",L"潜游",L"迂回"};
constexpr const wchar_t* relicNames[]={L"",L"封蜡漂流瓶",L"月光珠贝",L"沉船宝箱"};
constexpr const wchar_t* relicNotes[]={
 L"潮水退去时，旧灯塔下还有一盏灯。",L"给捡到它的人，愿归航总有顺风。",
 L"星眠湾的月亮，原来一直藏在贝壳里。",L"天亮前，白帆会经过落霞礁。"
};
struct Angler {
  Phase phase=Phase::Aim;
  Loss loss=Loss::None;
  Rand rng{};
  int site=0,bait=-1,school=0,kind=0,id=0,grams=0,caught=0,sign=1,lastMass=0;
  float t=0,elapsed=0,heading=0,wind=0,charge=0,accuracy=0,castMeters=0,trueYaw=0,flyTime=0;
  float drawTime=0;
  static constexpr float launch=.182f;
  float delay=0,biteWindow=0,hookTime=0,strain=.39f,over=0,slack=0,left=0,fight=0;
  float stage=0,attack=0,interval=0,fishYaw=0,difficulty=0,burst=0,side=0,spool=0,yank=0;
  float cool=0,impact=0,goodTime=0,duelTime=0,maxStretch=0,lastRipple=100;
  int pulses=0,counters=0,flicks=0,dives=0;
  bool pressed=false,shiny=false,perfect=false,record=false,newCatch=false,opposing=false;
  V ripple;
  int relic=0,fortune=0;
  bool competitive=false;
  int coinFind()const{return (relic==1?14:relic==2?32:66)+fortune%(relic==1?12:relic==2?22:40)+(perfect?10:0);}
  int findBonus()const{return (relic==1?48:relic==2?88:154)+fortune%(relic==1?26:relic==2?41:67);}
  static constexpr V start{0,0,-26};
  float distance(int i)const{return i==0?7.4f:i==1?14.8f:23.3f;}
  float bearing(int i)const{return i==0?-.251f:i==1?.30f:-.022f;}
  static constexpr float lo=3.9f,hi=27.f;
  float recommended()const{return (distance(school)-lo)/(hi-lo);}
  float strength()const{return mix(lo,hi,charge);}
  int depth()const{return castMeters<11.1f?0:castMeters<19.05f?1:2;}
  float radius(int i)const{return i==0?2.1f:i==1?2.42f:2.8f;}
  static V at(float angle,float metres){return start-V{sinf(angle),0,cosf(angle)}*metres;}
  V spot(int i)const{return at(bearing(i),distance(i));}
  float drift(float m)const{return wind*(.009f+.043f*sqr(m/hi));}
  V prediction()const{return at(heading+drift(strength()),strength());}
  float quality(float angle,float m,int i)const{return sat(1-dist(at(angle,m),spot(i))/(1.45f*radius(i)));}
  V bob()const{
    if(phase==Phase::Duel||phase==Phase::Scoop)return at(fishYaw,1.1f+max(0.f,left));
    return at(trueYaw,castMeters);
  }
  void splash(){ripple=bob();lastRipple=0;}
  void reset(const Economy& eco,int area=0,u32 personal=0){
    *this=Angler{};auto& a=eco.a;
    site=a.place;bait=a.bait;
    rng=Rand(hash32(a.seed+(a.casts+1)*9311u+a.day*97u+a.place));
    wind=rng(-1,1)*(site==0?.5f:site==1?1.1f:1.52f);
    // Shared weather, private catch streams. Re-aiming the same cast cannot
    // reroll the catch; only committing the cast increments the counter.
    competitive=personal!=0;
    if(competitive)rng=Rand(hash32(personal^rng.state));
    aim(area);
  }
  void aim(int i){
    if(phase!=Phase::Aim)return;
    school=clamp(i,0,2);heading=bearing(school);
  }
  bool live()const{return phase>=Phase::Charge&&phase<=Phase::Scoop;}
  bool fighting()const{return phase==Phase::Duel;}
  bool anticipates()const{return fighting()&&stage>interval-.57f&&stage<=interval;}
  bool running()const{return fighting()&&stage>interval&&stage<=interval+attack;}
  bool tired()const{return fighting()&&stage>interval+attack;}
  float jump()const{return !relic&&running()&&((kind==3||id%8==7)||dives%2==0)?sinf(pi*sat((stage-interval)/attack)):0;}
  float nibble()const{
    if(phase!=Phase::Wait)return 0;
    for(int i=0;i<pulses;i++){
      float q=t-delay*(.49f+.5f*i)/pulses;
      if(q>=0&&q<.33f)return sinf(q*pi/.33f);
    }
    return 0;
  }
  void pick(const Economy& eco){
    auto& a=eco.a;
    float rareBonus=.016f*min(a.dry[site],12)+.019f*a.gear[7];
    const int area=depth();
    float chance=.011f+.013f*area+rareBonus*.2f+.041f*accuracy*area;
    int target=site*8;
    if(bait<2&&bait>=0)id=bait?a.next:a.hot;
    else if(bait==4)id=target+(rng()<.20f+.12f*accuracy?7:5+rng.index(2));
    else{
      float weights[8]{},total=0;
      for(int i=0;i<8;i++){
        constexpr int habitat[8]={0,1,2,0,1,1,2,2};
        float base=i<3?.82f:i==3?.37f:i==4?.31f:i==7?chance*3.5f:.066f+area*.076f+rareBonus*1.8f;
        if(habitat[i]==area)base*=1.21f+.47f*accuracy;
        if(i>=3)base*=.64f+accuracy*.94f;
        if(i>=5&&a.dry[site]>=9)base*=5;
        if(bait==3&&a.seen[target+i])base=0;
        total+=(weights[i]=base);
      }
      float v=rng()*total;id=target+rng.index(8);
      for(int i=0;i<8;i++)if((v-=weights[i])<0){id=target+i;break;}
    }
    auto& f=species[id];float size=sat(.54f*rng()+.33f*rng()+.16f*accuracy+.043f*area);
    grams=integer(mix(float(f.low),float(f.high),size));
    difficulty=.12f*site+.214f*rarity(id)+.106f*area+.12f*size;
    shiny=bait==5||rng()<(.011f+.021f*accuracy+.002f*min(10,a.streak));
    constexpr int behavior[8]={0,1,4,5,1,4,2,3};
    kind=behavior[id%8];if(id==22||id==7)kind=2;
    if(id==23)kind=4;
    pulses=1+rng.index(2)+(site>0&&rng()<.46f);
    delay=1.74f+.38f*pulses+rng(0,1.04f)-.24f*accuracy;
    biteWindow=max(1.08f,2.28f-.87f*difficulty)+.19f*a.gear[7]+(a.count==0?.64f:0);
    // Keep special bait, rare fish, shiny catches and the first solo fish safe.
    // A longer cast gets more chances per cast, not more chances per second.
    if(bait<0&&!shiny&&rarity(id)<2&&(competitive||a.count>0)){
      Rand roll(hash32(rng.state^0x82c711abu));
      if(roll()<.124f+.062f*area+.041f*accuracy){
        float v=roll();
        relic=v<.55f?1:v<.86f?2:3;
        fortune=roll.index(10000);
        id=0;grams=0;kind=4;
        difficulty=.10f*site+.075f*area+.089f*relic;
        delay*=.9f;
      }
    }
  }
  void nextRun(){
    stage=0;dives++;
    sign=dives==1?rng.sign():rng()<((kind==5||kind==1)?.91f:.63f)?-sign:sign;
    interval=rng(1.04f,1.88f)+(kind==0?.52f:0)-.38f*difficulty;
    attack=rng(.91f,1.38f)+(kind==2?.26f:0)+.23f*difficulty;
    if(relic){
      // Cross-currents tug a submerged object in alternating directions.
      if(dives>1)sign=dives%2?1:-1;
      interval+=.13f;attack*=.87f;
    }
    if(id==7&&dives%2==0){sign=-sign;interval=.72f;attack*=.78f;}
    if(id==15){interval+=.17f;attack*=.82f;}
    if(id==23){interval+=.401f;attack*=1.14f;}
  }
  void miss(Economy& eco,Loss how){
    phase=Phase::Lost;loss=how;t=0;pressed=false;eco.a.streak=0;
  }
  void cancel(Economy& eco){
    if(phase>=Phase::Cast&&phase<=Phase::Duel)miss(eco,Loss::Abort);
    else if(phase==Phase::Charge){phase=Phase::Aim;t=0;pressed=false;}
  }
  bool down(Economy& eco){
    auto& a=eco.a;
    if(phase==Phase::Aim){
      if(eco.count(Basket)+(a.bait==2?2:1)>eco.cap(Basket))return false;
      t=0;phase=Phase::Charge;charge=0;pressed=true;return true;
    }
    if(phase==Phase::Wait&&t>.14f){miss(eco,Loss::TooSoon);return true;}
    if(phase==Phase::Strike){
      hookTime=t;phase=Phase::Duel;pressed=true;t=0;a.hits++;left=castMeters-1.1f;fight=left;
      fishYaw=trueYaw;strain=.39f;yank=1;nextRun();splash();return true;
    }
    if(fighting()){pressed=true;return true;}
    return false;
  }
  void up(Economy& eco){
    pressed=false;
    if(phase==Phase::Charge){
      drawTime=t;phase=Phase::Cast;t=0;castMeters=strength();trueYaw=heading+drift(castMeters);
      accuracy=quality(trueYaw,castMeters,school);
      flyTime=launch+.473f+castMeters*.0215f;
      eco.a.casts++;pick(eco);
    }
  }
  bool pump(){
    if(!fighting()||cool>0)return false;
    cool=3.7f;impact=.44f;flicks++;yank=.83f;
    bool timing=tired()||(strain>=.2f&&strain<=.54f&&!running());
    strain+=timing?.178f:.338f;
    left=max(0.f,left-(timing?1.95f:.74f));splash();return true;
  }
  void step(Economy& eco,float dt,int steering){
    auto& a=eco.a;
    if(a.slow&&(phase==Phase::Duel||phase==Phase::Charge))dt*=.68f;
    elapsed+=dt;t+=dt;lastRipple+=dt;
    yank=max(0.f,yank-2.45f*dt);impact=max(0.f,impact-dt);cool=max(0.f,cool-dt);
    if(phase==Phase::Aim||phase==Phase::Charge){
      if(steering)heading=clamp(heading+steering*.29f*dt,-.5f,.5f);
      if(phase==Phase::Charge){
        float u=fmodf(t/(1.65f-.12f*site),2.f);
        charge=u>1?2-u:u;
      }
    }else if(phase==Phase::Cast&&t>=flyTime){
      phase=Phase::Wait;t=0;splash();
    }else if(phase==Phase::Wait&&t>=delay){
      phase=Phase::Strike;t=0;splash();
    }else if(phase==Phase::Strike&&t>=biteWindow&&!a.slow)miss(eco,Loss::Late);
    else if(phase==Phase::Duel){
      duelTime+=dt;stage+=dt;
      if(stage>interval+attack+.82f)nextRun();
      bool rolling=running(),rest=tired();
      if(rolling&&stage-interval<=dt)splash();
      if(rest&&stage-interval-attack<=dt)splash();
      lastMass=grams;
      float f=rolling?sinf(pi*sat((stage-interval)/attack)):0;
      burst=approach(burst,rolling?.52f+.48f*f:0,10,dt);
      side=approach(side,float(steering),9,dt);
      opposing=steering*sign<0;
      float fatigue=smooth(16,40,duelTime);
      float force=burst*(.243f+.187f*difficulty+(kind==4?.052f:0))*(1-.38f*fatigue);
      if(id==15)force*=1+.41f*sinf(tau*(stage-interval)/attack);
      if(id==23&&dives%2)force*=1.061f;
      float eased=opposing?.47f:steering?1.24f:1.f;
      if(rolling&&opposing&&stage-interval<.2f&&stage-interval+dt>=.2f)counters++;
      float pulse=sinf(duelTime*(kind==1?5.6f:2.86f))*(kind==1?.069f:.035f);
      float pull=pressed?.279f+.097f*difficulty-a.gear[5]*.026f:-.339f-.042f*difficulty;
      strain=clamp(strain+(pull+force*eased+pulse-(rest?.079f:0))*dt,0.f,1.24f);
      over=strain>=1?over+dt:max(0.f,over-2*dt);slack=strain<=.069f?slack+dt:max(0.f,slack-2*dt);
      maxStretch=max(maxStretch,strain);
      if(over>.26f){miss(eco,Loss::Tight);return;}
      if(slack>1.19f){miss(eco,Loss::Loose);return;}
      bool ideal=strain>=.245f&&strain<=.77f;
      if(ideal)goodTime+=dt;
      float baseSpeed=2.42f+.31f*a.gear[6]-.29f*difficulty+.77f*fatigue;
      float speed=baseSpeed*(ideal?1:.56f)*(rest?1.42f:1.f)*(1-(opposing?.08f:.5f)*burst);
      if(pressed)spool+=dt*speed;else spool-=dt*burst*.51f;
      float lost=burst*(.45f+.57f*difficulty)*eased*(1-.52f*fatigue)+(strain<=.09f?.5f:0);
      left=clamp(left+(lost-(pressed?speed:0))*dt,0.f,fight+4.f);
      float wish=burst*sign*(.34f+.071f*difficulty)*eased+sinf(duelTime*2.54f)*.058f;
      fishYaw=approach(fishYaw,trueYaw*sat(left/fight)*.61f+wish,2.6f,dt);
      if(left<=0&&strain<1){
        newCatch=!a.seen[id];record=a.best[id]>0&&a.best[id]<grams;
        perfect=accuracy>=.72f&&hookTime<=.66f&&goodTime>=duelTime*.74f&&maxStretch<.92f
          &&(rarity(id)<2||counters>0||flicks>0);
        if(relic){
          // A find is never passed to the fish inventory or quest counters.
          newCatch=record=false;
          if(!competitive){
            a.cash+=coinFind();a.boatDue=0;
            if(relic==1)a.stock[fortune%2]+=2;
            else a.stock[2]+=relic-1;
          }
        }else caught=eco.land(id,grams,perfect,shiny);
        phase=Phase::Scoop;t=0;pressed=false;splash();
      }
    }else if(phase==Phase::Scoop&&t>=.7f){phase=Phase::Caught;t=0;}
  }
  void update(Economy& eco,float dt,int steering=0){
    while(dt>1.e-7f){float h=min(dt,1.f/120.f);step(eco,h,steering);dt-=h;}
  }
};
} // namespace tide
