import fs from 'node:fs/promises';
import path from 'node:path';
import {root} from './server.mjs';

await fs.mkdir(path.join(root,'dist'),{recursive:true});
for(const name of ['index.html','src','public','LICENSE','licenses']){
  await fs.cp(path.join(root,name),path.join(root,'dist',name),{recursive:true});
}
console.log('Static app built in dist/. No input photos or generated outputs are included.');
