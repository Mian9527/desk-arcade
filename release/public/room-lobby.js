'use strict';
// Protocol adapters supply public seats and native action names only.
window.ArcadeLobby = (() => {
  const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths = {
    copy:'M8 8h13v13H8zM4 16H3V3h13v1',
    gear:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    plus:'M12 4v16M4 12h16',join:'M13 4h7v16h-7M3 12h12l-5-5m5 5-5 5',
    bot:'M4 7h16v13H4zM8 12v2m8-2v2M12 7V3m-2 0h4M1 12v4m22-4v4M10 17h4'
  };
  const icon = id => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>';
  const action = (key,name) => 'data-'+key+'="'+escape(name)+'"';
  const button = (attrs,text,extra='') => '<button type="button" '+attrs+' '+extra+'>'+text+'</button>';
  function entry({key='act',name='',bound=false,id='nick',extra='',limit=10}={}){
    return '<div class="gdEntry"><input id="'+id+'" maxlength="'+limit+'" aria-label="昵称" placeholder="输入昵称" autocomplete="off" value="'+escape(name)+'" '+(bound?'readonly':'')+'>'+
      '<div class="gdActions row">'+button(action(key,'create'),icon('plus')+'创建房间')+button(action(key,'join'),icon('join')+'加入房间')+'</div>'+extra+'</div>';
  }
  let current,selectedFace;
  function identity(){
    const input=document.querySelector('#nick,#nameInput');
    if(!input||input.readOnly||input.closest('.gdIdentity'))return;
    const wrap=document.createElement('div'),picker=document.createElement('button');
    wrap.className='gdIdentity roomPanel';
    picker.className='faceBtn';picker.type='button';picker.setAttribute('aria-label','选择头像');
    input.before(wrap);wrap.append(picker,input);
    selectedFace=ArcadeRoomEntry.facePicker(picker);
  }
  function settings({fields,code}){
    const dialog=document.createElement('dialog');
    dialog.className='gdSettings';
    dialog.setAttribute('aria-label','牌桌设置');
    dialog.innerHTML='<form><div class="gdHead"><h2>牌桌设置</h2><button type="button" aria-label="关闭">×</button></div><button class="gdGold">确定</button></form>';
    const form=dialog.firstChild;
    form.querySelector('button').onclick=()=>dialog.close();
    for(const [key,[title,value,choices]] of Object.entries(fields)){
      const label=document.createElement('label'),select=document.createElement('select');
      label.textContent=title;select.name=key;
      for(const [v,text] of Object.entries(choices))select.add(new Option(text,v,false,String(value)===v));
      label.append(select);form.lastChild.before(label);
    }
    form.onsubmit=e=>{
      e.preventDefault();
      const values=Object.fromEntries(new FormData(form));
      dialog.close();
      if(current?.code===code&&current.apply)current.apply(values);
    };
    dialog.onkeydown=e=>e.stopPropagation();
    const observer=new MutationObserver(()=>{
      if(!document.querySelector('.gdRoom [data-gd-settings]'))dialog.close();
    });
    observer.observe(document.body,{childList:true,subtree:true});
    dialog.onclose=()=>{observer.disconnect();dialog.remove()};
    document.body.append(dialog);dialog.showModal();
  }
  document.addEventListener('click',e=>{
    if(e.target.closest?.('[data-gd-settings]')&&current?.apply){
      e.stopPropagation();settings(current);
    }
  },true);
  function render({code,host,me,users,max=4,fill=0,key='do',copy='copy',start='start',leave,setup,fields,apply,summary=[],seatAction}){
    const humans=users.filter(Boolean);
    const ready=humans.length>=2&&humans.every(u=>u.online!==false);
    const dialog=document.querySelector('dialog.gdSettings[open]');
    if(dialog&&(!host||current?.code!==code))dialog.close();
    current={code,apply:host?apply:null,fields};
    const seats=Array.from({length:max},(_,i)=>{
      const u=users[i],bot=!u&&i<fill;
      const role=!u?'':u.online===false?'重连中':(u.host??(i===0))?'房主':i===me?'我':'已就位';
      const caption=[role,u?.role].filter(Boolean).join(' · ');
      const face=u&&window.ArcadePortraits?ArcadePortraits.html(u.portrait??u.face??i,'gdFace'):u?'<span class="gdFace" style="background-position:'+((u.face??i)%3*50)+'% '+(Math.floor((u.face??i)%9/3)*50)+'%"></span>':
        '<span class="gdVacant">'+icon(bot?'bot':'plus')+'</span>';
      const html=face+'<b>'+escape(u?.name??(bot?'电脑补位':'空位'))+'</b><small>'+escape(caption)+'</small>';
      const act=seatAction?.(i,u);
      return act?button(action(key,act),' '+html,'class="gdChair" data-index="'+i+'" aria-label="换到 '+(i+1)+' 号位"'):'<div class="gdChair">'+html+'</div>';
    }).join('');
    const rules=fields?Object.values(fields).map(([,v,choices,show=true])=>show&&choices[v]).filter(Boolean):[];
    const actions=host?'<div class="gdActions">'+
      (setup||apply?button(setup?action(key,setup):'data-gd-settings',icon('gear')+'牌桌设置'):'')+
      button(action(key,start),ready?'开始游戏':humans.length<2?'等待牌友':'等待重连','class="gdGold" '+(ready?'':'disabled'))+'</div>':'<p>等待房主开局</p>';
    return '<div class="gdRoom"><div class="gdHead"><h2>房间 <strong>'+escape(code)+'</strong></h2>'+
      button(action(key,copy),icon('copy')+'复制邀请')+'</div><div class="gdChairs" style="--columns:'+(max<=4?max:Math.ceil(max/2))+'">'+seats+'</div>'+
      '<div class="gdRules">'+[...rules,...summary].map(text=>'<span>'+escape(text)+'</span>').join('')+'</div>'+actions+
      (leave?button(action(key,leave),'‹ 离开房间','class="gdLeave"'):'')+'</div>';
  }
  return {entry,render,identity,face:()=>selectedFace?.()};
})();
