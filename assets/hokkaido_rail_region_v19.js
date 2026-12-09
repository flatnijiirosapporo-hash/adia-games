window.HOKKAIDO_REGION_ENGINE_FACTORY=function regionEngine(data){
"use strict";
const refs=new Map(data.routes.map(r=>[r.id,r]));
const buildings={
 housing:{name:"住宅街",icon:"🏠",cost:300,maintenance:12,housing:120,jobs:0},
 shop:{name:"商業施設",icon:"🏬",cost:360,maintenance:15,jobs:40},
 school:{name:"学校",icon:"🏫",cost:450,maintenance:22,jobs:12},
 hospital:{name:"病院",icon:"🏥",cost:600,maintenance:30,jobs:24},
 park:{name:"公園",icon:"🌳",cost:140,maintenance:6,jobs:2},
 hotel:{name:"観光施設",icon:"🏨",cost:450,maintenance:18,jobs:25},
 farm:{name:"農地",icon:"🚜",cost:240,maintenance:10,jobs:18},
 factory:{name:"工業施設",icon:"🏭",cost:520,maintenance:24,jobs:55},
 freight:{name:"貨物駅",icon:"📦",cost:420,maintenance:16,jobs:10},
 bus:{name:"バス乗継施設",icon:"🚌",cost:240,maintenance:10,jobs:8},
 airport:{name:"空港連携施設",icon:"✈️",cost:950,maintenance:40,jobs:30},
 port:{name:"港湾連携施設",icon:"🚢",cost:850,maintenance:35,jobs:28}
};
const crops={potato:"じゃがいも",corn:"とうもろこし",onion:"玉ねぎ",wheat:"小麦",rice:"米"}, goods={...crops,products:"工業製品"};
const prices={potato:2,corn:2,onion:2,wheat:2,rice:2,products:3};
const regionalEvents=[{"name":"平年並み","icon":"☀️","months":2,"harvest":1,"tourism":1,"price":1,"cost":1,"growth":1},{"name":"豊作","icon":"🌾","months":2,"harvest":1.5,"tourism":1,"price":0.85,"cost":1,"growth":1.05},{"name":"長雨・不作","icon":"🌧️","months":2,"harvest":0.55,"tourism":0.85,"price":1.35,"cost":1.1,"growth":0.9},{"name":"観光フェスティバル","icon":"🎉","months":2,"harvest":1,"tourism":1.8,"price":1.15,"cost":1.05,"growth":1.1},{"name":"工業需要の増加","icon":"🏭","months":3,"harvest":1,"tourism":1,"price":1.35,"cost":1.15,"growth":1.2},{"name":"生活費上昇","icon":"📈","months":2,"harvest":0.9,"tourism":0.75,"price":1.2,"cost":1.3,"growth":0.7}];
function climate(s){const month=(s.month-1)%12+1,season=month>=3&&month<=5?'春':month>=6&&month<=8?'夏':month>=9&&month<=11?'秋':'冬',seasons={春:{harvest:.7,tourism:1,cost:1},夏:{harvest:1.1,tourism:1.3,cost:1},秋:{harvest:1.5,tourism:1.1,cost:1},冬:{harvest:.25,tourism:1.4,cost:1.3}},e=regionalEvents[s.event?.id??0]||regionalEvents[0],q=seasons[season];return {...e,season,calendarMonth:month,left:s.event?.left??2,harvest:e.harvest*q.harvest,tourism:e.tourism*q.tourism,cost:e.cost*q.cost}}
function nextEvent(s,rng=Math.random){if(s.event.left>1){s.event.left--;return}const ids=regionalEvents.map((_,i)=>i).filter(i=>i!==s.event.id),id=ids[Math.min(ids.length-1,Math.floor(rng()*ids.length))];s.event={id,left:regionalEvents[id].months}}
const caps={stations:2000,routes:200,slots:20,month:1200};
const num=(v,min,max,f=min)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.floor(Number(v)))):f;
const text=(v,n=40)=>String(v??"").trim().slice(0,n), validCoord=c=>Array.isArray(c)&&c.length===2&&c.every(x=>typeof x==="number"&&Number.isFinite(x))&&c[0]>=40&&c[0]<=46.5&&c[1]>=138&&c[1]<=147;
const ok=(message,other={})=>({ok:true,message,...other}),fail=message=>({ok:false,message});
const emptyStock=()=>Object.fromEntries(Object.keys(goods).map(k=>[k,0]));
const emptyBuildings=()=>Object.fromEntries(Object.keys(buildings).map(k=>[k,0]));
function district(){return {population:0,buildings:emptyBuildings(),crop:"potato",stock:emptyStock(),last:null}}
function fresh(){return {version:1,name:"にじフラ地域開発",cash:10000,month:1,next:1,stations:[],routes:[],districts:{},log:[],supportUsed:false,trust:100,incidentPeriods:0,event:{id:0,left:2},totals:{passengers:0,freight:0,exports:0,production:0}}}
function normalizeNetwork(raw){
 const stations=[],routes=[],ids=new Set(),rids=new Set();let next=1;
 for(const st of Array.isArray(raw?.stations)?raw.stations.slice(0,caps.stations):[]){if(!st||typeof st.id!=="string"||!/^s[1-9][0-9]{0,8}$/.test(st.id)||ids.has(st.id)||!validCoord(st.coord)||!text(st.name))continue;ids.add(st.id);next=Math.max(next,Number(st.id.slice(1))+1);stations.push({id:st.id,name:text(st.name),coord:st.coord.map(x=>Math.round(x*1e6)/1e6)})}
 for(const r of Array.isArray(raw?.routes)?raw.routes.slice(0,caps.routes):[]){if(!r||typeof r.id!=="string"||!/^r[1-9][0-9]{0,8}$/.test(r.id)||rids.has(r.id)||!text(r.name))continue;const stops=[];for(const id of Array.isArray(r.stops)?r.stops.slice(0,300):[]){if(!ids.has(id)||id===stops.at(-1))break;stops.push(id)}if(stops.length<2)continue;rids.add(r.id);next=Math.max(next,Number(r.id.slice(1))+1);routes.push({id:r.id,name:text(r.name),source:refs.has(r.source)?r.source:null,color:/^#[0-9a-f]{6}$/i.test(r.color||"")?r.color:"#008b62",stops})}
 return {stations,routes,next}
}
function normalize(raw){
 if(!raw||typeof raw!=="object")return fresh();const s=fresh(),n=normalizeNetwork(raw);Object.assign(s,n);
 s.name=text(raw.name)||s.name;s.cash=num(raw.cash,-1e12,1e12,10000);s.month=num(raw.month,1,caps.month,1);s.next=Math.max(n.next,num(raw.next,1,1e9,1));s.supportUsed=raw.supportUsed===true;s.trust=num(raw.trust,35,100,100);s.incidentPeriods=num(raw.incidentPeriods,0,99,0);const eid=num(raw.event?.id,0,regionalEvents.length-1,0);s.event={id:eid,left:num(raw.event?.left,1,regionalEvents[eid].months,regionalEvents[eid].months)};
 for(const st of s.stations){const old=raw.districts?.[st.id];if(!old||typeof old!=="object")continue;const d=district();let remain=caps.slots;for(const k of Object.keys(buildings)){d.buildings[k]=num(old.buildings?.[k],0,remain,0);remain-=d.buildings[k]}d.population=num(old.population,0,d.buildings.housing*120,0);d.crop=Object.hasOwn(crops,old.crop)?old.crop:"potato";for(const k of Object.keys(goods))d.stock[k]=num(old.stock?.[k],0,1e9,0);if(old.last&&Number.isInteger(old.last.month)&&old.last.month>=1&&old.last.month<s.month){d.last={month:old.last.month,crop:Object.hasOwn(crops,old.last.crop)?old.last.crop:d.crop,harvest:num(old.last.harvest,0,1e9,0),products:num(old.last.products,0,1e9,0),shipped:num(old.last.shipped,0,1e9,0),passengers:num(old.last.passengers,0,1e9,0),delta:num(old.last.delta,-2400,2400,0)}}s.districts[st.id]=d}
 for(const k of Object.keys(s.totals))s.totals[k]=num(raw.totals?.[k],0,1e12,0);
 s.log=(Array.isArray(raw.log)?raw.log:[]).filter(x=>x&&Number.isFinite(x.month)&&Number.isFinite(x.balance)&&Number.isFinite(x.revenue)&&Number.isFinite(x.cost)&&Number.isFinite(x.population)&&Number.isFinite(x.passengers)&&Number.isFinite(x.freight)&&Number.isFinite(x.exports)).slice(0,24).map(x=>({month:num(x.month,1,caps.month),balance:num(x.balance,-1e12,1e12),revenue:num(x.revenue,0,1e12),cost:num(x.cost,0,1e12),population:num(x.population,0,1e9),passengers:num(x.passengers,0,1e9),freight:num(x.freight,0,1e9),exports:num(x.exports,0,1e9)}));
 return s
}
function adopt(raw){const completed=Array.isArray(raw?.routes)?raw.routes.map(r=>{if(!r||!Array.isArray(r.stops))return r;const i=Array.isArray(r.edges)?r.edges.findIndex(edge=>edge?.work?.left>0):-1;return i<0?r:{...r,stops:r.stops.slice(0,i+1)}}):[];const n=normalizeNetwork({...raw,routes:completed});if(!n.routes.length)return fail("2地点以上をつないだ路線のある自由建設セーブを選んでください。");const s=fresh();Object.assign(s,n);return ok("自由建設の鉄道網をコピーしました。元のセーブは変更していません。",{state:s})}
function importRoute(s,id){
 const r=refs.get(id);if(!r)return fail("資料区間がありません。");if(s.routes.some(x=>x.source===id))return fail("取り込み済みです。");if(s.routes.length>=caps.routes)return fail("路線上限です。");
 const plan=[],stops=[];let next=s.next;const clean=n=>text(n).normalize("NFKC").replace(/\(周回完了\)/g,"").replace(/\s/g,"");
 for(const p of r.checkpoints){if(!validCoord(p.coord)||!text(p.name))return fail("資料の地点情報を確認できません。");const name=clean(p.name);let st=[...s.stations,...plan].find(x=>clean(x.name)===name&&Math.abs(x.coord[0]-p.coord[0])+Math.abs(x.coord[1]-p.coord[1])<.000005);if(!st){st={id:"s"+next++,name:text(p.name).replace(/（周回完了）|\(周回完了\)/g,""),coord:p.coord.slice()};plan.push(st)}if(st.id!==stops.at(-1))stops.push(st.id)}
 if(stops.length<2||s.stations.length+plan.length>caps.stations)return fail("地点数の上限または資料条件を確認してください。");const line={id:"r"+next++,name:text(r.name),source:id,color:/^#[0-9a-f]{6}$/i.test(r.color||"")?r.color:"#008b62",stops};s.next=next;s.stations.push(...plan);s.routes.push(line);return ok("資料の鉄道区間を追加しました。",{id:line.id,station:stops[0]})
}
function get(s,id){return s.districts[id]||district()}
function built(d){return Object.values(d.buildings).reduce((a,b)=>a+b,0)}
function build(s,id,k){if(!s.stations.some(x=>x.id===id)||!Object.hasOwn(buildings,k))return fail("駅と施設を選択してください。");const d=get(s,id);if(built(d)>=caps.slots)return fail("駅周辺は20施設までです。");if(s.cash<buildings[k].cost)return fail("建設資金が足りません。");s.cash-=buildings[k].cost;d.buildings[k]++;s.districts[id]=d;return ok(buildings[k].name+"を建設しました。")}
function remove(s,id,k){const d=s.districts[id];if(!d||!Object.hasOwn(buildings,k)||!d.buildings[k])return fail("取り壊す施設がありません。");if(k==="housing"&&d.population>(d.buildings.housing-1)*120)return fail("住民が住む住宅は取り壊せません。");d.buildings[k]--;s.cash+=Math.floor(buildings[k].cost*.25);return ok(buildings[k].name+"を撤去しました。")}
function crop(s,id,k){if(!s.stations.some(x=>x.id===id)||!Object.hasOwn(crops,k))return fail("駅と作物を選択してください。");const d=get(s,id);d.crop=k;s.districts[id]=d;return ok("栽培する作物を"+crops[k]+"に設定しました。")}
function topology(s){
 const adj=new Map(s.stations.map(st=>[st.id,new Set()])),lines=new Map(s.stations.map(st=>[st.id,new Set()]));
 for(const r of s.routes){for(const id of r.stops)lines.get(id)?.add(r.id);for(let i=1;i<r.stops.length;i++){const a=r.stops[i-1],b=r.stops[i];adj.get(a)?.add(b);adj.get(b)?.add(a)}}
 const component=new Map();let n=0;for(const id of adj.keys()){if(component.has(id))continue;const stack=[id];component.set(id,n);while(stack.length){for(const v of adj.get(stack.pop())){if(!component.has(v)){component.set(v,n);stack.push(v)}}}n++}return {adj,lines,component}
}
function monthQuote(s){
 const graph=topology(s),rows=[],byId=new Map(),env=climate(s);let revenue=0,cost=0,passengers=0,freight=0,exports=0,production=0,population=0,localUse=0,railPassengers=0,externalPassengers=0;
 // All quantities are fictional monthly units. Undeveloped stations are not simulated.
 for(const st of s.stations){
  const d=s.districts[st.id];if(!d||(!built(d)&&!d.population&&!Object.values(d.stock).some(Boolean)))continue;const b=d.buildings,rail=graph.adj.get(st.id).size>0,lineCount=graph.lines.get(st.id).size,capacity=b.housing*120;
  const jobs=Object.entries(buildings).reduce((sum,[k,v])=>sum+b[k]*v.jobs,0);
  const attraction=Math.min(1,.28+(rail?.22:0)+Math.min(.18,b.school*.07+b.hospital*.08+b.park*.035)+Math.min(.17,jobs/Math.max(80,capacity)*.25)+Math.min(.15,b.bus*.06+b.hotel*.035+b.airport*.025+b.port*.025));
  const target=Math.min(capacity,Math.floor(capacity*attraction*env.growth));const change=target-d.population,pop=Math.min(capacity,Math.max(0,d.population+(change>0?Math.min(change,Math.max(1,Math.ceil(change*.32))):change<0?Math.max(change,-Math.max(1,Math.ceil(-change*.2))):0)));
  const visitors=Math.floor((b.hotel*35+b.airport*30+b.port*20)*((s.trust??100)/100)*env.tourism),rawDemand=Math.floor((pop*.9+jobs*.7+visitors)*((s.trust??100)/100)*(s.incidentPeriods>0?.85:1)),railCap=rail?lineCount*110+b.bus*55:0,railP=Math.min(rawDemand,railCap),outside=Math.min(Math.max(0,rawDemand-railP),b.bus*35+b.airport*70+b.port*45),p=railP+outside;
  const stock={...d.stock},made=emptyStock();made[d.crop]=Math.floor(b.farm*70*env.harvest);made.products=b.factory*55;for(const k of Object.keys(goods))stock[k]+=made[k];const produced=Object.values(made).reduce((a,b)=>a+b,0);
  const foodDemand=Math.ceil(pop*.24)+b.shop*18+b.hotel*12,need={food:foodDemand,products:Math.ceil(pop*.1)+b.shop*12+b.hospital*6};const local=emptyStock();
  for(const k of Object.keys(crops)){const take=Math.min(stock[k],need.food);stock[k]-=take;need.food-=take;local[k]=take}
  const take=Math.min(stock.products,need.products);stock.products-=take;need.products-=take;local.products=take;
  const maintenance=Object.entries(buildings).reduce((sum,[k,v])=>sum+b[k]*v.maintenance,0),baseRevenue=Math.floor(pop*.5+Math.min(jobs,Math.ceil(pop*.6))*1.1+p*.22+visitors*.3);
  const row={id:st.id,name:st.name,population:pop,delta:pop-d.population,capacity,jobs,visitors,railPassengers:railP,externalPassengers:outside,passengers:p,produced,made,stock,need,local,railIn:emptyStock(),railOut:emptyStock(),externalOut:emptyStock(),terminalCapacity:rail?Math.floor(b.freight*100*(s.incidentPeriods>0?.85:1)):0,externalCapacity:b.port*90+b.airport*55,revenue:baseRevenue,cost:Math.ceil(maintenance*env.cost),component:graph.component.get(st.id),lineCount};
  rows.push(row);byId.set(st.id,row);population+=pop;passengers+=p;railPassengers+=railP;externalPassengers+=outside;production+=produced;localUse+=Object.values(local).reduce((a,b)=>a+b,0)
 }
 // Within each rail-connected component, transfer goods from surplus districts to unmet demand.
 const components=new Map();for(const r of rows){if(!components.has(r.component))components.set(r.component,[]);components.get(r.component).push(r)}
 for(const group of components.values()){
  for(const buyer of group){if(!buyer.terminalCapacity)continue;for(const k of Object.keys(goods)){const needKey=k==="products"?"products":"food";if(!buyer.need[needKey]||!buyer.terminalCapacity)continue;for(const seller of group){if(seller===buyer||!seller.terminalCapacity||!seller.stock[k])continue;const q=Math.min(buyer.need[needKey],buyer.terminalCapacity,seller.terminalCapacity,seller.stock[k]);if(q<=0)continue;seller.stock[k]-=q;seller.terminalCapacity-=q;buyer.terminalCapacity-=q;buyer.need[needKey]-=q;buyer.railIn[k]+=q;seller.railOut[k]+=q;seller.revenue+=Math.round(q*prices[k]*env.price);freight+=q;if(!buyer.need[needKey]||!buyer.terminalCapacity)break}}}
 }
 // Remaining stock can be exported through fictional airport/port gateways, limited by facility capacity.
 for(const r of rows){for(const k of Object.keys(goods)){const q=Math.min(r.stock[k],r.externalCapacity);r.stock[k]-=q;r.externalCapacity-=q;r.externalOut[k]=q;r.revenue+=Math.round(q*prices[k]*env.price);exports+=q}revenue+=r.revenue;cost+=r.cost}
 return {month:s.month,rows,population,passengers,railPassengers,externalPassengers,freight,exports,production,localUse,revenue,cost,profit:revenue-cost};
}
function advance(s){if(s.month>=caps.month)return fail("ゲーム内の月数上限です。");const q=monthQuote(s);for(const r of q.rows){const d=get(s,r.id);d.population=r.population;d.stock={...r.stock};d.last={month:s.month,crop:d.crop,harvest:r.made[d.crop],products:r.made.products,shipped:Object.values(r.railOut).reduce((a,b)=>a+b,0)+Object.values(r.externalOut).reduce((a,b)=>a+b,0),passengers:r.passengers,delta:r.delta};s.districts[r.id]=d}s.cash+=q.profit;s.log.unshift({month:s.month,balance:s.cash,revenue:q.revenue,cost:q.cost,population:q.population,passengers:q.passengers,freight:q.freight,exports:q.exports});s.log=s.log.slice(0,24);nextEvent(s);s.month++;s.incidentPeriods=Math.max(0,(s.incidentPeriods||0)-1);for(const k of ["passengers","freight","exports","production"])s.totals[k]+=q[k];return ok(q.month+"か月目の発展・輸送を確定しました。",{quote:q})}
function support(s){if(s.supportUsed||s.cash>=500)return fail("資金500G未満のとき一度だけ利用できます。");s.cash=2500;s.supportUsed=true;return ok("再建支援で2,500Gに回復しました。")}
function summary(s){let pop=0,count=0,facilities=0;for(const d of Object.values(s.districts)){pop+=d.population;const n=built(d);if(n)count++;facilities+=n}return {population:pop,districts:count,facilities,stations:s.stations.length,routes:s.routes.length}}
function exchange(s){const districts=s.stations.filter(st=>s.districts[st.id]?.buildings.farm>0).map(st=>({stationId:st.id,name:st.name,crop:s.districts[st.id].crop,available:s.districts[st.id].stock[s.districts[st.id].crop],unit:"game-unit"}));return {schema:"nijifla-farm-logistics-v1",mode:"read-only-export",gameMonth:s.month,districts}}
return {refs,buildings,crops,goods,prices,caps,fresh,normalize,adopt,importRoute,get,built,build,remove,crop,topology,monthQuote,advance,support,summary,exchange,climate}
};
