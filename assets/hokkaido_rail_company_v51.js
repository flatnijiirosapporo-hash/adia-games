window.HOKKAIDO_COMPANY_ENGINE_FACTORY=function makeCompanyEngine(routes,vehicles){
"use strict";
const byRoute=new Map(routes.map(r=>[r.id,r])),byVehicle=new Map(vehicles.map(v=>[v.id,v]));
const initialCash=3000,MAX_FLEET=50,MAX_LEVEL=3;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const int=(v,lo,hi,fallback=lo)=>Number.isFinite(Number(v))?clamp(Math.floor(Number(v)),lo,hi):fallback;
const money=n=>Math.round(n);
const uid=()=>typeof globalThis.crypto?.randomUUID==="function"?globalThis.crypto.randomUUID():"g-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2);
const validId=x=>typeof x==="string"&&/^[a-zA-Z0-9-]{12,90}$/.test(x);
const emptyManual=day=>({day,units:{},routes:{},accounts:{},revenue:0,expenses:0,passengers:0,energy:0,wages:0,incident:0,cancelled:0,alternative:0});
const nonneg=(x,max=1e12)=>int(x,0,max,0);
function cleanManual(raw,day){const m=emptyManual(day);if(!raw||raw.day!==day)return m;for(const k of ["revenue","expenses","passengers","energy","wages","incident","cancelled","alternative"])m[k]=nonneg(raw[k]);for(const [k,v] of Object.entries(raw.units||{}).slice(0,1000))if(/^\d{1,10}$/.test(k))m.units[k]=nonneg(v,4);for(const [k,v] of Object.entries(raw.routes||{}).slice(0,500))if(byRoute.has(k))m.routes[k]=nonneg(v);for(const [k,v] of Object.entries(raw.accounts||{}))if(byRoute.has(k))m.accounts[k]={revenue:nonneg(v?.revenue),expenses:nonneg(v?.expenses),trips:nonneg(v?.trips),settled:nonneg(v?.settled)};return m}
function manualToday(s){if(!s.manualDay||s.manualDay.day!==s.day)s.manualDay=emptyManual(s.day);return s.manualDay}
function remainingTrips(s,u){return Math.max(0,u.trips-(manualToday(s).units[u.id]||0))}
function energyType(v){return v.kind.includes("電車")||v.kind.includes("電気機関車")||["shinkansen","subway","sapporo-tram","hakodate-tram"].includes(v.type)?"電気代":"燃料費"}
function cleanReceiptLog(raw){return (Array.isArray(raw)?raw:[]).filter(x=>x&&validId(x.id)&&Number.isFinite(x.day)).slice(0,60).map(x=>({id:x.id,day:nonneg(x.day,100000),unit:nonneg(x.unit,1e9),model:String(x.model||"").slice(0,100),route:String(x.route||"").slice(0,100),type:["run","cancel","alternative"].includes(x.type)?x.type:"run",km:nonneg(x.km,1e7)/10,riders:nonneg(x.riders,10000),revenue:nonneg(x.revenue),energy:nonneg(x.energy),wages:nonneg(x.wages),incident:nonneg(x.incident),expenses:nonneg(x.expenses),profit:int(x.profit,-1e12,1e12,0),wear:nonneg(x.wear,100),trustDelta:int(x.trustDelta,-65,65,0),energyType:String(x.energyType||"").slice(0,20),score:nonneg(x.score,100)}))}

const bank=(function bankFactory(){
 const plans=[{id:"small",name:"小規模設備融資",amount:1000,days:10,rate:.005,trust:65},{id:"growth",name:"路線拡張融資",amount:3000,days:15,rate:.007,trust:75},{id:"large",name:"大型投資融資",amount:5000,days:20,rate:.01,trust:85}];
 const fresh=()=>({loan:null,interestTotal:0,principalTotal:0,borrowedTotal:0,crisisDays:0,bankrupt:false,rescueUsed:false,last:""});
 const n=(v,max,f=0)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):f;
 function clean(raw){const b=fresh();if(!raw)return b;for(const k of ["interestTotal","principalTotal","borrowedTotal"])b[k]=n(raw[k],1e12);b.crisisDays=n(raw.crisisDays,100000);b.bankrupt=raw.bankrupt===true;b.rescueUsed=raw.rescueUsed===true;b.last=String(raw.last||"").slice(0,240);const l=raw.loan;if(l&&n(l.principal,1e9)+n(l.interest,1e9)>0){const p=plans.find(p=>p.id===l.id);if(p||l.id==="rescue"){b.loan={id:l.id,principal:n(l.principal,1e9),interest:n(l.interest,1e9),due:n(l.due,1e9),days:n(l.days,20),installment:n(l.installment,1e9,1)||1};b.loan.due=Math.min(b.loan.principal,b.loan.due)}}return b}
 const rate=l=>l.id==="rescue"?.005:plans.find(p=>p.id===l.id)?.rate??.005;
 const debt=b=>b.loan?b.loan.principal+b.loan.interest:0;
 const overdue=b=>b.loan?b.loan.due+b.loan.interest:0;
 function quote(b,cash,operatingProfit){const l=b.loan;if(!l)return {interest:0,principalPaid:0,interestPaid:0,repayment:0,cashChange:operatingProfit,next:null,overdue:0};const next={...l};const interest=Math.ceil(l.principal*rate(l));next.interest+=interest;next.days=Math.max(0,l.days-1);next.due=next.days===0?next.principal:Math.min(next.principal,next.due+next.installment);const available=Math.max(0,cash+operatingProfit),interestPaid=Math.min(next.interest,available),principalPaid=Math.min(next.due,available-interestPaid);next.interest-=interestPaid;next.principal-=principalPaid;next.due-=principalPaid;const repayment=interestPaid+principalPaid;return {interest,principalPaid,interestPaid,repayment,cashChange:operatingProfit-repayment,next:next.principal+next.interest?next:null,overdue:next.due+next.interest}}
 function eligible(s,p){return !!p&&!s.bank.bankrupt&&!s.bank.loan&&s.cash>=0&&s.trust>=p.trust}
 function borrow(s,id){const p=plans.find(p=>p.id===id);if(!eligible(s,p))return {ok:false,message:"融資条件を満たしていません。借入残高・資金・信用度を確認してください。"};s.bank.loan={id,principal:p.amount,interest:0,due:0,days:p.days,installment:Math.ceil(p.amount/p.days)};s.cash+=p.amount;s.bank.borrowedTotal+=p.amount;s.bank.last=p.name+"："+p.amount+"Gを借入";return {ok:true,message:s.bank.last}}
 function repay(s,amount){const l=s.bank.loan;if(!l||!Number.isSafeInteger(amount)||amount<=0||amount>s.cash)return {ok:false,message:"返済額または資金残高を確認してください。"};const payment=Math.min(amount,debt(s.bank)),i=Math.min(l.interest,payment),p=payment-i;l.interest-=i;l.principal-=p;l.due=Math.max(0,l.due-p);s.cash-=payment;s.bank.principalTotal+=p;if(!debt(s.bank))s.bank.loan=null;s.bank.last="繰上返済 "+payment+"G";return {ok:true,message:s.bank.last}}
 function settle(s,q){const b=s.bank;b.loan=q.next;b.interestTotal+=q.interest;b.principalTotal+=q.principalPaid;const crisis=s.cash<0||q.overdue>0;b.crisisDays=crisis?b.crisisDays+1:0;if(crisis)s.trust=Math.max(35,s.trust-3);if(b.crisisDays>=3||s.cash<=-2000)b.bankrupt=true;b.last=b.bankrupt?"経営破綻：資金・返済状況の改善が必要":crisis?"経営危機：資金または返済の不足":q.repayment?"本日返済 "+q.repayment+"G":"通常営業"}
 function recover(s){const b=s.bank;if(!b.bankrupt)return {ok:false,message:"再建手続の対象ではありません。"};if(s.cash>=0&&overdue(b)===0){b.bankrupt=false;b.crisisDays=0;b.last="自力再建完了";return {ok:true,message:b.last}}if(b.rescueUsed)return {ok:false,message:"特別再建支援は利用済みです。車両売却・繰上返済で資金と延滞を改善してください。"};const remaining=debt(b);s.cash=Math.max(1500,s.cash);b.loan=remaining?{id:"rescue",principal:remaining,interest:0,due:0,days:20,installment:Math.ceil(remaining/20)}:null;b.rescueUsed=true;b.bankrupt=false;b.crisisDays=0;s.trust=Math.max(35,s.trust-15);b.last="特別再建：資金を1,500G以上に回復、残債は20日で再返済";return {ok:true,message:b.last}}
 return {plans,fresh,clean,rate,debt,overdue,quote,eligible,borrow,repay,settle,recover}
})();
const news=[{"name":"通常営業","icon":"🚉","days":2,"p":1,"c":1,"e":1,"b":1},{"name":"燃料・電力価格高騰","icon":"⚡","days":3,"p":1,"c":1,"e":1.65,"b":1},{"name":"観光シーズン到来","icon":"🎿","days":3,"p":1.65,"c":1,"e":1,"b":1},{"name":"競合バス会社の増便","icon":"🚌","days":4,"p":0.65,"c":1,"e":1,"b":1},{"name":"大口貨物輸送需要","icon":"📦","days":3,"p":1,"c":1.8,"e":1,"b":1},{"name":"建設資材の値上がり","icon":"🏗️","days":3,"p":1,"c":1,"e":1,"b":1.4},{"name":"冬の観光と暖房費増加","icon":"❄️","days":4,"p":1.35,"c":0.9,"e":1.4,"b":1.15}];
function market(s){const x=s.market||{id:0,left:2};return {...news[x.id],id:x.id,left:x.left}}
function nextMarket(s,rng=Math.random){if(s.market.left>1){s.market.left--;return}const ids=news.map((_,i)=>i).filter(i=>i!==s.market.id),id=ids[Math.min(ids.length-1,Math.floor(rng()*ids.length))];s.market={id,left:news[id].days}}
const kind=r=>r.kind==="custom"&&["rail","shinkansen","subway","sapporo-tram","hakodate-tram"].includes(r.customType)?r.customType:r.id==="shinkansen"?"shinkansen":r.id==="sapporo-tram"?"sapporo-tram":r.id.startsWith("hakodate-tram-")?"hakodate-tram":r.railType==="subway"||/^sapporo-(namboku|tozai|toho)$/.test(r.id)?"subway":"rail";
const compatible=(v,r)=>!!v&&!!r&&v.type===kind(r);
const hav=(a,b)=>{const rad=Math.PI/180,x=(b[0]-a[0])*rad,y=(b[1]-a[1])*rad;const z=Math.sin(x/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(y/2)**2;return 6371*2*Math.asin(Math.sqrt(clamp(z,0,1)))};
const meta=new Map(routes.map(r=>{let ds=[0];for(let i=1;i<r.path.length;i++)ds.push(ds.at(-1)+hav(r.path[i-1],r.path[i]));return [r.id,{dist:r.checkpoints.map(p=>ds[p.at]),total:ds.at(-1)}]}));
function newState(name="にじフラ鉄道"){return {version:1,companyId:uid(),manualDay:emptyManual(1),regions:{},regionalSupportTotal:0,appliedCabIds:[],manualLog:[],manualTotals:{runs:0,km10:0,revenue:0,expenses:0,passengers:0,cancelled:0,alternative:0},name:String(name).trim().slice(0,30)||"にじフラ鉄道",cash:initialCash,day:1,nextId:1,progress:{},facilities:{},fleet:[],log:[],last:null,totals:{passengers:0,cargo:0,revenue:0,expenses:0},grantUsed:false,trust:100,incidentPeriods:0,market:{id:0,left:2},maintenanceTotal:0,bank:bank.fresh()}}
function n(s,r){return int(s.progress[r.id],0,r.checkpoints.length,0)}
function facility(s,r){const f=s.facilities[r.id]||{};return {level:int(f.level,0,MAX_LEVEL,0),depot:!!f.depot}}
function km(r,count){return count>1?Math.max(0,meta.get(r.id).dist[count-1]-meta.get(r.id).dist[0]):0}
function normalise(raw){
 if(!raw||typeof raw!=="object")return newState();
 const s=newState(raw.name);s.cash=int(raw.cash,-1000000000,1000000000,initialCash);s.day=int(raw.day,1,100000,1);s.grantUsed=raw.grantUsed===true;s.trust=int(raw.trust,35,100,100);s.incidentPeriods=int(raw.incidentPeriods,0,99,0);const mid=int(raw.market?.id,0,news.length-1,0);s.market={id:mid,left:int(raw.market?.left,1,news[mid].days,news[mid].days)};s.maintenanceTotal=int(raw.maintenanceTotal,0,1e12,0);s.bank=bank.clean(raw.bank);if(validId(raw.companyId))s.companyId=raw.companyId;s.manualDay=cleanManual(raw.manualDay,s.day);s.appliedCabIds=[...new Set((Array.isArray(raw.appliedCabIds)?raw.appliedCabIds:[]).filter(validId))].slice(0,5000);s.manualLog=cleanReceiptLog(Array.isArray(raw.manualLog)?raw.manualLog.map(x=>({...x,km:Math.round(Number(x.km||0)*10)})):[]);for(const k of Object.keys(s.manualTotals))s.manualTotals[k]=nonneg(raw.manualTotals?.[k]);
 const progress=raw.progress&&typeof raw.progress==="object"?raw.progress:{},fac=raw.facilities&&typeof raw.facilities==="object"?raw.facilities:{};
 for(const r of routes){const count=int(progress[r.id],0,r.checkpoints.length,0);if(count)s.progress[r.id]=count;const f=fac[r.id];if(count>=2&&f&&typeof f==="object"){const level=int(f.level,0,MAX_LEVEL,0),depot=f.depot===true;if(level||depot)s.facilities[r.id]={level,depot}}}
 for(const r of routes){if(n(s,r)&&raw.regions?.[r.id])s.regions[r.id]=cleanRegion(s,r,raw.regions[r.id])}s.regionalSupportTotal=nonneg(raw.regionalSupportTotal);
 const used=new Set();for(const u of Array.isArray(raw.fleet)?raw.fleet:[]){if(s.fleet.length>=MAX_FLEET||!u||!byVehicle.has(u.model))continue;const id=int(u.id,1,1000000000,0);if(!id||used.has(id))continue;used.add(id);const r=byRoute.get(u.route);const v=byVehicle.get(u.model);s.fleet.push({id,model:u.model,route:compatible(v,r)&&n(s,r)>=2?r.id:"",fare:int(u.fare,5,80,20),trips:int(u.trips,1,4,2),active:u.active!==false,condition:int(u.condition,0,100,100),km10:nonneg(u.km10),manualRuns:nonneg(u.manualRuns),services:nonneg(u.services)})}
 s.nextId=Math.max(int(raw.nextId,1,1000000000,1),...s.fleet.map(x=>x.id+1));
 const t=raw.totals||{};for(const k of Object.keys(s.totals))s.totals[k]=int(t[k],0,1e12,0);
 s.log=(Array.isArray(raw.log)?raw.log:[]).filter(l=>l&&Number.isFinite(l.day)&&Number.isFinite(l.revenue)&&Number.isFinite(l.expenses)&&Number.isFinite(l.profit)&&Number.isFinite(l.balance)).slice(0,30).map(l=>({day:l.day,revenue:l.revenue,expenses:l.expenses,profit:l.profit,balance:l.balance,passengers:int(l.passengers,0,1e9),cargo:int(l.cargo,0,1e9)}));
 const last=raw.last;if(last&&typeof last==="object"&&Number.isFinite(last.day)&&Number.isFinite(last.profit))s.last={day:last.day,revenue:int(last.revenue,0,1e9),expenses:int(last.expenses,0,1e9),profit:int(last.profit,-1e9,1e9),passengers:int(last.passengers,0,1e9),cargo:int(last.cargo,0,1e9),network:int(last.network,0,1e9),city:int(last.city,0,1e9,0),wages:int(last.wages,0,1e9),energy:int(last.energy,0,1e9),depot:int(last.depot,0,1e9),interest:int(last.interest,0,1e9),repayment:int(last.repayment,0,1e9),cashChange:int(last.cashChange,-1e9,1e9,last.profit),details:(Array.isArray(last.details)?last.details:[]).filter(x=>x&&byRoute.has(x.route)&&byVehicle.has(x.model)).slice(0,MAX_FLEET).map(x=>({route:x.route,model:x.model,id:int(x.id,1,1e9),trips:int(x.trips,1,4),riders:int(x.riders,0,1e9),cargo:int(x.cargo,0,1e9),revenue:int(x.revenue,0,1e9),cost:int(x.cost,0,1e9)}))};
 return s;
}
function nextCost(r,index){if(index<0||index>=r.checkpoints.length)return 0;if(index===0)return 80;const dist=meta.get(r.id).dist;return 65+Math.ceil(Math.max(0,dist[index]-dist[index-1])*7)}
function buildQuote(s,r,count=1){let built=n(s,r),end=Math.min(r.checkpoints.length,built+int(count,1,r.checkpoints.length,1)),cost=0;for(let i=built;i<end;i++)cost+=nextCost(r,i);return {count:end-built,end,cost:Math.ceil(cost*market(s).b),km:km(r,end)}}
function fail(message){return {ok:false,message}}
function buyBuild(s,id,count=1){if(s.bank.bankrupt)return fail("経営再建後に建設できます。");const r=byRoute.get(id);if(!r)return fail("路線がありません。");const q=buildQuote(s,r,count);if(!q.count)return fail("すでに全区間が完成しています。");if(s.cash<q.cost)return fail("建設資金が足りません。");s.cash-=q.cost;s.progress[id]=q.end;return {ok:true,message:q.count+"地点を建設しました。",...q}}
function vehicleSpec(v){let price=520,capacity=34,wage=18,energy=.8;
 if(v.kind==="蒸気機関車"){price=420;capacity=26;wage=24;energy=1.2}
 else if(v.kind==="貨物機関車"){price=690;capacity=35;wage=26;energy=1.1}
 else if(v.kind.includes("特急")){price=880;capacity=65;wage=26;energy=1.15}
 else if(v.type==="shinkansen"){price=1350;capacity=100;wage=40;energy=1.8}
 else if(v.type==="subway"){price=750;capacity=76;wage=23;energy=.9}
 else if(v.type.includes("tram")){price=460;capacity=40;wage=16;energy=.55}
 else if(v.kind.includes("電車")){price=660;capacity=60;wage=22;energy=.85}
 return {price,capacity,wage,energy,freight:v.kind==="貨物機関車"}}
function buyVehicle(s,model){if(s.bank.bankrupt)return fail("経営再建後に購入できます。");const v=byVehicle.get(model);if(!v)return fail("車両がありません。");if(s.fleet.length>=MAX_FLEET)return fail("保有上限は50編成です。");const price=vehicleSpec(v).price;if(s.cash<price)return fail("購入資金が足りません。");const id=s.nextId++;s.cash-=price;s.fleet.push({id,model,route:"",fare:20,trips:2,active:true,condition:100,km10:0,manualRuns:0,services:0});return {ok:true,id,message:v.name+"を購入しました。"}}
function sellVehicle(s,id){const i=s.fleet.findIndex(u=>u.id===id);if(i<0)return fail("車両がありません。");const v=byVehicle.get(s.fleet[i].model),refund=Math.floor(vehicleSpec(v).price*.5*(.3+.7*(s.fleet[i].condition??100)/100));s.cash+=refund;s.fleet.splice(i,1);return {ok:true,message:refund+"Gで売却しました。"}}
function assign(s,id,patch){const u=s.fleet.find(x=>x.id===id);if(!u)return fail("車両がありません。");const r=byRoute.get(patch.route),v=byVehicle.get(u.model);if(patch.route!==undefined&&patch.route!==""&&(!compatible(v,r)||n(s,r)<2))return fail("対応する2地点以上の建設済み区間を選んでください。");if(patch.route!==undefined)u.route=patch.route;if(patch.fare!==undefined)u.fare=int(patch.fare,5,80,20);if(patch.trips!==undefined)u.trips=int(patch.trips,1,4,2);if(patch.active!==undefined)u.active=!!patch.active;return {ok:true,message:"運行設定を保存しました。"}}
function facilityQuote(s,r,type){const f=facility(s,r);if(n(s,r)<2)return null;if(type==="depot")return f.depot?null:400;if(type==="upgrade")return f.level>=MAX_LEVEL?null:180*(f.level+1);return null}
function upgrade(s,id,type){if(s.bank.bankrupt)return fail("経営再建後に設備を建設できます。");const r=byRoute.get(id);if(!r)return fail("路線がありません。");const price=facilityQuote(s,r,type);if(price===null)return fail("建設条件を満たしていません。");if(s.cash<price)return fail("設備資金が足りません。");const f=facility(s,r);if(type==="depot")f.depot=true;else f.level++;s.facilities[id]=f;s.cash-=price;return {ok:true,message:type==="depot"?"車両基地を建設しました。":"駅設備を強化しました。"}}
function serviceQuote(s,id){const u=s.fleet.find(t=>t.id===id);if(!u)return null;const condition=u.condition??100;if(condition>=100)return 0;const spec=vehicleSpec(byVehicle.get(u.model));return Math.ceil((100-condition)*spec.price*.009)}
function service(s,id){const u=s.fleet.find(t=>t.id===id),cost=serviceQuote(s,id);if(!u||!cost)return fail("整備の必要はありません。");if(s.cash<cost)return fail("整備費用が不足しています。");s.cash-=cost;u.condition=100;u.services=(u.services||0)+1;s.maintenanceTotal+=cost;s.totals.expenses+=cost;return {ok:true,message:"車両を整備しました。 −"+cost+"G"}}
// Fictional catchment model. No real population or passenger estimates.
const seasonTable=[{name:"春",commute:1,school:1.2,tourism:.85},{name:"夏",commute:1,school:.8,tourism:1.4},{name:"秋",commute:1.05,school:1.15,tourism:1.1},{name:"冬",commute:.95,school:.9,tourism:1.3}];
function season(s){return seasonTable[Math.floor((s.day-1)/7)%4]}
function seed(r,i){let h=0;for(const c of r.id+"|"+i+"|"+r.checkpoints[i].name)h=(Math.imul(h,31)+c.codePointAt(0))>>>0;return (kind(r)!=="rail"?1800:400)+h%(kind(r)!=="rail"?2600:1600)}
  const citySize=12, cityTypes={grass:'平地',forest:'森林',water:'水域',hill:'山地',road:'道路',housing:'住宅',commerce:'商業施設',industry:'工場',tourism:'観光施設',school:'学校',hospital:'病院',park:'公園',bus:'バス停',power:'発電所',waterworks:'浄水場',firestation:'消防署',police:'警察署',cityhall:'行政施設',rail:'鉄道',station:'駅'};
  const terrainTypes=new Set(['grass','forest','water','hill']);
  const buildTypes=new Set(['road','housing','commerce','industry','tourism','school','hospital','park','bus','power','waterworks','firestation','police','cityhall']);
  const cityIndex=(x,y)=>y*citySize+x;
  const cityIn=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<citySize&&y>=0&&y<citySize;
  const reservedCity=(x,y)=>y===6?'rail':x===6&&y===5?'station':null;
  function freshCityLayout(){
    const cells=[];
    for(let y=0;y<citySize;y++)for(let x=0;x<citySize;x++){
      cells.push(reservedCity(x,y)||(x>=10&&y>=9?'water':x>=9&&y<2?'hill':x<2&&y<3?'forest':x===5||y===8?'road':'grass'));
    }
    return {version:1,cells};
  }
// v45: optional city density and road capacity extensions, compatible with v1 cell layouts.
const cityDenseTypes=new Set(['housing','commerce','industry']);
function cityLevel(layout,i){
 const t=layout?.cells?.[i];return cityDenseTypes.has(t)||t==='road'?(layout.levels?.[i]||1):0;
}
function cityValidLevels(layout){
 if(!Object.hasOwn(layout,'levels'))return true;
 const a=layout.levels;
 return Array.isArray(a)&&a.length===citySize*citySize&&Array.from(a).every((v,i)=>v===0||Number.isInteger(v)&&v>=2&&v<=(layout.cells[i]==='road'?2:cityDenseTypes.has(layout.cells[i])?3:0));
}
function cityWithLevels(cells,levels,old){
 const a=levels.slice();return cityWithCivic({version:1,cells:cells.slice(),...(a.some(v=>v!==0)?{levels:a}:{})},old);
}
function cityRetainLevels(old,next){
 const levels=next.cells.map((t,i)=>t===old.cells[i]?(old.levels?.[i]||0):0);
 return cityWithLevels(next.cells,levels,old);
}
function cityDensityAdvance(layout,population,users,service,day){
 // One growth pass every third game day. No additional charge for densification;
 // maintenance increases on the following day. No building is created or moved.
 if(!layout||!validCityLayout(layout)||!service||!Number.isInteger(day)||day<1||day%3!==0)return {layout,upgraded:0};
 if(!Number.isFinite(population)||!Number.isFinite(users))return {layout,upgraded:0};
 const m=cityMetrics(layout);if(m.mobility.congestion>.55||population<800||users<15)return {layout,upgraded:0};
 let upgraded=0;const levels=layout.cells.map((_,i)=>layout.levels?.[i]||0);
 const candidates=m.mobility.sites.filter(f=>cityDenseTypes.has(f.type)&&f.path.every(i=>m.mobility.ratio[i]<=1.3)).sort((a,b)=>cityLevel(layout,a.i)-cityLevel(layout,b.i)||a.i-b.i);
 for(const f of candidates){
  const lv=cityLevel(layout,f.i);if(lv===3||lv===2&&(population<1800||users<35||day%6!==0))continue;
  levels[f.i]=lv+1;if(++upgraded>=2)break;
 }
 return {layout:upgraded?cityWithLevels(layout.cells,levels,layout):layout,upgraded};
}

// v46. Optional district-management rules. Existing layouts keep v45 behavior until opted in.
const cityUtilities=new Set(['power','waterworks']);
const cityZoneTypes=new Set(['housing','commerce','industry']);
const cityZonePrice=Object.freeze({housing:35,commerce:55,industry:75});
const cityZoneName=Object.freeze({housing:'住宅地区',commerce:'商業地区',industry:'工業地区'});
function cityValidCivic(layout){
 if(Object.hasOwn(layout,'civic')&&layout.civic!==true)return false;
 if((Object.hasOwn(layout,'zones')||layout.cells.some(t=>cityUtilities.has(t)))&&layout.civic!==true)return false;
 if(!Object.hasOwn(layout,'zones'))return true;
 return Array.isArray(layout.zones)&&layout.zones.length===citySize*citySize&&Array.from(layout.zones).every((z,i)=>z===''||cityZoneTypes.has(z)&&(layout.cells[i]==='grass'||layout.cells[i]===z));
}
function cityWithCivic(out,old){
 if(!old?.civic)return cityCopyProjects(out,old);
 out.civic=true;
 const zones=out.cells.map((t,i)=>{const z=old.zones?.[i];return cityZoneTypes.has(z)&&(t==='grass'||t===z)?z:'';});
 if(zones.some(Boolean))out.zones=zones;
 return cityCopyProjects(cityCopyInfra(out,old),old);
}
function cityZonePlan(layout,arg){
 const type=arg.tool==='zone_clear'?'':arg.tool.slice(5),x=arg.x,y=arg.y;
 if(!validCityLayout(layout)||!cityIn(x,y)||reservedCity(x,y)||(!cityZoneTypes.has(type)&&type!==''))return {ok:false,message:'地区指定できない区画です。'};
 const i=cityIndex(x,y),t=layout.cells[i],old=layout.zones?.[i]||'';
 if(type&&t!=='grass'&&t!==type)return {ok:false,message:'平地または同じ種類の建物を選択してください。'};
 if(old===type)return {ok:false,message:'地区指定は変更されていません。'};
 const zones=layout.cells.map((_,j)=>layout.zones?.[j]||'');zones[i]=type;
 return {ok:true,next:cityWithLevels(layout.cells,layout.cells.map((_,j)=>layout.levels?.[j]||0),{...layout,civic:true,zones}),cost:type?cityZonePrice[type]:0,message:type?cityZoneName[type]+'を指定しました。':'地区指定を解除しました（施設は保持）。'};
}
function cityCivicMetrics(layout,m){
 const enabled=layout?.civic===true,a=m.activeUnits,counts=m.counts;
 const powerWeights={housing:2,commerce:3,industry:5,tourism:2,school:2,hospital:3,park:0,bus:1};
 const waterWeights={housing:2,commerce:2,industry:4,tourism:2,school:2,hospital:3,park:1,bus:0};
 const demand=w=>Object.entries(w).reduce((sum,[k,n])=>sum+n*(a[k]||0),0);
 const powerDemand=demand(powerWeights),waterDemand=demand(waterWeights),powerCapacity=(a.power||0)*24,waterCapacity=(a.waterworks||0)*24;
 const powerCoverage=powerDemand?Math.min(1,powerCapacity/powerDemand):1,waterCoverage=waterDemand?Math.min(1,waterCapacity/waterDemand):1,coverage=Math.min(powerCoverage,waterCoverage);
 const workforce=(a.housing||0)*12,jobs=(a.commerce||0)*15+(a.industry||0)*24+6*((a.school||0)+(a.hospital||0)+(a.tourism||0));
 const employment=workforce?Math.min(1,jobs/workforce):1,amenities=Math.min(1,.5+.12*((a.school||0)+(a.hospital||0)+(a.park||0)));
 const satisfaction=Math.max(0,Math.min(100,Math.round(35*coverage+25*employment+20*m.mobility.access+10*(1-m.mobility.congestion)+10*amenities)));
 const zoneCount=layout?.zones?.filter(Boolean).length||0,waiting=layout?.zones?.filter((z,i)=>z&&layout.cells[i]==='grass').length||0;
 return {enabled,powerDemand,waterDemand,powerCapacity,waterCapacity,powerCoverage,waterCoverage,coverage,workforce,jobs,employment,satisfaction,zoneCount,waiting,disconnectedUtilities:(counts.power||0)+(counts.waterworks||0)-(a.power||0)-(a.waterworks||0)};
}
function cityPopulationAdjustment(layout,population,users,service,baseChange=0){
 if(!layout?.civic)return service&&layout?cityGrowth(layout,users,service):0;
 const m=cityMetrics(layout),c=m.civic;
 // Below 45: cancel ordinary positive population growth and cause bounded net outflow.
 if(c.satisfaction<45||c.coverage<.5){const loss=Math.min(60,Math.max(1,Math.ceil(Math.max(0,population-100)*.012)));return -Math.max(0,baseChange)-loss;}
 return service?cityGrowth(layout,users,service):0;
}
function cityAdvanceBase(layout,population,users,service,day){
 if(!layout?.civic)return cityDensityAdvance(layout,population,users,service,day);
 if(!validCityLayout(layout)||!Number.isFinite(population)||!Number.isFinite(users)||!Number.isInteger(day)||day<1||day%3!==0)return {layout,upgraded:0,built:0,downgraded:0};
 let next=layout,upgraded=0,built=0,downgraded=0,m=cityMetrics(next);
 const levels=()=>next.cells.map((_,i)=>next.levels?.[i]||0);
 if(m.civic.coverage<.75||m.civic.satisfaction<45){
  // Lower one density stage, without deleting user facilities or refunding construction.
  const idx=next.cells.findIndex((t,i)=>cityDenseTypes.has(t)&&cityLevel(next,i)>1);
  if(idx>=0){const a=levels();a[idx]=cityLevel(next,idx)===3?2:0;next=cityWithLevels(next.cells,a,next);downgraded=1;}
  return {layout:next,upgraded,built,downgraded};
 }
 if(!service||population<500||users<8||m.mobility.congestion>.55)return {layout:next,upgraded,built,downgraded};
 // Private investment builds on designated, road-connected plots; no further company construction charge.
 // At most two new buildings per station per third day; verify prospective utility/traffic capacity.
 for(let i=0;i<next.cells.length&&built<2;i++){
  const z=next.zones?.[i];if(!cityZoneTypes.has(z)||next.cells[i]!=='grass')continue;
  const x=i%citySize,y=Math.floor(i/citySize);
  if(![[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>cityIn(a,b)&&m.connectedRoads.includes(cityIndex(a,b))))continue;
  const cells=next.cells.slice();cells[i]=z;const candidate=cityWithLevels(cells,levels(),next),cm=cityMetrics(candidate);
  if(cm.civic.coverage<1||cm.civic.satisfaction<45||cm.mobility.congestion>.55)continue;
  next=candidate;m=cm;built++;
 }
 // Do not increase existing density on the same day as new construction.
 if(!built&&m.civic.coverage===1&&m.civic.satisfaction>=60){
  const growth=cityDensityAdvance(next,population,users,service,day),g=cityMetrics(growth.layout);
  if(g.civic.coverage===1&&g.civic.satisfaction>=60){next=growth.layout;upgraded=growth.upgraded;}
 }
 return {layout:next,upgraded,built,downgraded};
}

// v47: opt-in road utility layers, civic services and an independent municipal reference ledger.
const cityPublicTypes=new Set(['firestation','police','cityhall']);
const cityInfraEvents=['','fire','outage','watercut'];
const cityEventNames={fire:'火災対応',outage:'停電',watercut:'断水'};
const cityNear=i=>[[i%citySize-1,Math.floor(i/citySize)],[i%citySize+1,Math.floor(i/citySize)],[i%citySize,Math.floor(i/citySize)-1],[i%citySize,Math.floor(i/citySize)+1]].filter(([x,y])=>cityIn(x,y)).map(([x,y])=>cityIndex(x,y));
const cityLineSite=(cells,i)=>cells[i]==='road'||i===cityIndex(5,6);
const cityBound=(n,a,b)=>Math.max(a,Math.min(b,n));
function cityFreshInfra(){return {network:false,lines:Array(citySize*citySize).fill(0),day:0,taxes:0,expenses:0,event:''};}
function cityValidInfra(layout){
 const v=layout.infra;
 if(!Object.hasOwn(layout,'infra'))return !layout.cells.some(t=>cityPublicTypes.has(t));
 return layout.civic===true&&v&&typeof v.network==='boolean'&&Array.isArray(v.lines)&&v.lines.length===citySize*citySize&&Array.from(v.lines).every((n,i)=>Number.isInteger(n)&&n>=0&&n<=3&&(!n||v.network&&cityLineSite(layout.cells,i)))&&Number.isInteger(v.day)&&v.day>=0&&v.day<=100000&&[v.taxes,v.expenses].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12)&&cityInfraEvents.includes(v.event)&&(!v.event||v.day>0);
}
function cityCopyInfra(out,old){
 if(old?.infra){const v=old.infra;out.infra={network:v.network,lines:out.cells.map((_,i)=>cityLineSite(out.cells,i)?v.lines[i]:0),day:v.day,taxes:v.taxes,expenses:v.expenses,event:v.event};}
 return out;
}
function cityLinePlan(layout,arg){
 if(!validCityLayout(layout)||!cityIn(arg.x,arg.y))return {ok:false,message:'区画を確認してください。'};
 const i=cityIndex(arg.x,arg.y),bit=arg.tool==='powerline'?1:arg.tool==='waterpipe'?2:0;
 if(!cityLineSite(layout.cells,i))return {ok:false,message:'道路または既存踏切に敷設してください。'};
 const v=layout.infra||cityFreshInfra(),old=v.lines[i],value=bit?old|bit:0;
 if(old===value)return {ok:false,message:'敷設状況は変更されていません。'};
 const next=cityWithLevels(layout.cells,layout.cells.map((_,j)=>layout.levels?.[j]||0),{...layout,civic:true,infra:{...v,network:true}});next.infra.lines[i]=value;
 return {ok:true,next,cost:bit===1?8:bit===2?10:0,message:bit?(v.network?'インフラを敷設しました。':'個別供給網を開始しました。未接続の施設は供給されません。'):'送電線・水道管を撤去しました。'};
}
const cityPowerNeed={housing:2,commerce:3,industry:5,tourism:2,school:2,hospital:3,bus:1,firestation:2,police:2,cityhall:2};
const cityWaterNeed={housing:2,commerce:2,industry:4,tourism:2,school:2,hospital:3,park:1,firestation:2,police:1,cityhall:1};
function citySupply(layout,m,bit,weights,producer,event){
 const {cells,infra:v}=layout,road=new Set(m.connectedRoads),active=i=>cityNear(i).some(j=>road.has(j)),groups=[],labels=Array(cells.length).fill(-1),site=Array(cells.length).fill(1);
 // A source and its consumers must touch the same continuous road-utility component.
 if(v.network){for(let i=0;i<cells.length;i++){if(!(v.lines[i]&bit)||!road.has(i)||labels[i]>=0)continue;const id=groups.length,q=[i];labels[i]=id;for(let k=0;k<q.length;k++)for(const j of cityNear(q[k]))if((v.lines[j]&bit)&&road.has(j)&&labels[j]<0){labels[j]=id;q.push(j);}groups.push({capacity:0,demand:0,sites:[]});}}
 else groups.push({capacity:0,demand:0,sites:[]});
 const group=i=>v.network?cityNear(i).map(j=>labels[j]).filter(j=>j>=0).sort((a,b)=>a-b)[0]:0;
 let demand=0,capacity=0,connectedSources=0;
 for(let i=0;i<cells.length;i++)if(active(i)&&cells[i]===producer){const g=groups[group(i)];if(g){g.capacity+=event?12:24;capacity+=event?12:24;connectedSources++;}}
 for(let i=0;i<cells.length;i++){const w=weights[cells[i]];if(!w)continue;const need=w*Math.max(1,cityLevel(layout,i));demand+=need;const g=active(i)?groups[group(i)]:null;if(g){g.demand+=need;g.sites.push(i);}else site[i]=0;}
 let served=0;for(const g of groups){served+=Math.min(g.capacity,g.demand);const ratio=g.demand?Math.min(1,g.capacity/g.demand):1;for(const i of g.sites)site[i]=ratio;}
 for(let i=0;i<cells.length;i++)if(cells[i]==='grass'){const g=active(i)?groups[group(i)]:null;site[i]=g&&g.capacity?Math.min(1,g.capacity/Math.max(1,g.demand)):0;}
 return {demand,capacity,connectedSources,coverage:demand?served/demand:1,site,labels};
}
function cityPublicMetrics(layout,m,c){
 const v=layout?.infra;if(!v)return null;
 const power=citySupply(layout,m,1,cityPowerNeed,'power',v.event==='outage'),water=citySupply(layout,m,2,cityWaterNeed,'waterworks',v.event==='watercut');
 const cells=layout.cells,road=new Set(m.connectedRoads),distance=(i,j)=>Math.abs(i%citySize-j%citySize)+Math.abs(Math.floor(i/citySize)-Math.floor(j/citySize)),active=i=>cityNear(i).some(j=>road.has(j)),served=i=>Math.min(power.site[i],water.site[i]);
 const facilities={firestation:[],police:[],cityhall:[]};for(let i=0;i<cells.length;i++)if(cityPublicTypes.has(cells[i])&&active(i)&&served(i)>=.75)facilities[cells[i]].push(i);
 const sites=cells.map((t,i)=>cityDenseTypes.has(t)?i:-1).filter(i=>i>=0),near=(type,i)=>facilities[type].some(j=>distance(i,j)<=3),fraction=type=>sites.length?sites.filter(i=>near(type,i)).length/sites.length:0;
 const fire=fraction('firestation'),police=fraction('police'),admin=fraction('cityhall'),coverage=Math.min(power.coverage,water.coverage),eventPenalty=v.event==='fire'?Math.round(16*(1-fire)):0;
 const satisfaction=cityBound(Math.round(c.satisfaction+35*(coverage-c.coverage)+6*fire+6*police+4*admin-eventPenalty),0,100);
 const land=cells.map((t,i)=>{if(t!=='grass'&&!cityDenseTypes.has(t))return null;const connection=active(i),utility=served(i);return cityBound(Math.round(12+(connection?22:0)+28*utility+18*satisfaction/100+6*Number(near('firestation',i))+6*Number(near('police',i))+5*Number(near('cityhall',i))+(t==='industry'?-6:0)),0,100);});
 const taxes=sites.reduce((sum,i)=>sum+(active(i)?Math.floor(({housing:2,commerce:4,industry:5})[cells[i]]*cityLevel(layout,i)*served(i)*(.5+land[i]/100)):0),0);
 const sections=v.lines.reduce((sum,n)=>sum+Number(!!(n&1))+Number(!!(n&2)),0),lineUpkeep=Math.ceil(sections/4);
 const expenses=lineUpkeep+Object.keys(facilities).reduce((sum,t)=>sum+(m.counts[t]||0)*({firestation:4,police:4,cityhall:3})[t],0)+(v.event==='fire'?Math.round(8*(1-fire)):0);
 return {network:v.network,power,water,coverage,satisfaction,fire,police,admin,land,taxes,expenses,lineUpkeep,sections,event:v.event,totalTaxes:v.taxes,totalExpenses:v.expenses,day:v.day};
}
function cityNextEvent(layout,day){
 if(!layout.cells.some(t=>cityDenseTypes.has(t)))return '';
 // Repeatable in-game events, no wall clock or external randomness. One-day effects.
 if(day%13===0)return 'fire';if(day%11===0)return 'watercut';if(day%7===0)return 'outage';return '';
}
function citySettleInfra(layout,day){
 if(!layout?.infra||!Number.isInteger(day)||day<1||day>100000||day<=layout.infra.day)return layout;
 const c=cityMetrics(layout).public;return {...layout,infra:{...layout.infra,lines:layout.infra.lines.slice(),day,taxes:Math.min(1e12,layout.infra.taxes+c.taxes),expenses:Math.min(1e12,layout.infra.expenses+c.expenses),event:cityNextEvent(layout,day)}};
}

function cityAdvanceV48(layout,population,users,service,day){
 if(layout?.infra&&validCityLayout(layout)&&Number.isInteger(day)&&day<=layout.infra.day)return {layout,upgraded:0,built:0,downgraded:0};
 const result=cityAdvanceBase(layout,population,users,service,day);
 if(result.layout?.infra&&validCityLayout(result.layout)&&Number.isFinite(population)&&Number.isFinite(users)){
  // Settle the day's opening layout before private building/density changes; the event starts next day.
  const settled=citySettleInfra(layout,day);result.layout={...result.layout,infra:{...result.layout.infra,day:settled.infra.day,taxes:settled.infra.taxes,expenses:settled.infra.expenses,event:settled.infra.event}};
 }
 return result;
}
// v49 construction projects: game-day settlement, paid on start, no refund.
const cityProjectTypes=Object.freeze({terminal:{name:'駅ビル',cost:460,days:4,upkeep:6},plaza:{name:'駅前広場',cost:160,days:2,upkeep:2},depot:{name:'車庫景観',cost:320,days:3,upkeep:4},viaduct:{name:'高架橋景観',cost:240,days:3,upkeep:3},tunnel:{name:'地下線景観',cost:280,days:4,upkeep:3}});
function cityProjectSite(layout,i,type){
 const t=layout.cells[i];if(type==='terminal')return t==='station';if(type==='viaduct'||type==='tunnel')return t==='rail'&&i!==cityIndex(5,6);return (type==='plaza'||type==='depot')&&t==='grass'&&!layout.zones?.[i];
}
function cityValidProjects(layout){
 if(!Object.hasOwn(layout,'projects'))return true;
 const a=layout.projects,seen=new Set();return Array.isArray(a)&&a.length<=citySize*citySize&&Array.from(a).every(p=>{
  if(!p||!Number.isInteger(p.i)||p.i<0||p.i>=layout.cells.length||seen.has(p.i)||!Object.hasOwn(cityProjectTypes,p.type)||!cityProjectSite(layout,p.i,p.type)||!Number.isInteger(p.start)||p.start<1||p.end!==p.start+cityProjectTypes[p.type].days-1||p.end>99999||typeof p.done!=='boolean')return false;seen.add(p.i);return true;
 });
}
function cityCopyProjects(out,old){if(old?.projects?.length)out.projects=old.projects.map(p=>({...p}));return out;}
function cityProjectAt(layout,i){return layout?.projects?.find(p=>p.i===i);}
function cityProjectPlan(layout,arg,day){
 if(!validCityLayout(layout)||!cityIn(arg?.x,arg?.y))return {ok:false,message:'区画を確認してください。'};
 const i=cityIndex(arg.x,arg.y),p=cityProjectAt(layout,i),next=cityWithLevels(layout.cells,layout.cells.map((_,j)=>layout.levels?.[j]||0),layout);
 if(arg.tool==='project_remove'){
  if(!p)return {ok:false,message:'工事または完成施設がありません。'};
  next.projects=next.projects.filter(q=>q.i!==i);if(!next.projects.length)delete next.projects;
  return {ok:true,next,cost:0,message:'工事・景観施設を撤去しました（返金なし）。'};
 }
 const type=arg.tool.slice(8);if(!Object.hasOwn(cityProjectTypes,type)||p||!cityProjectSite(layout,i,type))return {ok:false,message:'駅・鉄道・未指定の平地など、工事に適した空き区画を選択してください。'};
 const d=cityProjectTypes[type];if(!Number.isInteger(day)||day<1||day+d.days-1>99999)return {ok:false,message:'工事期間がゲーム日数の上限を超えます。'};
 if(['plaza','depot'].includes(type)&&!cityNear(i).some(j=>cityMetrics(layout).connectedRoads.includes(j)))return {ok:false,message:'駅に接続した道路に隣接させてください。'};
 (next.projects??=[]).push({i,type,start:day,end:day+d.days-1,done:false});next.projects.sort((a,b)=>a.i-b.i);
 return {ok:true,next,cost:d.cost,message:d.name+'に着工。'+(day+d.days-1)+'日目終了時に完成予定。'};
}
function cityProjectAdvance(layout,day){
 if(!layout?.projects?.length||!validCityLayout(layout)||!Number.isInteger(day)||day<1||day>99999)return layout;
 if(!layout.projects.some(p=>!p.done&&p.end<=day))return layout;
 return {...layout,projects:layout.projects.map(p=>({...p,done:p.done||p.end<=day}))};
}
function cityProjectProgress(p,day){if(p.done)return 100;return Math.max(0,Math.min(99,Math.floor(100*(day-p.start)/(p.end-p.start+1))));}
function cityProjectUpkeep(layout){return (layout?.projects||[]).reduce((a,p)=>a+(p.done?cityProjectTypes[p.type].upkeep:0),0);}

function cityAdvance(layout,population,users,service,day){
 const result=cityAdvanceV48(layout,population,users,service,day);result.layout=cityProjectAdvance(result.layout,day);return result;
}
  function validCityLayout(layout){
    return !!layout&&layout.version===1&&Array.isArray(layout.cells)&&layout.cells.length===citySize*citySize&&Array.from(layout.cells).every((t,i)=>{
      const locked=reservedCity(i%citySize,Math.floor(i/citySize));
      return locked?t===locked:terrainTypes.has(t)||buildTypes.has(t);
    })&&cityValidLevels(layout)&&cityValidCivic(layout)&&cityValidInfra(layout)&&cityValidProjects(layout);
  }
  function editCityLayout(layout,x,y,tool){
    if(!validCityLayout(layout)||!cityIn(x,y))return {ok:false,message:'区画データが不正です。'};
    if(reservedCity(x,y))return {ok:false,message:'既存の駅・鉄道は変更できません。'};
    const i=cityIndex(x,y),old=layout.cells[i],next=tool==='remove'?'grass':tool;
    if(!terrainTypes.has(next)&&!buildTypes.has(next))return {ok:false,message:'配置の種類が不正です。'};
    if(old===next)return {ok:false,message:'すでに同じ種類です。'};
    if(tool==='remove'&&!buildTypes.has(old))return {ok:false,message:'撤去できる道路・施設がありません。地形変更を選択してください。'};
    if(tool!=='remove'&&terrainTypes.has(next)&&!terrainTypes.has(old))return {ok:false,message:'先に道路・建物を撤去してください。'};
    if(buildTypes.has(next)&&old!=='grass')return {ok:false,message:'平地に配置してください。既存施設は先に撤去します。'};
    const cells=layout.cells.slice();cells[i]=next;
    return {ok:true,layout:{version:1,cells},message:(x+1)+'列・'+(y+1)+'行：'+cityTypes[old]+' → '+cityTypes[next]};
  }
// v34 city economy. This fragment is inserted inside the existing company engine factory.
// citySize, freshCityLayout, validCityLayout, editCityLayout and cityIndex precede it.
const cityPrices=Object.freeze({road:18,housing:100,commerce:160,industry:220,tourism:150,school:130,hospital:180,park:45,bus:120,power:240,waterworks:180,firestation:190,police:170,cityhall:160,grass:8,forest:8,water:8,hill:8,remove:5});
const cityUpkeep=Object.freeze({housing:2,commerce:3,industry:5,tourism:3,school:3,hospital:4,park:1,bus:3,power:6,waterworks:4,firestation:4,police:4,cityhall:3});
function cleanCityLayout(raw){
 if(raw===undefined||raw===null)return null;
 if(!validCityLayout(raw))throw Error('Invalid city layout: refusing to overwrite a damaged company save.');
 return cityWithLevels(raw.cells,raw.cells.map((_,i)=>raw.levels?.[i]||0),raw);
}
// v36: planning model, deterministic and independent of the animation clock.
function cityMobility(layout){
 const cells=layout.cells,root=cityIndex(6,5),crossing=cityIndex(5,6),parent=new Map([[root,null]]),queue=[root];
 const near=i=>{const x=i%citySize,y=Math.floor(i/citySize);return [[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b])=>cityIn(a,b)).map(([a,b])=>cityIndex(a,b))};
 const isRoad=i=>cells[i]==='road'||i===crossing;
 for(let k=0;k<queue.length;k++)for(const j of near(queue[k]))if(isRoad(j)&&!parent.has(j)){parent.set(j,queue[k]);queue.push(j)}
 function path(i){const a=[];while(i!==root&&parent.has(i)){a.push(i);i=parent.get(i)}return a}
 const weight={housing:3,commerce:6,industry:9,tourism:5,school:4,hospital:5,park:1};
 const loads=Array(cells.length).fill(0),served=[],stops=[];let trips=0,unserved=0,relief=0,weightedCongestion=0;
 for(let i=0;i<cells.length;i++){
  const type=cells[i];if(!Object.hasOwn(weight,type)&&type!=='bus')continue;
  const paths=near(i).filter(j=>isRoad(j)&&parent.has(j)).map(path).sort((a,b)=>a.length-b.length||a[0]-b[0]);
  if(type==='bus'){if(paths.length&&paths[0].length>=3)stops.push({i,path:paths[0]});continue}
  if(!paths.length){unserved++;continue}served.push({i,type,path:paths[0]});
 }
 for(const f of served){
  const x=f.i%citySize,y=Math.floor(f.i/citySize);
  // A bus stop offers relief to nearby non-industrial facilities only, if linked to the station.
  const bus=f.type!=='industry'&&stops.some(b=>Math.abs(b.i%citySize-x)+Math.abs(Math.floor(b.i/citySize)-y)<=2&&f.path.some(j=>b.path.includes(j)));
  const demand=weight[f.type]*Math.max(1,cityLevel(layout,f.i)),load=bus?demand*.6:demand;trips+=demand;relief+=demand-load;
  for(const i of f.path)loads[i]+=load;
  f.load=load;
 }
 // Bus vehicles also occupy the shared road network.
 for(const b of stops)for(const i of b.path)loads[i]+=1;
 const ratio=loads.map((v,i)=>v/(i===crossing?14:cityLevel(layout,i)===2&&cells[i]==='road'?40:20));
 for(const f of served)weightedCongestion+=f.load*Math.max(0,...f.path.map(i=>Math.min(1,Math.max(0,ratio[i]-1))));
 const congestion=trips?Math.min(1,weightedCongestion/trips):0;
 const servedCount=served.length,access=servedCount+unserved?servedCount/(servedCount+unserved):1;
 return {loads,ratio,stops,sites:served,served:servedCount,unserved,trips,relief,access,congestion,peak:Math.max(0,...ratio),passengerEfficiency:1-.35*congestion,cargoEfficiency:1-.45*congestion,busBonus:Math.min(.12,relief/200)};
}
function cityGrowth(layout,users,hasService){
 if(!hasService)return 0;
 const m=cityMetrics(layout),housing=m.activeUnits.housing||0;
 if(!housing)return 0;
 const riderFactor=.5+Math.min(1.5,Math.max(0,Number(users)||0)/60);
 const amenities=Math.min(.35,.04*((m.active.school||0)+(m.active.hospital||0)+(m.active.park||0)));
 return Math.min(80,Math.max(0,Math.round(3*housing*riderFactor*(1+amenities)*(1-.6*m.mobility.congestion)*(m.civic.enabled?m.civic.coverage*m.civic.satisfaction/100:1))));
}
function cityStage(layout,population,users){
 const m=cityMetrics(layout),p=Math.max(0,Number(population)||0),u=Math.max(0,Number(users)||0);
 const score=Math.min(100,Math.round(Math.min(45,m.mobility.served*3+Math.min(15,m.extraFloors*2))+Math.min(25,p/200)+Math.min(20,u/5)+10*m.mobility.access-20*m.mobility.congestion));
 return {score:Math.max(0,score),name:score>=75?'都市圏':score>=50?'市街地':score>=25?'発展地区':'駅前集落',level:score>=75?3:score>=50?2:score>=25?1:0};
}

