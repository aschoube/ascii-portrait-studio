import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.ttf':'font/ttf'};
export async function startServer(port=4183){
  const server=http.createServer((request,response)=>{
    if(!['GET','HEAD'].includes(request.method)){response.writeHead(405).end();return;}
    let pathname;
    try{pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);}
    catch{response.writeHead(400).end();return;}
    if(pathname==='/')pathname='/index.html';
    if(pathname!=='/index.html'&&!['/src/','/public/'].some(prefix=>pathname.startsWith(prefix))){
      response.writeHead(404).end();return;
    }
    const file=path.resolve(root,'.'+pathname);
    const relative=path.relative(root,file);
    if(relative.startsWith('..')||path.isAbsolute(relative)||
      !(relative==='index.html'||relative.startsWith('src'+path.sep)||relative.startsWith('public'+path.sep))){
      response.writeHead(404).end();return;
    }
    fs.stat(file,(error,stat)=>{
      if(error||!stat.isFile()){response.writeHead(404).end();return;}
      response.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream',
        'Content-Length':stat.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      if(request.method==='HEAD'){response.end();return;}
      const stream=fs.createReadStream(file);stream.on('error',()=>response.destroy());stream.pipe(response);
    });
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {server,port:server.address().port};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {server,port}=await startServer(Number(process.env.PORT??4183));
  console.log(`ASCII Portrait Studio: http://127.0.0.1:${port}`);
  process.on('SIGTERM',()=>server.close());
}
