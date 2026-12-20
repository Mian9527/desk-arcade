'use strict';
importScripts('engine.js');
self.onmessage=({data})=>self.postMessage(self.Xiangqi.respond(data));