function cityMetricsBase(layout){
 const cells=(layout||freshCityLayout()).cells,counts={},active={},activeUnits={},connected=new Set(),queue=[];let extraFloors=0,wideRoads=0,extraUpkeep=0;
 const isLink=(x,y)=>cityIn(x,y)&&(cells[cityIndex(x,y)]==='road'||(x===5&&y===6));
 const around=(x,y)=>[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b])=>cityIn(a,b));
 // A fixed level crossing at (5,6) joins the existing road on either side of the railway.
 for(const [x,y] of around(6,5))if(isLink(x,y)){const i=cityIndex(x,y);connected.add(i);queue.push([x,y]);}
 for(let k=0;k<queue.length;k++)for(const [x,y] of around(...queue[k])){const i=cityIndex(x,y);if(isLink(x,y)&&!connected.has(i)){connected.add(i);queue.push([x,y]);}}
 for(let i=0;i<cells.length;i++){
  const t=cells[i],lv=Math.max(1,cityLevel(layout,i));counts[t]=(counts[t]||0)+1;
  if(t==='road'&&lv===2){wideRoads++;extraUpkeep++;}else if(cityDenseTypes.has(t)){extraFloors+=lv-1;extraUpkeep+=(cityUpkeep[t]||0)*(lv-1);}
  if(Object.hasOwn(cityUpkeep,t)&&around(i%citySize,Math.floor(i/citySize)).some(([x,y])=>connected.has(cityIndex(x,y)))){active[t]=(active[t]||0)+1;activeUnits[t]=(activeUnits[t]||0)+lv;}
 }
 const startingRoads=freshCityLayout().cells.filter(t=>t==='road').length;
 const upkeep=extraUpkeep+Math.max(0,(counts.road||0)-startingRoads)+Object.entries(cityUpkeep).reduce((v,[t,c])=>v+c*(counts[t]||0),0);
 return {mobility:cityMobility(layout||freshCityLayout()),counts,active,activeUnits,extraFloors,wideRoads,upkeep,connectedRoads:[...connected],roadConnected:[...connected].filter(i=>cells[i]==='road').length,growth:Math.min(80,3*(activeUnits.housing||0)),passengerBonus:.015*(activeUnits.housing||0)+.035*(activeUnits.commerce||0)+.03*(active.tourism||0)+.015*((active.school||0)+(active.hospital||0))+.005*(active.park||0),cargoBonus:.10*(activeUnits.industry||0)};
}
function cityMetrics(layout){
 const m=cityMetricsBase(layout),c=cityCivicMetrics(layout,m);m.civic=c;
 const p=cityPublicMetrics(layout,m,c);m.public=p;
 if(p){Object.assign(c,{powerDemand:p.power.demand,waterDemand:p.water.demand,powerCapacity:p.power.capacity,waterCapacity:p.water.capacity,powerCoverage:p.power.coverage,waterCoverage:p.water.coverage,coverage:p.coverage,satisfaction:p.satisfaction,disconnectedUtilities:(m.counts.power||0)+(m.counts.waterworks||0)-p.power.connectedSources-p.water.connectedSources});m.upkeep+=p.lineUpkeep;}

 if(c.enabled){const factor=c.coverage*(.5+.5*c.satisfaction/100);m.passengerBonus*=factor;m.cargoBonus*=factor;m.growth=Math.round(m.growth*factor);}
 m.upkeep+=cityProjectUpkeep(layout);
 return m;
}
function cityRouteMetrics(s,r){
 const stations=region(s,r).stations,c=Math.max(1,stations.length);let upkeep=0,passengerBonus=0,cargoBonus=0;
 for(const p of stations){if(!p.cityLayout)continue;const m=cityMetrics(p.cityLayout);upkeep+=m.upkeep;passengerBonus+=(m.passengerBonus+m.mobility.busBonus)*m.mobility.passengerEfficiency;cargoBonus+=m.cargoBonus*m.mobility.cargoEfficiency;}
 return {upkeep,passengerFactor:1+Math.min(1.5,passengerBonus/c),cargoFactor:1+Math.min(3,cargoBonus/c)};
}
// v48: station catchment migration. Actual population transfers, separate reference travel indices.
const cityMoveBound=(n,a,b)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:a));
function cityLivingMetrics(layout,population,users){
 const m=cityMetrics(layout||freshCityLayout()),c=m.civic,a=m.activeUnits||{},p=cityMoveBound(population,100,50000),u=cityMoveBound(users,0,1000000),satisfaction=c.enabled?c.satisfaction:60,coverage=c.enabled?c.coverage:1;
 const housing=a.housing||0,jobs=(a.commerce||0)*8+(a.industry||0)*12,congestion=m.mobility.congestion,service=Math.min(20,u/5),score=Math.round(cityMoveBound(satisfaction*.45+coverage*15+Math.min(15,housing*3)+Math.min(15,jobs/3)+service-congestion*22,0,100));
 const access=coverage*(1-congestion*.65),cap=Math.min(20,housing*4);
 return {score,housing,jobs,satisfaction,coverage,congestion,room:Math.min(cap,50000-p),commute:Math.floor(Math.min(500,p*.025+jobs*2)*access),school:Math.floor(Math.min(200,p*.008+(a.school||0)*8)*access),shopping:Math.floor(Math.min(300,p*.012+(a.commerce||0)*12)*access)};
}
function cityMoveName(x){return String(x??'').normalize('NFKC').trim().replace(/\s+/gu,'');}
function cityMoveCoord(c){return Array.isArray(c)&&c.length===2&&c.every(Number.isFinite)&&Math.abs(c[0])<=90&&Math.abs(c[1])<=180;}
function cityMoveSame(a,b){return !!a.name&&a.name===b.name&&cityMoveCoord(a.coord)&&cityMoveCoord(b.coord)&&Math.hypot((a.coord[0]-b.coord[0])*111.195,(a.coord[1]-b.coord[1])*111.195*Math.cos((a.coord[0]+b.coord[0])*Math.PI/360))<=.5;}
function cityMigrationPlan(entries){
 // The input already contains only serviced passenger routes. Shared stations connect routes;
 // overlapping catchment records are excluded from moving to avoid a duplicate migration.
 const rows=entries.filter(e=>typeof e.route==='string'&&Number.isInteger(e.index)&&Number.isInteger(e.population)&&e.population>=100&&e.population<=50000&&e.living&&Number.isFinite(e.living.score));
 const parents=new Map(rows.map(r=>[r.route,r.route])),root=r=>{while(parents.get(r)!==r){parents.set(r,parents.get(parents.get(r)));r=parents.get(r);}return r;},unite=(a,b)=>{a=root(a);b=root(b);if(a!==b)parents.set(b,a);};
 const buckets=new Map(),duplicate=new Set();for(const e of rows){const key=cityMoveName(e.name),p={...e,name:key};if(!key||!cityMoveCoord(p.coord))continue;const bucket=buckets.get(key)||[];for(const q of bucket)if(cityMoveSame(p,q)){duplicate.add(e);duplicate.add(q.original);if(p.route!==q.route)unite(p.route,q.route);}bucket.push({...p,original:e});buckets.set(key,bucket);}
 const groups=new Map();for(const e of rows){if(duplicate.has(e)||!cityMoveCoord(e.coord)||!cityMoveName(e.name))continue;const k=root(e.route);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e);}
 const cmp=(a,b)=>a.route.localeCompare(b.route)||a.index-b.index;
 const moves=[];for(const group of groups.values()){
  const candidates=group.filter(e=>e.living.housing>0&&e.living.satisfaction>=60&&e.living.coverage>=.75&&e.living.congestion<=.55&&e.living.room>=1).sort((a,b)=>b.living.score-a.living.score||cmp(a,b));
  const donors=group.filter(e=>e.population>100).sort((a,b)=>a.living.score-b.living.score||cmp(a,b));const used=new Set();let count=0;
  for(const dest of candidates){if(count>=4||used.has(dest))continue;const src=donors.find(e=>e!==dest&&!used.has(e)&&dest.living.score-e.living.score>=12);if(!src)continue;
   const amount=Math.floor(Math.min(20,Math.max(1,Math.floor(src.population*.01)),src.population-100,50000-dest.population,dest.living.room));if(amount<=0)continue;
   moves.push({from:{route:src.route,index:src.index,name:src.name},to:{route:dest.route,index:dest.index,name:dest.name},people:amount});used.add(src);used.add(dest);count++;
  }
 }
 return moves;
}
function citySettleMigration(s,allRoutes){
 const entries=[],refs=new Map();for(const r of allRoutes){if(!n(s,r))continue;const z=ensureRegion(s,r);for(const p of z.stations)p.lastMigration=0;
  if(z.suspended||z.last?.day!==s.day||!(z.last.trips>0)||!(z.last.passengers>0)||z.stations.length<2)continue;
  z.stations.forEach((p,i)=>{const stop=r.checkpoints?.[i];if(!stop)return;const row={route:r.id,index:i,name:stop.name,coord:stop.coord,population:p.population,living:cityLivingMetrics(p.cityLayout,p.population,p.users)};entries.push(row);refs.set(JSON.stringify([r.id,i]),p);});
 }
 const moves=cityMigrationPlan(entries);for(const m of moves){const from=refs.get(JSON.stringify([m.from.route,m.from.index])),to=refs.get(JSON.stringify([m.to.route,m.to.index]));from.population-=m.people;to.population+=m.people;from.lastMigration=-m.people;to.lastMigration=m.people;}
 return moves;
}
const cityRedevelopmentPrices={housing:160,commerce:220,industry:260};
function cityRedevelopmentPlan(layout,station,arg){
 if(!validCityLayout(layout)||!cityIn(arg?.x,arg?.y))return {ok:false,message:'区画を確認してください。'};
 const i=cityIndex(arg.x,arg.y),type=layout.cells[i],level=cityLevel(layout,i);if(!Object.hasOwn(cityRedevelopmentPrices,type)||level>=3)return {ok:false,message:'Lv.1～2の住宅・商業・工業施設を選択してください。'};
 const m=cityMetrics(layout),pop=level===1?800:1800,users=level===1?15:35;if(!(station.population>=pop&&station.users>=users))return {ok:false,message:'人口 '+pop+'人・前日利用者 '+users+'人以上が必要です。'};
 if(!cityNear(i).some(j=>m.connectedRoads.includes(j)))return {ok:false,message:'駅につながる道路への接続が必要です。'};
 if(m.civic.enabled&&(m.civic.coverage<1||m.civic.satisfaction<60))return {ok:false,message:'供給率100%・満足度60以上が必要です。'};
 const levels=layout.cells.map((_,j)=>layout.levels?.[j]||0);levels[i]=level+1;const next=cityWithLevels(layout.cells,levels,layout),after=cityMetrics(next);
 if(after.mobility.congestion>.55||after.civic.enabled&&(after.civic.coverage<1||after.civic.satisfaction<60))return {ok:false,message:'再開発後の道路容量・インフラ供給が不足します。'};
 return {ok:true,next,cost:Math.floor(cityRedevelopmentPrices[type]*(level===1?1:1.5)),message:cityTypes[type]+'をLv.'+(level+1)+'へ再開発しました。'};
}

