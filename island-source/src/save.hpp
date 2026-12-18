#pragma once
#include "economy.hpp"
namespace tide {
struct Saves {
  bool recovered=false,damaged=false,pending=false;
  static constexpr u32 magic=0x3344594D,version=1;
  struct Header {u32 tag=magic,ver=version,len=0,crc=0;};
  static u32 checksum(const vector<char>& bytes){
    u32 crc=0xffffffff;
    for(unsigned char v:bytes){
      crc^=v;
      for(int j=0;j<8;j++)crc=(crc>>1)^(0xedb88320u&-(crc&1u));
    }return ~crc;
  }

  bool read(int slot,Economy& result){
    Header h;
    const int size=storage(slot,nullptr,0);
    if(size<=0)return false;
    damaged=true;
    if(size<int(sizeof(h)+sizeof(Data))||size>int(sizeof(h)+sizeof(Data)+10040*sizeof(Fish)))return false;
    vector<char> buf(size);
    if(storage(slot,buf.data(),size)!=size)return false;
    std::memcpy(&h,buf.data(),sizeof h);
    if(h.tag!=magic||h.ver!=version||h.len!=size-sizeof h||(h.len-sizeof(Data))%sizeof(Fish))return false;
    buf.erase(buf.begin(),buf.begin()+sizeof h);
    if(checksum(buf)!=h.crc)return false;
    Economy trial;
    std::memcpy(&trial.a,buf.data(),sizeof(Data));
    trial.fish.resize((h.len-sizeof(Data))/sizeof(Fish));
    if(!trial.fish.empty())std::memcpy(trial.fish.data(),buf.data()+sizeof(Data),h.len-sizeof(Data));
    if(!trial.valid())return false;
    result=std::move(trial);damaged=false;return true;
  }
  bool open(Economy& result){
    if(read(0,result))return true;
    if(read(1,result)){recovered=true;return true;}
    return false;
  }
  bool write(const Economy& game){
    pending=true;
    if(!game.valid())return false;
    vector<char> buf(sizeof(Data)+game.fish.size()*sizeof(Fish));
    std::memcpy(buf.data(),&game.a,sizeof(Data));
    if(!game.fish.empty())std::memcpy(buf.data()+sizeof(Data),game.fish.data(),game.fish.size()*sizeof(Fish));
    Header h{magic,version,u32(buf.size()),checksum(buf)};
    buf.insert(buf.begin(),sizeof h,0);
    std::memcpy(buf.data(),&h,sizeof h);
    if(storage(damaged?4:recovered?3:2,buf.data(),int(buf.size()))!=1)return false;
    recovered=damaged=pending=false;return true;
  }
};
} // namespace tide
