'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(require.resolve('../../release/public/mahjong/tiles.js'),'utf8'),{window});
module.exports=window.MJTiles;
