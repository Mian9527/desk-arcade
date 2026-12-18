// The host owns every competitive rod. Clients can only transmit input.
#include "scoring.hpp"
using namespace tide;
namespace {
  Angler rod;
  Economy pool;
  int direction=0,points=0,landed=0,heaviest=0,lastPoints=0;
  int grams=0,weightPoints=0,zonePoints=0,rarityPoints=0,perfectPoints=0;
  unsigned privateSeed=0;
  int finds=0,relicPoints=0;
  scoring::Catch last{};
  void fresh(){
    int target=rod.school;rod.reset(pool,target,privateSeed);direction=0;
  }
}
static_assert(std::is_trivially_copyable_v<Angler>);

EXPORT(start) void start(unsigned seed,int site,unsigned personal){
  pool.start(seed);
  pool.a.place=clamp(site,0,2);
  pool.a.gear[5]=pool.a.gear[6]=pool.a.gear[7]=1;
  points=landed=heaviest=lastPoints=direction=0;
  grams=weightPoints=zonePoints=rarityPoints=perfectPoints=0;last={};
  finds=relicPoints=0;privateSeed=personal;
  rod.reset(pool,0,privateSeed);
}
EXPORT(input) void input(int cmd,float v){
  if(!std::isfinite(v))return;
  switch(cmd){
    case 10:
      if(rod.phase==Phase::Caught||rod.phase==Phase::Lost)fresh();
      else if(!rod.pressed)rod.down(pool);
      break;
    case 11: rod.up(pool);break;
    case 12: rod.pump();break;
    case 13: if(v>=0&&v<=2)rod.aim(int(v));break;
    case 14: direction=v<0?-1:v>0?1:0;break;
    case 15:
      if(rod.phase==Phase::Charge)rod.heading=clamp(rod.heading+clamp(v,-.29f,.29f),-.5f,.5f);
      break;
    case 16: if(!rod.live())fresh();break;
    case 17:
      // Losing focus is not a deliberate release. An airborne float and
      // a hooked fish keep running on the host clock.
      if(rod.phase==Phase::Charge)rod.cancel(pool);
      rod.pressed=false;direction=0;
      break;
  }
}
EXPORT(step) void step(float seconds){
  const auto before=rod.phase;
  rod.update(pool,seconds,direction);
  if(before==Phase::Duel&&(rod.phase==Phase::Scoop||rod.phase==Phase::Caught)){
    if(rod.relic)++finds;else ++landed;
    heaviest=max(heaviest,rod.grams);
    last=scoring::score(rod);
    grams+=rod.grams;weightPoints+=last.weightPoints;zonePoints+=last.base();
    rarityPoints+=last.rarityPoints;perfectPoints+=last.perfectPoints;
    relicPoints+=last.relicPoints;
    lastPoints=last.total();
    points+=lastPoints;
  }
}
EXPORT(frame) const Angler* frame(){return &rod;}
EXPORT(bytes) int bytes(){return sizeof rod;}
EXPORT(stat) int stat(int key){
  switch(key){
    case 0:return points;
    case 1:return landed;
    case 2:return heaviest;
    case 3:return lastPoints;
    case 4:return rod.id;
    case 5:return rod.grams;
    case 6:return rod.perfect;
    case 7:return int(rod.phase);
    case 8:return rod.school;
    case 9:return integer(rod.strain*1000);
    case 10:return (rod.running()||rod.anticipates())?rod.sign:0;
    case 11:return grams;
    case 12:return weightPoints;
    case 13:return zonePoints;
    case 14:return rarityPoints;
    case 15:return perfectPoints;
    case 16:return last.zone;
    case 17:return last.weightPoints;
    case 18:return finds;
    case 19:return relicPoints;
    case 20:return rod.relic;
    case 21:return last.relicPoints;
    default:return 0;
  }
}
EXPORT(scoringRule) int scoringRule(int key,int value){
  switch(key){
    case 0:return scoring::version;
    case 1:return scoring::zonePoints[clamp(value,0,2)];
    case 2:return scoring::perRarity;
    case 3:return scoring::perfectBonus;
    case 4:return scoring::weight(value);
    default:return 0;
  }
}
