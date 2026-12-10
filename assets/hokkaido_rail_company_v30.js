window.HOKKAIDO_COMPANY_ENGINE_FACTORY=function makeCompanyEngine(routes,vehicles){
"use strict";
const byRoute=new Map(routes.map(r=>[r.id,r])),byVehicle=new Map(vehicles.map(v=>[v.id,v]));
const initialCash=3000,MAX_FLEET=50,MAX_LEVEL=3;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const int=(v,lo,hi,fallback=lo)=>Number.isFinite(Number(v))?clamp(Math.floor(Number(v)),lo,hi):fallback;
const money=n=>Math.round(n);
const uid=()=>typeof globalThis.crypto?.randomUUID==="function"?globalThis.crypto.randomUUID():"g-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2);
const validId=x=>typeof x==="string"&&/^[a-zA-Z0-9-]{12,90}$/.test(x);
const emptyManual=day=>({day,units:{},routes:{},revenue:0,expenses:0,passengers:0,energy:0,wages:0,incident:0,cancelled:0,alternative:0});
const nonneg=(x,max=1e12)=>int(x,0,max,0);
function cleanManual(raw,day){const m=emptyManual(day);if(!raw||raw.day!==day)return m;for(const k of ["revenue","expenses","passengers","energy","wages","incident","cancelled","alternative"])m[k]=nonneg(raw[k]);for(const [k,v] of Object.entries(raw.units||{}).slice(0,1000))if(/^\d{1,10}$/.test(k))m.units[k]=nonneg(v,4);for(const [k,v] of Object.entries(raw.routes||{}).slice(0,500))if(byRoute.has(k))m.routes[k]=nonneg(v);return m}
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
function newState(name="にじフラ鉄道"){return {version:1,companyId:uid(),manualDay:emptyManual(1),appliedCabIds:[],manualLog:[],manualTotals:{runs:0,km10:0,revenue:0,expenses:0,passengers:0,cancelled:0,alternative:0},name:String(name).trim().slice(0,30)||"にじフラ鉄道",cash:initialCash,day:1,nextId:1,progress:{},facilities:{},fleet:[],log:[],last:null,totals:{passengers:0,cargo:0,revenue:0,expenses:0},grantUsed:false,trust:100,incidentPeriods:0,market:{id:0,left:2},maintenanceTotal:0,bank:bank.fresh()}}
function n(s,r){return int(s.progress[r.id],0,r.checkpoints.length,0)}
function facility(s,r){const f=s.facilities[r.id]||{};return {level:int(f.level,0,MAX_LEVEL,0),depot:!!f.depot}}
function km(r,count){return count>1?Math.max(0,meta.get(r.id).dist[count-1]-meta.get(r.id).dist[0]):0}
function normalise(raw){
 if(!raw||typeof raw!=="object")return newState();
 const s=newState(raw.name);s.cash=int(raw.cash,-1000000000,1000000000,initialCash);s.day=int(raw.day,1,100000,1);s.grantUsed=raw.grantUsed===true;s.trust=int(raw.trust,35,100,100);s.incidentPeriods=int(raw.incidentPeriods,0,99,0);const mid=int(raw.market?.id,0,news.length-1,0);s.market={id:mid,left:int(raw.market?.left,1,news[mid].days,news[mid].days)};s.maintenanceTotal=int(raw.maintenanceTotal,0,1e12,0);s.bank=bank.clean(raw.bank);if(validId(raw.companyId))s.companyId=raw.companyId;s.manualDay=cleanManual(raw.manualDay,s.day);s.appliedCabIds=[...new Set((Array.isArray(raw.appliedCabIds)?raw.appliedCabIds:[]).filter(validId))].slice(0,5000);s.manualLog=cleanReceiptLog((raw.manualLog||[]).map?raw.manualLog.map(x=>({...x,km:Math.round(Number(x.km||0)*10)})):[]);for(const k of Object.keys(s.manualTotals))s.manualTotals[k]=nonneg(raw.manualTotals?.[k]);
 const progress=raw.progress&&typeof raw.progress==="object"?raw.progress:{},fac=raw.facilities&&typeof raw.facilities==="object"?raw.facilities:{};
 for(const r of routes){const count=int(progress[r.id],0,r.checkpoints.length,0);if(count)s.progress[r.id]=count;const f=fac[r.id];if(count>=2&&f&&typeof f==="object"){const level=int(f.level,0,MAX_LEVEL,0),depot=f.depot===true;if(level||depot)s.facilities[r.id]={level,depot}}}
 const used=new Set();for(const u of Array.isArray(raw.fleet)?raw.fleet:[]){if(s.fleet.length>=MAX_FLEET||!u||!byVehicle.has(u.model))continue;const id=int(u.id,1,1000000000,0);if(!id||used.has(id))continue;used.add(id);const r=byRoute.get(u.route);const v=byVehicle.get(u.model);s.fleet.push({id,model:u.model,route:compatible(v,r)&&n(s,r)>=2?r.id:"",fare:int(u.fare,5,80,20),trips:int(u.trips,1,4,2),active:u.active!==false,condition:int(u.condition,0,100,100),km10:nonneg(u.km10),manualRuns:nonneg(u.manualRuns),services:nonneg(u.services)})}
 s.nextId=Math.max(int(raw.nextId,1,1000000000,1),...s.fleet.map(x=>x.id+1));
 const t=raw.totals||{};for(const k of Object.keys(s.totals))s.totals[k]=int(t[k],0,1e12,0);
 s.log=(Array.isArray(raw.log)?raw.log:[]).filter(l=>l&&Number.isFinite(l.day)&&Number.isFinite(l.revenue)&&Number.isFinite(l.expenses)&&Number.isFinite(l.profit)&&Number.isFinite(l.balance)).slice(0,30).map(l=>({day:l.day,revenue:l.revenue,expenses:l.expenses,profit:l.profit,balance:l.balance,passengers:int(l.passengers,0,1e9),cargo:int(l.cargo,0,1e9)}));
 const last=raw.last;if(last&&typeof last==="object"&&Number.isFinite(last.day)&&Number.isFinite(last.profit))s.last={day:last.day,revenue:int(last.revenue,0,1e9),expenses:int(last.expenses,0,1e9),profit:int(last.profit,-1e9,1e9),passengers:int(last.passengers,0,1e9),cargo:int(last.cargo,0,1e9),network:int(last.network,0,1e9),wages:int(last.wages,0,1e9),energy:int(last.energy,0,1e9),depot:int(last.depot,0,1e9),interest:int(last.interest,0,1e9),repayment:int(last.repayment,0,1e9),cashChange:int(last.cashChange,-1e9,1e9,last.profit),details:(Array.isArray(last.details)?last.details:[]).filter(x=>x&&byRoute.has(x.route)&&byVehicle.has(x.model)).slice(0,MAX_FLEET).map(x=>({route:x.route,model:x.model,id:int(x.id,1,1e9),trips:int(x.trips,1,4),riders:int(x.riders,0,1e9),cargo:int(x.cargo,0,1e9),revenue:int(x.revenue,0,1e9),cost:int(x.cost,0,1e9)}))};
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
function demand(s,r){const count=n(s,r),f=facility(s,r),length=km(r,count),urban=kind(r)==="rail"?1:kind(r)==="shinkansen"?1.45:2;return {passengers:Math.floor((24+count*11+Math.min(length,160)*.6)*urban*(1+f.level*.18)*((s.trust??100)/100)*(s.incidentPeriods>0?.85:1)*market(s).p),cargo:Math.floor((18+count*5+Math.min(length,180)*.25)*market(s).c)}}
function networkCost(s){let amount=0,depot=0;for(const r of routes){const c=n(s,r);if(!c)continue;const f=facility(s,r);amount+=Math.ceil(c*1.5+km(r,c)*.22+f.level*5);if(f.depot)depot+=6}return {amount,depot}}
function eligibleCab(s,u){const r=u&&byRoute.get(u.route),v=u&&byVehicle.get(u.model);return !!u&&!s.bank.bankrupt&&u.active&&(u.condition??100)>=20&&compatible(v,r)&&n(s,r)>=2&&!vehicleSpec(v).freight&&remainingTrips(s,u)>0}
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
 const u=s.fleet.find(x=>x.id===q.unit),m=manualToday(s);m.units[u.id]=(m.units[u.id]||0)+1;m.routes[q.route]=(m.routes[q.route]||0)+q.riders;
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
function dayQuote(s){const {amount:network,depot}=networkCost(s);let revenue=0,wages=0,energy=0,passengers=0,cargo=0;const details=[];
 // A shared route-level demand pool prevents duplicate passenger counts when multiple trains operate.
 const pools=new Map();
 const units=[...s.fleet].sort((a,b)=>a.fare-b.fare||a.id-b.id);
 for(const u of units){const r=byRoute.get(u.route),v=byVehicle.get(u.model);if(!u.active||!compatible(v,r)||n(s,r)<2||(u.condition??100)<20)continue;
 const trips=remainingTrips(s,u);if(!trips)continue;const spec=vehicleSpec(v),f=facility(s,r),length=km(r,n(s,r));if(!pools.has(r.id)){const p=demand(s,r);p.passengers=Math.max(0,p.passengers-(manualToday(s).routes[r.id]||0));pools.set(r.id,p)}const pool=pools.get(r.id);const key=spec.freight?"cargo":"passengers";const priceFactor=clamp(1.25-u.fare/70,.16,1);
 const riders=Math.min(pool[key],Math.floor(spec.capacity*trips*(.5+.5*(u.condition??100)/100)),Math.floor(pool[key]*priceFactor));pool[key]-=riders;
 const rev=riders*u.fare,w=spec.wage*trips,eng=money((4+length*spec.energy)*trips*(f.depot?.8:1)*market(s).e*(1+(100-(u.condition??100))*.008));revenue+=rev;wages+=w;energy+=eng;
 if(spec.freight)cargo+=riders;else passengers+=riders;
 details.push({route:r.id,model:u.model,id:u.id,trips,riders:spec.freight?0:riders,cargo:spec.freight?riders:0,revenue:rev,cost:w+eng})}
 const operatingExpenses=network+depot+wages+energy,operatingProfit=revenue-operatingExpenses,finance=bank.quote(s.bank,s.cash,operatingProfit),expenses=operatingExpenses+finance.interest;return {day:s.day,revenue,expenses,profit:revenue-expenses,operatingProfit,passengers,cargo,network,depot,wages,energy,details,...finance}
}
function nextDay(s){if(s.bank.bankrupt)return fail("経営破綻中です。再建手続を行ってください。");if(s.day>=100000)return fail("ゲーム内日数の上限です。");const d=dayQuote(s),m=manualToday(s);s.cash+=d.cashChange;bank.settle(s,d);const total={...d,revenue:d.revenue+m.revenue,expenses:d.expenses+m.expenses,profit:d.profit+m.revenue-m.expenses,passengers:d.passengers+m.passengers,wages:d.wages+m.wages,energy:d.energy+m.energy,cashChange:d.cashChange+m.revenue-m.expenses};s.last=total;s.log.unshift({day:total.day,revenue:total.revenue,expenses:total.expenses,profit:total.profit,balance:s.cash,passengers:total.passengers,cargo:total.cargo});s.log=s.log.slice(0,30);for(const d0 of d.details){const u=s.fleet.find(x=>x.id===d0.id),r=byRoute.get(d0.route);if(u){u.condition=Math.max(0,(u.condition??100)-Math.max(1,Math.ceil(d0.trips*(facility(s,r).depot?1.5:2.5))));u.km10=(u.km10||0)+Math.round(km(r,n(s,r))*d0.trips*10)}}nextMarket(s);s.day++;s.manualDay=emptyManual(s.day);s.incidentPeriods=Math.max(0,(s.incidentPeriods||0)-1);for(const k of ["passengers","cargo","revenue","expenses"])s.totals[k]+=d[k];return {ok:true,message:d.day+"日目の運行が終了しました。 "+s.bank.last,...total}}
function support(s){if(s.grantUsed||s.cash>=500)return fail("資金500G未満で一度だけ利用できます。");s.cash+=Math.max(0,1500-s.cash);s.grantUsed=true;return {ok:true,message:"ゲーム内の再建支援で資金を1,500Gまで回復しました。"}}
function summary(s){let points=0,complete=0,lines=0,length=0;for(const r of routes){let c=n(s,r);points+=c;if(c===r.checkpoints.length)complete++;if(c>=2){lines++;length+=km(r,c)}}return {points,complete,lines,length,vehicles:s.fleet.length,active:s.fleet.filter(u=>u.active&&u.route).length}}
return {uid,validId,eligibleCab,cabContext,quoteCab,applyCab,cancelTrip,retireVehicle,remainingTrips,manualToday,energyType,initialCash,MAX_FLEET,MAX_LEVEL,byRoute,byVehicle,kind,compatible,meta,newState,normalise,n,facility,km,buildQuote,buyBuild,vehicleSpec,buyVehicle,sellVehicle,assign,facilityQuote,upgrade,demand,dayQuote,nextDay,support,summary,market,service,serviceQuote,bank};
};
