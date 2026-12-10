const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function engine(file='assets/hokkaido_rail_company_v31.js'){
  const context={window:{}};vm.createContext(context);
  vm.runInContext(fs.readFileSync(file,'utf8'),context);
  const routes=[{id:'test-line',name:'試験線',kind:'current',path:[[43,141],[43.01,141.01],[43.02,141.02]],checkpoints:[{name:'起点',at:0},{name:'中間',at:1},{name:'終点',at:2}]}];
  const vehicles=[{id:'diesel',name:'試験車',kind:'気動車',type:'rail'}];
  return context.window.HOKKAIDO_COMPANY_ENGINE_FACTORY(routes,vehicles);
}
function operating(e){const s=e.newState();s.cash=20000;e.buyBuild(s,'test-line',3);e.buyVehicle(s,'diesel');e.assign(s,1,{route:'test-line'});return s;}
for(const host of ['hokkaido_rail_company.html','hokkaido_rail_cab.html']){
 test(host+' loads regional engine with suspension-aware cab eligibility',()=>{
   const html=fs.readFileSync(host,'utf8');
   const file=[...html.matchAll(/<script[^>]+src="([^"?]+)/g)].map(m=>m[1]).find(p=>/company_v\d+\.js/.test(p));
   const e=engine(file),s=operating(e);
   assert.equal(typeof e.develop,'function');
   assert.equal(e.setSuspended(s,'test-line',true).ok,true);
   assert.equal(e.eligibleCab(s,s.fleet[0]),false);
 });
}
test('legacy save retains money, fleet, progress and company identity after migration',()=>{
 const old=engine('assets/hokkaido_rail_company_v30.js'),raw=operating(old),e=engine();
 delete raw.regions;const s=e.normalise(JSON.parse(JSON.stringify(raw)));
 assert.equal(s.cash,raw.cash);assert.equal(s.companyId,raw.companyId);assert.equal(JSON.stringify(s.progress),JSON.stringify(raw.progress));
 assert.equal(s.fleet[0].model,'diesel');assert.equal(e.region(s,e.byRoute.get('test-line')).stations.length,3);
 assert.equal(e.develop(s,'test-line',0,'housing').ok,true);
 const restored=e.normalise(JSON.parse(JSON.stringify(s)));assert.equal(e.region(restored,e.byRoute.get('test-line')).stations[0].housing,1);
});
test('development charges exactly once and rejects funds, upper level and suspension',()=>{
 const e=engine(),s=operating(e),cash=s.cash;
 for(let i=0;i<3;i++)assert.equal(e.develop(s,'test-line',0,'housing').ok,true);
 assert.equal(s.cash,cash-1080);assert.equal(e.develop(s,'test-line',0,'housing').ok,false);
 s.cash=0;assert.equal(e.develop(s,'test-line',1,'commerce').ok,false);
 s.cash=1000;e.setSuspended(s,'test-line',true);assert.equal(e.develop(s,'test-line',1,'tourism').ok,false);
 assert.equal(s.fleet[0].route,'test-line');assert.equal(s.progress['test-line'],3);
 assert.equal(e.setSuspended(s,'test-line',false).ok,true);assert.equal(s.cash,905);
});
test('manual receipt survives reload, rejects duplicate and settles remaining trips only',()=>{
 const e=engine();let s=operating(e);const c=e.cabContext(s,1);
 const receipt={...c,id:'receipt-test-0001',from:0,to:1,initial:20,boarded:0,score:90};
 const q=e.quoteCab(s,receipt);assert.equal(q.ok,true);assert.equal(e.applyCab(s,receipt).ok,true);
 s=e.normalise(JSON.parse(JSON.stringify(s)));assert.equal(e.applyCab(s,receipt).ok,false);
 assert.equal(e.remainingTrips(s,s.fleet[0]),1);assert.equal(e.setSuspended(s,'test-line',true).ok,false);
 const auto=e.dayQuote(s);e.nextDay(s);assert.equal(s.last.revenue,auto.revenue+q.revenue);
 assert.equal(e.stationRanking(s).reduce((n,x)=>n+x.users,0),s.last.passengers);
 assert.equal(e.routeAnalysis(s)[0].last.revenue,s.last.revenue);
});
test('regional support can be claimed once, and seasons cycle each seven days',()=>{
 const e=engine(),s=operating(e);for(let i=0;i<3;i++)e.nextDay(s);
 assert.equal(e.claimRegion(s,'test-line','support').ok,true);assert.equal(e.claimRegion(s,'test-line','support').ok,false);
 s.day=1;assert.equal(e.season(s).name,'春');s.day=8;assert.equal(e.season(s).name,'夏');s.day=29;assert.equal(e.season(s).name,'春');
});
