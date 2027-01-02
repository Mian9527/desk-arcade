'use strict';
// The caller owns draft values, validation and persistence.
window.cabinetSettings=function(box,title,formId){
  box.classList.add('cabinetSettings');
  box.innerHTML='<div class="head"><h2></h2><button class="icon" type="button" aria-label="关闭"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5l14 14M5 19 19 5"/></svg></button></div>'+
    '<form><button type="submit" class="gold">确定</button></form>';
  const heading=box.querySelector('h2'),form=box.querySelector('form');
  heading.textContent=title;
  heading.id=formId+'Title';
  form.id=formId;
  box.setAttribute('aria-labelledby',heading.id);
  box.querySelector('.head button').onclick=()=>box.close();
  function field(label,choices,id,value){
    const row=document.createElement('label'),select=document.createElement('select');
    if(id)select.id=id;
    for(const [v,text] of choices){
      const selected=v===value;
      select.add(new Option(text,typeof v==='boolean'?Number(v):v,selected,selected));
    }
    row.append(label,select);
    form.lastElementChild.before(row);
    return select;
  }
  return {form,field};
};