function cityPlan(s,id,i,action,arg){
 const r=byRoute.get(id);
 if(!r||!Number.isInteger(i)||i<0||i>=n(s,r)||s.bank.bankrupt||suspended(s,r))return fail('建設済みの駅・営業状態・経営状態を確認してください。');
 const station=region(s,r).stations[i],current=station.cityLayout||freshCityLayout();let next,cost=0,message='';
 if(action==='edit'&&typeof arg?.tool==='string'&&arg.tool.startsWith('project_')){
  const q=cityProjectPlan(current,arg,s.day);if(!q.ok)return q;next=q.next;cost=q.cost;message=q.message;
 }else if(action==='edit'&&cityIn(arg?.x,arg?.y)&&cityProjectAt(current,cityIndex(arg.x,arg.y))){return fail('工事・景観施設のある区画です。先に工事・施設を撤去してください。');
 }else if(action==='edit'&&arg?.tool==='redevelop'){
  const q=cityRedevelopmentPlan(current,station,arg);if(!q.ok)return q;next=q.next;cost=q.cost;message=q.message;
 }else if(action==='edit'&&['powerline','waterpipe','clear_lines'].includes(arg?.tool)){
  const q=cityLinePlan(current,arg);if(!q.ok)return q;next=q.next;cost=q.cost;message=q.message;
 }else if(action==='edit'&&typeof arg?.tool==='string'&&['zone_housing','zone_commerce','zone_industry','zone_clear'].includes(arg.tool)){
  const q=cityZonePlan(current,arg);if(!q.ok)return q;next=q.next;cost=q.cost;message=q.message;
 }else if(action==='edit'&&arg?.tool==='avenue'){
  if(!cityIn(arg.x,arg.y)||current.cells[cityIndex(arg.x,arg.y)]!=='road')return fail('既存の道路を選択してください。踏切は拡張できません。');
  const j=cityIndex(arg.x,arg.y);if(cityLevel(current,j)>=2)return fail('すでに拡張済みです。');
  const levels=current.cells.map((_,i)=>current.levels?.[i]||0);levels[j]=2;next=cityWithLevels(current.cells,levels,current);cost=35;message='道路を拡張しました。容量20→40。';
 }else if(action==='edit'){
  if(!arg||!Object.hasOwn(cityPrices,arg.tool))return fail('配置の種類が不正です。');
  const result=editCityLayout(current,arg.x,arg.y,arg.tool);if(!result.ok)return result;
  next=cityRetainLevels(current,result.layout);if(cityUtilities.has(arg.tool)||cityPublicTypes.has(arg.tool))next.civic=true;if(cityPublicTypes.has(arg.tool)&&!next.infra)next.infra=cityFreshInfra();cost=cityPrices[arg.tool];message=result.message;
 }else if(action==='reset'){
  if(!station.cityLayout)return fail('初期配置です。');next=freshCityLayout();message='初期配置に戻しました（返金なし）。';
 }else if(action==='import'){
  if(station.cityLayout)return fail('既に経営用配置があるため、上書き取り込みはできません。');
  if(!validCityLayout(arg)||arg.civic||arg.projects?.length)return fail('旧版の配置データが不正です。');
  next=cleanCityLayout({version:1,cells:arg.cells});const start=freshCityLayout().cells;
  for(let j=0;j<start.length;j++)if(start[j]!==next.cells[j]){
   const t=next.cells[j];if(buildTypes.has(t))cost+=cityPrices[t]+(buildTypes.has(start[j])?cityPrices.remove:start[j]!=='grass'?cityPrices.grass:0);
   else cost+=buildTypes.has(start[j])?cityPrices.remove+(t!=='grass'?cityPrices[t]:0):cityPrices[t];
  }
  message='旧版の設計を取り込みました（元データは保持）。';
 }else return fail('操作の種類が不正です。');
 const metrics=cityMetrics(next);
 return {ok:true,cost,next,metrics,message,affordable:s.cash>=cost};
}
function cityCommit(s,id,i,action,arg,expected){
 const r=byRoute.get(id),p=r&&region(s,r).stations[i];
 if(!p||JSON.stringify(p.cityLayout||null)!==expected)return fail('配置が更新されました。再読み込みしてください。');
 const q=cityPlan(s,id,i,action,arg);if(!q.ok)return q;if(!q.affordable)return fail('建設資金が不足しています。');
 const station=ensureRegion(s,r).stations[i];station.cityLayout=q.next;s.cash-=q.cost;
 return {ok:true,message:q.message+' 建設費 '+q.cost+'G、都市維持費 '+q.metrics.upkeep+'G/日。'};
}

