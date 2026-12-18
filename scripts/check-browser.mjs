import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {startServer,root} from './server.mjs';
import path from 'node:path';

const {server,port}=await startServer(0);
const browser=await chromium.launch({headless:true,
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{}),
  args:['--disable-background-networking','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1080,height:1500},acceptDownloads:true});
  const errors=[],requests=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>requests.push({url:request.url(),method:request.method()}));
  await page.goto(`http://127.0.0.1:${port}`);
  await page.waitForFunction(()=>window.__studio?.ready||window.__error,null,{timeout:30000});
  assert.equal(await page.locator('#status').evaluate(element=>element.classList.contains('error')),false);
  assert((await page.evaluate(()=>window.__studio.characters))>0);
  const fixture=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=240;c.height=360;
    const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,240,360);g.addColorStop(0,'#222');g.addColorStop(1,'#fff');
    x.fillStyle=g;x.fillRect(0,0,240,360);
    x.fillStyle='#fff';x.fillRect(60,70,120,120);x.clearRect(0,0,25,25);
    return c.toDataURL('image/png').split(',')[1];
  });
  const beforeUpload=requests.length;
  await page.locator('#photo').setInputFiles({name:'test-pattern.png',mimeType:'image/png',buffer:Buffer.from(fixture,'base64')});
  await page.waitForFunction(()=>window.__studio?.sourceWidth===240&&window.__studio?.sourceHeight===360);
  await page.waitForTimeout(3300);
  assert.equal(requests.length,beforeUpload,'Selecting an image must not send a network request');
  const stats=await page.evaluate(()=>window.__studio);
  assert(Math.abs(stats.columns*12/(stats.rows*20)-240/360)<.01);
  await page.locator('#portrait').scrollIntoViewIfNeeded();
  const bounds=await page.locator('#portrait').boundingBox();
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.waitForTimeout(180);
  assert((await page.evaluate(()=>window.__motion.displacement))>1,'Actual pointer input must create ripples');
  await page.waitForTimeout(2600);
  assert.equal(await page.evaluate(()=>window.__motion.displacement),0);
  const textDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Save text',exact:true}).click();
  const text=await fs.readFile(await (await textDownload).path(),'utf8');
  const lines=text.trimEnd().split('\n');
  assert.equal(lines.length,stats.rows);
  assert(lines[0].startsWith(' '),'Transparent corner must remain blank');
  assert(text.includes('@')||text.includes('M')||text.includes('W')||text.includes('#'));
  const pngDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Save PNG',exact:true}).click();
  const png=await fs.readFile(await (await pngDownload).path());
  assert.equal(png.subarray(1,4).toString(),'PNG');
  assert.equal(png.readUInt32BE(16),stats.columns*12);
  assert.equal(png.readUInt32BE(20),stats.rows*20);
  await page.locator('#crop').selectOption('square');
  await page.waitForFunction(()=>window.__studio?.crop.width===window.__studio?.crop.height);
  await page.getByRole('button',{name:'Clear photo',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.__studio.ready),false);
  await page.locator('#photo').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
  await page.waitForFunction(()=>document.querySelector('#status').classList.contains('error'));
  await page.getByRole('button',{name:'Load demo',exact:true}).click();
  await page.waitForFunction(()=>window.__studio?.ready);
  await page.waitForTimeout(3300);
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  assert(requests.every(request=>request.url.startsWith(`http://127.0.0.1:${port}/`)&&request.method==='GET'));
  await fs.mkdir(path.join(root,'reports'),{recursive:true});
  await fs.writeFile(path.join(root,'reports/browser.json'),JSON.stringify({
    arbitraryUpload:true,noImageNetworkRequests:true,realHover:true,settled:true,
    pngSize:[stats.columns*12,stats.rows*20],textRows:lines.length,
    exportedPngSha256:createHash('sha256').update(png).digest('hex'),
    invalidImageHandled:true,clearPhoto:true,mobileLayout:true},null,2));
  console.log('Arbitrary upload, local-only processing, real hover, PNG/text exports, crop, errors and mobile layout passed.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
