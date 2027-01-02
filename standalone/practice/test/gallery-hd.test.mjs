import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gallerySource} from '../icon-atlas.mjs'
import {album} from '../ui.mjs'
import {altIds,deriveCollection} from '../collection.mjs'

const limits={hdPerk:'24',hdGear:'65'}
function sources(tab,entry,awards=[],variant){
  const html=album({tab,entry,variant,earned:new Set(),collection:deriveCollection([{mode:'tour',phase:'end',awards}])})
  const detail=html.split('data-act="zoomArt"')[1].split('</button>')[0]
  return Array.from(detail.matchAll(/data-([a-z-]+)="(\d+)"/g),([,key,id])=>
    gallerySource({[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:id},limits)).filter(Boolean)
}

test('图鉴弹窗按可见条目加载独立图，保留两种羁绊来源与武器双层',()=>{
  for(const [tab,kind,count] of [[0,'profile',42],[1,'trait',12],[2,'perk',106],[3,'gear',65],[5,'duet',38],[6,'weapon',58]]){
    for(let id=0;id<count;id++){
      const urls=sources(tab,id)
      const ext=kind==='gear'||(kind==='perk'&&id<24)?'png':'webp'
      assert.equal(urls.at(-1),'art/full-'+kind+'-'+id+'.'+ext)
      if(tab===6&&id<42)assert.equal(urls[0],'art/full-profile-'+id+'.webp')
    }
  }
  assert.equal(gallerySource({print:'54'},limits),undefined)
  assert.equal(gallerySource({profile:'0'},{}),undefined)
})

test('卡册与异画共用原图，未解锁时只取头像',()=>{
  for(const [i,id] of altIds.entries()){
    assert.deepEqual(sources(9,0,[],id),['art/full-profile-'+id+'.webp'])
    const awards=['card:'+id+':4']
    for(const tab of [8,9])assert.deepEqual(sources(tab,id,awards,id),['art/full-parallel-'+i+'.webp'])
  }
})
