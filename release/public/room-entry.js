'use strict';
// Shared by the online lobby and cabinets with their own socket or profile.
window.ArcadeRoomEntry = (() => {
  const valid = code => /^\d{4}$/.test(code || '');
  const key = 'arcade-entry:' + location.pathname;
  function join({name = '', code = '', bound = false, limit = 10, submit}) {
    if (document.querySelector('#joinRoom')) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'joinRoom';
    dialog.setAttribute('aria-labelledby', 'joinRoomTitle');
    dialog.innerHTML = `<form>
      <h2 id="joinRoomTitle">加入房间</h2>
      <button type="button" aria-label="关闭">×</button>
      <input id="joinNick" aria-label="加入昵称" placeholder="输入昵称" maxlength="10" autocomplete="off" required>
      <input id="code" aria-label="房号" placeholder="四位房号" maxlength="4" inputmode="numeric" pattern="[0-9]{4}" autocomplete="off" required>
      <button type="submit">进入房间</button>
    </form>`;
    const form = dialog.querySelector('form');
    const nick = form.querySelector('#joinNick'), number = form.querySelector('#code');
    nick.maxLength = limit;
    nick.value = name;
    nick.readOnly = bound;
    if (valid(code)) number.value = code;
    form.querySelector('button').onclick = () => dialog.close();
    form.onsubmit = event => {
      event.preventDefault();
      if (!nick.value.trim()) {nick.value = '';nick.reportValidity();return}
      dialog.close();
      submit(nick.value.trim(), number.value);
    };
    dialog.onkeydown = event => event.stopPropagation();
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    (name ? number : nick).focus();
  }
  function nickname() {
    try {return localStorage.getItem('arcade-online-name') || localStorage.getItem('arcade-chat-name') || ''} catch {return ''}
  }
  // Transfer one explicit menu action in this tab. A URL alone never creates a room.
  function launch(name, code) {
    try {
      sessionStorage.setItem(key, JSON.stringify({name,code,time:Date.now()}));
      location.href = '?online=1';
    } catch {location.href = code ? '?room=' + code : '?online=1'}
  }
  function take() {
    try {
      const data = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      if (data && Date.now() - data.time < 15000 && typeof data.name === 'string' &&
          (data.code === undefined || valid(data.code))) return data;
    } catch {}
  }
  function avatar(i) {
    const el=document.createElement('span');
    el.className='roomAvatar';
    if(window.ArcadePortraits){el.style.cssText=ArcadePortraits.style(i);return el}
    el.style.backgroundPosition=(i%3*50)+'% '+(Math.floor(i/3)*50)+'%';
    return el;
  }
  function facePicker(button) {
    if(window.ArcadePortraits)return ArcadePortraits.bind(button);
    let face=0;
    try {face=Number(localStorage.getItem('arcade-online-face'))} catch {}
    if(!Number.isInteger(face)||face<0||face>8)face=0;
    button.replaceChildren(avatar(face));
    button.onclick=()=>{
      const d=document.createElement('dialog');
      d.className='roomPanel';
      d.setAttribute('aria-label','选择头像');
      d.innerHTML='<div class="roomHead"><h2>选择头像</h2><button aria-label="关闭">×</button></div><div class="faceChoices"></div>';
      d.querySelector('button').onclick=()=>d.close();
      for(let i=0;i<9;i++){
        const b=document.createElement('button');
        b.setAttribute('aria-label','头像 '+(i+1));
        b.setAttribute('aria-pressed',String(face===i));
        b.append(avatar(i));
        b.onclick=()=>{
          face=i;button.replaceChildren(avatar(i));d.close();
          try {localStorage.setItem('arcade-online-face',String(i))} catch {}
        };
        d.lastElementChild.append(b);
      }
      d.onclose=()=>d.remove();
      document.body.append(d);d.showModal();
    };
    return ()=>face;
  }
  function decorate(){
    const icons={
      '#create,#multiplayer':'M12 4v16M4 12h16',
      '#join':'M13 4h7v16h-7M3 12h12l-5-5m5 5-5 5',
      '#copy':'M8 8h13v13H8zM4 16H3V3h13v1',
      '#prefs,#setup':'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
    };
    for(const [selector,path] of Object.entries(icons)){
      document.querySelector(selector)?.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>');
    }
  }
  return {join, valid, nickname, launch, take, avatar, facePicker, decorate};
})();
