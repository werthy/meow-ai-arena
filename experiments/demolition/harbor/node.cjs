'use strict';
const kit=require('node:fs').existsSync(__dirname+'/kit.min.js');
for(const f of ['kit.min','world','contract'])require((kit?'./':'../street3d/')+f+'.js');
require(kit?'./engine.js':'../tour/engine.js');
for(const f of ['scenes','referee'])require((kit?'./':'../festival/')+f+'.js');
for(const f of ['maps','tools','ships','simulate'])require('./'+f+'.js');
module.exports=Port;
