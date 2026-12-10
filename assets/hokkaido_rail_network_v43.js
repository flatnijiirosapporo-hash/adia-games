(function(root){'use strict';
// v43: network overview and time-dependent routing, read-only; no accounting mutation.
const WALK_KM=.5,TRANSFER={passenger:5,freight:15},MAX_ROUTES=500,MAX_STOPS=300;
const num=(x,f=0)=>Number.isFinite(x)?x:f,clamp=(x,a,b)=>Math.max(a,Math.min(b,num(x,a)));
const nameKey=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/gu,'');
function coord(p){return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=-90&&p[0]<=90&&p[1]>=-180&&p[1]<=180?p.slice():null;}
function km(a,b){if(!a||!b)return Infinity;const rad=Math.PI/180;return Math.hypot((a[0]-b[0])*111.195,(a[1]-b[1])*111.195*Math.cos((a[0]+b[0])/2*rad));}
function boardable(run,i,n){return i===0||i===n-1||run.service==='local'||run.service==='rapid'&&i%2===0;}
function fromCompany(engine,state,store,tt){const input=[],warnings=[];for(const r of engine.byRoute.values()){
 const count=Math.min(r.checkpoints.length,Math.max(0,engine.n(state,r)));if(!count)continue;
 const region=engine.region(state,r),suspended=!!engine.suspended(state,r),read=tt.load(store,state.companyId,r.id);if(!read.ok)warnings.push(r.name+'：ダイヤ設定を読み込めず既定値を使用');
 const plan=tt.build(tt.fromCompany(engine,state,r,read.settings));
 const stops=r.checkpoints.slice(0,MAX_STOPS).slice(0,count).map((p,i)=>{const st=region.stations[i]||{},m=st.cityLayout&&typeof engine.cityMetrics==='function'?engine.cityMetrics(st.cityLayout):null;return {name:p.name,coord:p.coord,population:st.population,industry:m?.active?.industry||0,commerce:(st.commerce||0)+(m?.active?.commerce||0),tourism:(st.tourism||0)+(m?.active?.tourism||0)};});
 input.push({id:r.id,name:r.name,suspended,stops,plan});
 if(count>MAX_STOPS)warnings.push(r.name+'：計画対象は先頭'+MAX_STOPS+'駅まで');
 }return {routes:input,warnings};}
function build(input){const groups=[],buckets=new Map(),routes=[],departures=new Map(),warnings=[...(input?.warnings||[])];const seen=new Set();const items=Array.isArray(input?.routes)?input.routes:[];if(items.length>MAX_ROUTES)warnings.push('表示対象は最大'+MAX_ROUTES+'路線です。');
 for(const r0 of items.slice(0,MAX_ROUTES)){
  if(!r0||typeof r0.id!=='string'||seen.has(r0.id))continue;seen.add(r0.id);
  const r={id:r0.id,name:String(r0.name??r0.id),suspended:!!r0.suspended,stops:[],plan:r0.plan||{runs:[],omitted:[]}};
  for(const [i,p] of (r0.stops||[]).slice(0,MAX_STOPS).entries()){
   const name=String(p?.name??'駅'+(i+1)),xy=coord(p?.coord),key=nameKey(name),candidates=buckets.get(key)||[];
   // Require name AND coordinates, and do not merge two distinct indices of the same route.
   let g=xy&&key?candidates.find(g=>g.members.every(m=>m.route!==r.id&&km(m.coord,xy)<=WALK_KM)):null;
   if(!g){g={id:JSON.stringify([r.id,i]),name,coord:xy,members:[],population:0,industry:0,commerce:0,tourism:0};groups.push(g);candidates.push(g);buckets.set(key,candidates);}
   const member={route:r.id,index:i,coord:xy};g.members.push(member);for(const k of ['population','industry','commerce','tourism'])g[k]=Math.max(g[k],Math.floor(clamp(p?.[k],0,k==='population'?50000:144)));
   r.stops.push({group:g.id,name,coord:xy});
  }
  routes.push(r);
  if(r.suspended)continue;
  for(const run of r.plan.runs||[]){const points=run.points||[],n=points.length;if(n!==r.stops.length||n<2)continue;const freight=run.service==='freight';
   // Forced block waiting is not a passenger stop. For freight only terminals are usable.
   const events=points.map((p,i)=>({...p,group:r.stops[p.station]?.group,usable:freight?(i===0||i===n-1):boardable(run,i,n)}));
   if(events.some((p,i)=>p.group===undefined||!Number.isFinite(p.arrive)||!Number.isFinite(p.depart)||p.arrive>p.depart||p.arrive<300||p.depart>1440||i>0&&p.arrive<events[i-1].depart))continue;
   for(let i=0;i<n-1;i++){const p=events[i];if(!p.usable)continue;const k=p.group+'|'+(freight?'freight':'passenger');if(!departures.has(k))departures.set(k,[]);departures.get(k).push({route:r.id,routeName:r.name,run,events,index:i,depart:p.depart});}
  }
 }
 for(const a of departures.values())a.sort((a,b)=>a.depart-b.depart||a.route.localeCompare(b.route)||a.run.unit-b.run.unit);
 return {groups,routes,byGroup:new Map(groups.map(g=>[g.id,g])),departures,warnings};}
function lowerBound(a,t){let l=0,h=a.length;while(l<h){const m=(l+h)>>1;if(a[m].depart<t)l=m+1;else h=m;}return l;}
function journey(net,origin,destination,minute,mode='passenger'){
 origin=String(origin);destination=String(destination);if(!Object.hasOwn(TRANSFER,mode)||!net.byGroup.has(origin)||!net.byGroup.has(destination)||origin===destination||!Number.isFinite(minute)||minute<300||minute>1440)return null;
 const best=new Map([[origin,minute]]),prev=new Map(),heap=[[minute,origin]],done=new Set();
 function push(v){heap.push(v);let i=heap.length-1;while(i){let p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}}
 function pop(){const v=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;while(true){let j=i*2+1;if(j>=heap.length)break;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[i][0]<=heap[j][0])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j;}}return v;}
 while(heap.length){const [time,g]=pop();if(done.has(g)||time!==best.get(g))continue;done.add(g);if(g===destination)break;
  const earliest=time+(g===origin?0:TRANSFER[mode]),list=net.departures.get(g+'|'+mode)||[];
  for(let k=lowerBound(list,earliest);k<list.length;k++){
   const dep=list[k];if(dep.depart>=(best.get(destination)??Infinity))break;
   for(let j=dep.index+1;j<dep.events.length;j++){const a=dep.events[j];if(!a.usable||done.has(a.group)||a.arrive>= (best.get(a.group)??Infinity))continue;
    best.set(a.group,a.arrive);prev.set(a.group,{from:g,to:a.group,route:dep.route,routeName:dep.routeName,unit:dep.run.unit,runId:dep.run.id,service:dep.run.service,depart:dep.depart,arrive:a.arrive,fromIndex:dep.events[dep.index].station,toIndex:a.station});push([a.arrive,a.group]);
   }
  }
 }
 if(!prev.has(destination))return null;const legs=[];for(let g=destination;g!==origin;){const p=prev.get(g);if(!p||legs.length>net.groups.length)return null;legs.unshift(p);g=p.from;}
 return {origin,destination,mode,requested:minute,departure:legs[0].depart,arrival:legs.at(-1).arrive,transfers:legs.length-1,wait:legs.reduce((sum,l,i)=>sum+l.depart-(i?legs[i-1].arrive:minute),0),legs};
}
// Illustrative pair-specific demand index, not allocated capacity or booked freight.
function potential(net,a,b){const x=net.byGroup.get(String(a)),y=net.byGroup.get(String(b));if(!x||!y||x===y)return null;const d=km(x.coord,y.coord);if(!Number.isFinite(d))return null;const decay=1+d/100;
 return {distance:d,passengers:Math.floor(Math.min(500,Math.sqrt(x.population*y.population)*.035*(1+.025*(y.commerce+y.tourism))/decay)),cargo:Math.floor(Math.min(300,x.industry*8*(1+.06*(y.commerce+y.industry))/decay))};}
