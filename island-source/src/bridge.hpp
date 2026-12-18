#pragma once
#include <cstdint>
#define IMPORT(name) __attribute__((import_module("island"),import_name(#name)))
#define EXPORT(name) extern "C" __attribute__((export_name(#name)))
extern "C" {
  IMPORT(clock) double wall_clock();
  IMPORT(calendar) int civil_day(double);
  IMPORT(store) int storage(int op,void* dst,int size);
  IMPORT(mesh) int upload_mesh(const void* v,int vertices,const void* i,int indices);
  IMPORT(render) void scene_render(const void* frame,const void* mirror,const void* draws,int count,
    const void* v,int nv,const void* i,int ni,const void* drops,int nd,int w,int h,int reset);
  IMPORT(waves) void wave_table(const void* tex,int n);
  IMPORT(sound) void sound_web(int what,float a=0,float b=0,float c=0,float d=0,float e=0,float f=0);
  IMPORT(control) void control(int cmd,float param=0);
  IMPORT(hud) double overlay(int op,double x=0,double y=0,double w=0,double h=0,double a=0,double b=0,
      double c=0,double d=0,double e=0,double f=0,double g=0,double j=0);
}
constexpr int VK_F1=112,VK_F8=119,VK_F11=122,VK_ESCAPE=27,VK_SHIFT=16,VK_SPACE=32,VK_LEFT=37,
  VK_RIGHT=39,VK_DOWN=40,VK_TAB=9,VK_RETURN=13;
