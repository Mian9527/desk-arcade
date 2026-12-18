import * as shader from './shaders.js';

const materials=[
  'kloofendal_48d_partly_cloudy_puresky-sky','qwantani_sunset_puresky-sky','qwantani_moonrise_puresky-sky',
  ...['coast_sand_02','seaside_rock','weathered_brown_planks','wood_plank_wall','palm_bark',
    'clay_roof_tiles_02','leafy_grass','coral_gravel'].flatMap(id=>[id+'-color',id+'-normal'])
];
const matrix=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const still=new Float32Array(4);

export async function ocean(canvas,memory,progress){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,
    stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)throw Error('请开启浏览器图形加速，使用支持 WebGL 2 的浏览器');
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const software=!!(info&&/SwiftShader|llvmpipe|software|Basic Render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
  const light=software||matchMedia('(pointer: coarse)').matches||navigator.deviceMemory<=2;
  const T=gl.TEXTURE_2D,A=gl.TEXTURE_2D_ARRAY;
  const book=[],skies=[],album=document.createElement('canvas');
  let total=0;
  const images=Promise.all(materials.map(async name=>{
    const res=await fetch('./material/'+name+'.jpg');
    if(!res.ok)throw Error('无法加载海岛材质 '+name);
    const img=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'});
    progress(++total/materials.length);
    return img;
  }));
  function compile(type,source){
    const obj=gl.createShader(type);
    gl.shaderSource(obj,source);gl.compileShader(obj);
    return obj;
  }
  const samplerNames=['materials','sky','sunDepth','ripples','frame','depthMap','mirror'];
  function link(v,f,flag=''){
    let src=shader[v];
    if(flag)src=src.replace('300 es','300 es\n#define '+flag);
    const vs=compile(gl.VERTEX_SHADER,src),fs=compile(gl.FRAGMENT_SHADER,shader[f]);
    const id=gl.createProgram();
    gl.attachShader(id,vs);gl.attachShader(id,fs);gl.linkProgram(id);
    return {id,vs,fs,name:f};
  }
  const main=link('vertex','mesh'),depth=link('vertex','depth','SHADOW'),sky=link('screen','sky'),
    water=link('screen','water'),particles=link('sprite','particles'),final=link('screen','final','DISPLAY');
  const ubo=gl.createBuffer();
  gl.bindBuffer(gl.UNIFORM_BUFFER,ubo);
  gl.bufferData(gl.UNIFORM_BUFFER,320,gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ubo);
  const concurrent=gl.getExtension('KHR_parallel_shader_compile');
  for(const p of [main,depth,sky,water,particles,final]){
    if(concurrent)while(!gl.isContextLost()&&!gl.getProgramParameter(p.id,concurrent.COMPLETION_STATUS_KHR)){
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    if(!gl.getProgramParameter(p.id,gl.LINK_STATUS)){
      throw Error('画面初始化失败 '+p.name+' '+[gl.getShaderInfoLog(p.vs),gl.getShaderInfoLog(p.fs),gl.getProgramInfoLog(p.id)].join(' '));
    }
    gl.deleteShader(p.vs);gl.deleteShader(p.fs);gl.useProgram(p.id);
    p.world=gl.getUniformLocation(p.id,'world');
    p.motion=gl.getUniformLocation(p.id,'motion');
    const index=gl.getUniformBlockIndex(p.id,'Frame');
    if(index!==gl.INVALID_INDEX)gl.uniformBlockBinding(p.id,index,0);
    samplerNames.forEach((key,i)=>{const l=gl.getUniformLocation(p.id,key);if(l!==null)gl.uniform1i(l,i);});
  }
  const bind=(unit,obj,target=T)=>{
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(target,obj);
  };
  function texture(target=T,repeat=false,mips=false,nearest=false){
    const handle=gl.createTexture();gl.bindTexture(target,handle);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,nearest?gl.NEAREST:mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,nearest?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    return handle;
  }
  const all=await images;
  for(const photo of all.slice(0,3)){
    const obj=texture(T,true);
    gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
    skies.push(obj);photo.close();
  }
  const tiles=texture(A,true,true);
  const side=light?512:1024;
  gl.texStorage3D(A,Math.log2(side)+1,gl.RGBA8,side,side,16);
  for(let i=0;i<16;i++){
    let img=all[i+3];
    if(img.width!==side||img.height!==side){
      const small=await createImageBitmap(img,{resizeWidth:side,resizeHeight:side,resizeQuality:'high'});
      img.close();img=small;
    }
    gl.texSubImage3D(A,0,0,0,i,side,side,1,gl.RGBA,gl.UNSIGNED_BYTE,img);
    img.close();
  }
  gl.generateMipmap(A);
  let ripples=null;
  function waves(ptr,size){
    ripples=texture(T,true,true);
    gl.texImage2D(T,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(memory(),ptr,size*size*4));
    gl.generateMipmap(T);
  }
  function allocate(w,h,kind='scene',shared=null){
    const buf=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,buf);
    let color=null,z=null;
    if(kind!=='shadow'){
      color=shared?.color||texture();
      if(!shared)gl.texStorage2D(T,1,gl.RGBA8,w,h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,color,0);
    }else{gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);}
    if(kind!=='color'){
      z=shared?.z||texture(T,false,false,kind!=='shadow');
      if(!shared)gl.texStorage2D(T,1,gl.DEPTH_COMPONENT24,w,h);
      if(kind==='shadow'){
        gl.texParameteri(T,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(T,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
      }
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,T,z,0);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('无法建立图形缓冲，请尝试缩小窗口');
    return {w,h,color,z,buf,shared:!!shared};
  }
  function dispose(o){
    gl.deleteFramebuffer(o.buf);
    if(o.shared)return;
    if(o.color)gl.deleteTexture(o.color);
    if(o.z)gl.deleteTexture(o.z);
  }
  let scene,sea,reflection,drops,shadow,dirty=true,mode=-1;
  let shadowStamp=-100,skyMode=-1,tankMode=-1,mirrorStamp=-1;
  const lastView=new Float32Array(16);
  let viewW=0,viewH=0;
  function resize(w,h){
    if(viewW!==w||viewH!==h){viewW=w;viewH=h;dirty=true;}
  }
  function buffers(quality){
    if(!dirty&&quality===mode)return;
    if(scene)[drops,scene,sea,reflection,shadow].forEach(dispose);
    mode=quality;dirty=false;shadowStamp=-100;mirrorStamp=-1;
    const cap=software?794:[1072,1760,2560][quality],mul=Math.min(1,cap/viewW,cap*.72/viewH);
    const w=Math.max(16,Math.round(viewW*mul)),h=Math.max(16,Math.round(viewH*mul));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const n=software?640:[960,1792,2816][quality],div=quality===2?2:3;
    scene=allocate(w,h);
    sea=allocate(w,h,'color');
    drops=allocate(w,h,'scene',{color:sea.color,z:scene.z});
    shadow=allocate(n,n,'shadow');
    reflection=allocate(Math.max(1,(w/div)|0),Math.max(1,(h/div)|0));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  function attributes(stride,parts,instanced){
    parts.forEach(([count,offset,packed=false],key)=>{
      gl.vertexAttribPointer(key,count,packed?gl.UNSIGNED_BYTE:gl.FLOAT,packed,stride,offset);
      gl.enableVertexAttribArray(key);
      if(instanced)gl.vertexAttribDivisor(key,1);
    });
  }
  function vao(instanced=false){
    const array=gl.createVertexArray(),v=gl.createBuffer(),i=instanced?null:gl.createBuffer();
    gl.bindVertexArray(array);gl.bindBuffer(gl.ARRAY_BUFFER,v);
    if(instanced)attributes(28,[[3,0],[2,12],[4,20,true],[1,24]],true);
    else{
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);
      attributes(40,[[3,0],[3,12],[2,24],[4,32,true],[1,36]],false);
    }
    gl.bindVertexArray(null);return {array,v,i,count:0};
  }
  function upload(model,v,nv,i,ni,usage){
    model.count=ni;if(!ni)return;
    gl.bindVertexArray(model.array);gl.bindBuffer(gl.ARRAY_BUFFER,model.v);
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(memory(),v,nv*40),usage);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(memory(),i,ni*4),usage);
    gl.bindVertexArray(null);
  }
  const dynamic=vao(),billboard=vao(true);
  function mesh(v,nv,i,ni){
    const model=vao();upload(model,v,nv,i,ni,gl.STATIC_DRAW);
    return book.push(model)-1;
  }

  function target(out,clear=false){
    gl.bindFramebuffer(gl.FRAMEBUFFER,out?.buf||null);
    gl.viewport(0,0,out?.w||canvas.width,out?.h||canvas.height);
    if(clear){
      gl.depthMask(true);gl.clearDepth(1);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    }
  }
  function pass(p){
    gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);gl.useProgram(p.id);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function send(frame,w,h,n){
    frame[64]=w;frame[65]=h;frame[66]=1/n;
    gl.bufferSubData(gl.UNIFORM_BUFFER,0,frame);
  }
  function geometry(rows,count,kind){
    const p=kind===1?depth:main;
    gl.useProgram(p.id);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);
    const data=memory(),raw=new Uint8Array(data,rows,count*88),ids=new Int32Array(data,rows,count*22);
    const poses=new Float32Array(data,rows,count*22);
    for(let j=0;j<count;j++){
      if(kind&&!raw[j*88+83+kind])continue;
      const model=book[ids[j*22]];if(!model?.count)continue;
      gl.uniformMatrix4fv(p.world,false,poses,j*22+1,16);
      gl.uniform4fv(p.motion,poses,j*22+17,4);
      gl.bindVertexArray(model.array);
      gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_INT,0);
    }
    if(!kind&&dynamic.count){
      gl.uniformMatrix4fv(p.world,false,matrix);gl.uniform4fv(p.motion,still);
      gl.bindVertexArray(dynamic.array);gl.drawElements(gl.TRIANGLES,dynamic.count,gl.UNSIGNED_INT,0);
    }
    gl.bindVertexArray(null);
  }
  function render(frame,reflected,rows,count,v,nv,i,ni,cloud,nd,pw,ph,reset){
    const f=new Float32Array(memory(),frame,80),m=new Float32Array(memory(),reflected,80);
    const time=f[35],skyId=f[63],tank=f[59],quality=f[70];
    if(!pw)buffers(quality);
    upload(dynamic,v,nv,i,ni,gl.STREAM_DRAW);
    bind(0,tiles,A);bind(1,skies[skyId]);bind(3,ripples);
    if(pw){
      const sheet=allocate(pw,ph),temp=texture(T,false,false,false);
      gl.texStorage2D(T,1,gl.DEPTH_COMPONENT24,1,1);
      gl.texParameteri(T,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      bind(2,temp);bind(3,ripples);
      target(sheet,true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      send(f,pw,ph,1);geometry(rows,count,0);
      const rgba=new Uint8Array(pw*ph*4);
      gl.readPixels(0,0,pw,ph,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      album.width=pw;album.height=ph;
      album.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),pw,ph),0,0);
      target(null);dispose(sheet);gl.deleteTexture(temp);
      return;
    }
    const refresh=reset||skyId!==skyMode||tankMode!==tank||time<shadowStamp;
    const w=scene.w,h=scene.h;
    send(f,w,h,shadow.w);
    if(refresh||time-shadowStamp>=[1.3,.55,.23][quality]){
      target(shadow,true);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.45,425);
      geometry(rows,count,1);gl.disable(gl.POLYGON_OFFSET_FILL);
      shadowStamp=time;skyMode=skyId;tankMode=tank;
    }
    bind(2,shadow.z);
    // Reflections move slowly on a still sea. Only keep a previous reflection
    // while the camera is stable, never while the player is dragging.
    let moving=false;
    for(let j=0;j<16;j++)if(Math.abs(f[j]-lastView[j])>(j<12?.002:.035))moving=true;
    if(!tank&&(refresh||moving||time-mirrorStamp>(software?.15:[.115,.072,0][quality]))){
      send(m,w,h,shadow.w);target(reflection,true);pass(sky);geometry(rows,count,2);
      send(f,w,h,shadow.w);mirrorStamp=time;lastView.set(f.subarray(0,16));
    }
    target(scene,true);pass(sky);geometry(rows,count,0);
    target(sea);bind(4,scene.color);bind(5,scene.z);bind(6,reflection.color);pass(water);
    if(nd){
      bind(5,null);target(drops);
      gl.useProgram(particles.id);gl.bindVertexArray(billboard.array);
      gl.bindBuffer(gl.ARRAY_BUFFER,billboard.v);
      gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(memory(),cloud,nd*28),gl.STREAM_DRAW);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(false);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,nd);
      gl.disable(gl.BLEND);gl.depthMask(true);
    }
    target(null);bind(4,sea.color);bind(5,scene.z);pass(final);
  }
  return {render,mesh,waves,album,resize,software,light};
}