// v50 line works: simulated structure per built inter-station section.
const lineStructures=Object.freeze({ground:{name:'地上',cost:120,days:2,upkeep:0},bridge:{name:'高架',cost:300,days:3,upkeep:3},tunnel:{name:'地下',cost:380,days:4,upkeep:4}});
const lineTracks=Object.freeze({single:'単線',double:'複線'});
function lineConfig(structure,track){return Object.hasOwn(lineStructures,structure)&&Object.hasOwn(lineTracks,track);}
function lineClean(raw,count){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>Math.max(0,count-1))throw Error('線路工事データの形式を確認できません。');
 const seen=new Set();return Array.from(raw,p=>{
  if(!p||!Number.isInteger(p.i)||p.i<0||p.i>=count-1||seen.has(p.i)||!lineConfig(p.structure,p.track))throw Error('線路工事区間が不正です。');
  seen.add(p.i);let job=null;
  if(p.job!==null){const j=p.job;if(!j||!lineConfig(j.structure,j.track)||!Number.isInteger(j.start)||j.start<1||!Number.isInteger(j.end)||j.end<j.start||j.end>99999||j.end-j.start>4||j.structure===p.structure&&j.track===p.track)throw Error('線路工事日程が不正です。');job={structure:j.structure,track:j.track,start:j.start,end:j.end};}
  return {i:p.i,structure:p.structure,track:p.track,job};
 }).sort((a,b)=>a.i-b.i);
}
function lineSections(s,r){
 const count=n(s,r),records=lineClean(s.regions[r.id]?.lineWorks,count),map=new Map(records.map(p=>[p.i,p]));
 return Array.from({length:Math.max(0,count-1)},(_,i)=>{const p=map.get(i)||{i,structure:'ground',track:'single',job:null};return {...p,from:r.checkpoints[i].name,to:r.checkpoints[i+1].name,km:Math.max(0,km(r,i+2)-km(r,i+1)),upkeep:lineStructures[p.structure].upkeep+(p.track==='double'?2:0)};});
}
function linePlan(s,id,i,structure,track){
 const r=byRoute.get(id);if(!r||!Number.isInteger(i)||!lineConfig(structure,track)||i<0||i>=n(s,r)-1)return fail('建設済みの駅間と設備を指定してください。');
 if(s.bank.bankrupt||suspended(s,r))return fail('経営再建・運行再開後に着工してください。');
 const p=lineSections(s,r)[i];if(p.job)return fail('この区間は工事中です。');if(p.structure===structure&&p.track===track)return fail('現在の設備と同じです。');
 const d=lineStructures[structure],structureChange=p.structure!==structure,trackChange=p.track!==track,cost=(structureChange?d.cost:0)+(trackChange?(track==='double'?180:80):0)+Math.ceil(Math.min(300,p.km)*2),days=Math.max(structureChange?d.days:0,trackChange?2:0)+(structureChange&&trackChange?1:0);
 const end=s.day+days-1;if(!Number.isInteger(s.day)||s.day<1||end>99999)return fail('工事期間がゲーム日数の上限を超えます。');
 return {ok:true,cost,days,end,affordable:s.cash>=cost,expected:JSON.stringify(p),upkeep:d.upkeep+(track==='double'?2:0)};
}
function lineCommit(s,id,i,structure,track,expected){
 const q=linePlan(s,id,i,structure,track);if(!q.ok)return q;if(expected!==q.expected)return fail('設備が変更されました。再確認してください。');if(!q.affordable)return fail('工事資金が不足しています。');
 const r=byRoute.get(id),p=lineSections(s,r)[i],z=ensureRegion(s,r),list=lineClean(z.lineWorks,n(s,r)).filter(x=>x.i!==i);list.push({i,structure:p.structure,track:p.track,job:{structure,track,start:s.day,end:q.end}});z.lineWorks=list.sort((a,b)=>a.i-b.i);s.cash-=q.cost;
 return {ok:true,message:p.from+' → '+p.to+'：着工 −'+q.cost+'G、'+q.end+'日目終了時完成予定。'};
}
function lineCancel(s,id,i){const r=byRoute.get(id);if(!r||s.bank.bankrupt||!Number.isInteger(i)||i<0||i>=n(s,r)-1)return fail('対象区間を確認してください。');const p=lineSections(s,r)[i];if(!p?.job)return fail('工事中の区間がありません。');const z=ensureRegion(s,r);z.lineWorks=lineClean(z.lineWorks,n(s,r)).map(a=>a.i===i?{...a,job:null}:a).filter(a=>a.job||a.structure!=='ground'||a.track!=='single');if(!z.lineWorks.length)delete z.lineWorks;return {ok:true,message:'工事を取り消しました。返金はありません。'};}
function lineAdvance(s){for(const r of routes){const z=s.regions[r.id];if(!z?.lineWorks?.length)continue;z.lineWorks=lineClean(z.lineWorks,n(s,r)).map(p=>p.job&&p.job.end<=s.day?{i:p.i,structure:p.job.structure,track:p.job.track,job:null}:p).filter(a=>a.job||a.structure!=='ground'||a.track!=='single');if(!z.lineWorks.length)delete z.lineWorks;}}
function lineUpkeep(s,r){return lineClean(s.regions[r.id]?.lineWorks,n(s,r)).reduce((sum,p)=>sum+lineStructures[p.structure].upkeep+(p.track==='double'?2:0),0);}
function lineCab(s,r,indices){const a=lineSections(s,r);return indices.slice(1).map((v,j)=>{const u=indices[j],p=Number.isInteger(u)&&Number.isInteger(v)&&Math.abs(u-v)===1?a[Math.min(u,v)]:null;return p?{structure:p.structure,track:p.track,electric:null}:null;});}

