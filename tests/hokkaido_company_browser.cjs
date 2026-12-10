// Run with Playwright installed: node tests/hokkaido_company_browser.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream');res.end(data);});
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('https://**/*',r=>r.abort());
 const base='http://127.0.0.1:'+server.address().port;
 await page.goto(base+'/hokkaido_rail_company.html?slot=1');
 await page.evaluate(()=>{
  const e=window.HOKKAIDO_COMPANY_ENGINE_FACTORY(window.HOKKAIDO_RAIL_DATA.routes,window.HOKKAIDO_RAIL_FLEET.fleet),s=e.newState('回帰試験鉄道');
  s.cash=100000;const r=window.HOKKAIDO_RAIL_DATA.routes.find(r=>e.kind(r)==='rail'&&r.checkpoints.length>=3);
  e.buyBuild(s,r.id,3);const v=window.HOKKAIDO_RAIL_FLEET.fleet.find(v=>e.compatible(v,r)&&!e.vehicleSpec(v).freight);
  e.buyVehicle(s,v.id);e.assign(s,1,{route:r.id});
  localStorage.setItem('nijifla_hokkaido_company_v5_1',JSON.stringify(s));
 });
 await page.reload();
 assert.equal(await page.locator('#regionDevelopment').count(),1,'regional development UI must be connected');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nijifla_hokkaido_company_v5_1')));
 const before=await saved();
 await page.locator('[data-develop="housing"]').click();
 let after=await saved();assert.equal(after.cash,before.cash-180);assert.equal(after.regions[Object.keys(before.progress)[0]].stations[0].housing,1);
 assert.equal(await page.locator('#cityMap [data-building="housing"]').count()>0,true);
 await page.reload();assert.equal((await saved()).cash,after.cash);
 await page.locator('#regionStation').focus();
 await page.locator('#regionStation').selectOption('1');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'regionStation','station navigation retains keyboard focus');
 await page.locator('[data-develop="commerce"]').click();
 after=await saved();assert.equal(after.regions[Object.keys(before.progress)[0]].stations[1].commerce,1);
 await page.locator('#regionSuspend').click();
 assert.equal((await saved()).regions[Object.keys(before.progress)[0]].suspended,true);
 assert.equal(await page.locator('[data-develop="housing"]').isDisabled(),true);
 assert.equal(await page.getByRole('button',{name:'この車両で運転',exact:true}).isDisabled(),true);
 await page.locator('#regionSuspend').click();
 // Direct engine settlement avoids the unrelated learning-question gate; reload checks real UI integration.
 await page.evaluate(()=>{const key='nijifla_hokkaido_company_v5_1',e=window.HOKKAIDO_COMPANY_ENGINE_FACTORY(window.HOKKAIDO_RAIL_DATA.routes,window.HOKKAIDO_RAIL_FLEET.fleet),s=e.normalise(JSON.parse(localStorage.getItem(key)));e.nextDay(s);localStorage.setItem(key,JSON.stringify(s));});
 await page.reload();assert.ok(await page.locator('#stationRanking tbody tr').count()>0);assert.ok(await page.locator('#routeAnalysis').innerText());
 await page.locator('.rs-settings > summary').click();
 await page.locator('#slot').selectOption('2');assert.equal(await page.locator('#regionStation option').count(),0);
 await page.locator('#slot').selectOption('1');assert.ok(await page.locator('#regionStation option').count()>0);
 const priorFailure=await saved();
 await page.evaluate(()=>{window.originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Test quota failure','QuotaExceededError');};});
 await page.locator('[data-develop="housing"]').click();
 assert.deepEqual(await saved(),priorFailure,'failed storage write must not charge money or retain development');
 assert.match(await page.locator('#status').innerText(),/取り消しました/);
 await page.evaluate(()=>{Storage.prototype.setItem=window.originalSetItem;});
 // Concurrent save from another company tab must win; the stale action is rolled back.
 await page.evaluate(()=>{const key='nijifla_hokkaido_company_v5_1',s=JSON.parse(localStorage.getItem(key));s.cash+=123;localStorage.setItem(key,JSON.stringify(s));});
 await page.locator('[data-develop="housing"]').click();
 assert.equal((await saved()).cash,priorFailure.cash+123);assert.match(await page.locator('#status').innerText(),/取り消しました/);
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'no mobile page overflow');
 if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.locator('#regionDevelopment').screenshot({path:path.join(process.env.SCREENSHOT_DIR,'hokkaido-city-mobile.png')});}
 await page.setViewportSize({width:1280,height:900});
 if(process.env.SCREENSHOT_DIR)await page.locator('#regionDevelopment').screenshot({path:path.join(process.env.SCREENSHOT_DIR,'hokkaido-city-desktop.png')});
 await page.getByRole('button',{name:'この車両で運転',exact:true}).click();await page.waitForURL('**/hokkaido_rail_cab.html?**');
 assert.equal(await page.evaluate(()=>typeof window.HOKKAIDO_COMPANY_ENGINE_FACTORY(window.HOKKAIDO_RAIL_DATA.routes,window.HOKKAIDO_RAIL_FLEET.fleet).develop),'function');
 assert.deepEqual(errors,[]);console.log('PASS: development, saving/reload, keyboard station selection, suspension/revival, rankings, slots, storage failure rollback, concurrent save rejection, mobile layout, cab navigation; no page errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