function positions(net,minute,tt){const out=[];for(const r of net.routes){if(r.suspended)continue;for(const v of tt.positions(r.plan,minute)){const a=r.stops[v.from]?.coord,b=r.stops[v.to]?.coord;if(!a||!b)continue;const f=v.to===v.from?0:clamp((v.at-v.from)/(v.to-v.from),0,1);out.push({...v,route:r.id,routeName:r.name,coord:a.map((n,i)=>n+(b[i]-n)*f)});}}return out;}
function summary(net){return {routes:net.routes.length,stations:net.groups.length,transfers:net.groups.filter(g=>new Set(g.members.map(m=>m.route)).size>1).length,planned:net.routes.filter(r=>!r.suspended).reduce((n,r)=>n+(r.plan.runs||[]).length,0),omitted:net.routes.reduce((n,r)=>n+(r.plan.omitted||[]).reduce((v,o)=>v+o.count,0),0)};}
const ns='http://www.w3.org/2000/svg',palette=['#237e81','#cb7742','#496fb3','#9870a9','#6f914a','#b94e62','#677b91'];
function el(tag,t){const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;}
function svg(tag,attrs={},t){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(t!==undefined)e.textContent=t;return e;}
function opt(v,t){const o=el('option',t);o.value=v;return o;}
function label(t,n){const l=el('label',t);l.style.cssText='display:grid;gap:4px;min-width:0;flex:1 1 155px;font-size:13px';l.append(n);return l;}
function button(t,fn){const b=el('button',t);b.type='button';b.onclick=fn;return b;}
function mount(host,net,tt,{initial={},onRefresh=null,cabLink=null}={}){
 host.replaceChildren();const info=summary(net),h=el('h2','広域鉄道ネットワーク｜第43版');host.append(h,el('p','開通済み駅・都市開発・残り運行便を読み取り、広域の運行計画を可視化します。'));
 const stats=el('div');stats.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:12px 0';for(const [t,v] of [['建設済み路線',info.routes],['駅グループ',info.stations],['乗換候補駅',info.transfers],['計画便',info.planned],['未割当便',info.omitted]]){const b=el('div');b.style.cssText='border:1px solid #9aadb9;padding:9px;border-radius:8px';const value=el('strong',String(v));value.style.cssText='display:block;font-size:23px';b.append(el('small',t),value);stats.append(b);}host.append(stats);
 const warning=el('p',net.warnings.join(' ／ '));warning.hidden=!net.warnings.length;host.append(warning);
 const choices=el('div');choices.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:end';const from=el('select'),to=el('select'),mode=el('select'),clock=el('input');for(const [node,id] of [[from,'networkFrom'],[to,'networkTo'],[mode,'networkMode'],[clock,'networkDeparture']])node.id=id;
 const sorted=[...net.groups].sort((a,b)=>a.name.localeCompare(b.name,'ja')||a.id.localeCompare(b.id));for(const g of sorted){const routeNames=g.members.map(m=>net.routes.find(r=>r.id===m.route)?.name||m.route).join('・');const text=g.name+'（'+routeNames+'）';from.append(opt(g.id,text));to.append(opt(g.id,text));}from.value=net.byGroup.has(initial.from)?initial.from:net.groups[0]?.id||'';to.value=net.byGroup.has(initial.to)?initial.to:net.groups.at(-1)?.id||'';mode.append(opt('passenger','旅客'),opt('freight','貨物（終端駅間）'));mode.value=initial.mode==='freight'?'freight':'passenger';clock.type='time';clock.min='05:00';clock.max='23:59';clock.value=tt.textTime(clamp(initial.minute??360,300,1439));
 const result=el('div');result.id='networkJourney';result.setAttribute('aria-live','polite');result.style.cssText='margin:12px 0;padding:12px;border:1px solid #93aebd;border-radius:8px';const demand=el('p');demand.id='networkPotential';const search=button('経路を検索',calculate);search.disabled=net.groups.length<2;choices.append(label('出発駅',from),label('到着駅',to),label('輸送種別',mode),label('希望出発',clock),search);if(onRefresh)choices.append(button('運行計画を再読込',()=>onRefresh(snapshot())));host.append(choices,result,demand);
 const controls=el('div'),slider=el('input'),timeLabel=el('output');slider.id='networkTime';slider.type='range';slider.min=300;slider.max=1440;slider.step=1;slider.value=String(clamp(initial.time??360,300,1440));slider.setAttribute('aria-label','広域運行計画の表示時刻');slider.style.cssText='flex:1;min-width:120px';controls.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:12px 0';const map=svg('svg',{viewBox:'0 0 900 470',role:'img','aria-label':'北海道の駅座標と運行計画のネットワーク図',id:'networkMap'});map.style.cssText='display:block;width:100%;height:auto;background:#edf5f7;border:1px solid #95afbc;border-radius:10px';const routesLayer=svg('g'),stationLayer=svg('g'),selectedLayer=svg('g'),actorLayer=svg('g');map.append(routesLayer,selectedLayer,stationLayer,actorLayer);
 let minLat=Infinity,maxLat=-Infinity,minLon=Infinity,maxLon=-Infinity;for(const g of net.groups){if(!g.coord)continue;const [a,b]=g.coord;minLat=Math.min(minLat,a);maxLat=Math.max(maxLat,a);minLon=Math.min(minLon,b);maxLon=Math.max(maxLon,b);}if(!Number.isFinite(minLat)){minLat=40.8;maxLat=45.7;minLon=139.2;maxLon=146.2;}else{const latPad=Math.max(.13,(maxLat-minLat)*.08),lonPad=Math.max(.17,(maxLon-minLon)*.08);minLat-=latPad;maxLat+=latPad;minLon-=lonPad;maxLon+=lonPad;}
 const sx=790/((maxLon-minLon)*.73),sy=380/(maxLat-minLat),scale=Math.min(sx,sy);const xy=p=>[450+(p[1]-(maxLon+minLon)/2)*scale*.73,235-(p[0]-(maxLat+minLat)/2)*scale];const routeColors=new Map(net.routes.map((r,i)=>[r.id,palette[i%palette.length]]));
 for(const r of net.routes){for(let i=1;i<r.stops.length;i++){const a=r.stops[i-1].coord,b=r.stops[i].coord;if(!a||!b)continue;const [x1,y1]=xy(a),[x2,y2]=xy(b);routesLayer.append(svg('line',{x1,y1,x2,y2,stroke:r.suspended?'#a1aeb4':routeColors.get(r.id),'stroke-width':3,'stroke-dasharray':r.suspended?'5 4':'none','stroke-linecap':'round'}));}}
 const labels=(net.groups.length<=24?net.groups:net.groups.filter(g=>g.members.length>1)).slice(0,32),labelBoxes=[];for(const g of net.groups){if(!g.coord)continue;const [cx,cy]=xy(g.coord),hub=g.members.length>1;const p=svg('circle',{cx,cy,r:hub?5:2.8,fill:hub?'#fff':'#466678',stroke:hub?'#b46a22':'#fff','stroke-width':hub?2:.8,'data-network-station':g.id});p.append(svg('title',{},g.name));stationLayer.append(p);if(labels.includes(g)){const width=Math.max(24,g.name.length*12),candidates=[[cx+8,cy-7],[cx-width-8,cy-7],[cx+8,cy+16],[cx-width-8,cy+16]];for(const [x,y] of candidates){const b=[x,y-12,x+width,y+3];if(b[0]<3||b[2]>897||b[1]<26||b[3]>467||labelBoxes.some(a=>b[0]<a[2]+3&&b[2]+3>a[0]&&b[1]<a[3]+3&&b[3]+3>a[1]))continue;labelBoxes.push(b);stationLayer.append(svg('text',{x,y,fill:'#274657','font-size':12,stroke:'#edf5f7','stroke-width':3,'paint-order':'stroke'},g.name));break;}}}
 map.append(svg('text',{x:18,y:22,fill:'#355365','font-size':12},'開通駅の座標に合わせた模式図（海岸線・実際の線路形状なし）'));
 let selected=null,timer=null;function snapshot(){return {from:from.value,to:to.value,mode:mode.value,minute:tt.readTime(clock.value)??360,time:Number(slider.value)};}
 function calculate(){const m=tt.readTime(clock.value);result.replaceChildren();selected=m===null?null:journey(net,from.value,to.value,m,mode.value);const p=potential(net,from.value,to.value);demand.textContent=p?'選択駅間の潜在需要（架空モデル・未配分）：旅客 '+p.passengers+'人/日、出発側からの貨物 '+p.cargo+'個/日 ｜ 直線距離 約'+Math.round(p.distance)+'km':'選択駅間の潜在需要：計算できません';if(!selected)result.append(el('strong',from.value===to.value?'異なる駅を選択してください。':'指定時刻以降の接続可能な計画便がありません。'));else{result.append(el('strong',tt.textTime(selected.departure)+' → '+tt.textTime(selected.arrival)+' ｜ 乗換 '+selected.transfers+'回 ｜ 待ち時間 '+selected.wait+'分'));const ls=el('ol');selected.legs.forEach(l=>{const li=el('li',net.byGroup.get(l.from).name+' '+tt.textTime(l.depart)+' → '+net.byGroup.get(l.to).name+' '+tt.textTime(l.arrive)+' ｜ '+l.routeName+' #'+l.unit+' '+tt.labels[l.service]);if(cabLink&&mode.value==='passenger'){const href=cabLink(l);if(href){const a=el('a',' 編成の運転設定へ');a.href=href;li.append(a);}}ls.append(li);});result.append(ls,el('small','乗車・積替は計画上の停車駅のみ。空席・荷役容量・運賃・実績は未確認です。'));slider.value=String(selected.departure);}selectedLayer.replaceChildren();if(selected)for(const l of selected.legs){const r=net.routes.find(x=>x.id===l.route),low=Math.min(l.fromIndex,l.toIndex),high=Math.max(l.fromIndex,l.toIndex);for(let i=low+1;i<=high;i++){const a=r.stops[i-1]?.coord,b=r.stops[i]?.coord;if(!a||!b)continue;const [x1,y1]=xy(a),[x2,y2]=xy(b);selectedLayer.append(svg('line',{x1,y1,x2,y2,stroke:'#efb748','stroke-width':8,'stroke-linecap':'round',opacity:.85}));}}paint();}
 function paint(){const minute=Number(slider.value),actors=positions(net,minute,tt);timeLabel.textContent=tt.textTime(minute)+' ｜ '+actors.length+'便';actorLayer.replaceChildren();for(const v of actors){const [x,y]=xy(v.coord),g=svg('g',{'data-network-train':v.route+'|'+v.id});g.append(svg('rect',{x:x-9,y:y-7,width:18,height:14,rx:3,fill:v.service==='freight'?'#a85b2c':'#146c6b',stroke:'#fff','stroke-width':1.4}),svg('text',{x,y:y+3,'text-anchor':'middle',fill:'#fff','font-size':8},v.unit),svg('title',{},v.routeName+' #'+v.unit+' '+v.status));actorLayer.append(g);}}
 const play=button('再生',()=>{if(timer!==null){stop();return;}if(+slider.value>=1440)slider.value='300';timer=setInterval(()=>{if(!host.isConnected){stop();return;}if(document.hidden)return;slider.value=String(Math.min(1440,+slider.value+5));paint();if(+slider.value>=1440)stop();},250);play.textContent='一時停止';});function stop(){if(timer!==null)clearInterval(timer);timer=null;play.textContent='再生';}slider.oninput=paint;controls.append(timeLabel,slider,play);host.append(controls,map);
 const legend=el('div');legend.style.cssText='display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:12px';for(const r of net.routes){const l=el('span','● '+r.name+(r.suspended?'（休止）':''));l.style.color=r.suspended?'#777':routeColors.get(r.id);legend.append(l);}host.append(legend,el('p','同名かつ500m以内の別路線駅を乗換候補とします（同一路線内の別駅は統合しません）。旅客5分・貨物15分の乗換余裕はゲーム用の仮定。人口・施設数は同一候補駅で最大値を採用し、二重加算を避けます。需要は選択駅間の独立した参考値であり、輸送実績・会計・路線ダイヤを変更しません。'));calculate();if(initial.time!==undefined){slider.value=String(clamp(initial.time,300,1440));paint();}return {snapshot,dispose:stop,getJourney:()=>selected};
}
const api={WALK_KM,TRANSFER,km,fromCompany,build,journey,potential,positions,summary,mount};if(typeof module==='object'&&module.exports)module.exports=api;else root.HOKKAIDO_NETWORK_V43=api;
})(typeof window==='object'?window:globalThis);
