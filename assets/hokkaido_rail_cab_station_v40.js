/* v40. Fictional station visuals only; never changes drive physics, passengers or saves. */
(function(root){'use strict';
const NS='http://www.w3.org/2000/svg';
const number=(n,f=0)=>typeof n==='number'&&Number.isFinite(n)?n:f;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,number(n,a)));
const count=n=>Math.floor(clamp(n,0,1000000));
const sizes=['小規模駅','地域の中心駅','都市ターミナル'];
function stationSize(station={},facility={}){
 const p=count(station?.population),levels=['housing','commerce','tourism'].reduce((v,k)=>v+clamp(station?.[k],0,3),0),level=clamp(facility?.level,0,3);
 const cells=Array.isArray(station?.cityLayout?.cells)?station.cityLayout.cells.slice(0,144):[];
 const buildings=cells.filter(c=>['housing','commerce','industry','tourism','school','hospital','bus'].includes(c)).length;
 const score=p/1000+levels*.6+level*1.2+buildings*.3;
 return score>=10?2:score>=4?1:0;
}
function capture(company,route,points){
 if(!company||!route||!Array.isArray(points))return null;
 const {state,engine}=company,actual=engine.byRoute.get(route.id);if(!actual)return null;
 const stations=engine.region(state,actual).stations,facility=engine.facility(state,actual);
 return points.map(p=>{const i=route.checkpoints.indexOf(p),a=actual.checkpoints[i];return i>=0&&a?.name===p.name&&JSON.stringify(a.coord)===JSON.stringify(p.coord)?stationSize(stations[i],facility):0;});
}
function model(input={}){
 const distance=clamp(input.distance,0,1000000),size=Math.floor(clamp(input.size,0,2)),phase=['ready','running','station','incident','retry','complete'].includes(input.phase)?input.phase:'ready',stopped=phase==='station';
 const door=stopped&&['open','ready','closed'].includes(input.door)?input.door:'closed';
 const progress=clamp(input.progress,0,1),board=count(input.board),alight=count(input.alight),onboard=count(input.onboard),boarding=door==='open';
 const shownBoard=boarding?Math.min(board,Math.floor(board*progress)):door==='ready'?board:0;
 const shownAlight=boarding?Math.min(alight,Math.floor(alight*progress)):door==='ready'?alight:0;
 const near=stopped?1:clamp(1-distance/600,0,1),visible=input.enabled!==false&&!input.tunnel&&!input.signal&&phase!=='complete'&&(near>0||stopped);
 const profile=String(input.profile||'standard'),doors=profile==='shinkansen'||profile==='dieselExpress'?1:profile==='tram'?1:2;
 return {distance,size,sizeLabel:sizes[size],phase,door,progress,board,alight,onboard,shownBoard,shownAlight,boarding,visible,near,profile,doors,night:!!input.night,winter:!!input.winter,paused:!!input.paused,reduced:!!input.reduced,name:String(input.name||'駅').slice(0,40),next:String(input.next||'終点').slice(0,40),platform:count(input.platform)||1,depot:!!input.depot,visibility:clamp(number(input.visibility,1000),50,2000)};
}
function svg(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=String(text);return n;}
const set=(n,k,v)=>{v=String(v);if(n.getAttribute(k)!==v)n.setAttribute(k,v);};
const txt=(n,v)=>{v=String(v);if(n.textContent!==v)n.textContent=v;};
function makeScene(layer){
 if(!layer)return null;
 let key='',refs={};
 function build(size){
  layer.replaceChildren();refs={};const add=(p,t,a,text)=>{const n=svg(t,a,text);p.append(n);return n;},g=add(layer,'g',{'data-station-model':size});refs.g=g;
  const path=(p,d,fill,stroke='none',width=1)=>add(p,'path',{d,fill,stroke,'stroke-width':width,'stroke-linejoin':'round'});
  const rect=(p,x,y,width,height,fill,stroke='none',rx=0)=>add(p,'rect',{x,y,width,height,fill,stroke,rx});
  const text=(p,x,y,t,sz,fill='#173447')=>add(p,'text',{x,y,fill,'font-size':sz,'font-weight':700,'text-anchor':'middle'},t);
  path(g,'M0 0L88 0 365 170H176Z','#9aa8b0','#536b79',1.5);
  path(g,'M176 170H365V184H176Z','#637480');path(g,'M6 2L183 170','none','#f8d34d',5);
  for(let i=0;i<6;i++){const t=(i+1)/7;path(g,`M${(5+178*t).toFixed(1)} ${(170*t).toFixed(1)}l14 0`,'none','#e1bc49',2);}
  if(size>0){path(g,'M103 0L133 0 425 170H370Z','#68757d');path(g,'M134 0L405 170','none','#c0cbd0',2);}
  const hall=add(g,'g',{transform:'translate(150 52)'}),width=[106,150,188][size],height=[55,78,96][size];
  rect(hall,0,-height,width,height,'#e3e4dc','#4f6670');path(hall,`M${width} ${-height}l18 -12v${height}l-18 12Z`,'#84939b');
  refs.roof=path(hall,`M-8 ${-height}L${width/2} ${-height-22}L${width+8} ${-height}Z`,'#486474','#465b63');
  refs.windows=[];for(let i=0;i<size+3;i++)refs.windows.push(rect(hall,8+i*(width-16)/(size+3),-height+10,15,16,'#a8c6d7','#647f8a',1));
  rect(hall,width/2-10,-27,20,27,'#5d7784');rect(hall,width/2-40,-height+31,80,19,'#f5f7f3','#57717a',3);refs.name=text(hall,width/2,-height+45,'駅',11);
  if(size>0){for(const [x,y] of [[72,26],[130,75],[205,130]])path(g,`M${x} ${y}v-52`,'none','#5d7180',4);refs.canopy=path(g,'M55 -30L93 -47 275 72 228 80Z','#607e8b','#405e70',1.5);}
  if(size===2){path(g,'M108 -24L147 -48 335 72 301 90Z','#a3bac2','#526d79');for(let i=0;i<4;i++)rect(hall,12+i*40,-height-12,23,7,'#d3dee0','#57717a');}
  rect(g,89,-18,104,32,'#162e3c','#738b92',2);text(g,141,-6,'次の停車駅',9,'#b5e4d4');refs.next=text(g,141,7,'終点',10,'#fff0ad');
  rect(g,76,25,22,17,'#f6f7f2','#547380',3);refs.platform=text(g,87,37,'1',12);
  refs.people=[];for(let i=0;i<16;i++){const p=add(g,'g',{'data-platform-person':i,opacity:0});add(p,'circle',{cx:0,cy:-15,r:3.7,fill:['#d9a980','#b68b70','#edc5a1'][i%3]});rect(p,-4,-11,8,10,['#356b83','#9b5851','#566d50','#b5a05b'][i%4],'none',2);path(p,'M-2 -1L-3 5M2 -1L3 5','none','#3e454e',2.6);refs.people.push(p);}
  refs.g=g;key=String(size);
 }
 function render(input){const v=model(input);set(layer,'opacity',v.visible?'1':'0');set(layer,'data-station-size',v.size);if(!v.visible)return v;
  if(key!==String(v.size))build(v.size);
  const scale=.10+.90*v.near*v.near,fade=Math.min(1,v.near*5,Math.max(.25,v.visibility/400));
  set(refs.g,'transform',`translate(${(473+24*v.near).toFixed(2)} ${(170+4*v.near).toFixed(2)}) scale(${scale.toFixed(3)})`);set(layer,'opacity',fade.toFixed(3));
  txt(refs.name,v.name.length>9?v.name.slice(0,8)+'…':v.name);txt(refs.next,v.next.length>11?v.next.slice(0,10)+'…':v.next);txt(refs.platform,v.platform);
  set(refs.roof,'fill',v.winter?'#e3edf1':v.night?'#344a59':'#486474');if(refs.canopy)set(refs.canopy,'fill',v.winter?'#dce7ec':'#607e8b');for(const w of refs.windows)set(w,'fill',v.night?'#ffdf9a':'#a8c6d7');
  const n=v.depot?0:Math.min(16,Math.ceil((v.phase==='station'?Math.max(0,v.board-v.shownBoard)+v.shownAlight:3+v.size*4)/2));
  refs.people.forEach((p,i)=>{set(p,'opacity',i<n?'1':'0');const q=(i%8+1)/9,lane=i>=8?1:0,move=v.boarding&&!v.reduced?Math.min(9,v.progress*9):0;set(p,'transform',`translate(${(28+170*q+lane*30-move).toFixed(2)} ${(16+132*q).toFixed(2)}) scale(${(.5+.6*q).toFixed(2)})`);});
  return v;
 }
 return {render};
}
function makeDoors(host){
 if(!host)return null;let key='',refs={};
 function build(v){
  const scene=svg('svg',{viewBox:'0 0 560 190',role:'img','aria-label':'乗降演出',style:'display:block;width:100%;height:auto;border-radius:8px;background:#304a5a'}),add=(p,t,a,text)=>{const n=svg(t,a,text);p.append(n);return n;};
  const rect=(p,x,y,width,height,fill,stroke='none',rx=0)=>add(p,'rect',{x,y,width,height,fill,stroke,rx});
  const text=(p,x,y,t,sz,fill='#fff')=>add(p,'text',{x,y,fill,'font-size':sz,'font-weight':700,'text-anchor':'middle'},t);
  const color=({shinkansen:'#397b8f',dieselExpress:'#b37653',tram:'#b28a43',steam:'#68594c',locomotive:'#89594b',electricLoco:'#52769a',subway:'#698b74'})[v.profile]||'#39866a';
  rect(scene,0,0,560,190,'#344e5e');rect(scene,10,15,540,126,'#e1e8e9','#58727f',12);rect(scene,10,110,540,12,color);rect(scene,0,142,560,48,'#87969e');rect(scene,0,153,560,5,'#eecb54');
  for(const x of [36,120,384,468])rect(scene,x,35,56,32,'#9dc6d8','#486777',5);
  const doors=add(scene,'g',{});rect(doors,221,22,118,119,'#1b2d36');refs.panels=[];
  for(let i=0;i<v.doors;i++){const panel=add(doors,'g',{'data-door-panel':i});const x=v.doors===1?221:221+i*59,w=v.doors===1?118:59;rect(panel,x,22,w,119,'#d5dde0','#617982',3);rect(panel,x+8,34,w-16,41,'#83b8ce','#4b6778',4);refs.panels.push(panel);}
  refs.lamp=rect(scene,263,8,34,8,'#8a8e8d','#2b444f',4);
  refs.people=[];for(let i=0;i<8;i++){const g=add(scene,'g',{'data-door-person':i,opacity:0});add(g,'circle',{cx:0,cy:-19,r:5,fill:'#e6b48f'});rect(g,-5,-13,10,15,['#427799','#a36251','#577b56','#c7a052'][i%4],'none',2);add(g,'path',{d:'M-2 2L-4 12M2 2L4 12',stroke:'#384756','stroke-width':3,fill:'none'});refs.people.push(g);}
  refs.title=text(scene,280,181,'',12,'#163141');refs.svg=scene;host.replaceChildren(scene);key=v.profile+'|'+v.doors;
 }
 function render(input){const v=model(input);host.hidden=v.phase!=='station'||v.depot;if(host.hidden)return v;if(key!==v.profile+'|'+v.doors)build(v);
  const open=v.door==='open';refs.panels.forEach((p,i)=>{set(p,'style',v.reduced||v.paused?'transition:none':'transition:transform .45s ease');set(p,'transform',`translate(${open?(v.doors===1?118:i===0?-59:59):0} 0)`);});set(refs.lamp,'fill',open?'#64dba0':'#e6b35d');
  const n=open?Math.min(8,Math.ceil((v.board+v.alight)/4)):0;refs.people.forEach((p,i)=>{set(p,'opacity',i<n?'1':'0');const t=v.reduced?.5:v.progress,side=i%2===0?-1:1;set(p,'transform',`translate(${(280+side*(25+(i+1)*12)*(1-t)).toFixed(2)} ${((i%2===0?130:160)+(i%2===0?25:-25)*t).toFixed(2)})`);});
  const status=(v.paused?'一時停止 ｜ ':'')+(open?'ドア開・乗降中':v.door==='ready'?'乗降完了・ドア閉':'ドア閉');txt(refs.title,status);set(refs.svg,'aria-label',status+'、乗車予定 '+v.board+'人、降車予定 '+v.alight+'人');host.dataset.door=v.door;host.dataset.profile=v.profile;return v;
 }
 return {render};
}
const api={stationSize,capture,model,makeScene,makeDoors};if(typeof module==='object'&&module.exports)module.exports=api;else root.HOKKAIDO_CAB_STATION=api;
})(typeof window==='object'?window:globalThis);
