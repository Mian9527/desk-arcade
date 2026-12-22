'use strict';
// A meld is either an explicit list of tiles or a compact kind + first tile.
function meldFaces(groups,face){
  return groups.flatMap(m=>{
    const list=m.tiles||m.a||(Array.isArray(m)?m:null);
    if(Array.isArray(list))return list.map(t=>face(t));
    const start=m.t??m.tile,kind=m.kind||m.type||m.k;
    if(!Number.isInteger(start))return [];
    if(['chi','吃','c'].includes(kind))return [start,start+1,start+2].map(t=>face(t));
    if(['pong','peng','碰','p'].includes(kind))return Array(3).fill(face(start));
    return Array(4).fill(face(start));
  });
}
if(typeof module!=='undefined')module.exports=meldFaces;