function cleanRegionV49(s,r,raw={}){return {suspended:raw.suspended===true,serviceDays:nonneg(raw.serviceDays,100000),supportClaimed:raw.supportClaimed===true,missionClaimed:raw.missionClaimed===true,stations:Array.from({length:n(s,r)},(_,i)=>{const p=raw.stations?.[i]||{};return {population:int(p.population,100,50000,seed(r,i)),housing:int(p.housing,0,3,0),commerce:int(p.commerce,0,3,0),tourism:int(p.tourism,0,3,0),users:nonneg(p.users,1000000),totalUsers:nonneg(p.totalUsers),lastMigration:int(p.lastMigration,-20,20,0),...(p.cityLayout==null?{}:{cityLayout:cleanCityLayout(p.cityLayout)})}}),last:raw.last&&Number.isFinite(raw.last.day)?{day:nonneg(raw.last.day),revenue:nonneg(raw.last.revenue),expenses:nonneg(raw.last.expenses),profit:int(raw.last.profit,-1e12,1e12,0),passengers:nonneg(raw.last.passengers),trips:nonneg(raw.last.trips)}:null}}
// v51. Station equipment is independent of scenic buildings and the fleet depot.
const swDefault=()=>({platforms:1,level:'ground',siding:false,storage:0});
const swLevels=Object.freeze({ground:{name:'地上駅',cost:120,days:2,upkeep:0},bridge:{name:'高架駅',cost:320,days:3,upkeep:3},tunnel:{name:'地下駅',cost:420,days:4,upkeep:4}});
function swConfig(p){return !!p&&Number.isInteger(p.platforms)&&p.platforms>=1&&p.platforms<=4&&Object.hasOwn(swLevels,p.level)&&typeof p.siding==='boolean'&&Number.isInteger(p.storage)&&p.storage>=0&&p.storage<=4;}
function swCopy(p){return {platforms:p.platforms,level:p.level,siding:p.siding,storage:p.storage};}
function swEqual(a,b){return a.platforms===b.platforms&&a.level===b.level&&a.siding===b.siding&&a.storage===b.storage;}
function swClean(raw,count){if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>count)throw Error('駅設備の保存形式が不正です。');const seen=new Set();return raw.map(p=>{if(!swConfig(p)||!Number.isInteger(p.i)||p.i<0||p.i>=count||seen.has(p.i))throw Error('駅設備の区画が不正です。');seen.add(p.i);let job=null;if(p.job!==null){const j=p.job;if(!swConfig(j)||swEqual(p,j)||!Number.isInteger(j.start)||!Number.isInteger(j.end)||j.start<1||j.end<j.start||j.end>99999||j.end-j.start>4)throw Error('駅設備の工期が不正です。');job={...swCopy(j),start:j.start,end:j.end};}return {i:p.i,...swCopy(p),job};}).sort((a,b)=>a.i-b.i);}
function swUpkeepOne(p){return (p.platforms-1)*2+swLevels[p.level].upkeep+(p.siding?2:0)+p.storage*2;}
function swCapacity(p){return p.platforms*40;}
function swStations(s,r){const count=n(s,r),map=new Map(swClean(s.regions[r.id]?.stationWorks,count).map(p=>[p.i,p]));return Array.from({length:count},(_,i)=>{const p=map.get(i)||{i,...swDefault(),job:null};return {...p,name:r.checkpoints[i].name,upkeep:swUpkeepOne(p),capacity:swCapacity(p),dwell:p.platforms>=3?1:2};});}
function swPlan(s,id,i,target){const r=byRoute.get(id);if(!r||!Number.isInteger(i)||i<0||i>=n(s,r)||!swConfig(target))return fail('建設済みの駅と設備を指定してください。');if(s.bank.bankrupt||suspended(s,r))return fail('経営再建・運行再開後に着工してください。');const p=swStations(s,r)[i];if(p.job)return fail('この駅は工事中です。');if(swEqual(p,target))return fail('現在と同じ設備です。');const d=swLevels[target.level],level=p.level!==target.level,platform=p.platforms!==target.platforms,siding=p.siding!==target.siding,storage=p.storage!==target.storage;const cost=(level?d.cost:0)+(platform?Math.abs(p.platforms-target.platforms)*(target.platforms>p.platforms?140:50):0)+(siding?(target.siding?180:60):0)+(storage?Math.abs(p.storage-target.storage)*(target.storage>p.storage?160:50):0);const days=Math.max(level?d.days:0,platform?2:0,siding?2:0,storage?3:0)+([level,platform,siding,storage].filter(Boolean).length>1?1:0),end=s.day+days-1;if(!Number.isInteger(s.day)||s.day<1||end>99999)return fail('工事日数の上限です。');return {ok:true,cost,days,end,expected:JSON.stringify(p),affordable:s.cash>=cost,upkeep:swUpkeepOne(target),capacity:swCapacity(target)};}
function swCommit(s,id,i,target,expected){const q=swPlan(s,id,i,target);if(!q.ok)return q;if(expected!==q.expected)return fail('駅設備が変更されました。再確認してください。');if(!q.affordable)return fail('工事資金が不足しています。');const r=byRoute.get(id),p=swStations(s,r)[i],z=ensureRegion(s,r),list=swClean(z.stationWorks,n(s,r)).filter(a=>a.i!==i);list.push({i,...swCopy(p),job:{...swCopy(target),start:s.day,end:q.end}});z.stationWorks=list.sort((a,b)=>a.i-b.i);s.cash-=q.cost;return {ok:true,message:p.name+'：着工 −'+q.cost+'G、'+q.end+'日目終了予定。'};}
function swCancel(s,id,i){const r=byRoute.get(id);if(!r||s.bank.bankrupt||!Number.isInteger(i)||i<0||i>=n(s,r)||!swStations(s,r)[i].job)return fail('工事中の駅を指定してください。');const z=ensureRegion(s,r);z.stationWorks=swClean(z.stationWorks,n(s,r)).map(p=>p.i===i?{...p,job:null}:p).filter(p=>p.job||!swEqual(p,swDefault()));if(!z.stationWorks.length)delete z.stationWorks;return {ok:true,message:'工事を取り消しました。返金はありません。'};}
function swAdvance(s){for(const r of routes){const z=s.regions[r.id];if(!z?.stationWorks?.length)continue;z.stationWorks=swClean(z.stationWorks,n(s,r)).map(p=>p.job&&p.job.end<=s.day?{i:p.i,...swCopy(p.job),job:null}:p).filter(p=>p.job||!swEqual(p,swDefault()));if(!z.stationWorks.length)delete z.stationWorks;}}
function swUpkeep(s,r){return swClean(s.regions[r.id]?.stationWorks,n(s,r)).reduce((sum,p)=>sum+swUpkeepOne(p),0);}
function swDemandFactor(s,r){const count=n(s,r);return count<2?1:1+Math.min(.15,swClean(s.regions[r.id]?.stationWorks,count).reduce((sum,p)=>sum+(p.platforms-1)*.05,0)/count);}
function swCab(s,r,indices){const a=swStations(s,r);return indices.map(i=>Number.isInteger(i)&&a[i]?{...swCopy(a[i]),capacity:a[i].capacity}:null);}

