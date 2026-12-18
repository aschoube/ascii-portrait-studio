import test from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from '../scripts/server.mjs';

test('only public static assets are served; photos cannot be posted or private files read',async()=>{
  const {server,port}=await startServer(0);
  try{
    const base=`http://127.0.0.1:${port}`;
    assert.equal((await fetch(base+'/')).status,200);
    assert.equal((await fetch(base+'/public/demo.svg')).status,200);
    for(const name of ['/package.json','/.env','/inputs/photo.png','/src/%2e%2e%2fpackage.json']){
      assert.equal((await fetch(base+name)).status,404);
    }
    assert.equal((await fetch(base+'/',{method:'POST',body:'image'})).status,405);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
