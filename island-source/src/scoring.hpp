#pragma once
#include "angler.hpp"

namespace tide::scoring {
// This file is compiled into both WASM modules. Never trust points, mass or
// the selected zone from the client. The final cast distance decides the zone.
constexpr int version=2;
constexpr int zonePoints[]={70,200,380};
constexpr int perRarity=25,perfectBonus=50;
inline int weight(int grams){
  // Each doubling of (1 + kg) adds 40. A trophy fish is valuable without
  // allowing the largest species to decide the entire match in one cast.
  return int(std::lround(40.0*std::log2(1.0+max(0,grams)/1000.0)));
}
struct Catch {
  int zone,weightPoints,rarityPoints,perfectPoints,relicPoints;
  int base()const{return zonePoints[zone];}
  int total()const{return base()+weightPoints+rarityPoints+perfectPoints+relicPoints;}
};
inline Catch score(const Angler& b){
  return {b.depth(),b.relic?0:weight(b.grams),b.relic?0:rarity(b.id)*perRarity,
    b.perfect?perfectBonus:0,b.relic?b.findBonus():0};
}
} // namespace tide::scoring
