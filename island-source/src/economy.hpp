#pragma once
#include "math.hpp"
#include <ctime>
namespace tide {
constexpr int Species=24;
enum class Form:int {Oval,Runner,Puffer,Clown,Tang,Grouper,Snapper,Jack,Reef,Angel,Mahi,Tuna,Bill};
struct SpeciesInfo {
  const wchar_t* name;
  Form form;
  int low,high;
  float tall,girth;
  u32 back,side,belly,fin;
  const wchar_t* note;
};
inline const SpeciesInfo species[Species]={
 {L"银鲳",Form::Oval,160,880,.46f,.12f,0x495866,0xb4c3cc,0xf5f4ee,0x636d6d,L"侧扁如银盘，转身时鳞光像掠过水面的一道闪电。"},
 {L"竹荚鱼",Form::Runner,130,670,.214f,.139f,0x234550,0x8caeab,0xf1efe8,0xbea444,L"尾柄纤细，体侧有一行清晰的棱鳞。"},
 {L"星斑河豚",Form::Puffer,240,1760,.374f,.345f,0x59452d,0xb7a169,0xffefd1,0xa77935,L"圆钝的吻配着高高的眼睛，斑点沿着背部散开。"},
 {L"公子小丑鱼",Form::Clown,34,138,.381f,.174f,0xd9400a,0xff7317,0xf3a746,0xe7620a,L"白色横带镶着黑边，常在珊瑚礁附近小范围巡游。"},
 {L"蓝倒吊",Form::Tang,187,645,.449f,.125f,0x123b8b,0x1f6edd,0x739ed1,0xfbd634,L"亮蓝的体侧有一笔黑纹，黄色的尾鳍十分醒目。"},
 {L"赤点石斑鱼",Form::Grouper,740,3980,.293f,.19f,0x634b32,0xb78f61,0xe1c69b,0x9f6235,L"斑驳的体色让它在礁石旁几乎能隐去轮廓。"},
 {L"红友鱼",Form::Snapper,870,5300,.346f,.17f,0x7c362b,0xd96546,0xefb18a,0x9f352a,L"肩背高起，尾鳍外缘带着一层深红色。"},
 {L"黄金鲹",Form::Jack,2350,11100,.37f,.17f,0x836417,0xf3b936,0xffeca8,0xf3b400,L"宽阔的金色身体上横着暗色条带，爆发力惊人。"},
 {L"真鲷",Form::Snapper,510,3300,.395f,.17f,0x9a4738,0xe78b78,0xffecce,0xc65d43,L"粉红的鳞片中夹杂着细碎的蓝色亮点。"},
 {L"金线鱼",Form::Runner,180,710,.266f,.137f,0xa04b38,0xe7887b,0xf9e3c3,0xe5b943,L"几条细细的金线从眼后一直延伸至尾柄。"},
 {L"黄尾鲹",Form::Jack,590,2860,.284f,.142f,0x42616c,0xadbdb7,0xfdf1c9,0xe7ae17,L"明亮的黄色尾鳍在急转时像一面小旗。"},
 {L"五带雀鲷",Form::Reef,54,228,.411f,.143f,0x656936,0xd4d493,0xf5efdc,0x9a9d6c,L"五道暗带在礁区的明暗交界处格外显眼。"},
 {L"蓝线笛鲷",Form::Snapper,230,1180,.31f,.151f,0xc07b16,0xf0bb2f,0xfbf1bf,0xd69919,L"蓝线顺着金黄鱼身铺开，游动时像几束平行的光。"},
 {L"东星斑",Form::Grouper,1280,5700,.29f,.193f,0x912c1c,0xe14a2b,0xf29265,0xc13d1e,L"星点散布在朱红的皮肤上，鳃盖边缘有暗影。"},
 {L"皇帝神仙鱼",Form::Angel,270,1610,.482f,.14f,0x123373,0x124b93,0x3382b5,0xfcce30,L"细密的蓝黄纹路和眼部深色面罩构成独特的花纹。"},
 {L"鲯鳅",Form::Mahi,4720,20300,.263f,.113f,0x0a746b,0xc5ca22,0xffec85,0x038586,L"从额头延伸到尾端的背鳍像一张长帆，擅长跃出海面。"},
 {L"沙丁鱼",Form::Runner,76,345,.186f,.115f,0x214557,0x819ba7,0xe8eae7,0x747e83,L"鳞片有镜面般的银光，掠过时仿佛一弯新月。"},
 {L"花腹鲭",Form::Runner,350,1530,.244f,.16f,0x134556,0x4b8987,0xe1e6dd,0x567d7d,L"青绿脊背上交织着波浪形的深色条纹。"},
 {L"黑鲷",Form::Snapper,430,2440,.356f,.179f,0x282c30,0x62615c,0xbfc5cb,0x292925,L"近乎炭黑的硬棘和银灰色腹部形成鲜明对照。"},
 {L"大眼鲷",Form::Snapper,360,1420,.369f,.175f,0x9d2616,0xe95437,0xfcac87,0xb62b1c,L"夜色里最先被看见的，常常是它又大又亮的眼睛。"},
 {L"月光蝶鱼",Form::Angel,86,335,.475f,.129f,0xb08524,0xefd762,0xffebc7,0xf5c51b,L"细小的嘴、狭长的吻和穿过眼睛的深色条带。"},
 {L"青衣鱼",Form::Grouper,1450,7830,.302f,.183f,0x1c5453,0x289288,0x97c494,0x12665f,L"厚唇和蓝绿色的鳞片，在低光照下仍然很容易辨认。"},
 {L"黄鳍金枪鱼",Form::Tuna,6360,32100,.26f,.213f,0x122846,0x416089,0xecf2e7,0xedbf21,L"流线型的躯干与镰刀状尾鳍让它能长距离疾驰。"},
 {L"蓝枪鱼",Form::Bill,19100,76500,.223f,.17f,0x0e1e35,0x235785,0xcde0df,0x1f3551,L"长吻像一道划开水面的蓝光，夜湾里最强的对手。"}
};
constexpr int rarity(int id){return id%8<3?0:id%8<5?1:id%8<7?2:3;}
constexpr const wchar_t* rarityName[]={L"常见",L"少见",L"稀有",L"传说"};
constexpr const wchar_t* places[]={L"晴风码头",L"落霞礁",L"星眠湾"};
constexpr int requirement[]={0,4,12};
constexpr const wchar_t* ingredient[]={L"海藻",L"鲜虾",L"星砂"};
constexpr const wchar_t* zoneName[]={L"鱼篓",L"鱼塘",L"鱼铺",L"水族馆"};
constexpr const wchar_t* maturity[]={L"幼鱼",L"成长鱼",L"成鱼"};
constexpr const wchar_t* jobName[]={L"今日开张",L"一竿入魂",L"海洋调查"};
constexpr const wchar_t* jobDetail[]={L"钓获 3 尾鱼",L"完美收竿 2 次",L"钓获 6 种不同的鱼"};
constexpr int goal[]={3,2,6},reward[]={36,60,90};
enum Zone{Basket=0,PondZone=1,Shelf=2,Tank=3};
struct Recipe {int a,b;const wchar_t* name;const wchar_t* effect;};
constexpr Recipe recipes[]={
 {0,0,L"海苔团子",L"吸引今日热卖鱼"}, {0,1,L"鲜虾卷",L"吸引明日热卖鱼"},
 {1,1,L"双生虾丸",L"额外送一尾同种鱼"}, {0,2,L"寻踪藻球",L"优先吸引本钓点未记录的鱼"},
 {1,2,L"星光虾饵",L"锁定稀有或传说鱼"}, {2,2,L"流星糖",L"渔获必定闪光，身价翻倍"}
};
struct Station {const wchar_t* name;const wchar_t* detail;int cost[3],slots[4];};
constexpr Station buildings[]={
 {L"育苗鱼塘",L"增加养殖位，同种成鱼可以繁育",{65,175,0},{4,6,8}},
 {L"海风鱼铺",L"增加摊位，满摊额外加价 10%",{85,205,0},{2,3,4}},
 {L"配饵风车",L"增加每晚的海藻和鲜虾补给",{78,185,0},{1,2,3}},
 {L"珊瑚水族馆",L"扩大馆藏，展出更多种类",{95,215,0},{6,10,16}},
 {L"重启灯塔",L"每晚获得星砂，门票收入翻倍",{475,0,0},{0,1}},
 {L"碳纤维竿",L"增强缓冲，降低收线时的张力增幅",{68,155,285},{0,1,2,3}},
 {L"纺车轮",L"提高每秒收线距离，加快遛鱼",{72,165,315},{0,1,2,3}},
 {L"灵敏浮漂",L"延长咬钩窗口，增加稀有鱼概率",{64,155,289},{0,1,2,3}}
};
struct Fish {
  int uid=0,id=0,grams=0,age=0,zone=0,shine=0,perfect=0;
  int value()const{
    const auto& f=species[id];
    constexpr int base[]={13,22,44,85};
    float size=1+.46f*(grams-f.low)/(f.high-f.low);
    return integer((base[rarity(id)]+id/8*4)*size*(perfect?1.5f:1)*(shine?2:1)*(1+.35f*age));
  }
};
struct Data {
  int cash=85,day=1,place=0,hot=2,next=0,gear[8]{},stock[3]{3,3,1},bait=-1;
  int count=0,perfect=0,streak=0,record=0,serial=1,seen[24]{},best[24]{},dry[3]{},allShine=0;
  int ticketBalance=0,totalTickets=0,turnover=0,largest=0,boosted=0,spark=0,bid=-1;
  int today=0,jobs[3]{},daily[24]{},claimed[3]{};
  int audio=0,slow=0,night=0,unlocked=0,quality=1;
  int trophies[3]{},casts=0,hits=0;
  u32 seed=4711;
  i64 lastTicket=0,boatDue=0;
};
static_assert(std::is_trivially_copyable_v<Data>);
inline i64 timestamp(){return i64(wall_clock());}
inline int calendar(i64 t=timestamp()){return civil_day(double(t));}
struct Report {int day=0,price=0,sold=0,tickets=0,young=0,rare=0,grew=0,food=0,dust=0;};
constexpr const wchar_t* visitors[]={L"街坊团购",L"海岸餐厅",L"远洋收藏家"};
struct Economy {
  Data a;vector<Fish> fish;Report receipt;
  void start(u32 seed){
    a=Data{};a.seed=seed;a.lastTicket=timestamp();a.today=calendar();fish.clear();
    add(0,PondZone,1);add(0,PondZone,1);add(2,Shelf);add(1,Basket);
    add(3,Tank,2);add(4,Tank,1);add(0,Tank);add(1,Tank,1);
  }
  Fish& add(int id,int where=Basket,int age=0,int mass=0,bool shine=false,bool perfect=false){
    const auto& spec=species[id];
    if(!mass)mass=(spec.low+spec.high)/2;
    fish.push_back({a.serial++,id,mass,age,where,int(shine),int(perfect)});return fish.back();
  }
  Fish* get(int uid){for(auto& f:fish)if(f.uid==uid)return &f;return nullptr;}
  const Fish* get(int uid)const{for(auto& f:fish)if(f.uid==uid)return &f;return nullptr;}
  int count(int where)const{int n=0;for(auto& f:fish)n+=f.zone==where;return n;}
  int slots(int i)const{return buildings[i].slots[a.gear[i]];}
  int cap(int z)const{return z==Basket?10000:slots(z==Tank?3:z-1);}
  int upgrades()const{int n=0;for(int i=0;i<4;i++)n+=a.gear[i];return n;}
  int types(int where)const{
    bool seen[24]{};int n=0;
    for(auto& f:fish)if(f.zone==where&&!seen[f.id]){seen[f.id]=true;n++;}
    return n;
  }
  int discovered()const{int n=0;for(int c:a.seen)n+=c>0;return n;}
  int rate()const{
    int n=types(Tank);
    for(auto& f:fish)if(f.zone==Tank)n+=2*f.shine+(rarity(f.id)>=2);
    return n*(1+a.gear[4]);
  }
  bool checkDay(int day=calendar()){
    if(a.today==day)return false;
    a.today=day;for(auto& t:a.jobs)t=0;for(auto& t:a.daily)t=0;for(auto& t:a.claimed)t=0;return true;
  }
  bool tick(i64 now=timestamp()){
    bool changed=checkDay(calendar(now));
    if(now<a.lastTicket){a.lastTicket=now;return true;}
    int ticks=int((now-a.lastTicket)/300);
    if(ticks<=0)return changed;
    a.ticketBalance+=min(ticks,24)*rate();a.lastTicket+=ticks*300ll;
    return true;
  }
  int collect(){int n=a.ticketBalance;a.cash+=n;a.totalTickets+=n;a.ticketBalance=0;return n;}
  bool ready(int j)const{return j>=0&&j<3&&!a.claimed[j]&&a.jobs[j]>=goal[j];}
  bool claim(int i){checkDay();if(!ready(i))return false;a.claimed[i]=1;a.cash+=reward[i];return true;}
  bool purchase(int i){
    if(i<0||i>=8||a.gear[i]>=3||(i==4&&upgrades()<4)||(i==1&&a.bid>=0))return false;
    int cost=buildings[i].cost[a.gear[i]];
    if(cost<=0||cost>a.cash)return false;
    a.cash-=cost;a.gear[i]++;return true;
  }
  bool move(int uid,int where){
    auto* f=get(uid);
    if(!f||where<0||where>Tank||f->zone==where||count(where)>=cap(where))return false;
    if(a.bid>=0&&(f->zone==Shelf||where==Shelf))return false;
    f->zone=where;
    if(where==Tank&&types(Tank)>=6)a.unlocked=1;
    return true;
  }
  int sell(int uid){
    auto* f=get(uid);if(!f||f->zone!=Basket)return 0;
    int n=f->value();a.cash+=n;std::erase_if(fish,[=](const Fish& item){return item.uid==uid;});return n;
  }
  bool feed(){
    if(!a.stock[0]||a.boosted||!std::any_of(fish.begin(),fish.end(),[](auto& f){return f.zone==PondZone&&f.age<2;}))return false;
    for(auto& f:fish)if(f.zone==PondZone)f.age=min(2,f.age+1);
    a.stock[0]--;a.boosted=1;return true;
  }
  int pairs()const{
    int group[24]{},n=0;for(auto& f:fish)if(f.zone==PondZone&&f.age>=1)n+=(++group[f.id]%2==0);return n;
  }
  bool glow(){if(a.spark||a.stock[2]<1||!pairs())return false;a.stock[2]--;a.spark=1;return true;}
  bool canCraft(int i)const{
    if(i<0||i>=6||a.bait>=0)return false;
    auto r=recipes[i];return a.stock[r.a]>int(r.a==r.b)&&a.stock[r.b]>0;
  }
  bool craft(int i){
    if(!canCraft(i))return false;
    auto r=recipes[i];a.stock[r.a]--;a.stock[r.b]--;a.bait=i;
    if(i<=1)a.place=(i==0?a.hot:a.next)/8;
    return true;
  }
  bool disassemble(){
    if(a.bait<0)return false;
    auto r=recipes[a.bait];a.stock[r.a]++;a.stock[r.b]++;a.bait=-1;return true;
  }
  int price(const Fish& f)const{return integer(f.value()*(a.hot==f.id?2.25f:1.25f));}
  int priceTag()const{
    int n=0,items=count(Shelf);
    for(auto& f:fish)if(f.zone==Shelf)n+=price(f);
    return integer(n*(1+(items==cap(Shelf)?.1f:0)+(items>1&&types(Shelf)==1?.15f:0)));
  }
  bool refill(){
    if(a.bid>=0)return false;
    int n=0;
    while(count(Shelf)<cap(Shelf)){
      Fish* best=nullptr;
      for(auto& f:fish)if(f.zone==Basket&&(!best||price(f)>price(*best)))best=&f;
      if(!best)break;
      best->zone=Shelf;n++;
    }
    return n>0;
  }
  int percent(int i)const{
    float f=hash01(a.seed+u32(a.day)*7919u+u32(i)*17863u);
    return i==0?100:i==1?84+int(f*68):59+int(f*128);
  }
  int offer()const{return a.bid<0?0:integer(priceTag()*.01f*percent(a.bid));}
  int waiting(i64 now=timestamp())const{return int(clamp<i64>(a.boatDue-now,0,300));}
  bool advance(){if(!count(Shelf)||a.bid>=2||waiting())return false;a.bid++;return true;}
  bool closeDay(){
    if(waiting())return false;
    int n=count(Shelf);if(n&&a.bid<0)return false;
    if(count(Basket)+pairs()>cap(Basket))return false;
    receipt={a.day,offer(),n,rate()*2};auto& r=receipt;
    a.cash+=r.price+r.tickets;a.totalTickets+=r.tickets;a.turnover+=r.price;a.largest=max(a.largest,r.price);
    std::erase_if(fish,[](const Fish& f){return f.zone==Shelf;});
    array<Fish,24> parents{};vector<Fish> young;
    for(auto& f:fish)if(f.zone==PondZone){
      if(f.age<2){f.age++;r.grew++;}
      if(f.age<2)continue;
      auto& mate=parents[f.id];
      if(!mate.uid){mate=f;continue;}
      bool shine=a.spark||hash01(a.seed+u32(f.uid)*991u+u32(mate.uid)*971u+u32(a.day)*8863u)<(mate.shine||f.shine?.46f:.13f);
      r.rare+=shine;r.young++;
      young.push_back({a.serial++,f.id,(mate.grams+f.grams)/2,0,Basket,int(shine),0});mate={};
    }
    fish.insert(fish.end(),young.begin(),young.end());
    if(!young.empty())a.spark=0;
    r.dust=a.gear[4]+(a.day%3==0);r.food=slots(2);
    a.stock[0]+=r.food;a.stock[1]+=r.food;a.stock[2]+=r.dust;
    a.bid=-1;a.boosted=0;a.day++;a.hot=a.next;a.boatDue=timestamp()+300;
    int limit=a.count>=12?24:a.count>=4?16:8;
    a.next=int(hash32(a.seed+u32(a.day)*3457u)%limit);
    if(a.next==a.hot)a.next=(a.next+1)%limit;
    if(a.bait==0||a.bait==1)a.place=(a.bait?a.next:a.hot)/8;
    return true;
  }
  int land(int id,int mass,bool perfect,bool shiny){
    checkDay();
    if(id<0||id>=Species||count(Basket)+(a.bait==2?2:1)>cap(Basket))return -1;
    if(a.bait==5)shiny=true;
    mass=clamp(mass,species[id].low,species[id].high);
    int uid=add(id,Basket,0,mass,shiny,perfect).uid;
    if(a.bait==2)add(id,Basket,0,mass,shiny,perfect);
    a.bait=-1;a.boatDue=0;
    a.count++;a.perfect+=perfect;a.seen[id]++;a.best[id]=max(a.best[id],mass);
    a.streak++;a.record=max(a.record,a.streak);a.allShine+=shiny;
    a.dry[id/8]=rarity(id)>=2?0:a.dry[id/8]+1;
    a.jobs[0]++;a.jobs[1]+=perfect;
    if(a.daily[id]++==0)a.jobs[2]++;
    if(a.count%4==0)a.stock[2]++;
    if(a.count%2==0)a.stock[(a.count/2)%2]++;
    if(rarity(id)==3)a.trophies[id/8]++;
    return uid;
  }
  bool valid()const{
    auto bit=[](int x){return x==0||x==1;};
    if(a.place<0||a.place>2||a.bid< -1||a.bid>2||a.hot<0||a.hot>=Species||a.next<0||a.next>=Species
      ||a.bait< -1||a.bait>5||a.day<=0||a.cash<0||a.quality<0||a.quality>2||a.serial<=0
      ||a.count<requirement[a.place]||!bit(a.audio)||!bit(a.slow)||!bit(a.night)||!bit(a.unlocked)
      ||a.lastTicket<0||a.lastTicket>32503680000LL||a.ticketBalance<0)return false;
    for(int j=0;j<8;j++)if(a.gear[j]<0||a.gear[j]>(j==4?1:j>=5?3:2))return false;
    for(int n:a.stock)if(n<0||n>100000000)return false;
    for(auto& f:fish)if(f.uid<=0||f.uid>=a.serial||f.id<0||f.id>=Species||f.age<0||f.age>2||f.zone<0||f.zone>Tank||
        f.grams<species[f.id].low||f.grams>species[f.id].high||!bit(f.shine)||!bit(f.perfect))return false;
    for(int z=0;z<=Tank;z++)if(count(z)>cap(z))return false;
    return a.bid<0||count(Shelf)>0;
  }
};
} // namespace tide
