/* v41: illustrative wayside traffic; read-only. No control of train physics or receipts. */
(function(root){'use strict';
const NS='http://www.w3.org/2000/svg',clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),num=(n,f=0)=>Number.isFinite(Number(n))?Number(n):f;
const profiles={steam:['#36434b','#bc403c'],diesel:['#e6e7db','#297954'],dieselExpress:['#ddd8c6','#a3453c'],electric:['#b6c9d4','#3c8c79'],locomotive:['#c04f3c','#ded8c8'],electricLoco:['#71869c','#ead9a8'],shinkansen:['#e7f1ef','#31866d'],subway:['#b9c5cf','#4386b9'],tram:['#e1c695','#a35f36'],standard:['#d6e1e5','#467b91']};
function crossingConnected(cells){
 if(!Array.isArray(cells)||cells.length!==144||cells[77]!=='rail'||cells[65]!=='road'||cells[89]!=='road')return false;
 // Road on each side of the fixed crossing. Connected to the station access by the road beside it.
 return cells[66]==='station';
}
function roadKinds(cells){
 if(!crossingConnected(cells))return ['car','car'];
 const neighbours=i=>{const x=i%12,y=Math.floor(i/12);return [[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b])=>a>=0&&a<12&&b>=0&&b<12).map(([a,b])=>b*12+a);};
 const seen=new Set([77]),queue=[77];for(let i=0;i<queue.length;i++)for(const n of neighbours(queue[i]))if(!seen.has(n)&&cells[n]==='road'){seen.add(n);queue.push(n);}
 const connected=t=>queue.some(i=>neighbours(i).some(j=>cells[j]===t));
 const out=['car'];if(connected('industry'))out.push('truck');if(connected('bus'))out.push('bus');if(out.length===1)out.push('car');return out;
}
function planCrossing(length,from,to,{free=false,structure='ground'}={}){
 length=Math.max(1,num(length,1));if(structure==='bridge'||structure==='tunnel'||length<50)return null;
 const known=!!(from?.cells||to?.cells),direction=(to?.index??1)>(from?.index??0)?1:-1;
 const candidates=[];for(const [p,end] of [[from,false],[to,true]])if(crossingConnected(p?.cells)){
   const pos=(end?length:0)-32*direction;
   if(pos>=12&&pos<=length-12)candidates.push({at:pos,kinds:roadKinds(p.cells),name:p.name||'',source:'city'});
 }
 if(candidates.length)return candidates[0];
 if(known||free)return null;
 return {at:clamp(length*.14,25,length-12),kinds:['car','car'],name:'',source:'illustrative'};
}
function project(d){const scale=clamp(112/(Math.max(0,d)+85),.12,1.32);return {scale,y:170+115*scale};}
function crossingModel(plan,x,time=0,doubleTrack=false){
 if(!plan||!Number.isFinite(plan.at))return {visible:false,gate:'none',vehicles:[]};
 const d=plan.at-num(x),visible=d>=-22&&d<=420,gate=d>280||d<-25?'open':d>220?'warning':'closed';
 if(!visible)return {visible:false,gate,vehicles:[],d};
 const kinds=Array.isArray(plan.kinds)?plan.kinds.filter(k=>['car','truck','bus'].includes(k)).slice(0,3):['car'];
 const vehicles=kinds.map((kind,i)=>{const dir=i%2?-1:1,order=Math.floor(i/2),phase=((num(time)*.26+i*.37)%1+1)%1;
  // A warning already excludes entry onto rails. Both directions queue clear of the railway.
  const queue=dir===1&&doubleTrack?270:128;
  const pos=gate==='open'?dir*(-420+840*phase):-dir*(queue+order*95);
  return {kind,dir,pos,lane:dir*9,waiting:gate!=='open'};});
 return {visible,gate,vehicles,d,...project(d),source:plan.source};
}
function oppositeModel({length=1,x=0,track='unknown',exchange=false,phase='running',profile='standard',allowIllustration=true}={}){
 const knownDouble=track==='double',simDouble=track==='unknown'&&allowIllustration,enabled=knownDouble||simDouble;
 length=Math.max(1,num(length,1));x=clamp(num(x),0,length);
 const mode=exchange&&(phase==='station'||phase==='running')?'exchange':enabled&&phase==='running'?'passing':'none';
 const d=mode==='exchange'?70:(length*.76-x)*1.8;
 const visible=mode!=='none'&&d>=-18&&d<=480;
 const {scale,y}=project(d),px=450-(16+185*scale);
 return {visible,track:knownDouble||simDouble||mode==='exchange',mode,d,x:px,y,scale,profile:Object.hasOwn(profiles,profile)?profile:'standard',illustrative:!knownDouble||mode==='exchange'};
}
function model(input={}){
 const active=input.enabled!==false&&!input.tunnel&&!input.bridge&&['running','station','ready','incident','retry'].includes(input.phase||'running');
 if(!active)return {active:false,crossing:{visible:false,vehicles:[],gate:'none'},opposite:{visible:false,track:false,mode:'none'}};
 const opposite=oppositeModel(input);return {active:true,crossing:crossingModel(input.crossing,input.x,input.time,opposite.track),opposite};
}
function svg(tag,attrs={}){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
const set=(n,k,v)=>{const val=String(v);if(n.getAttribute(k)!==val)n.setAttribute(k,val);};
const r=(x,y,w,h,fill,extra={})=>svg('rect',{x,y,width:w,height:h,fill,...extra});
const path=(d,fill,extra={})=>svg('path',{d,fill,...extra});
function makeRenderer(layer){
 const otherTrack=svg('g',{'data-opposite-track':'1'});otherTrack.append(path('M427 170L443 170 230 340H20Z','#68777e'),path('M431 170L57 340M440 170L201 340','none',{stroke:'#d6e0e2','stroke-width':3}));
 const crossing=svg('g',{'data-crossing':'1'});crossing.append(r(-445,-16,890,32,'#5c666d',{stroke:'#aab3b5','stroke-width':2}),path('M-445 0H445','none',{stroke:'#ede2a6','stroke-width':1.5,'stroke-dasharray':'14 9'}));
 // Keep rails readable over the road deck.
 const extraRails=path('M-183 -16V16M-104 -16V16','none',{stroke:'#d9e2e5','stroke-width':3});crossing.append(path('M-22 -16V16M22 -16V16','none',{stroke:'#d9e2e5','stroke-width':3}),extraRails);
 const actors=Array.from({length:3},(_,i)=>{const g=svg('g',{'data-road-vehicle':i});const body=r(-28,-13,56,17,'#e5c55b',{rx:3,stroke:'#253d47'}),glass=r(-13,-12,25,8,'#98bacb',{rx:2});g.append(r(-19,1,10,5,'#28363d',{rx:2}),r(10,1,10,5,'#28363d',{rx:2}),body,glass,r(23,-8,4,6,'#fff2ba'));crossing.append(g);return {g,body,glass};});
 const gates=[];for(const side of [-1,1]){const g=svg('g',{transform:`translate(${side*83} ${side*13})`});const arm=svg('g'),lamp=svg('circle',{cx:0,cy:-57,r:5,fill:'#4f5355'});g.append(r(-3,-57,6,57,'#e3be53'),path('M-10 -66L10 -48M10 -66L-10 -48','none',{stroke:'#e3be53','stroke-width':4}),lamp);arm.append(path(`M0 -20h${side*82}`,'none',{stroke:'#edc74e','stroke-width':6}),path(`M${side*10} -20h${side*12}m${side*12} 0h${side*12}m${side*12} 0h${side*12}`,'none',{stroke:'#323d43','stroke-width':6}));g.append(arm);crossing.append(g);gates.push({g,arm,lamp,side});}
 const train=svg('g',{'data-opposite-train':'1'});const trainBody=path('M-40 -20V-82Q-40 -111 -20 -117H20Q40 -111 40 -82V-20Q40 -10 29 -10H-29Q-40 -10 -40 -20Z','#e2e7e6',{stroke:'#354a58','stroke-width':2}),stripe=r(-39,-43,78,12,'#31866d'),window=r(-28,-99,56,32,'#284453',{rx:5,stroke:'#99b6c5'}),lights=svg('g');lights.append(svg('circle',{cx:-27,cy:-54,r:5,fill:'#fff1a5'}),svg('circle',{cx:27,cy:-54,r:5,fill:'#fff1a5'}));train.append(svg('ellipse',{cx:0,cy:-4,rx:45,ry:8,fill:'#21333d',opacity:.4}),trainBody,stripe,window,path('M0 -99V-67','none',{stroke:'#b8d2da','stroke-width':2}),r(-12,-110,24,6,'#425b67',{rx:2}),lights,r(-15,-17,30,8,'#485860',{rx:2}));
 layer.replaceChildren(otherTrack,crossing,train);layer.setAttribute('pointer-events','none');layer.setAttribute('aria-hidden','true');
 function render(input={}){const v=model(input),c=v.crossing,t=v.opposite,fog=clamp(num(input.visibility,1000)/350,.2,1);set(layer,'opacity',v.active?fog:0);set(layer,'data-gate',c.visible?c.gate:'none');set(layer,'data-encounter',t.visible?t.mode:'none');set(crossing,'opacity',c.visible?1:0);set(otherTrack,'opacity',v.active&&t.track?1:0);set(train,'opacity',t.visible?1:0);
  if(c.visible){set(extraRails,'opacity',t.track?1:0);set(crossing,'transform',`translate(450 ${c.y.toFixed(2)}) scale(${c.scale.toFixed(3)})`);for(const [i,a] of actors.entries()){const q=c.vehicles[i];set(a.g,'opacity',q?1:0);if(!q)continue;set(a.g,'data-kind',q.kind);set(a.g,'data-waiting',String(q.waiting));set(a.g,'transform',`translate(${q.pos.toFixed(2)} ${q.lane}) scale(${q.dir*(q.kind==='car'?.72:1)} 1)`);set(a.body,'fill',q.kind==='bus'?'#e6e9d8':q.kind==='truck'?'#d69b4f':'#7faec9');set(a.glass,'width',q.kind==='bus'?40:q.kind==='truck'?16:25);}
   for(const {g,arm,lamp,side} of gates){set(g,'transform',`translate(${side===-1&&t.track?-218:side*83} ${side*13})`);set(arm,'transform',`rotate(${c.gate==='open'?-side*78:c.gate==='warning'?-side*35:0} 0 -20)`);const flash=input.reduced||input.paused||Math.floor(num(input.time)*2)%2===0;set(lamp,'fill',c.gate!=='open'&&flash?'#ff5353':'#7b3336');}}
  if(t.visible){set(train,'transform',`translate(${t.x.toFixed(2)} ${t.y.toFixed(2)}) scale(${t.scale.toFixed(3)})`);set(train,'data-profile',t.profile);set(trainBody,'fill',profiles[t.profile][0]);set(stripe,'fill',profiles[t.profile][1]);set(window,'fill',input.night?'#546b76':'#284453');}
  return v;
 }return {render};
}
const api={crossingConnected,roadKinds,planCrossing,project,crossingModel,oppositeModel,model,makeRenderer,profiles};if(typeof module==='object'&&module.exports)module.exports=api;else root.HOKKAIDO_CAB_TRAFFIC=api;
})(typeof window==='object'?window:globalThis);
