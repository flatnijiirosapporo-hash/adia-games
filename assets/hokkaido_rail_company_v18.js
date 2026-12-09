window.HOKKAIDO_COMPANY_ENGINE_FACTORY=function makeCompanyEngine(routes,vehicles){
"use strict";
const byRoute=new Map(routes.map(r=>[r.id,r])),byVehicle=new Map(vehicles.map(v=>[v.id,v]));
const initialCash=3000,MAX_FLEET=50,MAX_LEVEL=3;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const int=(v,lo,hi,fallback=lo)=>Number.isFinite(Number(v))?clamp(Math.floor(Number(v)),lo,hi):fallback;
const money=n=>Math.round(n);
const news=[{"name":"通常営業","icon":"🚉","days":2,"p":1,"c":1,"e":1,"b":1},{"name":"燃料・電力価格高騰","icon":"⚡","days":3,"p":1,"c":1,"e":1.65,"b":1},{"name":"観光シーズン到来","icon":"🎿","days":3,"p":1.65,"c":1,"e":1,"b":1},{"name":"競合バス会社の増便","icon":"🚌","days":4,"p":0.65,"c":1,"e":1,"b":1},{"name":"大口貨物輸送需要","icon":"📦","days":3,"p":1,"c":1.8,"e":1,"b":1},{"name":"建設資材の値上がり","icon":"🏗️","days":3,"p":1,"c":1,"e":1,"b":1.4},{"name":"冬の観光と暖房費増加","icon":"❄️","days":4,"p":1.35,"c":0.9,"e":1.4,"b":1.15}];
function market(s){const x=s.market||{id:0,left:2};return {...news[x.id],id:x.id,left:x.left}}
function nextMarket(s,rng=Math.random){if(s.market.left>1){s.market.left--;return}const ids=news.map((_,i)=>i).filter(i=>i!==s.market.id),id=ids[Math.min(ids.length-1,Math.floor(rng()*ids.length))];s.market={id,left:news[id].days}}
const kind=r=>r.id==="shinkansen"?"shinkansen":r.id==="sapporo-tram"?"sapporo-tram":r.id.startsWith("hakodate-tram-")?"hakodate-tram":r.railType==="subway"||/^sapporo-(namboku|tozai|toho)$/.test(r.id)?"subway":"rail";
const compatible=(v,r)=>!!v&&!!r&&v.type===kind(r);
const hav=(a,b)=>{const rad=Math.PI/180,x=(b[0]-a[0])*rad,y=(b[1]-a[1])*rad;const z=Math.sin(x/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(y/2)**2;return 6371*2*Math.asin(Math.sqrt(clamp(z,0,1)))};
const meta=new Map(routes.map(r=>{let ds=[0];for(let i=1;i<r.path.length;i++)ds.push(ds.at(-1)+hav(r.path[i-1],r.path[i]));return [r.id,{dist:r.checkpoints.map(p=>ds[p.at]),total:ds.at(-1)}]}));
function newState(name="にじフラ鉄道"){return {version:1,name:String(name).trim().slice(0,30)||"にじフラ鉄道",cash:initialCash,day:1,nextId:1,progress:{},facilities:{},fleet:[],log:[],last:null,totals:{passengers:0,cargo:0,revenue:0,expenses:0},grantUsed:false,trust:100,incidentPeriods:0,market:{id:0,left:2},maintenanceTotal:0}}
function n(s,r){return int(s.progress[r.id],0,r.checkpoints.length,0)}
function facility(s,r){const f=s.facilities[r.id]||{};return {level:int(f.level,0,MAX_LEVEL,0),depot:!!f.depot}}
function km(r,count){return count>1?Math.max(0,meta.get(r.id).dist[count-1]-meta.get(r.id).dist[0]):0}
function normalise(raw){
 if(!raw||typeof raw!=="object")return newState();
 const s=newState(raw.name);s.cash=int(raw.cash,-1000000000,1000000000,initialCash);s.day=int(raw.day,1,100000,1);s.grantUsed=raw.grantUsed===true;s.trust=int(raw.trust,35,100,100);s.incidentPeriods=int(raw.incidentPeriods,0,99,0);const mid=int(raw.market?.id,0,news.length-1,0);s.market={id:mid,left:int(raw.market?.left,1,news[mid].days,news[mid].days)};s.maintenanceTotal=int(raw.maintenanceTotal,0,1e12,0);
 const progress=raw.progress&&typeof raw.progress==="object"?raw.progress:{},fac=raw.facilities&&typeof raw.facilities==="object"?raw.facilities:{};
 for(const r of routes){const count=int(progress[r.id],0,r.checkpoints.length,0);if(count)s.progress[r.id]=count;const f=fac[r.id];if(count>=2&&f&&typeof f==="object"){const level=int(f.level,0,MAX_LEVEL,0),depot=f.depot===true;if(level||depot)s.facilities[r.id]={level,depot}}}
 const used=new Set();for(const u of Array.isArray(raw.fleet)?raw.fleet:[]){if(s.fleet.length>=MAX_FLEET||!u||!byVehicle.has(u.model))continue;const id=int(u.id,1,1000000000,0);if(!id||used.has(id))continue;used.add(id);const r=byRoute.get(u.route);const v=byVehicle.get(u.model);s.fleet.push({id,model:u.model,route:compatible(v,r)&&n(s,r)>=2?r.id:"",fare:int(u.fare,5,80,20),trips:int(u.trips,1,4,2),active:u.active!==false,condition:int(u.condition,0,100,100)})}
 s.nextId=Math.max(int(raw.nextId,1,1000000000,1),...s.fleet.map(x=>x.id+1));
 const t=raw.totals||{};for(const k of Object.keys(s.totals))s.totals[k]=int(t[k],0,1e12,0);
 s.log=(Array.isArray(raw.log)?raw.log:[]).filter(l=>l&&Number.isFinite(l.day)&&Number.isFinite(l.revenue)&&Number.isFinite(l.expenses)&&Number.isFinite(l.profit)&&Number.isFinite(l.balance)).slice(0,30).map(l=>({day:l.day,revenue:l.revenue,expenses:l.expenses,profit:l.profit,balance:l.balance,passengers:int(l.passengers,0,1e9),cargo:int(l.cargo,0,1e9)}));
 const last=raw.last;if(last&&typeof last==="object"&&Number.isFinite(last.day)&&Number.isFinite(last.profit))s.last={day:last.day,revenue:int(last.revenue,0,1e9),expenses:int(last.expenses,0,1e9),profit:int(last.profit,-1e9,1e9),passengers:int(last.passengers,0,1e9),cargo:int(last.cargo,0,1e9),network:int(last.network,0,1e9),wages:int(last.wages,0,1e9),energy:int(last.energy,0,1e9),depot:int(last.depot,0,1e9),details:(Array.isArray(last.details)?last.details:[]).filter(x=>x&&byRoute.has(x.route)&&byVehicle.has(x.model)).slice(0,MAX_FLEET).map(x=>({route:x.route,model:x.model,id:int(x.id,1,1e9),trips:int(x.trips,1,4),riders:int(x.riders,0,1e9),cargo:int(x.cargo,0,1e9),revenue:int(x.revenue,0,1e9),cost:int(x.cost,0,1e9)}))};
 return s;
}
function nextCost(r,index){if(index<0||index>=r.checkpoints.length)return 0;if(index===0)return 80;const dist=meta.get(r.id).dist;return 65+Math.ceil(Math.max(0,dist[index]-dist[index-1])*7)}
function buildQuote(s,r,count=1){let built=n(s,r),end=Math.min(r.checkpoints.length,built+int(count,1,r.checkpoints.length,1)),cost=0;for(let i=built;i<end;i++)cost+=nextCost(r,i);return {count:end-built,end,cost:Math.ceil(cost*market(s).b),km:km(r,end)}}
function fail(message){return {ok:false,message}}
function buyBuild(s,id,count=1){const r=byRoute.get(id);if(!r)return fail("路線がありません。");const q=buildQuote(s,r,count);if(!q.count)return fail("すでに全区間が完成しています。");if(s.cash<q.cost)return fail("建設資金が足りません。");s.cash-=q.cost;s.progress[id]=q.end;return {ok:true,message:q.count+"地点を建設しました。",...q}}
function vehicleSpec(v){let price=520,capacity=34,wage=18,energy=.8;
 if(v.kind==="蒸気機関車"){price=420;capacity=26;wage=24;energy=1.2}
 else if(v.kind==="貨物機関車"){price=690;capacity=35;wage=26;energy=1.1}
 else if(v.kind.includes("特急")){price=880;capacity=65;wage=26;energy=1.15}
 else if(v.type==="shinkansen"){price=1350;capacity=100;wage=40;energy=1.8}
 else if(v.type==="subway"){price=750;capacity=76;wage=23;energy=.9}
 else if(v.type.includes("tram")){price=460;capacity=40;wage=16;energy=.55}
 else if(v.kind.includes("電車")){price=660;capacity=60;wage=22;energy=.85}
 return {price,capacity,wage,energy,freight:v.kind==="貨物機関車"}}
function buyVehicle(s,model){const v=byVehicle.get(model);if(!v)return fail("車両がありません。");if(s.fleet.length>=MAX_FLEET)return fail("保有上限は50編成です。");const price=vehicleSpec(v).price;if(s.cash<price)return fail("購入資金が足りません。");const id=s.nextId++;s.cash-=price;s.fleet.push({id,model,route:"",fare:20,trips:2,active:true,condition:100});return {ok:true,id,message:v.name+"を購入しました。"}}
function sellVehicle(s,id){const i=s.fleet.findIndex(u=>u.id===id);if(i<0)return fail("車両がありません。");const v=byVehicle.get(s.fleet[i].model),refund=Math.floor(vehicleSpec(v).price*.5*(.3+.7*(s.fleet[i].condition??100)/100));s.cash+=refund;s.fleet.splice(i,1);return {ok:true,message:refund+"Gで売却しました。"}}
function assign(s,id,patch){const u=s.fleet.find(x=>x.id===id);if(!u)return fail("車両がありません。");const r=byRoute.get(patch.route),v=byVehicle.get(u.model);if(patch.route!==undefined&&patch.route!==""&&(!compatible(v,r)||n(s,r)<2))return fail("対応する2地点以上の建設済み区間を選んでください。");if(patch.route!==undefined)u.route=patch.route;if(patch.fare!==undefined)u.fare=int(patch.fare,5,80,20);if(patch.trips!==undefined)u.trips=int(patch.trips,1,4,2);if(patch.active!==undefined)u.active=!!patch.active;return {ok:true,message:"運行設定を保存しました。"}}
function facilityQuote(s,r,type){const f=facility(s,r);if(n(s,r)<2)return null;if(type==="depot")return f.depot?null:400;if(type==="upgrade")return f.level>=MAX_LEVEL?null:180*(f.level+1);return null}
function upgrade(s,id,type){const r=byRoute.get(id);if(!r)return fail("路線がありません。");const price=facilityQuote(s,r,type);if(price===null)return fail("建設条件を満たしていません。");if(s.cash<price)return fail("設備資金が足りません。");const f=facility(s,r);if(type==="depot")f.depot=true;else f.level++;s.facilities[id]=f;s.cash-=price;return {ok:true,message:type==="depot"?"車両基地を建設しました。":"駅設備を強化しました。"}}
function serviceQuote(s,id){const u=s.fleet.find(t=>t.id===id);if(!u)return null;const condition=u.condition??100;if(condition>=100)return 0;const spec=vehicleSpec(byVehicle.get(u.model));return Math.ceil((100-condition)*spec.price*.009)}
function service(s,id){const u=s.fleet.find(t=>t.id===id),cost=serviceQuote(s,id);if(!u||!cost)return fail("整備の必要はありません。");if(s.cash<cost)return fail("整備費用が不足しています。");s.cash-=cost;u.condition=100;s.maintenanceTotal+=cost;s.totals.expenses+=cost;return {ok:true,message:"車両を整備しました。 −"+cost+"G"}}
function demand(s,r){const count=n(s,r),f=facility(s,r),length=km(r,count),urban=kind(r)==="rail"?1:kind(r)==="shinkansen"?1.45:2;return {passengers:Math.floor((24+count*11+Math.min(length,160)*.6)*urban*(1+f.level*.18)*((s.trust??100)/100)*(s.incidentPeriods>0?.85:1)*market(s).p),cargo:Math.floor((18+count*5+Math.min(length,180)*.25)*market(s).c)}}
function networkCost(s){let amount=0,depot=0;for(const r of routes){const c=n(s,r);if(!c)continue;const f=facility(s,r);amount+=Math.ceil(c*1.5+km(r,c)*.22+f.level*5);if(f.depot)depot+=6}return {amount,depot}}
function dayQuote(s){const {amount:network,depot}=networkCost(s);let revenue=0,wages=0,energy=0,passengers=0,cargo=0;const details=[];
 // A shared route-level demand pool prevents duplicate passenger counts when multiple trains operate.
 const pools=new Map();
 const units=[...s.fleet].sort((a,b)=>a.fare-b.fare||a.id-b.id);
 for(const u of units){const r=byRoute.get(u.route),v=byVehicle.get(u.model);if(!u.active||!compatible(v,r)||n(s,r)<2||(u.condition??100)<20)continue;
 const spec=vehicleSpec(v),f=facility(s,r),length=km(r,n(s,r));if(!pools.has(r.id))pools.set(r.id,demand(s,r));const pool=pools.get(r.id);const key=spec.freight?"cargo":"passengers";const priceFactor=clamp(1.25-u.fare/70,.16,1);
 const riders=Math.min(pool[key],Math.floor(spec.capacity*u.trips*(.5+.5*(u.condition??100)/100)),Math.floor(pool[key]*priceFactor));pool[key]-=riders;
 const rev=riders*u.fare,w=spec.wage*u.trips,eng=money((4+length*spec.energy)*u.trips*(f.depot?.8:1)*market(s).e*(1+(100-(u.condition??100))*.008));revenue+=rev;wages+=w;energy+=eng;
 if(spec.freight)cargo+=riders;else passengers+=riders;
 details.push({route:r.id,model:u.model,id:u.id,trips:u.trips,riders:spec.freight?0:riders,cargo:spec.freight?riders:0,revenue:rev,cost:w+eng})}
 const expenses=network+depot+wages+energy;return {day:s.day,revenue,expenses,profit:revenue-expenses,passengers,cargo,network,depot,wages,energy,details}
}
function nextDay(s){if(s.day>=100000)return fail("ゲーム内日数の上限です。");const d=dayQuote(s);s.cash+=d.profit;s.last=d;s.log.unshift({day:d.day,revenue:d.revenue,expenses:d.expenses,profit:d.profit,balance:s.cash,passengers:d.passengers,cargo:d.cargo});s.log=s.log.slice(0,30);for(const d0 of d.details){const u=s.fleet.find(x=>x.id===d0.id),r=byRoute.get(d0.route);if(u)u.condition=Math.max(0,(u.condition??100)-Math.max(1,Math.ceil(u.trips*(facility(s,r).depot?1.5:2.5))))}nextMarket(s);s.day++;s.incidentPeriods=Math.max(0,(s.incidentPeriods||0)-1);for(const k of ["passengers","cargo","revenue","expenses"])s.totals[k]+=d[k];return {ok:true,message:d.day+"日目の運行が終了しました。",...d}}
function support(s){if(s.grantUsed||s.cash>=500)return fail("資金500G未満で一度だけ利用できます。");s.cash+=Math.max(0,1500-s.cash);s.grantUsed=true;return {ok:true,message:"ゲーム内の再建支援で資金を1,500Gまで回復しました。"}}
function summary(s){let points=0,complete=0,lines=0,length=0;for(const r of routes){let c=n(s,r);points+=c;if(c===r.checkpoints.length)complete++;if(c>=2){lines++;length+=km(r,c)}}return {points,complete,lines,length,vehicles:s.fleet.length,active:s.fleet.filter(u=>u.active&&u.route).length}}
return {initialCash,MAX_FLEET,MAX_LEVEL,byRoute,byVehicle,kind,compatible,meta,newState,normalise,n,facility,km,buildQuote,buyBuild,vehicleSpec,buyVehicle,sellVehicle,assign,facilityQuote,upgrade,demand,dayQuote,nextDay,support,summary,market,service,serviceQuote};
};
