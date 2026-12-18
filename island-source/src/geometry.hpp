#pragma once
#include "math.hpp"
namespace tide {
enum Material:int {
  Paint=0,Sand,Stone,Deck,Timber,Bark,Tile,Grass,Reef,Glass,Metal,Frond,Tuft,Lamp,Skin,Fin,Eye,Signal,Hill,Pond,Line,Enamel,Foam,Plaster,Kelp,Pectoral=26,Pelvic=27,Nacre=28
};
struct Vertex { V p,n; V2 uv; u32 tint; float mat; };
struct Drop {V p;V2 r;u32 tint;float kind;};
static_assert(sizeof(Vertex)==40 && sizeof(Drop)==28);
struct Mesh {
  vector<Vertex> points; vector<u32> idx;
  bool simplified=false;
  bool empty()const{return idx.empty();}
  void clear(){points.clear();idx.clear();}
  u32 push(V p,V n,V2 uv,V c,int mat=0,float ao=1){
    points.push_back({p,n,uv,pack(c,ao),float(mat)});return (u32)points.size()-1;
  }
  void tri(u32 a,u32 b,u32 c){idx.insert(idx.end(),{a,b,c});}
  void pair(u32 i,u32 j,u32 k,u32 l){idx.insert(idx.end(),{i,j,k,i,k,l});}
  void triangle(V a,V b,V c,V col,int mat=0){
    V n=unit(cross(b-a,c-a));u32 i=push(a,n,{0,0},col,mat);push(b,n,{1,0},col,mat);push(c,n,{.5f,1},col,mat);tri(i,i+1,i+2);
  }
  void quad(V a,V b,V c,V d,V tint,int mat=0,float u=1,float v=1,float ao=1){
    V n=unit(cross(b-a,d-a));
    u32 i=push(a,n,{0,0},tint,mat,ao);push(b,n,{u,0},tint,mat,ao);push(c,n,{u,v},tint,mat,ao);push(d,n,{0,v},tint,mat,ao);pair(i,i+1,i+2,i+3);
  }
  void side(V pos,V x,V y,V tint,int mat=0,float meters=3,float ao=1){
    quad(pos-x-y,pos+x-y,pos+x+y,pos-x+y,tint,mat,2*len(x)/meters,2*len(y)/meters,ao);
  }
  void obb(V p,V a,V b,V c,V col,int mat=0,float tileSize=3){
    side(p+c,a,b,col,mat,tileSize);side(p-c,-a,b,col,mat,tileSize);
    side(p-b,a,c,col,mat,tileSize,.82);side(p+b,a,-c,col,mat,tileSize);
    side(p+a,-c,b,col,mat,tileSize);side(p-a,c,b,col,mat,tileSize);
  }
  void box(V p,V dims,V col,int mat=0,float a=0,float tileSize=3){
    obb(p,dir(a)*(dims.x*.5f),Y*(dims.y*.5f),dir(a+pi*.5f)*(dims.z*.5f),col,mat,tileSize);
  }
  void beam(V a,V b,float w,float h,V col,int mat=0,V axis=Z){
    V x=unit(b-a);if(fabsf(dot(x,axis))>.998f)axis=Y;
    V y=unit(cross(axis,x)),z=cross(x,y);
    obb((a+b)*.5f,(b-a)*.5f,y*(h*.5f),z*(w*.5f),col,mat);
  }
  void cone(V a,V b,float radiusA,float radiusB,V col,int mat=0,int steps=10,bool caps=true,float tiling=1){
    V n=unit(b-a),x=unit(cross(n,fabsf(n.y)>.94?X:Y)),z=cross(n,x);
    float h=dist(a,b);if(h<.000001f)return;
    u32 first=(u32)points.size();
    float uSize=pi*(radiusA+radiusB);
    for(int i=0;i<=steps;i++){
      float u=float(i)/steps;V d=x*cosf(tau*u)+z*sinf(tau*u);
      V norm=unit(d+n*((radiusA-radiusB)/h));
      push(a+d*radiusA,norm,{u*ceilf(uSize/tiling),h/tiling},col,mat);
      u32 k=push(b+d*radiusB,norm,{u*ceilf(uSize/tiling),0},col,mat);
      if(i)pair(k-3,k-1,k,k-2);
    }
    if(caps)for(int top=0;top<2;top++){
      if((top?radiusB:radiusA)<.0001f)continue;
      u32 center=push(top?b:a,top?n:-n,{.5f,.5f},col,mat);
      for(int j=0;j<=steps;j++){
        V d=points[first+j*2+top].p;
        u32 q=push(d,top?n:-n,{.5f+.5f*cosf(tau*j/steps),.5f+.5f*sinf(tau*j/steps)},col,mat);
        if(j)tri(center,q-1,q);
      }
    }
  }
  void rod(V a,V b,float r,V c,int m=0,int seg=8,bool caps=true){cone(a,b,r,r,c,m,seg,caps);}
  void oval(V p,V r,V c,int m=0,int lon=12,int lat=8,float a=0){
    for(int i=0;i<=lat;i++){
      float v=float(i)/lat,phi=pi*v;
      for(int j=0;j<=lon;j++){
        float u=float(j)/lon;V n=dir(u*tau)*sinf(phi)+Y*cosf(phi);
        V q={n.x/r.x,n.y/r.y,n.z/r.z};
        u32 k=push(p+yaw(n*r,a),unit(yaw(q,a)),{u,v},c,m);
        if(i&&j)pair(k-lon-2,k-lon-1,k,k-1);
      }
    }
  }
  void ball(V c,float r,V color,int m=0,int seg=10){oval(c,one*r,color,m,seg,max(4,seg*2/3));}
  void circle(V c,V n,float radius,float thickness,V tint,int m,int count=32,int sections=6){
    n=unit(n);V a=unit(cross(n,fabsf(n.y)<.92f?Y:X)),b=unit(cross(n,a));
    for(int j=0;j<=count;j++){
      float u=float(j)/count;
      V k=a*cosf(u*tau)+b*sinf(u*tau);
      for(int i=0;i<=sections;i++){
        float v=float(i)/sections;
        V norm=k*cosf(v*tau)+n*sinf(v*tau);
        u32 l=push(c+k*radius+norm*thickness,norm,{u,v},tint,m);
        if(i&&j)pair(l-sections-2,l-sections-1,l,l-1);
      }
    }
  }
  void cord(V a,V b,float sag,float radius,V col,int mat=0,int seg=10){
    V prev=a;
    for(int i=1;i<=seg;i++){
      float t=i/float(seg);V p=mix(a,b,t)-Y*(sag*t*(1-t)*4);
      rod(prev,p,radius,col,mat,5,false);prev=p;
    }
  }
  void transform(size_t start,V pos,float angle,float scale=1){
    for(size_t i=start;i<points.size();i++){auto& v=points[i];v.p=pos+yaw(v.p,angle)*scale;v.n=yaw(v.n,angle);}
  }
  void normals(size_t firstVertex,size_t firstIndex){
    for(size_t j=firstVertex;j<points.size();j++)points[j].n={};
    for(size_t j=firstIndex;j<idx.size();j+=3){
      auto &a=points[idx[j]],&b=points[idx[j+1]],&c=points[idx[j+2]];
      V n=cross(b.p-a.p,c.p-a.p);a.n+=n;b.n+=n;c.n+=n;
    }
    for(size_t j=firstVertex;j<points.size();j++)points[j].n=unit(points[j].n);
  }
};
struct Instance {Mat model=Mat::axes();F4 motion;};
struct Environment {
  int timeOfDay=0;
  bool tank=false;
  float portrait=0; // Fish uses 1. Finds fade to a backlit deep-sea vignette at 2.
  float time=0;
  V sun=unit({.63f,.84f,-.6f}),light={1,.887f,.698f},ambient={.56f,.67f,.83f},haze={.74f,.856f,.91f};
  float intensity=1.32f,wind=.72f,fog=.008f;
  F4 splash={0,0,0,-1};
  V center{};
  float shadowSpan=68;
};
struct Draw {int id;Instance model;bool shadow=true,reflected=true;};
struct Scene {
  Camera cam;
  Environment env;
  vector<Draw> draws;
  vector<Drop> particles;
  Mesh transient;
  void clear(){draws.clear();particles.clear();transient.clear();}
  void draw(int id,Mat m=Mat::axes(),F4 motion={},bool shadow=true,bool mirrored=true){
    draws.push_back({id,{m,motion},shadow,mirrored});
  }
  void drop(V pos,float r,V tint,float opacity,float kind=0,float aspect=1){
    if(opacity<=0||r<=0)return;
    particles.push_back({pos,{r,r*aspect},pack(tint,opacity),kind});
  }
};
} // namespace tide
