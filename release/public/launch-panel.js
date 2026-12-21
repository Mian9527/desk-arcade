'use strict';
window.ArcadeLaunchPanel = function launchPanel({name,open,enterRoom}){
    const old=document.querySelector('#home [data-act="online"],#home [data-act="room"]');
    const solo=document.querySelectorAll('#home [data-act="solo"],#home .role');
    const box=document.createElement('div');
    box.className='gdLaunch roomPanel login';
    box.innerHTML='<div class="who"><button type="button" class="faceBtn" aria-label="更换头像"></button>'+
      '<input placeholder="输入昵称" aria-label="昵称" maxlength="10" required></div>'+
      '<div class="roomRow"><button type="button">＋ 创建房间</button>'+
      '<button type="button">↪ 加入房间</button></div>';
    const nick=box.querySelector('input');
    nick.value=name;
    ArcadeRoomEntry.facePicker(box.querySelector('.faceBtn'));
    old.replaceWith(box);
    for(const b of solo){b.classList.add('gold');box.lastChild.before(b)}
    const [make,join]=box.querySelectorAll('.roomRow button');
    make.onclick=()=>{
      nick.value=nick.value.trim();
      if(!nick.reportValidity())return;
      open('',nick.value);
      enterRoom('create');
    };
    join.onclick=()=>ArcadeRoomEntry.join({name:nick.value,submit:(name,code)=>{
      nick.value=name;
      open('',name);
      enterRoom('join',code);
    }});
  };
