import {CELL_WIDTH,CELL_HEIGHT,CANDIDATES,cropRectangle,gridSize,mapPixels} from './ascii.js';
import {displacement} from './ripple.js';

const $=selector=>document.querySelector(selector);
const canvas=$('#portrait'),context=canvas.getContext('2d',{alpha:false});
let source=null,palette=[],atlas=null,art=null,start=0,waves=[],lastWave=0,loadId=0,view=null;
let sourceLabel='',lastMotion=0,rebuildTimer=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};

function status(text,error=false){$('#status').textContent=text;$('#status').classList.toggle('error',error);}
function createCanvas(width,height){return Object.assign(document.createElement('canvas'),{width,height});}

async function makeAtlas(){
  await document.fonts.load('18px Glyph');
  palette=Array.from(new Set(CANDIDATES)).map(char=>{
    const tile=createCanvas(CELL_WIDTH,CELL_HEIGHT),ctx=tile.getContext('2d');
    ctx.font='18px Glyph';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
    ctx.fillText(char,CELL_WIDTH/2,CELL_HEIGHT/2);
    const pixels=ctx.getImageData(0,0,CELL_WIDTH,CELL_HEIGHT).data;
    let ink=0;for(let i=3;i<pixels.length;i+=4)ink+=pixels[i];
    return {char,density:ink,tile};
  }).sort((a,b)=>a.density-b.density);
  const maximum=palette.at(-1).density;
  palette.forEach(glyph=>glyph.density/=maximum);
  atlas=createCanvas(palette.length*CELL_WIDTH,CELL_HEIGHT);
  const ctx=atlas.getContext('2d');
  palette.forEach((glyph,index)=>ctx.drawImage(glyph.tile,index*CELL_WIDTH,0));
}

function generate(){
  if(!source||!atlas)return;
  const crop=cropRectangle(source.width,source.height,$('#crop').value);
  const size=gridSize(crop.width,crop.height,Number($('#columns').value));
  const sample=createCanvas(size.columns,size.rows),ctx=sample.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,crop.x,crop.y,crop.width,crop.height,0,0,size.columns,size.rows);
  art=mapPixels(ctx.getImageData(0,0,size.columns,size.rows).data,size.columns,size.rows,palette,{
    gamma:Number($('#gamma').value),invert:$('#invert').checked});
  start=performance.now()/1000;waves=[];
  for(const id of ['png','text','replay'])$('#'+id).disabled=false;
  $('#stats').textContent=`${art.columns} × ${art.rows} · ${art.particles.length.toLocaleString()} characters`;
  status(`${sourceLabel} · generated locally. Move over the finished artwork for ripples.`);
  window.__studio={columns:art.columns,rows:art.rows,characters:art.particles.length,
    sourceWidth:source.width,sourceHeight:source.height,crop,ready:true};
}

async function loadPhoto(file){
  const id=++loadId;
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp','image/avif','image/bmp'].includes(file.type)){
    status('Choose a JPEG, PNG, WebP, AVIF or BMP image.',true);return;
  }
  if(file.size>30*1024*1024){status('Please choose an image smaller than 30 MB.',true);return;}
  status('Reading your image locally…');
  let bitmap;
  try{
    bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
    if(id!==loadId){bitmap.close();return;}
    if(bitmap.width*bitmap.height>40_000_000)throw Error('Please resize this image below 40 megapixels.');
    source?.close?.();source=bitmap;bitmap=null;sourceLabel='Your photo';
    generate();
  }catch(error){bitmap?.close();if(id===loadId)status(error.message||'This image could not be decoded.',true);}
}

async function demo(){
  const id=++loadId;status('Loading the non-personal demo…');
  try{
    const image=new Image();image.src=new URL('../public/demo.svg',import.meta.url).href;
    await image.decode();
    if(id!==loadId)return;
    source?.close?.();source=image;sourceLabel='Procedural landscape demo';generate();
  }catch{if(id===loadId)status('The demo could not load. Choose your own photo instead.',true);}
}

function clear(){
  loadId++;clearTimeout(rebuildTimer);source?.close?.();source=null;art=null;waves=[];
  $('#photo').value='';$('#stats').textContent='';
  for(const id of ['png','text','replay'])$('#'+id).disabled=true;
  window.__studio={ready:false};status('Photo cleared from the app. Choose another image to begin.');
}

