'use strict';
importScripts('engine.js','brain.js');
self.onmessage=({data})=>self.postMessage(Brain.choose(data.g,data.level,data.history));
