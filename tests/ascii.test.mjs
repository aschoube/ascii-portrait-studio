import test from 'node:test';
import assert from 'node:assert/strict';
import {cropRectangle,gridSize,mapPixels,CELL_WIDTH,CELL_HEIGHT} from '../src/ascii.js';
import {displacement} from '../src/ripple.js';

const palette=[{char:' ',density:0},{char:'.',density:.5},{char:'#',density:1}];
test('arbitrary source pixels choose measured glyphs; alpha remains empty when inverted',()=>{
  const pixels=new Uint8ClampedArray([0,0,0,255,128,128,128,255,255,255,255,255,255,255,255,0]);
  const plain=mapPixels(pixels,4,1,palette,{gamma:1});
  assert.equal(plain.text,' .# \n');assert.equal(plain.particles.length,2);
  assert.equal(mapPixels(pixels,4,1,palette,{gamma:1,invert:true}).text,'#.  \n');
});
test('landscape and portrait grids preserve cell-adjusted aspect without default crop',()=>{
  for(const [width,height] of [[900,1200],[1600,900],[800,800],[100,4000]]){
    assert.deepEqual(cropRectangle(width,height),{x:0,y:0,width,height});
    const {columns,rows}=gridSize(width,height);
    assert(rows<=300&&columns<=220);
    assert(Math.abs(columns*CELL_WIDTH/(rows*CELL_HEIGHT)-width/height)<.02);
  }
  assert.deepEqual(cropRectangle(1200,800,'square'),{x:200,y:0,width:800,height:800});
  assert.deepEqual(cropRectangle(1200,800,'portrait'),{x:280,y:0,width:640,height:800});
});
test('invalid grids and brightness fail rather than silently producing corrupt output',()=>{
  assert.throws(()=>mapPixels(new Uint8ClampedArray(3),1,1,palette));
  assert.throws(()=>mapPixels(new Uint8ClampedArray(4),1,1,palette,{gamma:0}));
  assert.throws(()=>gridSize(0,100));
});
test('pointer ripples are local, bounded and restore exact positions',()=>{
  const waves=[{x:50,y:50,time:1}];
  assert(Math.abs(displacement(100,50,1.25,waves).x)>1);
  assert.deepEqual(displacement(100,50,4,waves),{x:0,y:0});
  for(let time=1;time<3.4;time+=.02){
    const offset=displacement(100,75,time,Array.from({length:50},()=>waves[0]));
    assert(Math.hypot(offset.x,offset.y)<=26.00001);
  }
});