function draw(time){
  context.fillStyle='#000';context.fillRect(0,0,canvas.width,canvas.height);
  lastMotion=0;
  if(art){
    const age=time-start,fit=Math.min((canvas.width-70)/(art.columns*CELL_WIDTH),(canvas.height-70)/(art.rows*CELL_HEIGHT));
    view={scale:fit,x:(canvas.width-art.columns*CELL_WIDTH*fit)/2,y:(canvas.height-art.rows*CELL_HEIGHT*fit)/2};
    waves=waves.filter(wave=>time-wave.time<2.4);
    context.save();context.translate(view.x,view.y);context.scale(fit,fit);
    for(const particle of art.particles){
      const phase=reduced.matches?1:smooth((age-particle.birth)/.7);
      if(phase<=0)continue;
      const x=particle.x*CELL_WIDTH,y=particle.y*CELL_HEIGHT;
      const offset=$('#ripples').checked&&!reduced.matches?displacement(x,y,time,waves):{x:0,y:0};
      const drift=(1-phase)*80;
      lastMotion=Math.max(lastMotion,Math.hypot(offset.x,offset.y));
      context.globalAlpha=phase;
      context.drawImage(atlas,particle.index*CELL_WIDTH,0,CELL_WIDTH,CELL_HEIGHT,
        x+Math.cos(particle.seed*12)*drift+offset.x,y-drift+offset.y,CELL_WIDTH,CELL_HEIGHT);
    }
    context.restore();context.globalAlpha=1;
  }
  window.__motion={displacement:lastMotion};
  requestAnimationFrame(now=>draw(now/1000));
}

function move(event){
  if(!art||!view||performance.now()/1000-start<3||!$('#ripples').checked||reduced.matches)return;
  const rect=canvas.getBoundingClientRect();
  const scale=Math.min(rect.width/canvas.width,rect.height/canvas.height);
  const left=rect.left+(rect.width-canvas.width*scale)/2,top=rect.top+(rect.height-canvas.height*scale)/2;
  const px=(event.clientX-left)/scale,py=(event.clientY-top)/scale;
  if(px<0||py<0||px>canvas.width||py>canvas.height)return;
  const time=performance.now()/1000;
  if(time-lastWave<.06)return;
  waves.push({x:(px-view.x)/view.scale,y:(py-view.y)/view.scale,time});
  waves=waves.slice(-40);lastWave=time;
}

function download(blob,name){
  if(!blob){status('The image export failed. Try a lower detail setting.',true);return;}
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('#png').addEventListener('click',()=>{
  if(!art)return;
  const output=createCanvas(art.columns*CELL_WIDTH,art.rows*CELL_HEIGHT),ctx=output.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,output.width,output.height);
  for(const p of art.particles)ctx.drawImage(atlas,p.index*CELL_WIDTH,0,CELL_WIDTH,CELL_HEIGHT,p.x*CELL_WIDTH,p.y*CELL_HEIGHT,CELL_WIDTH,CELL_HEIGHT);
  output.toBlob(blob=>download(blob,'ascii-portrait.png'),'image/png');
});
$('#text').addEventListener('click',()=>{if(art)download(new Blob([art.text],{type:'text/plain;charset=utf-8'}),'ascii-portrait.txt');});
$('#photo').addEventListener('change',event=>loadPhoto(event.target.files[0]));
$('#demo').addEventListener('click',demo);
$('#clear').addEventListener('click',clear);
$('#replay').addEventListener('click',()=>{start=performance.now()/1000;waves=[];});
canvas.addEventListener('pointermove',move);
canvas.addEventListener('pointerdown',move);
for(const id of ['columns','gamma','invert','crop']){
  $('#'+id).addEventListener('input',()=>{
    $('#columns-value').value=$('#columns').value;$('#gamma-value').value=$('#gamma').value;
    clearTimeout(rebuildTimer);rebuildTimer=setTimeout(generate,100);
  });
}
$('#ripples').addEventListener('change',()=>{waves=[];});
document.addEventListener('dragover',event=>{event.preventDefault();document.body.classList.add('dragging');});
document.addEventListener('dragleave',event=>{if(!event.relatedTarget)document.body.classList.remove('dragging');});
document.addEventListener('drop',event=>{event.preventDefault();document.body.classList.remove('dragging');loadPhoto(event.dataTransfer.files[0]);});

try{
  await makeAtlas();
  $('#source').textContent=mapPixels.toString();
  draw(performance.now()/1000);
  if(source)generate();
  else if(loadId===0)await demo();
}catch(error){status(error.message,true);window.__error=error.message;}
