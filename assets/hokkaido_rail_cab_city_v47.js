/* v37: read-only station scenery; no dependence on the cab simulation clock or save APIs. */
(function(root){'use strict';
const NS='http://www.w3.org/2000/svg',SIZE=12,STEP=32,ALLOWED=new Set(['grass','forest','water','hill','road','housing','commerce','industry','tourism','school','hospital','park','bus','power','waterworks','firestation','police','cityhall','rail','station']);
const LABEL={housing:'住宅',commerce:'商業',industry:'工場',tourism:'観光',school:'学校',hospital:'病院',park:'公園',bus:'バス停',power:'発電所',waterworks:'浄水場',firestation:'消防署',police:'警察署',cityhall:'行政施設',forest:'森林',water:'水域',hill:'山地',road:'道路'};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function clean(layout){
 if(!layout||layout.version!==1||!Array.isArray(layout.cells)||layout.cells.length!==144)return null;
 const a=Array.from(layout.cells);
 if(!a.every((t,i)=>ALLOWED.has(t)&&(Math.floor(i/12)===6?t==='rail':i===66?t==='station':t!=='rail'&&t!=='station')))return null;
 return a;
}
function capture(company,route,points){
 if(!company||!route||!Array.isArray(points))return null;
 const current=company.engine.byRoute.get(route.id);if(!current)return null;
 const stations=company.engine.region(company.state,current).stations;
 // Resolve by actual checkpoint index, not by name (duplicate station names are permitted).
 const result=points.map(p=>{const index=route.checkpoints.indexOf(p);const same=current.checkpoints[index],matches=same&&same.name===p.name&&JSON.stringify(same.coord)===JSON.stringify(p.coord);const cells=index>=0&&matches?clean(stations[index]?.cityLayout):null;const raw=stations[index]?.cityLayout?.levels;const levels=cells?cells.map((t,i)=>['housing','commerce','industry'].includes(t)&&Number.isInteger(raw?.[i])?clamp(raw[i],1,3):1):null;return {index,name:String(p.name||''),cells,levels};});
 if(result.some(p=>p.index<0)||!result.some(p=>p.cells))return null;
 return result;
}
function objects(snapshot){
 if(!snapshot?.cells)return [];
 return snapshot.cells.flatMap((type,i)=>type==='grass'||type==='rail'||type==='station'?[]:[{i,type,x:i%SIZE,y:Math.floor(i/SIZE),level:snapshot.levels?.[i]||1}]);
}
// Geometry uses compressed, fictional metres around the station. The route itself is unchanged.
function projection(obj,offset,direction){
 if(root.HOKKAIDO_CAB_DEPTH)return root.HOKKAIDO_CAB_DEPTH.projectCity(obj,offset,direction);
 const d=offset+(obj.x-6)*STEP*direction;
 if(!Number.isFinite(d)||d<-16||d>520)return null;
 const scale=clamp(112/(Math.max(0,d)+82),.12,1.36),side=(obj.y-6)*direction;
 const x=450+Math.sign(side)*(20+(205+Math.max(0,Math.abs(side)-1)*67)*scale),y=170+150*scale/1.36;
 const opacity=clamp(Math.min((520-d)/100,(d+16)/16),0,1);
 if(x<-115||x>1015||opacity<=0)return null;
 return {x,y,scale,opacity,d,side};
}
function svg(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n}
function rect(x,y,width,height,fill,extra={}){return svg('rect',{x,y,width,height,fill,...extra})}
function line(x1,y1,x2,y2,stroke,width){return svg('line',{x1,y1,x2,y2,stroke,'stroke-width':width})}
function shape(type,level=1){
 const g=svg('g',{'data-city-object':type,'data-level':level,opacity:0});
 if(!['water','road','hill'].includes(type))g.append(svg('ellipse',{cx:7,cy:-1,rx:30,ry:7,fill:'#263b35',opacity:.22,'data-city-shadow':'1'}));
 const roof=svg('g',{'data-snow-roof':'1',opacity:0});
 const windows=svg('g',{'data-city-windows':'1'});
 if(type==='road'){g.append(svg('path',{d:'M-29 0L-14 -12H14L29 0Z',fill:'#66737b',stroke:'#aab8bd'}),line(-13,-6,13,-6,'#ece4b7',1.5));}
 else if(type==='water'){g.append(svg('ellipse',{cx:0,cy:-3,rx:29,ry:9,fill:'#72b7cc',stroke:'#aad5de'}),line(-15,-3,12,-3,'#d4f1f3',1));}
 else if(type==='hill'){g.append(svg('path',{d:'M-30 0L-11 -38L2 -20L12 -33L30 0Z',fill:'#7e9187',stroke:'#596c64'}));}
 else if(type==='forest'||type==='park'){
  if(type==='park')g.append(svg('ellipse',{cx:0,cy:-2,rx:25,ry:9,fill:'#81a568'}));
  for(const [x,h] of [[-13,29],[10,39]]){g.append(rect(x-2,-h,4,h,'#795c44'),svg('path',{d:`M${x} ${-h-10}l-13 24h26Z`,fill:'#47785e','data-city-tree':'1'}));roof.append(svg('path',{d:`M${x} ${-h-10}l-7 13h14Z`,fill:'#f2f7fa'}));}
 }else if(type==='bus'){g.append(rect(-23,-12,46,12,'#b9dce4'),rect(-23,-24,46,6,'#477b91'),line(-18,-22,-18,0,'#405a68',3),line(18,-22,18,0,'#405a68',3),rect(26,-35,3,35,'#4c6572'),rect(22,-39,11,12,'#e3c85a',{rx:2}));roof.append(rect(-23,-26,46,4,'#f2f7fa'));}
 else {
  const spec={housing:[40,30,'#e5c18c','#986447'],commerce:[48,62,'#83bac3','#426f80'],industry:[58,31,'#a8adb1','#666f78'],tourism:[45,53,'#d4a0a6','#9a626e'],school:[55,35,'#e7c49a','#ac7658'],hospital:[48,51,'#e2e8ec','#8f9ba5'],power:[53,34,'#dbbc7a','#9a794b'],waterworks:[52,30,'#8bc1cc','#477c92'],firestation:[48,37,'#db806a','#a65043'],police:[44,41,'#8fa9ce','#566f99'],cityhall:[53,46,'#d0bf9e','#9b886b']}[type];
  if(!spec)return g;
  const [width,baseHeight,wall,top]=spec,b=-width/2,height=baseHeight+(Math.max(1,Math.min(3,level))-1)*(type==='industry'?14:27);
  g.append(rect(b,-height,width,height,wall,{stroke:'#53656d','stroke-width':1.3}));
  g.append(svg('path',{d:`M${width/2} ${-height}l12 -7v${height}l-12 7Z`,fill:'#657884',opacity:.8}));
  if(type==='housing'){g.append(svg('path',{d:`M${b-3} ${-height}L0 ${-height-16}L${width/2+3} ${-height}Z`,fill:top}));roof.append(svg('path',{d:`M${b-3} ${-height}L0 ${-height-16}L${width/2+3} ${-height}Z`,fill:'#f0f5f8'}));}
  else {g.append(svg('path',{d:`M${b} ${-height}l12 -7h${width}l-12 7Z`,fill:top}));roof.append(svg('path',{d:`M${b} ${-height}l12 -7h${width}l-12 7Z`,fill:'#f0f5f8'}));}
  for(let y=-height+8;y<-8;y+=14)for(let x=b+5;x<width/2-6;x+=13)windows.append(rect(x,y,8,7,'#d7eef4',{'data-window':'1'}));
  g.append(windows,rect(-5,-12,10,12,'#68727a'));
  if(type==='industry'||type==='power'){g.append(rect(14,-height-21,8,22,'#777b80'),rect(12,-height-23,12,4,'#a8afb3'));}
  if(type==='hospital'){g.append(rect(-2,-height+4,4,14,'#b44344'),rect(-7,-height+9,14,4,'#b44344'));}
 }
 g.append(roof);return g;
}
function makeRenderer(layer){
 let snapshot=null,cache=[],previousKey='',lastStyle='';
 function setSnapshot(next){snapshot=next;layer.replaceChildren();cache=[];previousKey='';lastStyle='';}
 function hide(){layer.setAttribute('opacity','0');return {active:false,blend:0,name:''};}
 function render({leg=0,x=0,length=1,enabled=true,tunnel=false,winter=false,night=false,visibility=1000}={}){
  if(!snapshot||!enabled||tunnel||!Number.isInteger(leg)||leg<0||leg>=snapshot.length-1)return hide();
  length=Math.max(1,Number(length)||1);x=clamp(Number(x)||0,0,length);
  const a=snapshot[leg],b=snapshot[leg+1],dir=b.index>a.index?1:-1;
  // Departure/arrival windows overlap on short legs; keep both, sorted far-to-near.
  const key=String(leg);
  if(key!==previousKey){cache=[];layer.replaceChildren();for(const [point,arrival] of [[a,false],[b,true]])for(const obj of objects(point)){const node=shape(obj.type,obj.level);cache.push({obj,arrival,node});}previousKey=key;lastStyle='';}
  const visual=cache.map(item=>({...item,p:projection(item.obj,item.arrival?length-x:-x,dir)})).filter(item=>item.p).sort((l,r)=>r.p.d-l.p.d||l.obj.i-r.obj.i);
  const fade=clamp(Number(visibility)/350,.2,1);
  const near=point=>point?.cells?1:0;
  const envelope=d=>clamp((420-d)/160,0,1);
  const origin=near(a)*envelope(x),destination=near(b)*envelope(length-x);
  const blend=Math.max(origin,destination);
  if(!blend||!visual.length)return hide();
  const style=String(!!winter)+':'+String(!!night);
  if(style!==lastStyle){for(const {node} of cache){for(const roof of node.querySelectorAll('[data-snow-roof]'))roof.setAttribute('opacity',winter?'1':'0');for(const w of node.querySelectorAll('[data-window]'))w.setAttribute('fill',night?'#ffe5a1':'#d7eef4');for(const t of node.querySelectorAll('[data-city-tree]'))t.setAttribute('fill',winter?'#648984':'#47785e');}lastStyle=style;}
  const visible=new Set(visual.map(v=>v.node));for(const {node} of cache)if(!visible.has(node)&&node.parentNode===layer)node.remove();
  // Append only if painter order differs; each frame changes attributes, not artwork.
  if(layer.childNodes.length!==visual.length||visual.some((v,i)=>layer.childNodes[i]!==v.node))for(const v of visual)layer.append(v.node);
  for(const {node,p} of visual){node.setAttribute('transform',`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.scale.toFixed(3)})`);node.setAttribute('opacity',(p.opacity*(fade+(1-fade)*Math.min(1,p.scale/1.36))*(.65+.35*Math.min(1,p.scale/1.36))).toFixed(3));}
  layer.setAttribute('opacity',blend.toFixed(3));
  return {active:true,blend,name:(destination>=origin?b:a).name,visible:visual.length};
 }
 return {setSnapshot,render};
}
const api={clean,capture,objects,projection,makeRenderer,LABEL};
if(typeof module==='object'&&module.exports)module.exports=api;else root.HOKKAIDO_CAB_CITY=api;
})(typeof window==='object'?window:globalThis);