function cleanRegionV50(s,r,raw={}){const z=cleanRegionV49(s,r,raw),a=lineClean(raw.lineWorks,n(s,r));if(a.length)z.lineWorks=a;return z;}
function cleanRegion(s,r,raw={}){const z=cleanRegionV50(s,r,raw),a=swClean(raw.stationWorks,n(s,r));if(a.length)z.stationWorks=a;return z;}
function region(s,r){const z=s.regions[r.id];return z&&z.stations.length===n(s,r)?z:cleanRegion(s,r,z||{})}
function ensureRegion(s,r){return s.regions[r.id]=region(s,r)}
function suspended(s,r){return !!r&&s.regions[r.id]?.suspended===true}
function regionalDemand(s,r){const a=region(s,r).stations,ss=season(s),base=a.reduce((v,_,i)=>v+seed(r,i),0),population=a.reduce((v,t)=>v+t.population,0),sum=k=>a.reduce((v,t)=>v+t[k],0),c=Math.max(1,a.length),ratio=base?clamp(population/base,.25,3):1,commute=.50*ratio*(1+sum("housing")/c*.12+sum("commerce")/c*.10)*ss.commute,school=.25*ratio*(1+sum("housing")/c*.08)*ss.school,tourism=.25*(1+sum("tourism")/c*.22)*ss.tourism;return {population,basePopulation:base,commute,school,tourism,factor:clamp(commute+school+tourism,.25,4)*cityRouteMetrics(s,r).passengerFactor,stations:a,season:ss.name}}
const development={housing:{name:"住宅地",cost:180},commerce:{name:"商業施設",cost:240},tourism:{name:"観光施設",cost:220}};
function developmentQuote(s,id,i,type){const r=byRoute.get(id),a=r&&region(s,r).stations[i];return !r||!Object.hasOwn(development,type)||!a||a[type]>=3||suspended(s,r)?null:development[type].cost*(a[type]+1)}
function develop(s,id,i,type){const r=byRoute.get(id),cost=developmentQuote(s,id,i,type);if(s.bank.bankrupt||cost===null||s.cash<cost)return fail("開発条件または資金を確認してください。");const a=ensureRegion(s,r).stations[i];a[type]++;if(type==="housing")a.population=Math.min(50000,a.population+Math.ceil(seed(r,i)*.08));s.cash-=cost;return {ok:true,message:development[type].name+" Lv."+a[type]+" を整備しました。 −"+cost+"G"}}
function routeMaintenance(s,r){const c=routeMaintenanceV50(s,r),extra=swUpkeep(s,r);return {...c,network:c.network+extra,stationWorks:extra};}
function routeMaintenanceV50(s,r){const c=routeMaintenanceV49(s,r),extra=lineUpkeep(s,r);return {...c,network:c.network+extra,lineWorks:extra};}
function routeMaintenanceV49(s,r){const c=n(s,r),f=facility(s,r);return !c?{network:0,depot:0}:{network:Math.ceil((c*1.5+km(r,c)*.22+f.level*5)*(suspended(s,r)?.25:1))+cityRouteMetrics(s,r).upkeep,city:cityRouteMetrics(s,r).upkeep,depot:f.depot?(suspended(s,r)?2:6):0}}
function setSuspended(s,id,on){const r=byRoute.get(id);if(!r||n(s,r)<2||suspended(s,r)===!!on||s.bank.bankrupt)return fail("対象路線・経営状態を確認してください。");if(on&&(manualToday(s).accounts[id]?.settled||manualToday(s).routes[id]||s.manualLog.some(x=>x.day===s.day&&x.route===id)))return fail("本日確定した運転・運休があるため翌日以降に休止してください。");const cost=on?0:Math.ceil(50+n(s,r)*15);if(s.cash<cost)return fail("復活費用が不足しています。");ensureRegion(s,r).suspended=!!on;s.cash-=cost;if(on)s.trust=Math.max(35,s.trust-3);return {ok:true,message:on?"路線を休止しました。建設・配属は保持します。":"運行を復活しました。 −"+cost+"G"}}
function routeAnalysis(s,q=dayQuote(s)){return routes.filter(r=>n(s,r)>0).map(r=>{const z=region(s,r),c=routeMaintenance(s,r),a=q.details.filter(x=>x.route===r.id),revenue=a.reduce((v,x)=>v+x.revenue,0),expenses=c.network+c.depot+a.reduce((v,x)=>v+x.cost,0);return {id:r.id,name:r.name,suspended:z.suspended,revenue,expenses,profit:revenue-expenses,last:z.last}})}
function regionGoals(s,r){const z=region(s,r),d=regionalDemand(s,r),levels=z.stations.reduce((a,p)=>a+p.housing+p.commerce+p.tourism,0);return {support:{ready:n(s,r)>=2&&!z.suspended&&!z.supportClaimed&&z.serviceDays>=3&&s.trust>=70,reward:300,claimed:z.supportClaimed},mission:{ready:n(s,r)>=2&&!z.suspended&&!z.missionClaimed&&z.serviceDays>=5&&levels>=3&&d.population>=d.basePopulation*1.05,reward:500,claimed:z.missionClaimed},days:z.serviceDays,levels,population:d.population,basePopulation:d.basePopulation}}
function claimRegion(s,id,type){const r=byRoute.get(id);if(!r||!["support","mission"].includes(type)||s.bank.bankrupt)return fail("対象を確認してください。");const g=regionGoals(s,r)[type];if(!g.ready)return fail("地域支援の条件を満たしていません。");ensureRegion(s,r)[type==="support"?"supportClaimed":"missionClaimed"]=true;s.cash+=g.reward;s.regionalSupportTotal+=g.reward;return {ok:true,message:(type==="support"?"自治体支援":"地域活性化ミッション")+"： "+g.reward+"G（特別資金）"}}
function updateRegionsV47(s,d){const m=manualToday(s);for(const r of routes){if(!n(s,r))continue;const z=ensureRegion(s,r),rows=d.details.filter(x=>x.route===r.id),old=s.manualLog.filter(x=>x.day===s.day&&x.route===r.id),a=m.accounts[r.id]||{revenue:old.reduce((v,x)=>v+x.revenue,0),expenses:old.reduce((v,x)=>v+x.expenses,0),trips:old.filter(x=>x.type==="run").length},riders=rows.reduce((v,x)=>v+x.riders,0)+(m.routes[r.id]||0),trips=rows.reduce((v,x)=>v+x.trips,0)+a.trips,service=!z.suspended&&trips>0,cost=routeMaintenance(s,r),revenue=rows.reduce((v,x)=>v+x.revenue,0)+a.revenue,expenses=cost.network+cost.depot+rows.reduce((v,x)=>v+x.cost,0)+a.expenses;if(service)z.serviceDays++;const weights=z.stations.map(p=>Math.max(1,p.population*(1+p.commerce*.15+p.tourism*.12))),sum=weights.reduce((v,x)=>v+x,0);let rest=riders;z.stations.forEach((p,i)=>{const users=i===weights.length-1?rest:Math.min(rest,Math.floor(riders*weights[i]/Math.max(1,sum)));rest-=users;p.users=users;p.totalUsers+=users;const change=service?Math.max(1,Math.round(p.population*(.002+p.housing*.0007+p.commerce*.0003))):z.suspended?-Math.max(1,Math.round(p.population*.003)):0;p.population=clamp(p.population+change+cityPopulationAdjustment(p.cityLayout,p.population,p.users,service,change),100,50000);if(p.cityLayout){p.cityLayout=cityAdvance(p.cityLayout,p.population,p.users,service,s.day).layout}});z.last={day:s.day,revenue,expenses,profit:revenue-expenses,passengers:riders,trips}}}
function stationRanking(s){return routes.flatMap(r=>region(s,r).stations.map((p,i)=>({route:r.name,station:r.checkpoints[i].name,users:p.users,total:p.totalUsers,population:p.population}))).filter(x=>x.total>0).sort((a,b)=>b.users-a.users||b.total-a.total).slice(0,20)}
function demand(s,r){const d=demandV50(s,r);return {...d,passengers:Math.floor(d.passengers*swDemandFactor(s,r))};}
function demandV50(s,r){const count=n(s,r),f=facility(s,r),length=km(r,count),urban=kind(r)==="rail"?1:kind(r)==="shinkansen"?1.45:2;if(count<2||suspended(s,r))return {passengers:0,cargo:0};return {passengers:Math.floor((24+count*11+Math.min(length,160)*.6)*urban*(1+f.level*.18)*((s.trust??100)/100)*(s.incidentPeriods>0?.85:1)*market(s).p*regionalDemand(s,r).factor),cargo:Math.floor((18+count*5+Math.min(length,180)*.25)*market(s).c*cityRouteMetrics(s,r).cargoFactor)}}
function networkCost(s){let amount=0,depot=0,city=0;for(const r of routes){const c=routeMaintenance(s,r);amount+=c.network;depot+=c.depot;city+=c.city||0}return {amount,depot,city}}
function eligibleCab(s,u){const r=u&&byRoute.get(u.route),v=u&&byVehicle.get(u.model);return !!u&&!s.bank.bankrupt&&u.active&&(u.condition??100)>=20&&compatible(v,r)&&n(s,r)>=2&&!suspended(s,r)&&!vehicleSpec(v).freight&&remainingTrips(s,u)>0}
function cabContext(s,id){const u=s.fleet.find(x=>x.id===Number(id));if(!eligibleCab(s,u))return null;const r=byRoute.get(u.route),v=byVehicle.get(u.model),spec=vehicleSpec(v),pool=Math.max(0,demand(s,r).passengers-(manualToday(s).routes[r.id]||0)),riders=Math.min(spec.capacity,Math.floor(pool*clamp(1.25-u.fare/70,.16,1)));return {companyId:s.companyId,day:s.day,unit:u.id,model:u.model,route:u.route,fare:u.fare,condition:u.condition,built:n(s,r),capacity:spec.capacity,riders,remaining:remainingTrips(s,u),energyType:energyType(v)}}
function quoteCab(s,receipt){
 if(!receipt||!validId(receipt.id)||receipt.companyId!==s.companyId)return fail("別の会社の運転記録です。");
 if(s.appliedCabIds.includes(receipt.id))return fail("反映済みの運転記録です。");
 if(s.appliedCabIds.length>=5000)return fail("運転記録の管理上限に達しました。");
 if(receipt.day!==s.day)return fail("運行日が変わっています。同日の記録だけ反映できます。");
 const c=cabContext(s,receipt.unit);if(!c||receipt.model!==c.model||receipt.route!==c.route||receipt.fare!==c.fare)return fail("車両の配属・運賃・残り便数・耐久度を確認してください。");
 const a=receipt.from,b=receipt.to;if(!Number.isInteger(a)||!Number.isInteger(b)||a===b||Math.min(a,b)<0||Math.max(a,b)>=c.built||Math.abs(a-b)>4)return fail("建設済みの運転区間ではありません。");
 const r=byRoute.get(c.route),v=byVehicle.get(c.model),spec=vehicleSpec(v),dist=meta.get(r.id).dist,km=Math.max(.1,Math.round(Math.abs(dist[b]-dist[a])*10)/10),f=facility(s,r);
 const score=nonneg(receipt.score,100),lost=nonneg(receipt.lost,120),wrong=nonneg(receipt.wrong,100),retries=nonneg(receipt.retries,100),delay=nonneg(receipt.delay,36000);
 const riders=Math.min(c.riders,Math.max(0,nonneg(receipt.initial,120)+nonneg(receipt.boarded,600)-lost)),revenue=riders*c.fare,wages=spec.wage,energy=money((4+km*spec.energy)*(f.depot?.8:1)*market(s).e*(1+(100-c.condition)*.008)),incident=nonneg(receipt.incidentCost,100000),expenses=wages+energy+incident;
 const wear=Math.min(15,Math.max(1,Math.ceil((1+km/80+retries*.7+nonneg(receipt.overspeed,1000)/30)*(f.depot?.65:1)))),trustDelta=clamp((score>=90?2:score>=75?1:score<60?-3:0)-Math.min(6,wrong*2+Math.ceil(lost/8)+Math.floor(delay/120)),-10,2);
 return {ok:true,id:receipt.id,day:s.day,unit:c.unit,model:c.model,route:c.route,type:"run",km,riders,revenue,energy,wages,incident,expenses,profit:revenue-expenses,wear,trustDelta,energyType:c.energyType,score};
}
function applyManual(s,q){
 const u=s.fleet.find(x=>x.id===q.unit),m=manualToday(s);m.units[u.id]=(m.units[u.id]||0)+1;m.routes[q.route]=(m.routes[q.route]||0)+q.riders;const a=m.accounts[q.route]??={revenue:0,expenses:0,trips:0,settled:0};a.revenue+=q.revenue;a.expenses+=q.expenses;a.trips+=q.type==="run"?1:0;a.settled++;
 for(const k of ["revenue","expenses","energy","wages","incident"])m[k]+=q[k];m.passengers+=q.riders;
 s.cash+=q.profit;s.totals.revenue+=q.revenue;s.totals.expenses+=q.expenses;s.totals.passengers+=q.riders;s.trust=clamp(s.trust+q.trustDelta,35,100);
 u.condition=Math.max(0,u.condition-q.wear);u.km10=(u.km10||0)+Math.round(q.km*10);
 if(q.type==="run"){u.manualRuns=(u.manualRuns||0)+1;s.manualTotals.runs++;s.appliedCabIds.push(q.id)}
 else {m.cancelled++;s.manualTotals.cancelled++;if(q.type==="alternative"){m.alternative++;s.manualTotals.alternative++}}
 s.manualTotals.km10+=Math.round(q.km*10);s.manualTotals.revenue+=q.revenue;s.manualTotals.expenses+=q.expenses;s.manualTotals.passengers+=q.riders;
 s.manualLog.unshift(q);s.manualLog=s.manualLog.slice(0,60);
 return {...q,ok:true,message:(q.type==="run"?"運転実績反映":q.type==="alternative"?"代替輸送":"運休")+"：収支 "+q.profit+"G"};
}
function applyCab(s,receipt){const q=quoteCab(s,receipt);return q.ok?applyManual(s,q):q}
function cancelTrip(s,id,alternative=false){const c=cabContext(s,id);if(!c)return fail("残り運行便がありません。");const riders=alternative?c.riders:0,revenue=riders*c.fare,incident=alternative?Math.ceil(45+riders*c.fare*.8):15;return applyManual(s,{id:uid(),day:s.day,unit:c.unit,model:c.model,route:c.route,type:alternative?"alternative":"cancel",km:0,riders,revenue,energy:0,wages:0,incident,expenses:incident,profit:revenue-incident,wear:0,trustDelta:alternative?-1:-4,energyType:"外部輸送",score:0})}
function retireVehicle(s,id){const i=s.fleet.findIndex(u=>u.id===id);if(i<0)return fail("車両がありません。");s.fleet.splice(i,1);return {ok:true,message:"車両を廃車しました。売却収入はありません。"}}
function dayQuote(s){const {amount:network,depot,city}=networkCost(s);let revenue=0,wages=0,energy=0,passengers=0,cargo=0;const details=[];
 // A shared route-level demand pool prevents duplicate passenger counts when multiple trains operate.
 const pools=new Map();
 const units=[...s.fleet].sort((a,b)=>a.fare-b.fare||a.id-b.id);
 for(const u of units){const r=byRoute.get(u.route),v=byVehicle.get(u.model);if(!u.active||!compatible(v,r)||n(s,r)<2||suspended(s,r)||(u.condition??100)<20)continue;
 const trips=remainingTrips(s,u);if(!trips)continue;const spec=vehicleSpec(v),f=facility(s,r),length=km(r,n(s,r));if(!pools.has(r.id)){const p=demand(s,r);p.passengers=Math.max(0,p.passengers-(manualToday(s).routes[r.id]||0));pools.set(r.id,p)}const pool=pools.get(r.id);const key=spec.freight?"cargo":"passengers";const priceFactor=clamp(1.25-u.fare/70,.16,1);
 const riders=Math.min(pool[key],Math.floor(spec.capacity*trips*(.5+.5*(u.condition??100)/100)),Math.floor(pool[key]*priceFactor));pool[key]-=riders;
 const rev=riders*u.fare,w=spec.wage*trips,eng=money((4+length*spec.energy)*trips*(f.depot?.8:1)*market(s).e*(1+(100-(u.condition??100))*.008));revenue+=rev;wages+=w;energy+=eng;
 if(spec.freight)cargo+=riders;else passengers+=riders;
 details.push({route:r.id,model:u.model,id:u.id,trips,riders:spec.freight?0:riders,cargo:spec.freight?riders:0,revenue:rev,cost:w+eng})}
 const operatingExpenses=network+depot+wages+energy,operatingProfit=revenue-operatingExpenses,finance=bank.quote(s.bank,s.cash,operatingProfit),expenses=operatingExpenses+finance.interest;return {day:s.day,revenue,expenses,profit:revenue-expenses,operatingProfit,passengers,cargo,network,depot,city,wages,energy,details,...finance}
}
function nextDay(s){if(s.bank.bankrupt)return fail("経営破綻中です。再建手続を行ってください。");if(s.day>=100000)return fail("ゲーム内日数の上限です。");const d=dayQuote(s),m=manualToday(s);s.cash+=d.cashChange;bank.settle(s,d);const total={...d,revenue:d.revenue+m.revenue,expenses:d.expenses+m.expenses,profit:d.profit+m.revenue-m.expenses,passengers:d.passengers+m.passengers,wages:d.wages+m.wages,energy:d.energy+m.energy,cashChange:d.cashChange+m.revenue-m.expenses};s.last=total;s.log.unshift({day:total.day,revenue:total.revenue,expenses:total.expenses,profit:total.profit,balance:s.cash,passengers:total.passengers,cargo:total.cargo});s.log=s.log.slice(0,30);for(const d0 of d.details){const u=s.fleet.find(x=>x.id===d0.id),r=byRoute.get(d0.route);if(u){u.condition=Math.max(0,(u.condition??100)-Math.max(1,Math.ceil(d0.trips*(facility(s,r).depot?1.5:2.5))));u.km10=(u.km10||0)+Math.round(km(r,n(s,r))*d0.trips*10)}}updateRegions(s,d);nextMarket(s);s.day++;s.manualDay=emptyManual(s.day);s.incidentPeriods=Math.max(0,(s.incidentPeriods||0)-1);for(const k of ["passengers","cargo","revenue","expenses"])s.totals[k]+=d[k];return {ok:true,message:d.day+"日目の運行が終了しました。 "+s.bank.last,...total}}
function support(s){if(s.grantUsed||s.cash>=500)return fail("資金500G未満で一度だけ利用できます。");s.cash+=Math.max(0,1500-s.cash);s.grantUsed=true;return {ok:true,message:"ゲーム内の再建支援で資金を1,500Gまで回復しました。"}}
function summary(s){let points=0,complete=0,lines=0,length=0;for(const r of routes){let c=n(s,r);points+=c;if(c===r.checkpoints.length)complete++;if(c>=2){lines++;length+=km(r,c)}}return {points,complete,lines,length,vehicles:s.fleet.length,active:s.fleet.filter(u=>u.active&&u.route).length}}
function updateRegions(s,d){updateRegionsV47(s,d);citySettleMigration(s,routes);lineAdvance(s);swAdvance(s);}
return {swStations,swPlan,swCommit,swCancel,swUpkeep,swDemandFactor,swCab,lineSections,linePlan,lineCommit,lineCancel,lineUpkeep,lineCab,cityLivingMetrics,cityPlan,cityCommit,cityMetrics,cityRouteMetrics,cityGrowth,cityStage,cityAdvance,cityLevel,cityPopulationAdjustment,season,region,regionalDemand,development,developmentQuote,develop,routeMaintenance,setSuspended,suspended,routeAnalysis,regionGoals,claimRegion,stationRanking,uid,validId,eligibleCab,cabContext,quoteCab,applyCab,cancelTrip,retireVehicle,remainingTrips,manualToday,energyType,initialCash,MAX_FLEET,MAX_LEVEL,byRoute,byVehicle,kind,compatible,meta,newState,normalise,n,facility,km,buildQuote,buyBuild,vehicleSpec,buyVehicle,sellVehicle,assign,facilityQuote,upgrade,demand,dayQuote,nextDay,support,summary,market,service,serviceQuote,bank};
};
