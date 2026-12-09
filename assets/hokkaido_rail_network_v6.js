window.HOKKAIDO_FREE_NETWORK_FACTORY=function networkEngine(data,vehicles){
 "use strict";
 const src=new Map(data.routes.map(r=>[r.id,r])),fleet=new Map(vehicles.map(v=>[v.id,v]));
 const types=["rail","shinkansen","subway","sapporo-tram","hakodate-tram"],palette=["#007c59","#285da8","#d97706","#a63c81","#6d49b1","#bd3035"];
 const caps={stations:2000,routes:200,stops:300,trains:30};
 const fail=message=>({ok:false,message}),ok=(message,extra={})=>({ok:true,message,...extra});
 const str=(x,max=40)=>String(x??"").trim().slice(0,max),num=(x,min,max,fallback=min)=>Number.isFinite(Number(x))?Math.max(min,Math.min(max,Number(x))):fallback;
 const coord=c=>Array.isArray(c)&&c.length===2&&c.every(x=>typeof x==="number"&&Number.isFinite(x))&&c[0]>=40&&c[0]<=46.5&&c[1]>=138&&c[1]<=147;
 const cleanCoord=c=>c.map(x=>Math.round(x*1e6)/1e6),color=x=>/^#[0-9a-f]{6}$/i.test(x||"")?x:palette[0];
 const nameKey=x=>str(x).normalize("NFKC").replace(/（周回完了）|\(周回完了\)/g,"").replace(/\s/g,"");
 const same=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])<.000005;
 const typeFor=r=>r.id==="shinkansen"?"shinkansen":r.id==="sapporo-tram"?"sapporo-tram":r.id.startsWith("hakodate-tram-")?"hakodate-tram":r.railType==="subway"||/^sapporo-(namboku|tozai|toho)$/.test(r.id)?"subway":"rail";
 const getStation=(s,id)=>s.stations.find(x=>x.id===id),getRoute=(s,id)=>s.routes.find(x=>x.id===id),getTrain=(s,id)=>s.trains.find(x=>x.id===id);
 const ids=(s,p)=>p+String(s.next++);
 function fresh(){return {version:1,name:"わたしの北海道鉄道",next:1,stations:[],routes:[],trains:[]}}
 function infra(v={}){return {track:v.track==="double"?"double":"single",electric:v.electric===true,structure:["ground","bridge","tunnel"].includes(v.structure)?v.structure:"ground"}}
 function validRef(ref){if(!ref||typeof ref!=="object")return null;const r=src.get(ref.source);return r&&Number.isInteger(ref.from)&&Number.isInteger(ref.to)&&ref.from>=0&&ref.to>ref.from&&ref.to<r.path.length?{source:r.id,from:ref.from,to:ref.to}:null}
 function normalize(raw){
  const s=fresh();if(!raw||typeof raw!=="object")return s;s.name=str(raw.name,40)||s.name;let max=0;const used=new Set();
  function claim(id,p){if(typeof id!=="string"||!new RegExp("^"+p+"[1-9][0-9]{0,8}$").test(id)||used.has(id))return false;used.add(id);max=Math.max(max,Number(id.slice(1)));return true}
  for(const st of Array.isArray(raw.stations)?raw.stations.slice(0,caps.stations):[]){if(!st||!coord(st.coord)||!str(st.name)||!claim(st.id,"s"))continue;s.stations.push({id:st.id,name:str(st.name),coord:cleanCoord(st.coord)})}
  const stationSet=new Set(s.stations.map(x=>x.id)),sources=new Set();
  for(const r of Array.isArray(raw.routes)?raw.routes.slice(0,caps.routes):[]){
   if(!r||!str(r.name)||!types.includes(r.type)||!claim(r.id,"r"))continue;
   const stopList=Array.isArray(r.stops)?r.stops.slice(0,caps.stops):[],stops=[],edges=[];
   for(const [i,id] of stopList.entries()){if(!stationSet.has(id)||i>0&&id===stops.at(-1))break;stops.push(id);if(i>0){const old=Array.isArray(r.edges)?r.edges[i-1]||{}:{};edges.push({...infra(old),ref:validRef(old.ref)})}}
   const source=src.has(r.source)&&!sources.has(r.source)?r.source:null;if(source)sources.add(source);
   s.routes.push({id:r.id,name:str(r.name),type:r.type,color:color(r.color),source,stops,edges})
  }
  for(const t of Array.isArray(raw.trains)?raw.trains.slice(0,caps.trains):[]){if(!t||!claim(t.id,"t"))continue;const r=getRoute(s,t.route),v=fleet.get(t.model);if(!r||r.stops.length<2||!v||v.type!==r.type)continue;s.trains.push({id:t.id,name:str(t.name)||v.name,route:r.id,model:v.id,direction:t.direction==="reverse"?"reverse":"forward",speed:num(t.speed,.5,4,1),active:t.active!==false})}
  s.next=Math.max(max+1,Math.floor(num(raw.next,1,999999999,1)));return s
 }
 function createStation(s,name,c){if(!str(name))return fail("駅名を入力してください。");if(!coord(c))return fail("北海道周辺の地図内を選んでください。");if(s.stations.length>=caps.stations)return fail("駅の保存上限です。");const st={id:ids(s,"s"),name:str(name),coord:cleanCoord(c)};s.stations.push(st);return ok(st.name+"を設置しました。",{id:st.id})}
 function renameStation(s,id,name){const st=getStation(s,id);if(!st||!str(name))return fail("駅名を入力してください。");st.name=str(name);return ok("駅名を変更しました。")}
 function deleteStation(s,id){if(s.routes.some(r=>r.stops.includes(id)))return fail("路線が使用している駅は削除できません。先に路線から外してください。");const i=s.stations.findIndex(x=>x.id===id);if(i<0)return fail("駅がありません。");s.stations.splice(i,1);return ok("駅を削除しました。")}
 function createRoute(s,name,type="rail",c=palette[0]){if(!str(name)||!types.includes(type))return fail("路線名・種類を入力してください。");if(s.routes.length>=caps.routes)return fail("路線の保存上限です。");const r={id:ids(s,"r"),name:str(name),type,color:color(c),source:null,stops:[],edges:[]};s.routes.push(r);return ok(r.name+"を作成しました。",{id:r.id})}
 function editRoute(s,id,name,c){const r=getRoute(s,id);if(!r||!str(name))return fail("路線名を入力してください。");r.name=str(name);r.color=color(c);return ok("路線情報を変更しました。")}
 function deleteRoute(s,id){const i=s.routes.findIndex(r=>r.id===id);if(i<0)return fail("路線がありません。");s.routes.splice(i,1);s.trains=s.trains.filter(t=>t.route!==id);return ok("路線と配属列車を削除しました。駅は残ります。")}
 function append(s,rid,sid,settings={}){const r=getRoute(s,rid),st=getStation(s,sid);if(!r||!st)return fail("路線と駅を選んでください。");if(r.stops.length>=caps.stops)return fail("この路線の地点上限です。");if(r.stops.at(-1)===sid)return fail("同じ駅を連続してつなぐことはできません。");if(r.stops.length)r.edges.push({...infra(settings),ref:null});r.stops.push(sid);return ok(st.name+"を路線につなぎました。")}
 function pop(s,id){const r=getRoute(s,id);if(!r||!r.stops.length)return fail("取り消す地点がありません。");r.stops.pop();r.edges.pop();if(r.stops.length<2)s.trains=s.trains.filter(t=>t.route!==id);return ok("最後の地点を外しました。駅は残ります。")}
 function editEdge(s,id,i,settings){const r=getRoute(s,id);if(!r||!Number.isInteger(i)||!r.edges[i])return fail("線路区間を選択してください。");r.edges[i]={...infra(settings),ref:r.edges[i].ref};return ok("線路の設備を変更しました。")}
 function importRoute(s,id){
  const ref=src.get(id);if(!ref||ref.checkpoints.length<2)return fail("参照路線がありません。");if(s.routes.some(r=>r.source===id))return fail("この参照路線は建設済みです。");if(s.routes.length>=caps.routes||ref.checkpoints.length>caps.stops)return fail("保存上限を超えます。");
  if(ref.checkpoints.some(p=>!coord(p.coord)||!Number.isInteger(p.at)||p.at<0||p.at>=ref.path.length))return fail("資料の座標または地点番号に問題があります。");
  const planned=[],choices=[];for(const p of ref.checkpoints){const c=cleanCoord(p.coord),nm=nameKey(p.name);const found=[...s.stations,...planned].find(st=>nameKey(st.name)===nm&&same(st.coord,c));if(found){choices.push(found);continue}const st={id:null,name:str(p.name).replace(/（周回完了）|\(周回完了\)/g,""),coord:c};planned.push(st);choices.push(st)}
  if(s.stations.length+planned.length>caps.stations)return fail("駅の保存上限を超えます。");
  for(let i=1;i<choices.length;i++)if(choices[i]===choices[i-1]||ref.checkpoints[i].at<=ref.checkpoints[i-1].at)return fail("資料の地点順序に問題があります。");
  for(const st of planned){st.id=ids(s,"s");s.stations.push(st)}
  const r={id:ids(s,"r"),name:str(ref.name),type:typeFor(ref),color:color(ref.color||palette[s.routes.length%palette.length]),source:id,stops:choices.map(x=>x.id),edges:ref.checkpoints.slice(1).map((p,i)=>({...infra({}),ref:{source:id,from:ref.checkpoints[i].at,to:p.at}}))};
  s.routes.push(r);return ok("資料の区間を建設しました。",{id:r.id,addedStations:planned.length})
 }
 function geometry(s,r,i){const a=getStation(s,r.stops[i]),b=getStation(s,r.stops[i+1]);if(!a||!b)return [];const e=r.edges[i],v=validRef(e?.ref);const path=v?[a.coord,...src.get(v.source).path.slice(v.from,v.to+1),b.coord]:[a.coord,b.coord];return path.filter((p,j)=>coord(p)&&(j===0||!same(p,path[j-1])))}
 function hav(a,b){const rad=Math.PI/180,d=(b[0]-a[0])*rad,e=(b[1]-a[1])*rad,z=Math.sin(d/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(e/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,z))))}
 function routePath(s,r){const path=[];for(let i=0;i<r.edges.length;i++){const g=geometry(s,r,i);for(const c of g)if(!path.length||!same(path.at(-1),c))path.push(c)}return path}
 function measure(path){const dist=[0];for(let i=1;i<path.length;i++)dist.push(dist.at(-1)+hav(path[i-1],path[i]));return {path,dist,length:dist.at(-1)}}
 function addTrain(s,model,rid,name,direction="forward",speed=1){const r=getRoute(s,rid),v=fleet.get(model);if(!r||r.stops.length<2||!v||v.type!==r.type||measure(routePath(s,r)).length<=0)return fail("対応する車両と2地点以上の建設済み路線を選んでください。");if(s.trains.length>=caps.trains)return fail("同時配置の上限は30編成です。");const t={id:ids(s,"t"),name:str(name)||v.name,route:rid,model,direction:direction==="reverse"?"reverse":"forward",speed:num(speed,.5,4,1),active:true};s.trains.push(t);return ok(t.name+"を配属しました。",{id:t.id})}
 function updateTrain(s,id,patch){const t=getTrain(s,id);if(!t)return fail("列車がありません。");if(patch.speed!==undefined)t.speed=num(patch.speed,.5,4,1);if(patch.active!==undefined)t.active=!!patch.active;if(patch.direction!==undefined)t.direction=patch.direction==="reverse"?"reverse":"forward";return ok("運行設定を更新しました。")}
 function deleteTrain(s,id){const i=s.trains.findIndex(t=>t.id===id);if(i<0)return fail("列車がありません。");s.trains.splice(i,1);return ok("列車を配属から外しました。")}
 function plan(s,t){const r=getRoute(s,t.route),v=fleet.get(t.model);if(!r||!v||v.type!==r.type)return null;const path=routePath(s,r);if(t.direction==="reverse")path.reverse();const m=measure(path);return m.length>0?{...m,loop:r.stops[0]===r.stops.at(-1),seconds:Math.max(10,Math.min(120,m.length*.65+8))/t.speed}:null}
 function sample(p,seconds){if(!p||p.path.length<2)return null;const period=p.loop?p.seconds:p.seconds*2;let phase=((seconds%period)+period)%period/p.seconds;if(phase>1)phase=2-phase;const km=p.length*phase;let lo=0,hi=p.dist.length-1;while(lo+1<hi){const mid=(lo+hi)>>1;if(p.dist[mid]<=km)lo=mid;else hi=mid}const a=p.path[lo],b=p.path[hi],q=Math.max(0,Math.min(1,(km-p.dist[lo])/(p.dist[hi]-p.dist[lo]||1)));return [a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q]}
 function summary(s){const use=new Map();let km=0,edges=0;for(const r of s.routes){for(const st of new Set(r.stops))use.set(st,(use.get(st)||0)+1);km+=measure(routePath(s,r)).length;edges+=r.edges.length}return {stations:s.stations.length,routes:s.routes.length,transfers:[...use.values()].filter(n=>n>1).length,trains:s.trains.length,active:s.trains.filter(t=>t.active).length,edges,km,imported:s.routes.filter(r=>r.source).length}}
 return {src,fleet,types,palette,caps,fresh,normalize,getStation,getRoute,getTrain,createStation,renameStation,deleteStation,createRoute,editRoute,deleteRoute,append,pop,editEdge,importRoute,geometry,routePath,measure,addTrain,updateTrain,deleteTrain,plan,sample,summary,typeFor};
};
